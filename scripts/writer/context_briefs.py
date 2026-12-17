"""One private reverse assignment per validation artist. Retain rejected attempts."""
import json
import os
from pathlib import Path
import sys

from annotate import INSTRUCTION, ask
from screen_trial import save
from train import sha
from validate import validation


def prepare(root):
    from tokenizers import Tokenizer
    folder = root/'context-01'
    folder.mkdir(mode=0o700, exist_ok=True)
    rows = [x for x,_ in validation(root)]
    tok = Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    plan = dict(ids=[r['id'] for r in rows], instruction=INSTRUCTION,
                source=sha(root/'pilot-2/validation.jsonl'), script=sha(Path(__file__)))
    path = folder/'plan.json'
    if not path.exists():
        save(path,plan)
    if json.loads(path.read_text()) != plan:
        raise ValueError('Changed validation order or assignment')
    for i,r in enumerate(rows):
        p = folder/f'brief-{i:02}.json'
        if not p.exists():
            lyric = tok.decode([t for t in r['labels'] if t>=0],skip_special_tokens=True)
            brief,engine = ask(lyric)
            save(p,dict(id=r['id'],brief=brief,engine=engine))
        if json.loads(p.read_text())['id'] != r['id']:
            raise ValueError('Wrong recording')


if __name__ == '__main__':
    os.umask(0o077)
    prepare(Path(sys.argv[1]))
