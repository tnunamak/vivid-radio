"""Keep listener semantics. Write a labeled inventory of sections in one call."""
import json
import os
from pathlib import Path
import re
import sys
from principal import pilot, run
from principal_check import checked, analyze, training_spans, ORDERS
from principal_returns import occurrences


def roles(count, changed=False):
    return ['Chorus']+[f'Verse {n}' for n in range(1,count-int(changed))]+(['Final Chorus'] if changed else [])


def inventory(count, changed=False, first=None):
    fields=[]
    for i,label in enumerate(roles(count,changed)):
        lines=['line']*4
        if first and i==0:
            lines[0]=json.dumps(first)
        fields.append(json.dumps(f'[{label}]\n')+' '+r' "\n" '.join(lines))
    return 'root ::= '+r' "\n\n" '.join(fields)+'\n'+r'''line ::= [^\n\r\t \[\]] [^\n\r\[\]]*
'''


def strip_roles(text, count, changed=False):
    parts=text.strip().split('\n\n')
    lines=[]
    for block,role in zip(parts,roles(count,changed),strict=True):
        head,*body=block.splitlines()
        if head!='['+role+']' or len(body)!=4 or not all(s.strip() for s in body):
            raise ValueError('role or line mismatch')
        lines.append('\n'.join(body))
    return '\n\n'.join(lines)


def task(j,count,changed=False,first=None):
    note=j['prompt'].split('\nStudio plan:')[0]
    direction=('Session assignment: supply only the distinct four-line parts of this song. '
               'Use the indicated labels. Each verse must add new words and events. '
               'Playback order and repeated parts are handled separately. Parts needed: '+', '.join(roles(count,changed))+'.')
    return dict(j,prompt=note+'\n'+direction,grammar=inventory(count,changed,first))


def role_jobs():
    return [task(j,max(ORDERS[j['case']])+1,j['case']==4,'I saved you the window' if j['case']==3 else None)
            for j in pilot() if j['case'] in ORDERS]


def assess(root):
    rows=checked(root/'principal-roles-01',role_jobs())
    corpus,_=training_spans(root)
    results=[]
    for r in rows:
        i=r['job']['case']
        try:
            text=strip_roles(r['text'],max(ORDERS[i])+1,i==4)
        except ValueError:
            text=''
        result=analyze(dict(r,text=text),corpus)
        if len(occurrences(text))!=1:
            result['issues'].append('hidden return')
        results.append(result)
        print(result['arm'],i,result['seconds'],result['words'],result['issues'])
    return results


if __name__=='__main__':
    os.umask(0o077)
    root=Path(sys.argv[1]).resolve()
    if '--run' in sys.argv:
        run(root,'principal-roles-01',role_jobs())
    assess(root)
