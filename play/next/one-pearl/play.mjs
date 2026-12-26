import { STEP, TAU, dist, tenth } from "../../kit/run.mjs";
import { createSound } from "../../kit/sound.mjs";
import { K, start, step, launch, tight } from "./rules.mjs";

const canvas = document.querySelector("canvas"), g = canvas.getContext("2d");
g.scale(2,2);
g.lineCap = g.lineJoin = "round";
const params = new URLSearchParams(location.search);
let seed = Number(params.get("seed") ?? 7) | 0;
const options = { mode: params.has("solo") ? "solo" : "rival" };
const sound = createSound(), material = "glass";
sound.prepare(material);
const mode = document.querySelector("#mode"), audio = document.querySelector("#audio");
let s, log, film, finger, pointer, queued, wakes, sparks, swipe, running, last, owed, finishAge, trail, muted = false;
function reset(tape = null) {
  if (!tape && s?.over) seed = Math.random()*2**31 | 0; // Another match is another draw. A restart half way keeps its own.
  s = tape ? start(tape.seed, tape) : start(seed, options);
  film = tape;
  log = []; queued = []; wakes = [[],[]]; sparks = []; swipe = [];
  pointer = finger = null; running = !!film; trail = []; owed = finishAge = 0;
  sound.from({ material });
  mode.textContent = s.mode === "solo" ? "Face rival" : "Empty pool";
}
reset();
mode.onclick = () => { options.mode = s.mode === "solo" ? "rival" : "solo"; reset(); };
document.querySelector("#restart").onclick = () => reset();
audio.onclick = () => { muted = !muted; sound.on(!muted); audio.textContent = muted ? "Sound off" : "Sound on"; };
function send(e, key) {
  const rect = canvas.getBoundingClientRect();
  const x = tenth((e.clientX-rect.left)*400/rect.width), y = tenth((e.clientY-rect.top)*760/rect.height);
  queued.push([key,x,y]);
}
canvas.onpointerdown = e => {
  if (pointer !== null || e.button !== 0) return;
  if (s.over || film) reset();
  sound.ready(); pointer = e.pointerId;
  canvas.setPointerCapture(pointer); running = true;
  send(e,"d");
};
canvas.onpointermove = e => { if (e.pointerId === pointer) send(e,"m"); };
function release(e) {
  if (e.pointerId !== pointer) return;
  send(e, e.type === "pointerup" ? "u" : "c");
  pointer = null;
}
canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = release;
document.onvisibilitychange = () => {
  last = undefined;
  if (document.hidden && pointer !== null) { queued.push(["c",0,0]); pointer = null; }
};

