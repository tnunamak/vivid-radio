"""Preflight paired single-pitch inputs locally. Never print lyrics or write ballots."""
from collections import Counter
import json
from pathlib import Path
import sys

from workshop import without_hooks


def paired(original, withheld):
    if without_hooks(original) != withheld:
        raise ValueError('Unexpected changes outside hook redaction')
    for source, clean in zip(original, withheld, strict=True):
        if len(source['pitches']) != 3:
            raise ValueError('Expected three alternatives')
        for slot, (pitch, context) in enumerate(zip(source['pitches'], clean['pitches'], strict=True)):
            if not pitch['hook'].strip():
                raise ValueError('Missing refrain')
            # Keep the sanitized performance notes on BOTH sides, down to punctuation.
            bare = dict(clean, pitches=[dict(context)])
            supplied = dict(clean, pitches=[dict(context, hook=pitch['hook'])])
            yield (source['seed'], slot), bare, supplied


def report(root):
    plans = [json.loads((root/name/'plan.json').read_text()) for name in ('workshop-01','workshop-02')]
    if {k:v for k,v in plans[0].items() if k!='jobs'} != {k:v for k,v in plans[1].items() if k!='jobs'}:
        raise ValueError('Workshop settings differ')
    original, withheld = [p['jobs'] for p in plans]
    keys = [key for key,_,_ in paired(original, withheld)]
    if len(set(keys))!=len(keys):
        raise ValueError('Duplicate case')
    changed = Counter()
    affected = set()
    for a,b in zip(original,withheld):
        for x,y in zip(a['pitches'],b['pitches']):
            for field in y:
                if x[field]!=y[field]:
                    changed[field]+=1
                    affected.add(a['seed'])
    return dict(requests=len(original),pairs=len(keys),changed=changed,affected=len(affected))


if __name__=='__main__':
    print(json.dumps(report(Path(sys.argv[1]))))
