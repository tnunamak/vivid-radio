"""Private paired songwriter sampler. One isolated CPU server and immutable attempt order."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time

from range_sample import adapter, save, sha
from sample_scaling import request, SHARDS

SYSTEM = ('Write an original English song for a singer. Return only the sung words, '
          'one line at a time with a blank line between sections. No headings, notes or artist names. '
          'Honor the listener first. Invent whatever they leave open. Fit a 180-second recording.')
CASES = [
    ('I feel lighter today.', ''),
    ('Something with the playful bite of Lily Allen about a neighbor.', ''),
    ('A sunny tune about an eviction. Never use the word rent.', ''),
    ('Start with a chorus whose first line is exactly "I saved you the window". '
     'Bring it back unchanged after each of two verses.',
     'Write three sections only, the chorus, verse one, verse two. Leave out repeats. The studio inserts both returns.'),
    ('Start with a chorus. After one verse, repeat it. After one more verse, change the last chorus to admit I broke the vase.',
     'Write four sections only, the opening chorus, two separate verses, then the changed chorus. The studio inserts the exact repeat.'),
    ('A tiny lullaby to the moon. Just four lines total.', ''),
    ('A long story told by the last projectionist in town, from the first matinee to the demolition. No chorus.',
     'Write four different verses, one for each turn of the story. Use about 220 words.'),
    ('A stomping blues about my broken washing machine. Open with a four-line chorus and repeat it after every one of three verses.',
     'Write four sections only, the chorus then three different verses. The studio inserts the returns.'),
]


def pilot():
    return [dict(case=i, seed=83140+2*i+j, arm=arm, prompt=note+('\nStudio plan: '+plan if plan else ''))
            for j in range(2) for i,(note,plan) in enumerate(CASES)
            for arm in (('base','breadth') if (i+j)%2==0 else ('breadth','base'))]


def run(root, folder, jobs):
    dest = root/folder
    dest.mkdir(mode=0o700,exist_ok=True)
    lora = adapter(root,'prior')
    server = Path.home()/'applications/llamacpp-b12973-qwen4-kernels/bin/llama-server'
    model = root/'base/UD-Q4_K_XL'
    for name,digest in SHARDS.items():
        if sha(model/name)!=digest:
            raise ValueError('Unexpected base')
    args = [str(server),'-m',str(model/next(iter(SHARDS))),'--lora',str(lora),
            '--lora-init-without-apply','-ngl','0','-t','10','-c','4096','-np','1',
            '--host','127.0.0.1','--port','5276','--no-warmup','--reasoning-budget','0']
    settings = dict(temperature=.85,top_p=.93,max_tokens=1024,cache_prompt=False,
                    chat_template_kwargs=dict(enable_thinking=False))
    plan = dict(system=SYSTEM, jobs=jobs, adapter=sha(lora), base=SHARDS, args=args,
                binary=sha(server), settings=settings, script=sha(Path(__file__)))
    spec = dest/'plan.json'
    if not spec.exists():
        save(spec,plan)
    if json.loads(spec.read_text())!=plan:
        raise ValueError('Changed study')
    manifest = sha(spec)
    output = dest/'drafts.jsonl'
    old = list(map(json.loads,output.read_text().splitlines())) if output.exists() else []
    if [r['job'] for r in old]!=jobs[:len(old)] or any(r['manifest']!=manifest for r in old):
        raise ValueError('Unexpected prefix')
    if len(old)==len(jobs):
        return
    start = time.monotonic()
    with (dest/'server.log').open('ab') as log, output.open('a') as out:
        proc = subprocess.Popen(args,stdout=log,stderr=log,env=dict(os.environ,CUDA_VISIBLE_DEVICES=''))
        try:
            for _ in range(180):
                if proc.poll() is not None:
                    raise RuntimeError('Server failed')
                try:
                    if request('health')['status']=='ok':
                        break
                except OSError:
                    pass
                time.sleep(1)
            else:
                raise TimeoutError('Server startup')
            cold = time.monotonic()-start
            for idx,job in enumerate(jobs[len(old):],len(old)):
                t = time.monotonic()
                scale = {'base':0,'breadth':1}[job['arm']]
                state = request('lora-adapters')
                if len(state)!=1 or state[0]['path']!=str(lora) or proc.poll() is not None:
                    raise RuntimeError('Unexpected private sampler')
                if state[0]['scale']!=scale:
                    request('lora-adapters',[dict(id=0,scale=scale)])
                if request('lora-adapters')[0]['scale']!=scale:
                    raise RuntimeError('Scale mismatch')
                data = request('v1/chat/completions',dict(**settings,**({'grammar':job['grammar']} if 'grammar' in job else {}),seed=job['seed'],messages=[
                    dict(role='system',content=SYSTEM),dict(role='user',content=job['prompt'])]))
                choice = data['choices'][0]
                row = dict(manifest=manifest,job=job,finish=choice['finish_reason'],
                           text=choice['message'].get('content') or '',usage=data['usage'],
                           seconds=time.monotonic()-t,startup=cold if idx==len(old) else 0)
                print(json.dumps(row),file=out,flush=True)
                os.fsync(out.fileno())
                print(idx+1,job['arm'],row['finish'],round(row['seconds'],1),flush=True)
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=15)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()


if __name__=='__main__':
    os.umask(0o077)
    run(Path(sys.argv[1]).resolve(),'principal-01',pilot())
