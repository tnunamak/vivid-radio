"""Rotate the same three supplied ideas through every position. Local development only."""
import json
import os
from pathlib import Path
import random
import sys
import time
from urllib.request import Request, urlopen
from train import sha

MANIFEST = '8e6793f0bf78bc5d7d7c17fb3779031828623cc56a83d45491f5205157ba4fb9'


def tasks(jobs):
    trials = []
    for j in jobs:
        for start in range(3):
            trials.append((j,[(start+i)%3 for i in range(3)]))
    random.Random(9123).shuffle(trials)
    return trials


def generate(root):
    src = root/'workshop-01/plan.json'
    if sha(src)!=MANIFEST:
        raise ValueError('Changed pitch sheets')
    plan = json.loads(src.read_text())
    order = tasks(plan['jobs'])
    dest = root/'order-01'
    dest.mkdir(mode=0o700,exist_ok=True)
    output = dest/'drafts.jsonl'
    past = list(map(json.loads,output.read_text().splitlines())) if output.exists() else []
    if [(x['seed'],x['order']) for x in past]!=[(j['seed'],o) for j,o in order[:len(past)]]:
        raise ValueError('Unexpected partial run')
    model = past[0]['model'] if past else None
    with output.open('a') as out:
        for job,permutation in order[len(past):]:
            content = json.dumps(dict(listener=job['note'],pitches=[job['pitches'][i] for i in permutation]),ensure_ascii=False)
            args = dict(plan['settings'], model='current', seed=job['seed'], reasoning_effort='none',
                        messages=[dict(role='system',content=plan['system']),dict(role='user',content=content)])
            req = Request('http://127.0.0.1:5051/v1/chat/completions',json.dumps(args).encode(),
                          {'Content-Type':'application/json'})
            with urlopen(req,timeout=150) as response:
                answer = json.load(response)
            model = model or answer['model']
            if answer['model']!=model or 'Qwen4-35B-A3B' not in model:
                raise ValueError('Changed model')
            c = answer['choices'][0]
            print(json.dumps(dict(seed=job['seed'],order=permutation,model=model,
                  finish=c['finish_reason'],text=c['message'].get('content'))),file=out,flush=True)
            time.sleep(.5)


if __name__=='__main__':
    os.umask(0o077)
    generate(Path(sys.argv[1]))
