"""Local comparison of display cues with reviewed artist descriptions."""
from collections import Counter
from difflib import SequenceMatcher
import json
import math
from pathlib import Path
import sys
import re
import unicodedata

from artist_sources import sample
from curate import digest
from select_songs import read


def tokens(text):
    return re.findall(r'[^\W_]+',unicodedata.normalize('NFKC',text).casefold().replace('’',"'").replace("'",""))


def flatten(text):
    words,ends=[],set()
    for line in text.splitlines():
        words.extend(tokens(line))
        if words:
            ends.add(len(words))
    ends.discard(len(words))
    return words,ends


def compare(reference,stored):
    """Minimum word edits. Only compare breaks between consecutive exact matches."""
    a,ends=flatten(reference)
    b,cues=flatten(stored)
    if not a or not b:
        raise ValueError('Empty text')
    d=[list(range(len(b)+1))]
    for i,x in enumerate(a,1):
        row=[i]
        for j,y in enumerate(b,1):
            row.append(min(d[-1][j]+1,row[-1]+1,d[-1][j-1]+(x!=y)))
        d.append(row)
    i,j=len(a),len(b)
    exact={}
    while i and j:
        if a[i-1]==b[j-1] and d[i][j]==d[i-1][j-1]:
            exact[i-1]=j-1
            i,j=i-1,j-1
        elif d[i][j]==d[i-1][j-1]+1:
            i,j=i-1,j-1
        elif d[i][j]==d[i-1][j]+1:
            i-=1
        else:
            j-=1
    adjacent={k:v for k,v in exact.items() if k and exact.get(k-1)==v-1}
    return dict(words=len(a),edits=d[-1][-1],breaks=len(ends),comparable=len(ends & adjacent.keys()),
                merged=sum(k in ends and v not in cues for k,v in adjacent.items()),
                extra=sum(k not in ends and v in cues for k,v in adjacent.items()))


def recordings(root,songs):
    import duckdb
    con=duckdb.connect(config={'threads':2})
    con.read_csv(str(root/'source/recordings.csv'),header=True).create_view('catalog')
    con.execute('create table wanted (id bigint, song varchar, credit varchar, seconds double, mbid varchar)')
    con.executemany('insert into wanted values (?,?,?,?,?)',[
        (s['id'],s['title'],s['credit'].removesuffix(' - Topic'),s['seconds'],s.get('recording')) for s in songs])
    rows=con.execute("""select id,recording_mbid,ab_bpm,ab_key,ab_scale from wanted join catalog
      on (mbid=recording_mbid or (mbid is null and lower(trim(title))=lower(trim(song))
          and lower(trim(artist_credit_name))=lower(trim(credit)) and abs(length_ms/1000-seconds)<=3))
      where not is_video and not explicit_live_relationship and not explicit_cover_relationship
      qualify count(*) over(partition by id)=1""").fetchall()
    con.close()
    return {i:dict(mbid=str(m),bpm=b if b and math.isfinite(b) and 50<=b<=200 else None,
                   key=k,scale=s) for i,m,b,k,s in rows}


def load(root):
    from tokenizers import Tokenizer
    folder=root/'artist-01'
    songs=sample(root)
    if songs!=json.loads((folder/'sample.json').read_text()):
        raise ValueError('Sample changed')
    wanted={s['id'] for s in songs}
    meta={r['id']:r for r in read(root/'pool.jsonl') if r['id'] in wanted}
    tok=Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    targets={r['id']:tok.decode([v for v in r['labels'] if v>=0],skip_special_tokens=True).strip()
             for r in read(root/'frozen/batch.jsonl') if r['id'] in wanted}
    import duckdb
    con=duckdb.connect(config={'threads':2})
    duration=dict(con.execute('select id,duration from read_parquet(?) where id in (select unnest(?))',
                       [[str(root/'source'/f'{j:02}.parquet') for j in range(2)],list(meta)]).fetchall())
    con.close()
    for s in songs:
        i=s['id']
        s['seconds']=s['seconds'] or duration.get(i)
        s['recording']=meta.get(i,{}).get('recording')
        s['text']=targets[i]
        path=folder/f'{i}.json'
        s['found']=[]
        if path.exists():
            data=json.loads(path.read_text())
            if data['id']!=i:
                raise ValueError('Wrong candidate file')
            s['found']=data['found']
    return songs


def inspect(songs):
    for s in songs:
        for t in s['found']:
            body=t.get('shortDescription','')
            if len(body.splitlines())<10:
                continue
            a=tokens(s['text'])
            b=tokens(body)
            blocks=SequenceMatcher(None,a,b,autojunk=False).get_matching_blocks()
            hits=sum(m.size for m in blocks)
            if hits<len(a)*.38:
                continue
            print(s['id'],t['videoId'],s['credit'],'/',t['author'],s['title'],s['seconds'],t['lengthSeconds'],
                  round(hits/len(a),2),len(body.splitlines()))


def excerpt(song,decision):
    media=next(t for t in song['found'] if t['videoId']==decision['video'])
    body=media['shortDescription']
    if digest(body)!=decision['description'] or digest(song['text'])!=decision['target']:
        raise ValueError('Source words changed')
    if not song.get('seconds') or abs(int(media['lengthSeconds'])-song['seconds'])>3:
        raise ValueError('Recording length mismatch')
    start,stop=decision['range']
    lines=body.splitlines()
    if not 0<=start<stop<=len(lines):
        raise ValueError('Invalid source range')
    ref='\n'.join(l.strip() for l in lines[start:stop] if not re.fullmatch(r'\[.*\]',l.strip())).strip()
    if not ref or 'http' in ref:
        raise ValueError('Invalid reference')
    old=song['text'].splitlines()
    end=decision['cueEnd']
    if not 0<end<=len(old):
        raise ValueError('Invalid cue range')
    return ref,'\n'.join(old[:end])


def audit(root):
    folder=root/'artist-01'
    songs=load(root)
    decisions=json.loads((folder/'review.json').read_text())
    if set(decisions)-{str(s['id']) for s in songs}:
        raise ValueError('Unexpected song')
    features=recordings(root,songs)
    result=[]
    for s in songs:
        i=s['id']
        if not (folder/f'{i}.json').exists():
            raise ValueError('Search incomplete')
        item={k:v for k,v in s.items() if k not in ('found','text')}
        item.update(target=digest(s['text']),acoustic=features.get(i),status='unverified')
        decision=decisions.get(str(i))
        if decision:
            ref,old=excerpt(s,decision)
            item.update(status=decision['scope'],source=decision['video'],metrics=compare(ref,old))
        result.append(item)
    return result


def summarize(result):
    for liked in (True,False):
        group=[r for r in result if r['liked']==liked]
        print('liked' if liked else 'comparison',len(group),Counter(r['status'] for r in group),
              'catalog',sum(bool(r['acoustic']) for r in group),
              'bpm',sum(bool((r['acoustic'] or {}).get('bpm')) for r in group))
    for r in result:
        if 'metrics' in r:
            print(r['source'],r['status'],r['metrics'])

if __name__=='__main__':
    root=Path(sys.argv[1])
    if sys.argv[2:]==['--inspect']:
        inspect(load(root))
    else:
        summarize(audit(root))
