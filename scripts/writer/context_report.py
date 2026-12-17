"""Score complete two-seed validation only, keeping both directions of each swap together."""
from math import isfinite
from pathlib import Path
import random
from statistics import mean, median
import sys

from ballots import spans
from prepare import words, runs
from validate import validation
from context_trial import FIELDS, SEEDS, read, sha, target
import variation


def paired_interval(values):
    if len(values)%2 or not values:
        raise ValueError('Incomplete donor pairs')
    pairs = [mean(pair) for pair in zip(values[::2],values[1::2])]
    rng = random.Random(12172026)
    means = sorted(sum(rng.choices(pairs,k=len(pairs)))/len(pairs) for _ in range(10000))
    return mean(pairs),means[249],means[9749]


def values(folder):
    src = folder/'cases.json'
    plan = read(src)
    cases = plan['cases']
    digest = sha(src)
    if len(cases)<24 or len(cases)%2 or len({c['index'] for c in cases})!=len(cases):
        raise ValueError('Unexpected sample')
    for c in cases:
        if len(c['rows'])!=6 or len({tuple(target(r)) for r in c['rows']})!=1:
            raise ValueError('Different lyrics across conditions')
    arms = {}
    for arm in ['base']+[a+str(seed) for seed in SEEDS for a in 'CD']:
        items = []
        for i,c in enumerate(cases):
            row = read(folder/f'{arm}-{i:02}.json')
            if (row['source'],row['index'],row['arm'])!=(digest,c['index'],arm):
                raise ValueError('Unmatched receipt')
            loss = row['loss']
            if set(loss)!=set(FIELDS) or not all(isfinite(x) and x>0 for x in loss.values()):
                raise ValueError('Invalid score')
            items.append(dict(blank=loss['blank'],short=loss['short'],
                              fit=loss['masked'],wrong=loss['other'],
                              raw=loss['swap']-loss['true'],masked=loss['other']-loss['masked']))
        arms[arm] = items
    return arms,cases


def compare(arms):
    def series(arm,metric):
        if arm=='base':
            return [[r[metric] for r in arms['base']]]*2
        return [[r[metric] for r in arms[arm+str(seed)]] for seed in SEEDS]
    for metric in ['raw','masked','blank','short']:
        rich = series('C',metric)
        for ref in (['base','D'] if metric in ('masked','raw') else ['D']):
            other = series(ref,metric)
            gap = max(abs(mean(a)-mean(b)) for a,b in (rich,other))
            diffs = [[x-y for x,y in zip(a,b,strict=True)] for a,b in zip(rich,other)]
            diff,low,high = paired_interval([mean(v) for v in zip(*diffs)])
            seeds = list(map(mean,diffs))
            passed = (low>0 and min(seeds)>0 and diff>gap) if metric in ('masked','raw') else diff<=0
            yield dict(metric=metric,ref=ref,delta=diff,low=low,high=high,seeds=seeds,gap=gap,passed=passed)


def reuse(samples, width):
    phrases = {i:{p for p in runs(seq[:64],width) if len(set(p))>=3} for i,seq in samples.items()}
    comparisons = [bool(phrases[i] & phrases[j]) for i in phrases for j in phrases if i//2 < j//2]
    return sum(comparisons),len(comparisons)


def generations(root):
    from tokenizers import Tokenizer
    src = root/'scaling-01'
    paths = {'base':root/'run-01/step-1495/audition.gguf'}
    for seed in SEEDS:
        for label,branch in [('C','fresh/step-700'),('D','sparse/step-1400')]:
            paths[f'{seed}-{label}'] = src/str(seed)/branch/'audition.gguf'
    tok = Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    import json
    corpus = set()
    for name in ['first','second']:
        path = src/(name+'.jsonl')
        if sha(path)!=read(src/'plan.json')['files'][path.name]:
            raise ValueError('Changed corpus')
        for row in map(json.loads,path.read_text().splitlines()):
            corpus.update(spans(tok.decode(target(row),skip_special_tokens=True)))
    samples = {'human':[words(tok.decode(target(r),skip_special_tokens=True)) for r,_ in validation(root)]}
    for arm,path in paths.items():
        drafts = variation.load(src/'drafts',arm,sha(path))
        samples[arm] = [words(r['text'] or '') if r['finish']=='stop' else [] for r in drafts]
        matches = [spans(r['text']) & corpus for r in drafts]
        print(arm,dict(n=len(drafts),failed=sum(r['finish']!='stop' or not (r['text'] or '').strip() for r in drafts),
              overlap=sum(map(bool,matches)),multiword=sum(any(len(set(s))>1 for s in m) for m in matches),
              medianWords=median(len((r['text'] or '').split()) for r in drafts)))


    common = [i for i in range(48) if all(len(rows[i])>=64 for rows in samples.values())]
    for arm,rows in samples.items():
        print(arm,len(common),{n:reuse({i:rows[i] for i in common},n) for n in (3,4,5)})


def report(root):
    arms,cases = values(root/'context-01')
    for name,rows in arms.items():
        print(name,{k:round(mean(r[k] for r in rows),6) for k in rows[0]})
    for r in compare(arms):
        print(r)
    # Secondary diagnostic. A larger margin can come from a larger penalty for the wrong brief.
    for key in ('fit','wrong','masked'):
        delta = [mean(arms['C'+str(s)][i][key]-arms['D'+str(s)][i][key] for s in SEEDS)
                 for i in range(len(cases))]
        print(key,'C minus D',paired_interval(delta),'negative',sum(x<0 for x in delta))
        if key=='masked':
            gains = delta
    known = sorted((c['reach'],i) for i,c in enumerate(cases) if c['reach'] is not None)
    for group in [known[:len(known)//2],known[len(known)//2:]]:
        if group:
            print('reach range',group[0][0],group[-1][0],len(group),
                  'base blank loss',mean(arms['base'][i]['blank'] for _,i in group),
                  'masked gain',mean(gains[i] for _,i in group))
    print('screen',all(r['passed'] for r in compare(arms) if r['metric']!='raw'))


if __name__=='__main__':
    root = Path(sys.argv[1])
    (generations if sys.argv[2:]==['--generations'] else report)(root)
