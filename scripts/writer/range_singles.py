"""Same discovery subjects and audio settings, explicit directions, previous writer."""
import json
import os
from pathlib import Path
import sys

from breadth_audio import render, tagged
from range_audio import TITLES
from range_concrete import REQUESTS, adapter, read, save, sha, usable
from range_sample import MUSIC


def payload(row, arm, i, digest):
    if arm!='prior' or row['digest']!=digest or row['arm']!=arm or (row['prompt'],row['seed'])!=REQUESTS[i]:
        raise ValueError('Mismatched follow-up draft')
    if not usable(row):
        return None
    return dict(model='ace-music-v1-flash',seed=57422,duration=185,tags=MUSIC[0],lyrics=tagged(row['text']))


def record(root):
    source = root/'range-01/concrete'
    dest = source/'disco'
    folder = dest/'drafts'
    folder.mkdir(mode=0o700,parents=True,exist_ok=True)
    (dest/'takes').mkdir(mode=0o700,exist_ok=True)
    plan = read(source/'plan.json')
    if plan['adapters']['prior']!=sha(adapter(root,'prior')) or plan['jobs']!=[list(p) for p in REQUESTS]:
        raise ValueError('Changed plan')
    for name,data in [('plan.json',plan),('prior.json',dict(plan=sha(source/'plan.json'),adapter=plan['adapters']['prior']))]:
        if not (folder/name).exists():
            save(folder/name,data)
        if read(folder/name)!=data:
            raise ValueError('Changed manifest')
    rows=(source/'prior.jsonl').read_text().splitlines()
    for i in (0,1):
        render(dest,'prior',i,json.loads(rows[i]),make_request=payload,titles=TITLES)


if __name__=='__main__':
    os.umask(0o077)
    record(Path(sys.argv[1]).resolve())
