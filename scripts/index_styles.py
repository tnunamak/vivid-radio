#!/usr/bin/env python3
"""Index liked songs into style buckets using the Azizam gateway.

Reads data/taste.json, dedupes songs, and asks the gateway's fast chat
model to tag every song with compact ACE-Step style descriptors
(genre, mood, instruments, tempo, vocal style). Writes
data/style-index.json:

  {
    "songs": [{title, artist, tags:[...]}],
    "buckets": { "<tag>": [song indices] }
  }

The radio station uses buckets to pick a style, then a template song
from that style to copy structure from.

Usage: AZIZAM_API_KEY=opk_... python3 scripts/index_styles.py
       (gateway base defaults to https://ai.vivid.fish)
"""
import json
import os
import re
import sys
import time
import urllib.request
from pathlib import Path

BASE = os.environ.get("AZIZAM_BASE", "https://ai.vivid.fish")
KEY = os.environ.get("AZIZAM_API_KEY", "")
MODEL = os.environ.get("LLM_MODEL", "fast")
OUT = Path(__file__).resolve().parent.parent / "data" / "style-index.json"
BATCH = 40

SYSTEM = (
    "You tag songs for an AI music generator (ACE-Step). For each song, "
    "produce style tags a music model understands: genre/subgenre, mood, "
    "key instruments, tempo/energy, and vocal style if any. Lowercase, "
    "comma-friendly phrases, max 6 tags per song, no artist names. "
    "Omit uncertain descriptors. Return JSON only: an array with each numbered input exactly once, each element "
    "{\"id\": 1, \"tags\": [\"...\", ...]} where id is the input number."
)


def chat(messages, max_tokens=4000, retries=3):
    body = json.dumps({"model": MODEL, "messages": messages,
                       "max_tokens": max_tokens, "stream": False}).encode()
    for attempt in range(retries):
        try:
            req = urllib.request.Request(
                BASE + "/v1/chat/completions", data=body,
                headers={"Authorization": "Bearer " + KEY,
                         "Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=180) as r:
                d = json.loads(r.read())
            return d["choices"][0]["message"]["content"]
        except Exception as e:
            print(f"  retry {attempt + 1}: {e}", file=sys.stderr)
            time.sleep(3 * (attempt + 1))
    raise RuntimeError("chat failed after retries")


def extract_json(text):
    text = text.strip()
    m = re.search(r"\[.*\]", text, re.S)
    if not m:
        raise ValueError("no JSON array in response")
    return json.loads(m.group(0))


def match_batch(rows, count):
    """Never transfer tags from one song to the next on a missing or reordered row."""
    by_id = {}
    for row in rows:
        i = row.get("id") if isinstance(row, dict) else None
        if type(i) is not int or not 1 <= i <= count or i in by_id:
            raise ValueError("unrecognized or repeated song number")
        tags = row.get("tags")
        if not isinstance(tags, list) or not all(isinstance(t, str) for t in tags):
            raise ValueError("invalid tag list")
        by_id[i] = tags
    if len(by_id) != count:
        raise ValueError("incomplete tag batch")
    return [by_id[i] for i in range(1, count + 1)]


def main():
    if not KEY:
        sys.exit("AZIZAM_API_KEY required")
    taste = json.loads((Path(__file__).resolve().parent.parent / "data" / "taste.json").read_text())

    # Collect unique songs (keep first-seen origin playlist for context).
    seen, songs = set(), []
    for p in taste["playlists"]:
        for s in p["songs"]:
            k = (s["title"].lower(), s["artist"].lower())
            if k not in seen:
                seen.add(k)
                songs.append({**s, "source": p["title"]})
    for s in taste["likedSongs"]:
        k = (s["title"].lower(), s["artist"].lower())
        if k not in seen:
            seen.add(k)
            songs.append({**s, "source": "Liked Songs"})

    print(f"{len(songs)} unique songs to tag")
    tagged = []
    for i in range(0, len(songs), BATCH):
        chunk = songs[i:i + BATCH]
        listing = "\n".join(f"{j + 1}. {s['title']} — {s['artist']}" for j, s in enumerate(chunk))
        print(f"batch {i // BATCH + 1} ({len(chunk)} songs)...")
        out = extract_json(chat([
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": listing},
        ]))
        for s, tags in zip(chunk, match_batch(out, len(chunk))):
            # Confirmed vocal recording. Preserve this correction across re-indexing.
            if (s["title"].casefold(), s["artist"].casefold()) == ("fairy godmother", "thủy"):
                tags = [tag for tag in tags if tag.strip().lower() != "instrumental"]
            tagged.append({
                "title": s["title"], "artist": s["artist"],
                "source": s["source"],
                "tags": [t.strip().lower() for t in tags if t.strip()][:6],
            })
        time.sleep(0.5)

    # Build buckets: tag -> song indices (tags seen at least twice).
    counts = {}
    for idx, s in enumerate(tagged):
        for t in s["tags"]:
            counts.setdefault(t, []).append(idx)
    buckets = {t: idxs for t, idxs in sorted(counts.items()) if len(idxs) >= 2}

    OUT.write_text(json.dumps({
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "model": MODEL,
        "songs": tagged,
        "buckets": buckets,
    }, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {OUT}: {len(tagged)} songs, {len(buckets)} style buckets")


if __name__ == "__main__":
    main()