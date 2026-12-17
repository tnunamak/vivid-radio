"""Build two separately randomized ballots. Reject unreliable readers before scoring."""
from collections import Counter
import json
import os
from pathlib import Path
import random
import sys

from ballots import spans
from train import sha
from workshop import REQUESTS, TOPLINE_SHA


def pair(jobs, rows):
    drafts = {(r['seed'],r['scale']):r for r in rows}
    if len(rows)!=len(drafts) or set(drafts)!={(j['seed'],s) for j in jobs for s in (0,1)}:
        raise ValueError('Incomplete or duplicate drafts')
    return [(j['note'],*[drafts[j['seed'],s]['text'] or '' for s in (0,1)]) for j in jobs]


def blind(pairs, rng):
    tasks, key = [], {}
    def add(i, side, kind, texts):
        tag = '%016x'%rng.getrandbits(64)
        key[tag] = dict(index=i,kind=kind,right=side)
        tasks.append(dict(id=tag,request=pairs[i][0],left=texts[1-side],right=texts[side]))
    sides = [0,1]*12
    rng.shuffle(sides)
    for i,(_,base,trained) in enumerate(pairs):
        add(i,sides[i],'main',[base,trained])
    for i in rng.sample(range(24),4):
        add(i,1-sides[i],'repeat',pairs[i][1:])
    for s in (0,1):
        eligible = [i for i,p in enumerate(pairs) if len(p[s+1].split())>=40]
        i = rng.choice(eligible)
        text = pairs[i][s+1]
        # Deliberately destroy syntax and progression while holding word count fixed.
        words = text.split()
        rng.shuffle(words)
        damaged = '\n'.join(' '.join(words[n:n+6]) for n in range(0,len(words),6))
        add(i,s,'damage',[damaged,text])
    rng.shuffle(tasks)
    return tasks,key


def check(key, votes):
    if set(votes)!=set(key) or not set(votes.values())<={'left','right','tie','neither'}:
        raise ValueError('Missing or invalid votes')
    groups = {'main':{},'repeat':{},'damage':{}}
    for k,item in key.items():
        v = votes[k]
        normalized = item['right'] if v=='right' else 1-item['right'] if v=='left' else v
        if item['kind']=='damage':
            if normalized!=1:
                raise ValueError('Failed damage control')
        else:
            groups[item['kind']][item['index']] = normalized
    if sum(groups['main'][i]==v for i,v in groups['repeat'].items())<3:
        raise ValueError('Inconsistent reversed pairs')
    return groups['main']


def tally(keys, votes):
    if len(keys)!=2 or len(votes)!=2:
        raise ValueError('Need two independent readers')
    a,b = [check(k,v) for k,v in zip(keys,votes)]
    counts = Counter()
    for i in range(24):
        x,y = a[i],b[i]
        if x==y:
            counts[{0:'base',1:'adapter','neither':'neither','tie':'tie'}[x]]+=1
        else:
            counts['disagree']+=1
    return dict(requests=counts,readers=[dict(Counter(v.values())) for v in (a,b)])


def against_specialist(plan, rows, other, drafts):
    if (plan['jobs'] != other['jobs'] or plan['system'] != other['instructions']
            or plan['source'] != other['source'] or other['weights'] != TOPLINE_SHA
            or any('hook' in p for j in plan['jobs'] for p in j['pitches'])):
        raise ValueError('Different specialist task')
    if any(r['scale']!='topline' for r in drafts):
        raise ValueError('Expected specialist drafts')
    pair(plan['jobs'], rows)
    result = [r for r in rows if r['scale']==0] + [dict(r,scale=1) for r in drafts]
    pair(plan['jobs'], result)
    return result


def build(dest, specialist=None):
    plan = json.loads((dest/'plan.json').read_text())
    rows = list(map(json.loads,(dest/'drafts.jsonl').read_text().splitlines()))
    if [j['note'] for j in plan['jobs']]!=list(REQUESTS):
        raise ValueError('Changed requests')
    if specialist:
        rows = against_specialist(plan, rows, json.loads((specialist/'plan.json').read_text()),
                                  list(map(json.loads,(specialist/'drafts.jsonl').read_text().splitlines())))
    pairs = pair(plan['jobs'],rows)
    root = dest.parent
    source = root/'frozen/batch.jsonl'
    if sha(source)!=json.loads((root/'scaling-01/plan.json').read_text())['source']:
        raise ValueError('Changed training corpus')
    from tokenizers import Tokenizer
    tok = Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    corpus = set()
    for row in map(json.loads,source.read_text().splitlines()):
        corpus.update(spans(tok.decode([i for i in row['labels'] if i>=0])))
    audit = [dict(seed=r['seed'],scale=r['scale'],finish=r['finish'],seconds=r['seconds'],
                  words=len((r['text'] or '').split()),overlaps=len(spans(r['text']) & corpus)) for r in rows]
    out = (specialist or dest)/'review'
    out.mkdir(mode=0o700)
    (out/'audit.json').write_text(json.dumps(audit))
    for i in (1,2):
        cases,key = blind(pairs,random.SystemRandom())
        for name,data in [('blind',cases),('key',key)]:
            (out/f'{name}{i}.json').write_text(json.dumps(data,ensure_ascii=False))


if __name__=='__main__':
    os.umask(0o077)
    dest = Path(sys.argv[1])
    if len(sys.argv)==4 and sys.argv[2]=='--against':
        build(dest,Path(sys.argv[3]))
    elif len(sys.argv)==2:
        build(dest)
    else:
        keys = [json.loads((dest/'review'/f'key{i}.json').read_text()) for i in (1,2)]
        result = tally(keys,[json.loads(Path(p).read_text()) for p in sys.argv[2:]])
        if json.loads((dest/'plan.json').read_text()).get('weights')==TOPLINE_SHA:
            counts = result['requests']
            counts['topline'] = counts.pop('adapter',0)
        print(json.dumps(result))