// A local tape for replay or filming. No requests leave the page.
window.onePearl = {
  get state() { return s; },
  record: () => ({ seed:s.seed, mode:s.mode, ticks:s.tick, log:log.slice() }),
  replay: reset,
};
// A local recording dropped onto the pool plays once and holds the last
// picture for inspection. The next press starts a live bout.
canvas.ondragover = e => e.preventDefault();
canvas.ondrop = async e => {
  e.preventDefault();
  const file = e.dataTransfer.files[0];
  if (!file || !file.name.endsWith(".json")) return;
  sound.ready();
  try {
    const tape = JSON.parse(await file.text());
    if (Number.isInteger(tape.seed) && Number.isInteger(tape.ticks) &&
        ["rival","solo"].includes(tape.mode) && Array.isArray(tape.log) &&
        tape.log.every(row => Array.isArray(row) && Number.isInteger(row[0]) &&
          ["d","m","u","c"].includes(row[1]) && Number.isFinite(row[2]) && Number.isFinite(row[3]))) reset(tape);
  } catch { /* Ignore unrelated files. */ }
};
function tick() {
  while (film ? film.log[log.length]?.[0] <= s.tick : queued.length) {
    const [key,x,y] = film ? film.log[log.length].slice(1) : queued.shift();
    log.push([s.tick,key,x,y]);
    finger = { down: key === "d" || key === "m", cancel: key === "c", x, y };
    if (key === "d") swipe.length = 0;
    if (key !== "m") break;
  }
  const round = s.round;
  const events = step(s,finger);
  if (s.round !== round) { wakes = [[],[]]; sparks = []; trail = []; }
  if (!s.hit || s.hit.tick===s.tick) {
    trail.push({ x:s.p.x, y:s.p.y });
    if (trail.length>28) trail.shift();
    s.players.forEach(({h,dive},i) => {
      wakes[i].push({ x:h.x, y:h.y, dive });
      if (wakes[i].length>22) wakes[i].shift();
    });
  }
  if (finger?.down) swipe.push({ ...finger, tick:s.tick });
  while (swipe.length && s.tick-swipe[0].tick > 25) swipe.shift();
  sparks = sparks.filter(e => s.tick-e.tick < 42);
  for (const e of events) {
    if ((e.kind==="bank" || e.kind==="block") &&
        sparks.some(q=>q.kind===e.kind && s.tick-q.tick<10 && dist(e,q)<55)) continue;
    sound.place(e.x/200-1);
    if (e.kind === "hit") { sound.play("thud",1.2); sound.play("snap",1); }
    if (e.kind === "block") { sound.play("snap",.55); sound.play("note",6,.15,.08); }
    if (e.kind === "bank") sound.play("drop",4,.06+e.speed/4000);
    if (e.kind === "pluck") sound.play("string",-2,.35);
    if (e.kind === "take") sound.play("note",pitch(e.who),.18);
    if (e.kind === "throw") { sound.play("swish",1.1); sound.play("snap",.45); }
    if (e.kind === "dive") sound.play("swish",.6);
    if (e.kind === "steal" || e.kind === "catch") {
      sound.play("gulp",1); sound.play("chord",[pitch(e.who),7,12],.15,.035);
    }
    const below=s.players.some(({h})=>Math.abs(h.x-e.x)<43 && h.y<e.y-25 && h.y>e.y-86);
    sparks.push({ ...e, tick:s.tick, below });
  }
}
const pitch = who => who ? -2 : 5;
const sea = "#07162a", ink = "#09182a", white = "#f4fff9", mist = "#92bfce";
const sides = [
  { main:"#50f7d0", shade:"#078a9d", light:"#c6fff1", name:"YOU" },
  { main:"#ff805e", shade:"#c5355a", light:"#ffdeac", name:"RIP" },
];
function line(x,y,u,v,color,width) {
  g.beginPath(); g.moveTo(x,y); g.lineTo(u,v); g.strokeStyle=color; g.lineWidth=width; g.stroke();
}
function disc(x,y,r,fill,stroke,width=1) {
  g.beginPath(); g.arc(x,y,r,0,TAU);
  if (fill) { g.fillStyle=fill; g.fill(); }
  if (stroke) { g.lineWidth=width; g.strokeStyle=stroke; g.stroke(); }
}
function label(text,x,y,size,color=white,weight=650) {
  g.fillStyle=color; g.textAlign="center"; g.textBaseline="middle";
  g.font=weight+" "+size+"px system-ui,sans-serif"; g.fillText(text,x,y);
}

