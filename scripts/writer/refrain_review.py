"""Aggregate rehearsal evidence and make a private, portable, side-blind reading."""
from collections import Counter, defaultdict
import json
from pathlib import Path
import random
import sys
from statistics import median

from ballots import spans
from hook_audit import lines
from screen_trial import save
from select_songs import read
from train import sha


def validate(records):
    groups=defaultdict(dict)
    for r in records:
        j=r['job']
        k=(j['id'],j['draw'])
        if j['kind'] in groups[k]:
            raise ValueError('Duplicate condition')
        groups[k][j['kind']]=r
    if len(groups)!=48 or Counter(i for i,d in groups)!=Counter({i:2 for i,d in groups}):
        raise ValueError('Incomplete study')
    for (i,d),pair in groups.items():
        if d not in (0,1) or set(pair)!={'bare','supplied'}:
            raise ValueError('Incomplete pair')
        full=pair['supplied']['job']
        pitch,=full['input']['pitches']
        clean=dict(pitch)
        if not clean.pop('hook').strip():
            raise ValueError('Missing suggestion')
        expected=dict(full,kind='bare',input=dict(full['input'],pitches=[clean]))
        if expected!=pair['bare']['job']:
            raise ValueError('Changed more than the suggested refrain')
    return groups


def evidence(root):
    folder=root/'refrain-01'
    plan=json.loads((folder/'plan.json').read_text())
    rows=[]
    for n,j in enumerate(plan['jobs']):
        r=json.loads((folder/f'{n:03}.json').read_text())
        if r['job']!=j:
            raise ValueError('Unmatched draft')
        rows.append(r)
    groups=validate(rows)
    from tokenizers import Tokenizer
    src=root/'frozen/batch.jsonl'
    if sha(src)!=json.loads((root/'frozen/manifest.json').read_text())['sha256']:
        raise ValueError('Training data changed')
    tok=Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    corpus=set()
    for row in read(src):
        corpus.update(spans(tok.decode([x for x in row['labels'] if x>=0],skip_special_tokens=True)))
    for kind in ('bare','supplied'):
        both=Counter()
        c=Counter()
        sizes=[]
        for (i,d),pair in groups.items():
            r=pair[kind]
            text=r['text'] or ''
            hook=pair['supplied']['job']['input']['pitches'][0]['hook']
            matches=set(lines(hook)) & set(lines(text))
            repeated=any(n>=2 and l in matches for l,n in Counter(lines(text)).items())
            c.update(failed=int(not text.strip() or r['finish']!='stop'),exact=int(bool(matches)),
                     repeated=int(repeated),overlap=int(bool(spans(text)&corpus)))
            both[i]+=repeated
            sizes.append(len(text.split()))
        print(kind,dict(c),'repeated in both draws',sum(n==2 for n in both.values()),'median words',median(sizes))
    return groups


def ballot(groups,rng):
    ids=sorted({i for i,d in groups})
    rng.shuffle(ids)
    cases=[]
    key={}
    sides=['bare','supplied']*10
    rng.shuffle(sides)
    for n,i in enumerate(ids):
        pair=groups[i,0]
        left=sides[n] if n<20 else ('bare','supplied')[n%2]
        right=('supplied' if left=='bare' else 'bare') if n<20 else left
        token='%024x'%rng.getrandbits(96)
        key[token]=dict(request=i,left=left,right=right)
        cases.append(dict(id=token,note=pair[left]['job']['input']['listener'],
                          a=pair[left]['text'],b=pair[right]['text']))
    rng.shuffle(cases)
    return cases,key


def score(key,answers):
    if set(answers)!=set(key) or len(key)!=24 or not set(answers.values())<={'a','b','tie','neither'}:
        raise ValueError('Invalid or incomplete choices')
    result=Counter()
    for token,v in answers.items():
        k=key[token]
        if k['left']==k['right']:
            result['falseChoice']+=v in ('a','b')
        else:
            result[{'a':k['left'],'b':k['right']}.get(v,v)]+=1
    if result['falseChoice']:
        return dict(falseChoice=result['falseChoice'],status='inconclusive')
    return dict(result)


if __name__=='__main__':
    root=Path(sys.argv[1])
    folder=root/'refrain-01'
    keyfile=folder/'private-key.json'
    if sys.argv[2:3]==['--score']:
        print(score(json.loads(keyfile.read_text()),json.loads(Path(sys.argv[3]).read_text())))
    else:
        groups=evidence(root)
        if sys.argv[2:]==['--build']:
            cases,key=ballot(groups,random.SystemRandom())
            html=Path(__file__).with_name('refrain_review.html').read_text()
            doc=html.replace('/*CASES*/',json.dumps(cases).replace('<',r'\u003c'))
            save(keyfile,key)
            with (folder/'read.html').open('x') as f:
                f.write(doc)
