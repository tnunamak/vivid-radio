"""New forward requests. Keep the first answer, including incomplete drafts."""
import json
import os
from pathlib import Path
import sys

from audition_adapter import convert_snapshot
from reach_trial import ARMS, SIZE
from sample_scaling import sample
from screen_trial import save
from train import sha

SYSTEM = """Write an original English song for this listener. Only sung lines, with every repeat written out and blank lines separating sections. No headings, title or commentary. Find the voice that belongs to this song. Let the words feel good in the mouth. Give the listener something worth singing again. Follow the request and leave room for surprise."""

NOTES = [
    'A scrappy garage anthem',
    'Sweet country soul',
    'A sly little crush',
    'Late summer melancholy',
    'Something gloriously petty',
    'Bright bubblegum pop',
    'Old school funk',
    'Make me feel invincible',
    'A bike courier who only ever sees the backs of buildings',
    'A lullaby for my older brother who used to tuck me in',
    'Give me a disco tune about being relieved my date stood me up',
    'I finally got a raise and now all my friends want loans',
    'A torch song from the person who usually leaves first',
    'A punk song about the last public pool in town',
    'My daughter wants to be the monster in the bedtime story',
    'A duet between the last two people at a costume party',
    'Flirty R&B. One of us is trying to leave and keeps finding excuses to stay. Mention an umbrella but never say rain.',
    'A jump rope chant for a dragon with a cold. Include sneeze exactly twice.',
    'A soft folk song for a stubborn uncle losing his hearing. End with the words I heard you.',
    'Cocky rap from a tailor who dresses the whole block. Use both silk and scissors, never suit.',
    'A sad waltz about a wedding photographer. Begin with Hold still. Never say camera.',
    'A gospel call and response about feeding the neighborhood. Give the exact line Pass the plate three times.',
    'Indie pop. Our band keeps splitting up and getting back together. Mention both June and October. No forever.',
    'A cheerful protest song about working unpaid overtime. Give the boss the last word by ending on tomorrow.',
]
JOBS = [(note, 39800+i) for i,note in enumerate(NOTES)]


def run(root):
    folder = root/'reach-01'
    dest = folder/'drafts'
    dest.mkdir(mode=0o700,exist_ok=True)
    plan = dict(jobs=[list(p) for p in JOBS],system=SYSTEM,training=sha(folder/'plan.json'),
                sampler=sha(Path(__file__).with_name('sample_scaling.py')),script=sha(Path(__file__)))
    if not (dest/'plan.json').exists():
        save(dest/'plan.json',plan)
    if json.loads((dest/'plan.json').read_text()) != plan:
        raise ValueError('Changed sampling inputs')
    for arm in ('base',*ARMS):
        branch = folder/('random' if arm=='base' else arm)
        snapshot = branch/f'step-{SIZE}'
        if sha(snapshot/'adapter_model.safetensors')!=json.loads((branch/'complete.json').read_text())['digest']:
            raise ValueError('Unexpected checkpoint')
        adapter = snapshot/'audition.gguf'
        if not adapter.exists():
            convert_snapshot(root,snapshot)
        sample(root,dest,arm,adapter,prompts=JOBS,system=SYSTEM)
        print('finished',arm,flush=True)


if __name__=='__main__':
    os.umask(0o077)
    run(Path(sys.argv[1]).resolve())
