"""Refresh a private, file:// friendly listening and reading room during sampling."""
import html
import json
import os
from pathlib import Path
import subprocess
import sys
import time

from breadth import read, sha
from range_sample import JOBS, WRITERS, verify

esc = html.escape


def take(folder, i, arm):
    base = folder/'takes'/f'{i}-{arm}'
    if not base.with_suffix('.asr').exists():
        return ''
    audio = base.with_suffix('.flac')
    stamp = read(base.with_suffix('.receipt'))
    if stamp['file']!=sha(audio) or stamp['request']!=sha(base.with_suffix('.json')):
        raise ValueError('Recording changed')
    output = folder/(base.name+'-'+stamp['file'][:12]+'.mp3')
    if not output.exists():
        tmp = output.with_suffix('.part.mp3')
        subprocess.run(['ffmpeg','-nostdin','-v','error','-xerror','-y','-i',str(audio),
                        '-vn','-map_metadata','-1','-b:a','224k',str(tmp)],check=True)
        tmp.replace(output)
    return f'<audio controls preload="none" src="{output.name}"></audio>'


def publish(folder):
    rows = {arm:verify(folder/'drafts',arm,partial=True)
            if (folder/'drafts'/(arm+'.jsonl')).exists() else [] for arm in WRITERS}
    count = sum(map(len,rows.values()))
    body = []
    recordings = 0
    for i,(prompt,_) in enumerate(JOBS):
        if not any(i<len(batch) for batch in rows.values()):
            continue
        parts = []
        for arm,name in [('guided','New training'),('prior','Previous training')]:
            if i>=len(rows[arm]):
                parts.append(f'<article><b>{name}</b><p>Waiting for this draft</p></article>')
                continue
            row = rows[arm][i]
            player = take(folder,i,arm)
            recordings += int(bool(player))
            status = '' if row['finish']=='stop' else '<p>Incomplete draft</p>'
            parts.append(f'<article><b>{name}</b>{player}{status}<pre>{esc(row["text"] or "")}</pre></article>')
        body.append(f'<details id="s{i}"><summary>{i+1:02}　{esc(prompt)}</summary><section>{"".join(parts)}</section></details>')
    page = """<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Listening room · Jellyfish Jam</title><style>
body{background:#15141c;color:#f8eddb;width:min(1120px,92vw);margin:6vh auto;font:16px/1.5 system-ui;color-scheme:dark}
h1{font:italic 48px Georgia;margin:.4em 0}b,small{color:#ffc383;font:13px monospace;text-transform:uppercase;letter-spacing:.09em}
summary{cursor:pointer;padding:18px 0}details{border-top:1px solid #fff3}details[open] summary{color:#ffc383}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(360px,100%),1fr));gap:4% 30px;padding-bottom:40px}
article{min-width:0}audio{display:block;width:100%;margin:16px 0}pre{font:20px/1.5 Georgia;white-space:pre-wrap;overflow-wrap:anywhere}
p{color:#bbb7c8}a{color:#ffc383;margin-right:1em}nav{margin-bottom:25px}</style>
<small>Jellyfish Jam　/　Private studio</small><h1>Listening room</h1>"""
    if (folder/'Dashboard.html').is_file():
        page += '<nav><a href="Dashboard.html">Training dashboard ↗</a></nav>'
    page += f'<b>{count} of 152 drafts　·　{recordings} of 8 recordings</b>'
    page += '<p>Refresh for new arrivals. Choose a title to read both first drafts. The four featured requests also have audio. Playback levels here are raw.</p>'
    page += '<nav>'+''.join(f'<a href="#s{i}">{label}</a>' for i,label in [(0,'Disco · unfolding'),(1,'Disco · refrain'),(4,'Breakfast · unfolding'),(5,'Breakfast · refrain')])+'</nav>'
    if (folder/'concrete/disco/Refrain.mp3').exists():
        from range_concrete import INDICES, REQUESTS, run
        run(folder.parent,False)
        drafts = {arm:list(map(json.loads,(folder/'concrete'/(arm+'.jsonl')).read_text().splitlines())) for arm in WRITERS}
        page += '<details id="follow"><summary>Follow-up · More specific directions · 48 drafts and two recordings</summary>'
        page += '<p>Same subjects and seeds. Open a request to compare the writers. The first two include new recordings by the previous writer. The original requests are below this section.</p>'
        for j,(note,_) in enumerate(REQUESTS):
            page += f'<details><summary>{INDICES[j]+1:02}　{esc(note)}</summary><section>'
            for arm,name in [('guided','New training'),('prior','Previous training')]:
                page += f'<article><b>{name}</b>'
                if j<2 and arm=='prior':
                    track = ('Unfolding','Refrain')[j]
                    page += f'<audio controls preload="none" src="concrete/disco/{track}.mp3"></audio>'
                page += '<pre>'+esc(drafts[arm][j]['text'] or '')+'</pre></article>'
            page += '</section></details>'
        page += '</details>'
    page += ''.join(body)+"""<script>
function show(){const d=document.getElementById(location.hash.slice(1)||'s0');if(d){d.open=true;if(location.hash)d.scrollIntoView()}}
show();window.onhashchange=show;
document.addEventListener('play',e=>document.querySelectorAll('audio').forEach(a=>{if(a!==e.target)a.pause()}),true)
</script></html>"""
    tmp = folder/'Peek.part'
    tmp.write_text(page)
    tmp.replace(folder/'Peek.html')
    return count,recordings


if __name__=='__main__':
    os.umask(0o077)
    folder = Path(sys.argv[1]).resolve()/'range-01'
    for _ in range(240 if '--follow' in sys.argv else 1):
        counts = publish(folder)
        print(counts,flush=True)
        if counts==(152,8) or '--follow' not in sys.argv:
            break
        time.sleep(40)
