import{begin,step,HZ,W,H,random,loose,current,coiled,leaping}from"./rules.mjs"
import{createHand}from"./hands.mjs"
import{TIMELINES,timeline}from"../hands.mjs"
const q=new URLSearchParams(location.search),watch=q.has("watch"),seed=+(q.get("watch")??q.get("seed")??1)||1,{beats,openings}=timeline(TIMELINES.find(t=>t.name===q.get("song"))??TIMELINES[1])
const cues=[...openings.keys()],ev=t=>({beat:beats.has(t),opening:openings.get(t)??null}),c=document.querySelector("canvas"),g=c.getContext("2d")
const C=["#ff8f7e","#6fd6ce","#e6c65c"],r=random(9),motes=Array.from({length:60},()=>({x:r()*W,y:r()*H,z:.4+r()*.8}))
let s=begin(seed,JSON.parse(q.get("k")??"{}")),hands=[0,1,2].map(i=>createHand("person",seed*31+i*77,i,{late:26+4*i})),prev=[0,1,2].map(()=>({down:true,dx:0,dy:-1})),trail=[[],[],[]],flight=[],petals=[],flash=[],glow=0,me={down:false,dx:0,dy:0},from=null,way=[],swipe=null
c.addEventListener("pointerdown",e=>{c.setPointerCapture(e.pointerId);from=[e.clientX,e.clientY];way=[];me={down:true,dx:0,dy:0}})
c.addEventListener("pointermove",e=>{if(!from)return;let x=(e.clientX-from[0])/42,y=(e.clientY-from[1])/42;const d=Math.hypot(x,y);if(d>1){from=[e.clientX-x/d*42,e.clientY-y/d*42];x/=d;y/=d}me={down:true,dx:x,dy:y}
  // A quick swipe is a strike: 45 points of the picture in a tenth of a second, in one direction.
  way.push([e.timeStamp,e.clientX,e.clientY]);way=way.filter(w=>e.timeStamp-w[0]<=100);const u=(e.clientX-way[0][1])*W/c.clientWidth,v=(e.clientY-way[0][2])*W/c.clientWidth;if(Math.hypot(u,v)>45){swipe={dx:u,dy:v,until:s.tick+18};way=[]}})
