"""Private development pilot. Inputs and derived records stay outside git."""
import hashlib
import json
import math
import re
import sys
from collections import Counter
from pathlib import Path
from statistics import median

from prepare import encode, runs, words

LIMIT = 1024
STAMP = re.compile(r"^\[(\d+):(\d\d(?:\.\d+)?)\]\s*(.*)$")


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


def parse_lrc(text, duration):
    lines = []
    last = -1
    for raw in text.splitlines():
        if not raw.strip():
            continue
        m = STAMP.match(raw.strip())
        if not m or float(m[2]) >= 60:
            return []
        at = 60*int(m[1])+float(m[2])
        if at < last or at > duration+2:
            return []
        last = at
        line = m[3].strip()
        if not words(line):
            continue
        if len(line)>180 or re.search(r"\[|\]|https?://|www\.|<\||@|lyrics by|translat(ed|ion)|作词|guitar solo|copyright|^instrumental$|^\w+: ", line, re.I):
            return []
        lines.append((at,line))
    return lines


def brief(lines, bpm):
    keys = [' '.join(words(line)) for _,line in lines]
    width = median(len(k.split()) for k in keys)
    repeat = 1-len(set(keys))/len(keys)
    length = 'short' if width<=4 else 'long' if width>=10 else 'medium-length'
    form = 'frequent repeated lines' if repeat>=.35 else 'some repeated lines' if repeat>=.1 else 'mostly new lines'
    pace = f" around {round(bpm/10)*10} BPM" if bpm and 50<=bpm<=200 else ''
    return f"Write an English song{pace} with {length} lines and {form}. Aim for about {round(len(lines)/5)*5} lines."


def split(artist):
    bucket = int(digest(artist)[:8],16)%20
    return 'test' if bucket==0 else 'validation' if bucket==1 else 'train'


def query(con, files, table):
    # Conservative join. Keep only a single recording within three seconds.
    con.read_parquet([str(f) for f in files]).create_view('lyrics')
    con.read_csv(str(table),header=True).create_view('catalog')
    return con.execute("""
      WITH matches AS (
        SELECT l.id,l.last_lyrics_id,l.duration,r.recording_mbid,r.first_artist_mbid,
          r.oct_listener_count,r.ab_bpm,r.first_release_year,
          lower(trim(r.title)) as title,abs(l.duration-r.length_ms/1000) AS delta,
          count(*) over(partition by l.id) AS candidates
        FROM lyrics l JOIN catalog r ON lower(trim(l.artist_name))=lower(trim(r.artist_credit_name))
          AND lower(trim(l.name))=lower(trim(r.title)) AND abs(l.duration-r.length_ms/1000)<=3
        WHERE NOT l.instrumental AND l.has_synced_lyrics=1 AND l.duration between 90 and 360
          AND r.n_credited_artists=1 AND NOT r.explicit_cover_relationship
          AND NOT r.explicit_live_relationship AND NOT r.is_video AND r.first_artist_mbid IS NOT NULL
      ), unique_recordings AS (
        SELECT * FROM matches WHERE candidates=1
        QUALIFY row_number() over(partition by first_artist_mbid,title order by delta,id)=1
      )
      SELECT u.*,l.synced_lyrics FROM unique_recordings u JOIN lyrics l USING(id)
      ORDER BY md5(cast(u.id as varchar))
    """)


def build(root, shards=2, target=5000):
    import duckdb
    import py3langid
    from transformers import AutoTokenizer
    src = root/'source'
    files = [src/f'{i:02}.parquet' for i in range(shards)]
    table = src/'recordings.csv'
    dest = root/f'pilot-{shards}'
    dest.mkdir(mode=0o700,exist_ok=True)
    tokenizer = AutoTokenizer.from_pretrained(str(root/'tokenizer'), local_files_only=True)
    con = duckdb.connect(config={'threads':4,'memory_limit':'3GB'})
    result = query(con,files,table)
    counts,artists,sizes = Counter(),Counter(),Counter()
    seen, line_keys = set(),set()
    rows = []
    while batch:=result.fetchmany(256):
        for track,lyric,duration,mbid,artist,listeners,bpm,year,title,delta,_,raw in batch:
            counts['visited']+=1
            bucket=split(artist)
            if sizes[bucket] >= (target if bucket=='train' else target//16) or artists[artist]>=4:
                counts['quota']+=1
                continue
            lines=parse_lrc(raw or '',duration)
            if not 12<=len(lines)<=100 or lines[-1][0]-lines[0][0]<duration*.45:
                counts['timing_or_text']+=1
                continue
            text='\n'.join(l for _,l in lines)
            tokens=words(text)
            if len(set(tokens))<18 or len(tokens)>610 or len(text)>3700:
                counts['size']+=1
                continue
            if py3langid.classify(text[:1200])[0]!='en':
                counts['language']+=1
                continue
            # Drop later versions across all splits. Hash shingles to bound memory.
            fingerprints={hash(x) for x in runs(tokens,7)}
            refrain={hash(tuple(words(l))) for _,l in lines if len(words(l))>=8}
            if not fingerprints or len(fingerprints & seen)/len(fingerprints)>.16 or len(refrain & line_keys)>=2:
                counts['overlap']+=1
                continue
            prompt=brief(lines,bpm)
            encoded=encode(tokenizer,[{'role':'system','content':'Write original lyrics only. Put each sung line on its own line.'},
                                       {'role':'user','content':prompt},{'role':'assistant','content':text}])
            if len(encoded['input_ids'])>LIMIT:
                counts['too_long']+=1
                continue
            seen.update(fingerprints)
            line_keys.update(refrain)
            artists[artist]+=1
            sizes[bucket]+=1
            rows.append(dict(id=track,lyric_id=lyric,artist=artist,recording=mbid,delta=round(delta,3),
                             listeners=listeners,year=year,split=bucket,brief=prompt,**encoded))
        if sizes['train']>=target and min(sizes['validation'],sizes['test'])>=target//16:
            break
    report={'source':'ernestchu/lrclib-20250319@5cf7586cdeafabf22d6f5af0291dcc9da3751112',
            'catalog':'Persistfolio Music Research Dataset 2026-11-r1 large core',
            'use':'private development only, underlying lyrics permissions unresolved',
            'hashes':{f.name:hashlib.file_digest(f.open('rb'),'sha256').hexdigest() for f in [*files,table]},
            'counts':counts,'artists':len(artists),'splits':{}}
    for bucket in ['train','validation','test']:
        chosen=[r for r in rows if r['split']==bucket]
        data=''.join(json.dumps(r,separators=(',',':'))+'\n' for r in chosen)
        (dest/(bucket+'.jsonl')).write_text(data)
        report['splits'][bucket]={'rows':len(chosen),'sha256':digest(data),
          'tokens':sum(len(r['labels']) for r in chosen),
          'supervised':sum(sum(n!=-100 for n in r['labels']) for r in chosen)}
    (dest/'manifest.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report))


if __name__=='__main__':
    build(Path(sys.argv[1]),int(sys.argv[2]))
