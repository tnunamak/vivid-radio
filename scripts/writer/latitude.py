"""Controlled replacement of the user message on Breadth's first 1,400 targets."""
from collections import Counter
import os
from pathlib import Path
import random
import re
import sys
from breadth import N, SEED, read, save, sha, target, sparse, digest, RUBRIC, acceptable, records
from lyric_evidence import tokens
from train import check, load_model, optimize

ARMS = {'mixed-3407':3407,'prior-7229':7229,'mixed-7229':7229}


def leaks(prompt, title, lyric):
    words = ' '+' '.join(tokens(prompt))+' '
    def hit(span):
        return bool(span) and ' '+' '.join(span)+' ' in words
    if hit(tokens(title)):
        return True
    lines=Counter(tuple(tokens(s)) for s in lyric.splitlines() if s.strip())
    return any(hit(line) for line,n in lines.items() if n>1 or len(line)>=3)


def view(text, brief, title, tier, supply):
    first = text.strip().splitlines()[0].strip()
    cue = re.split(r'(?<=[.!?])\s+',brief.strip(),maxsplit=1)[0]
    prompt = ['',cue,brief.strip()][tier]
    if leaks(prompt,title,text):
        prompt=''
    if supply and 3<=len(tokens(first))<=14 and '[' not in first:
        prompt=(prompt+'\nStart with the exact line: '+first).strip()
    return prompt


def prepare(root, out):
    from transformers import AutoTokenizer
    tok=AutoTokenizer.from_pretrained(str(root/'tokenizer'),local_files_only=True)
    base=root/'breadth-01'
    info=read(base/'plan.json')
    if any(sha(base/k)!=v for k,v in info['files'].items()):
        raise ValueError('Breadth inputs changed')
    prior=read(base/'groups.json')[::3]
    if len(prior)!=N or [r['id'] for r in prior]!=read(base/'first/order.json'):
        raise ValueError('Order mismatch')
    pool={r['id']:r for r in records(root/'pool.jsonl')}
    rng=random.Random(75137)
    mixed=[]
    stats=Counter()
    for row in prior:
        key=row['id']
        src=pool[key]
        text=tok.decode(target(row),skip_special_tokens=True).strip()
        path=root/'screen'/f'{key}.json'
        rec=read(path if path.exists() else root/'coverage-01/screen'/path.name)
        brief=rec['assessment']['brief']
        if (rec['key']!=digest(RUBRIC+text+src['brief']) or rec['id']!=key or
            not acceptable(brief,text,src['title'],src['credit']) or target(src)!=target(row)):
            raise ValueError('Wrong assignment')
        tier=rng.randrange(3)
        p=view(text,brief,src['title'],tier,rng.random()<.3)
        if len(tok.encode(p))+len(target(row))+48>1024:
            p=''
            stats['context fallback']+=1
        new=sparse(tok,row,p)
        stats['supplied']+=int('Start with the exact line:' in p)
        stats['blank' if not p else 'opening alone' if p.startswith('Start with') else
              'full' if p.startswith(brief.strip()) else 'partial']+=1
        mixed.append(new)
    out.mkdir(mode=0o700)
    for k,rows in [('prior',prior),('mixed',mixed)]:
        save(out/(k+'.json'),rows)
    plan=dict(stats=stats,arms=ARMS,prior=sha(out/'prior.json'),mixed=sha(out/'mixed.json'),
              source=sha(base/'plan.json'),trainer=sha(Path(__file__)),recipe=sha(Path(__file__).with_name('train.py')),
              targets=sum(len(target(r)) for r in prior))
    save(out/'plan.json',plan)
    print(plan)


def fit(root,out,arm):
    if os.environ['CUDA_VISIBLE_DEVICES']!='1':
        raise ValueError('Reserve GPU 1')
    plan=read(out/'plan.json')
    data=arm.split('-')[0]
    source=out/(data+'.json')
    if (plan[data]!=sha(source) or plan['trainer']!=sha(Path(__file__)) or
        plan['recipe']!=sha(Path(__file__).with_name('train.py')) or plan['arms']!=ARMS):
        raise ValueError('Training inputs changed')
    check(root)
    rows=read(source)
    folder=out/arm
    folder.mkdir(mode=0o700)
    model,_,_=load_model(root,ARMS[arm])
    result=optimize(model,rows,folder,'cuda',deadline=int(os.environ['WRITER_DEADLINE']),marks={700,N})
    if result['steps']!=N or result['reason']!='exhausted':
        raise RuntimeError(result)
    save(folder/'receipt.json',dict(result,digest=sha(folder/f'step-{N}/adapter_model.safetensors'),
                                    plan=sha(out/'plan.json')))
    print('Complete',arm,result)


if __name__=='__main__':
    os.umask(0o077)
    os.environ.update(HF_HUB_OFFLINE='1',UNSLOTH_DISABLE_STATISTICS='1',WANDB_DISABLED='true',TOKENIZERS_PARALLELISM='false')
    root=Path(sys.argv[1]).resolve()
    out=root/'latitude-01'
    if sys.argv[2]=='prepare':
        prepare(root,out)
    else:
        fit(root,out,sys.argv[2])
