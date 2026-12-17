"""Report exact line reuse, including accidental matches against unrelated briefs."""
from collections import Counter
import json
from pathlib import Path
import re
import sys
from workshop import without_hooks


def lines(text):
    for line in (text or '').splitlines():
        words = tuple(re.findall(r"[^\W_]+", line.casefold()))
        if len(words) >= 3:
            yield words


def audit(original, plan, drafts):
    if plan != original and plan != without_hooks(original):
        raise ValueError('Unmatched workshop')
    hooks = {j['seed']:{l for p in j['pitches'] for l in lines(p['hook'])} for j in original}
    if len(hooks)!=len(original) or len({(d['seed'],d['scale']) for d in drafts})!=len(drafts):
        raise ValueError('Duplicate row')
    totals = {}
    for d in drafts:
        seed = d['seed']
        written = Counter(lines(d['text']))
        matches = written.keys() & hooks[seed]
        c = totals.setdefault(str(d['scale']),Counter())
        c['drafts'] += 1
        c['missing'] += not bool(d['text'])
        c['any_match'] += bool(matches)
        c['repeated_match'] += any(written[l]>=2 for l in matches)
        c['matched_occurrences'] += sum(written[l] for l in matches)
        c['eligible_lines'] += sum(written.values())
        c['unrelated_hits'] += sum(bool(written.keys() & h) for k,h in hooks.items() if k!=seed)
        c['unrelated_comparisons'] += len(hooks)-1
    return totals


if __name__=='__main__':
    def jobs(folder):
        return json.loads((folder/'plan.json').read_text())['jobs']
    root = Path(sys.argv[1])
    original = jobs(root/'workshop-01')
    for name in ('workshop-01','workshop-02','topline-01'):
        folder = root/name
        rows = list(map(json.loads,(folder/'drafts.jsonl').read_text().splitlines()))
        expected = len(original)*(1 if name=='topline-01' else 2)
        if len(rows)!=expected:
            raise ValueError('Incomplete '+name)
        print(name,json.dumps(audit(original,jobs(folder),rows)))
