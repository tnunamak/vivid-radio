"""Paired similarity diagnostic. Spectra describe the whole mix, not the singer alone."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from lyric_evidence import tokens
from score_rewrite import read, save, excerpt


def frames(path):
    raw=subprocess.check_output(['ffmpeg','-v','error','-xerror','-i',str(path),'-ar','16000','-ac','1','-f','f32le','-'])
    x=np.frombuffer(raw,dtype='<f4')
    a=x[:len(x)//1600*1600].reshape(-1,1600)
    f=np.abs(np.fft.rfft(a*np.hanning(1600),axis=1))[:,5:401]
    return f/np.maximum(np.linalg.norm(f,axis=1,keepdims=True),1e-7)


def similarity(a,b):
    return round(float((a*b).sum(axis=1).mean()),4)


def evidence(path):
    result={}
    features={}
    texts={}
    for arm in ('original','reuse','fresh'):
        receipt=read(path/(arm+'.json'))
        track=path/(arm+'.flac')
        if receipt['sha256']!=hashlib.sha256(track.read_bytes()).hexdigest():
            raise ValueError('Recording changed')
        texts[arm]=receipt['payload']['lyrics']
        features[arm]=frames(track)
    if texts['reuse']!=texts['fresh']:
        raise ValueError('Unmatched revision')
    orig,pos=excerpt(texts['original'])
    rev,revpos=excerpt(texts['reuse'])
    diff=[i for i,(a,b) in enumerate(zip(orig,rev)) if a!=b]
    if pos!=revpos or len(diff)!=1:
        raise ValueError('Need one line change')
    j=diff[0]
    result['before'],result['after']=orig[j],rev[j]
    result['line']=pos.index(j)+1
    duration=min(map(len,features.values()))
    if duration<100:
        raise ValueError('Short take')
    ref=features['original'][:duration]
    for arm,f in features.items():
        transcript=tokens((path/(arm+'.asr')).read_text())
        expected=tokens(orig[j] if arm=='original' else rev[j])
        novel=set(tokens(rev[j]))-set(tokens(' '.join(orig)))
        # Exact phrase and novel token recall are separate. Neither proves the timestamp.
        result[arm]=dict(seconds=len(f)/10,aligned=similarity(ref,f[:duration]),
            shifted=similarity(ref,np.roll(f[:duration],23,axis=0)),
            exact=any(transcript[i:i+len(expected)]==expected for i in range(len(transcript))),
            distinctive_found=len(novel.intersection(transcript)),distinctive_total=len(novel))
    return result


if __name__=='__main__':
    dest=Path(sys.argv[1])/'score-rewrite-01'
    rows=[evidence(dest/str(i)) for i in range(6)]
    for row in rows:
        print(row['before'],'→',row['after'])
        print(*(row[arm] for arm in ('original','reuse','fresh')))
    if (dest/'result.json').exists():
        assert read(dest/'result.json')==rows
    else:
        save(dest/'result.json',rows)
