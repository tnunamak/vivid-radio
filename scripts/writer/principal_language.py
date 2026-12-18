"""Exploratory, after hearing the studio trials. No grading of human taste."""
from collections import Counter
from pathlib import Path
from statistics import median
import sys
from principal_main import cases, jobs, checked, tokens, training_spans


def phrases(w,n):
    return {tuple(w[i:i+n]) for i in range(len(w)-n+1)}


def loop(w):
    # Longest consecutive three-or-more copies of the same 3–40 word unit.
    best=0
    for k in range(3,min(40,len(w)//3)+1):
        run=0
        for a,b in zip(w,w[k:]):
            run=run+1 if a==b else 0
            if run>=2*k:
                best=max(best,run+k)
    return best


def stats(songs):
    same=Counter(p for w in songs for p in phrases(w,5))
    return dict(n=len(songs),vocabulary=median(len(set(w)) for w in songs),
                long_loop=sum(loop(w)>=40 for w in songs),
                shared_five=sum(any(same[p]>1 for p in phrases(w,5)) for w in songs))


def report(root):
    rows=checked(root/'principal-main-01',jobs())
    _,refs=training_spans(root)
    # Exclude set line counts and forced refrains. Same 80-word window, common
    # complete requests per decode. One song per request in each comparison.
    for seed in (0,1):
        pools={}
        for r in rows:
            j=r['job']
            if j['case']>=36 or j['seed']%2!=seed:
                continue
            w=tokens(r['text'])
            pool=pools.setdefault((j['arm'],j['planned']),{})
            if len(w)>=80 and r['finish']=='stop':
                pool[j['case']]=w[:80]
        ids=sorted(set.intersection(*(set(p) for p in pools.values())))
        human=[w[:80] for w in refs if len(w)>=80]
        if not ids or len(human)<len(ids):
            raise ValueError('Insufficient comparable texts')
        print('seed',seed,'common',len(ids),'of 36, human eligible',len(human),'of',len(refs))
        for start in range(0,len(human)-len(ids)+1,len(ids)):
            print('human',stats(human[start:start+len(ids)]))
        for label,p in sorted(pools.items()):
            print(label,'eligible',len(p),stats([p[i] for i in ids]))
    for arm in ('base','breadth'):
        for planned in (False,True):
            sample=[r for r in rows if r['job']['arm']==arm and r['job']['planned']==planned and r['job']['case']<12]
            echoes=sum(bool(phrases(tokens(cases()[r['job']['case']][0]),3)&phrases(tokens(r['text']),3)) for r in sample)
            possible=sum(len(tokens(cases()[r['job']['case']][0]))>=3 for r in sample)
            print(arm,planned,'open prompt 3-word echo',echoes,'of',possible,'eligible, total',len(sample))


if __name__=='__main__':
    report(Path(sys.argv[1]))
