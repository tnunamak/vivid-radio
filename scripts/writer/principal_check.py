"""Private first-pass feasibility. No editor, repair, taste rating or network."""
import json
from pathlib import Path
import re
from statistics import median
import sys

from ballots import spans
from breadth_report import training_spans
from lyric_evidence import tokens
from principal import pilot, sha, SYSTEM

ORDERS = {3:(0,1,0,2,0),4:(0,1,0,2,3),7:(0,1,0,2,0,3,0)}


def groups(text):
    return [s.strip() for s in re.split(r'\n\s*\n',text.strip()) if s.strip()]


def assemble(sections, order):
    if not sections or not order or list(dict.fromkeys(order)) != list(range(len(sections))):
        raise ValueError('section count or order')
    keys = [tuple(tokens(s)) for s in sections]
    if not all(keys) or len(keys)!=len(set(keys)):
        raise ValueError('empty or duplicate section')
    return '\n\n'.join(sections[i] for i in order)


def analyze(row, corpus):
    j = row['job']
    i = j['case']
    text = row['text'].strip()
    parts = groups(text)
    issues = []
    if row['finish']!='stop' or not tokens(text):
        issues.append('incomplete')
    if re.search(r'(?im)^\s*(?:\[|#|(?:verse|chorus|title|bridge)\b.*:)',text):
        issues.append('headings')
    if spans(text) & corpus:
        issues.append('overlap')
    expanded = text
    if i in ORDERS:
        try:
            expanded = assemble(parts, ORDERS[i])
        except ValueError:
            issues.append('groups')
    lines = [s.strip() for s in text.splitlines() if s.strip()]
    if i==2 and 'rent' in tokens(text):
        issues.append('forbidden')
    if i==3 and (not lines or lines[0]!='I saved you the window'):
        issues.append('first line')
    if i==5 and len(lines)!=4:
        issues.append('line count')
    if i==6 and (len(parts)!=4 or len(set(parts))!=4):
        issues.append('four groups')
    if i==7 and (not parts or len(parts[0].splitlines())!=4):
        issues.append('chorus length')
    return dict(case=i,arm=j['arm'],seed=j['seed'],issues=issues,groups=len(parts),
                words=len(tokens(expanded)),seconds=round(row['seconds'],2),
                context=row['usage']['total_tokens'])


def checked(dest, jobs):
    spec = dest/'plan.json'
    plan = json.loads(spec.read_text())
    if plan['jobs']!=jobs or plan['system']!=SYSTEM or plan['script']!=sha(dest/'sampler.py' if dest.name=='principal-01' else Path(__file__).with_name('principal.py')):
        raise ValueError('Changed plan')
    rows = list(map(json.loads,(dest/'drafts.jsonl').read_text().splitlines()))
    if [r['job'] for r in rows]!=jobs or any(r['manifest']!=sha(spec) for r in rows):
        raise ValueError('Missing or changed attempts')
    return rows


def report(root):
    rows = checked(root/'principal-01',pilot())
    corpus,_ = training_spans(root)
    results = [analyze(r,corpus) for r in rows]
    print('server startup',round(rows[0]['startup'],1),'first draft',results[0]['seconds'])
    for arm in ('base','breadth'):
        sample = [r for r in results if r['arm']==arm]
        times = sorted(r['seconds'] for r in sample)
        print(arm,'passed',sum(not r['issues'] for r in sample),'median',median(times),
              'max',max(times),'peak tokens',max(r['context'] for r in sample))
        print([(r['case'],r['seed'],r['groups'],r['issues']) for r in sample if r['issues']])
    return results


if __name__=='__main__':
    report(Path(sys.argv[1]))
