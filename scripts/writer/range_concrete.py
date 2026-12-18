"""Exploratory follow-up. Change directions only, retaining subjects and seeds."""
import json
import os
from pathlib import Path
import sys

from range_report import pair, usable
from range_sample import JOBS, SUBJECTS, WRITERS, SYSTEM, adapter, sample, save, sha, read, verify

SUBSET = (0,1,3,6,8,9)
DIRECTIONS = (
    'Tell it in four different verses. No chorus. Sing every line only once, ending on a new thought.',
    'Start with a four-line chorus. Sing that same chorus word for word after each of three short verses. Write every repeat out.',
    'Just twelve short lines in total. Two four-line verses and a four-line ending. Finish there.',
    'Write six full verses of eight lines each. Aim for 350 words, taking the story somewhere new in each verse.',
)
INDICES = [4*i+j for i in SUBSET for j in range(4)]
REQUESTS = [(SUBJECTS[i//4]+' '+DIRECTIONS[i%4],JOBS[i][1]) for i in INDICES]


def outcomes(rows):
    if len(rows)!=len(REQUESTS):
        raise ValueError('Missing attempts')
    return [pair(rows[i],rows[i+1],i//2%2)['pass_both'] for i in range(0,len(rows),2)]


def run(root,generate):
    dest = root/'range-01/concrete'
    dest.mkdir(mode=0o700,exist_ok=True)
    manifest = dict(jobs=[list(p) for p in REQUESTS],system=SYSTEM,script=sha(Path(__file__)),
                    sampler=sha(Path(__file__).with_name('sample_scaling.py')),
                    adapters={arm:sha(adapter(root,arm)) for arm in WRITERS})
    if generate and not (dest/'plan.json').exists():
        save(dest/'plan.json',manifest)
    if read(dest/'plan.json')!=manifest:
        raise ValueError('Follow-up changed')
    for arm in WRITERS:
        old = verify(dest.parent/'drafts',arm)
        if generate:
            sample(root,dest,arm,adapter(root,arm),prompts=REQUESTS,system=SYSTEM)
        rows = list(map(json.loads,(dest/(arm+'.jsonl')).read_text().splitlines()))
        if any((r['prompt'],r['seed'])!=job or r['arm']!=arm or r['digest']!=manifest['adapters'][arm]
               for r,job in zip(rows,REQUESTS,strict=True)):
            raise ValueError('Mismatched follow-up')
        for name,group in [('original',[old[i] for i in INDICES]),('concrete',rows)]:
            flags=outcomes(group)
            print(arm,name,'returns',sum(flags[::2]),'length',sum(flags[1::2]),
                  'failed',[i for i,r in enumerate(group) if not usable(r)],'pairs',flags,flush=True)


if __name__=='__main__':
    os.umask(0o077)
    run(Path(sys.argv[1]).resolve(),'--generate' in sys.argv)
