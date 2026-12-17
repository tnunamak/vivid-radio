"""Private development comparison. Only the optional suggested words change."""
import json
import os
from pathlib import Path
import random
import subprocess
import sys
from urllib.request import Request, urlopen

from refrain_pairs import paired, report
from screen_trial import save
from train import sha

SYSTEM = """Write an original song in English. Give only the sung lines with all repeats written out and blank lines between sections. No title, labels or explanation. Serve the listener first. The pitch is a suggestion. Improve or replace it freely. Make the refrain worth returning to through rhythm, language or what happens around it. Never transplant a known lyric."""
CONTEXT = """
const {program,compose}=require('./director');
const stop=new Error('captured');
(async()=>{
  const result=[];
  for(const note of JSON.parse(require('fs').readFileSync(0,'utf8'))){
    const plan=program([],[],note,[],()=>.4,{influence:0});
    try {
      await compose(plan,note,[],180,async()=>({pitches:[{hook:'placeholder'}]}),async(_,user)=>{
        result.push(JSON.parse(user.split('\\n')[0]));
        throw stop;
      },null);
    } catch(e) { if(e!==stop) throw e; }
  }
  console.log(JSON.stringify(result));
})();
"""


def freeze(root):
    report(root)
    full,bare=[json.loads((root/d/'plan.json').read_text())['jobs'] for d in ('workshop-01','workshop-02')]
    contexts=json.loads(subprocess.check_output(['node','-e',CONTEXT],
                          input=json.dumps([j['note'] for j in full]).encode()))
    by_seed={j['seed']:c for j,c in zip(full,contexts,strict=True)}
    rng=random.Random(7359)
    slots=list(range(3))*8
    rng.shuffle(slots)
    choices={j['seed']:slots[i] for i,j in enumerate(full)}
    jobs=[]
    for (seed,slot),a,b in paired(full,bare):
        if choices[seed]!=slot:
            continue
        c=by_seed[seed]
        if c['listener']!=a['note']:
            raise ValueError('Wrong listener')
        for draw in (0,1):
            for kind,job in [('bare',a),('supplied',b)]:
                jobs.append(dict(id=seed,slot=slot,draw=draw,kind=kind,seed=seed+1000*(draw+1),
                                 input=dict(c,pitches=job['pitches'])))
    rng.shuffle(jobs)
    return jobs


def local(path,body=None):
    req=Request('http://127.0.0.1:5051/v1/'+path,None if body is None else json.dumps(body).encode(),
                headers={'Content-Type':'application/json'})
    with urlopen(req,timeout=180) as f:
        return json.load(f)


def run(root):
    folder=root/'refrain-01'
    folder.mkdir(mode=0o700,exist_ok=True)
    jobs=freeze(root)
    model=local('models')['data'][0]['id']
    if 'Qwen4-35B-A3B-UD-IQ4_XS' not in model:
        raise ValueError('Wrong local writer')
    settings=dict(temperature=.85,top_p=.93,max_tokens=1024,reasoning_effort='none',cache_prompt=False)
    plan=dict(jobs=jobs,model=model,system=SYSTEM,settings=settings,code=sha(Path(__file__)),
              director=sha(Path('director.js')))
    path=folder/'plan.json'
    if not path.exists():
        save(path,plan)
    if json.loads(path.read_text())!=plan:
        raise ValueError('Changed trial')
    for n,job in enumerate(jobs):
        out=folder/f'{n:03}.json'
        if out.exists():
            if json.loads(out.read_text())['job']!=job:
                raise ValueError('Changed receipt')
            continue
        reply=local('chat/completions',dict(settings,model='current',seed=job['seed'],messages=[
            dict(role='system',content=SYSTEM),dict(role='user',content=json.dumps(job['input'],ensure_ascii=False))]))
        if reply['model']!=model:
            raise ValueError('Changed engine')
        c=reply['choices'][0]
        save(out,dict(job=job,text=c['message']['content'],finish=c['finish_reason']))


if __name__=='__main__':
    os.umask(0o077)
    run(Path(sys.argv[1]))
