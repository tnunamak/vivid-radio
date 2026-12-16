"""Build a bounded engineering rehearsal from a pinned historical edition only."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import html
import json
import re
import sys
import unicodedata

BOOK = "547429e0765b1bd564afcaad282851994f959e957ac9f3b3480a7e283e34a1a0"
SOURCE = "https://www.gutenberg.org/cache/epub/1279/pg1279-images.html"
LIMIT = 1024


def words(text):
    return re.findall(r"[^\W_]+", unicodedata.normalize("NFKC", text).casefold())


def runs(tokens, size=5):
    return [tuple(tokens[i:i+size]) for i in range(len(tokens)-size+1)]


def overlap(text, reference):
    """Report literal echoes, never a verdict on originality."""
    tokens = words(text)
    other = words(reference)
    index = {}
    for j, run in enumerate(runs(other)):
        index.setdefault(run, []).append(j)
    covered = set()
    longest = 0
    for i, run in enumerate(runs(tokens)):
        for j in index.get(run, []):
            if i and j and tokens[i-1] == other[j-1]:
                continue
            n = 5
            while i+n < len(tokens) and j+n < len(other) and tokens[i+n] == other[j+n]:
                n += 1
            covered.update(range(i, i+n))
            longest = max(longest, n)
    return longest, len(covered) / max(1, len(tokens))


def extract(raw, counts):
    if sha256(raw).hexdigest() != BOOK:
        raise ValueError("Unreviewed edition. Verify source, permissions and extraction first.")
    chapters = raw.decode().split('<div class="chapter"><h2>')[1:]
    if len(chapters) != 573:
        raise ValueError("Chapter boundaries changed")
    counts["chapters"] = len(chapters)
    for num, chapter in enumerate(chapters, 1):
        matches = re.findall(r'<div class="pre">(.*?)</div>', chapter, re.S)
        if len(matches) != 1 or '<' in matches[0]:
            counts["complex_layout"] += 1
            continue
        body = html.unescape(matches[0]).strip()
        if re.search(r'\d|[\[\]{}]|&c\.|\betc\.|\b(?:tune|footnote|argument|epitaph|epistle)\b|_{2,}|\*|https?:|gutenberg|copyright',body,re.I):
            counts["annotation_or_abbreviation"] += 1
            continue
        verses = [[l.strip() for l in v.splitlines() if l.strip()] for v in re.split(r'\n\s*\n',body)]
        if not (2 <= len(verses) <= 8 and all(2 <= len(v) <= 12 for v in verses)
                and all(1 <= len(words(l)) <= 16 for v in verses for l in v)):
            counts["form"] += 1
            continue
        yield num, verses


def render(verses):
    blocks = []
    for verse in verses:
        first = re.sub(r"^chorus[.\s—:,-]+", "", verse[0], flags=re.I)
        label = "Chorus" if first != verse[0] else "Verse"
        blocks.append("\n".join([f"[{label}]", first, *verse[1:]]))
    text = "\n\n".join(blocks)
    request = f"Write a traditional Scottish lyric in {len(verses)} stanzas. Use " + ", ".join(str(len(v)) for v in verses) + " lines respectively."
    if "[Chorus]" in text:
        request += " Include a chorus."
    return [{"role":"system", "content":"Write only the lyric, with bracketed section labels."},
            {"role":"user","content":request},{"role":"assistant","content":text}]


def encode(tokenizer, messages):
    def chat(ms, generation):
        return tokenizer.apply_chat_template(ms, tokenize=False, enable_thinking=False, add_generation_prompt=generation)
    prefix = chat(messages[:2], True)
    full = chat(messages, False)
    if not full.startswith(prefix) or messages[2]["content"] not in full[len(prefix):]:
        raise ValueError("Unverified completion boundary")
    ids = tokenizer.encode(full, add_special_tokens=False)
    mask = tokenizer.encode(prefix, add_special_tokens=False)
    if ids[:len(mask)] != mask or not mask or len(mask)>=len(ids):
        raise ValueError("Token boundary mismatch")
    return {"input_ids":ids, "labels":[-100]*len(mask)+ids[len(mask):]}


def prepare(root):
    from transformers import AutoTokenizer
    tokenizer = AutoTokenizer.from_pretrained(str(root/"tokenizer"), local_files_only=True)
    counts = Counter()
    rows, seen = [], set()
    for number, verses in extract((root/"burns.html").read_bytes(), counts):
        tokens = words(" ".join(l for v in verses for l in v))
        phrases = set(runs(tokens))
        if not phrases or len(phrases & seen)/len(phrases) >= .20:
            counts["shared_phrases"] += 1
            continue
        row = encode(tokenizer, render(verses))
        if len(row["input_ids"]) > LIMIT:
            counts["long"] += 1
            continue
        seen.update(phrases)
        rows.append({"id":f"1279-{number}", **row})
    if len(rows) < 50:
        raise ValueError(f"Need 50 distinct technical samples, found {len(rows)}")
    rows.sort(key=lambda r:sha256(r["id"].encode()).digest())
    payload = "".join(json.dumps(r,separators=(",",":"))+"\n" for r in rows).encode()
    manifest = dict(source=SOURCE, edition_sha256=BOOK, evidence="https://www.gutenberg.org/ebooks/1279",
        use="US private technical rehearsal only", acquired="2026-12-16", profile=counts, samples=len(rows),
        input_tokens=sum(len(r["input_ids"]) for r in rows), supervised_tokens=sum(sum(x!=-100 for x in r["labels"]) for r in rows),
        longest=max(len(r["labels"]) for r in rows), sha256=sha256(payload).hexdigest(),
        tokenizer={p.name:sha256(p.read_bytes()).hexdigest() for p in sorted((root/'tokenizer').glob('*')) if p.is_file()})
    (root/"train.jsonl").write_bytes(payload)
    (root/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
    print(json.dumps(manifest))


if __name__ == "__main__":
    prepare(Path(sys.argv[1]))
