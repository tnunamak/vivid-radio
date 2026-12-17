"""Score countable constraints only. One paired observation per listener note."""
import json
from math import comb
from pathlib import Path
import random
import re
from statistics import median
import sys

from lyric_evidence import tokens
import request_trial as trial


def check(group, i, text):
    lines = [s.strip() for s in text.splitlines() if s.strip()]
    words = tokens(text)
    if not words:
        return False
    rows = [tokens(s) for s in lines]
    sizes = [len(row) for row in rows]
    if not min(sizes):
        return False
    parts = [part.splitlines() for part in re.split(r'\n\s*\n', text.strip())]
    n = len(rows)

    def count(phrase):
        target = tokens(phrase)
        return sum(words[j:j+len(target)] == target for j in range(len(words)))

    def ends(phrase):
        target = tokens(phrase)
        return words[-len(target):] == target

    if group == 'precise':
        return [
            n == 12,
            max(sizes) <= 4,
            len(parts) == 3 and all(tokens(p[-1]) == rows[-1] for p in parts),
            rows[0] == rows[-1] == tokens('I left the light on'),
            list(map(len, parts)) == [4]*3,
            words.count('again') == 3,
            all(row[0] == 'splash' for row in rows),
            rows.count(tokens('we go where we go')) == 2,
            n == 8 and words[-1] == 'home',
            list(map(len, parts)) == [2]*6,
            n == 16 and max(sizes) <= 5,
            rows[0] == tokens('a cup for one') and rows[-1] == tokens('a cup for two'),
        ][i]
    if group == 'story':
        return [
            count('every other Sunday') > 0,
            ends('I pull too hard'),
            {'gloves','cake'} <= set(words),
            count('can you hear me') == 2,
            words[:2] == ['tickets','please'],
            tokens('you keep the stairs') in rows,
            'ghost' not in words,
            'flour' in rows[0] and 'flowers' in rows[-1],
            words.count('mine') >= 3,
            {'milk','soap'} <= set(words),
            count('taking out the trash') > 0,
            ends('try again'),
        ][i]
    if group == 'conflict':
        return [
            not set(words).intersection(['wedding','bride','groom']),
            not set(words).intersection(['truck','road','whiskey','boots']),
            'love' not in words and words.count('tuesday') == 2,
            tokens('let me out') in rows and 'party' not in words,
            'you' not in words and 'your' not in words and words.count('we') >= 2,
            '!' not in text and max(sizes) <= 6,
            not set(words).intersection(['rain','raining']) and words[:2] == ['wet','shoes'],
            count('stay up') == 3 and 'sleep' not in words,
            all(line.endswith('?') for line in lines),
            {'july','december'} <= set(words) and 'snow' not in words,
            n == 10 and max(sizes) == 1,
            ends('we lost') and not set(words).intersection(['win','won']),
        ][i]
    raise ValueError('No automatic preference on open notes')


def load(folder):
    plan = json.loads((folder/'plan.json').read_text())
    jobs = trial.jobs()
    if (plan['code'] != trial.sha(Path(trial.__file__)) or plan['jobs'] != jobs
            or plan['system'] != trial.SYSTEM or 'Qwen4-35B-A3B-UD-IQ4_XS' not in plan['model']
            or plan['settings'] != dict(temperature=.85, top_p=.93, reasoning_effort='none',
                                        max_tokens=1024, cache_prompt=False)):
        raise ValueError('Unexpected experiment')
    data = {}
    for j, job in enumerate(jobs):
        row = json.loads((folder/f'{j:03}.json').read_text())
        if row['job'] != job:
            raise ValueError(f'Unexpected case {j}')
        data[job['group'], job['i'], job['arm']] = row
    return data


def report(data):
    for group, notes in trial.NOTES.items():
        scores = {}
        result = {}
        for arm in ['note','fields']:
            rows = [data[group,i,arm] for i in range(len(notes))]
            lengths = [len(tokens(r['text'] or '')) for r in rows]
            ok = [r['finish'] == 'stop' and size > 0 for r,size in zip(rows,lengths)]
            result[arm] = dict(failed=ok.count(False), medianWords=median(lengths))
            if group != 'open':
                scores[arm] = [ok[i] and check(group,i,r['text']) for i,r in enumerate(rows)]
                result[arm]['pass'] = sum(scores[arm])
        if scores:
            gains, losses = [], []
            for i,(a,b) in enumerate(zip(scores['note'], scores['fields'])):
                if a != b:
                    (gains if b else losses).append(i+1)
            n = len(gains)+len(losses)
            p = min(1, 2*sum(comb(n,k) for k in range(min(len(gains),len(losses))+1))/2**n)
            result.update(gained=gains, lost=losses, net=len(gains)-len(losses), signP=p)
        print(group, result)


def review(folder, data):
    rng = random.SystemRandom()
    sides = ['note','fields'] * 6
    rng.shuffle(sides)
    cases, key = [], {}
    order = list(range(12))
    rng.shuffle(order)
    for reverse in (False, True):
        for i in order:
            other = 'fields' if sides[i] == 'note' else 'note'
            left, right = (other, sides[i]) if reverse else (sides[i], other)
            a,b = (data['open',i,arm] for arm in (left,right))
            token = '%024x'%rng.getrandbits(96)
            key[token] = dict(request=i,left=left,right=right)
            cases.append(dict(id=token,note=a['job']['body']['listener'],a=a['text'],b=b['text']))
    template = Path(__file__).with_name('refrain_review.html').read_text()
    html = re.sub(r'<p>Which lyric.*?</p>', '<p>Which lyric would you set to music for this listener? Consider the mood and any unwanted assumptions. Each pair appears twice with sides reversed.</p>', template)
    trial.save(folder/'private-key.json',key)
    with (folder/'read.html').open('x') as f:
        f.write(html.replace('/*CASES*/',json.dumps(cases).replace('<',r'\u003c')))


def choices(key, votes):
    from collections import Counter
    if len(key) != 24 or set(key) != set(votes) or not set(votes.values()) <= {'a','b','tie','neither'}:
        raise ValueError('Incomplete or invalid choices')
    result = Counter()
    for i in range(12):
        pair = {k['left']: {'a': k['left'], 'b': k['right']}.get(votes[t], votes[t])
                for t,k in key.items() if k['request'] == i}
        if set(pair) != {'note','fields'}:
            raise ValueError('Missing reversal')
        result[pair['note'] if pair['note'] == pair['fields'] else 'unstable'] += 1
    return dict(result)


if __name__ == '__main__':
    folder = Path(sys.argv[1])/'request-01'
    data = load(folder)
    report(data)
    if sys.argv[2:] == ['--build']:
        review(folder,data)
    elif sys.argv[2:3] == ['--score']:
        print(choices(json.loads((folder/'private-key.json').read_text()),
                      json.loads(Path(sys.argv[3]).read_text())))
