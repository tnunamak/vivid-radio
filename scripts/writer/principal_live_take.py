"""Deployment-format audition using the local studio base, independent of the adapter trial."""
import json
import os
from pathlib import Path
import sys
import time
import urllib.request
from principal import SYSTEM, sha, save
from principal_take import inputs, package
from principal_roles import roles
from principal_audio import stamp


def schema(count):
    fields={name:{'type':'array','items':{'type':'string'},'minItems':4,'maxItems':4}
            for name in roles(count)}
    return dict(type='json_schema',json_schema=dict(name='parts',strict=True,
                schema=dict(type='object',properties=fields,required=list(fields),additionalProperties=False)))


def fetch(endpoint,data=None):
    req=urllib.request.Request('http://127.0.0.1:5051/v1/'+endpoint,
        None if data is None else json.dumps(data).encode(),{'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=150) as f:
        return json.load(f)


def decode(text,count):
    obj=json.loads(text)
    if set(obj)!=set(roles(count)):
        raise ValueError('Missing role')
    result=[]
    for role in roles(count):
        lines=obj[role]
        if not isinstance(lines,list) or len(lines)!=4 or not all(isinstance(s,str) and s.strip() and '\n' not in s for s in lines):
            raise ValueError('Bad lines')
        result.append('['+role+']\n'+'\n'.join(lines))
    return '\n\n'.join(result)


def main(root):
    dest=root/'principal-live-01'
    dest.mkdir(mode=0o700,exist_ok=True)
    model=fetch('models')['data'][0]['id']
    if 'Qwen4-35B-A3B-UD-IQ4_XS' not in model:
        raise ValueError('Unexpected studio base')
    jobs=inputs('base',True)
    bodies=[]
    for j in jobs:
        body=dict(model='current',seed=j['seed'],temperature=.85,top_p=.93,max_tokens=1024,
                  stream=False,reasoning_effort='none',cache_prompt=False,
                  messages=[dict(role='system',content=SYSTEM),dict(role='user',content=j['prompt'])])
        if 'grammar' in j:
            body['response_format']=schema(j['case']-1)
            body['messages'][0]['content']='Write original English lyrics. Return the requested parts as arrays of sung lines. Write four lines per part. No labels inside lines.'
        bodies.append(body)
    stamp(dest/'plan.json',dict(model=model,bodies=bodies,script=sha(Path(__file__))))
    sections=[]
    for i,(j,body) in enumerate(zip(jobs,bodies)):
        f=dest/f'{i}.json'
        if not f.exists():
            t=time.monotonic()
            data=fetch('chat/completions',body)
            save(f,dict(result=data,seconds=time.monotonic()-t,plan=sha(dest/'plan.json')))
        row=json.loads(f.read_text())
        if row['plan']!=sha(dest/'plan.json') or row['result']['model']!=model:
            raise ValueError('Unexpected model or plan')
        choice=row['result']['choices'][0]
        try:
            text=choice['message']['content']
            if i>=4:
                text=decode(text,i-1)
            section=package(dict(job=j,finish=choice['finish_reason'],text=text))
        except ValueError:
            section=None
        sections.append(section)
        print(i,round(row['seconds'],2),choice['finish_reason'],bool(section),flush=True)
    stamp(root/'principal-audio-01'/'sections.json',sections)


if __name__=='__main__':
    os.umask(0o077)
    main(Path(sys.argv[1]).resolve())
