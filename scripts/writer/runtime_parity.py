"""Compare fixed next-token distributions, never resample drafts or change a live adapter."""
import fcntl
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import time
import urllib.request
from train import SHARDS, sha

ARM = 'mixed-3407'
PORT = 5287


def local(path, data=None):
    body = None if data is None else json.dumps(data).encode()
    req = urllib.request.Request(f'http://127.0.0.1:{PORT}/'+path, body, {'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=240) as response:
        return json.load(response)


def freeze(root, out):
    from tokenizers import Tokenizer
    from principal import SYSTEM
    from scaling import SYSTEM as trained
    from latitude_sample import selected, checkpoint
    tok = Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    src = root/'head-order-01'
    plan = json.loads((src/'plan.json').read_text())
    jobs = selected()
    adapter = checkpoint(root,ARM).parent/'adapter_model.safetensors'
    digest = sha(src/(ARM+'.gguf'))
    assert digest == plan['exports'][ARM][1] and jobs == plan['jobs'] and SYSTEM == plan['system']
    cases = []
    rows = [json.loads(line) for line in (src/(ARM+'.jsonl')).read_text().splitlines()]
    assert len(rows) == len(plan['cases']) == 8
    for i,row in zip(plan['cases'],rows):
        assert (row['digest'], row['prompt'], row['seed']) == (digest,jobs[i]['prompt'],jobs[i]['seed'])
        ids = tok.encode(row['text'],add_special_tokens=False).ids
        for name,system in [('trial',SYSTEM),('train',trained)]:
            messages = [dict(role='system',content=system),dict(role='user',content=row['prompt'])]
            rendered = local('apply-template',dict(messages=messages,chat_template_kwargs=dict(enable_thinking=False)))['prompt']
            prefix = local('tokenize',dict(content=rendered,add_special=True,parse_special=True))['tokens']
            for n in (0,32,96):
                if n < len(ids):
                    cases.append(dict(case=i,system=name,messages=messages,prefix=prefix,n=n,ids=prefix+ids[:n],target=ids[n]))
    with (out/'inputs.json').open('x') as f:
        json.dump(dict(cases=cases,source=sha(adapter),export=digest,base=SHARDS),f)


def probabilities(result):
    token = result['completion_probabilities'][0]
    top = token.get('top_logprobs') or token.get('top_probs')
    if not top:
        raise ValueError(list(token))
    probs = {str(p['id']): math.exp(p['logprob']) if 'logprob' in p else p['prob'] for p in top}
    if len(probs)!=64 or min(probs.values())<0 or not 0 < sum(probs.values()) <= 1.0001:
        raise ValueError('Invalid next-token probabilities')
    return probs


def prefix_length(lines,count):
    done=0
    for line in lines:
        row=json.loads(line)
        done+=1
        if (not line.endswith('\n') or done>count or len(row)!=64 or
                not all(k.isdigit() and v>=0 for k,v in row.items()) or not 0<sum(row.values())<=1.0001):
            raise ValueError('Incomplete or invalid result')
    return done


def require_headroom(available, pressure, capped):
    if not capped or available < 48 * 1024**2 or pressure >= 1:
        raise RuntimeError('Require a dedicated memory-capped unit, 48 GiB available and low pressure')


def preflight():
    group = Path('/sys/fs/cgroup') / Path('/proc/self/cgroup').read_text().strip().split('::')[-1].lstrip('/')
    limit = (group/'memory.max').read_text().strip()
    available = int(Path('/proc/meminfo').read_text().split('MemAvailable:')[1].split()[0])
    full = Path('/proc/pressure/memory').read_text().split('full ')[1]
    pressure = float(full.split('avg60=')[1].split()[0])
    require_headroom(available,pressure,limit.isdigit() and int(limit)<=40*1024**3)
    import socket
    with socket.socket() as guard:
        busy = guard.connect_ex(('127.0.0.1',5276)) == 0
    if busy:
        raise RuntimeError('Wait for the existing replay to finish')


def serve(root,out):
    exe = Path.home()/'applications/llamacpp-b12973-qwen4-kernels/bin/llama-server'
    adapter = root/'head-order-01'/(ARM+'.gguf')
    cmd = [str(exe),'-m',str(root/'base/UD-Q4_K_XL'/next(iter(SHARDS))),
           '--lora',str(adapter),'--lora-init-without-apply','-ngl','0','-t','4','-c','4096',
           '-np','1','--host','127.0.0.1','--port',str(PORT),'--no-warmup','--reasoning-budget','0']
    receipt=out/'cpu-receipt.json'
    identity=dict(binary=sha(exe),export=sha(adapter))
    if (out/'inputs.json').exists():
        identity['inputs']=sha(out/'inputs.json')
    if receipt.exists():
        if json.loads(receipt.read_text())!=identity:
            raise ValueError('Changed CPU comparison')
    elif list(out.glob('cpu-*.jsonl')):
        raise ValueError('Unverified results, preserve existing files')
    with (out/'cpu.log').open('a') as log:
        proc = subprocess.Popen(cmd,stdout=log,stderr=log,env=dict(os.environ,CUDA_VISIBLE_DEVICES=''))
        try:
            for _ in range(300):
                if proc.poll() is not None:
                    raise RuntimeError('Private server stopped')
                try:
                    if local('health')['status']=='ok':
                        break
                except OSError:
                    pass
                time.sleep(1)
            else:
                raise TimeoutError('Loading base')
            assert local('lora-adapters')[0]['path']==str(adapter) and proc.poll() is None
            if not (out/'inputs.json').exists():
                freeze(root,out)
            data = json.loads((out/'inputs.json').read_text())
            assert data['export']==identity['export']
            if not receipt.exists():
                identity['inputs']=sha(out/'inputs.json')
                with receipt.open('x') as f:
                    json.dump(identity,f)
            for scale in (0,1):
                local('lora-adapters',[dict(id=0,scale=scale)])
                assert local('lora-adapters')[0]['scale']==scale
                path=out/f'cpu-{scale}.jsonl'
                with path.open('a+') as f:
                    f.seek(0)
                    start=prefix_length(f,len(data['cases']))
                    for c in data['cases'][start:]:
                        result = local('completion',dict(prompt=c['ids'],n_predict=1,n_probs=64,temperature=0,
                            cache_prompt=False,post_sampling_probs=False,return_tokens=True))
                        probs = probabilities(result)
                        print(json.dumps(probs),file=f,flush=True)
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=15)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()


def native(root,out):
    os.environ['UNSLOTH_RETURN_LOGITS']='1'
    from train import load_model
    from validate import install
    from latitude_sample import checkpoint
    data=json.loads((out/'inputs.json').read_text())
    path=checkpoint(root,ARM).parent/'adapter_model.safetensors'
    assert data['source']==sha(path) and data['base']==SHARDS
    for k,v in SHARDS.items():
        assert sha(root/'base/UD-Q4_K_XL'/k)==v
    model,_,_=load_model(root,3407)
    import torch
    from transformers import AutoTokenizer
    tok=AutoTokenizer.from_pretrained(str(root/'tokenizer'),local_files_only=True)
    params={k.replace('.default.weight','.weight'):p for k,p in model.named_parameters() if p.requires_grad}
    model.eval()
    with torch.no_grad():
        assert params and not any(torch.count_nonzero(p) for k,p in params.items() if 'lora_B' in k)
        for scale in (0,1):
            if scale:
                install(params,path)
            with (out/f'native-{scale}.jsonl').open('x') as f:
                for c in data['cases']:
                    tpl=tok.apply_chat_template(c['messages'],tokenize=False,enable_thinking=False,add_generation_prompt=True)
                    match=tok.encode(tpl,add_special_tokens=False)==c['prefix']
                    x=torch.tensor([c['ids']],device='cuda')
                    logits=model(input_ids=x,attention_mask=torch.ones_like(x),use_cache=False).logits
                    probs=logits[0,-1].float().softmax(-1)
                    assert torch.isfinite(probs).all()
                    values,indices=probs.topk(64)
                    print(json.dumps(dict(match=match,top=dict(zip(indices.tolist(),values.tolist())))),file=f,flush=True)


def distance(a,b):
    # The unreported tail can offset at most its own mass in each direction.
    def excess(x,y):
        shared = sum(max(0,x[k]-y[k]) for k in x.keys() & y.keys())
        unique = sum(x[k] for k in x.keys()-y.keys())
        return shared + max(0, unique - (1-sum(y.values())))
    return max(excess(a,b),excess(b,a))


def report(out):
    from statistics import mean
    cases=json.loads((out/'inputs.json').read_text())['cases']
    runs={}
    for name in ['native-0','native-1','cpu-0','cpu-1']:
        path=out/(name+'.jsonl')
        if not path.exists():
            continue
        rows=[json.loads(x) for x in path.read_text().splitlines()]
        print(name,len(rows),'of',len(cases))
        if name.startswith('native'):
            print('template mismatch',sum(not x['match'] for x in rows))
            rows=[x['top'] for x in rows]
        runs[name]=rows
        for system in ['train','trial']:
            for n in (0,32,96):
                group=[(c,p) for c,p in zip(cases,rows) if c['n']==n and c['system']==system]
                if group:
                    print(system,n,len(group),'top1 confidence',round(mean(max(p.values()) for c,p in group),3),
                          'matches recorded token',sum(str(c['target'])==max(p,key=p.get) for c,p in group))
    for left,right in [('native-0','cpu-0'),('native-1','cpu-1'),('native-0','native-1'),('cpu-0','cpu-1')]:
        pairs=list(zip(runs.get(left,[]),runs.get(right,[])))
        if pairs:
            print(left,right,'matched',len(pairs),'top1 agree',sum(max(a,key=a.get)==max(b,key=b.get) for a,b in pairs),
                  'mean TV floor',round(mean(distance(a,b) for a,b in pairs),4))


if __name__=='__main__':
    os.umask(0o077)
    root=Path(sys.argv[1]).resolve()
    out=root/'parity-01'
    mode=sys.argv[2]
    if mode=='report':
        report(out)
    elif mode in ('cpu','native'):
        with (out/'measurement.lock').open('a') as lock:
            fcntl.flock(lock,fcntl.LOCK_EX | fcntl.LOCK_NB)
            preflight()
            (serve if mode=='cpu' else native)(root,out)
    else:
        raise SystemExit('Choose cpu, native or report')
