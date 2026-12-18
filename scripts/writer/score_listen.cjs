// Offline, no network. Each comparison has one common loudness target.
const fs = require('node:fs');
const {join} = require('node:path');
const {prepare} = require('../eval/audio.cjs');
const dir = join(process.argv[2], 'score-rewrite-01');
const rows = JSON.parse(fs.readFileSync(join(dir, 'result.json')));
const names = ['Summer rain', 'Strut', 'Engagement party', 'Sleepwalker', 'Family chat', 'Leaving the coast'];
const tracks = rows.map((row,i) => {
  const arms = ['original','reuse','fresh'];
  const takes = prepare(arms.map(arm => join(dir,String(i),arm+'.flac')));
  if (Math.max(...takes.map(t=>t.stats.lufs))-Math.min(...takes.map(t=>t.stats.lufs)) > .6)
    throw Error('Level mismatch '+i);
  return {name:names[i],before:row.before,after:row.after,line:row.line,
    audio:takes.map(t=>t.mp3.toString('base64'))};
});
const html = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>One line • Jellyfish Jam</title>
<style>
*{box-sizing:border-box}body{background:#101b27;color:#f8f2e4;margin:0;font:16px/1.55 system-ui}
main{max-width:730px;margin:6vh auto;padding:0 5vw 5vh}header,small{font:12px/1.65 ui-monospace,monospace;letter-spacing:.09em;color:#7ed9cb}
h1,p{margin:.55em 0}h1{font:normal clamp(38px,6vw,60px)/1.08 Georgia}nav,section{display:flex;gap:6px;flex-wrap:wrap;margin:18px 0}
button{border:1px solid #45505c;background:none;color:inherit;font:inherit;padding:10px 14px;cursor:pointer;border-radius:25px}
button[aria-pressed=true]{background:#f8f2e4;color:#101b27}button:focus-visible{outline:3px solid coral}
section button{font-size:14px;flex:1}audio{width:100%;margin:6px 0}article{min-height:9em;padding:18px 0;border-top:1px solid #3a4551}
article p{font:normal 24px/1.3 Georgia;color:#9aaaba}article p.active{color:#ffae82}footer{color:#a4bac4;font-size:14px}
</style><main><header>JELLYFISH JAM  /  WRITING ROOM</header><h1>One line changed.</h1>
<p>Switch takes as the song plays. Listen for what else changes with the words.</p>
<nav aria-label="Song"></nav><article><small></small><p></p><p></p></article>
<section aria-label="Take"></section><audio controls></audio>
<footer>Each original is eight lines from the studio. A local writer chose and replaced one line. The two edits share words, musical plan and seed. One reuses the original score, the other composes again. All three are full performances, so timestamps may drift. Volume is matched within each song.</footer>
</main><script>
const songs=${JSON.stringify(tracks).replace(/</g,'\\u003c')};
const get=s=>document.querySelector(s), player=get('audio');
let song=0,take=0;
function buttons(tag,labels,action){
  labels.forEach((s,i)=>{const b=document.createElement('button'); b.textContent=s;b.onclick=()=>action(i);get(tag).append(b)});
}
function mark(tag,i){[...get(tag).children].forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)))}
function play(i,t){
  const seek=song===i?player.currentTime:0, running=!player.paused;
  song=i;take=t;const d=songs[i];mark('nav',i);mark('section',t);
  get('small').textContent='LINE '+d.line+'  /  ORIGINAL AND REVISION';
  const lines=document.querySelectorAll('article p');
  [d.before,d.after].forEach((text,j)=>{lines[j].textContent=text;lines[j].classList.toggle('active',j===Number(t>0))});
  player.onloadedmetadata=()=>{player.currentTime=Math.min(seek,Math.max(0,player.duration-.1))};
  player.src='data:audio/mpeg;base64,'+d.audio[t];
  if(running)player.play().catch(()=>{});
}
buttons('nav',songs.map(s=>s.name),i=>play(i,0));
buttons('section',['Original','Edit · same score','Edit · new score'],t=>play(song,t));
play(0,0);
</script></html>`;
fs.writeFileSync(join(dir,'Listen.html'),html,{flag:'wx',mode:0o600});
