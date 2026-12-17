"""Local, lyrics-only test of repeating explicit parts of a request in a separate field."""
import json
import os
from pathlib import Path
import random
import sys

from refrain_trial import local
from screen_trial import save
from train import sha

SYSTEM="""Write an original English song for this listener. Return just the sung lines, blank lines between sections. No headings, commentary or title. Write every repeat out. Let the words work in the mouth. Honor the listener's instructions."""
# Braces mark verbatim spans. They are stripped from both inputs.
NOTES={
'open':[
    'Something {a little feral} please',
    '{Bedroom pop} for walking to work',
    'I feel {weirdly hopeful} today',
    'Give me something {quietly funny}',
    'Can we have {a lullaby for an adult}?',
    'More {off-kilter soul} if you can',
    'I miss how {summer used to feel}',
    'Anything {slow and heavy}',
    'I want {a kitchen dance song}',
    '{Bossa nova} but I am half asleep',
    'Let it feel like {the first warm day}',
    'I could use {a good cry}'],
'precise':[
    'A teasing R&B song. {Use exactly 12 lines}.',
    'Short punk chant about a long meeting, {four words or fewer per line}.',
    'Write a sea shanty. {End every verse with the same line} and {give me three verses}.',
    'A little country regret. {Start with “I left the light on”} and {end with “I left the light on”}.',
    'Something gospel about trying again, {exactly three groups of four lines}.',
    'A bitter disco hook, {use the word “again” exactly three times}.',
    'A little kids song for the bath. {Every line starts with “splash”}.',
    'Make it synth pop. {Repeat the line “We go where we go” exactly twice}.',
    'I need a slow blues, {eight lines total} and {the last word must be “home”}.',
    'Playful fast rap. {Give me six two-line sections}.',
    'A round for my choir, {no line longer than five words} and {exactly 16 lines}.',
    'A tiny folk song: {first line “A cup for one”}, {last line “A cup for two”}.'],
'story':[
    'A couple get divorced but keep sharing the dog. {Include the words “every other Sunday”}.',
    'Write from the moon to the tide. {Finish with “I pull too hard”}.',
    'The night shift celebrates while the city sleeps. {Mention both “gloves” and “cake”}.',
    'My dad calls me for help with his phone just to talk. {Use “can you hear me” twice}.',
    'A train conductor on her last trip, {start with “Tickets please”}.',
    'My sister and I divide up the house. {Include the exact line “You keep the stairs”}.',
    'A ghost waiting to be noticed at dinner. {Never use the word “ghost”}.',
    'A bakery closes forever. {Put “flour” in the first line and “flowers” in the last}.',
    'A dog comes to terms with a new baby. {Use “mine” at least three times}.',
    'Two friends becoming strangers in a grocery aisle, {mention “milk” and “soap”}.',
    'A space pilot misses the boring parts of life. {Use the phrase “taking out the trash”}.',
    'A kid teaches an adult how to whistle. {End on “try again”}.'],
'conflict':[
    'A wedding dance for people who hate weddings. {No “wedding”, “bride” or “groom”}.',
    'Country {without the words “truck”, “road”, “whiskey” or “boots”}.',
    'Love song for my wife. {Never say “love”}. {Say “Tuesday” exactly twice}.',
    'Party song for introverts. {Keep “let me out” as its own line} but {don’t say “party”}.',
    'A breakup song with {no “you” or “your”}. {Use “we” at least twice}.',
    'Sing something furious very gently, {no exclamation marks} and {no more than six words per line}.',
    'A rainy song, {never use “rain” or “raining”}. {Start with “Wet shoes”}.',
    'A lullaby that keeps me awake. {Repeat “stay up” three times} but {avoid “sleep”}.',
    'A song made of questions about certainty. {Every line ends in a question mark}.',
    'Christmas in July. {Name both months “July” and “December”}, {no “snow”}.',
    'A chant about silence. {Exactly ten lines}, {each line a single word}.',
    'Write a victory song about losing. {Close with “We lost”} and {don’t use “win” or “won”}.']
}


def inputs(marked):
    import re
    fields=re.findall(r'\{([^{}]+)\}',marked)
    note=marked.replace('{','').replace('}','')
    if not fields or any(f not in note for f in fields):
        raise ValueError('No explicit span')
    return [dict(listener=note),dict(listener=note,explicitRequests=fields)]


def jobs():
    result=[]
    for group,notes in NOTES.items():
        for i,note in enumerate(notes):
            seed=40100+len(result)//2
            for arm,body in zip(['note','fields'],inputs(note)):
                result.append(dict(group=group,i=i,arm=arm,seed=seed,body=body))
    random.Random(4131).shuffle(result)
    return result


def run(root):
    folder=root/'request-01'
    folder.mkdir(mode=0o700,exist_ok=True)
    model=local('models')['data'][0]['id']
    if 'Qwen4-35B-A3B-UD-IQ4_XS' not in model:
        raise ValueError('Wrong writer')
    options=dict(temperature=.85,top_p=.93,reasoning_effort='none',max_tokens=1024,cache_prompt=False)
    plan=dict(model=model,settings=options,code=sha(Path(__file__)),jobs=jobs(),system=SYSTEM)
    path=folder/'plan.json'
    if not path.exists():
        save(path,plan)
    if json.loads(path.read_text())!=plan:
        raise ValueError('Changed design')
    for n,j in enumerate(plan['jobs']):
        out=folder/f'{n:03}.json'
        if out.exists():
            if json.loads(out.read_text())['job']!=j:
                raise ValueError('Changed case')
            continue
        r=local('chat/completions',dict(options,model='current',seed=j['seed'],messages=[
            dict(role='system',content=SYSTEM),dict(role='user',content=json.dumps(j['body'],ensure_ascii=False))]))
        if r['model']!=model:
            raise ValueError('Model changed')
        c=r['choices'][0]
        save(out,dict(job=j,text=c['message']['content'],finish=c['finish_reason']))


if __name__=='__main__':
    os.umask(0o077)
    run(Path(sys.argv[1]))
