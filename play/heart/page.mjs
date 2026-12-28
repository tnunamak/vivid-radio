import {begin,step,HZ,W,H,delta,random} from "./rules.mjs"
import {createHand,TIMELINES,timeline,unit} from "./hands.mjs"
const q=new URLSearchParams(location.search),watch=q.has("watch"),seed=Number(q.get("watch")??1)||1
const spec=TIMELINES.find(s=>s.name===q.get("song"))??TIMELINES[1],{beats,openings}=timeline(spec)
const event=t=>({beat:beats.has(t),openingSize:openings.get(t)??null}),cue=[...openings.keys()]
const canvas=document.querySelector("canvas"),g=canvas.getContext("2d")
const colors=["#ec9f96","#a5d9d3","#d0c396"]
const constants={tire:.016,immune:1.6}
let s=begin(seed,constants),hands=[],prev=[],origin=null,last=null,down=false,dx=0,dy=0,flick=false,armed=true,audio=null,burst=[],beatGlow=0
const rng=random(seed+99)
const reset=()=>{hands=[0,1,2].map(i=>createHand("balanced",seed*31+i*7919,i));prev=hands.map(()=>({down:true,dx:0,dy:1,flick:false}))}
reset()
function sound(kind){
  if(!audio||audio.state!=="running")return
  const now=audio.currentTime,o=audio.createOscillator(),v=audio.createGain()
  o.type="sine";o.frequency.setValueAtTime(kind==="open"?160:72,now)
  o.frequency.exponentialRampToValueAtTime(kind==="open"?300:52,now+.085)
  v.gain.setValueAtTime(.001,now);v.gain.exponentialRampToValueAtTime(.045,now+.008);v.gain.exponentialRampToValueAtTime(.001,now+.11)
  o.connect(v).connect(audio.destination);o.start(now);o.stop(now+.12)
}
canvas.addEventListener("pointerdown",e=>{
  if(!audio){const AC=window.AudioContext??window.webkitAudioContext;if(AC)audio=new AC()}
  audio?.resume().catch(()=>{})
  if(watch||down)return
  canvas.setPointerCapture(e.pointerId);origin=last={x:e.clientX,y:e.clientY,t:e.timeStamp,id:e.pointerId}
  down=true;dx=dy=0;armed=true
})
canvas.addEventListener("pointermove",e=>{
  if(!down||e.pointerId!==origin.id)return
  const x=e.clientX-origin.x,y=e.clientY-origin.y,[a,b]=unit(x,y),d=Math.min(1,Math.hypot(x,y)/45)
  dx=a*d;dy=b*d
  const elapsed=e.timeStamp-last.t,dist=Math.hypot(e.clientX-last.x,e.clientY-last.y)
  if(elapsed>0&&dist/elapsed<.5)armed=true
  if(armed&&elapsed>0&&elapsed<90&&dist/elapsed>1.7&&dist>18){flick=true;armed=false}
  last={x:e.clientX,y:e.clientY,t:e.timeStamp}
})
function lift(e){if(origin?.id!==e.pointerId)return;down=false;dx=dy=0;origin=last=null;flick=false}
canvas.addEventListener("pointerup",lift);canvas.addEventListener("pointercancel",lift);canvas.addEventListener("lostpointercapture",lift)
const cx=W/2,cy=H/2
// Specks lie still in the water, so the eye sees who moves and how fast.
const mote=random(5),motes=Array.from({length:70},()=>({x:mote()*W,y:mote()*H,r:.8+mote()*1.4}))
let trails=[[],[],[]]
function point(p){return [cx+delta(s.heart.x,p.x,W),cy+delta(s.heart.y,p.y,H)]}
function disk(x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
function draw(){
  const r=canvas.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),w=Math.round(r.width*dpr),h=Math.round(r.height*dpr)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  // Uniform fit keeps all three swimmers in frame even at unusual phone aspect ratios.
  const scale=.92*Math.min(w/W,h/H)
  g.setTransform(1,0,0,1,0,0);g.fillStyle="#24282b";g.fillRect(0,0,w,h)
  g.setTransform(scale,0,0,scale,(w-W*scale)/2,(h-H*scale)/2)
  g.fillStyle="#343a3d";g.fillRect(0,0,W,H)
  for(const m of motes){const [x,y]=point(m);disk(x,y,m.r,"#5a656a")}
  for(let i=0;i<3;i++){g.strokeStyle=colors[i];g.lineCap="round";const T=trails[i];for(let j=1;j<T.length;j++){const [a,b]=point(T[j-1]),[c,d]=point(T[j]);if(Math.hypot(a-c,b-d)>40)continue;g.globalAlpha=.55*j/T.length;g.lineWidth=1+5*j/T.length;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()}}g.globalAlpha=1
  const tower=s.heart.tower
  if(tower>=0){const [x,y]=point(s.players[tower]);g.strokeStyle="#e0d8ba";g.lineWidth=2;g.beginPath();g.moveTo(cx,cy);g.lineTo(x,y);g.stroke()}
  disk(cx,cy,10+beatGlow*4,"#eee5cc")
  for(let i=0;i<3;i++){
    const p=s.players[i],[x,y]=point(p),len=Math.hypot(p.vx,p.vy)||1
    g.strokeStyle=colors[i];g.lineWidth=5;g.lineCap="round";g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x-p.vx/len*12,y-p.vy/len*12,x-p.vx/len*24,y-p.vy/len*24);g.stroke()
    if(i===0){g.strokeStyle="#fff";g.lineWidth=2;g.beginPath();g.arc(x,y,11,0,Math.PI*2);g.stroke()}
    disk(x,y,7,colors[i])
    const loose=i===tower?s.heart.towRings:0,firm=s.rings[i]-loose
    for(let j=0;j<firm;j++){const a=j*2.399;disk(x+Math.cos(a)*(14+Math.sqrt(j)*4),y+Math.sin(a)*(14+Math.sqrt(j)*4),2.1,colors[i])}
    for(let j=0;j<loose;j++){const a=j*2.399+s.tick/HZ*2;disk(cx+Math.cos(a)*(15+Math.sqrt(j)*4),cy+Math.sin(a)*(15+Math.sqrt(j)*4),2.2,colors[i])}
  }
  for(const b of burst){g.globalAlpha=Math.min(1,b.life);disk(b.x,b.y,b.r,colors[b.i])}g.globalAlpha=1
}
let lastTime=null,acc=0
function frame(now){
  if(lastTime!==null)acc+=Math.min(.1,(now-lastTime)/1000);lastTime=now
  while(acc>=1/HZ){
    acc-=1/HZ
    const next=cue.find(t=>t>s.tick)??150*HZ,inputs=hands.map((h,i)=>i===0&&!watch?{down,dx,dy,flick}:h(s,next/HZ,prev,event))
    flick=false
    const e=event(s.tick+1)
    if(openings.has(s.tick+1+Math.round(.5*HZ)))sound("open")
    const result=step(s,inputs,e);prev=inputs
    if(s.tick%4===0)s.players.forEach((p,i)=>{trails[i].push({x:p.x,y:p.y});if(trails[i].length>26)trails[i].shift()})
    if(e.beat){beatGlow=1;sound("beat")}beatGlow=Math.max(0,beatGlow-.035)
    if(result){if(e.openingSize===null)sound("open");result.colours.forEach((n,i)=>{for(let j=0;j<Math.min(80,Math.ceil(n*2));j++){const a=rng()*Math.PI*2,v=20+rng()*100;burst.push({x:cx,y:cy,i,r:2+rng()*3,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1.5})}})}
    burst=burst.filter(b=>b.life>0);for(const b of burst){b.x+=b.vx/HZ;b.y+=b.vy/HZ;b.life-=1/HZ}
    if(s.tick>=150*HZ){s=begin(seed,constants);reset()}
  }
  draw();requestAnimationFrame(frame)
}
document.addEventListener("visibilitychange",()=>{lastTime=null;acc=0;down=false;origin=last=null;flick=false})
requestAnimationFrame(frame)