const gold = "#ffe583";
function pool() {
  const {x,y,pool:r,straight} = K;
  g.fillStyle=sea; g.fillRect(0,0,400,760);
  const water = g.createRadialGradient(x-30,y-65,0,x,y,r+straight);
  water.addColorStop(0,"#134565"); water.addColorStop(.83,"#0c304d"); water.addColorStop(1,"#09243f");
  const rim = (radius,color,width,fill) => {
    g.beginPath(); g.roundRect(x-radius,y-straight-radius,2*radius,2*(straight+radius),radius);
    if (fill) { g.fillStyle=fill; g.fill(); }
    g.strokeStyle=color; g.lineWidth=width; g.stroke();
  };
  rim(r+5,"#103351",9); rim(r,"#43829a",2,water); rim(r-8,"#82dfff17",1.4);
  for (let i=0;i<78;i++) {
    const a=i*TAU/78, d=(r-14)*Math.sqrt((i*31%79)/79);
    disc(x+Math.cos(a)*d,y+Math.sin(a)*d+(i%2?straight:-straight),i%4===0?1.25:.65,"#91e8ff32");
  }
  for (const dir of [-1,1]) {
    for (let i=-3;i<=3;i++) {
      const dx=Math.sin(i*TAU/12),dy=dir*Math.cos(i*TAU/12);
      line(x+dx*(r+3),y+dir*straight+dy*(r+3),x+dx*(r+8),y+dir*straight+dy*(r+8),"#61a0b5",2);
    }
  }
  disc(x,y,24,null,"#9dddf923",1.4);
  disc(x,y,4,null,"#9dddf93a",1.4);
}
function score() {
  if (s.mode==="solo") { label("PRACTICE",200,32,15,mist); return; }
  for (const [i,c] of sides.entries()) {
    const x = i===0 ? 67 : 333;
    label(c.name,x,23,13,c.main,800);
    for (let j=0;j<K.win;j++) disc(x+(j-1)*24,46,7,j<s.score[i]?c.main:sea,c.main,2);
  }
  label("ONE PEARL",200,33,16,white,800);
}
function wake({h,dive,recovery},i) {
  const path=wakes[i], c=sides[i];
  for (let j=1;j<path.length;j++) {
    const p=path[j-1],q=path[j],t=j/path.length;
    g.globalAlpha=t*t*.7;
    if (q.dive) line(p.x,p.y,q.x,q.y,c.light,t*19);
    else if (j%3===0) disc(p.x,p.y,t*4,c.main);
  }
  g.globalAlpha=1;
  if (s.owner===i) disc(h.x,h.y,K.head+5,c.main+"30",c.main,2);
  if (dive) disc(h.x,h.y,K.head+(tight(s)?0:K.reach),c.main+"40",c.light,3);
  if (recovery) {
    g.beginPath(); g.arc(h.x,h.y,24,-TAU/4,TAU*(.75-recovery/K.recover));
    g.strokeStyle=mist; g.lineWidth=2; g.stroke();
  }
}
function silk() {
  if (s.owner===null) return;
  const {p,owner}=s, {h}=s.players[owner], c=sides[owner];
  const d=dist(h,p), taut=tight(s);
  const slack=taut ? 0 : Math.sqrt(Math.max(0,K.length*K.length-d*d));
  g.save(); g.translate(h.x,h.y); g.rotate(Math.atan2(p.y-h.y,p.x-h.x));
  g.beginPath(); g.moveTo(0,0);
  g.bezierCurveTo(d*.4,slack*.74,d*.6,-slack*.74,Math.max(0,d-K.pearl),0);
  g.strokeStyle=ink; g.lineWidth=7; g.stroke();
  g.strokeStyle=c.main; g.lineWidth=taut?4:2.4; g.stroke();
  if (taut) {
    line(d-K.knot,0,d-K.pearl,0,gold,6);
    for (let x=d-K.knot;x<d-K.pearl;x+=8) line(x-2,4,x+2,-4,white,2);
  }
  g.restore();
}
function dragon(a,i) {
  const {h}=a, c=sides[i], danger=s.owner===i && s.players[1-i] ? s.players[1-i].h : s.p;
  const hurt=s.hit && s.hit.who!==i, close=dist(h,danger)<84;
  const look=dist(h,danger)||1;
  const turn=Math.hypot(h.vx,h.vy)>10 ? Math.atan2(h.vy,h.vx) : Math.atan2(danger.y-h.y,danger.x-h.x);
  g.save(); g.translate(h.x,h.y);
  g.save(); g.rotate(turn);
  for (const dir of [-1,1]) {
    g.save(); g.scale(1,dir);
    g.beginPath(); g.moveTo(1,11); g.quadraticCurveTo(-6,24,-24,21);
    g.quadraticCurveTo(-18,17,-25,11); g.quadraticCurveTo(-16,6,-9,5);
    g.fillStyle=c.shade; g.fill(); g.strokeStyle=c.main; g.lineWidth=1.7; g.stroke();
    line(-9,10,-18,15,c.main,1.4); g.restore();
  }
  g.restore();
  disc(0,0,K.head,c.shade,i===0 && a.hand && !hurt ? c.light : ink,2.5);
  disc(0,-2,16,c.main);
  disc(-7,-12,2,c.light); disc(-2,-14,1,c.light);
  for (const x of [-7,7]) {
    disc(x,-2,close?7:6.4,white);
    if (hurt) {
      line(x-3,-5,x+3,1,ink,2.4); line(x+3,-5,x-3,1,ink,2.4);
    } else {
      const u=x+2.5*(danger.x-h.x)/look, v=-2+2.5*(danger.y-h.y)/look;
      disc(u,v,close?3.5:4.1,ink); disc(u-1,v-1,1.05,white);
    }
    line(x*1.37,6,x*1.7,5,c.shade,2);
  }
  if (a.dive) disc(0,8,6,ink);
  else if (hurt || close) disc(0,8,hurt?4:2.5,ink);
  else {
    g.beginPath(); g.arc(0,5,4,.48,Math.PI-.48); g.strokeStyle=ink; g.lineWidth=1.8; g.stroke();
  }
  g.restore();
}

