"""Account for every private playlist position. Use only independently matched lyrics."""
from collections import Counter, defaultdict
import json, os, re, sys
from pathlib import Path
from curate import brief, parse_lrc, digest
from prepare import encode, words, runs
from select_songs import read


def key(text):
    return ' '.join(words(re.sub(r'\s*[-–] Topic$|\s*[(\[]official (music )?(audio|video)[)\]]$', '', text or '', flags=re.I)))


def export(root, archive):
    src=json.loads(archive.read_text())
    saved=src['youtube.likes']['likedVideos']
    old={v['videoId']:v for group in src['youtube.playlistItems']['playlists'] for v in group['items']}
    old.update({v['videoId']:v for v in saved})
    playlist=json.loads((root/'liked.json').read_text())
    if playlist['title']!='Liked Songs' or len(playlist['entries'])!=playlist['playlist_count']:
        raise ValueError('Playlist incomplete')
    for group,items in [('playlist',playlist['entries']),('likes',saved)]:
        for i,v in enumerate(items,1):
            video=v.get('id') or v['videoId']
            entry=old.get(video,{})
            duration=v.get('duration')
            if not duration and re.fullmatch(r'\d+:\d\d',entry.get('durationText') or ''):
                m,s=map(int,entry['durationText'].split(':'))
                duration=m*60+s
            yield dict(group=group,position=i,video=video,title=v.get('title') or entry.get('videoTitle'),
                       credit=v.get('channel') or entry.get('channelTitle'),duration=duration)


def index(root, requested):
    import duckdb
    con=duckdb.connect(config={'threads':3,'memory_limit':'2GB'})
    # Narrow the scan before loading any large text columns.
    files=sorted((root/'source').glob('*.parquet'))
    if [f.name for f in files]!=[f'{i:02}.parquet' for i in range(75)]:
        raise ValueError('Need all 75 pinned shards')
    con.read_parquet([str(p) for p in files]).create_view('songs')
    con.execute('create table wanted (credit varchar, seconds double)')
    con.executemany('insert into wanted values (?,?)',list({(v['credit'].lower().removesuffix(' - topic'),v['duration'])
                     for v in requested if v['credit'] and v['duration']}))
    tracks=defaultdict(list)
    for i,t,a,d,ins in con.execute("""select distinct id,name,artist_name,duration,instrumental from songs
        join wanted on lower(trim(artist_name))=credit and abs(duration-seconds)<=4""").fetchall():
        tracks[key(t),key(a)].append((i,d,ins))
    ids={i for v in requested for i,d,_ in tracks[key(v['title']),key(v['credit'])]}
    raw={}
    if ids:
        raw={i:lrc for i,lrc in con.execute('select id,synced_lyrics from songs where id in ('+
                 ','.join(map(str,ids))+')').fetchall()}
    con.close()
    return tracks,raw


def resolve(choices,raw,duration):
    # Multiple album editions are common. Require agreement among usable
    # word sequences. Do not silently collapse a remix, cut or alternate text.
    if len(choices)<2:
        return choices
    versions=[]
    for i,d,ins in choices:
        lines=parse_lrc(raw[i] or '',d)
        if not ins and len(lines)>=12 and lines[-1][0]-lines[0][0]>=.45*d:
            versions.append((i,d,ins,words(' '.join(line for _,line in lines))))
    if not versions:
        return choices
    versions.sort(key=lambda x:(abs(x[1]-duration),x[0]))
    from difflib import SequenceMatcher
    best=versions[0]
    if any(SequenceMatcher(None,best[3],v[3],autojunk=False).ratio()<.9 for v in versions[1:]):
        return choices
    return [best[:3]]


def build(root,archive):
    from transformers import AutoTokenizer
    import py3langid
    requested=list(export(root,archive))
    tracks,raw=index(root,requested)
    tok=AutoTokenizer.from_pretrained(str(root/'tokenizer'),local_files_only=True)
    training={r['id']:r for r in read(root/'pool.jsonl')}
    held=set()
    seen=set()
    for split in ['validation','test']:
        for row in read(root/f'pilot-2/{split}.jsonl'):
            held.add(row['artist'])
            training[row['id']]=row
    import duckdb
    credits=duckdb.read_csv(str(root/'source/recordings.csv'),header=True).select('first_artist_mbid,first_artist_name').fetchall()
    blocked={key(name) for artist,name in credits if artist in held}
    for row in training.values():
        seen.update(hash(s) for s in runs(words(tok.decode([x for x in row['labels'] if x>=0],skip_special_tokens=True)),7))
    extra={}
    for v in requested:
        t,a=key(v['title']),key(v['credit'])
        if not t or not a or not v['duration']:
            v['status']='missing metadata'
            continue
        choices=[(i,d,ins) for i,d,ins in tracks[t,a] if abs(d-v['duration'])<=4]
        choices=resolve(choices,raw,v['duration'])
        if len(choices)!=1:
            v['status']='ambiguous' if choices else 'no exact match'
            continue
        i,d,ins=choices[0]
        v['id']=i
        if i in training or i in extra:
            v['status']='eligible' if i in extra or training[i]['split']=='train' else 'held out'
            continue
        if a in blocked or ins:
            v['status']='held out' if a in blocked else 'instrumental'
            continue
        lines=parse_lrc(raw[i] or '',d)
        if not 12<=len(lines)<=100 or lines[-1][0]-lines[0][0]<.45*d:
            v['status']='insufficient timed lyrics'
            continue
        text='\n'.join(l for _,l in lines)
        grams={hash(s) for s in runs(words(text),7)}
        if not grams or len(grams&seen)>.16*len(grams):
            v['status']='duplicate or overlap'
            continue
        if py3langid.classify(text[:1200])[0]!='en':
            v['status']='other language'
            continue
        prompt=brief(lines,None)
        data=encode(tok,[{'role':'system','content':'Write original lyrics only. Put each sung line on its own line.'},
                    {'role':'user','content':prompt},{'role':'assistant','content':text}])
        if len(data['labels'])>1024:
            v['status']='too long'
            continue
        seen.update(grams)
        extra[i]=dict(id=i,artist='playlist-'+digest(a),title=v['title'],credit=v['credit'],split='train',
                      brief=prompt,listeners=0,**data)
        v['status']='eligible'
    with (root/'favorites.jsonl').open('w') as f:
        for v in requested:
            print(json.dumps(v),file=f)
    with (root/'extra.jsonl').open('w') as f:
        for row in extra.values():
            print(json.dumps(row),file=f)
    for group in ['playlist','likes']:
        print(group,Counter(v['status'] for v in requested if v['group']==group))
    print('extra',len(extra))


if __name__=='__main__':
    os.umask(0o077)
    build(Path(sys.argv[1]),Path(sys.argv[2]))
