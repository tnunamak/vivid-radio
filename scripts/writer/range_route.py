"""Check request-local adapter selection on an isolated loopback process."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import urllib.request

from breadth import read, sha
from train import SHARDS


def probe(root):
    folder = root/'range-01'
    adapter = folder/'fresh/step-2800/audition.gguf'
    digest = sha(adapter)
    if digest!=read(folder/'drafts/guided.json')['adapter']:
        raise ValueError('Wrong adapter')
    server = Path.home()/'applications/llamacpp-b12973-qwen4-kernels/bin/llama-server'
    model = root/'base/UD-Q4_K_XL'/next(iter(SHARDS))
    cmd = [str(server),'-m',str(model),'--lora',str(adapter),'--lora-init-without-apply',
           '-ngl','0','-t','6','-c','4096','-np','1','--host','127.0.0.1','--port','5277',
           '--no-warmup','--reasoning-budget','0']
    proc = subprocess.Popen(cmd,env=dict(os.environ,CUDA_VISIBLE_DEVICES=''),
                            stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL)

    def call(path,data=None):
        if proc.poll() is not None:
            raise RuntimeError('Isolated server stopped')
        req = urllib.request.Request('http://127.0.0.1:5277/'+path,
            json.dumps(data).encode() if data is not None else None,{'Content-Type':'application/json'})
        with urllib.request.urlopen(req,timeout=120) as response:
            return json.load(response)

    try:
        for _ in range(180):
            try:
                call('health')
                break
            except OSError:
                time.sleep(1)
        state = call('lora-adapters')
        print('Initial state',state,flush=True)
        if len(state)!=1 or state[0]['path']!=str(adapter):
            raise ValueError('Unexpected initial state')
        call('lora-adapters',[dict(id=0,scale=0)])
        state = call('lora-adapters')
        if state[0]['scale']!=0:
            raise ValueError('Cannot disable adapter')
        for prompt in ['A soul song about lightning.', 'Country about two sisters at a county fair.']:
            outputs=[]
            for scale in [None,1,None,1,0]:
                request = dict(messages=[dict(role='user',content='Write only lyrics. '+prompt)],
                    temperature=0,max_tokens=32,cache_prompt=False,seed=42,
                    chat_template_kwargs=dict(enable_thinking=False))
                if scale is not None:
                    request['lora']=[dict(id=0,scale=scale)]
                response = call('v1/chat/completions',request)
                text = response['choices'][0]['message']['content']
                if not text or call('lora-adapters')!=state:
                    raise ValueError('Empty result or global adapter state changed')
                outputs.append(text)
            a,b,c,d,e = outputs
            if a!=c or a!=e or b!=d or a==b:
                raise ValueError('Request isolation unconfirmed')
            print('Base, enabled, base, enabled, disabled reproduced. Global state unchanged.',flush=True)
        print('Verified',digest)
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=15)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()


if __name__=='__main__':
    probe(Path(sys.argv[1]).resolve())
