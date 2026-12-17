"""Single-GPU, offline, bounded writer pilot. Never touches a serving endpoint."""
import hashlib
import json
import math
import os
from pathlib import Path
import sys
import time
import shutil
from budget import stop_reason, save_step

SHARDS = {
    'Qwen4-35B-A3B-UD-Q4_K_XL-00001-of-00002.gguf': 'df7f699db92f4950ec820c89925eb40d912ea6a4c3f0388610b37ffe8a9421e6',
    'Qwen4-35B-A3B-UD-Q4_K_XL-00002-of-00002.gguf': '419b93856e79a6f2338160d98d3b6b75042c57786af92c3010405b7b808dc4b4',
}
TARGETS = ['q_proj','k_proj','v_proj','o_proj','in_proj_qkv','in_proj_z','out_proj']


def sha(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()


def check(root):
    for name, signature in SHARDS.items():
        if sha(root/'base'/'UD-Q4_K_XL'/name)!=signature:
            raise ValueError('Base digest mismatch')
    data=root/'pilot-2'
    meta=json.loads((data/'conditioned-64.json').read_text())
    path=data/'conditioned-64.jsonl'
    if meta['sha256']!=sha(path) or sha(data/'train.jsonl')!=meta['source']:
        raise ValueError('Conditioned data changed')
    manifest=json.loads((data/'manifest.json').read_text())
    assigned=set()
    for split in ['train','test','validation']:
        source=data/(split+'.jsonl')
        if sha(source)!=manifest['splits'][split]['sha256']:
            raise ValueError('Unverified split')
        rows=[json.loads(l) for l in source.read_text().splitlines()]
        artists={r['artist'] for r in rows}
        if artists & assigned:
            raise ValueError('Shared artist across partitions')
        assigned.update(artists)
        if split=='train':
            eligible={r['id']:r for r in rows}
    batch=[json.loads(l) for l in path.read_text().splitlines()]
    if len(batch)!=64 or len({r['artist'] for r in batch})!=64:
        raise ValueError('Require 64 distinct artists')
    for row in batch:
        src=eligible[row['id']]
        ids,labels=row['input_ids'],row['labels']
        if (row['artist']!=src['artist'] or row['split']!='train' or len(ids)>1024
            or len(labels)!=len(ids) or labels[0]!=-100 or labels[-1]<0
            or [x for x in labels if x!=-100]!=[x for x in src['labels'] if x!=-100]
            or any(y not in (-100,x) for x,y in zip(ids,labels))):
            raise ValueError('Invalid target or assignment')
    return batch,meta


def edition(root,lock=False):
    check(root)
    from edition import freeze,read
    original={r['id']:r for r in read(root/'pilot-2/train.jsonl')}
    batch,meta,payload,favorites=freeze(root,original)
    if lock:
        folder=root/'frozen'
        folder.mkdir(mode=0o700,exist_ok=True)
        (folder/'batch.jsonl').write_text(payload)
        (folder/'favorites.json').write_text(json.dumps(favorites))
        (folder/'manifest.json').write_text(json.dumps(meta,indent=2))
    return meta


def checkpoint_model(model,out,step,metrics):
    import torch
    path=out/f'step-{step}'
    model.save_pretrained(path,safe_serialization=True,save_embedding_layers=False)
    from safetensors import safe_open
    with safe_open(path/'adapter_model.safetensors',framework='pt',device='cpu') as saved:
        keys=saved.keys()
        if not keys or any('lora_' not in k for k in keys):
            raise ValueError('Expected only adapter weights')
        if not any(torch.count_nonzero(saved.get_tensor(k)) for k in keys if 'lora_B' in k):
            raise ValueError('Adapter has not learned')
    print(json.dumps(metrics),flush=True)


def optimize(model, rows, out, device, checkpoint=None,deadline=None, *, optimizer=None, marks=None):
    import torch
    params=[p for p in model.parameters() if p.requires_grad]
    opt=optimizer if optimizer is not None else torch.optim.AdamW(params,lr=1e-4,weight_decay=.01,foreach=False)
    model.train()
    started=time.monotonic()
    n=0
    recent=[]
    saved=0
    with (out/'steps.jsonl').open('x') as log:
        for step,row in enumerate(rows,1):
            before=time.monotonic()
            if deadline is not None:
                reason=stop_reason(time.time(),deadline,shutil.disk_usage(out).free,recent)
                if reason:
                    if step==1:
                        raise RuntimeError('No budget left')
                    if saved!=step-1:
                        checkpoint_model(model,out,step-1,metrics)
                    return dict(reason=reason,steps=step-1,tokens=n)
            x=torch.tensor([row['input_ids']],device=device)
            labels=torch.tensor([row['labels']],device=device)
            opt.zero_grad(set_to_none=True)
            loss=model(input_ids=x,attention_mask=torch.ones_like(x),labels=labels,use_cache=False).loss
            loss.backward()
            norm=torch.nn.utils.clip_grad_norm_(params,1.0,error_if_nonfinite=True)
            if not math.isfinite(loss.item()) or (step==1 and norm.item()==0):
                raise ValueError('Missing gradient or nonfinite loss')
            opt.step()
            n+=x.numel()
            elapsed=time.monotonic()-started
            metrics=dict(step=step,loss=loss.item(),gradient=norm.item(),tokens=n,
                seconds=elapsed,tokens_per_second=n/elapsed,
                peak_bytes=torch.cuda.max_memory_allocated() if device=='cuda' else None)
            print(json.dumps(metrics),file=log,flush=True)
            recent=(recent+[time.monotonic()-before])[-16:]
            if (step in marks if marks is not None else save_step(step,len(rows)) or (checkpoint and step%checkpoint==0)):
                checkpoint_model(model,out,step,metrics)
                saved=step
    return dict(reason='exhausted',steps=len(rows),tokens=n)



def train(root,out):
    os.environ.update(HF_HUB_OFFLINE='1',UNSLOTH_DISABLE_STATISTICS='1',WANDB_DISABLED='true',
                      TOKENIZERS_PARALLELISM='false')
    if os.environ.get('CUDA_VISIBLE_DEVICES') not in ('0','1'):
        raise ValueError('Pilot requires exactly one GPU')
    from edition import read
    frozen=root/'frozen'
    meta=json.loads((frozen/'manifest.json').read_text())
    if sha(frozen/'batch.jsonl')!=meta['sha256']:
        raise ValueError('Frozen batch changed')
    rows=list(read(frozen/'batch.jsonl'))
    if len(rows)!=meta['accepted'] or len(rows)<64:
        raise ValueError('Incomplete batch')
    deadline=int(os.environ['WRITER_DEADLINE'])
    out.mkdir(mode=0o700)
    model,trainable,stamp=load_model(root,3407)
    config=dict(data=meta,weights=SHARDS,load_seconds=time.monotonic()-stamp,targets=TARGETS,
        trainable=sum(trainable.values()),rank=16,lr=.0001,steps=len(rows),code=sha(Path(__file__)))
    (out/'run.json').write_text(json.dumps(config,indent=2))
    print(json.dumps(config),flush=True)
    outcome=optimize(model,rows,out,'cuda',deadline=deadline)
    (out/'outcome.json').write_text(json.dumps(outcome))
    if outcome['steps']<64:
        raise RuntimeError('Partial rehearsal only')
    (out/'complete').write_text('Technical trial only. No promotion.\n')


def load_model(root,seed):
    from unsloth import FastLanguageModel
    import torch
    if torch.cuda.device_count()!=1 or torch.cuda.mem_get_info()[0] < 10*2**30:
        raise RuntimeError('Insufficient free GPU memory for pilot')
    torch.manual_seed(seed)
    stamp=time.monotonic()
    model,tok=FastLanguageModel.from_pretrained(model_name=str(root/'base'),
        gguf_file='UD-Q4_K_XL/'+next(iter(SHARDS)),gguf_packed=True,offload_layers='auto',
        max_seq_length=1024,local_files_only=True,dtype=torch.bfloat16)
    from transformers import AutoTokenizer
    expected=AutoTokenizer.from_pretrained(str(root/'tokenizer'),local_files_only=True)
    if tok.get_vocab()!=expected.get_vocab():
        raise ValueError('Training and serving token IDs differ')
    names={name.split('.')[-1] for name,_ in model.named_modules()}
    if not set(TARGETS)<=names:
        raise ValueError('Missing projections '+str(set(TARGETS)-names))
    model=FastLanguageModel.get_peft_model(model,r=16,target_modules=TARGETS,lora_alpha=16,
        lora_dropout=0,bias='none',use_gradient_checkpointing='unsloth',random_state=seed)
    trainable={name:p.numel() for name,p in model.named_parameters() if p.requires_grad}
    if not trainable or any('lora_' not in k or 'experts.' in k for k in trainable):
        raise ValueError('Unexpected trainable tensors')
    return model,trainable,stamp


if __name__=='__main__':
    os.umask(0o077)
    root=Path(sys.argv[1]).resolve()
    if sys.argv[2]=='check':
        print(check(root)[1])
    elif sys.argv[2]=='freeze':
        print(edition(root,True))
    else:
        train(root,Path(sys.argv[2]).resolve())
