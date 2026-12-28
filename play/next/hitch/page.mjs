import { STEP, tenth, clamp } from "../../kit/run.mjs";
import { edge } from "../../kit/edge.mjs";
import { voice } from "./voice.mjs";
import { GAMES } from "../games.mjs";
import { start, step } from "./rules.mjs";
import { out } from "./signals.mjs";
import { move, movement, refit } from "./motion.mjs";
import { show } from "./show.mjs";
import { paint } from "./paint.mjs";
import { pace, viewSize } from "./pace.mjs";
import { createLesson } from "../../kit/lesson.mjs";
import { namesOf, rolesOf } from "../../kit/roles.mjs";
import * as first from "./first.mjs";

const canvas=document.querySelector("canvas"), result=document.querySelector("#result");
const again=document.querySelector("#again"), score=document.querySelector("#score");
const footer=document.querySelector("footer");
const soundButton=document.querySelector("#sound"), ask=new URLSearchParams(location.search);
const sound=voice(), display=pace();
const deal=()=>Math.floor(Math.random()*2147483647);
const requested=ask.has("seed") && Number.isInteger(+ask.get("seed")) ? +ask.get("seed")|0 : deal();
const pull=edge();
let gl, render, match, m, s, log, due, previous, debt, pointer, scale, replaying;
let muted=ask.has("quiet"), lost=false, shown="", elapsed=0, seen=0, asleep=false, ready=false;
let maker, model, following, waves, example, introduced=false, real=null; // The match that waits while the first one teaches.
const none=[], SOON=70, PART=30;
let ahead=null; // The hunt of the goal picture, while it is made.
const who=rolesOf("hitch").who, names=namesOf("hitch"); [...score.children].forEach((team,i)=>names.name(team,i)); // Each row of marks says whose it is.
let learnt=0; // Knots of the practice.
function hunt(it) { if(!it.done)it.done=it.next(); move(it.m,it.s,STEP); return it.s; }
const hunts=()=>hunt(example);
const lesson=createLesson({
  name:"hitch", canvas:()=>canvas, calm:matchMedia("(prefers-reduced-motion: reduce)").matches, wake:"First to three knots!", say:first.say, judge:first.judge, you:first.you, goes:first.goes, rests:first.rests, lit:first.lit,
  path() { if(log.length)return null; const [x,y]=lesson.at(s.sun); return first.path(s.seed,{x:x/scale,y:y/scale}); },
  // The hand hunts in the hunt of show.mjs, which makes the same stroke.
  demo:{ begin() { exhibit(); example.m.lesson=false; example.m.taught=true; }, step:hunts, end() { example=null; } },
  // What it is all about: how that hunt ends, from shortly before the knot.
  goal:{ say:"Tie it in a knot!", top:"", ms:2200, begin() {
    // To play up to there takes longer than one picture may, so each picture plays a part of it.
    if(!ahead) { ahead={it:staged(),left:first.stroke(s.seed).tied-SOON}; ahead.it.m.lesson=false; ahead.it.m.taught=true; }
    for(let i=0;i<PART && ahead.left>0;i++,ahead.left--)hunt(ahead.it);
    if(ahead.left>0)return false;
    example=ahead.it; ahead=null;
  }, step:hunts, end() { example=null; } },
  threat:{ ...first.threat, early:true, copy({seed},shown) { const it=first.idle(seed); if(!shown)return it; const own=dressed(it); own.m.lesson=false; own.m.taught=true; return own; }, step(it) { if(it.m)hunt(it); else it.next(); }, begin(it) { it.m.tier=m.tier; it.m.quality=m.quality; refit(it.m,it.s,innerWidth||1,innerHeight||1); example=it; }, run:hunts, end() { example=null; } },
  place(x,y,z=0) { const v=example?.m ?? m, u=v.width/v.size/(1-z*.052), dx=(x-v.x)*u, dy=(y-v.y)*u, c=Math.cos(v.tilt), r=Math.sin(v.tilt); return [v.width/2+c*dx-r*dy, v.height/2+r*dx+c*dy]; },
  glass:(x,y)=>[x*scale,y*scale],
  match:()=>real??s, begin:({seed})=>{ learnt=0; open(seed,{level:1},true); }, renew:(uses,{seed})=>{ learnt=uses; open(seed,{level:1},true); },
  done({seed}) { introduced=true; open(seed); },
});

