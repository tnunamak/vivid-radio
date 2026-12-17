"""Aggregate paired learning and first drafts. No taste score or raw lyrics."""
from itertools import combinations, groupby
import json
import math
from pathlib import Path
import random
from statistics import mean, median
import sys

from ballots import spans
from breadth import N, order, read, target
from breadth_sample import ARMS, JOBS, adapter_path, freeze, verified
from lyric_evidence import tokens
from reach_report import distance, features
from train import sha


def checks(i, text):
    w = tokens(text)
    if not 24 <= i < 36:
        raise ValueError('No literal instruction')
    return bool(w) and [
        'sides' in w and 'needle' in w and 'vinyl' not in w,
        w[:3]==['check','the','pockets'],
        sum(tokens(s)==['left','foot','first'] for s in text.splitlines())==4,
        w[-3:]==['let','myself','in'],
        'weekend' in w and 'refund' in w and 'love' not in w,
        w.count('ticket')==2,
        w[:4]==['nobody','told','the','dog'],
        sum(tokens(s)==['call','me','back'] for s in text.splitlines())==3,
        'treadmill' in w and not {'sweat','burn'}.intersection(w),
        w[-4:]==['nothing','up','my','sleeve'],
        'barber' in w and 'hat' in w and 'hair' not in w,
        w.count('bridge')==1,
    ][i-24]


def interval(delta):
    if len(delta)<2 or not all(map(math.isfinite,delta)):
        raise ValueError('Invalid paired observations')
    rng = random.Random(13171)
    means = sorted(sum(rng.choices(delta,k=len(delta)))/len(delta) for _ in range(10000))
    return dict(mean=mean(delta),lo=means[249],hi=means[9749],lower=sum(d<0 for d in delta))


def audit_order(groups, orders, n=N):
    if len(groups)!=3*n or len({r['id'] for r in groups})!=3*n:
        raise ValueError('Incomplete groups')
    if orders['first']!=[r['id'] for r in groups[::3]]:
        raise ValueError('Wrong fork')
    for arm in ('repeat','fresh'):
        ids = [groups[3*i+(j if arm=='fresh' else 0)]['id']
               for j,perm in enumerate(order(n),1) for i in perm]
        if ids!=orders[arm]:
            raise ValueError('Unmatched order')


def losses(folder):
    groups = read(folder/'groups.json')
    audit_order(groups,{arm:read(folder/arm/'order.json') for arm in ARMS[1:]})
    count = read(folder/'plan.json')['validation']
    result = {}
    for arm,line in zip(ARMS,(folder/'loss.jsonl').read_text().splitlines(),strict=True):
        r = json.loads(line)
        digest = None if arm=='base' else read(folder/arm/'receipt.json')['digest']
        if r['step']!=(0 if arm=='base' else arm) or r['digest']!=digest or len(r['losses'])!=count:
            raise ValueError('Changed validation')
        result[arm] = [a for a,b in r['losses']]
        print(arm,'blank',mean(result[arm]),'perplexity',math.exp(mean(result[arm])),
              'metadata',mean(b for a,b in r['losses']))
    for arm in ('base','first','repeat'):
        print('fresh minus',arm,interval([a-b for a,b in zip(result['fresh'],result[arm],strict=True)]))


def training_spans(root):
    from tokenizers import Tokenizer
    tok = Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    folder = root/'breadth-01'
    for name,d in read(folder/'plan.json')['files'].items():
        if sha(folder/name)!=d:
            raise ValueError('Changed corpus')
    def decode(r):
        return tok.decode(target(r),skip_special_tokens=True)
    corpus = set()
    for r in read(folder/'groups.json'):
        corpus.update(spans(decode(r)))
    return corpus,[tokens(decode(r)) for r in read(folder/'validation.json')]


def longest_run(text):
    lines = [tokens(line) for line in (text or '').splitlines()]
    return max((sum(1 for _ in g) for _,g in groupby(line for line in lines if line)),default=0)


def summarize(rows, corpus):
    seq = [tokens(r['text'] or '') if r['finish']=='stop' else [] for r in rows]
    failed = [i for i,w in enumerate(seq) if not w]
    overlap = [i for i,r in enumerate(rows) if spans(r['text']) & corpus]
    passed = [i for i in range(24,36) if seq[i] and checks(i,rows[i]['text'])]
    phrases = [{tuple(w[j:j+4]) for j in range(len(w)-3) if len(set(w[j:j+4]))>=3} for w in seq]
    shared = sum(bool(a&b) for a,b in combinations(phrases,2))
    runs = {i:k for i,r in enumerate(rows) if (k:=longest_run(r["text"]))>=5}
    return seq,dict(runs=runs,failed=failed,overlap=overlap,passed=passed,shared=shared,
                    median_words=median(len(w) for w in seq if w))


def drafts(root):
    folder = root/'breadth-01'
    dest = freeze(folder)
    corpus,ref = training_spans(root)
    samples = {}
    for arm in ARMS:
        receipt = read(dest/(arm+'.json'))
        if receipt!=dict(plan=sha(dest/'plan.json'),adapter=sha(adapter_path(root,arm))):
            raise ValueError('Changed sampler')
        rows = verified(dest,arm)
        samples[arm],stats = summarize(rows,corpus)
        print(arm,stats)
    for width in (64,80,100):
        ids = [i for i in range(len(JOBS)) if all(len(samples[a][i])>=width for a in ARMS)]
        human = [features(w[:width]) for w in ref if len(w)>=width]
        print('width',width,'paired',len(ids),'humans',len(human),'means',list(map(mean,zip(*human))))
        vectors = {arm:[features(seq[i][:width]) for i in ids] for arm,seq in samples.items()}
        for arm,values in vectors.items():
            print(arm,'means',list(map(mean,zip(*values))),'gaps',distance(values,human))

        if width==80:
            # Exploratory intervals. Sample requests together across writers.
            rng = random.Random(1217)
            effects = {arm:[] for arm in ARMS if arm!='fresh'}
            for _ in range(2000):
                picks = rng.choices(range(len(ids)),k=len(ids))
                artists = rng.choices(human,k=len(human))
                gaps = {k:distance([v[i] for i in picks],artists) for k,v in vectors.items()}
                for k,draws in effects.items():
                    draws.append([a-b for a,b in zip(gaps['fresh'],gaps[k])])
            for k,draws in effects.items():
                print('fresh minus',k,'gap intervals',
                      [(sorted(v)[49],sorted(v)[1949]) for v in zip(*draws)])


if __name__=='__main__':
    root = Path(sys.argv[1]).resolve()
    losses(root/'breadth-01')
    if '--loss-only' not in sys.argv:
        drafts(root)
