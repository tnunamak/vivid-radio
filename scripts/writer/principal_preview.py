"""Selected development pair, first seed. No production editor or station changes."""
from pathlib import Path
import os
import sys
from principal_check import assemble, groups, checked, ORDERS
from principal_roles import role_jobs, strip_roles
from principal_audio import stamp, render, sha, training_spans, spans
from breadth_audio import tagged


def record(root):
    source=root/'principal-roles-01'
    dest=root/'principal-preview-01'
    drafts=dest/'drafts'
    drafts.mkdir(parents=True,exist_ok=True,mode=0o700)
    (dest/'takes').mkdir(exist_ok=True,mode=0o700)
    rows=checked(source,role_jobs())
    corpus,_=training_spans(root)
    stamp(drafts/'plan.json',dict(source=sha(source/'drafts.jsonl'),script=sha(Path(__file__))))
    def payload(row,arm,i,digest):
        text=strip_roles(row['text'],4)
        if row['job']['arm']!=arm or digest!=arm or row['finish']!='stop' or spans(text)&corpus:
            raise ValueError('Invalid preview')
        lyric=tagged(assemble(groups(text),ORDERS[7]))
        return dict(model='ace-music-v1-flash',seed=70472,duration=180,
                    tags='Stomping electric blues, gritty baritone singing in English, a small room with a loud band. A shuffling 112 BPM beat, foot stomps in unison, dirty slide guitar answers the vocal, piano rolls and a rowdy group chorus.',
                    lyrics=lyric+'\n\n[End]')
    for r in rows[4:6]:
        j=r['job']
        if (j['case'],j['seed'])!=(7,83154):
            raise ValueError('Unexpected case')
        arm=j['arm']
        stamp(drafts/(arm+'.json'),dict(plan=sha(drafts/'plan.json'),adapter=arm))
        render(dest,arm,7,dict(r,prompt=j['prompt']),make_request=payload,titles={7:['Wash Day']})


if __name__=='__main__':
    os.umask(0o077)
    record(Path(sys.argv[1]).resolve())