function buffer() {
  const size=viewSize(innerWidth||1,innerHeight||1,devicePixelRatio||1,display.tier);
  if(canvas.width!==size.width)canvas.width=size.width;
  if(canvas.height!==size.height)canvas.height=size.height;
  m.tier=display.tier; m.quality=display.mode;
}

function resize() {
  const w=innerWidth||1,h=innerHeight||1;
  scale=Math.min(w/400,h/590);
  buffer(); refit(m,s,w,h);
  if(example)refit(example.m,example.s,w,h);
  if(ahead)refit(ahead.it.m,ahead.it.s,w,h);
  previous=0; display.reset();
  if(ready && replaying)draw();
}

// Live hunts always use the first current. Only a recording supplies a level.
function open(seed,tune={level:1},teach=false) {
  example=ahead=null; lesson.hush();
  if(teach) first.stroke(seed);
  real=teach ? GAMES.hitch.begin({start,step},seed,tune).s : null;
  match=GAMES.hitch.begin({start,step},seed,tune); s=match.s;
  m=movement(innerWidth,innerHeight);
  m.tier=display.tier; m.quality=display.mode; move(m,s,0);
  log=[]; due=[]; pointer=null; pull.stop(); previous=0; debt=0; shown=""; elapsed=seen=0;
  display.reset(); sound.reset();
}

function signs() {
  const words=s.over && elapsed>=15;
  const tied=s.score[0]+(real ? learnt : 0), key=[tied,s.score,s.phase,words,!!real].join();
  if(shown===key)return;
  shown=key;
  score.classList.toggle("practice",!!real); // Nobody can catch the player there. How many knots win is seen from the start.
  score.setAttribute("aria-label",s.score[0]+" knots, "+s.score[1]+" catches");
  for(const [i,team] of [...score.children].entries()) {
    for(const [j,pearl] of [...team.children].entries()) pearl.classList.toggle("lit",j<(i ? s.score[1] : tied));
  }
  const count=s.score.join(" – "), verdict=s.winner ? "You lost" : "You won";
  result.textContent=!s.over ? "" : words ? verdict+"   "+count+"\nTouch to play again" : count;
  result.setAttribute("aria-label",s.over ? verdict+" "+count+". Touch to play again." : "");
  result.classList.toggle("show",s.over);
  result.classList.toggle("loss",s.winner===1);
  again.classList.toggle("shine",s.over&&!words);
  footer.classList.toggle("quick",s.over&&!words);
  footer.classList.toggle("shade",s.over);
}

function advance(audio) {
  const on=replaying ? null : pull.step(); if(on) put(on);
  match.step(due);
  move(m,s,STEP);
  if(audio && !muted) sound.play(s,m);
  if(audio && !real) tell(); if(!replaying) lesson.saw(s);
}

// A word goes with the light, over or under it: away from what it speaks of, so that this and the light stay in sight.
function beside(way) {
  const sun=s.sun, high=lesson.at(sun)[1]/innerHeight, side=high>.75 ? -1 : high<.25 ? 1 : way<0 ? -1 : 1;
  return {get x(){return sun.x;}, get y(){return sun.y+side*1.5*Math.max(1,m.size/7);}, get z(){return sun.z;}};
}

// Why somebody scored or did not. A knot that closes in the tick of the bite has opened the jaws again.
function tell() {
  for(const e of s.events) {
    if(e.kind==="thread") lesson.why("Keep away from it!",beside(s.sun.y-s.animal.p[0].y),who[0].colour,{cause:"away"});
    if(e.kind==="grab" && s.grab) lesson.why("Pull sideways!",beside(-out(s).y),who[0].colour,{cause:"jaws",stays:()=>!!s.grab});
    if(e.kind==="knot") lesson.why("You tied it! +1",{x:s.finish.x,y:s.finish.y,z:.4},who[0].colour,{cause:"tied"});
    if(e.kind==="caught" && !m.opened) lesson.why("It got you. "+who[1].name+" +1",s.animal.p[0],who[1].colour,{cause:"caught"});
  }
  if(m.opened) lesson.why(m.opened.eaten ? "It got the light!" : "Too loose!",m.opened,who[1].colour,{cause:m.opened.eaten ? "eaten" : "loose"});
}

