"""Fill screening gaps without changing any original grades or training records."""
from collections import Counter, defaultdict
import json
import os
from pathlib import Path
import random
import sys

from select_songs import read, screen_rows, RUBRIC, grade
from curate import digest
from train import sha


def partition(rows, graded):
    ids = {r['id'] for r in rows}
    if len(ids)!=len(rows) or graded-ids or any(r['split']!='train' for r in rows):
        raise ValueError('Unmatched or non-training material')
    missing = sorted(ids-graded)
    rng = random.Random(16703)
    rng.shuffle(missing)
    # Rescore a random sample of prior cases to estimate drift in the same machine rater.
    repeat = rng.sample(sorted(graded),min(120,len(graded)))
    work = missing+repeat
    rng.shuffle(work)
    return dict(missing=missing,repeat=repeat,order=work)


def prepare(root):
    names = ['pool.jsonl','extra.jsonl','frozen/batch.jsonl']
    rows = [r for name in names[:2] for r in read(root/name)]
    graded = {int(p.stem) for p in (root/'screen').glob('*.json')}
    plan = dict(partition(rows,graded),files={n:sha(root/n) for n in names},rubric=digest(RUBRIC))
    folder=root/'coverage-01'
    folder.mkdir(exist_ok=True,mode=0o700)
    path=folder/'plan.json'
    if not path.exists():
        with path.open('x') as f:
            json.dump(plan,f)
    if json.loads(path.read_text())!=plan:
        raise ValueError('Changed pool or screening')
    return folder,plan,{r['id']:r for r in rows}


def run(root):
    folder,plan,rows=prepare(root)
    from transformers import AutoTokenizer
    tok=AutoTokenizer.from_pretrained(str(root/'tokenizer'),local_files_only=True)
    screen_rows(tok,[rows[i] for i in plan['order']],folder/'screen')


def reach_tag(row):
    # Playlist additions have a placeholder zero and no matched recording.
    if not row.get('recording') or row.get('listeners') is None:
        return 'reach_unknown'
    return 'listeners_under_10' if row['listeners']<10 else 'listeners_10_plus'


def artist_pairs(rows, grades):
    """Choose extremes before looking at grades. One comparison per artist."""
    artists=defaultdict(list)
    for row in rows:
        if row.get('artist') and reach_tag(row)!='reach_unknown':
            artists[row['artist']].append(row)
    report=defaultdict(Counter)
    for tracks in artists.values():
        if len(tracks)<2:
            continue
        tracks.sort(key=lambda r:(r['listeners'],r['id']))
        lo,hi=tracks[0],tracks[-1]
        if lo['listeners']==hi['listeners']:
            continue
        for measure in ('grade','plays','week'):
            c=report[measure]
            c['artists']+=1
            a,b=[grades.get(t['id']) if measure=='grade' else t.get(measure) for t in (lo,hi)]
            if a is None or b is None:
                c['missing']+=1
            else:
                c['higher' if b>a else 'lower' if b<a else 'tied']+=1
    return report


def report(root):
    folder,plan,rows=prepare(root)
    from tokenizers import Tokenizer
    tok=Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    accepted={r['id'] for r in read(root/'frozen/batch.jsonl')}
    missing=set(plan['missing'])
    groups=defaultdict(Counter)
    repeat=Counter()
    engines=Counter()
    grades={}
    def score(path,row,text):
        if not path.exists():
            return None
        r=json.loads(path.read_text())
        if r['id']!=row['id'] or r['key']!=digest(RUBRIC+text+row['brief']):
            raise ValueError('Stale rating')
        engines[r['engine']]+=1
        value=grade(r['assessment']) if len(r['labels'])<=1024 else 0
        if r['score']!=value:
            raise ValueError('Changed grade')
        return value,r['assessment'],len(r['labels'])>1024
    for i,row in rows.items():
        text=tok.decode([t for t in row['labels'] if t>=0],skip_special_tokens=True).strip()
        old=score(root/'screen'/f'{i}.json',row,text)
        new=score(folder/'screen'/f'{i}.json',row,text)
        if i in plan['repeat'] and new is not None:
            repeat['graded']+=1
            repeat['same_score']+=old[0]==new[0]
            repeat['same_threshold']+=(old[0]>=5)==(new[0]>=5)
            repeat['gained']+=old[0]<5<=new[0]
            repeat['lost']+=new[0]<5<=old[0]
        ls=[' '.join(l.casefold().split()) for l in text.splitlines() if l.strip()]
        tags=['total','under_100_words' if len(text.split())<100 else '100_to_299_words' if len(text.split())<300 else '300_plus_words',
              'half_or_more_repeated' if len(set(ls))*2<=len(ls) else 'less_repeated',
              reach_tag(row)]
        tags.append(tags[1]+'__'+tags[3])
        primary=new if i in missing else old
        if primary is not None and not primary[2] and not primary[1]['broken']:
            grades[i]=primary[0]
        for tag in tags:
            c=groups[tag]
            c['pool']+=1
            c['originally_scored']+=old is not None
            c['frozen']+=i in accepted
            c['old_grade_5plus']+=old is not None and old[0]>=5
            c['newly_scored']+=i in missing and new is not None
            c['new_grade_5plus']+=i in missing and new is not None and new[0]>=5
            if primary is not None:
                _,item,oversize=primary
                c['over_token_limit']+=oversize
                c['broken']+=item['broken']
                if not oversize and not item['broken']:
                    c['usable']+=1
                    for dimension in ('voice','musicality','payoff'):
                        c[dimension+'_exceptional']+=item[dimension]==2
    return dict(groups=groups,calibration=repeat,engines=engines,
                by_artist=artist_pairs(rows.values(),grades))


if __name__=='__main__':
    os.umask(0o077)
    root=Path(sys.argv[1])
    if sys.argv[2:]==['--run']:
        run(root)
    print(json.dumps(report(root),indent=2))
