"""Render a local text comparison. No remote fonts, scripts or media."""
from html import escape
import json
from pathlib import Path
import sys

from lyric_evidence import load,excerpt,compare
from curate import digest

STYLE = """body{max-width:1060px;margin:3em auto;padding:0 5%;background:#111f29;color:#fff3da;font:16px/1.6 system-ui}
h1,h2{font:normal 36px Georgia}h1{font-size:clamp(38px,6vw,65px);margin:16px 0}small,b,a{color:#86e2c6}
p{max-width:72ch;color:#c1cdd1}summary{padding:14px 0;cursor:pointer}details{border-top:1px solid #38505b}
section{display:grid;grid-template-columns:1fr 1fr;gap:20px}pre{white-space:pre-wrap;font:18px/1.55 Georgia;overflow-wrap:anywhere}
article{min-width:0}aside{padding:20px 0;color:#edbf82} @media(max-width:720px){section{grid-template-columns:1fr}body{margin:1em auto}}"""


def render(root):
    folder=root/'artist-01'
    report=json.loads((folder/'evidence.json').read_text())
    decisions=json.loads((folder/'review.json').read_text())
    songs={r['id']:r for r in load(root)}
    html=['<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
          '<title>Words &amp; phrasing · Jellyfish Jam</title><style>'+STYLE+'</style>',
          '<small>JELLYFISH JAM　 /　 PRIVATE STUDY 01</small><h1>Words &amp; phrasing</h1>',
          '<p>Compare the lines the writer learned with the words an artist or label printed. These descriptions sometimes skip repeats or backing vocals. A difference is a reason to listen, not proof of a mistake.</p>',
          '<p>Breaks count only where the two adjacent words match. The proposed briefs are synthetic and may inherit mistakes. No record in this study has been cleared for retraining.</p>']
    for r in sorted(report['songs'],key=lambda x:(x['status']!='opening','metrics' not in x,x['title'].lower())):
        song=songs[r['id']]
        if digest(song['text'])!=r['target']:
            raise ValueError('Target changed')
        opening=r['status']=='opening'
        name=escape(r['title']+' · '+r['credit'])
        html.append(('<details open>' if opening else '<details>')+f'<summary>{name}　<small>{escape(r["status"])}</small></summary>')
        if 'metrics' in r:
            ref,old=excerpt(song,decisions[str(r['id'])])
            m=compare(ref,old)
            if m!=r['metrics']:
                raise ValueError('Changed comparison')
            html.append(f'<a href="https://www.youtube.com/watch?v={escape(r["source"])}" rel="noreferrer">Published source ↗</a>')
            html.append(f'<aside>{m["merged"]} of {m["comparable"]} comparable published breaks missing from the training text · {m["edits"]} word edits</aside>')
            html.append(f'<section><article><b>Stored training lines</b><pre>{escape(old)}</pre></article><article><b>Published lines</b><pre>{escape(ref)}</pre></article></section>')
            if opening:
                html.append('<p>Only the opening is aligned here. Later sections remain unverified.</p>')
        if 'metrics' not in r:
            html.append('<p>No independently reviewed text for this edition. No corrections applied.</p>')
        if 'prototype' in r:
            html.append('<b>Input prototype · inferred from the old transcript</b><pre>'+escape(json.dumps(r['prototype'],ensure_ascii=False,indent=2))+'</pre>')
        html.append('</details>')
    return ''.join(html)+'</html>'


if __name__=='__main__':
    root=Path(sys.argv[1])
    body=render(root)
    with (root/'artist-01/index.html').open('x') as f:
        f.write(body)
