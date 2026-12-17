"""Private paired screen controls. No source text or generated briefs in receipts."""
from collections import Counter, defaultdict
from pathlib import Path
import json
import tempfile
import random
import sys

from annotate import ask
from coverage import prepare
from curate import digest
from select_songs import RUBRIC, grade
from train import sha

GUIDANCE = ("Score what the lines accomplish per phrase. Additional words or another copy "
            "of the same passage supply no extra evidence of craft. A brief complete gesture "
            "can earn full marks. Check that the words make sense together in their own idiom. ")
PROMPTS = {'original': RUBRIC, 'economy': GUIDANCE + RUBRIC}
VARIANTS = ('clean', 'repeat', 'double', 'scramble')


def pairs(rows, texts):
    artists = defaultdict(list)
    for i, r in rows.items():
        if r.get('artist') and r.get('recording') and r.get('listeners', 0) and r.get('year'):
            artists[r['artist']].append(i)
    result = []
    for ids in artists.values():
        candidates = []
        for i in ids:
            if len(texts[i].split()) >= 100:
                continue
            for j in ids:
                if len(texts[j].split()) < 225:
                    continue
                gap = abs(rows[i]['year'] - rows[j]['year'])
                listeners = [rows[k]['listeners'] for k in (i, j)]
                if gap <= 5 and max(listeners) <= 2 * min(listeners):
                    candidates.append((gap, max(listeners)/min(listeners), i, j))
        if candidates:
            result.append(list(min(candidates)[2:]))
    return sorted(result)


def transform(text, variant, i):
    if variant == 'double':
        return text + '\n\n' + text
    if variant == 'scramble':
        words = text.split()
        random.Random(9133 + i).shuffle(words)
        stream = iter(words)
        return '\n'.join(' '.join(next(stream) for _ in line.split()) for line in text.split('\n'))
    if variant not in ('clean', 'repeat'):
        raise ValueError(variant)
    return text


def jobs(matches, texts):
    work = [[i, arm, v, digest(transform(texts[i], v, i))]
            for pair in matches for i in pair for arm in PROMPTS for v in VARIANTS]
    random.Random(83912).shuffle(work)
    return work


def parse(response):
    try:
        item = json.loads(response.removeprefix('```json').removesuffix('```').strip())
        return dict(score=grade(item), broken=item['broken'])
    except (ValueError, TypeError, KeyError):
        return dict(score=None, broken=None)


def tally(matches, results):
    counts = defaultdict(Counter)
    complete = set()
    for pair in matches:
        for i in pair:
            if any(results.get((i,a,v),{}).get('score') is None for a in PROMPTS for v in VARIANTS):
                continue
            complete.add(i)
            for arm in PROMPTS:
                c = counts[arm]
                c['complete'] += 1
                base = results[i,arm,'clean']
                c['broken'] += base['broken']
                passed = base['score'] >= 5
                c['cleanPass'] += passed
                c['scramblePass'] += results[i,arm,'scramble']['score'] >= 5
                for v in ('repeat','double'):
                    after = results[i,arm,v]['score'] >= 5
                    c[v+'Up'] += after and not passed
                    c[v+'Down'] += passed and not after
        if set(pair) <= complete:
            for arm in PROMPTS:
                c = counts[arm]
                short, long = [results[i,arm,'clean']['score'] >= 5 for i in pair]
                c['pairs'] += 1
                c['shortOnly'] += short and not long
                c['longOnly'] += long and not short
                c['both'] += short and long
    return counts


def save(path, data):
    # Readers see a complete file. A second producer cannot replace an existing vote.
    with tempfile.NamedTemporaryFile(dir=path.parent, mode='w') as f:
        json.dump(data, f)
        f.flush()
        path.hardlink_to(f.name)


def load(folder, work):
    results = {}
    engines = set()
    for p in sorted(folder.glob('*.vote')):
        n = len(results)
        entry = json.loads(p.read_text())
        if n >= len(work) or p.name != f'{n:04}.vote' or entry['job'] != work[n]:
            raise ValueError('Changed job or missing receipt')
        engines.add(entry['engine'])
        if len(engines) != 1:
            raise ValueError('Local engine changed')
        results[tuple(work[n][:3])] = entry
    return results, next(iter(engines), None)


def main(root, run):
    from tokenizers import Tokenizer
    _, source, rows = prepare(root)
    path = root/'tokenizer/tokenizer.json'
    tok = Tokenizer.from_file(str(path))
    texts = {i:tok.decode([t for t in r['labels'] if t>=0],skip_special_tokens=True).strip()
             for i,r in rows.items()}
    matches = pairs(rows, texts)
    work = jobs(matches, texts)
    folder = root/'screen-trial-01'
    folder.mkdir(exist_ok=True,mode=0o700)
    manifest = dict(files=source['files'], tokenizer=sha(path), matches=matches, jobs=work,
                    prompts={a:digest(p) for a,p in PROMPTS.items()},
                    code={f:sha(Path(__file__).with_name(f)) for f in
                          ('screen_trial.py','annotate.py','select_songs.py')})
    plan = folder/'plan.json'
    if run and not plan.exists():
        save(plan, manifest)
    if json.loads(plan.read_text()) != manifest:
        raise ValueError('Trial inputs changed')
    results, engine = load(folder,work)
    if run:
        for n in range(len(results),len(work)):
            i,arm,v,_ = work[n]
            response, actual = ask(transform(texts[i],v,i),PROMPTS[arm],240)
            if engine and engine != actual:
                raise ValueError('Local engine changed')
            engine = actual
            entry = dict(job=work[n], engine=engine, **parse(response))
            save(folder/f'{n:04}.vote', entry)
            results[i,arm,v] = entry
    print(json.dumps(dict(expected=len(work),received=len(results),
                          invalid=sum(r['score'] is None for r in results.values()),
                          counts=tally(matches,results))))


if __name__ == '__main__':
    main(Path(sys.argv[1]), '--run' in sys.argv)
