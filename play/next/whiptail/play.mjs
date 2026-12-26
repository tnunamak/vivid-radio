import { STEP, TAU, dist, tenth } from "../../kit/run.mjs";
import { createSound } from "../../kit/sound.mjs";
import { K, start, step } from "./rules.mjs";

const canvas = document.querySelector("canvas"), g = canvas.getContext("2d");
g.scale(2,2);
g.lineCap = g.lineJoin = "round";
const params = new URLSearchParams(location.search);
let seed = Number(params.get("seed") ?? 7) | 0;
const options = {
  mode: params.has("solo") ? "solo" : "rival",
  interrupt: params.has("interrupt") ? params.get("interrupt") === "1" : K.interrupt,
  parry: params.has("parry") ? params.get("parry") === "1" : K.parry,
  reel: Number(params.get("reel")) === K.slowReel ? K.slowReel : K.reel,
};
const sound = createSound(), material = "glass";
sound.prepare(material);
const mode = document.querySelector("#mode"), audio = document.querySelector("#audio");
let s, log, film, finger, pointer, queued, wakes, sparks, swipe, running, last, owed, finishAge, lifted, muted = false;
function reset(tape = null) {
  if (!tape && s?.over) seed = Math.random()*2**31 | 0; // Another match is another draw. A restart half way keeps its own.
  s = tape ? start(tape.seed, tape) : start(seed, options);
  film = tape;
  log = []; queued = []; wakes = [[],[]]; sparks = []; swipe = [];
  pointer = finger = null; running = !!film; lifted = false; owed = finishAge = 0;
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
window.whiptail = {
  get state() { return s; },
  record: () => ({ seed:s.seed, mode:s.mode, interrupt:s.interrupt, parry:s.parry, reel:s.reel, ticks:s.tick, log:log.slice() }),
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
    if (key === "u") lifted = true;
    if (key !== "m") break;
  }
  const round = s.round;
  const events = step(s,finger);
  if (s.round !== round) { wakes = [[],[]]; sparks = []; }
  if (!s.hit || s.hit.tick === s.tick) s.players.forEach(({h,p},i) => {
    const wake = wakes[i];
    wake.push({ x:p.x, y:p.y, hx:h.x, hy:h.y, reel:s.players[i].reeling });
    if (wake.length > 35) wake.shift();
  });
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
    if (e.kind === "reel") sound.play("swish",.88);
    if (e.kind === "parry") { sound.play("gulp",1); sound.play("chord",[8,3,-2],.15,.035); }
    sparks.push({ ...e, tick:s.tick });
  }
}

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
function pool() {
  const {x,y,pool:r} = K;
  g.fillStyle=sea; g.fillRect(0,0,400,760);
  const water = g.createRadialGradient(x-30,y-65,0,x,y,r);
  water.addColorStop(0,"#134565"); water.addColorStop(.83,"#0c304d"); water.addColorStop(1,"#09243f");
  disc(x,y,r+9,"#0c223a","#153e56",1);
  disc(x,y,r+4,null,"#103351",7);
  disc(x,y,r,water,"#43829a",2);
  for (let i=0;i<60;i++) {
    const a=i*TAU/60, dx=Math.cos(a), dy=Math.sin(a);
    if (i%5===0) line(x+dx*184,y+dy*184,x+dx*189,y+dy*189,"#61a0b5",2);
    const d=166*Math.sqrt((i*31%61)/61);
    disc(x+dx*d,y+dy*d,i%4===0?1.25:.65,"#91e8ff32");
  }
  disc(x,y,r-9,null,"#82dfff17",1.4);
  for (let i=0;i<5;i++) {
    const a=i*TAU/5+.32;
    g.beginPath(); g.arc(x,y,r-3,a,a+.39); g.strokeStyle="#75ecff40"; g.lineWidth=2; g.stroke();
  }
  disc(x,y,4,null,"#9dddf93a",1.4);
}
function score() {
  if (s.mode === "solo") { label("EMPTY POOL",200,53,15,mist); return; }
  for (const [i,c] of sides.entries()) {
    const x = i===0 ? 85 : 315;
    label(c.name,x,34,13,c.main,800);
    for (let j=0;j<K.win;j++) disc(x+(j-1)*26,60,8,j<s.score[i]?c.main:sea,c.main,2);
  }
  label("WHIPTAIL",200,29,12,mist,800);
  label(Math.ceil(K.seconds-s.tick*STEP),200,56,26,white,750);
}
function wake(a,i) {
  const path = wakes[i], c = sides[i];
  // One continuous ribbon, tapering from the actual path of the pearl.
  if (path.length>1) {
    const edge=[];
    for (let j=1;j<path.length;j++) {
      const q=path[j], p=path[j-1], d=dist(p,q);
      if (d<.1) continue;
      const width=7*j/path.length/d;
      edge.push({ x:q.x, y:q.y, nx:(q.y-p.y)*width, ny:(p.x-q.x)*width });
    }
    g.beginPath(); g.moveTo(path[0].x,path[0].y);
    for (const q of edge) g.lineTo(q.x+q.nx,q.y+q.ny);
    for (const q of edge.reverse()) g.lineTo(q.x-q.nx,q.y-q.ny);
    g.fillStyle=c.main+"a0"; g.fill();
  }
  for (let j=1;j<path.length;j++) {
    const p=path[j-1], q=path[j], t=j/path.length;
    g.globalAlpha=t*t*.72;
    line(p.x,p.y,q.x,q.y,c.light,t*2);
    if (q.reel) line(p.hx,p.hy,q.hx,q.hy,c.light,t*19);
    else if (j%3===0) disc(p.hx,p.hy,t*3,c.main);
  }
  g.globalAlpha=1;
  const {h,p}=a, d=dist(h,p), slack=a.reeling ? 0 : Math.sqrt(Math.max(0,K.length*K.length-d*d));
  g.save(); g.translate(h.x,h.y); g.rotate(Math.atan2(p.y-h.y,p.x-h.x));
  g.beginPath(); g.moveTo(0,0);
  g.bezierCurveTo(d*.4,slack*.74,d*.6,-slack*.74,d,0);
  g.strokeStyle=ink; g.lineWidth=7; g.stroke();
  g.strokeStyle=a.spent?mist:a.reeling?white:c.main; g.lineWidth=a.reeling?5:d>88?3.7:2.4; g.stroke();
  if (a.reeling) for (let x=22;x<d-13;x+=12) {
    line(x-4,-5,x,0,c.main,2.5); line(x-4,5,x,0,c.main,2.5);
  }
  g.restore();
}
function dragon(a,i) {
  const {h,p}=a, c=sides[i], danger=s.players[1-i]?.p ?? p;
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
  if (hurt || close) disc(0,8,hurt?4:2.5,ink);
  else {
    g.beginPath(); g.arc(0,5,4,.48,Math.PI-.48); g.strokeStyle=ink; g.lineWidth=1.8; g.stroke();
  }
  g.restore();
}
function pearl(a,i) {
  const {p,h}=a, c=sides[i];
  if (a.planted && !a.spent) {
    g.save(); g.translate(p.x,p.y); g.rotate(Math.atan2(p.y-h.y,p.x-h.x));
    for (let n=-2;n<=2;n++) {
      g.save(); g.rotate(n*.65);
      g.beginPath(); g.moveTo(8,-5); g.quadraticCurveTo(21,-11,24,0); g.quadraticCurveTo(20,10,8,5);
      g.fillStyle=c.shade; g.fill(); g.lineWidth=1.6; g.strokeStyle=c.light; g.stroke();
      g.restore();
    }
    g.restore();
  }
  if (a.spent) {
    disc(p.x,p.y,K.pearl,"#23394f",mist,1.8);
    g.beginPath(); g.arc(p.x,p.y,K.pearl,-TAU/4,TAU*(.75-a.spent/K.recover));
    g.strokeStyle=c.main; g.lineWidth=3; g.stroke(); return;
  }
  disc(p.x,p.y,K.pearl,c.main,ink,2);
  disc(p.x,p.y,10,c.light,c.shade,1.7);
  disc(p.x-3,p.y-3,5,white);
}
function effects() {
  for (const e of sparks) {
    const age=s.tick+finishAge-e.tick, t=age/42;
    if (t>=1) continue;
    if (e.kind === "hit") continue;
    g.globalAlpha=1-t;
    if (e.kind === "parry") {
      disc(e.x,e.y,16+30*t,null,"#ffe96c",4);
      label("PARRY",Math.max(42,Math.min(358,e.x)),Math.max(94,e.y-32-t*23),15,"#ffe96c",900);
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
  if (s.over && (!s.hit || finishAge>=K.freeze)) {
    label(s.winner<0?"Draw":s.winner===0?"You won":"Rip won",200,537,32,sides[s.winner]?.main);
    label("Tap to play again",200,584,18);
  } else if (s.hit) {
    const who=s.hit.who;
    label(who<0?"Both hit!":who===0?"Your point":"Rip’s point",200,534,23,sides[who]?.main);
  } else if (!running) {
    label("Swing your tail",200,517,26);
    label(s.mode==="solo"?"Drag anywhere  ·  Lift to reel in":"Drag in a hook to hit Rip’s face with your pearl",200,551,14,mist,500);
    g.beginPath(); g.moveTo(135,664); g.bezierCurveTo(286,664,293,567,189,597);
    g.setLineDash([2,8]); g.lineWidth=3; g.strokeStyle=sides[0].main; g.stroke(); g.setLineDash([]);
    disc(135,664,13,"#50f7d022",sides[0].main,2);
    line(201,585,185,598,sides[0].main,3); line(203,604,185,598,sides[0].main,3);
  } else if (s.tick<650 && !lifted) label(s.mode==="solo"?"Lift to reel toward your pearl":"Lift to reel in and block",200,504,15,mist);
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
  s.players.forEach(wake); s.players.forEach(pearl); s.players.forEach(dragon);
  for (const {h,p,reeling} of s.players) if (reeling && dist(h,p)>44) {
    const x=(p.x-h.x)/dist(h,p), y=(p.y-h.y)/dist(h,p);
    const u=h.x+x*29, v=h.y+y*29;
    for (const d of [1,-1]) {
      line(u-x*5-d*y*5,v-y*5+d*x*5,u,v,ink,5);
      line(u-x*5-d*y*5,v-y*5+d*x*5,u,v,white,2.3);
    }
  }
  effects(); pad(); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// For the page around this one, which records the match: ../desk.mjs.
globalThis.playing = { get s() { return s; }, get log() { return log; }, sound, get muted() { return muted; } };