for(const n of["pointerup","pointercancel"])c.addEventListener(n,()=>{from=null;me={down:false,dx:0,dy:0}})
const dot=(x,y,r,f)=>{g.fillStyle=f;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
function draw(){
  const b=c.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);c.width=b.width*d;c.height=b.height*d;const k=c.width/W;g.setTransform(k,0,0,k,0,0)
  g.fillStyle="#2b353a";g.fillRect(0,0,W,H);for(const m of motes){g.fillStyle="#55656c";g.fillRect(m.x,m.y,1.5,6+10*m.z)}
  g.beginPath();for(let y=-10;y<=H+10;y+=20){const x=current(s,y)-s.k.lane;y<0?g.moveTo(x,y):g.lineTo(x,y)}for(let y=H+10;y>=-10;y-=20)g.lineTo(current(s,y)+s.k.lane,y);g.closePath();g.fillStyle="#3f5a63";g.fill()
  const h=s.heart,next=cues.find(t=>t>s.tick)
  // The place where the song opens comes down the picture and arrives in time.
  if(next&&next-s.tick<6*HZ){const y=h.y-(next-s.tick)/HZ*150;g.strokeStyle="#f4ead0";g.lineWidth=7;g.globalAlpha=.8;g.beginPath();g.ellipse(current(s,y),y,95,26,0,0,7);g.stroke();g.globalAlpha=1}
  for(let i=0;i<3;i++){const T=trail[i];g.strokeStyle=C[i];g.lineCap="round";for(let j=1;j<T.length;j++){g.globalAlpha=.5*j/T.length;g.lineWidth=1+9*j/T.length;g.beginPath();g.moveTo(...T[j-1]);g.lineTo(...T[j]);g.stroke()}}g.globalAlpha=1
  if(h.tower>=0){const p=s.players[h.tower];g.strokeStyle=C[h.tower];g.lineWidth=5;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(h.x,h.y);g.stroke()}
  // A thrown heart draws a pale trail, so one sees where it goes.
  g.strokeStyle="#fff3d6";for(let j=1;j<flight.length;j++){g.globalAlpha=.6*j/flight.length;g.lineWidth=2+14*j/flight.length;g.beginPath();g.moveTo(...flight[j-1]);g.lineTo(...flight[j]);g.stroke()}g.globalAlpha=1
  // What is at stake is the heart itself: it swells and glows in its holder's colour. What is safe is the wreath.
  const n=h.loose,big=14+4*Math.sqrt(n)+glow*6;if(n)for(const[w,o]of[[16,.18],[10,.32],[5,.6]]){g.globalAlpha=o;dot(h.x,h.y,big+w*Math.min(1,n/6),C[h.tower])}g.globalAlpha=1;dot(h.x,h.y,big,"#fff3d6")
  for(let i=0;i<3;i++){const p=s.players[i],f=s.rings[i]-loose(s,i),coil=coiled(s,i),leap=leaping(s,i),w=coil?p.strike/(s.k.coil*HZ):leap?1:0,a=p.tumble?p.tumble/HZ*16:coil?Math.atan2(p.ay-p.y,p.ax-p.x):leap?Math.atan2(p.vy,p.vx):Math.atan2(p.vy-150,p.vx)
    // The sign: the body stretches towards the line and a ring closes round it. The leap: a white streak.
    if(coil){g.globalAlpha=.3+.7*w;g.strokeStyle="#fff";g.lineWidth=2+3*w;g.beginPath();g.arc(p.x,p.y,48-20*w,0,7);g.stroke();g.globalAlpha=1}
    if(leap){const T=trail[i].slice(-10);g.strokeStyle="#fff";for(let j=1;j<T.length;j++){g.globalAlpha=.25+.7*j/T.length;g.lineWidth=3+17*j/T.length;g.beginPath();g.moveTo(...T[j-1]);g.lineTo(...T[j]);g.stroke()}g.globalAlpha=1}
    g.save();g.translate(p.x,p.y);g.rotate(a);g.scale(leap?1.9:1+.55*w,1-.3*w);g.globalAlpha=p.tumble?.5:1;g.fillStyle=C[i];g.beginPath();g.ellipse(0,0,19,11,0,0,7);g.fill();g.beginPath();g.moveTo(-14,0);g.lineTo(-30,-10);g.lineTo(-30,10);g.fill();g.restore();g.globalAlpha=1
    if(p.tumble){g.strokeStyle="#c9d6d8";g.lineWidth=1.5;for(let j=0;j<3;j++){const e=a*.6+j*2.1;g.beginPath();g.arc(p.x+30*Math.cos(e),p.y+30*Math.sin(e),3,0,7);g.stroke()}}
    if(i===0){g.strokeStyle="#fff";g.lineWidth=2.5;g.beginPath();g.arc(p.x,p.y,26,0,7);g.stroke()}
    for(let j=0;j<f;j++){const a=j*.55-1.57,R=33+Math.floor(j/11)*8;dot(p.x+Math.cos(a)*R,p.y+Math.sin(a)*R,2.6,C[i])}}
  for(const f of flash){g.globalAlpha=f.life;g.strokeStyle=C[f.i];g.lineWidth=5;g.beginPath();g.arc(f.x,f.y,20+70*(1-f.life),0,7);g.stroke()}
  for(const p of petals){g.globalAlpha=Math.min(1,p.life)*.85;dot(p.x,p.y,p.r,C[p.i])}g.globalAlpha=1
}
let last=null,acc=0
function frame(now){if(last!==null)acc+=Math.min(.1,(now-last)/1000);last=now
  while(acc>=1/HZ){acc-=1/HZ;prev=hands.map((f,i)=>i===0&&!watch?swipe?{...me,dx:swipe.dx,dy:swipe.dy,strike:true}:me:f(s));if(swipe&&(s.tick>swipe.until||s.players[0].strike>=0||!me.down))swipe=null;const cuts=s.cuts,o=step(s,prev,ev(s.tick+1))
    if(beats.has(s.tick))glow=1;glow*=.97;if(s.cuts>cuts)flash.push({...s.spark,life:1})
    if(o)o.colours.forEach((n,i)=>{for(let j=0;j<n*5;j++){const a=r()*7,v=60+r()*330*(i===o.tower?1.3:1);petals.push({x:o.x,y:o.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:5+r()*9,i,life:2})}})
    if(s.tick%3===0)flight=s.heart.tower<0?[...flight,[s.heart.x,s.heart.y]].slice(-14).map(([x,y])=>[x,y+4.2]):[]
    if(s.tick%3===0)s.players.forEach((p,i)=>{trail[i].push([p.x,p.y]);trail[i]=trail[i].slice(-22).map(([x,y])=>[x,y+4.2])})
    for(const m of motes){m.y+=225*m.z/HZ;if(m.y>H)m.y=-16}for(const p of petals){p.x+=p.vx/HZ;p.y+=p.vy/HZ;p.vx*=.985;p.vy*=.985;p.life-=1/HZ}petals=petals.filter(p=>p.life>0);for(const f of flash)f.life-=2/HZ;flash=flash.filter(f=>f.life>0)}
  draw();requestAnimationFrame(frame)}
requestAnimationFrame(frame)
