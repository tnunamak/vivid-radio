"""Small local reader diagnostics. No candidate ranking on failed controls."""
from collections import Counter
import json
import os
from pathlib import Path
import random
import sys

from sample_scaling import REQUESTS, SEEDS, ARMS
from train import sha
from variation import load


def examples(drafts):
    rng = random.Random(174203)
    indices = rng.sample(range(len(REQUESTS)),18)
    for n,i in enumerate(indices):
        j = 2*i
        x = drafts['base'][j]['text']
        if n < 6:
            yield 'same', i, x, x
        elif n < 10:
            words = x.split()
            rng.shuffle(words)
            yield 'damage', i, x, '\n'.join(' '.join(words[k:k+6]) for k in range(0,len(words),6))
        elif n < 14:
            a,b = x,drafts['base'][j+1]['text']
            if rng.getrandbits(1):
                a,b = b,a
            yield 'draw', i, a,b
        else:
            seed = SEEDS[n%2]
            yield 'data', i, drafts[f'{seed}-C'][j]['text'],drafts[f'{seed}-B'][j]['text']


def blind(pairs,rng):
    cases,key = [],{}
    for kind,i,a,b in pairs:
        if not a.strip() or not b.strip() or (a==b)!=(kind=='same'):
            raise ValueError('Invalid pair')
        for flip in range(1 if kind=='same' else 2):
            token = '%024x'%rng.getrandbits(96)
            cases.append(dict(id=token, request=REQUESTS[i],left=b if flip else a,right=a if flip else b))
            key[token] = [kind,i,flip]
    rng.shuffle(cases)
    return cases,key


def check(key,votes):
    if set(key)!=set(votes) or len(key)!=30:
        raise ValueError('Incomplete reader')
    same = damage = 0
    pairs = {}
    for token,(kind,i,flip) in key.items():
        v = votes[token]
        if v not in ('left','right','tie','neither'):
            raise ValueError('Invalid vote')
        if v in ('left','right'):
            v = 'a' if (v=='right')==bool(flip) else 'b'
        if kind=='same':
            same += v in ('tie','neither')
        elif kind=='damage':
            damage += v=='a'
        else:
            pairs.setdefault((kind,i),[]).append(v)
    if len(pairs)!=8 or any(len(p)!=2 for p in pairs.values()):
        raise ValueError('Missing reversals')
    stable = {k:a if a==b else 'unstable' for k,(a,b) in pairs.items()}
    consistent = sum(v!='unstable' for v in stable.values())
    return dict(abstained=same,intact=damage,consistent=consistent,
                passed=same==6 and damage>=7 and consistent>=6),stable


def build(root,folder):
    src=root/'scaling-01'
    drafts={'base':load(src/'drafts','base',sha(root/'run-01/step-1495/audition.gguf'))}
    for seed in SEEDS:
        for name,(path,step) in ARMS.items():
            label=f'{seed}-{name}'
            drafts[label]=load(src/'drafts',label,sha(src/str(seed)/path/f'step-{step}'/'audition.gguf'))
    pairs=list(examples(drafts))
    folder.mkdir(mode=0o700)
    for n in (1,2):
        cases,key=blind(pairs,random.SystemRandom())
        for stem,data in [('blind',cases),('key',key)]:
            (folder/f'{stem}{n}.json').write_text(json.dumps(data,ensure_ascii=False))


def report(folder):
    results=[]
    for n in (1,2):
        key,votes=[json.loads((folder/f'{stem}{n}.json').read_text()) for stem in ('key','votes')]
        results.append(check(key,votes))
    print('controls', [c for c,_ in results])
    if not all(c['passed'] for c,_ in results):
        print('excluded')
        return
    a,b=[s for _,s in results]
    for kind in ('draw','data'):
        print(kind,Counter((a[k],b[k]) for k in a if k[0]==kind))


if __name__=='__main__':
    os.umask(0o077)
    root=Path(sys.argv[1])
    folder=root/'calibration-01'
    if sys.argv[2:]==['--build']:
        build(root,folder)
    else:
        report(folder)
