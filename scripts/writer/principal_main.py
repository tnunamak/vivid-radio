"""Freeze forward requests, run only after pilot clearance. Keep unknown taste unknown."""
import json
import os
from pathlib import Path
import random
import sys
from principal import run
from principal_roles import assess, task, strip_roles
from principal_returns import occurrences
from principal_check import report, checked, assemble, groups
from ballots import spans
from breadth_report import training_spans, longest_run
from lyric_evidence import tokens

# note, optional plan, independently specified mechanical checks
OPEN = [
    'Tender but not sad', 'An absurdly optimistic morning', 'Shoegaze for a long flight',
    'Petty and proud', 'I want to feel seventeen again', 'The sound of deep green',
    'Something to sway to in the supermarket', 'Make me laugh in half time',
    'Cold hands, warm heart', 'I feel like quitting today', 'Old soul for a new place',
    'That ache right after a really good party',
]
HINTS = [
    'Leave space between two short verses and a small refrain.',
    'Use three quick verses, each answering the last.',
    'Leave the singer very few words. Let one image recur.',
    'Try a hook first, then give the singer two chances to justify it.',
    'Use a story with a middle eight and a changed ending.',
    'Build a chant out of a handful of lines.',
]
REFERENCE = [
    ('A playful Gwen Stefani and Missy Elliott blend about a parking ticket. Include the word meter.', 'meter'),
    ('A slow dance like early Sade about a ferry. No ocean in the lyric.', '!ocean'),
    ('A Bowie-ish space ballad that ends with the words good morning earth.', '$good morning earth'),
    ('A sly Dolly Parton story. Include a receipt.', 'receipt'),
    ('Something like Anderson .Paak and a brass band. No use of the word groove.', '!groove'),
    ('A nursery tune like Super Simple Songs. Start with the words little red sock.', '^little red sock'),
    ('An ABBA kind of sendoff at a train station. Include the word platform.', 'platform'),
    ('A Charli XCX meets bluegrass experiment. Never say party.', '!party'),
    ('A Prince-inspired invitation. End with the words if you dare.', '$if you dare'),
    ('A Smokey Robinson kind of apology. Include the word envelope.', 'envelope'),
    ('A playful song like Remi Wolf about a haunted arcade. No ghost in the words.', '!ghost'),
    ('Fleetwood Mac harmonies on a sailing song. Start with the words nobody warned me.', '^nobody warned me'),
]
STORY = [
    ('A crossing guard retires. End with the words you can go now.', '$you can go now'),
    ('My dad calls to ask how to use his phone. Include the word speaker.', 'speaker'),
    ('A dressmaker recognizes her own dress on a stranger. Do not say beautiful.', '!beautiful'),
    ('A wedding DJ plays a song for his ex. Start with the words this next one.', '^this next one'),
    ('The whole family helps the youngest cheat at cards. Include the word ace.', 'ace'),
    ('A newly divorced man shops for one. End with the words just the one.', '$just the one'),
    ('A kid tries to keep a snowball until July. Include the word freezer.', 'freezer'),
    ('A laid-off weather presenter still calls the forecast. Never say rain.', '!rain'),
    ('Two rival gardeners meet at the fence. Start with the words nice tomatoes.', '^nice tomatoes'),
    ('A night nurse misses her son’s concert. End with the words play it again.', '$play it again'),
    ('A drag queen gives driving lessons. Include a mirror.', 'mirror'),
    ('A diver is scared of the bathtub. Keep the word water out of it.', '!water'),
]
EXACT = [
    ('A jump rope rhyme about a crab',4), ('A late train apology in soft soul',8),
    ('A grunge prayer for my broken amp',12), ('A blues about a missing tooth',16),
    ('A football crowd thanks the bus driver',8), ('A quiet indie letter to my childhood dog',12),
    ('Pop punk about an expensive haircut',2), ('Dancehall about a surprise visit',3),
    ('A country song about free samples',2), ('Gospel soul about showing up',3),
    ('An electro song for two rival robots',2), ('A protest song for the lunch break',3),
]


def cases():
    out = [(q,HINTS[i%6],None) for i,q in enumerate(OPEN)]
    for pool in (REFERENCE, STORY):
        for i,(q,rule) in enumerate(pool):
            tip = {'!':'Leave the forbidden word out of every section.',
                   '^':'Put the requested words first, before any pickup.',
                   '$':'Save the exact ending for the final line, with no reprise after it.'}
            out.append((q,HINTS[i%6]+' '+tip.get(rule[0],'Use the requested noun in the opening verse.'),rule))
    for i,(q,n) in enumerate(EXACT):
        if i<6:
            out.append((f'{q}. Exactly {n} lines total.',
                        f'Write {n//4} groups of four lines each. Stop there.',n))
        else:
            out.append((f'{q}. Open with a four-line chorus and repeat it unchanged after each of {n} different verses.',
                        f'Write just {n+1} groups separated by blank lines. First the four-line chorus, then {n} different verses. The studio inserts all repeats.',[0]+[x for v in range(1,n+1) for x in (v,0)]))
    return out


def jobs():
    rng=random.Random(16071)
    result=[]
    for seed in range(2):
        for i,(note,hint,rule) in enumerate(cases()):
            block=[dict(case=i,seed=93200+2*i+seed,arm=arm,planned=p,
                        prompt=note+('\nStudio plan: '+hint if p else ''))
                   for arm in ('base','breadth') for p in (False,True)]
            if isinstance(rule,list):
                for item in block:
                    if item["planned"]:
                        item.update(task(item,max(rule)+1))
            rng.shuffle(block)
            result.extend(block)
    return result


def score(text,rule,planned):
    if rule is None:
        return None
    if isinstance(rule,int):
        return sum(bool(tokens(s)) for s in text.splitlines())==rule
    if isinstance(rule,list):
        parts=groups(text)
        if planned:
            try:
                if len(occurrences(text))!=1:
                    return False
                parts=groups(assemble(parts,rule))
            except ValueError:
                return False
        return (len(parts)==len(rule) and len(parts[0].splitlines())==4
                and all(parts[i]==parts[0] for i in range(2,len(parts),2))
                and len({tuple(tokens(p)) for p in parts})==len(set(rule)))
    w=tokens(text)
    r=tokens(rule)
    if rule.startswith('!'):
        return r[0] not in w
    if rule.startswith('^'):
        return w[:len(r)]==r
    if rule.startswith('$'):
        return w[-len(r):]==r
    return rule in w


def authorize(results):
    for arm in ('base','breadth'):
        if sum(r['arm']==arm and 'incomplete' not in r['issues'] and r['context']<=4096 and r['seconds']<=90 for r in results)<15:
            return False
    return any(sum(r['arm']==arm and r['case'] in (3,4,7) and 'groups' not in r['issues'] and 'incomplete' not in r['issues'] for r in results)>=4 for arm in ('base','breadth'))


if __name__=='__main__':
    os.umask(0o077)
    root=Path(sys.argv[1]).resolve()
    if sys.argv[2]=='--run':
        first=report(root)
        corrected=assess(root)
        revised=[r for r in first if r['case'] not in (3,4,7)]+corrected
        if not authorize(revised) or any(sum(r['arm']==a and not r['issues'] and r['seconds']<=90
                for r in corrected)<4 for a in ('base','breadth')):
            raise SystemExit('Section role hold')
        run(root,'principal-main-01',jobs())
