"""Build a local run report. Only aggregates go into the portable chart."""
import json
import math
import os
from pathlib import Path
from statistics import mean
import sys

from range_concrete import INDICES, outcomes, run
from range_report import pair, usable, checks, interval
from range_sample import WRITERS, read, verify, sha


def records(file):
    return [json.loads(line) for line in file.read_text().splitlines()]


def batches(rows, size):
    if not rows or len(rows)%size:
        raise ValueError('Incomplete loss history')
    for step,r in enumerate(rows,1):
        if r['step']!=step or not math.isfinite(r['loss']) or r['loss']<=0:
            raise ValueError('Invalid training step')
    return [round(mean(r['loss'] for r in rows[i:i+size]),5) for i in range(0,len(rows),size)]


def history(folder):
    if not (folder/'complete').exists():
        raise ValueError('Unfinished run')
    validation = {str(r['step']):r for r in records(folder/'loss.jsonl')}
    curve, seconds, peak = [], 0, 0
    for stage,n in [('first',1400),('fresh',2800)]:
        rows = records(folder/stage/'steps.jsonl')
        receipt = read(folder/stage/'receipt.json')
        if len(rows)!=n or receipt['steps']!=n or receipt['digest']!=validation[stage]['digest']:
            raise ValueError('Mismatched checkpoint')
        curve.extend(batches(rows,100))
        seconds += rows[-1]['seconds']
        peak = max(peak,max(r['peak_bytes'] for r in rows))
    tests = [validation[k] for k in ('0','first','fresh')]
    if any(r['artists']!=131 or len(r['losses'])!=131 or
           not math.isclose(mean(v[0] for v in r['losses']),r['loss']) for r in tests):
        raise ValueError('Invalid held-out scores')
    return dict(curve=curve,minutes=round(seconds/60),peak=round(peak/2**30,1),
                held=[r['loss'] for r in tests],artists=tests[-1]['beats_base'])


def collect(root):
    folder = root/'range-01'
    plan = read(folder/'plan.json')
    if plan['validation']!=sha(root/'breadth-01/validation.json'):
        raise ValueError('Wrong validation set')
    run(root,False)
    results=[]
    for arm,source in zip(WRITERS,['breadth-01','range-01'],strict=True):
        rows = verify(folder/'drafts',arm)
        follow = records(folder/'concrete'/(arm+'.jsonl'))
        main = [pair(rows[i],rows[i+1],i//2%2)['pass_both'] for i in range(0,48,2)]
        subset = outcomes([rows[i] for i in INDICES])
        concrete = outcomes(follow)
        results.append(dict(**history(root/source),main=main,
            before=sum(subset),after=sum(concrete),short=sum(concrete[1::2]),
            failed=sum(not usable(r) for r in rows),
            literal=sum(usable(r) and checks(i,r['text']) for i,r in enumerate(rows[64:],24))))
    diff = [b-a for a,b in zip(results[0]['main'],results[1]['main'],strict=True)]
    ci = interval([(a+b)/2 for a,b in zip(diff[::2],diff[1::2])])
    return dict(runs=results,ci=[ci['lo'],ci['hi']],tokens=plan['targets'])


def build(root):
    data = collect(root)
    page = Path(__file__).with_suffix('.html').read_text()
    dest = root/'range-01'/'Dashboard.html'
    tmp = dest.with_suffix('.part')
    tmp.write_text(page.replace('/*DATA*/',json.dumps(data,allow_nan=False)))
    tmp.replace(dest)
    print(dest)


if __name__=='__main__':
    os.umask(0o077)
    build(Path(sys.argv[1]).resolve())
