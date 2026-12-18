"""Local development set. One machine-edit per excerpt, three recordings, no selection."""
import hashlib
import json
import os
from pathlib import Path
import sys
from urllib.parse import urlparse
from principal_live_take import fetch
from principal_heard import recognize
from score_session import call, render_request, EXT

PROMPT = """You are doing a last sing-through before a session. You get one line change.
Pick the line most likely to make a listener wince at filler, a stock image, a meaningless rhyme or a joke explained.
Replace it with something this particular person would actually let slip. Let the listener put two and two together.
Stay true to the request. Keep the beat and roughly the syllables, neighbors, point of view and emotional register.
A plain line is fine. Don't add a simile to make it poetic. Never change a mandated opening.
Return only a JSON object with the one-based sung line number and one replacement line."""
SCHEMA = dict(type='object',properties={'number':dict(type='integer',minimum=1,maximum=8),
              'line':dict(type='string')},required=['number','line'],additionalProperties=False)


def save(file, data):
    with file.open('xb') as f:
        f.write(data if isinstance(data,bytes) else json.dumps(data,ensure_ascii=False,indent=2).encode())


def read(file):
    return json.loads(file.read_text())


def excerpt(text):
    lines, positions = [], []
    for line in text.splitlines():
        if line.strip() and not line.startswith('['):
            positions.append(len(lines))
        lines.append(line)
        if len(positions)==8:
            return lines,positions
    raise ValueError('Short excerpt')


def replace(lines,positions,edit):
    new=lines.copy()
    if type(edit['number']) is not int or not 1<=edit['number']<=8:
        raise ValueError('Invalid line')
    index=positions[edit['number']-1]
    value=edit['line'].strip()
    if not value or len(value)>180 or len(value.splitlines())!=1 or '[' in value or value==new[index]:
        raise ValueError('Invalid revision')
    new[index]=value
    return new


def run(root):
    if urlparse(os.environ['AZIZAM_BASE_URL']).hostname!='127.0.0.1':
        raise ValueError('Use local gateway')
    dest=root/'score-rewrite-01'
    dest.mkdir(exist_ok=True,mode=0o700)
    model=fetch('models')['data'][0]['id']
    if 'Qwen4-35B-A3B-UD-IQ4_XS' not in model:
        raise ValueError('Unexpected writer')
    for i in range(6):
        d=dest/str(i)
        d.mkdir(exist_ok=True)
        row=read(root/'principal-audio-01'/f'principal{i}.json')
        lines,pos=excerpt(row['final']['lyrics'])
        numbered='\n'.join(f'{j+1}. {lines[k]}' for j,k in enumerate(pos))
        req=dict(model='current',seed=6200+i,temperature=.8,top_p=.93,max_tokens=180,
            stream=False,reasoning_effort='none',cache_prompt=False,
            response_format=dict(type='json_schema',json_schema=dict(name='edit',strict=True,schema=SCHEMA)),
            messages=[dict(role='system',content=PROMPT),dict(role='user',content=row['note']+'\n'+row['caption']+'\n'+numbered)])
        song=dict(model='ace-music-v1-flash',seed=6500+i,duration=55,tags=row['caption'],lyrics='\n'.join(lines))
        plan=dict(writer=model,call=req,song=song)
        if not (d/'plan.json').exists():
            save(d/'plan.json',plan)
        if read(d/'plan.json')!=plan:
            raise ValueError('Study changed')
        if not (d/'edit.json').exists():
            save(d/'edit.json',fetch('chat/completions',req)['choices'][0])
        edit=read(d/'edit.json')
        try:
            if edit['finish_reason']!='stop':
                raise ValueError('Incomplete')
            changed=replace(lines,pos,json.loads(edit['message']['content']))
        except (ValueError,KeyError,TypeError):
            print(i,'invalid edit')
            continue
        if not (d/'preview.json').exists():
            save(d/'preview.json',call(song,True))
        first=render_request(song,read(d/'preview.json'))
        fixed=dict(first,lyrics='\n'.join(changed))
        fresh=dict(fixed,extensions={EXT:{'plan':fixed['extensions'][EXT]['plan']}})
        for name,payload in [('original',first),('reuse',fixed),('fresh',fresh)]:
            track=d/(name+'.flac')
            if not track.exists():
                save(track,call(payload))
            digest=hashlib.sha256(track.read_bytes()).hexdigest()
            receipt=d/(name+'.json')
            if not receipt.exists():
                save(receipt,dict(payload=payload,sha256=digest))
            if read(receipt)!=dict(payload=payload,sha256=digest):
                raise ValueError('Recording mismatch')
            print(i,name,digest[:10],flush=True)
    for track in sorted(dest.glob('*/*.flac')):
        transcript=track.with_suffix('.asr')
        if not transcript.exists():
            save(transcript,recognize(track).encode())


if __name__=='__main__':
    os.umask(0o077)
    run(Path(sys.argv[1]))
