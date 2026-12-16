"""Aggregate private training status, without printing text, titles or artist IDs."""
import json,sys
from pathlib import Path
from collections import Counter
from select_songs import read
from train import sha


def status(root):
    likes=list(read(root/'favorites.jsonl'))
    cache={int(f.stem) for f in (root/'screen').glob('*.json')}
    info={'screened':len(cache)}
    data=root/'frozen'
    batch=[]
    if (data/'manifest.json').exists():
        meta=json.loads((data/'manifest.json').read_text())
        if sha(data/'batch.jsonl')!=meta['sha256']:
            raise ValueError('Batch differs from manifest')
        batch=list(read(data/'batch.jsonl'))
        info.update(batch=len(batch),tokens=meta['tokens'],sha256=meta['sha256'])
    log=root/'run-01/steps.jsonl'
    steps=[]
    if log.exists():
        for line in log.read_text().splitlines(keepends=True):
            if line.endswith('\n'):
                steps.append(json.loads(line))
    if steps:
        last=steps[-1]
        if last['step']>len(batch) or last['step']!=len(steps):
            raise ValueError('Invalid step count')
        if json.loads((root/'run-01/run.json').read_text())['data']['sha256']!=info['sha256']:
            raise ValueError('Steps belong to a different edition')
        info.update(steps=len(steps),processed=last['tokens'],peak_bytes=last['peak_bytes'])
        if len(steps)>16:
            info['steady_tokens_per_second']=(last['tokens']-steps[15]['tokens'])/(last['seconds']-steps[15]['seconds'])
    selected={row['id'] for row in batch}
    used={row['id'] for row in batch[:len(steps)]}
    for group in ('playlist','likes'):
        rows=[v for v in likes if v['group']==group]
        eligible=[v['id'] for v in rows if v['status']=='eligible']
        info[group]=dict(total=len(rows),eligible=len(eligible),screened=sum(i in cache for i in eligible),
                         frozen=sum(i in selected for i in eligible),trained=sum(i in used for i in eligible),
                         reasons=dict(Counter(v['status'] for v in rows if v['status']!='eligible')))
    return info


if __name__=='__main__':
    print(json.dumps(status(Path(sys.argv[1])),indent=2))
