"""Paired independent first drafts. Only the requested treatment varies within subject."""
import json
import os
from pathlib import Path
import sys

from audition_adapter import convert_snapshot
from breadth_sample import JOBS as PRIOR, SYSTEM, adapter_path
from range_trial import LENGTH, RETURN, N, read, save, sha
from sample_scaling import sample

SUBJECTS = (
    'A disco song from the coat check girl who gets to dance after everyone goes home.',
    'Warm acoustic pop. My dad orders the same breakfast every Saturday so the waitress can practice her English.',
    'Make the whole room sing about a bad haircut.',
    'Brassy funk about a very small dog picking a fight with a bus.',
    'I bought my first nice suit for the wrong occasion. Country soul.',
    'A torch song for the night shift at a 24-hour diner.',
    'Punk about the rent going up at the rehearsal space.',
    'A shy new kid teaches the cool kids how to skate.',
    'Moody R&B from someone who is only brave in voice notes.',
    'A folk tune about the summer a river changed course.',
    'A stormy homecoming.',
    'Sugary pop about a stolen blue bicycle.',
)
TRANSFER = (
    'Midnight dance pop about taking the long way home.',
    'My sister gets married on the day our old house sells.',
    'A tired bartender sings to the last customer.',
    'Reggae about missing my stop.',
    'Playful rap about getting locked out in slippers.',
    'Rock song for a girl who works on fishing boats.',
    'A summer romance with a bowling champion.',
    'A sweet lullaby about the empty side of the bed.',
)
ALTERNATIVES = (
    ('Every verse should bring new language. Avoid repeating a hook.',
     'Give me a big singalong chorus and sing it again and again.'),
    ('Very few words, please. Make it short.',
     'Take your time with this one. Give me a long, wordy song.'),
)
WRITERS = ('prior','guided')
MUSIC = (
    'Gleaming disco soul at 114 BPM, English, sly female mezzo lead with warm low notes, tight backing harmonies, syncopated fingerstyle bass, muted guitar, skipping hi-hat, live strings blooming over the groove. Verses feel like a secret whispered above the dance floor. Polished stereo mix.',
    'Tender acoustic pop at 91 BPM. Close, unforced male tenor in English with a little southern grain. Fingerstyle guitar in the foreground, brushed snare and soft upright bass, warm piano and occasional harmony. A lived-in small room, clear words, a smile in the delivery.',
)


def jobs():
    data = []
    for i,q in enumerate(SUBJECTS):
        for j,axis in enumerate((RETURN,LENGTH)):
            data.extend((q+' '+s,49100+2*i+j) for s in (axis[0],axis[-1]))
    for i,q in enumerate(TRANSFER):
        data.extend((q+' '+s,50100+i) for s in ALTERNATIVES[i%2])
    return data+PRIOR[24:]


JOBS = jobs()


def freeze(root):
    folder = root/'range-01'
    dest = folder/'drafts'
    dest.mkdir(mode=0o700,exist_ok=True)
    plan = dict(jobs=[list(p) for p in JOBS],system=SYSTEM,training=sha(folder/'plan.json'),
                sampler=sha(Path(__file__).with_name('sample_scaling.py')),script=sha(Path(__file__)))
    if not (dest/'plan.json').exists():
        save(dest/'plan.json',plan)
    if read(dest/'plan.json')!=plan:
        raise ValueError('Changed study')
    return dest


def adapter(root,arm):
    if arm=='prior':
        path = adapter_path(root,'fresh')
        if sha(path)!=read(root/'breadth-01/drafts/fresh.json')['adapter']:
            raise ValueError('Wrong reference')
        return path
    if arm!='guided':
        raise ValueError('Unknown writer')
    folder = root/'range-01/fresh'
    receipt = read(folder/'receipt.json')
    checkpoint = folder/f'step-{2*N}'
    if receipt['steps']!=2*N or sha(checkpoint/'adapter_model.safetensors')!=receipt['digest']:
        raise ValueError('Changed adapter')
    path = checkpoint/'audition.gguf'
    if not path.exists():
        convert_snapshot(root,checkpoint)
    return path


def verify(dest,arm,partial=False):
    stamp = read(dest/(arm+'.json'))
    if stamp['plan']!=sha(dest/'plan.json'):
        raise ValueError('Wrong sampling plan')
    rows = list(map(json.loads,(dest/(arm+'.jsonl')).read_text().splitlines()))
    if [(r['prompt'],r['seed']) for r in rows]!=(JOBS[:len(rows)] if partial else JOBS):
        raise ValueError('Missing or mismatched requests')
    if any(r['arm']!=arm or r['digest']!=stamp['adapter'] for r in rows):
        raise ValueError('Wrong writer')
    return rows


if __name__=='__main__':
    os.umask(0o077)
    root = Path(sys.argv[1]).resolve()
    dest = freeze(root)
    for arm in sys.argv[2:]:
        path = adapter(root,arm)
        receipt = dest/(arm+'.json')
        info = dict(plan=sha(dest/'plan.json'),adapter=sha(path))
        if not receipt.exists():
            save(receipt,info)
        if read(receipt)!=info:
            raise ValueError('Changed adapter')
        sample(root,dest,arm,path,prompts=JOBS,system=SYSTEM)
        print('completed',arm,len(verify(dest,arm)),flush=True)