function pearl() {
  const {p,owner,shot}=s;
  const color=sides[owner??shot]?.main??gold;
  for (let j=1;j<trail.length;j++) {
    const a=trail[j-1], b=trail[j], t=j/trail.length;
    g.globalAlpha=t*.68;
    line(a.x,a.y,b.x,b.y,color,t*(shot!==null?21:11));
  }
  g.globalAlpha=1;
  if (owner!==null) {
    const {vx,vy}=launch(s.players[owner].h,p);
    g.save(); g.translate(p.x,p.y); g.rotate(Math.atan2(vy,vx));
    const end=50+Math.hypot(vx,vy)*.13;
    for (let x=23;x<end-8;x+=11) disc(x,0,3-x/end*1.8,white);
    line(end-7,-5,end,0,white,2); line(end-7,5,end,0,white,2);
    g.restore();
  }
  if (owner!==null && dist(s.players[owner].h,p)<K.head+K.pearl*.5) return;
  if (owner===null && shot===null) disc(p.x,p.y,21,null,gold,1.5);
  disc(p.x,p.y,K.pearl,color,ink,2);
  disc(p.x,p.y,10,shot===null?"#fff5ce":white,color,2);
  disc(p.x-3,p.y-3,5,white);
}
// A tucked pearl still shows at the mouth, even on a head-on pickup.
function tucked() {
  if (s.owner===null) return;
  const {h}=s.players[s.owner], {p}=s;
  if (dist(h,p)>=K.head+K.pearl*.5) return;
  const x=h.x+(p.x-h.x)*.52, y=h.y+11+Math.max(0,p.y-h.y)*.28;
  disc(x,y,9,sides[s.owner].main,ink,1.5);
  disc(x,y,6.5,"#fff5ce"); disc(x-2,y-2,3,white);
}
function effects() {
  for (const e of sparks) {
    const age=s.tick+finishAge-e.tick, t=age/42;
    if (t>=1) continue;
    if (e.kind === "hit") continue;
    g.globalAlpha=1-t;
    if (e.kind === "steal" || e.kind === "catch") {
      disc(e.x,e.y,16+30*t,null,"#ffe96c",4);
      const y=e.y+(e.below?1:-1)*(51+t*20);
      label(e.kind.toUpperCase(),Math.max(42,Math.min(358,e.x)),Math.max(94,Math.min(604,y)),15,"#ffe96c",900);
      for (let i=0;i<8;i++) {
        const x=Math.cos(i*TAU/8), y=Math.sin(i*TAU/8), r=24+32*t;
        line(e.x+x*r,e.y+y*r,e.x+x*(r+9),e.y+y*(r+9),"#ffe96c",3);
      }
    } else disc(e.x,e.y,14+22*t,null,e.kind==="block"?white:"#9bf7ff80",2*(1-t));
    g.globalAlpha=1;
  }
  if (!s.hit) return;
  const t=Math.min(1,Math.max(0,s.tick+finishAge-s.hit.tick-K.freeze)/K.aftermath);
  const {x,y}=s.hit;
  for (let j=0;j<11;j++) {
    const u=Math.cos(j*TAU/11),v=Math.sin(j*TAU/11), r=26+t*23;
    line(x+r*u,y+r*v,x+(r+12*(1-t))*u,y+(r+12*(1-t))*v,white,3*(1-t)+.1);
  }
  disc(x,y,7,white,"#ffffff66",5);
  disc(x,y,10+t*27,null,"#ffffff77",1.5);
}

function pad() {
  if (s.over && finishAge>=K.freeze) {
    label(s.winner===0?"You won":"Rip won",200,640,29,sides[s.winner].main);
    label("Tap to play again",200,679,17);
  } else if (s.hit) {
    label(s.hit.who===0?"Your point":"Rip’s point",200,653,24,sides[s.hit.who].main);
  } else if (!running) {
    label("Race to the pearl",200,642,24);
    label("Drag anywhere to swim  ·  Lift to throw",200,677,15,mist);
  } else if (s.players[0].recovery || s.players[0].dive) {
    label(s.players[0].dive?"Diving…":"Missed the dive",200,650,18,mist);
  } else if (s.shot!==null) {
    label(s.shot===0?"Chase the rebound":"Lift to catch!",200,650,19,white);
  } else if (s.owner===null) {
    label("Touch the pearl",200,650,17,gold);
  } else if (s.owner===0) {
    label("Lift to throw",200,640,20,sides[0].main);
    label("Hit the other face before the bounce",200,674,14,mist);
  } else {
    const taut=tight(s);
    label(taut?"Cut the gold silk":"Lift to snatch the pearl",200,640,20,taut?gold:white);
    label(taut?"Lift to catch if Rip throws":"Dive close or wait for the throw",200,674,14,mist);
  }
  if (!s.over && swipe.length && !s.hit) {
    for (let j=1;j<swipe.length;j++) {
      const a=swipe[j-1],b=swipe[j]; g.globalAlpha=j/swipe.length*.45;
      line(a.x,a.y,b.x,b.y,sides[0].main,5);
    }
    g.globalAlpha=1;
    if (finger?.down) disc(finger.x,finger.y,16,"#50f7d019","#50f7d071",1.7);
  }
}
function frame(now) {
  const dt = Math.min(1/12,(now-(last??now))/1000); last=now;
  if (running && !s.over && (!film || s.tick<film.ticks)) {
    owed += dt;
    while (owed>=STEP && !s.over && (!film || s.tick<film.ticks)) { tick(); owed-=STEP; }
  }
  if (s.over) finishAge += dt/STEP;
  pool(); score();
  s.players.forEach(wake); pearl(); silk(); s.players.forEach(dragon); tucked();
  effects(); pad(); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// For the page around this one, which records the match: ../desk.mjs.
globalThis.playing = { get s() { return s; }, get log() { return log; }, sound, get muted() { return muted; } };
