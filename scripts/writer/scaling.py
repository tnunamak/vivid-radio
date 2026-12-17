"""Private, matched writing experiment. No serving calls or promotion."""
from collections import Counter
import json
import os
from pathlib import Path
import random
import re
import sys
from train import check, load_model, optimize, sha
from validate import validation, install
from prepare import encode

SEEDS = (3407, 7229)
SYSTEM = 'Write original lyrics only. Put each sung line on its own line.'


def balanced(rows, size=700):
    if len(set(r['id'] for r in rows)) != len(rows) or len(rows) < 2*size:
        raise ValueError('Need distinct examples')
    freq = Counter(r['artist'] for r in rows)
    ordered = sorted(rows, key=lambda r: (r['liked'], r['score'], freq[r['artist']], len(r['labels']), r['id']))
    # Remove excess at regular intervals among non-favourites only.
    excess = len(rows)-2*size
    ordinary = sum(not r['liked'] for r in rows)
    if excess > ordinary:
        raise ValueError('Would drop a favourite')
    omit = {int((i+.5)*ordinary/excess) for i in range(excess)}
    selected = [r for i,r in enumerate(ordered) if i not in omit]
    a,b = [],[]
    rng = random.Random(901)
    for i in range(0,len(selected),2):
        x,y = selected[i:i+2]
        if rng.getrandbits(1):
            x,y = y,x
        a.append(x)
        b.append(y)
    return a,b


def schedule(a,b,seed):
    rng = random.Random(seed)
    def shuffle(rows):
        return rng.sample(rows,len(rows))
    first = shuffle(a)
    return dict(first=first, repeat=shuffle(a), fresh=shuffle(b),
                extra=shuffle(a+b)+shuffle(a+b))


def sparse(tok, row, prompt):
    target = [i for i in row['labels'] if i >= 0]
    text = tok.decode(target,skip_special_tokens=True).strip()
    data = encode(tok,[dict(role='system',content=SYSTEM),dict(role='user',content=prompt),
                       dict(role='assistant',content=text)])
    if [i for i in data['labels'] if i >= 0] != target or len(data['labels']) > 1024:
        raise ValueError('Sparse arm changed target or exceeded context')
    return dict(row,**data)


def prepare(root, out):
    check(root)
    validation(root)
    from transformers import AutoTokenizer
    tok = AutoTokenizer.from_pretrained(str(root/'tokenizer'),local_files_only=True)
    batch = root/'frozen/batch.jsonl'
    a,b = balanced(list(map(json.loads,batch.read_text().splitlines())))
    briefs = {r['id']:r['brief'] for name in ('pool','extra')
              for r in map(json.loads,(root/(name+'.jsonl')).read_text().splitlines())}
    short = {}
    for group in (a,b):
        order = random.Random(391).sample(group,len(group))
        for i,r in enumerate(order):
            tempo = re.search(r'\b\d+ BPM\b',briefs[r['id']])
            prompt = '' if i%2 == 0 else (tempo[0] if tempo else 'English lyrics')
            short[r['id']] = sparse(tok,r,prompt)
    out.mkdir(mode=0o700)
    info = dict(source=sha(batch),seeds=SEEDS,groups=[],files={})
    for name, group in [('first',a),('second',b),('sparse',list(short.values()))]:
        path = out/(name+'.jsonl')
        path.write_text(''.join(json.dumps(r)+'\n' for r in group))
        info['files'][path.name] = sha(path)
        info['groups'].append(dict(name=name,count=len(group),tokens=sum(len(r['labels']) for r in group),
            targets=sum(sum(t>=0 for t in r['labels']) for r in group),artists=len({r['artist'] for r in group}),
            favorites=sum(r['liked'] for r in group),grades=Counter(r['score'] for r in group)))
    (out/'plan.json').write_text(json.dumps(info,indent=2))
    print(info)


def run(root,out,seed):
    if seed not in SEEDS or os.environ['CUDA_VISIBLE_DEVICES'] != '1':
        raise ValueError('Unexpected run')
    deadline = int(os.environ['WRITER_DEADLINE'])
    plan = json.loads((out/'plan.json').read_text())
    def rows(name):
        path = out/(name+'.jsonl')
        if sha(path) != plan['files'][path.name]:
            raise ValueError('Training input changed')
        return list(map(json.loads,path.read_text().splitlines()))
    order = schedule(rows('first'),rows('second'),seed)
    short = {r['id']:r for r in rows('sparse')}
    folder = out/str(seed)
    folder.mkdir(mode=0o700)
    model,_,_ = load_model(root,seed)
    import torch
    params = {k.replace('.default.weight','.weight'):v for k,v in model.named_parameters() if v.requires_grad}
    initial = {k:p.detach().cpu().clone() for k,p in params.items()}
    def optimizer():
        return torch.optim.AdamW(list(params.values()),lr=1e-4,weight_decay=.01,foreach=False)
    def fit(name, examples, opt, marks):
        dest = folder/name
        dest.mkdir()
        (dest/'order.json').write_text(json.dumps([r['id'] for r in examples]))
        result = optimize(model,examples,dest,'cuda',deadline=deadline,optimizer=opt,marks=marks)
        if result['reason'] != 'exhausted':
            raise RuntimeError(result)
        (dest/'outcome.json').write_text(json.dumps(result))
    opt = optimizer()
    fit('first',order['first'],opt,{700})
    # Preserve Adam moments as well as the exact adapter at the fork.
    state = folder/'fork.pt'
    torch.save(opt.state_dict(),state)
    fit('repeat',order['repeat'],opt,{700})
    with torch.no_grad():
        install(params,folder/'first/step-700/adapter_model.safetensors')
    opt.load_state_dict(torch.load(state,map_location='cpu',weights_only=True))
    state.unlink()
    fit('fresh',order['fresh']+order['extra'],opt,{700,3500})
    del opt
    with torch.no_grad():
        for k,p in params.items():
            p.copy_(initial[k])
    fit('sparse',[short[r['id']] for r in order['first']+order['fresh']],optimizer(),{1400})
    (folder/'trained').touch()
    from validate import compare
    with torch.no_grad():
        for k,p in params.items():
            p.copy_(initial[k])
    model.eval()
    paths = {key:folder/name/f'step-{step}'/'adapter_model.safetensors'
             for key,name,step in [('A','first',700),('B','repeat',700),('C','fresh',700),
                                   ('D','sparse',1400),('E','fresh',3500)]}
    compare(model,params,validation(root),folder/'validation.jsonl',paths)
    (folder/'complete').touch()


if __name__ == '__main__':
    os.umask(0o077)
    os.environ.update(HF_HUB_OFFLINE='1',UNSLOTH_DISABLE_STATISTICS='1',WANDB_DISABLED='true',
                      TOKENIZERS_PARALLELISM='false')
    root = Path(sys.argv[1]).resolve()
    out = root/'scaling-01'
    if sys.argv[2]=='prepare':
        prepare(root,out)
    else:
        run(root,out,int(sys.argv[2]))
