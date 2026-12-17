"""Freeze forward requests once. Each arm writes its own verified prefix."""
import json
import os
from pathlib import Path
import sys

from audition_adapter import convert_snapshot
from breadth import N, STAGES, read
from reach_sample import SYSTEM
from sample_scaling import sample
from screen_trial import save
from train import sha

NOTES = [
    'A cocky little country shuffle',
    'Slow jam for the drive home',
    'Roller rink disco',
    'Nervous joy',
    'Piano ballad, quietly furious',
    'Sunny and broke',
    'A kids song about a worm',
    'Guitar pop with a mean streak',
    'I feel like starting over',
    'A smoky blues about manners',
    'A chant for the cheap seats',
    'A little too proud to call',
    'Two old friends try to end a phone call. Each time they say goodbye one remembers something else. Warm conversational soul.',
    'A rock song from the worst player on a winning team',
    'The first night my kid can read the bedtime book to me',
    'The flight attendant knows I am afraid and keeps asking for my help',
    'A sugary dance song about sending rent money to my ex by mistake',
    'Everybody at my old job came to my opening night except the boss who said I should sing',
    'I have been invited to a party at the apartment I grew up in',
    'My boyfriend laughs exactly like my mother. A complicated love song.',
    'Write a folk song for a town where the ferry stops running tonight',
    'A tiny pirate who is secretly glad the ocean is only a bathtub',
    'Singing over a loud wedding band to tell my sister we are going to be okay',
    'I became a very good cook after you left, which seems a shame',
    'Bright synth pop. My roommate is moving out and we have to divide the records. Include both sides and needle, never vinyl.',
    'Start with the exact words Check the pockets. A haunted country song about a borrowed jacket.',
    'A kindergarten marching song. Give the exact line Left foot first four times.',
    'A slow torch song about a locksmith. End with the words let myself in.',
    'Happy garage band breakup song. Include the words weekend and refund but never love.',
    'Write a tender song about a bus driver. Use the word ticket exactly twice.',
    'Start with the words Nobody told the dog. Write a wry acoustic song about retirement.',
    'A buoyant ska tune. Put the exact line Call me back three times.',
    'A gym anthem for people who hate the gym. Say treadmill but do not use sweat or burn.',
    'An intimate song about an aging magician. End with the exact words nothing up my sleeve.',
    'A short funny rap about my bad haircut. Use barber and hat. Leave out hair.',
    'A duet about two neighboring towns. Use the word bridge exactly once.',
]
JOBS = [(note, 76200+i) for i,note in enumerate(NOTES)]
ARMS = ('base', *STAGES)
# One preselected request per tier, irrespective of draft quality.
TAKES = {
    0: ('Little Country Shuffle', 'Country shuffle, 116 BPM, wry female lead with a clear Southern twang and a little catch in the high notes. Upright bass, dry snare, bent Telecaster answers, honky-tonk piano. Small band in a warm live room, close vocal, swinging pocket.'),
    12: ('One More Goodbye', 'Warm conversational soul at 88 BPM. Intimate male tenor with a soft grain, playful offbeat phrasing, gently doubled refrain. Fender Rhodes, round electric bass, crisp rim clicks and brushed drums, short brass answers, warm analog mix.'),
    24: ('The Record Split', 'Bright synth pop, 112 BPM, bittersweet and danceable. Airy female alto with clipped verses and a wide double-tracked hook, rubbery synth bass, clean kick and handclaps, sparkling arpeggios. Polished stereo production with a dry lead front and center.'),
}


def freeze(folder):
    dest = folder/'drafts'
    dest.mkdir(exist_ok=True,mode=0o700)
    info = dict(jobs=[list(j) for j in JOBS],system=SYSTEM,trained=sha(folder/'plan.json'),
                code=sha(Path(__file__)),sampler=sha(Path(__file__).with_name('sample_scaling.py')))
    if not (dest/'plan.json').exists():
        save(dest/'plan.json',info)
    if read(dest/'plan.json')!=info:
        raise ValueError('Changed audition')
    return dest


def adapter_path(root, arm):
    if arm=='base':
        # The sampler verifies that this already converted adapter is disabled.
        return root/'reach-01/random/step-512/audition.gguf'
    if arm not in STAGES:
        raise ValueError('Unknown arm')
    folder = root/'breadth-01'/arm
    receipt = read(folder/'receipt.json')
    step = N if arm=='first' else 2*N
    checkpoint = folder/f'step-{step}'
    if receipt['steps']!=step or receipt['digest']!=sha(checkpoint/'adapter_model.safetensors'):
        raise ValueError('Checkpoint mismatch')
    dest = checkpoint/'audition.gguf'
    if not dest.exists():
        convert_snapshot(root,checkpoint)
    return dest


def verified(dest,arm):
    rows = [json.loads(line) for line in (dest/(arm+'.jsonl')).read_text().splitlines()]
    if [(r['prompt'],r['seed']) for r in rows]!=JOBS:
        raise ValueError('Unpaired requests')
    expected = read(dest/(arm+'.json'))['adapter']
    if any(r['digest']!=expected or r['arm']!=arm for r in rows):
        raise ValueError('Wrong writer')
    return rows


if __name__=='__main__':
    os.umask(0o077)
    root = Path(sys.argv[1]).resolve()
    dest = freeze(root/'breadth-01')
    for arm in sys.argv[2:]:
        path = adapter_path(root,arm)
        stamp = dict(adapter=sha(path),plan=sha(dest/'plan.json'))
        receipt = dest/(arm+'.json')
        if not receipt.exists():
            save(receipt,stamp)
        if read(receipt)!=stamp:
            raise ValueError('Changed sampling weight or plan')
        sample(root,dest,arm,path,prompts=JOBS,system=SYSTEM)
        print('finished',arm,len(verified(dest,arm)),flush=True)
