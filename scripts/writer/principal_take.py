"""Fresh single takes for the chosen private path only."""
import json
import os
from pathlib import Path
import sys
from principal import run, save, sha
from principal_roles import task, strip_roles
from principal_main import score
from principal_check import checked, groups, assemble
from breadth_audio import tagged

HOLDOUT=Path(__file__).with_name('principal_holdout.json')


def inputs(arm,layout):
    if sha(HOLDOUT)!='aaf9aff1a1745993b000477d2c6a5427c0731b080806e4b0a6d9d05754b09f98':
        raise ValueError('Changed holdout')
    result=[]
    for i,(note,caption) in enumerate(json.loads(HOLDOUT.read_text())):
        j=dict(case=i,seed=105672+i,arm=arm,prompt=note+'\nRecording: '+caption)
        result.append(task(j,i-1) if layout and i>=4 else j)
    return result


def package(r):
    j=r['job']
    i=j['case']
    if r['finish']!='stop' or not r['text'].strip():
        return None
    text=r['text']
    if 'grammar' in j:
        order=[0,1,0,2,0]+([3,0] if i==5 else [])
        try:
            text=strip_roles(text,i-1)
        except ValueError:
            return None
        if not score(text,order,True):
            return None
        text=assemble(groups(text),order)
    return tagged(text)+'\n\n[End]'


if __name__=='__main__':
    os.umask(0o077)
    root=Path(sys.argv[1]).resolve()
    arm=sys.argv[2]
    if arm not in ('base','breadth') or sys.argv[3] not in ('free','layout'):
        raise ValueError('Choose arm and form')
    jobs=inputs(arm,sys.argv[3]=='layout')
    run(root,'principal-takes-01',jobs)
    rows=checked(root/'principal-takes-01',jobs)
    dest=root/'principal-audio-01'/'sections.json'
    sections=[package(r) for r in rows]
    if not dest.exists():
        save(dest,sections)
    if json.loads(dest.read_text())!=sections:
        raise ValueError('Changed sections')
    print('assembled',sum(bool(s) for s in sections))
