"""Post-hoc count audit of the frozen Range follow-up. Never calls a writer."""
import json
from pathlib import Path
import re
import sys

from range_concrete import run, WRITERS


def count_fit(text, direction):
    """Necessary conditions only. Whitespace separates stanzas, labels are silent."""
    groups = []
    for block in re.split(r'\n\s*\n', text.strip()):
        lines = [' '.join(re.findall(r'\w+', s.casefold())) for s in block.splitlines()
                 if not re.fullmatch(r'\s*\[.*?\]\s*', s)]
        if any(lines):
            groups.append(list(filter(bool, lines)))
    lines = [line for group in groups for line in group]
    if direction == 0:
        return len(groups) == 4 and len(lines) == len(set(lines))
    if direction == 1:
        # Opening plus three returns, with at least one intervening line.
        starts = [i for i in range(len(lines)-3) if lines[i:i+4] == lines[:4]]
        return len(starts) == 4 and all(b-a > 4 for a, b in zip(starts, starts[1:]))
    if direction == 2:
        return len(lines) == 12
    if direction == 3:
        return list(map(len, groups)) == [8]*6
    raise ValueError('unknown direction')


if __name__ == '__main__':
    root = Path(sys.argv[1]).resolve()
    run(root, False)  # verifies plan, model hashes, prompts, seeds and row counts
    for arm in WRITERS:
        path = root/'range-01'/'concrete'/(arm+'.jsonl')
        rows = list(map(json.loads, path.read_text().splitlines()))
        ok = [r['finish'] == 'stop' and count_fit(r['text'] or '', i % 4)
              for i, r in enumerate(rows)]
        print(arm, 'per direction /6', [sum(ok[i::4]) for i in range(4)],
              'paired /6', [sum(a and b for a, b in zip(ok[i::4], ok[i+1::4]))
                            for i in (0, 2)])
