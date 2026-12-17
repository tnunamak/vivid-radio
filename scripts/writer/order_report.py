"""Count stable ideas separately from stable slots. Unknowns never become a vote."""
from collections import Counter,defaultdict
import json
from pathlib import Path
from statistics import median
import sys

from choose_trial import INSTRUCTION
from hook_audit import lines
from order_trial import MANIFEST, tasks
from train import sha


def match(job, text):
    sung = set(lines(text))
    scores = [len(sung & set(lines(p['hook']))) for p in job['pitches']]
    return scores.index(max(scores)) if max(scores) and scores.count(max(scores))==1 else None


def analyze(jobs, rows, explicit):
    expected = tasks(jobs)
    if len(rows)!=len(expected) or len({r['model'] for r in rows})!=1:
        raise ValueError('Incomplete or mixed run')
    picks = defaultdict(list)
    count, positions, identities = Counter(),Counter(),Counter()
    for (job,order),r in zip(expected,rows):
        if (r['seed'],r['order'])!=(job['seed'],order):
            raise ValueError('Wrong assignment or rotation')
        idea = None
        if r['finish']!='stop':
            count['unfinished']+=1
        elif explicit:
            if r['prompt']!=INSTRUCTION:
                raise ValueError('Changed selection prompt')
            if r['choice'] in ('1','2','3'):
                idea = order[int(r['choice'])-1]
            else:
                count['abstained' if r['choice']=='0' else 'invalid']+=1
        else:
            idea = match(job,r['text'])
            if idea is None:
                count['ambiguous_or_new']+=1
        slot = order.index(idea) if idea is not None else None
        picks[job['seed']].append((idea,slot))
        if idea is not None:
            identities[idea+1]+=1
            positions[slot+1]+=1
    for group in picks.values():
        if len(group)!=3:
            raise ValueError('Duplicate request key')
        votes = [i for i,s in group if i is not None]
        if len(votes)==3:
            count['fully_attributed']+=1
            count['stable_idea']+=len(set(votes))==1
            count['stable_slot']+=len({s for i,s in group})==1
        if len(set(votes))>1:
            count['observed_switch']+=1
        count['majority']+=len(votes)>len(set(votes))
    return dict(requests=len(picks),results=count,slots=positions,ideas=identities)


def report(root):
    src = root/'workshop-01/plan.json'
    if sha(src)!=MANIFEST:
        raise ValueError('Changed pitches')
    jobs = json.loads(src.read_text())['jobs']
    def read(name):
        return list(map(json.loads,(root/'order-01'/name).read_text().splitlines()))
    drafts,choices = read('drafts.jsonl'),read('choices.jsonl')
    if {r['model'] for r in drafts+choices} != {drafts[0]['model']}:
        raise ValueError('Model mismatch')
    return dict(draft=analyze(jobs,drafts,False),audition=analyze(jobs,choices,True),
                median_call_seconds=median(r['seconds'] for r in choices))


if __name__=='__main__':
    print(json.dumps(report(Path(sys.argv[1])),indent=2))