function draw() {
  render(example?.m ?? m, example?.s ?? s, model?.seed===s.seed ? model : undefined);
  if(!replaying) lesson.draw(example?.s ?? s);
}

function staged() { return dressed(show(s.seed)); }
function dressed(it) {
  const view=movement(m.width,m.height);
  view.tier=m.tier;view.quality=m.quality;view.lesson=true;view.time=m.time;
  move(view,it.s,0);
  return {...it,m:view,debt:0};
}
function exhibit() { example=staged(); }

// Is the phone too slow for this quality? A picture that also looked for the rival's moment does not count.
function late(ms) { if(lesson.strained()) { display.reset(); return false; } return display.sample(ms); }
function idle(dt,ms) {
  move(m,s,dt);
  if(introduced || !s.newcomer || m.time<.84)return;
  if(real)return;
  if(!example)exhibit();
  if(late(ms)) {
    buffer();
    example.m.tier=m.tier;example.m.quality=m.quality;
  }
  example.debt+=dt;
  while(example.debt>=STEP) {
    if(example.next()) {
      takeover();
      break;
    }
    move(example.m,example.s,STEP);
    example.debt-=STEP;
  }
}

function takeover() {
  introduced=!real;
  if(!example)return;
  example=null;
  m.bursts.push({kind:"handoff",x:s.sun.x,y:s.sun.y,z:s.sun.z,at:m.time});
  m.flash=.42;
}

function frame(now) {
  requestAnimationFrame(frame);
  if(lost||document.hidden||asleep||!render)return;
  if(!ready) {
    if(!render.ready())return;
    draw(); signs(); ready=true;
    document.body.classList.add("awake");
    if(replaying && replaying.at<0)seek(replaying.tick);
    return;
  }
  if(replaying)return;
  // A stopped game that is only drawn again, on a phone that was turned, takes no step.
  const ms=previous ? now-previous : globalThis.still?.stopped ? 0 : 1000*STEP;
  const dt=clamp(ms/1000,0,.1);
  previous=now;
  if(log.length)elapsed+=dt;
  const shown=lesson.shows(example?.s ?? s);
  if(shown) { if(late(ms))buffer(); }
  else if(!log.length || lesson.waits(s)) idle(dt,ms);
  else if(!s.over) {
    if(late(ms))buffer();
    debt+=dt;
    while(debt>=STEP&&!s.over) { advance(true); debt-=STEP; }
  } else { m.time+=dt; seen+=dt; }
  signs(); draw();
}

