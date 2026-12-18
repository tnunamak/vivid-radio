"""Teach optional lyrical form from observed words, preserving the Breadth sequence."""
from collections import Counter
import json
import os
from pathlib import Path
import random
import sys

from breadth import N, SEED, read, save, sha, target
from breadth_report import audit_order
from lyric_evidence import tokens
from scaling import sparse
from train import check, load_model, optimize
from validate import compare

LENGTH = ('Keep the lyric compact.', 'Use a medium length lyric.', 'Write an extended lyric.')
RETURN = ('Keep moving to new words throughout.', 'Let some phrases come back.', 'Build around a refrain that keeps coming back.')


def measure(text):
    w = tokens(text)
    first = {}
    hits = sum(i-first.setdefault(tuple(w[i:i+4]),i)>=16 for i in range(len(w)-3))
    return len(w),hits/max(1,len(w)-3)


def controls(text):
    n,share = measure(text)
    return LENGTH[int(n>=180)+int(n>=270)], RETURN[int(share>=.15)+int(share>=.4)]


def prompt(tok,r):
    prefix = tok.decode(r['input_ids'][:len(r['labels'])-len(target(r))],skip_special_tokens=False)
    if prefix.count('<|im_start|>user\n')!=1:
        raise ValueError('Bad template')
    return prefix.split('<|im_start|>user\n')[1].split('<|im_end|>')[0]


def prepare(root,folder):
    from transformers import AutoTokenizer
    tok = AutoTokenizer.from_pretrained(str(root/'tokenizer'),local_files_only=True)
    base = root/'breadth-01'
    info = read(base/'plan.json')
    if any(sha(base/k)!=v for k,v in info['files'].items()):
        raise ValueError('Changed inputs')
    groups = read(base/'groups.json')
    orders = {arm:read(base/arm/'order.json') for arm in ('first','repeat','fresh')}
    audit_order(groups,orders)
    source = {r['id']:r for r in groups}
    rows = []
    counts = Counter()
    rng = random.Random(5238)
    for key in orders['first']+orders['fresh']:
        r = source[key]
        words = tok.decode(target(r),skip_special_tokens=True)
        p = prompt(tok,r)
        if sparse(tok,r,p)['input_ids']!=r['input_ids']:
            raise ValueError('Source could not be reproduced')
        size,returns = controls(words)
        # Leave an unlabelled subset and examples with only one direction.
        mask = rng.choices([0,1,2,3],[10,15,20,55])[0]
        labels = [c for bit,c in [(1,size),(2,returns)] if mask & bit]
        if rng.getrandbits(1):
            labels.reverse()
        if len(r['labels'])>999 or len(r['labels'])+len(tok.encode(' '.join(labels)))+3>1024:
            labels = []
            counts['skipped_long']+=1
        x = sparse(tok,r,' '.join([p,*labels]).strip())
        if target(x)!=target(r) or len(x['labels'])>1024:
            raise ValueError('Training target changed')
        counts['both' if len(labels)==2 else 'one' if labels else 'none']+=1
        for label in labels:
            counts[label]+=1
        rows.append(x)
    folder.mkdir(mode=0o700,exist_ok=True)
    save(folder/'rows.json',rows)
    plan = dict(seed=SEED,counts=counts,rows=sha(folder/'rows.json'),prior=sha(base/'plan.json'),
                validation=info['files']['validation.json'],script=sha(Path(__file__)),
                targets=sum(len(target(r)) for r in rows))
    save(folder/'plan.json',plan)
    print(plan)


def fit(root,folder):
    if os.environ.get('CUDA_VISIBLE_DEVICES')!='1':
        raise ValueError('Requires reserved GPU 1')
    check(root)
    plan = read(folder/'plan.json')
    valid = root/'breadth-01/validation.json'
    if plan['rows']!=sha(folder/'rows.json') or plan['script']!=sha(Path(__file__)) or plan['validation']!=sha(valid):
        raise ValueError('Changed training inputs')
    rows = read(folder/'rows.json')
    model,_,_ = load_model(root,SEED)
    import torch
    params = {k.replace('.default.weight','.weight'):p for k,p in model.named_parameters() if p.requires_grad}
    initial = {k:p.detach().cpu().clone() for k,p in params.items()}
    opt = torch.optim.AdamW(list(params.values()),lr=1e-4,weight_decay=.01,foreach=False)
    paths = {}
    for label,batch in [('first',rows[:N]),('fresh',rows[N:])]:
        stage = folder/label
        stage.mkdir(mode=0o700)
        if label=='fresh':
            torch.manual_seed(SEED)
        result = optimize(model,batch,stage,'cuda',deadline=int(os.environ['WRITER_DEADLINE']),
                          optimizer=opt,marks={N,len(batch)})
        if result['reason']!='exhausted' or result['steps']!=len(batch):
            raise RuntimeError(result)
        paths[label] = stage/f'step-{len(batch)}/adapter_model.safetensors'
        save(stage/'receipt.json',dict(result,digest=sha(paths[label])))
        print('complete',label,result,flush=True)
    del opt
    with torch.no_grad():
        for k,p in params.items():
            p.copy_(initial[k])
    model.eval()
    orig = {r['id']:r for r in map(json.loads,(root/'pilot-2/validation.jsonl').read_text().splitlines())}
    compare(model,params,[(r,orig[r['id']]) for r in read(valid)],folder/'loss.jsonl',paths)
    (folder/'complete').touch(exist_ok=False)


if __name__=='__main__':
    os.umask(0o077)
    os.environ.update(HF_HUB_OFFLINE='1',UNSLOTH_DISABLE_STATISTICS='1',WANDB_DISABLED='true',TOKENIZERS_PARALLELISM='false')
    root = Path(sys.argv[1]).resolve()
    {'prepare':prepare,'fit':fit}[sys.argv[2]](root,root/'range-01')
