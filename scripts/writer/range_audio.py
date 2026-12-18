"""Audition opposite directions without changing any sung words."""
import os
from pathlib import Path
import sys
import time

from breadth_audio import render, tagged
from lyric_evidence import tokens
from range_sample import JOBS, MUSIC, WRITERS, freeze, verify

TITLES = {i:(('After the Last Coat','Saturday Regulars')[i//4],) for i in (0,1,4,5)}


def payload(row,arm,i,digest):
    if i not in TITLES or (row['prompt'],row['seed'])!=JOBS[i] or row['arm']!=arm or row['digest']!=digest:
        raise ValueError('Wrong recording inputs')
    if row['finish']!='stop' or not tokens(row['text'] or ''):
        return None
    return dict(model='ace-music-v1-flash',seed=57422+i//4,duration=185,
                tags=MUSIC[i//4],lyrics=tagged(row['text']))


if __name__=='__main__':
    os.umask(0o077)
    root = Path(sys.argv[1]).resolve()
    dest = freeze(root)
    (dest.parent/'takes').mkdir(exist_ok=True,mode=0o700)
    for arm in WRITERS:
        for i in TITLES:
            path = dest/(arm+'.jsonl')
            while not path.exists() or path.read_bytes().count(b'\n')<=i:
                time.sleep(20)
            row = verify(dest,arm,partial=True)[i]
            render(dest.parent,arm,i,row,make_request=payload,titles=TITLES)
