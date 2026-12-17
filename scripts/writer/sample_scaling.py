"""Offline first-draft auditions. Keep failures, never select a best-of-N."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import urllib.request
from audition_adapter import convert_snapshot
from train import SHARDS, sha
from scaling import SYSTEM, SEEDS

REQUESTS = (
    'Country', 'Soft R&B', 'Dance pop', 'Folk rock', 'Neo soul', 'Garage punk',
    'Disco', 'Gospel', 'Children’s song', 'Acoustic blues', 'Dream pop', 'Rap',
    'Homesick', 'Jealous but happy for you', 'The first day of summer', 'Stage fright',
    'A protest song', 'Something funny about work', 'I miss my sister', 'An apology',
    'A lullaby for grown-ups', 'A breakup that feels good', 'A very quiet celebration',
    'Something to shout with friends',
)
ARMS = {'A':('first',700),'B':('repeat',700),'C':('fresh',700),
        'D':('sparse',1400),'E':('fresh',3500)}


def request(path, data=None):
    body = None if data is None else json.dumps(data).encode()
    req = urllib.request.Request('http://127.0.0.1:5276/'+path,body,{'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=300) as result:
        return json.load(result)


def sample(root, dest, label, adapter, *, prompts=None, system=SYSTEM):
    output = dest/(label+'.jsonl')
    existing = list(map(json.loads,output.read_text().splitlines())) if output.exists() else []
    if prompts is None:
        prompts = [(q, 18000+2*i+j) for i,q in enumerate(REQUESTS) for j in range(2)]
    digest = sha(adapter)
    if [(r['prompt'],r['seed']) for r in existing] != prompts[:len(existing)] or any(
            r['digest'] != digest or r['arm'] != label for r in existing):
        raise ValueError('Mismatched partial run')
    if len(existing)==len(prompts):
        return
    server = Path.home()/'applications/llamacpp-b12973-qwen4-kernels/bin/llama-server'
    cmd = [str(server),'-m',str(root/'base/UD-Q4_K_XL'/next(iter(SHARDS))),
           '--lora',str(adapter),'--lora-init-without-apply','-ngl','0','-t','10','-c','4096',
           '-np','1','--host','127.0.0.1','--port','5276','--no-warmup','--reasoning-budget','0']
    with (dest/'server.log').open('ab') as log, output.open('a') as f:
        proc = subprocess.Popen(cmd,stdout=log,stderr=log,env=dict(os.environ,CUDA_VISIBLE_DEVICES=''))
        try:
            for _ in range(240):
                if proc.poll() is not None:
                    raise RuntimeError('Server failed')
                try:
                    if request('health')['status']=='ok':
                        break
                except OSError:
                    pass
                time.sleep(1)
            else:
                raise TimeoutError('Loading base')
            scale = int(label!='base')
            adapters = request('lora-adapters')
            if len(adapters)!=1 or adapters[0]['path']!=str(adapter) or proc.poll() is not None:
                raise RuntimeError('Unexpected server')
            request('lora-adapters',[dict(id=0,scale=scale)])
            if request('lora-adapters')[0]['scale'] != scale:
                raise RuntimeError('Scale mismatch')
            for prompt,seed in prompts[len(existing):]:
                result = request('v1/chat/completions',dict(messages=[
                    dict(role='system',content=system),dict(role='user',content=prompt)],
                    temperature=.85,top_p=.93,max_tokens=1024,cache_prompt=False,
                    seed=seed,chat_template_kwargs=dict(enable_thinking=False)))
                choice = result['choices'][0]
                print(json.dumps(dict(arm=label,prompt=prompt,seed=seed,digest=digest,
                    finish=choice['finish_reason'],text=choice['message'].get('content'))),file=f,flush=True)
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=15)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()


def main(root):
    folder = root/'scaling-01'
    dest = folder/'drafts'
    dest.mkdir(exist_ok=True,mode=0o700)
    sample(root,dest,'base',root/'run-01/step-1495/audition.gguf')
    for seed in SEEDS:
        run = folder/str(seed)
        for key,(branch,step) in ARMS.items():
            snapshot = run/branch/f'step-{step}'
            # Only consume a complete branch, never a partially written checkpoint.
            if not (snapshot.parent/'outcome.json').exists():
                return
            adapter = snapshot/'audition.gguf'
            if not adapter.exists():
                convert_snapshot(root,snapshot)
            sample(root,dest,f'{seed}-{key}',adapter)
    (dest/'complete').touch()


if __name__ == '__main__':
    os.umask(0o077)
    main(Path(sys.argv[1]).resolve())
