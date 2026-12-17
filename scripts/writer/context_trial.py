"""Private validation of frozen training contrasts. No gradient updates."""
import json
import math
import os
from pathlib import Path
import re
import sys

import context_briefs
from annotate import acceptable
from prepare import words
from scaling import SEEDS, sparse
from screen_trial import save
from train import SHARDS, load_model, sha
from validate import install, validation

FUNCTION = set('a an the of to and or as for in at on with from by into it its i you they we your their his her my our he she them us is are was were be been being that this who which what how when where while but than'.split())
FIELDS = ('blank','short','true','swap','masked','other')


def mask(brief, union):
    return ' '.join(w for w in words(brief) if w in FUNCTION or w not in union)


def read(path):
    return json.loads(path.read_text())


def target(row):
    return [t for t in row['labels'] if t >= 0]


def checkpoints(root):
    base = root/'scaling-01'
    info = read(base/'plan.json')
    if info['source'] != sha(root/'frozen/batch.jsonl'):
        raise ValueError('Changed training source')
    for name,digest in info['files'].items():
        if sha(base/name) != digest:
            raise ValueError('Changed training inputs')
    def targets(name):
        return {r['id']:target(r) for r in map(json.loads,(base/name).read_text().splitlines())}
    train = {**targets('first.jsonl'), **targets('second.jsonl')}
    if len(train) != 1400 or train != targets('sparse.jsonl'):
        raise ValueError('Unmatched targets')
    result = {}
    for seed in SEEDS:
        run = base/str(seed)
        ids = read(run/'first/order.json') + read(run/'fresh/order.json')[:700]
        if ids != read(run/'sparse/order.json') or set(ids) != set(train) or len(ids)!=1400:
            raise ValueError('Unmatched training order')
        receipts = {r['step']:r['digest'] for r in map(json.loads,(run/'validation.jsonl').read_text().splitlines())}
        for arm,name in [('C','fresh/step-700'),('D','sparse/step-1400')]:
            path = run/name/'adapter_model.safetensors'
            if sha(path) != receipts[arm]:
                raise ValueError('Wrong adapter')
            result[arm+str(seed)] = path
    return result


def prepare(root):
    import duckdb
    from transformers import AutoTokenizer
    folder = root/'context-01'
    context_briefs.prepare(root)
    tok = AutoTokenizer.from_pretrained(str(root/'tokenizer'),local_files_only=True)
    with duckdb.connect(config={'threads':2}) as db:
        names = {i:(t,a) for i,t,a in db.read_parquet([str(root/'source'/f'{j:02}.parquet')
                 for j in range(2)]).select('id,name,artist_name').fetchall()}
    rows = []
    for i,(r,_) in enumerate(validation(root)):
        brief = read(folder/f'brief-{i:02}.json')['brief']
        text = tok.decode(target(r),skip_special_tokens=True)
        if not acceptable(brief,text,*names[r['id']]):
            continue
        tempo = re.search(r'\b(\d+) BPM\b',r['brief'])
        rows.append((int(tempo[1]) if tempo else 0,len(target(r)),i,r,brief,set(words(text))))
    rows.sort()
    cases = []
    for a,b in zip(rows[::2],rows[1::2]):
        union = a[-1] | b[-1]
        for (tempo,_,i,r,brief,_),other in [(a,b),(b,a)]:
            short = f'{tempo} BPM' if tempo else 'English lyrics'
            prompts = ['',short,brief,other[4],mask(brief,union),mask(other[4],union)]
            if not prompts[-1] or not prompts[-2] or prompts[-1]==prompts[-2]:
                raise ValueError('Empty contrast')
            encoded = []
            for j,p in enumerate(prompts):
                v = sparse(tok,r,p if j<2 else p+' '+short)
                encoded.append({k:v[k] for k in ('input_ids','labels')})
            cases.append(dict(index=i,reach=r['listeners'],tempo=tempo,rows=encoded))
    print('accepted',len(rows),'paired',len(cases),'with tempo',sum(bool(c['tempo']) for c in cases))
    if len(cases)<24:
        raise ValueError('Insufficient validation pairs')
    plan = dict(code=sha(Path(__file__)),models={k:sha(p) for k,p in checkpoints(root).items()},cases=cases)
    dest = folder/'cases.json'
    if not dest.exists():
        save(dest,plan)
    if plan != read(dest):
        raise ValueError('Changed inputs')


def evaluate(root):
    if os.environ.get('CUDA_VISIBLE_DEVICES')!='1':
        raise ValueError('Require reserved GPU 1')
    folder = root/'context-01'
    source = folder/'cases.json'
    plan = read(source)
    paths = checkpoints(root)
    if plan['code'] != sha(Path(__file__)) or plan['models'] != {k:sha(p) for k,p in paths.items()}:
        raise ValueError('Changed evaluation')
    for name,digest in SHARDS.items():
        if sha(root/'base/UD-Q4_K_XL'/name)!=digest:
            raise ValueError('Changed base')
    model,_,_ = load_model(root,3407)
    import torch
    params = {k.replace('.default.weight','.weight'):p for k,p in model.named_parameters() if p.requires_grad}
    if not any('lora_B' in k for k in params) or any(torch.count_nonzero(p) for k,p in params.items() if 'lora_B' in k):
        raise ValueError('Adapted base')
    model.eval()
    digest = sha(source)
    with torch.no_grad():
        for arm,path in {'base':None,**paths}.items():
            if path:
                install(params,path)
            for i,c in enumerate(plan['cases']):
                dest = folder/f'{arm}-{i:02}.json'
                stamp = dict(arm=arm,source=digest,index=c['index'])
                if dest.exists():
                    receipt = read(dest)
                    if any(receipt[k]!=v for k,v in stamp.items()) or set(receipt['loss'])!=set(FIELDS):
                        raise ValueError('Changed prefix')
                    continue
                losses = {}
                for name,row in zip(FIELDS,c['rows'],strict=True):
                    x = torch.tensor([row['input_ids']],device='cuda')
                    labels = torch.tensor([row['labels']],device='cuda')
                    loss = model(input_ids=x,attention_mask=torch.ones_like(x),labels=labels,use_cache=False).loss.item()
                    if not math.isfinite(loss) or loss<=0:
                        raise ValueError('Bad loss')
                    losses[name] = loss
                save(dest,dict(**stamp,loss=losses))
            print('finished',arm,flush=True)


if __name__=='__main__':
    os.umask(0o077)
    os.environ.update(HF_HUB_OFFLINE='1',UNSLOTH_DISABLE_STATISTICS='1',WANDB_DISABLED='true',TOKENIZERS_PARALLELISM='false')
    {'prepare':prepare,'evaluate':evaluate}[sys.argv[2]](Path(sys.argv[1]).resolve())
