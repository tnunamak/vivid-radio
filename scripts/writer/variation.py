"""Private descriptive comparisons. Same-request pairs, never a quality score."""
from collections import Counter
import json
from pathlib import Path
from statistics import median
import sys

from hook_audit import lines
from sample_scaling import REQUESTS, SEEDS
from train import sha


def load(folder, arm, digest):
    rows=list(map(json.loads,(folder/(arm+'.jsonl')).read_text().splitlines()))
    expected=[(request,18000+2*i+j) for i,request in enumerate(REQUESTS) for j in range(2)]
    if [(r['prompt'],r['seed']) for r in rows]!=expected or any(
            r['arm']!=arm or r['digest']!=digest for r in rows):
        raise ValueError('Incomplete or mismatched scaling arm')
    return rows


def compare(pairs):
    count=Counter()
    gaps=[]
    for a,b in pairs:
        if a['prompt']!=b['prompt']:
            raise ValueError('Unmatched requests')
        count['pairs']+=1
        if any(r['finish']!='stop' or not (r['text'] or '').strip() for r in (a,b)):
            count['unfinished_or_empty']+=1
            continue
        x,y=(Counter(lines(r['text'])) for r in (a,b))
        gaps.append(abs(len(a['text'].split())-len(b['text'].split())))
        count['both_have_eligible_lines']+=bool(x and y)
        count['share_line']+=bool(x.keys() & y.keys())
        count['share_repeated_line']+=any(x[l]>=2 and y[l]>=2 for l in x.keys() & y.keys())
    return dict(count,median_absolute_word_gap=median(gaps) if gaps else None)


def report(root):
    src=root/'scaling-01'
    drafts=src/'drafts'
    base=load(drafts,'base',sha(root/'run-01/step-1495/audition.gguf'))
    by_arm={'base':base}
    result={}
    for seed in SEEDS:
        for name,path in [('C','fresh/step-700'),('D','sparse/step-1400')]:
            label=f'{seed}-{name}'
            source=drafts/(label+'.jsonl')
            if not source.exists() or len(source.read_text().splitlines())<2*len(REQUESTS):
                result[label]='pending'
                continue
            rows=load(drafts,label,sha(src/str(seed)/path/'audition.gguf'))
            by_arm[label]=rows
            result[label+'_vs_base']=compare(zip(base,rows))
        c,d=f'{seed}-C',f'{seed}-D'
        if c in by_arm and d in by_arm:
            result[f'{seed}_C_vs_D']=compare(zip(by_arm[c],by_arm[d]))
    for label,rows in by_arm.items():
        result[label+'_same_writer']=compare(zip(rows[::2],rows[1::2]))
    for name in ('C','D'):
        arms=[by_arm.get(f'{seed}-{name}') for seed in SEEDS]
        if all(arms):
            result[name+'_across_training_seeds']=compare(zip(*arms))
    return result


if __name__=='__main__':
    print(json.dumps(report(Path(sys.argv[1])),indent=2))
