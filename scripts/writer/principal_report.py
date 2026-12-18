"""Read all four matched cells. Unscored requests never become automatic wins."""
from collections import Counter
from pathlib import Path
from statistics import mean, median
import sys

from principal_main import cases, jobs, checked, score, spans, tokens, longest_run, training_spans, groups
from breadth_report import interval
from principal_roles import strip_roles


def metrics(r, corpus):
    j = r['job']
    text = r['text']
    rule = cases()[j['case']][2]
    if 'grammar' in j:
        try:
            text=strip_roles(text,max(rule)+1)
        except ValueError:
            text=''
    valid = bool(tokens(text)) and r['finish']=='stop' and longest_run(text)<8
    match = score(text, rule, j['planned'])
    return dict(valid=valid, overlap=bool(spans(text)&corpus),
                pass_all=None if match is None else bool(valid and match),
                raw=None if match is None else bool(valid and score(text,rule,False)),
                seconds=r['seconds'], words=len(tokens(text)), sections=len(groups(text)),
                opening=tuple(tokens(text)[:5]))


def report(root):
    rows=checked(root/'principal-main-01',jobs())
    corpus,_=training_spans(root)
    results={}
    for row in rows:
        j=row['job']
        key=j['arm'],j['planned']
        by_case=results.setdefault(key,{})
        by_case.setdefault(j['case'],[]).append(metrics(row,corpus))
    for key,block in sorted(results.items()):
        all_rows=sum(block.values(),[])
        scored=[s for s in all_rows if s['pass_all'] is not None]
        print(key, 'valid /96',sum(s['valid'] for s in all_rows),
              'flags',sum(s['overlap'] for s in all_rows),
              'raw, assembled /72',*[sum(s[k] for s in scored) for k in ('raw','pass_all')],
              'median sec',round(median(s['seconds'] for s in all_rows),1))
        print('explicit returns /12',sum(s['pass_all'] for i in range(42,48) for s in block[i]))
        print('passes by stratum /24',[sum(s['pass_all'] for i in range(n,n+12) for s in block[i]) for n in (12,24,36)])
        open_rows=sum([block[i] for i in range(12)],[])
        print('open section counts',dict(Counter(s['sections'] for s in open_rows)),
              'same opening across seeds /12',sum(block[i][0]['opening']==block[i][1]['opening'] for i in range(12)))
    for contrast in ('adapter','plan'):
        for field in ('raw','pass_all'):
            def value(i,treatment,seed):
                return mean(block[i][seed][field] for (arm,planned),block in results.items()
                            if (arm=='breadth' if contrast=='adapter' else planned)==treatment)
            effects=[[value(i,True,seed)-value(i,False,seed) for i in range(12,48)] for seed in range(2)]
            ci=interval([mean(d) for d in zip(*effects)])
            print(contrast,field,'by seed',[round(mean(e),3) for e in effects],
                  'paired mean, 95% interval',*[round(ci[k],3) for k in ('mean','lo','hi')])


if __name__=='__main__':
    report(Path(sys.argv[1]))
