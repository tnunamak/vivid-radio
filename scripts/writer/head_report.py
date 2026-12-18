"""Inspect only matched, completed first draws. Never expose training texts."""
import json
import os
from pathlib import Path
import sys
from tokenizers import Tokenizer
from latitude_sample import selected, read, sha, target, spans, checked, jobs, metrics, LABELS, SYSTEM
from principal_main import tokens

PAGE = """<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1">
<title>Jellyfish Jam · Songwriter checks</title>
<style>body{background:#091824;color:#e6f5ee;font:18px/1.5 Georgia;margin:5vw}small,label,select{font:14px/1.7 system-ui;color:#9cdbd2}select{background:#143041;padding:.6em;max-width:100%}main{display:grid;gap:2em;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))}pre{white-space:pre-wrap;font:inherit}h1{font-weight:400}h2{font:18px system-ui;color:#ffab90}article{border-top:1px solid #416477}</style>
<small>JELLYFISH JAM / PRIVATE FIRST DRAFTS</small><h1>Same request, same seed</h1>
<label>Compare a request <select id=pick></select></label><p id=promptText></p><main></main>
<script>
const rows=DATA;
const pick=document.querySelector('select');
rows.forEach(({name},i)=>pick.add(new Option(name,i)));
function show(){
 const row=rows[pick.selectedIndex];
 document.querySelector('#promptText').textContent=row.prompt;
 const main=document.querySelector('main');main.replaceChildren();
 for(const {name,text,note} of row.songs){
 const card=document.createElement('article');
 for(const [tag,value] of [['h2',name],['small',note],['pre',text]]){
 const el=document.createElement(tag);el.textContent=value;card.append(el)}
 main.append(card)}}
pick.onchange=show;if(rows.length)show();
</script></html>"""


def report(root):
    d=root/'latitude-01'
    out=root/'head-order-01'
    plan=read(out/'plan.json')
    spec=selected()
    original=read(d/'samples/plan.json')
    if (spec!=plan['jobs'] or original['requests']!=spec or SYSTEM!=plan['system']
            or SYSTEM!=original['system'] or sha(d/'prior.json')!=read(d/'plan.json')['prior']):
        raise ValueError('Inputs changed')
    tok=Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    corpus=set()
    for r in read(d/'prior.json'):
        corpus.update(spans(tok.decode(target(r),skip_special_tokens=True)))
    base={r['job']['case']:r for r in checked(root/'principal-main-01',jobs()) if r['job'] in spec}
    pages=[]
    for label in LABELS:
        path=out/(label+'.jsonl')
        if not path.exists(): continue
        fresh=list(map(json.loads,path.read_text().splitlines()))
        old=list(map(json.loads,(d/'samples'/(label+'.jsonl')).read_text().splitlines()))
        hashes=plan['exports'][label]
        if hashes!=[original['adapters'][label],sha(out/(label+'.gguf'))] or len(fresh)>len(plan['cases']):
            raise ValueError('Export changed')
        for i,new in zip(plan['cases'],fresh):
            j=spec[i]
            songs=[]
            for r,h in zip([base[i],old[i],new],[None,*hashes]):
                if h and (r['arm'],r['digest'],r['prompt'],r['seed'])!=(label,h,j['prompt'],j['seed']):
                    raise ValueError('Unmatched draw')
                text=r['text'] or ''
                m=metrics(dict(r,job=j,seconds=None,text=text),corpus)
                status='open' if m['pass_all'] is None else 'pass' if m['pass_all'] else 'miss'
                if not m['valid']: status='invalid'
                if m['overlap']: status+=' overlap'
                note=f"{status} · {m['words']} words · {len(set(tokens(text)))} distinct · {r['finish']}"
                songs.append(dict(name=['Base','Original export','Corrected export'][len(songs)],note=note,text=text))
            print(label,i,*[s['note'] for s in songs],sep=' | ')
            pages.append(dict(name=f"{label} · {i} · {j['prompt'][:38]}",prompt=j['prompt'],songs=songs))
    tmp=out/f'compare-{os.getpid()}.tmp'
    tmp.write_text(PAGE.replace('=DATA;', '='+json.dumps(pages).replace('<',r'\u003c')+';'))
    tmp.replace(out/'compare.html')


if __name__=='__main__':
    os.umask(0o077)
    report(Path(sys.argv[1]))
