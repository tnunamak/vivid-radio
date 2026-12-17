"""Matched within-artist pilot. Read frozen private records, never change station state."""
from collections import defaultdict
import json
import os
from pathlib import Path
import random
from statistics import median
import sys

from curate import digest
from scaling import sparse, SYSTEM
from screen_trial import save
from select_songs import read, RUBRIC, acceptable
from train import check, sha, load_model, optimize
from validate import validation

SEED = 3407
SIZE = 512
ARMS = ('random','reach','context')


def choose(rows, size=SIZE):
    artists = defaultdict(list)
    for r in rows:
        if r['split'] != 'train' or not r['artist']:
            raise ValueError('Invalid training partition')
        artists[r['artist']].append(r)
    rng = random.Random(SEED)
    pairs = []
    for artist in sorted(artists):
        songs = sorted(artists[artist],key=lambda x:x['id'])
        best = max(s['listeners'] for s in songs)
        if best == songs[0]['listeners'] and all(s['listeners']==best for s in songs):
            continue
        high = rng.choice([s for s in songs if s['listeners']==best])
        pairs.append((rng.choice(songs),high))
    if len(pairs)<size:
        raise ValueError('Insufficient artists')
    return rng.sample(pairs,size)


def prepare(root):
    from transformers import AutoTokenizer
    folder = root/'reach-01'
    folder.mkdir(mode=0o700,exist_ok=True)
    tok = AutoTokenizer.from_pretrained(str(root/'tokenizer'),local_files_only=True)
    source = root/'pool.jsonl'
    if sha(source)!=json.loads((root/'coverage-01/plan.json').read_text())['files'][source.name]:
        raise ValueError('Changed pool')
    excluded = {r['artist'] for r,_ in validation(root)}
    rows = []
    for r in read(source):
        if r['artist'] in excluded:
            raise ValueError('Artist leakage')
        name = str(r['id'])+'.json'
        p = root/'screen'/name
        if not p.exists():
            p = root/'coverage-01/screen'/name
        if not p.exists():
            continue
        rec = json.loads(p.read_text())
        a = rec['assessment']
        text = tok.decode([x for x in r['labels'] if x>=0],skip_special_tokens=True).strip()
        if rec['id']!=r['id'] or rec['key']!=digest(RUBRIC+text+r['brief']):
            raise ValueError('Stale reverse brief')
        if a['broken'] or not acceptable(a['brief'],text,r['title'],r['credit']) or len(rec['labels'])>1024:
            continue
        rows.append(dict(r,context=a['brief']))
    pairs = choose(rows)
    plan = dict(seed=SEED,pool=sha(source),script=sha(Path(__file__)),eligible=len(rows),arms={})
    print('eligible',len(rows),'same song',sum(a['id']==b['id'] for a,b in pairs))
    for arm in ARMS:
        data = []
        for a,b in pairs:
            r = a if arm=='random' else b
            encoded = sparse(tok,r,r['context'] if arm=='context' else '')
            data.append({k:encoded[k] for k in ('id','artist','listeners','input_ids','labels')})
        dest = folder/(arm+'.json')
        if not dest.exists():
            save(dest,data)
        if json.loads(dest.read_text())!=data:
            raise ValueError('Changed inputs')
        n = sum(sum(t>=0 for t in r['labels']) for r in data)
        plan['arms'][arm] = dict(digest=sha(dest),targets=n,reach=median(r['listeners'] for r in data))
        print(arm,plan['arms'][arm])
    if abs(plan['arms']['random']['targets']/plan['arms']['reach']['targets']-1)>.05:
        raise ValueError('Unbalanced target budget')
    if not (folder/'plan.json').exists():
        save(folder/'plan.json',plan)
    if json.loads((folder/'plan.json').read_text())!=plan:
        raise ValueError('Different study')


def train(root):
    if os.environ.get('CUDA_VISIBLE_DEVICES')!='1':
        raise ValueError('Reserve GPU 1')
    folder = root/'reach-01'
    plan = json.loads((folder/'plan.json').read_text())
    if plan['script']!=sha(Path(__file__)):
        raise ValueError('Changed study')
    check(root)
    model,_,_ = load_model(root,SEED)
    import torch
    params = {k:p for k,p in model.named_parameters() if p.requires_grad}
    initial = {k:p.detach().cpu().clone() for k,p in params.items()}
    for arm in ARMS:
        source = folder/(arm+'.json')
        if sha(source)!=plan['arms'][arm]['digest']:
            raise ValueError('Changed examples')
        dest = folder/arm
        dest.mkdir(mode=0o700)
        with torch.no_grad():
            for k,p in params.items():
                p.copy_(initial[k])
                if not p.equal(initial[k].to(p)):
                    raise ValueError('Reset failed')
        torch.manual_seed(SEED)
        result = optimize(model,json.loads(source.read_text()),dest,'cuda',
                          deadline=int(os.environ['WRITER_DEADLINE']),marks={SIZE})
        if result['reason']!='exhausted' or result['steps']!=SIZE:
            raise RuntimeError(result)
        result['digest'] = sha(dest/f'step-{SIZE}/adapter_model.safetensors')
        save(dest/'complete.json',result)
        print(arm,result,flush=True)


if __name__=='__main__':
    os.umask(0o077)
    os.environ.update(HF_HUB_OFFLINE='1',UNSLOTH_DISABLE_STATISTICS='1',WANDB_DISABLED='true',TOKENIZERS_PARALLELISM='false')
    {'prepare':prepare,'train':train}[sys.argv[2]](Path(sys.argv[1]).resolve())
