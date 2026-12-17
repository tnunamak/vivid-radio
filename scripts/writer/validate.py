"""Private paired validation. Never train, sample from test, or contact a provider."""
import json
import math
import os
from pathlib import Path
import statistics
import sys
from train import sha, SHARDS, TARGETS


def swap_prompt(row, donor):
    def boundary(r):
        pos = next(i for i, token in enumerate(r['labels']) if token != -100)
        if not pos or r['labels'][pos:] != r['input_ids'][pos:]:
            raise ValueError('Invalid completion mask')
        return pos
    start = boundary(row)
    prefix = donor['input_ids'][:boundary(donor)]
    target = row['labels'][start:]
    if len(prefix) + len(target) > 1024 or row['brief'] == donor['brief']:
        raise ValueError('Invalid control')
    return dict(input_ids=prefix + target, labels=[-100]*len(prefix) + target)


def pairs(rows, trained, count):
    seen = set()
    sample = []
    for row in rows:
        if row['split'] != 'validation' or row['artist'] in trained:
            raise ValueError('Validation leakage')
        if row['artist'] not in seen and len(sample) < count:
            seen.add(row['artist'])
            sample.append(row)
    if len(sample) != count:
        raise ValueError('Insufficient artists')
    for shift in range(1, count):
        donors = sample[shift:] + sample[:shift]
        if all(a['brief'] != b['brief'] for a,b in zip(sample,donors)):
            return [(a, swap_prompt(a,b)) for a,b in zip(sample,donors)]
    raise ValueError('No distinct control prompts')


def validation(root):
    run = root/'run-01'
    report = json.loads((run/'run.json').read_text())
    source = root/'pilot-2'/'validation.jsonl'
    manifest = json.loads((source.parent/'manifest.json').read_text())
    batch = root/'frozen'/'batch.jsonl'
    if sha(source) != manifest['splits']['validation']['sha256'] or sha(batch) != report['data']['sha256']:
        raise ValueError('Changed evaluation inputs')
    if report['weights'] != SHARDS or report['targets'] != TARGETS or report['rank'] != 16:
        raise ValueError('Incompatible run')
    artists = {json.loads(line)['artist'] for line in batch.read_text().splitlines()}
    return pairs(map(json.loads, source.read_text().splitlines()), artists, 48)


def install(params, path):
    from safetensors.torch import load_file
    weights = load_file(str(path))
    if weights.keys() != params.keys():
        raise ValueError('Adapter key mismatch')
    for name, p in params.items():
        if p.shape != weights[name].shape:
            raise ValueError('Wrong adapter shape')
        p.copy_(weights[name])
        if not p.equal(weights[name].to(p)):
            raise ValueError('Adapter readback failed')


def evaluate(root):
    run = root/'run-01'
    sample = validation(root)
    if not (run/'complete').exists() or os.environ.get('CUDA_VISIBLE_DEVICES') != '1':
        raise ValueError('Require completed pilot and reserved GPU 1')
    final = json.loads((run/'outcome.json').read_text())['steps']
    for filename, digest in SHARDS.items():
        if sha(root/'base'/'UD-Q4_K_XL'/filename) != digest:
            raise ValueError('Base changed')
    from unsloth import FastLanguageModel
    import torch
    torch.manual_seed(3407)
    model,_ = FastLanguageModel.from_pretrained(model_name=str(root/'base'),
        gguf_file='UD-Q4_K_XL/'+next(iter(SHARDS)),gguf_packed=True,offload_layers='auto',
        max_seq_length=1024,local_files_only=True,dtype=torch.bfloat16)
    model = FastLanguageModel.get_peft_model(model,r=16,target_modules=TARGETS,lora_alpha=16,
        lora_dropout=0,bias='none',use_gradient_checkpointing='unsloth',random_state=3407)
    model.eval()
    params = {k.replace('.default.weight','.weight'):v for k,v in model.named_parameters() if v.requires_grad}
    if not params or not any('lora_B' in k for k in params) or any('lora_' not in k for k in params):
        raise ValueError('Unexpected trainable tensors')
    if any(torch.count_nonzero(v) for k,v in params.items() if 'lora_B' in k):
        raise ValueError('Base arm already adapted')

    paths = {step:run/f'step-{step}'/'adapter_model.safetensors'
             for step in (256,768,final) if step <= final}
    compare(model, params, sample, run/'validation.jsonl', paths)


def compare(model, params, sample, destination, paths):
    import torch

    def score(row):
        x = torch.tensor([row['input_ids']],device='cuda')
        labels = torch.tensor([row['labels']],device='cuda')
        loss = model(input_ids=x,attention_mask=torch.ones_like(x),labels=labels,use_cache=False).loss.item()
        if not math.isfinite(loss) or loss <= 0:
            raise ValueError('Invalid loss')
        return loss

    with torch.no_grad(), destination.open('x') as output:
        for step,path in {0:None, **paths}.items():
            digest = None
            if path:
                install(params,path)
                digest = sha(path)
            losses = [(score(a),score(b)) for a,b in sample]
            if step == 0:
                base = losses
            elif base == losses:
                raise ValueError('Adapter had no effect')
            report = dict(step=step, digest=digest, artists=len(losses),
                          loss=statistics.mean(a for a,b in losses),
                          beats_base=sum(a<c for (a,b),(c,d) in zip(losses,base)),
                          advantage=statistics.mean(b-a for a,b in losses),
                          beats_swap=sum(a<b for a,b in losses))
            print(json.dumps(dict(report,losses=losses)),file=output,flush=True)
            print(json.dumps(report),flush=True)


if __name__ == '__main__':
    os.umask(0o077)
    os.environ.update(HF_HUB_OFFLINE='1',UNSLOTH_DISABLE_STATISTICS='1',WANDB_DISABLED='true',
                      TOKENIZERS_PARALLELISM='false')
    evaluate(Path(sys.argv[1]).resolve())
