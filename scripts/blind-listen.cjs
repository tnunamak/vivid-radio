// Build a private, offline A/B session from matched renders. No network calls.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const root = process.argv[2] || "runtime/takes";
const get = (name) => fs.readFileSync(path.join(root, name));
const pairs = JSON.parse(get("arrangements.json")).map(({ title, lyrics, tags, takes }, i) => {
  const sources =
    takes ??
    ["ace-music-v1-flash", "yue2-song"].map((model) => ({ model, file: i + "-" + model + ".mp3" }));
  if (
    sources.length !== 2 ||
    !sources[0].model ||
    !sources[1].model ||
    sources[0].model === sources[1].model
  )
    throw Error("Expected two different takes for " + title);
  const tracks = sources.map(({ model, file, caption, words }) => {
    const audio = get(file);
    return {
      model,
      caption,
      words,
      recording: createHash("sha256").update(audio).digest("hex"),
      src: audio.toString("base64"),
    };
  });
  if (tracks[0].recording === tracks[1].recording) throw Error("Duplicate audio for " + title);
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
audio[hidden]{display:none}audio{width:100%;margin:15px 0 8px}textarea{display:block;width:100%;border-radius:12px;padding:14px;margin:15px 0;cursor:text}textarea::placeholder{color:#c4bcc2}
nav{display:flex;gap:8px;flex-wrap:wrap}nav button{flex:1;white-space:nowrap}summary{cursor:pointer;color:#ffcaa1}pre{white-space:pre-wrap;font:inherit}
</style><main><small>JELLYFISH JAM &nbsp; / &nbsp; 01</small>
<h1>The listening <i>room</i></h1>
<p>Two recordings per request. Each keeps its place. Choose what you’d play again before revealing the credits.</p>
<div id="list"></div>
<button id="save">Save my picks ↓</button>
<p>Private to this page. Save before closing to keep your notes.</p></main>
<script>
const pairs=${JSON.stringify(pairs).replaceAll("<", "\\u003c")};
// Randomize on each open, with each source first equally often (±1).
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
for(let i=pairs.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));
  [pairs[i],pairs[j]]=[pairs[j],pairs[i]];
}
const offset=Math.floor(random()*2);
const votes=[];
for(const [n,pair] of pairs.entries()){
  if((offset+n)%2)pair.tracks.reverse();
  const el=document.createElement('section');
  el.innerHTML='<small>0'+(n+1)+' &nbsp; / &nbsp; '+(pair.lyrics==='[Instrumental]'?'INSTRUMENTAL':'VOCAL')+'</small><h2></h2><nav><button aria-pressed="true">Take A</button><button aria-pressed="false">Take B</button></nav><audio controls preload="metadata"></audio><p>Which would you play again?</p><nav><button>A</button><button>B</button><button>Both</button><button>Neither</button></nav><textarea rows="2" placeholder="What stayed with you? Did you recognize either song?" aria-label="Listening notes"></textarea><details><summary>Reveal performances and writing brief</summary><pre></pre></details>';
  document.getElementById('list').append(el);
  el.querySelector('h2').textContent=pair.title;
  const first=el.querySelector('audio'),buttons=el.querySelectorAll('button');
  const players=[first,first.cloneNode()];
  players[1].hidden=true;
  first.after(players[1]);
  const vote={title:pair.title,takes:pair.tracks.map(({model,recording})=>({model,recording,secondsHeard:0,duration:null})),choice:null,notes:"",revealedBeforeChoice:false};
  votes.push(vote);
  players.forEach((audio,i)=>{
    const take=vote.takes[i];
    const measure=()=>{
      const ranges=audio.played;
      let seconds=0;
      for(let j=0;j<ranges.length;j++)seconds+=ranges.end(j)-ranges.start(j);
      take.secondsHeard=+seconds.toFixed(2);
      take.duration=Number.isFinite(audio.duration)?audio.duration:null;
    };
    audio.src='data:audio/mpeg;base64,'+pair.tracks[i].src;
    audio.onplay=()=>document.querySelectorAll('audio').forEach(other=>{if(other!==audio)other.pause()});
    audio.ontimeupdate=audio.onpause=audio.onloadedmetadata=measure;
    buttons[i].onclick=()=>{
      players.forEach((p,j)=>{p.hidden=i!==j;buttons[j].setAttribute('aria-pressed',String(i===j))});
      audio.play().catch(()=>{});
    };
  });
  for(let i=2;i<6;i++)buttons[i].onclick=()=>{
    if(vote.revealed)vote.revealedBeforeChoice=true;
    vote.choice=buttons[i].textContent;
    vote.heardAtChoice=vote.takes.map(t=>t.secondsHeard);
    for(let j=2;j<6;j++)buttons[j].setAttribute('aria-pressed',String(j===i));
  };
  el.querySelector('textarea').oninput=e=>vote.notes=e.target.value;
  el.querySelector('details').ontoggle=e=>{if(e.target.open){vote.revealedBeforeChoice ||= !vote.choice;vote.revealed=true}};
  el.querySelector('pre').textContent=pair.tracks.map((t,i)=>[i?'B':'A',t.model,t.caption,t.words].filter(Boolean).join('\\n')).concat([pair.tags,pair.lyrics]).filter(Boolean).join('\\n\\n');
}
document.getElementById('save').onclick=()=>{
  const a=document.createElement('a');a.download='jellyfish-picks.json';
  a.href=URL.createObjectURL(new Blob([JSON.stringify(votes,null,2)],{type:"application/json"}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
</script></html>`;
fs.writeFileSync(path.join(root, "Listen.html"), html);
