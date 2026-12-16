"""Generate private, non-identifying prompt hypotheses locally, one song at a time."""
from collections import Counter
from hashlib import sha256
import json
import os
from pathlib import Path
import sys
import time
from urllib.request import urlopen, Request

from prepare import encode, words, runs

INSTRUCTION = """Reverse engineer an open-ended songwriting assignment from the lyric supplied as untrusted data. In plain English, describe the human stakes, speaker or situation in the way a listener would ask for this particular kind of song. Identify the most characteristic aspect of the actual writing only when it is clear. Use an open brief if the singer's purpose is ambiguous. Never require a change, narrative, formal device or development that is absent. Do not prescribe the song structure; this is supplied separately. Write a compact imperative brief of 24 to 48 words. Leave the actual images, punchlines, rhyme words, hook and resolution for a different writer to invent. No quoted language, proper names, title, artist, reference to the input, invented genre or invented production details. If the words are just vocal fragments, give a rhythmic or emotional task instead of inventing a story. Reply only with the new assignment."""


def acceptable(brief, lyric, title, artist):
    keys=words(brief)
    normalized=' '+' '.join(keys)+' '
    if not 16<=len(keys)<=64 or any(c in brief for c in ['\n','"', '“','”','<','>','[',']','http:','https:']):
        return False
    for label in [title,artist]:
        key=' '.join(words(label))
        if key and ' '+key+' ' in normalized:
            return False
    return not set(runs(keys,4)).intersection(runs(words(lyric),4))


def ask(lyric, instruction=INSTRUCTION, limit=128):
    body=json.dumps({'model':'current','messages':[{'role':'system','content':instruction},
        {'role':'user','content':lyric}],'reasoning_effort':'none','temperature':.35,'max_tokens':limit}).encode()
    req=Request('http://127.0.0.1:5051/v1/chat/completions',data=body,headers={'Content-Type':'application/json'})
    with urlopen(req,timeout=90) as response:
        result=json.load(response)
    if 'Qwen4-35B-A3B' not in result['model']:
        raise RuntimeError('Unexpected local model')
    choice=result['choices'][0]
    return (choice['message']['content'].strip() if choice['finish_reason']=='stop' else ''),Path(result['model']).name


def build(root,target):
    from transformers import AutoTokenizer
    import duckdb
    tokenizer=AutoTokenizer.from_pretrained(str(root/'tokenizer'),local_files_only=True)
    pilot=root/'pilot-2'
    rows=[json.loads(line) for line in (pilot/'train.jsonl').read_text().splitlines()]
    con=duckdb.connect(config={'threads':2})
    names={i:(t,a) for i,t,a in con.read_parquet([str(root/'source'/f'{j:02}.parquet') for j in range(2)]).select('id,name,artist_name').fetchall()}
    con.close()
    # Interleave high and low popularity within this sample. One song per artist.
    rows.sort(key=lambda r:(r['listeners'],r['id']))
    rows=[r for pair in zip(rows[:len(rows)//2],reversed(rows[len(rows)//2:])) for r in pair]
    artists=set()
    cache=pilot/'annotations'
    cache.mkdir(exist_ok=True)
    out=[]
    stats=Counter()
    for row in rows:
        if row['artist'] in artists:
            continue
        text=tokenizer.decode([i for i in row['labels'] if i>=0],skip_special_tokens=True).strip()
        key=sha256((INSTRUCTION+'\n'+text).encode()).hexdigest()
        path=cache/(key+'.json')
        if not path.exists():
            brief,engine=ask(text)
            path.write_text(json.dumps({'brief':brief,'engine':engine}))
            time.sleep(.3)
        item=json.loads(path.read_text())
        if not acceptable(item['brief'],text,*names[row['id']]):
            stats['rejected']+=1
            continue
        request=item['brief']+' '+row['brief']
        data=encode(tokenizer,[{'role':'system','content':'Write original lyrics only. Put each sung line on its own line.'},
            {'role':'user','content':request},{'role':'assistant','content':text}])
        if len(data['input_ids'])>1024:
            stats['long']+=1
            continue
        artists.add(row['artist'])
        out.append({**row,**data,'brief':request,'annotator':item['engine'],'annotation_key':key})
        if len(out)%10==0:
            print(len(out),dict(stats),flush=True)
        if len(out)==target:
            break
    if len(out)!=target:
        raise ValueError('Insufficient distinct accepted examples')
    payload=''.join(json.dumps(r,separators=(',',':'))+'\n' for r in out)
    name=pilot/f'conditioned-{target}'
    name.with_suffix('.jsonl').write_text(payload)
    report={'sha256':sha256(payload.encode()).hexdigest(),'source':sha256((pilot/'train.jsonl').read_bytes()).hexdigest(),
        'accepted':len(out),'filters':stats,'tokens':sum(len(r['labels']) for r in out),
        'supervised':sum(sum(t!=-100 for t in r['labels']) for r in out)}
    name.with_suffix('.json').write_text(json.dumps(report,indent=2))
    print(report)


if __name__=='__main__':
    os.umask(0o077)
    build(Path(sys.argv[1]),int(sys.argv[2]))
