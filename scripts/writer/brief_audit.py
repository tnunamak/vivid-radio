"""Describe the help in the actual training prompts without emitting song text."""
from collections import Counter
import json
from pathlib import Path
from statistics import median
import sys

from prepare import words, runs
from select_songs import read
from train import sha


def overlap(brief, text):
    tokens=words(brief)
    repeated={line for line,n in Counter(tuple(words(l)) for l in text.splitlines()).items()
              if n>1 and len(line)>=2}
    result=Counter(songs=1,has_repeated_line=bool(repeated))
    target=words(text)
    for n in (2,3,4):
        phrases=set(runs(tokens,n))
        result[f'shared_{n}']=bool(phrases.intersection(runs(target,n)))
        result[f'repeated_line_{n}']=any(phrases.intersection(runs(line,n)) for line in repeated)
    return result


def report(root):
    from tokenizers import Tokenizer
    source=root/'frozen/batch.jsonl'
    if sha(source)!=json.loads((root/'scaling-01/plan.json').read_text())['source']:
        raise ValueError('Unexpected training material')
    tok=Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    data=[]
    for row in read(source):
        cached=json.loads((root/'screen'/f"{row['id']}.json").read_text())
        if any(cached[k]!=row[k] for k in ('id','labels','input_ids')):
            raise ValueError('Prompt or target changed')
        text=tok.decode([i for i in row['labels'] if i>=0],skip_special_tokens=True)
        data.append((row['artist'],cached['assessment']['brief'],text))
    actual,control=Counter(),Counter()
    # Find one rotation with different artists so every prompt serves exactly once as a control.
    offset=next(k for k in range(len(data)//2,len(data))
                if all(data[(i+k)%len(data)][0]!=a for i,(a,_,_) in enumerate(data)))
    for i,(artist,brief,text) in enumerate(data):
        other=data[(i+offset)%len(data)][1]
        actual.update(overlap(brief,text))
        control.update(overlap(other,text))
    return dict(reverse_brief=actual,unrelated_brief=control,
                median_reverse_words=median(len(words(b)) for _,b,_ in data))


if __name__=='__main__':
    print(json.dumps(report(Path(sys.argv[1])),indent=2))
