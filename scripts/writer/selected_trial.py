"""Compare writing from one confirmed idea with direct drafting from all three."""
import json
import os
from pathlib import Path
import sys
import time
from urllib.request import Request, urlopen
from duel_trial import evaluate
from order_report import analyze
from order_trial import MANIFEST
from train import sha


def run(root):
    src = root/'workshop-01/plan.json'
    if sha(src)!=MANIFEST:
        raise ValueError('Changed pitches')
    plan = json.loads(src.read_text())
    jobs = plan['jobs']
    def read(name):
        return list(map(json.loads,(root/'order-01'/name).read_text().splitlines()))
    duels = read('duels-schema.jsonl')
    drafts = read('drafts.jsonl')
    analyze(jobs,drafts,False)
    result = evaluate(jobs,duels)
    if result['calls']['invalid'] or result['confirmed']!=17:
        raise ValueError('Different selection trial')
    baseline = {r['seed']:r for r in drafts if r['order']==[0,1,2]}
    model = drafts[0]['model']
    if any(r['model']!=model for r in duels):
        raise ValueError('Unmatched model')
    plan['system'] = plan['system'].replace('Audition these three workshop ideas silently. Choose the one that best serves the listener, or improve it.',
        'Use the selected workshop idea if it serves the listener, or improve it.')
    plan.update(model=model,selection=sha(root/'order-01/duels-schema.jsonl'),
                baseline=sha(root/'order-01/drafts.jsonl'),challenger='selected')
    dest = root/'selected-01'
    dest.mkdir(mode=0o700,exist_ok=True)
    manifest = dest/'plan.json'
    if not manifest.exists():
        with manifest.open('x') as f:
            json.dump(plan,f)
    if json.loads(manifest.read_text())!=plan:
        raise ValueError('Changed experiment')
    path = dest/'drafts.jsonl'
    existing = list(map(json.loads,path.read_text().splitlines())) if path.exists() else []
    expected = [(j['seed'],s) for j in jobs for s in (0,1)]
    if [(r['seed'],r['scale']) for r in existing]!=expected[:len(existing)]:
        raise ValueError('Changed partial run')
    with path.open('a') as f:
        for job in jobs:
            seed = job['seed']
            winner = result['winners'].get(seed)
            for scale in (0,1):
                if expected.index((seed,scale))<len(existing):
                    continue
                base = baseline[seed]
                row = dict(seed=seed,scale=scale,finish=base['finish'],seconds=None,
                           text=base['text'],selected=winner if scale else None)
                if scale and winner is not None:
                    content=json.dumps(dict(listener=job['note'],pitches=[job['pitches'][winner]]),ensure_ascii=False)
                    args=dict(plan['settings'],model='current',seed=seed,reasoning_effort='none',
                              messages=[dict(role='system',content=plan['system']),dict(role='user',content=content)])
                    req=Request('http://127.0.0.1:5051/v1/chat/completions',json.dumps(args).encode(),
                                {'Content-Type':'application/json'})
                    start=time.monotonic()
                    with urlopen(req,timeout=150) as response:
                        answer=json.load(response)
                    if answer['model']!=model:
                        raise ValueError('Changed model')
                    c=answer['choices'][0]
                    row.update(text=c['message'].get('content'),finish=c['finish_reason'],seconds=time.monotonic()-start)
                    time.sleep(.5)
                print(json.dumps(row),file=f,flush=True)


if __name__=='__main__':
    os.umask(0o077)
    run(Path(sys.argv[1]))
