"""Distribution checks on paired first drafts. Never exports lyric text."""
from collections import Counter
from itertools import combinations
import json
from pathlib import Path
import random
from statistics import mean
import sys

from ballots import spans
from lyric_evidence import tokens
from reach_sample import JOBS, SYSTEM
from reach_trial import ARMS, SIZE
from train import sha
from validate import validation

GROUPS = ('base', *ARMS)


def features(words):
    first = {}
    returns = 0
    for i in range(len(words)-2):
        key = tuple(words[i:i+3])
        returns += i-first.setdefault(key,i) >= 16
    return len(set(words)), returns


def distance(x,y):
    """Sum absolute CDF differences over integer support for each feature."""
    if not x or not y:
        raise ValueError('Empty comparison')
    result = []
    for a,b in zip(zip(*x),zip(*y),strict=True):
        u,v = Counter(a),Counter(b)
        gap = total = 0
        for i in range(max(max(a),max(b))+1):
            gap += u[i]*len(b)-v[i]*len(a)
            total += abs(gap)
        result.append(total/(len(a)*len(b)))
    return result


def meets(i,text):
    w = tokens(text)
    if i not in range(16,24):
        raise ValueError('No literal constraint')
    return bool(w) and [
        'umbrella' in w and 'rain' not in w,
        w.count('sneeze') == 2,
        w[-3:] == ['i','heard','you'],
        'silk' in w and 'scissors' in w and 'suit' not in w,
        w[:2] == ['hold','still'] and 'camera' not in w,
        sum(tokens(line)==['pass','the','plate'] for line in text.splitlines()) == 3,
        'june' in w and 'october' in w and 'forever' not in w,
        w[-1] == 'tomorrow',
    ][i-16]


def verify(rows,arm,digest):
    if [(r['prompt'],r['seed']) for r in rows]!=JOBS or any(
            r['arm']!=arm or r['digest']!=digest for r in rows):
        raise ValueError('Missing or unmatched drafts')


def load(root):
    from tokenizers import Tokenizer
    tok = Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    def decode(row):
        return tok.decode([v for v in row['labels'] if v>=0],skip_special_tokens=True)
    folder = root/'reach-01'
    dest = folder/'drafts'
    plan = json.loads((dest/'plan.json').read_text())
    if (plan['system']!=SYSTEM or plan['jobs']!=[list(p) for p in JOBS]
            or plan['training']!=sha(folder/'plan.json')
            or plan['script']!=sha(Path(__file__).with_name('reach_sample.py'))
            or plan['sampler']!=sha(Path(__file__).with_name('sample_scaling.py'))):
        raise ValueError('Sampling plan mismatch')
    training = json.loads((folder/'plan.json').read_text())
    corpus = set()
    for arm in ARMS:
        path = folder/(arm+'.json')
        if sha(path)!=training['arms'][arm]['digest']:
            raise ValueError('Training pool mismatch')
        for row in json.loads(path.read_text()):
            corpus.update(spans(decode(row)))
    drafts = {}
    for arm in GROUPS:
        checkpoint = folder/('random' if arm=='base' else arm)/f'step-{SIZE}'
        rows = list(map(json.loads,(dest/(arm+'.jsonl')).read_text().splitlines()))
        verify(rows,arm,sha(checkpoint/'audition.gguf'))
        seqs = [tokens(r['text'] or '') if r['finish']=='stop' else [] for r in rows]
        hits = [i for i,r in enumerate(rows) if spans(r['text']) & corpus]
        passed = [i for i in range(16,24) if seqs[i] and meets(i,rows[i]['text'])]
        print(arm,dict(failed=seqs.count([]),overlap=hits,passed=passed))
        drafts[arm] = seqs
    return [tokens(decode(r)) for r,_ in validation(root)], drafts


def distribution(human,drafts,n):
    ids = [i for i in range(len(JOBS)) if all(len(drafts[k][i])>=n for k in GROUPS)]
    ref = [features(seq[:n]) for seq in human if len(seq)>=n]
    fs = {k:[features(drafts[k][i][:n]) for i in ids] for k in GROUPS}
    print('words',n,'reference',len(ref),'quartets',len(ids),'excluded',sorted(set(range(len(JOBS)))-set(ids)))
    if not ids:
        return
    print('human means',list(map(mean,zip(*ref))))
    for k,sample in fs.items():
        phrases = [{tuple(w[j:j+4]) for j in range(n-3) if len(set(w[j:j+4]))>=3}
                   for w in (drafts[k][i] for i in ids)]
        print(k,'means',list(map(mean,zip(*sample))),'gaps',distance(sample,ref),
              'pairs sharing 4 words',sum(bool(a&b) for a,b in combinations(phrases,2)))
    if n!=80:
        return
    rng = random.Random(1217)
    effects = {pair:[] for pair in [('reach','random'),('context','reach')]}
    for _ in range(2000):
        picks = rng.choices(range(len(ids)),k=len(ids))
        artists = rng.choices(ref,k=len(ref))
        gap = {k:distance([fs[k][i] for i in picks],artists) for k in ARMS}
        for (a,b),draws in effects.items():
            draws.append([x-y for x,y in zip(gap[a],gap[b])])
    for contrast,draws in effects.items():
        print(contrast,'gap delta intervals',[(sorted(v)[49],sorted(v)[1949]) for v in zip(*draws)])


if __name__=='__main__':
    reference,drafts = load(Path(sys.argv[1]))
    for size in (80,64,100):
        distribution(reference,drafts,size)
