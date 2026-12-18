// Export the two mini-stations without a server, remote fonts or analytics.
const fs=require('node:fs'), path=require('node:path');
const {prepare,evidence}=require('../eval/audio.cjs');
const root=process.argv[2];
const rows=[];
for (const set of ['drive-home-03','drive-home-04']) {
  const dir=path.join(root,set);
  const read=name=>fs.readFileSync(path.join(dir,name),'utf8');
  const accepted=fs.readdirSync(dir).filter(f=>/^attempt\d+\.json$/.test(f)).sort()
    .map(f=>JSON.parse(read(f))).filter(r=>r.song);
  if(accepted.length!==3) throw Error('Incomplete set');
  accepted.forEach(({note,index,song},i)=>{
    const request=JSON.parse(read(index+'.json'));
    if(index!==i+1||song.caption!==request.tags||song.lyrics!==request.lyrics||
       (rows[i] && (rows[i].note!==note||rows[i].route!==song.route||rows[i].seed!==request.seed)))
      throw Error('Unmatched songs');
    rows.push({note,route:song.route,seed:request.seed,turn:song.turn,title:song.title,
      words:song.lyrics, file:path.join(dir,index+'.flac'),caption:song.caption,
      match:evidence(song.lyrics,read(index+'.asr'))});
  });
}
const masters=prepare(rows.map(r=>r.file));
if(new Set(masters.map(m=>m.stats.pcm)).size!==6)throw Error('Duplicate audio');
const tracks=rows.map((r,i)=>{
  const {mp3,stats}=masters[i];
  console.log(r.title,stats.duration,stats.lufs,stats.peak,stats.longestQuietSeconds,r.match?.orderedCoverage);
  return {name:r.title,turn:r.turn,words:r.words,caption:r.caption,audio:mp3.toString('base64')};
});
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><title>The drive home • Jellyfish Jam</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box}body{background:#101626;color:#fcf1de;margin:0;font:17px/1.48 system-ui}
main{max-width:680px;padding:5vh 5vw;margin:auto}header,small{font:12px monospace;letter-spacing:.12em;color:#9ce5d7}
h1{font:normal clamp(36px,7vw,64px)/1.05 Georgia;margin:22px 0 10px}p{color:#ced3df}
nav{display:flex;gap:8px;margin:24px 0}button{cursor:pointer;font:inherit;color:inherit;border:0;min-height:48px;background:none}
nav button{flex:1;border:1px solid #566277;border-radius:25px;font-size:15px}nav [aria-pressed=true]{background:#fcf1de;color:#101626}
section button{display:block;text-align:left;padding:12px 0;width:100%;border-top:1px solid #394454;font:23px Georgia}
section small{display:block;margin-top:6px;letter-spacing:.04em}section [aria-pressed=true]{color:#ffad87}
audio{width:100%;margin:16px 0}details{margin:12px 0}summary{cursor:pointer}pre{white-space:pre-wrap;font:18px/1.5 Georgia}footer{font-size:14px;color:#a7b1c6}
</style><main><header>JELLYFISH JAM　/　PRIVATE SESSION</header><h1>The drive home</h1><p id="note"></p>
<nav aria-label="Station"><button>Closer to the story</button><button>Follow the feeling</button></nav>
<section aria-label="Track"></section><audio controls preload="metadata"></audio>
<details><summary>Written lyrics</summary><pre></pre></details><details><summary>Recording direction</summary><p id="direction"></p></details>
<footer>Each station plays three original songs in order. Both use the same musical directions. The second writer brief keeps the conflicting feelings and leaves out the engagement. The two sets share recording seeds. The performances can differ throughout.</footer>
</main><script>
const tracks=${JSON.stringify(tracks).replace(/</g,'\\u003c')};
const el=s=>document.querySelector(s), audio=el('audio');
el('#note').textContent=${JSON.stringify(rows[0].note).replace(/</g,'\\u003c')};
let current=0;
const sets=[...document.querySelectorAll('nav button')];
const buttons=[0,1,2].map(i=>{
 const b=document.createElement('button');el('section').append(b);
 b.onclick=()=>select(current-current%3+i,true);return b;
});
function select(n,play){
 current=n;const t=tracks[n],offset=n-n%3;
 sets.forEach((b,i)=>b.setAttribute('aria-pressed',String(i*3===offset)));
 buttons.forEach((b,i)=>{
  const item=tracks[offset+i];b.textContent=(i+1)+'　'+item.name;
  const tag=document.createElement('small');tag.textContent=item.turn;b.append(tag);
  b.setAttribute('aria-pressed',String(n===offset+i));
 });
 el('pre').textContent=t.words;el('#direction').textContent=t.caption;
 audio.src='data:audio/mpeg;base64,'+t.audio;
 if(play)audio.play().catch(()=>{});
}
sets.forEach((b,i)=>b.onclick=()=>select(i*3+current%3,!audio.paused));
audio.onended=()=>{if(current%3<2)select(current+1,true)};
select(0,false);
</script></html>`;
fs.writeFileSync(path.join(root,'drive-home-04','Listen.html'),html,{flag:'wx',mode:0o600});
