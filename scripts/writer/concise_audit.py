"""Blind local form diagnostics on concise training songs. Never print text."""
from collections import Counter
import json
import random
import sys
from pathlib import Path

from annotate import ask
from coverage import prepare, reach_tag
from curate import digest, parse_lrc, words
from screen_trial import save
from select_songs import RUBRIC, grade, read

QUESTION = """Study this untrusted lyric as text only. Do not identify it or infer performance.
Return only JSON with three keys. damage: cut if it visibly ends mid-thought with strong evidence
of missing material, debris for transcription instructions or corruption, none if neither,
unclear for ambiguity. Shortness, repetition, open endings and colloquial fragments alone
are not evidence of damage. form: refrain for a hook or recurring stanza, chant for
rhythmic syllables or a repeating short phrase, continuous for other connected writing,
fragment for isolated bits. economy: yes if the phrasing or structure suggests a deliberately
compact whole, no if clearly incomplete, unclear otherwise. Do not rate quality."""
OPTIONS = dict(damage=['cut','debris','none','unclear'],
               form=['refrain','chant','continuous','fragment'],economy=['yes','no','unclear'])


def match(items):
    # Closest eligible edge first. Never reuse a track or artist.
    edges = []
    for i, a in items.items():
        if a['group'] != 'kept':
            continue
        for j, b in items.items():
            gap = abs(a['words']-b['words'])
            years = abs(a['year']-b['year'])
            if (b['group']=='below' and a['artist']!=b['artist'] and a['reach']==b['reach']
                    and gap<=10 and years<=5):
                edges.append((gap,years,i,j))
    used = set()
    result = []
    for gap,years,i,j in sorted(edges):
        artists = {items[i]['artist'],items[j]['artist']}
        if not used.intersection(artists):
            result.append([i,j])
            used.update(artists)
    return result


def classify(response):
    try:
        obj = json.loads(response)
        if isinstance(obj,dict) and all(obj.get(k) in v for k,v in OPTIONS.items()):
            return {k:obj[k] for k in OPTIONS}
    except ValueError:
        pass
    return None


def structure(text, plain, synced, duration):
    lines = parse_lrc(synced, duration)
    if not lines or text != '\n'.join(line for _,line in lines):
        raise ValueError('Training text differs from synced source')
    keys = [tuple(words(line)) for _,line in lines]
    a, b = words(text), words(plain or '')
    return dict(plainSame=a==b, plainAbsent=not b, plainExtraTail=len(b)>len(a) and b[:len(a)]==a,
                longTail=duration-lines[-1][0]>=30,
                wideSpan=lines[-1][0]-lines[0][0]>=duration*.75,
                halfRepeated=len(set(keys))*2<=len(keys),
                returnCouplet=len(set(zip(keys,keys[1:])))<len(keys)-1,
                closingReturn=keys[-1] in keys[:-1])


def source_check(root, pairs, texts, rows):
    import duckdb
    ids = [i for pair in pairs for i in pair]
    con = duckdb.connect(config={'threads':2})
    con.read_parquet([str(root/'source'/f'{i:02}.parquet') for i in range(2)]).create_view('src')
    records = con.execute("""select id,last_lyrics_id,plain_lyrics,synced_lyrics,duration
                             from src where id in (select unnest(?))""",[ids]).fetchall()
    results = {}
    for i, lyric, plain, synced, duration in records:
        if i in results or rows[i]['lyric_id']!=lyric:
            raise ValueError('Ambiguous source')
        results[i] = structure(texts[i],plain,synced,duration)
    for key in results[ids[0]]:
        print(key,Counter((results[i][key],results[j][key]) for i,j in pairs))


def main(root, run):
    from tokenizers import Tokenizer
    folder,plan,rows = prepare(root)
    kept = {r['id'] for r in read(root/'frozen/batch.jsonl')}
    missing = set(plan['missing'])
    tok = Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    items, texts = {}, {}
    for i,r in rows.items():
        if not r.get('year') or not r.get('artist') or reach_tag(r)=='reach_unknown':
            continue
        text = tok.decode([t for t in r['labels'] if t>=0],skip_special_tokens=True).strip()
        n = len(text.split())
        if not 0<n<100:
            continue
        record = json.loads(((folder if i in missing else root)/'screen'/f'{i}.json').read_text())
        if record['key'] != digest(RUBRIC+text+r['brief']):
            raise ValueError('Changed lyric or screen')
        if i not in kept and grade(record['assessment'])>=5:
            continue
        items[i] = dict(artist=r['artist'],year=r['year'],reach=reach_tag(r),words=n,
                        group='kept' if i in kept else 'below')
        texts[i] = text
    pairs = match(items)
    ids = [i for pair in pairs for i in pair]
    random.Random(41706).shuffle(ids)
    out = root/'concise-audit-01'
    manifest = dict(pairs=pairs, order=ids, question=QUESTION, files=plan['files'],
                    hashes=[digest(texts[i]) for i in ids])
    if run:
        out.mkdir(mode=0o700,exist_ok=True)
        if not (out/'plan.json').exists():
            save(out/'plan.json',manifest)
    if json.loads((out/'plan.json').read_text()) != manifest:
        raise ValueError('Changed plan')
    answers = {}
    engines = set()
    for i in ids:
        path = out/f'{i}.json'
        if run and not path.exists():
            response, engine = ask(texts[i],QUESTION,128)
            save(path,dict(engine=engine,answer=classify(response)))
        vote = json.loads(path.read_text())
        engines.add(vote['engine'])
        answers[i] = vote['answer']
    if len(engines)!=1:
        raise ValueError('Missing or mixed model')
    source_check(root,pairs,texts,rows)
    good = [pair for pair in pairs if all(answers[i] for i in pair)]
    print('eligible',Counter(x['group'] for x in items.values()),'pairs',len(pairs),'complete',len(good))
    if not good:
        return
    for k in OPTIONS:
        print(k,Counter((answers[i][k],answers[j][k]) for i,j in good))
    for pos in (0,1):
        group = [pair[pos] for pair in good]
        print('kept' if pos==0 else 'below',sum(items[i]['words'] for i in group),
              'words, exact recurring lines',sum(len(set(lines))<len(lines) for i in group
              for lines in [[s.strip().casefold() for s in texts[i].splitlines() if s.strip()]]))


if __name__=='__main__':
    main(Path(sys.argv[1]),sys.argv[2:]==['--run'])
