"""Build blind private comparisons and aggregate two independent ballots."""
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import random
import re
import sys
from sample_scaling import REQUESTS, SEEDS

CONTRASTS = ('CB','BA','DC','EC','C0','D0','E0')


def spans(text):
    words = re.findall(r"[^\W_]+", (text or '').casefold())
    return {tuple(words[i:i+10]) for i in range(len(words)-9)}


def blind(drafts, rng):
    cases = []
    key = {}
    for i,prompt in enumerate(REQUESTS):
        for contrast in CONTRASTS:
            for seed in SEEDS:
                for j in range(2):
                    draw = 18000+2*i+j
                    order = contrast if rng.getrandbits(1) else contrast[::-1]
                    arm = lambda x: 'base' if x=='0' else f'{seed}-{x}'
                    left,right = [drafts[arm(x),draw] for x in order]
                    if any(r['prompt']!=prompt for r in (left,right)):
                        raise ValueError('Unmatched prompt')
                    token = '%024x'%rng.getrandbits(96)
                    key[token] = dict(contrast=contrast,request=i,seed=seed,draw=draw,order=order)
                    cases.append(dict(id=token,prompt=prompt,left=left['text'],right=right['text']))
    rng.shuffle(cases)
    return cases,key


def tally(key, readers):
    if len(readers)!=2 or any(set(reader)!=set(key) for reader in readers):
        raise ValueError('Two complete ballots required')
    votes = defaultdict(Counter)
    disagreement = Counter()
    totals = defaultdict(Counter)
    for token,case in key.items():
        contrast = case['contrast']
        pair = [r[token] for r in readers]
        disagreement[contrast] += pair[0]!=pair[1]
        for vote in pair:
            v = {'left':1,'right':-1,'tie':0,'neither':0}[vote]
            sign = v if case['order']==contrast else -v
            votes[contrast][case['request']] += sign
            totals[contrast][vote if not v else 'win' if sign>0 else 'loss'] += 1
    return {c:dict(requests=dict(Counter('win' if v>0 else 'loss' if v<0 else 'tie'
                                       for v in counts.values())),votes=dict(totals[c]),
                   disagreements=disagreement[c]) for c,counts in votes.items()}


def build(root):
    folder = root/'scaling-01'
    source = root/'frozen/batch.jsonl'
    if hashlib.sha256(source.read_bytes()).hexdigest()!=json.loads((folder/'plan.json').read_text())['source']:
        raise ValueError('Changed training corpus')
    from tokenizers import Tokenizer
    tok = Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    corpus = set()
    for row in map(json.loads,source.read_text().splitlines()):
        corpus.update(spans(tok.decode([i for i in row['labels'] if i>=0])))
    drafts = {}
    audit = []
    for path in sorted((folder/'drafts').glob('*.jsonl')):
        for row in map(json.loads,path.read_text().splitlines()):
            k = row['arm'],row['seed']
            if k in drafts or row['arm']!=path.stem:
                raise ValueError('Ambiguous draft')
            drafts[k] = row
            audit.append(dict(arm=k[0],seed=k[1],finish=row['finish'],empty=not row['text'],
                              overlaps=len(spans(row['text']) & corpus)))
    cases,key = blind(drafts,random.SystemRandom())
    out = folder/'review'
    out.mkdir(mode=0o700)
    for name,values in [('key',key),('audit',audit),('blind',cases)]:
        (out/(name+'.json')).write_text(json.dumps(values,ensure_ascii=False))


if __name__=='__main__':
    if len(sys.argv)==2:
        build(Path(sys.argv[1]))
    else:
        print(json.dumps(tally(json.loads(Path(sys.argv[1]).read_text()),
                              [json.loads(Path(p).read_text()) for p in sys.argv[2:]]),indent=2))
