"""Private matched render. No listener registration, playlist or station edits."""
import json
import os
from pathlib import Path
import re
import sys
from ballots import spans
from breadth_audio import render
from breadth_report import training_spans
from principal import sha, save
from principal_take import HOLDOUT, inputs

ARMS=('studio','principal')


def stamp(path,value):
    if not path.exists():
        save(path,value)
    if json.loads(path.read_text())!=value:
        raise ValueError('Changed evidence '+path.name)


def record(root):
    inputs('base',False)
    dest=root/'principal-audio-01'
    drafts=dest/'drafts'
    drafts.mkdir(exist_ok=True,mode=0o700)
    (dest/'takes').mkdir(exist_ok=True,mode=0o700)
    corpus,_=training_spans(root)
    cases=json.loads(HOLDOUT.read_text())
    files={a:[dest/f'{a}{i}.json' for i in range(6)] for a in ARMS}
    plan=drafts/'plan.json'
    stamp(plan,{a:[sha(f) for f in paths] for a,paths in files.items()})
    for arm in ARMS:
        stamp(drafts/(arm+'.json'),dict(plan=sha(plan),adapter=arm))
    titles={i:[f'Request {i+1}'] for i in range(6)}
    for i,(note,caption) in enumerate(cases):
        pair={a:json.loads(files[a][i].read_text()) for a in ARMS}
        if any((r['note'],r['caption'],r['mode'],r['i'])!=(note,caption,a,i) for a,r in pair.items()):
            raise ValueError('Mismatched recording')
        if any(not r.get('final') for r in pair.values()):
            print('unavailable pair',i,flush=True)
            continue
        if any(spans(re.sub(r'\[[^\]]*\]','',r['final']['lyrics'])) & corpus for r in pair.values()):
            print('overlap hold',i,flush=True)
            continue
        for arm in ARMS[::1 if i%2 else -1]:
            row=pair[arm]
            row['prompt']=note
            def payload(r,a,index,digest):
                if digest!=a or index!=i:
                    raise ValueError('Wrong arm')
                return dict(model='ace-music-v1-flash',seed=71352+i,duration=180,
                            tags=caption,lyrics=r['final']['lyrics'])
            render(dest,arm,i,row,make_request=payload,titles=titles)


if __name__=='__main__':
    os.umask(0o077)
    record(Path(sys.argv[1]).resolve())
