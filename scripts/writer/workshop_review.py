"""Build two separately randomized ballots. Reject unreliable readers before scoring."""
from collections import Counter
import json
import os
from pathlib import Path
import random
import sys

from ballots import spans
from train import sha
from workshop import REQUESTS, TOPLINE_SHA


def pair(jobs, rows):
    drafts = {(r['seed'],r['scale']):r for r in rows}
    if len(rows)!=len(drafts) or set(drafts)!={(j['seed'],s) for j in jobs for s in (0,1)}:
        raise ValueError('Incomplete or duplicate drafts')
    return [(j['note'],*[drafts[j['seed'],s]['text'] or '' for s in (0,1)]) for j in jobs]


def blind(pairs, rng):
    tasks, key = [], {}
    def add(i, side, kind, texts):
        tag = '%016x'%rng.getrandbits(64)
        key[tag] = dict(index=i,kind=kind,right=side)
        tasks.append(dict(id=tag,request=pairs[i][0],left=texts[1-side],right=texts[side]))
    n = len(pairs)
    if n not in (17,24):
        raise ValueError('Unexpected workshop size')
    sides = [0,1]*(n//2)
    if n%2:
        sides.append(rng.getrandbits(1))
    rng.shuffle(sides)
    for i,(_,base,trained) in enumerate(pairs):
        add(i,sides[i],'main',[base,trained])
    for i in rng.sample(range(n),4):
        add(i,1-sides[i],'repeat',pairs[i][1:])
    for s in (0,1):
        eligible = [i for i,p in enumerate(pairs) if len(p[s+1].split())>=40]
        i = rng.choice(eligible)
        text = pairs[i][s+1]
        # Deliberately destroy syntax and progression while holding word count fixed.
        words = text.split()
        rng.shuffle(words)
        damaged = '\n'.join(' '.join(words[n:n+6]) for n in range(0,len(words),6))
        add(i,s,'damage',[damaged,text])
    rng.shuffle(tasks)
    return tasks,key


def controls(key, votes):
    """Expose quality checks and side choices even when neither reader qualifies."""
    if set(votes)!=set(key) or not set(votes.values())<={'left','right','tie','neither'}:
        raise ValueError('Missing or invalid votes')
    main,repeat={},{}
    damaged=[]
    sides=Counter()
    for k,item in key.items():
        i,kind,right=item['index'],item['kind'],item['right']
        if right not in (0,1) or kind not in ('main','repeat','damage'):
            raise ValueError('Invalid ballot key')
        if kind=='damage':
            damaged.append(votes[k]==('right' if right else 'left'))
            continue
        group=main if kind=='main' else repeat
        if i in group:
            raise ValueError('Duplicate comparison')
        group[i]=(right,votes[k])
        if kind=='main':
            sides[votes[k]]+=1
    if (len(main) not in (17,24) or set(main)!=set(range(len(main))) or len(damaged)!=2
            or len(repeat)!=4 or any(i not in main or main[i][0]==s for i,(s,_) in repeat.items())):
        raise ValueError('Missing or malformed controls')
    reverse={'left':'right','right':'left','neither':'neither','tie':'tie'}
    consistent=sum(reverse[v]==main[i][1] for i,(_,v) in repeat.items())
    return dict(undamaged=sum(damaged),consistent=consistent,positions=sides,
                passed=all(damaged) and consistent>=3)


def check(key, votes):
    report=controls(key,votes)
    if report['undamaged']!=2:
        raise ValueError('Failed damage control')
    if not report['passed']:
        raise ValueError('Inconsistent reversed pairs')
    return {item['index']:item['right'] if votes[k]=='right' else
            1-item['right'] if votes[k]=='left' else votes[k]
            for k,item in key.items() if item['kind']=='main'}


def tally(keys, votes):
    if len(keys)!=2 or len(votes)!=2:
        raise ValueError('Need two independent readers')
    a,b = [check(k,v) for k,v in zip(keys,votes)]
    counts = Counter()
    if set(a)!=set(b) or set(a)!=set(range(len(a))) or len(a) not in (17,24):
        raise ValueError('Unmatched review cases')
    for i in a:
        x,y = a[i],b[i]
        if x==y:
            counts[{0:'base',1:'adapter','neither':'neither','tie':'tie'}[x]]+=1
        else:
            counts['disagree']+=1
    return dict(requests=counts,readers=[dict(Counter(v.values())) for v in (a,b)])


def preference_bias(cases, key, votes):
    """Report side and length preferences on the main comparisons only."""
    check(key,votes)
    if len(cases)!=len(key) or {c['id'] for c in cases}!=set(key):
        raise ValueError('Wrong blind cases')
    count=Counter()
    for c in cases:
        k=c['id']
        if key[k]['kind']!='main':
            continue
        choice=votes[k]
        count[choice]+=1
        if choice in ('left','right'):
            other='left' if choice=='right' else 'right'
            diff=len(c[choice].split())-len(c[other].split())
            count['longer' if diff>0 else 'shorter' if diff<0 else 'equal_length']+=1
    return count


def against_specialist(plan, rows, other, drafts):
    if (plan['jobs'] != other['jobs'] or plan['system'] != other['instructions']
            or plan['source'] != other['source'] or other['weights'] != TOPLINE_SHA
            or any('hook' in p for j in plan['jobs'] for p in j['pitches'])):
        raise ValueError('Different specialist task')
    if any(r['scale']!='topline' for r in drafts):
        raise ValueError('Expected specialist drafts')
    pair(plan['jobs'], rows)
    result = [r for r in rows if r['scale']==0] + [dict(r,scale=1) for r in drafts]
    pair(plan['jobs'], result)
    return result


def build(dest, specialist=None):
    plan = json.loads((dest/'plan.json').read_text())
    rows = list(map(json.loads,(dest/'drafts.jsonl').read_text().splitlines()))
    if [j['note'] for j in plan['jobs']]!=list(REQUESTS):
        raise ValueError('Changed requests')
    if specialist:
        rows = against_specialist(plan, rows, json.loads((specialist/'plan.json').read_text()),
                                  list(map(json.loads,(specialist/'drafts.jsonl').read_text().splitlines())))
    pairs = pair(plan['jobs'],rows)
    if plan.get('challenger')=='selected':
        trial = {r['seed'] for r in rows if r['scale']==1 and r['selected'] is not None}
        if len(trial)!=17:
            raise ValueError('Changed number of confirmed pitches')
        pairs = [p for p,j in zip(pairs,plan['jobs']) if j['seed'] in trial]
    root = dest.parent
    source = root/'frozen/batch.jsonl'
    if sha(source)!=json.loads((root/'scaling-01/plan.json').read_text())['source']:
        raise ValueError('Changed training corpus')
    from tokenizers import Tokenizer
    tok = Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    corpus = set()
    for row in map(json.loads,source.read_text().splitlines()):
        corpus.update(spans(tok.decode([i for i in row['labels'] if i>=0])))
    audit = [dict(seed=r['seed'],scale=r['scale'],finish=r['finish'],seconds=r['seconds'],
                  words=len((r['text'] or '').split()),overlaps=len(spans(r['text']) & corpus)) for r in rows]
    out = (specialist or dest)/'review'
    out.mkdir(mode=0o700)
    (out/'audit.json').write_text(json.dumps(audit))
    for i in (1,2):
        cases,key = blind(pairs,random.SystemRandom())
        for name,data in [('blind',cases),('key',key)]:
            (out/f'{name}{i}.json').write_text(json.dumps(data,ensure_ascii=False))


if __name__=='__main__':
    os.umask(0o077)
    dest = Path(sys.argv[1])
    if len(sys.argv)==4 and sys.argv[2]=='--against':
        build(dest,Path(sys.argv[3]))
    elif len(sys.argv)==2:
        build(dest)
    else:
        keys = [json.loads((dest/'review'/f'key{i}.json').read_text()) for i in (1,2)]
        votes = [json.loads(Path(p).read_text()) for p in sys.argv[2:]]
        if len(votes)!=2:
            raise ValueError('Expected exactly two vote files')
        diagnostics = [controls(k,v) for k,v in zip(keys,votes)]
        if not all(d['passed'] for d in diagnostics):
            print(json.dumps(dict(controls=diagnostics,verdict='excluded')))
            sys.exit(1)
        result = tally(keys,votes)
        result['controls'] = diagnostics
        result['bias'] = [preference_bias(json.loads((dest/'review'/f'blind{i}.json').read_text()),k,v)
                          for i,(k,v) in enumerate(zip(keys,votes),1)]
        plan = json.loads((dest/'plan.json').read_text())
        if plan.get('challenger')=='selected':
            counts = result['requests']
            counts['selected'] = counts.pop('adapter',0)
            result['no_selection'] = 7
        if plan.get('weights')==TOPLINE_SHA:
            counts = result['requests']
            counts['topline'] = counts.pop('adapter',0)
        print(json.dumps(result))
