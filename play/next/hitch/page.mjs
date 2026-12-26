import { STEP, tenth, clamp } from "../../kit/run.mjs";
import { createSound } from "../../kit/sound.mjs";
import { GAMES } from "../games.mjs";
import { start, step } from "./rules.mjs";
import { move, movement, refit } from "./motion.mjs";
import { paint } from "./paint.mjs";

const canvas=document.querySelector("canvas"), result=document.querySelector("#result");
const again=document.querySelector("#again"), score=document.querySelector("#score");
const soundButton=document.querySelector("#sound"), ask=new URLSearchParams(location.search);
const gl=canvas.getContext("webgl2",{alpha:false,antialias:true,depth:true,powerPreference:"low-power"});
const sound=createSound();
const deal=()=>Math.floor(Math.random()*2147483647);
const requested=ask.has("seed") && Number.isInteger(+ask.get("seed")) ? +ask.get("seed")|0 : deal();
let render, match, m, s, log, due, previous, debt, pointer, ended, scale, replaying;
let muted=ask.has("quiet"), lost=false, shown="", elapsed=0;

function resize() {
  const w=innerWidth||1,h=innerHeight||1;
  const density=Math.min(devicePixelRatio||1,2.5,Math.sqrt(1300000/(w*h)));
  canvas.width=Math.round(w*density); canvas.height=Math.round(h*density);
  scale=Math.min(w/400,h/590);
  if (m) refit(m,s,w,h);
}

function open(seed,tune={}) {
  match=GAMES.hitch.begin({start,step},seed,tune); s=match.s;
  m=movement(innerWidth,innerHeight); move(m,s,0);
  log=[]; due=[]; pointer=null; ended=0; previous=0; debt=0; shown=""; elapsed=0;
  sound.from({material:"water",music:{root:-3}});
}

function signs() {
  const ending=s.over && elapsed>=15;
  const key=s.score.join()+s.phase+ending;
  if(shown===key)return;
  shown=key;
  score.classList.toggle("live",s.score[0]+s.score[1]>0);
  score.setAttribute("aria-label",s.score[0]+" knots, "+s.score[1]+" catches");
  for(const [i,team] of [...score.children].entries()) {
    for(const [j,pearl] of [...team.children].entries()) pearl.classList.toggle("lit",j<s.score[i]);
  }
  result.textContent=ending ? (s.winner ? "Caught" : "Tied in knots")+"\nTap to play again" : "";
  result.classList.toggle("show",ending);
  again.classList.toggle("shine",s.over&&!ending);
}

function listen() {
  for(const {kind} of s.events) {
    const light=kind==="dive"||kind==="lift"||kind==="slip";
    sound.place(2*((light ? s.sun : s.animal.p[0]).x-m.x)/m.size);
    if (kind==="dive") sound.play("drop",1,.12);
    if (kind==="lift") sound.play("drop",6,.16);
    if (kind==="grab") sound.play("snap",.68);
    if (kind==="slip") sound.play("string",8,.74);
    if (kind==="strike") sound.play("swish",.72);
    if (kind==="thread") sound.play("string",3,.77);
    if (kind==="knot") sound.play("chord",[4,7,11,14],.17,.069);
    if (kind==="caught") sound.play("gulp",.8);
  }
}

function advance(audio) {
  match.step(due);
  move(m,s,STEP);
  if(audio && !muted && s.events.length) listen();
  if (s.over) ended=performance.now();
}

function frame(now) {
  requestAnimationFrame(frame);
  if(lost||document.hidden||replaying)return;
  const dt=previous ? clamp((now-previous)/1000,0,.1) : STEP;
  previous=now;
  if (log.length) elapsed+=dt;
  if(!log.length) move(m,s,dt);
  else if (!s.over) {
    debt+=dt;
    while(debt>=STEP&&!s.over) { advance(true); debt-=STEP; }
  } else m.time+=dt;
  signs();
  render(m,s);
}

function send(letter,e) {
  const row=[letter,tenth(e.clientX/scale),tenth(e.clientY/scale)];
  log.push([s.tick,...row]); due.push(row);
}
function cancel() {
  if(pointer!==null && !s.over) {
    const row=["c",s.sun.fx,s.sun.fy];
    log.push([s.tick,...row]); due.push(row);
  }
  pointer=null;
}
function restart() {
  replaying=null; open(s.seed);
}
function volume() {
  sound.on(!muted&&!document.hidden);
  soundButton.setAttribute("aria-pressed",String(!muted));
}
canvas.addEventListener("pointerdown",e=>{
  if(pointer!==null || e.button!==0 || lost)return;
  if (!muted) sound.ready();
  if(replaying) restart();
  if(s.over) {
    if(performance.now()-ended<360)return;
    open(deal());
  }
  pointer=e.pointerId; canvas.setPointerCapture(pointer);
  send("d",e);
});
canvas.addEventListener("pointermove",e=>{ if(e.pointerId===pointer && !s.over) send("m",e); });
canvas.addEventListener("pointerup",e=>{
  if(e.pointerId===pointer) { if(!s.over) send("u",e); pointer=null; }
});
canvas.addEventListener("pointercancel",e=>{ if(e.pointerId===pointer) cancel(); });
canvas.addEventListener("lostpointercapture",e=>{ if(e.pointerId===pointer) cancel(); });
document.querySelector("#restart").onclick=restart;
soundButton.onclick=()=>{ muted=!muted; volume(); if(!muted) sound.ready(); };
addEventListener("keydown",e=>{ if(e.key==="r") restart(); });
addEventListener("resize",()=>{ cancel(); resize(); });
addEventListener("blur",cancel);
document.addEventListener("visibilitychange",()=>{ cancel(); previous=0; debt=0; volume(); });
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true; cancel();sound.on(false);});
canvas.addEventListener("webglcontextrestored",()=>{render=paint(gl);previous=0;lost=false;volume();});

// Play a recorded hand under the live rules. A frame is addressed by
// tick, including all earlier gestures, reactions and water movement.
function seek(tick) {
  const reader=replaying;
  if(!reader || lost) return;
  const {tape}=reader, end=Math.min(tape.ticks,Math.max(0,Math.floor(tick)));
  if(reader.at===-1 || end<s.tick) {
    open(tape.seed,tape.tune); reader.at=0;
  }
  while(!s.over && s.tick<end) {
    while(reader.at<tape.log.length && tape.log[reader.at][0]<=s.tick) {
      const row=tape.log[reader.at++];
      log.push(row); due.push(row.slice(1));
    }
    advance(false);
  }
  elapsed=s.tick*STEP; signs(); render(m,s);
}

globalThis.playing = { get s(){return s;},get log(){return log;},get muted(){return muted;},sound };
globalThis.hitch = {
  tape:()=>({seed:s.seed,tune:GAMES.hitch.tune(globalThis.playing),ticks:s.tick,log:log.slice()}),
  replay(tape,tick=0) { replaying={tape,at:-1}; seek(tick); },
  seek, restart,
};

resize(); volume(); open(requested);
if(gl) {
  render=paint(gl);
  requestAnimationFrame(frame);
} else {
  result.textContent="WebGL 2 is unavailable\nTry a browser with graphics acceleration.";
  result.classList.add("show");
}
