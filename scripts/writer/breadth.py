"""Breadth 01. One fork, same optimizer and number of updates, all material local."""
import json
import os
from pathlib import Path
import random
import sys

from context_trial import read, target
from curate import digest
from scaling import sparse
from screen_trial import save
from select_songs import acceptable, RUBRIC, read as records
from train import check, load_model, optimize, sha
from validate import install, validation

N = 1400
SEED = 3407
STAGES = ('first', 'repeat', 'fresh')


def split(rows, n=N):
    if len(rows) < 3*n or len({r['id'] for r in rows}) != len(rows):
        raise ValueError('Need independent recordings')
    if any(r['split'] != 'train' for r in rows):
        raise ValueError('Unexpected split')
    # Adjacent songs match roughly on length and reach. Randomize the three assignments.
    rng = random.Random(121711)
    rows = rng.sample(rows, 3*n)
    rows.sort(key=lambda r: (len(target(r))//32, r['listeners'], r['id']))
    groups = [rng.sample(rows[i:i+3], 3) for i in range(0, len(rows), 3)]
    rng.shuffle(groups)
    return groups


def order(n=N):
    rng = random.Random(SEED)
    return [rng.sample(range(n), n) for _ in range(2)]


def prepare(root, folder):
    from transformers import AutoTokenizer
    tok = AutoTokenizer.from_pretrained(str(root/'tokenizer'), local_files_only=True)
    src = root/'pool.jsonl'
    if sha(src) != read(root/'coverage-01/plan.json')['files'][src.name]:
        raise ValueError('Pool changed')
    validation(root)
    valid = list(records(root/'pilot-2/validation.jsonl'))
    held = {r['artist'] for r in valid}
    targets = {tuple(target(r)) for r in valid}
    eligible = []
    for r in records(src):
        if r['artist'] in held or tuple(target(r)) in targets:
            raise ValueError('Validation leakage')
        p = root/'screen'/f"{r['id']}.json"
        if not p.exists():
            p = root/'coverage-01/screen'/p.name
        if not p.exists():
            continue
        rec = read(p)
        a = rec['assessment']
        text = tok.decode(target(r), skip_special_tokens=True).strip()
        if rec['id'] != r['id'] or rec['key'] != digest(RUBRIC+text+r['brief']):
            raise ValueError('Stale assignment')
        if a['broken'] or len(rec['labels'])>1024 or not acceptable(a['brief'], text, r['title'], r['credit']):
            continue
        eligible.append(dict(r, prompt=a['brief']))
    groups = split(eligible)
    data = []
    for i, group in enumerate(groups):
        for j, r in enumerate(group):
            x = sparse(tok, r, '' if i%3 == 0 else r['prompt'])
            data.append({k:x[k] for k in ('id','artist','input_ids','labels')})
    if len({tuple(target(r)) for r in data}) != 3*N:
        raise ValueError('Duplicate targets')
    sizes = [sum(len(target(r)) for r in data[j::3]) for j in range(3)]
    if max(sizes) > 1.03*min(sizes):
        raise ValueError('Different token budgets')
    evaluation = []
    seen = set()
    for r in valid:
        if r['artist'] in seen:
            continue
        seen.add(r['artist'])
        v = sparse(tok,r,'')
        evaluation.append({k:v[k] for k in ('id','artist','input_ids','labels')})
    folder.mkdir(mode=0o700,exist_ok=True)
    files = {}
    for name, rows in [('groups',data),('validation',evaluation)]:
        dest = folder/(name+'.json')
        save(dest,rows)
        files[dest.name] = sha(dest)
    info = dict(files=files,seed=SEED,targets=sizes,eligible=len(eligible),
                validation=len(evaluation),artists=len({r['artist'] for r in data}),
                source=sha(src),script=sha(Path(__file__)))
    save(folder/'plan.json',info)
    print(info)


def fit(root, folder):
    if os.environ.get('CUDA_VISIBLE_DEVICES')!='1':
        raise ValueError('Reserve GPU 1')
    info = read(folder/'plan.json')
    if info['script']!=sha(Path(__file__)) or any(sha(folder/k)!=v for k,v in info['files'].items()):
        raise ValueError('Changed study')
    check(root)
    data = read(folder/'groups.json')
    model,_,_ = load_model(root, SEED)
    import torch
    params = {k.replace('.default.weight','.weight'):p for k,p in model.named_parameters() if p.requires_grad}
    initial = {k:p.detach().cpu().clone() for k,p in params.items()}
    opt = torch.optim.AdamW(list(params.values()),lr=1e-4,weight_decay=.01,foreach=False)
    deadline = int(os.environ['WRITER_DEADLINE'])
    paths = {}
    for name in STAGES:
        dest = folder/name
        dest.mkdir(mode=0o700)
        if name=='first':
            rows = data[::3]
        else:
            rows = [data[3*i+(j if name=='fresh' else 0)]
                    for j,perm in enumerate(order(),1) for i in perm]
            if name=='fresh':
                with torch.no_grad():
                    install(params,paths['first'])
                opt.load_state_dict(torch.load(folder/'fork.pt',map_location='cpu',weights_only=True))
            torch.manual_seed(SEED)
        save(dest/'order.json',[r['id'] for r in rows])
        result = optimize(model,rows,dest,'cuda',deadline=deadline,optimizer=opt,marks={N,len(rows)})
        if result['reason']!='exhausted' or result['steps']!=len(rows):
            raise RuntimeError(result)
        if name=='first':
            torch.save(opt.state_dict(),folder/'fork.pt')
        paths[name] = dest/f'step-{len(rows)}/adapter_model.safetensors'
        save(dest/'receipt.json',dict(result,digest=sha(paths[name])))
        print('finished',name,result,flush=True)
    del opt
    from validate import compare
    with torch.no_grad():
        for k,p in params.items():
            p.copy_(initial[k])
    model.eval()
    # Identical validation format across all arms. Pair each blank input with the
    # corresponding original metadata prompt for the same target.
    original = {r['id']:r for r in records(root/'pilot-2/validation.jsonl')}
    pairs = [(r,original[r['id']]) for r in read(folder/'validation.json')]
    compare(model,params,pairs,folder/'loss.jsonl',paths)
    (folder/'complete').touch(exist_ok=False)


if __name__=='__main__':
    os.umask(0o077)
    os.environ.update(HF_HUB_OFFLINE='1',UNSLOTH_DISABLE_STATISTICS='1',WANDB_DISABLED='true',TOKENIZERS_PARALLELISM='false')
    root = Path(sys.argv[1]).resolve()
    {'prepare':prepare,'fit':fit}[sys.argv[2]](root,root/'breadth-01')
