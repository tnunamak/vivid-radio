"""Compare two local recognizers on the fixed-return takes. Never infer omissions."""
from pathlib import Path
import json
import os
import re
import subprocess
import tempfile
import sys
from breadth_audio import post
from principal import sha, save
from lyric_evidence import tokens


def recognize(path):
    # Audio.cpp requires exact RIFF sizes. A non-seekable pipe leaves them unknown.
    with tempfile.TemporaryDirectory(dir=path.parent) as temp:
        wav=Path(temp)/'take.wav'
        subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(path),'-ac','1','-ar','16000',str(wav)],check=True)
        audio=wav.read_bytes()
    boundary='jamPrincipalEvidence'
    parts=[]
    for key,value in [('model','qwen3-asr-1.7b'),('response_format','json')]:
        parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'.encode())
    parts.extend([f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="song.wav"\r\nContent-Type: audio/wav\r\n\r\n'.encode(),audio,f'\r\n--{boundary}--\r\n'.encode()])
    value=json.loads(post('/audio/transcriptions',b''.join(parts),'multipart/form-data; boundary='+boundary)[0])
    if not value.get('text','').strip():
        raise ValueError('No transcript')
    return value['text']


def find(hook,words,limit):
    # Minimum token edit distance to a substring ending here. Take the earliest
    # admissible end, then restart. This maximizes the number of disjoint hits.
    if not hook or not 0<=limit<1:
        raise ValueError('Need a nonempty hook and strict threshold')
    initial=list(range(len(hook)+1))
    prev=initial
    hits=0
    for w in words:
        row=[0]
        for j,t in enumerate(hook,1):
            row.append(min(row[-1]+1,prev[j]+1,prev[j-1]+(w!=t)))
        if row[-1]<=limit*len(hook):
            hits+=1
            prev=initial
        else:
            prev=row
    return hits


def audit(root,generate=False):
    folder=root/'principal-audio-01/takes'
    hooks={}
    for p in sorted(folder.glob('[45]-*.flac')):
        meta=json.loads(p.with_suffix('.json').read_text())
        hooks[p]=tokens(re.search(r'\[Chorus\]([^\[]+)',meta['request']['lyrics'])[1])
    if len(hooks)!=4:
        raise ValueError('Incomplete takes')
    for p,hook in hooks.items():
        digest=sha(p)
        if digest!=json.loads(p.with_suffix('.receipt').read_text())['file']:
            raise ValueError('Wrong audio')
        dest=p.with_suffix('.qwen')
        if generate and not dest.exists():
            save(dest,dict(file=digest,text=recognize(p)))
        for ext in ('.asr','.qwen'):
            data=json.loads(p.with_suffix(ext).read_text())
            if data['file']!=digest:
                raise ValueError('Wrong transcript')
            words=tokens(data['text'])
            print(p.stem,ext,[find(hook,words,n) for n in (0,.15,.3)],
                  'other hook hits at 30%',sum(find(h,words,.3) for q,h in hooks.items() if q!=p))


if __name__=='__main__':
    os.umask(0o077)
    audit(Path(sys.argv[1]),'--generate' in sys.argv)
