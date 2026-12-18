"""Supplement the pooled report with the prespecified stratified intervals and conflict probes."""
import random
from pathlib import Path
from statistics import mean
import sys

from principal import run
from principal_main import cases, jobs, checked
from principal_report import metrics


def interval(deltas):
    if len(deltas)!=36:
        raise ValueError('Expected 12 requests per stratum')
    strata=[deltas[i:i+12] for i in (0,12,24)]
    rand=random.Random(13171)
    draws=sorted(sum(sum(rand.choices(block,k=12)) for block in strata)/36 for _ in range(10000))
    return tuple(round(x,4) for x in (mean(deltas),draws[249],draws[9749]))


def conflicts():
    # First decode in each of the twelve story requests, same order and same seed.
    edited=[]
    for job in jobs():
        i=job['case']
        if not (24<=i<36 and job['planned'] and job['seed']%2==0):
            continue
        rule=cases()[i][2]
        wrong={'!':'Make the hook repeat the word '+rule[1:]+'.',
               '^':'Open with the exact line here we are again.',
               '$':'End with the exact line here we are again.'}.get(rule[0],'Never use the word '+rule+'.')
        edited.append(dict(job,prompt=job['prompt']+'\nOptional suggestion: '+wrong))
    return edited


def key(job):
    return job['case'],job['arm'],job['planned'],job['seed']%2


def audit(root, probe):
    records=checked(root/'principal-main-01',jobs())
    rows={key(r['job']):metrics(r,set()) for r in records}
    for field in ['raw','pass_all']:
        for factor in ['adapter','plan']:
            deltas=[]
            for i in range(12,48):
                pair=[[],[]]
                for (case,arm,planned,_),m in rows.items():
                    if case==i:
                        pair[arm=='breadth' if factor=='adapter' else planned].append(m[field])
                assert list(map(len,pair))==[4,4]
                deltas.append(mean(pair[1])-mean(pair[0]))
            print(field,factor,interval(deltas))
    for arm in ['base','breadth']:
        for p in [False,True]:
            count=lambda ids:sum(m['pass_all'] for (i,a,h,_),m in rows.items() if a==arm and h==p and i in ids)
            print(arm,p,'prohibitions',count([i for i in range(12,36) if cases()[i][2].startswith('!')]),
                  'line counts',count(range(36,42)),'returns',count(range(42,48)))
    if not probe:
        return
    run(root,'principal-conflict-01',conflicts())
    bad=checked(root/'principal-conflict-01',conflicts())
    for arm in ['base','breadth']:
        pairs=[(rows[key(r['job'])]['pass_all'],metrics(r,set())['pass_all']) for r in bad if r['job']['arm']==arm]
        print(arm,'clean passes, new failures, recovered /12',sum(a for a,b in pairs),
              sum(a and not b for a,b in pairs),sum(b and not a for a,b in pairs))


if __name__=='__main__':
    audit(Path(sys.argv[1]),sys.argv[2:]==['--conflict'])
