"""Local-only, no network. Show first attempts as they finish, without a ballot."""
import html
import json
import os
from pathlib import Path
import random
import sys
from principal_check import pilot, groups, assemble, ORDERS, sha
from principal import CASES

STYLE = """*{box-sizing:border-box}body{background:#0c1923;color:#eef4ee;font:17px/1.55 system-ui;margin:0 auto;max-width:1080px;padding:5vw 4vw}
h1,h2,pre{font-family:Georgia,serif;font-weight:400}h1{font-size:clamp(2.6rem,7vw,5.2rem);line-height:1.06;letter-spacing:-.045em;margin:.35em 0}
h2{font-size:1.8rem;line-height:1.2}small,summary,nav,a{color:#86e8cf}small{font:12px monospace;text-transform:uppercase;letter-spacing:.1em}
section{border-top:1px solid #36505d;margin-top:38px;padding:28px 0}
article{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:32px}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:1.15rem;margin:1em 0}
details{margin:16px 0}summary{cursor:pointer;padding:8px 0}p{color:#b1c6cb;max-width:62ch}b{color:#ffb785}
audio{width:100%;margin-top:16px}a{display:inline-block;padding:10px 16px 10px 0}"""
HEADER = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; media-src \'self\' file: data:"><style>'+STYLE+'</style>'
esc=html.escape


def publish(dest):
    spec=dest/'plan.json'
    manifest=sha(spec)
    if json.loads(spec.read_text())['jobs']!=pilot():
        raise ValueError('Unexpected jobs')
    rows=list(map(json.loads,(dest/'drafts.jsonl').read_text().splitlines()))
    if [r['job'] for r in rows]!=pilot()[:len(rows)] or any(r['manifest']!=manifest for r in rows):
        raise ValueError('Unexpected results')
    out=[HEADER,'<title>First takes · Jellyfish Jam</title><body><small>Jellyfish Jam &nbsp; / &nbsp; Private writing room</small><h1>First takes</h1>',
         f'<p>{len(rows)} of 32 drafts · Two writers, the same request. Read either side first. The reveal shows who wrote it and how long it took. No votes needed.</p>']
    for n in range(0,len(rows)-1,2):
        pair=rows[n:n+2]
        i=pair[0]['job']['case']
        random.Random(542+n).shuffle(pair)
        out.append(f'<section><small>Request {i+1:02} &nbsp; / &nbsp; Take {1+n//16}</small><h2>{esc(CASES[i][0])}</h2><article>')
        for label,r in zip('AB',pair):
            text=r['text']
            detail=''
            if i in ORDERS:
                try:
                    text=assemble(groups(text),ORDERS[i])
                    detail='<details><summary>Before chorus assembly</summary><pre>'+esc(r['text'])+'</pre></details>'
                except ValueError:
                    detail='<b>Could not assemble this draft. Original shown.</b>'
            arm='Base Qwen4' if r['job']['arm']=='base' else 'Qwen4 + Breadth'
            out.append(f'<div><small>Writer {label}</small><details><summary>Reveal writer</summary>{arm} · {r["seconds"]:.1f}s · {esc(r["finish"])}</details>{detail}<pre>{esc(text)}</pre></div>')
        out.append('</article></section>')
    tmp=dest/'Read.part'
    tmp.write_text(''.join(out)+'</body></html>')
    tmp.replace(dest/'Read.html')


if __name__=='__main__':
    os.umask(0o077)
    publish(Path(sys.argv[1])/'principal-01')
