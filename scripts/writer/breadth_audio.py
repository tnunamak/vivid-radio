"""Render the preselected drafts on the local gateway. No station or training controls."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import urllib.request as http

from breadth import read, save, sha
from breadth_sample import ARMS, JOBS, TAKES, freeze
from lyric_evidence import tokens


def tagged(text):
    parts = [s.strip() for s in text.strip().split('\n\n') if s.strip()]
    # Only an exactly repeated stanza is called a chorus. Preserve every word.
    marked = []
    for part in parts:
        label = 'Chorus' if parts.count(part)>1 else 'Verse'
        marked.append(f'[{label}]\n{part}')
    return '\n\n'.join(marked)


def post(route, data, content):
    base = os.environ['AZIZAM_BASE_URL'].rstrip('/')
    headers = {'Authorization':'Bearer '+os.environ['AZIZAM_API_KEY'],'Content-Type':content}
    with http.urlopen(http.Request(base+route,data=data,headers=headers),timeout=360) as r:
        return r.read(),r.headers.get('x-audio-model')


def transcript(path):
    audio = subprocess.check_output(['ffmpeg','-v','error','-xerror','-i',str(path),
                                     '-ac','1','-ar','16000','-f','wav','-'])
    bound = 'jamBreadth156'
    body = b''
    for k,v in [('model','whisper-1'),('response_format','json')]:
        body+=f'--{bound}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
    body+=f'--{bound}\r\nContent-Disposition: form-data; name="file"; filename="song.wav"\r\nContent-Type: audio/wav\r\n\r\n'.encode()
    body+=audio+f'\r\n--{bound}--\r\n'.encode()
    return json.loads(post('/audio/transcriptions',body,'multipart/form-data; boundary='+bound)[0])['text']


def payload(row, arm, i, digest):
    if (row['prompt'],row['seed'])!=JOBS[i] or row['arm']!=arm or row['digest']!=digest:
        raise ValueError('Unmatched draft')
    if row['finish']!='stop' or not tokens(row['text'] or ''):
        return None
    return dict(model='ace-music-v1-flash',seed=88000+i,duration=180,
                tags=TAKES[i][1],lyrics=tagged(row['text']))


def render(dest, arm, i, row, *, make_request=payload, titles=TAKES):
    prefix = dest/'takes'/f'{i}-{arm}'
    stamp = read(dest/'drafts'/(arm+'.json'))
    if stamp['plan']!=sha(dest/'drafts/plan.json'):
        raise ValueError('Changed plan')
    data = make_request(row,arm,i,stamp['adapter'])
    manifest = dict(prompt=row['prompt'],title=titles[i][0],arm=arm,request=data)
    spec = prefix.with_suffix('.json')
    if spec.exists():
        if read(spec)!=manifest:
            raise ValueError('Changed recording inputs')
    else:
        save(spec,manifest)
    if not data:
        print('incomplete',prefix.name,flush=True)
        return
    raw = prefix.with_suffix('.flac')
    receipt = prefix.with_suffix('.receipt')
    if not receipt.exists():
        if raw.exists():
            raise ValueError('Unreceipted take')
        start = time.monotonic()
        audio,model = post('/audio/generate',json.dumps(data).encode(),'application/json')
        if len(audio)<10000 or model!=data['model']:
            raise ValueError('Invalid audio delivery')
        with raw.open('xb') as f:
            f.write(audio)
        save(receipt,dict(model=model,seconds=time.monotonic()-start,file=sha(raw),request=sha(spec)))
    if read(receipt)['file']!=sha(raw) or read(receipt)['request']!=sha(spec):
        raise ValueError('Changed recording')
    asr = prefix.with_suffix('.asr')
    if not asr.exists():
        save(asr,dict(text=transcript(raw),file=sha(raw)))
    print('verified',prefix.name,read(receipt)['seconds'],flush=True)


def run(root, watch):
    folder = root/'breadth-01'
    dest = freeze(folder)
    media = folder/'takes'
    media.mkdir(exist_ok=True,mode=0o700)
    for arm in ARMS:
        for i in TAKES:
            path = dest/(arm+'.jsonl')
            while True:
                lines = path.read_bytes().splitlines(keepends=True) if path.exists() else []
                if len(lines)>i and lines[i].endswith(b'\n'):
                    break
                if not watch:
                    raise ValueError('Waiting for '+arm)
                time.sleep(30)
            render(folder,arm,i,json.loads(lines[i]))


if __name__=='__main__':
    os.umask(0o077)
    run(Path(sys.argv[1]).resolve(),'--watch' in sys.argv)