// What the game is told, and what the recording holds.
function put([letter,x,y]) {
  const row=[letter,tenth(x),tenth(y)];
  log.push([s.tick,...row]); due.push(row); lesson.touch(...row);
  return row;
}
function send(letter,e) {
  const x=e.clientX/scale, y=e.clientY/scale;
  const row=put(e.pointerType==="touch" ? pull.touch(letter,x,y,innerWidth/scale,innerHeight/scale) : [letter,x,y]);
  if(!ready && !lost) {
    const [,,x,y]=log[0];
    const well=document.querySelector("#well");
    well.style.setProperty("--dx",clamp((row[1]-x)*scale,-73,73)+"px");
    well.style.setProperty("--dy",clamp((row[2]-y)*scale,-96,96)+"px");
  }
}
function cancel() {
  if(pointer!==null && !s.over) {
    // A blur can arrive after a move and before its first physics tick.
    const [,,x,y]=log.at(-1);
    put(["c",x,y]);
  }
  pull.stop();
  pointer=null;
}
function restart() {
  if(lesson.on) { lesson.first(); return; }
  introduced=true; replaying=null; open(s.seed);
}
function volume() {
  sound.on(!muted&&!document.hidden&&!asleep&&!lost);
  soundButton.setAttribute("aria-pressed",String(!muted));
}
function sleep(value) {
  asleep=value; previous=0; debt=0; display.reset();
  if(value)cancel();
  volume();
}
canvas.addEventListener("pointerdown",e=>{
  if(pointer!==null || e.button!==0 || lost || !lesson.hold())return;
  // A hand still pulling at the last knot must not wipe the result away.
  if(s.over && !replaying && !asleep && seen<.8)return;
  if(asleep)sleep(false);
  takeover();
  if (!muted) sound.ready();
  if(replaying) restart();
  if(s.over) {
    if(following) {
      model=following; following=null;
      open(model.seed); prefetch();
    } else restart();
  }
  pointer=e.pointerId; send("d",e);
  // Take the first press in the input event. A swipe while the
  // water is loading moves its light too. The hunt waits on this
  // first pose until the pool can actually be seen.
  if(!s.tick) { advance(ready); debt-=STEP; }
  if(e.isTrusted) canvas.setPointerCapture(pointer);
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
addEventListener("contextmenu",e=>e.preventDefault());
addEventListener("resize",()=>{ if(innerWidth!==m.width) cancel(); resize(); });
addEventListener("blur",()=>sleep(true));
addEventListener("focus",()=>sleep(false));
addEventListener("pageshow",()=>sleep(false));
addEventListener("pagehide",e=>{
  sleep(true);
  if(!e.persisted) { maker?.terminate(); sound.close(); }
});
document.addEventListener("visibilitychange",()=>sleep(document.hidden));
canvas.addEventListener("webglcontextlost",e=>{
  e.preventDefault(); lost=true; ready=false;
  document.body.classList.remove("awake");
  cancel(); volume();
});
canvas.addEventListener("webglcontextrestored",()=>{
  lost=false; previous=0;
  if(waves)compile();
  volume();
});

// Play a recorded hand under the live rules. A frame is addressed by
// tick, including all earlier gestures, reactions and water movement.
function seek(tick) {
  const reader=replaying;
  if(!reader || lost || !ready) return;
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
  elapsed=s.tick*STEP; signs(); draw();
}

globalThis.hitch = {
  tape:()=>({seed:s.seed,tune:GAMES.hitch.tune({s}),ticks:s.tick,log:log.slice()}),
  replay(tape,tick=0) { lesson.quit(); introduced=true; example=null; replaying={tape,at:-1,tick}; seek(tick); },
  seek, restart,
};

// One worker, one specimen at a time. A browser that blocks module
// workers gets the same material, spread over several animation frames.
const nextFrame=()=>new Promise(requestAnimationFrame);
async function grow(seed,world=false) {
  try {
    maker ??= new Worker(new URL("./make.mjs",import.meta.url),{type:"module"});
    return await new Promise((resolve,reject)=>{
      maker.onmessage=e=>resolve(e.data);
      maker.onerror=e=>{e.preventDefault();reject(e);};
      maker.postMessage({seed,world});
    });
  } catch {
    maker?.terminate(); maker=null;
    const {make}=await import("./make.mjs");
    return make(seed,world,nextFrame);
  }
}
async function prefetch() { following=await grow(deal()); }
function compile() { render=paint(gl,{waves,parallel:gl.getExtension("KHR_parallel_shader_compile")}); }

async function boot() {
  const fresh=grow(requested,true);
  await nextFrame();
  gl=canvas.getContext("webgl2",{alpha:false,antialias:true,depth:true,powerPreference:"low-power"});
  if(!gl) {
    result.textContent="WebGL 2 is unavailable\nTry a browser with graphics acceleration.";
    result.classList.add("show"); maker?.terminate(); globalThis.playing=null;
    return;
  }
  sound.prime();
  model=await fresh; waves=model.waves;
  sound.load(model.samples);
  if(!lost)compile();
  requestAnimationFrame(frame);
  prefetch();
}

open(requested); resize(); volume();
if(lesson.wanted) lesson.first();
// Publish only once a press can run its first step. The recorder
// gets the match on that press or on the first picture, whichever
// comes first, even if recording changes while the pool is loading.
globalThis.playing = {
  get s(){return ready || s.tick ? real ?? s : null;}, get log(){return real ? none : log;}, get lesson(){return lesson.rows;}, get muted(){return muted;},
  get ready(){return ready;}, get showing(){return !!example;}, performance:display.report, sound,
};
boot();
