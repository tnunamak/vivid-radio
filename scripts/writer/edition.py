"""Freeze one ordered, immutable pass from the finished private assessments."""
from collections import Counter
import json, math
from select_songs import read, grade, RUBRIC, acceptable
from curate import digest
from prepare import encode


def priority(row, assessment, liked):
    # A reach signal only breaks ties among strong lyrics. No imputation for missing reach.
    score=grade(assessment)
    if score < (4 if liked else 5):
        return None
    reach=math.log1p(row['listeners']) + math.log1p(row.get('week') or 0)
    repeat=(row.get('plays') or 0)/(row['listeners']+20)
    return (not liked,-score,-(reach+min(1,repeat)),row['id'])


def freeze(root, original):
    from transformers import AutoTokenizer
    tok=AutoTokenizer.from_pretrained(str(root/'tokenizer'),local_files_only=True)
    pool={r['id']:r for r in read(root/'pool.jsonl')}
    if pool.keys()!=original.keys():
        raise ValueError('Unexpected training pool')
    for i,r in pool.items():
        if any(r[k]!=v for k,v in original[i].items()):
            raise ValueError('Changed training record')
    favorites=list(read(root/'favorites.jsonl'))
    liked={v['id'] for v in favorites if v['status']=='eligible'}
    for r in read(root/'extra.jsonl'):
        if r['id'] not in liked or r['id'] in pool or r['split']!='train':
            raise ValueError('Unexpected playlist addition')
        pool[r['id']]=r
    selected=[]
    stats=Counter()
    for i,row in pool.items():
        path=root/'screen'/f'{i}.json'
        if not path.exists():
            stats['unscreened']+=1
            continue
        result=json.loads(path.read_text())
        text=tok.decode([x for x in row['labels'] if x>=0],skip_special_tokens=True).strip()
        if result['id']!=i or result['key']!=digest(RUBRIC+text+row['brief']):
            raise ValueError('Stale assessment')
        a=result['assessment']
        rank=priority(row,a,i in liked)
        if rank is None:
            stats['below_bar']+=1
            continue
        if not acceptable(a['brief'],text,row['title'],row['credit']):
            raise ValueError('Invalid brief')
        data=encode(tok,[{'role':'system','content':'Write original lyrics only. Put each sung line on its own line.'},
                  {'role':'user','content':a['brief']+' '+row['brief']},{'role':'assistant','content':text}])
        if len(data['input_ids'])>1024:
            stats['long']+=1
            continue
        if [x for x in data['labels'] if x>=0]!=[x for x in row['labels'] if x>=0]:
            raise ValueError('Target changed')
        selected.append((rank,dict(id=i,artist=row['artist'],liked=i in liked,score=grade(a),**data)))
    if len(selected)<64:
        raise ValueError('Fewer than 64 screened examples')
    # Prioritize craft and reach if the run ends early, but mix the order within
    # each block so the adapter does not finish on a long streak of one type.
    ordered=[row for _,row in sorted(selected)]
    groups=[[r for r in ordered if r['liked']==liked_flag] for liked_flag in (True,False)]
    batch=[]
    for group in groups:
        for offset in range(0,len(group),128):
            batch.extend(sorted(group[offset:offset+128],key=lambda r:digest(str(r['id']))))
    payload=''.join(json.dumps(r,separators=(',',':'))+'\n' for r in batch)
    accepted={r['id'] for r in batch}
    for v in favorites:
        if v['status']=='eligible':
            v['status']='selected' if v['id'] in accepted else 'not selected'
    report={g:dict(Counter(v['status'] for v in favorites if v['group']==g)) for g in ['playlist','likes']}
    meta=dict(sha256=digest(payload),accepted=len(batch),tokens=sum(len(r['labels']) for r in batch),
              favorites=report,filters=dict(stats),rubric=digest(RUBRIC))
    return batch,meta,payload,favorites
