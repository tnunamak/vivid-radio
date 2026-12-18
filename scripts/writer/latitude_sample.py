"""First-seed forward comparison, no automatic promotion."""
from collections import Counter
import json
import os
from pathlib import Path
import sys

from audition_adapter import convert_snapshot
from ballots import spans
from latitude import ARMS, N, read, save, sha, target
from principal import SYSTEM
from principal_main import jobs, checked
from principal_report import metrics
from principal_audit import interval
from sample_scaling import sample

LABELS=['prior-3407', *ARMS]


def selected():
    rows=sorted((r for r in jobs() if r['arm']=='base' and not r['planned'] and r['seed']%2==0),
                key=lambda j:j['case'])
    if [r['case'] for r in rows]!=list(range(48)):
        raise ValueError('Missing comparison')
    return rows


def checkpoint(root,label):
    dest=root/'latitude-01'
    folder=root/'breadth-01/first' if label=='prior-3407' else dest/label
    receipt=read(folder/'receipt.json')
    snapshot=folder/f'step-{N}'
    if label!='prior-3407' and receipt['plan']!=sha(dest/'plan.json'):
        raise ValueError('Wrong training plan')
    if receipt['steps']!=N or receipt['digest']!=sha(snapshot/'adapter_model.safetensors'):
        raise ValueError('Checkpoint mismatch')
    out=snapshot/'audition.gguf'
    if not out.exists():
        convert_snapshot(root,snapshot)
    return out


def summarize(rows):
    opened=rows[:12]
    return dict(passes=sum(r['pass_all'] for r in rows[12:]),
                groups=[sum(r['pass_all'] for r in rows[i:i+12]) for i in [12,24,36]],
                open_fail=sum(not r['valid'] for r in opened),
                repeats=sum(n-1 for n in Counter(r['opening'] for r in opened if r['opening']).values()),
                flags=sum(r['overlap'] for r in rows))


def decision(scores):
    stats={a:summarize(rows) for a,rows in scores.items()}
    passed=True
    for ref in ('prior','base'):
        pairs=[]
        for seed in ('3407','7229'):
            a='mixed-'+seed
            b='base' if ref=='base' else 'prior-'+seed
            gain=stats[a]['passes']-stats[b]['passes']
            passed &= gain>0 and all(stats[a][k]<=stats[b][k] for k in ['open_fail','repeats','flags'])
            pairs.append([x['pass_all']-y['pass_all'] for x,y in zip(scores[a][12:],scores[b][12:])])
        delta=interval([(a+b)/2 for a,b in zip(*pairs)])
        print('mixed versus',ref,'paired counts',*[sum(p) for p in pairs],'mean and interval',delta)
        passed &= sum(map(sum,pairs))>=8
    return stats,passed


def study(root):
    from tokenizers import Tokenizer
    folder=root/'latitude-01'
    dest=folder/'samples'
    dest.mkdir(exist_ok=True,mode=0o700)
    if sha(folder/'prior.json')!=read(folder/'plan.json')['prior']:
        raise ValueError('Wrong corpus')
    tok=Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    corpus=set()
    for r in read(folder/'prior.json'):
        corpus.update(spans(tok.decode(target(r),skip_special_tokens=True)))
    spec=selected()
    prompts=[(j['prompt'],j['seed']) for j in spec]
    base=checked(root/'principal-main-01',jobs())
    rows={r['job']['case']:r for r in base if r['job'] in spec}
    scores={'base':[metrics(rows[i],corpus) for i in range(48)]}
    plan=dict(requests=spec,system=SYSTEM,training=sha(folder/'plan.json'),
              sampler=sha(Path(__file__).with_name('sample_scaling.py')),script=sha(Path(__file__)),
              binary=sha(Path.home()/'applications/llamacpp-b12973-qwen4-kernels/bin/llama-server'),
              adapters={label:sha(checkpoint(root,label)) for label in LABELS})
    if not (dest/'plan.json').exists():
        save(dest/'plan.json',plan)
    if read(dest/'plan.json')!=plan:
        raise ValueError('Inputs changed')
    for label in LABELS:
        sample(root,dest,label,checkpoint(root,label),prompts=prompts,system=SYSTEM)
        drafts=list(map(json.loads,(dest/(label+'.jsonl')).read_text().splitlines()))
        if [(d['prompt'],d['seed']) for d in drafts]!=prompts or any(
                d['digest']!=plan['adapters'][label] or d['arm']!=label for d in drafts):
            raise ValueError('Unpaired drafts')
        scores[label]=[metrics(dict(r,job=j,seconds=None,text=r['text'] or ''),corpus) for r,j in zip(drafts,spec)]
        print(label,summarize(scores[label]),flush=True)
    stats,passed=decision(scores)
    print('base',stats['base'],'advance to fresh confirmation',passed)


if __name__=='__main__':
    os.umask(0o077)
    study(Path(sys.argv[1]).resolve())
