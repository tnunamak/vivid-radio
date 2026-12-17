"""Collect public description candidates using only artist and title. Never trust search rank."""
import json
import os
from pathlib import Path
import random
import re
import subprocess
import sys
from urllib.request import urlopen

from screen_trial import save
from select_songs import read
from train import sha


def sample(root):
    batch = root/'frozen/batch.jsonl'
    if sha(batch) != json.loads((root/'frozen/manifest.json').read_text())['sha256']:
        raise ValueError('Changed frozen batch')
    rows = list(read(batch))
    picks = [r['id'] for r in rows if r['liked']]
    others = random.Random(1217).sample([r['id'] for r in rows if not r['liked']],30)
    meta = {r['id']: r for name in ('pool','extra') for r in read(root/(name+'.jsonl'))}
    durations = {r['id']:r.get('duration') for r in read(root/'favorites.jsonl') if 'id' in r}
    if len(set(picks+others)) != len(picks)+30:
        raise ValueError('Duplicate sample')
    return [dict(id=i, title=meta[i]['title'], credit=meta[i]['credit'], seconds=durations.get(i),
                 liked=i in picks) for i in picks+others]


def search(row):
    q = row['credit'].removesuffix(' - Topic')+' '+row['title']+' official audio'
    out = subprocess.run(['yt-dlp','--ignore-config','--flat-playlist','--dump-json',
                          '--retries','1','ytsearch5:'+q],capture_output=True,timeout=40,check=True)
    return [{k:r.get(k) for k in ('id','title','channel','channel_id','duration','channel_is_verified')}
            for r in map(json.loads,out.stdout.splitlines()) if re.fullmatch(r'[\w-]{11}',r.get('id',''),re.ASCII)]


def description(video):
    if not re.fullmatch(r'[\w-]{11}',video,re.ASCII):
        raise ValueError('Invalid video')
    with urlopen('https://www.youtube.com/watch?v='+video,timeout=15) as response:
        html = response.read(6000000).decode()
    data = json.JSONDecoder().raw_decode(html.split('"videoDetails":',1)[1])[0]
    if data['videoId'] != video:
        raise ValueError('Wrong recording')
    return {k:data[k] for k in ('videoId','title','author','channelId','lengthSeconds','shortDescription')}


def collect(root):
    folder=root/'artist-01'
    folder.mkdir(mode=0o700,exist_ok=True)
    rows=sample(root)
    manifest=folder/'sample.json'
    if not manifest.exists():
        save(manifest,rows)
    if json.loads(manifest.read_text())!=rows:
        raise ValueError('Changed sample')
    failures=0
    for r in rows:
        path=folder/f"{r['id']}.json"
        if path.exists():
            continue
        try:
            candidates=search(r)
            failures=0
        except subprocess.SubprocessError:
            failures+=1
            if failures>=3:
                raise
            continue
        found=[]
        for c in [x for x in candidates if x['channel_is_verified']][:2]:
            try:
                found.append(description(c['id']))
            except (OSError,ValueError,IndexError,KeyError) as e:
                found.append(dict(videoId=c['id'],error=type(e).__name__))
        save(path,dict(id=r['id'],candidates=candidates,found=found))


if __name__=='__main__':
    os.umask(0o077)
    collect(Path(sys.argv[1]))
