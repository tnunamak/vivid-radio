"""Private matched lyric auditions with the workshop's original pitch sheets."""
import json
import os
import re
import argparse
from pathlib import Path
import subprocess
import time
import urllib.request

from sample_scaling import REQUESTS
from train import SHARDS, sha

SYSTEM = """Write one complete original English lyric for the listener. Return only the sung lines, separated into sections by blank lines, with all repeats written out. No title, directions or explanation.
Audition these three workshop ideas silently. Choose the one that best serves the listener, or improve it. Give the singer a reason to sing this particular hook. Let rhythm and line length fit the requested delivery. Give each section a job. A refrain may repeat exactly if what happens around it changes how it feels. Use the singer's own language. Never transplant a famous refrain."""
PORT = 5277


def freeze(rows):
    slots = {r['id']: r for r in rows}
    if len(slots) != len(rows):
        raise ValueError('Duplicate workshop id')
    jobs = []
    for i, note in enumerate(REQUESTS):
        row = slots[2*i]
        ideas = row['pitch']['pitches']
        if row['request'] != note or len(ideas) != 3:
            raise ValueError('Unmatched workshop')
        pitches = [{k:p[k] for k in ('premise','hook','voice','rhythm','arrangement')} for p in ideas]
        jobs.append(dict(note=note, pitches=pitches, seed=27000+i))
    return jobs


TOPLINE_SHA = '413de0e52d49cd182cb024a9a45449831818886abb6048a6bd489ec2580de5b7'


def without_hooks(jobs):
    """Withhold even fragments quoted in performance notes."""
    def triples(text):
        words = re.findall(r"\w+", text.casefold())
        return set(zip(words, words[1:], words[2:]))

    def redact(p):
        result = {}
        for key in ('premise', 'voice', 'rhythm', 'arrangement'):
            text = re.sub(r"(?<!\w)'(.{1,90}?)'(?!\w)", "the hook", p[key])
            text = re.sub(r"\b(first|each|last|final|the|Four-syllable) the hook", r"\1 hook", text)
            text = text.replace("word the hook", "hook word")
            text = text.replace('hold the note is the only sustained pitch',
                                'only one pitch is sustained')
            text = text.replace('the same three notes', 'the original three pitches')
            if triples(text) & triples(p['hook']):
                raise ValueError(f'Hook fragment in {key}')
            result[key] = text
        return result
    return [dict(j, pitches=[redact(p) for p in j['pitches']]) for j in jobs]


def call(path, data=None, port=PORT):
    req = urllib.request.Request(f'http://127.0.0.1:{port}/'+path,
        None if data is None else json.dumps(data).encode(), {'Content-Type':'application/json'})
    with urllib.request.urlopen(req, timeout=600) as response:
        return json.load(response)


def run(root, source, dest, withhold=False, specialist=False, prepare=False, limit=None):
    jobs = freeze(json.loads(source.read_text())['new'])
    if withhold:
        jobs = without_hooks(jobs)
    system = SYSTEM
    port = PORT
    adapter = root/'scaling-01/3407/fresh/step-700/audition.gguf'
    model = root/'base/UD-Q4_K_XL'/next(iter(SHARDS))
    server = Path.home()/'applications/llamacpp-b12973-qwen4-kernels/bin/llama-server'
    settings = dict(temperature=.85, top_p=.93, max_tokens=1024, cache_prompt=False,
                    chat_template_kwargs=dict(enable_thinking=False))
    if specialist:
        if not withhold:
            raise ValueError('Use the withheld workshop for Topline')
        port = 5278
        model = root/'topline/model.gguf'
        if sha(model) != TOPLINE_SHA:
            raise ValueError('Unexpected Topline weights')
        system = 'You are the Topline Writer. Write original, performable song lyrics.'
        settings['temperature'] = .7
    plan = dict(jobs=jobs, system=system, settings=settings, adapter=None if specialist else sha(adapter),
                model=str(model), server=sha(server), source=sha(source))
    if specialist:
        plan.update(weights=TOPLINE_SHA, instructions=SYSTEM)
    dest.mkdir(mode=0o700, exist_ok=True)
    manifest = dest/'plan.json'
    if not manifest.exists():
        with manifest.open('x') as f:
            json.dump(plan,f,ensure_ascii=False)
    if json.loads(manifest.read_text()) != plan:
        raise ValueError('Changed study')
    order = [(j,scale) for i,j in enumerate(jobs) for scale in (i%2,1-i%2)]
    if prepare:
        return
    if specialist:
        order = [(j, 'topline') for j in jobs]
    if limit is not None:
        order = order[:limit]
    drafts = dest/'drafts.jsonl'
    prior = list(map(json.loads,drafts.read_text().splitlines())) if drafts.exists() else []
    if [(r['seed'],r['scale']) for r in prior] != [(j['seed'],s) for j,s in order[:len(prior)]]:
        raise ValueError('Changed draft order')
    if len(prior)==len(order):
        return
    flags = ['--alias',TOPLINE_SHA] if specialist else ['--lora',str(adapter),'--lora-init-without-apply']
    cmd = [str(server),'-m',str(model),*flags,
           '-ngl','0','-t','4' if specialist else '6','-c','4096','-np','1','--host','127.0.0.1','--port',str(port),
           '--no-warmup','--reasoning-budget','0']
    def request(path, data=None):
        return call(path, data, port)
    with (dest/'server.log').open('ab') as log, drafts.open('a') as f:
        proc = subprocess.Popen(cmd,stdout=log,stderr=log,env=dict(os.environ,CUDA_VISIBLE_DEVICES=''))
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
                raise TimeoutError('Loading base')
            for job,scale in order[len(prior):]:
                if specialist:
                    models = request('v1/models')['data']
                    if proc.poll() is not None or len(models)!=1 or models[0]['id']!=TOPLINE_SHA:
                        raise RuntimeError('Unexpected specialist server')
                else:
                    state = request('lora-adapters')
                    if proc.poll() is not None or len(state)!=1 or state[0]['path']!=str(adapter):
                        raise RuntimeError('Unexpected server')
                    request('lora-adapters',[dict(id=0,scale=scale)])
                    if request('lora-adapters')[0]['scale']!=scale:
                        raise RuntimeError('Scale mismatch')
                start = time.monotonic()
                prompt = json.dumps(dict(listener=job['note'],pitches=job['pitches']),ensure_ascii=False)
                if specialist:
                    prompt = SYSTEM + '\n' + prompt
                response = request('v1/chat/completions',dict(settings,seed=job['seed'],messages=[
                    dict(role='system',content=system),dict(role='user',content=prompt)]))
                choice = response['choices'][0]
                print(json.dumps(dict(seed=job['seed'],scale=scale,finish=choice['finish_reason'],
                    seconds=time.monotonic()-start,text=choice['message'].get('content'))),file=f,flush=True)
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=15)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()


if __name__=='__main__':
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    for arg in ('root','source','dest'):
        parser.add_argument(arg,type=lambda p: Path(p).resolve())
    for flag in ('withhold','specialist','prepare'):
        parser.add_argument('--'+flag,action='store_true')
    parser.add_argument('--limit',type=int)
    run(**vars(parser.parse_args()))
