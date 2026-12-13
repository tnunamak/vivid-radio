// Build a private, offline A/B session from matched renders. No network calls.
const fs = require("node:fs");
const path = require("node:path");
const { randomInt, createHash } = require("node:crypto");
const root = process.argv[2] || "runtime/takes";
const get = (name) => fs.readFileSync(path.join(root, name));
const pairs = JSON.parse(get("arrangements.json")).map(({ title, lyrics, tags }, i) => {
  const tracks = ["ace-music-v1-flash", "yue2-song"].map((model) => {
    const audio = get(i + "-" + model + ".mp3");
    return {
      model,
      recording: createHash("sha256").update(audio).digest("hex"),
      src: audio.toString("base64"),
    };
  });
  if (randomInt(2)) tracks.reverse();
  return { title, lyrics, tags, tracks };
});
const html = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Jellyfish Jam · Listening room</title>
<style>
*{box-sizing:border-box}body{color:#fff0dc;background:#080f20 radial-gradient(ellipse at 75% 0,#47233a,transparent 50%) fixed;font:16px/1.55 system-ui;margin:0}
main{max-width:650px;margin:5vh auto;padding:0 24px 10vh}h1{font:normal clamp(38px,7vw,62px)/1 Georgia,serif;letter-spacing:-.045em;margin:.3em 0}i,small{color:#ffb98a}small{font:12px monospace;letter-spacing:.17em}
p{color:#d0cdd5}section{border-top:1px solid #ffffff30;margin:32px 0;padding-top:24px}h2{font:normal 29px Georgia;letter-spacing:-.025em;margin:8px 0 20px}
button,textarea{border:1px solid #ffffff40;color:inherit;font:inherit;background:#ffffff08;border-radius:40px;cursor:pointer;padding:11px 18px}button[aria-pressed=true],#save{background:#fff0dc;color:#101121}
audio{width:100%;margin:15px 0 8px}textarea{display:block;width:100%;border-radius:12px;padding:14px;margin:15px 0;cursor:text}textarea::placeholder{color:#c4bcc2}
nav{display:flex;gap:8px;flex-wrap:wrap}nav button{flex:1;white-space:nowrap}summary{cursor:pointer;color:#ffcaa1}pre{white-space:pre-wrap;font:inherit}
</style><main><small>JELLYFISH JAM &nbsp; / &nbsp; 01</small>
<h1>The listening <i>room</i></h1>
<p>Two songs. Two performances of each. Switch takes at any point to hear the same elapsed time, or start each from the beginning. The musicians may phrase things differently.</p>
<div id="list"></div>
<button id="save">Save my picks ↓</button>
<p>Private to this page. Save before closing to keep your notes.</p></main>
<script>
const pairs=${JSON.stringify(pairs).replaceAll("<", "\\u003c")};
const votes=[];
for(const [n,pair] of pairs.entries()){
  const el=document.createElement('section');
  el.innerHTML='<small>0'+(n+1)+' &nbsp; / &nbsp; '+(pair.lyrics==='[Instrumental]'?'INSTRUMENTAL':'VOCAL')+'</small><h2></h2><nav><button aria-pressed="true">Take A</button><button aria-pressed="false">Take B</button></nav><audio controls preload="metadata"></audio><p>Which would you play again?</p><nav><button>A</button><button>B</button><button>Both</button><button>Neither</button></nav><textarea rows="2" placeholder="What stayed with you?" aria-label="Listening notes"></textarea><details><summary>Reveal performances and writing brief</summary><pre></pre></details>';
  document.getElementById('list').append(el);
  el.querySelector('h2').textContent=pair.title;
  const audio=el.querySelector('audio'),buttons=el.querySelectorAll('button');
  const vote={title:pair.title,takes:pair.tracks.map(({model,recording})=>({model,recording})),choice:null,notes:"",revealedBeforeChoice:false};
  votes.push(vote);
  const sources=pair.tracks.map(t=>'data:audio/mpeg;base64,'+t.src);
  audio.src=sources[0];
  audio.onplay=()=>document.querySelectorAll('audio').forEach(other=>{if(other!==audio)other.pause()});
  let active=0;
  for(let i=0;i<2;i++)buttons[i].onclick=()=>{
    const t=audio.currentTime;
    if(active!==i){
      active=i;
      audio.src=sources[i];
      audio.currentTime=t;
      for(let j=0;j<2;j++)buttons[j].setAttribute('aria-pressed',String(j===i));
    }
    audio.play().catch(()=>{});
  };
  for(let i=2;i<6;i++)buttons[i].onclick=()=>{
    vote.choice=buttons[i].textContent;
    for(let j=2;j<6;j++)buttons[j].setAttribute('aria-pressed',String(j===i));
  };
  el.querySelector('textarea').oninput=e=>vote.notes=e.target.value;
  el.querySelector('details').ontoggle=e=>{if(e.target.open&&!vote.choice)vote.revealedBeforeChoice=true};
  el.querySelector('pre').textContent='A · '+pair.tracks[0].model+'\\nB · '+pair.tracks[1].model+'\\n\\n'+pair.tags+'\\n\\n'+pair.lyrics;
}
document.getElementById('save').onclick=()=>{
  const a=document.createElement('a');a.download='jellyfish-picks.json';
  a.href=URL.createObjectURL(new Blob([JSON.stringify(votes,null,2)],{type:"application/json"}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
</script></html>`;
fs.writeFileSync(path.join(root, "Listen.html"), html);
