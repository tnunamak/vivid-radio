"""Corrective experiment. The sampler constrains only blank lines and a supplied literal."""
from pathlib import Path
import os
import sys
import json
from principal import pilot, run
from principal_check import ORDERS, checked, analyze, training_spans


def grammar(count, first=None):
    if count not in (3,4):
        raise ValueError('unexpected group count')
    head = 'line' if first is None else json.dumps(first)
    chorus = r' "\n" '.join([head]+['line']*3)
    root = r' "\n\n" '.join([chorus]+['section']*(count-1))
    return 'root ::= '+root+'\n'+r'''section ::= line ("\n" line)*
line ::= [^\n\r\t \[\]] [^\n\r\[\]]*
'''


def layout_jobs():
    return [dict(j,grammar=grammar(max(ORDERS[j['case']])+1,'I saved you the window' if j['case']==3 else None))
            for j in pilot() if j['case'] in ORDERS]


def audit(root):
    rows=checked(root/'principal-layout-01',layout_jobs())
    corpus,_=training_spans(root)
    stats=[analyze(r,corpus) for r in rows]
    for r in stats:
        print(r['arm'],r['case'],r['seed'],r['groups'],r['words'],r['seconds'],r['issues'])
    return stats


if __name__=='__main__':
    os.umask(0o077)
    root=Path(sys.argv[1]).resolve()
    if '--run' in sys.argv:
        run(root,'principal-layout-01',layout_jobs())
    audit(root)
