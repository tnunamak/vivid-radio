"""Score both directions on every subject, with errors included in the denominator."""
from collections import Counter
import json
from pathlib import Path
from statistics import mean
import sys

from ballots import spans
from breadth_report import checks, interval, longest_run, training_spans
from range_sample import WRITERS, adapter, freeze, verify
from range_trial import controls, LENGTH, RETURN, measure, read, sha, tokens


def usable(row):
    text = row['text'] or ''
    w = tokens(text)
    runs = Counter(zip(w,w[1:],w[2:],w[3:]))
    return bool(row['finish']=='stop' and w and longest_run(text)<8
                and max(runs.values(),default=0)<=.2*max(1,len(w)-3))


def pair(lo,hi,axis):
    if axis not in (0,1):
        raise ValueError('Bad axis')
    x,y = [measure(r['text'] or '') for r in (lo,hi)]
    ok = usable(lo) and usable(hi)
    bounds = (RETURN,LENGTH)[axis]
    success = ok and controls(lo['text'])[1-axis]==bounds[0] and controls(hi['text'])[1-axis]==bounds[-1]
    return dict(pass_both=success,usable=ok,delta=y[1-axis]-x[1-axis],other=y[axis]-x[axis])


def report(rows,corpus):
    if len(rows)!=76:
        raise ValueError('Missing attempts')
    effects = [pair(rows[i],rows[i+1],i//2%2) for i in range(0,64,2)]
    scores = [int(r['pass_both']) for r in effects]
    for label,start,end in [('primary',0,24),('paraphrase',24,32)]:
        for axis,name in enumerate(('return','length')):
            group = effects[start+axis:end:2]
            valid = [r for r in group if r['usable']]
            print(label,name,'achieved',sum(r['pass_both'] for r in group),'of',len(group),
                  'ordered',sum(r['delta']>0 for r in valid),'usable',len(valid),
                  'avg shift',round(mean(r['delta'] for r in valid),4) if valid else None,
                  'other axis',round(mean(r['other'] for r in valid),4) if valid else None)
    print('matched primary subjects', [i for i,v in enumerate(scores[:24]) if v])
    print('unfinished',[i for i,r in enumerate(rows) if r['finish']!='stop' or not tokens(r['text'] or '')],
          'unusable',[i for i,r in enumerate(rows) if not usable(r)],
          'overlaps',[i for i,r in enumerate(rows) if spans(r['text']) & corpus])
    print('ordinary literal passes',[i for i,r in enumerate(rows[64:],24) if usable(r) and checks(i,r['text'])])
    return scores


def run(root):
    folder = root/'range-01'
    dest = freeze(root)
    corpus,_ = training_spans(root)
    scores = {}
    for arm in WRITERS:
        if read(dest/(arm+'.json'))['adapter']!=sha(adapter(root,arm)):
            raise ValueError('Changed adapter')
        rows = verify(dest,arm)
        print(arm)
        scores[arm]=report(rows,corpus)
        if arm=='prior':
            old = (root/'breadth-01/drafts/fresh.jsonl').read_text().splitlines()[24:]
            print('unchanged exact generations',sum(r['text']==json.loads(s)['text'] for r,s in zip(rows[64:],old,strict=True)))
    gains = [y-x for x,y in zip(scores['prior'],scores['guided'],strict=True)]
    blocks = [(a+b)/2 for a,b in zip(gains[:24:2],gains[1:24:2],strict=True)]
    print('change in paired pass proportion',interval(blocks))
    print('primary gains',gains[:24].count(1),'losses',gains[:24].count(-1))
    for folder in [root/'breadth-01',folder]:
        losses = {r['step']:r for r in map(json.loads,(folder/'loss.jsonl').read_text().splitlines())}
        print(folder.name,'blank losses',{k:r['loss'] for k,r in losses.items()})
        if folder.name=='breadth-01':
            prior = losses['fresh']['losses']
        else:
            print('blank loss change',interval([a[0]-b[0] for a,b in zip(losses['fresh']['losses'],prior,strict=True)]))


if __name__=='__main__':
    run(Path(sys.argv[1]).resolve())
