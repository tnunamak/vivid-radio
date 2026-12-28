import{HZ,W,H,random}from"./rules.mjs"
import{createBridge}from"./bridge.mjs"
import{createThumb}from"./thumb.mjs"
import{TIMELINES,timeline}from"../hands.mjs"
// The grey page: it draws a match from nothing but the bridge's view, as the sea will.
const q=new URLSearchParams(location.search),watch=q.has("watch")
// Four made-up songs stand in for the radio. It runs on and on: a match begins wherever the song is, and may last into the next one.
const LONG=150,songs=TIMELINES.map(t=>{const{beats,openings}=timeline(t),rows=Array.from({length:LONG*60},()=>({beat:false,level:0}));for(const b of beats)if(rows[b/HZ*60|0])rows[b/HZ*60|0].beat=true;rows.cues=[...openings].map(([t,size])=>({t:t/HZ,size})).filter(c=>c.t<LONG);return rows})
let song=Math.max(0,TIMELINES.findIndex(t=>t.name===(q.get("song")??"normal")))
const radio={id:song,rows:songs[song],at:Math.max(0,Math.min(LONG-1,+(q.get("from")??0)||0)),playing:true},from=radio.at
const tune=dt=>{radio.at+=dt;if(radio.at>=LONG){radio.at-=LONG;song=(song+1)%songs.length;radio.id=song;radio.rows=songs[song]}}
const c=document.querySelector("canvas"),g=c.getContext("2d"),bridge=createBridge({cuesFrom:rows=>rows.cues}),v=bridge.view,LANE=62
const C=["#ff8f7e","#6fd6ce","#e6c65c"],PALE="#fff3d6",r=random(9),motes=Array.from({length:60},()=>({x:r()*W,y:r()*H,z:.4+r()*.8}))
let seed=+(q.get("watch")??q.get("seed")??1)||1,thumb,trail,flight,petals,flash,flying,pop,read=0,pictures=0,begun=0
function start(career){
  bridge.begin({seed,...career});begun=0;thumb=watch?createThumb("person",seed*7):null
  trail=[[],[],[]];flight=[];petals=[];flash=[];flying=[];pop=[0,0,0]
}
start({evening:+(q.get("level")??1)||1,learned:+(q.get("learned")??(q.has("level")?2:0))})
const touch=(letter,e)=>{const b=c.getBoundingClientRect();return bridge.touch(letter,(e.clientX-(b.left??0))*W/b.width,(e.clientY-(b.top??0))*W/b.width,e)},player={get s(){return bridge.match.s},send:(letter,x,y)=>bridge.touch(letter,x,y)}
// After a match a touch asks for the next one, and the same finger may begin it.
let early=null
c.addEventListener("pointerdown",e=>{if(v.phase==="off"||v.phase==="over"&&v.over>2){seed++;start()}c.setPointerCapture(e.pointerId);if(!touch("d",e)&&v.phase==="asking")early=e})
c.addEventListener("pointermove",e=>touch("m",e))
for(const[n,letter]of[["pointerup","u"],["pointercancel","c"]])c.addEventListener(n,e=>{if(early?.pointerId===e.pointerId)early=null;touch(letter,e)})
// Nobody plays on behind a hidden page.
document.addEventListener?.("visibilitychange",()=>{if(document.hidden)bridge.stop()})
// What counts for good: all rings but those at stake and those still flying up to the score.
const score=i=>Math.round(v.scores[i]-flying.reduce((n,f)=>n+(f.i===i?f.n:0),0)),first=()=>{const a=[0,1,2].map(score);return a.indexOf(Math.max(...a))},place=i=>[W/2+(i===0?0:i===1?-120:120),30]
const dot=(x,y,r,f)=>{g.fillStyle=f;g.beginPath();g.arc(x,y,r,0,7);g.fill()},path=(...p)=>{g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()}
const number=(n,x,y,size,colour)=>{g.font=`700 ${size}px system-ui,sans-serif`;g.textAlign="center";g.textBaseline="middle";g.fillStyle=colour;g.fillText(n,x,y+size*.05)}
const fade=(points,most,wide,colour)=>{g.strokeStyle=colour;g.lineCap="round";for(let j=1;j<points.length;j++){g.globalAlpha=most*j/points.length;g.lineWidth=2+wide*j/points.length;path(points[j-1],points[j])}g.globalAlpha=1}
function draw(){
  const b=c.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);c.width=b.width*d;c.height=b.height*d;const k=c.width/W;g.setTransform(k,0,0,k,0,0)
  const h=v.heart,l=v.line,over=v.over,glow=.03**v.beat,near=v.petals/15,hit=flash[0]
  g.fillStyle="#2b353a";g.fillRect(0,0,W,H);for(const m of motes){g.fillStyle="#55656c";g.fillRect(m.x,m.y,1.5,6+10*m.z)}
  g.beginPath();for(let y=-10;y<=H+10;y+=20){const x=bridge.stream(y)-LANE;y<0?g.moveTo(x,y):g.lineTo(x,y)}for(let y=H+10;y>=-10;y-=20)g.lineTo(bridge.stream(y)+LANE,y);g.closePath();g.fillStyle="#3f5a63";g.fill()
  // The water grows light while the song's opening comes near, and takes the thief's colour for a moment after a robbery.
  if(near){g.globalAlpha=.3*near;g.fillStyle="#f4ead0";g.fill()}if(hit){g.globalAlpha=.5*hit.life;g.fillStyle=C[hit.i];g.fill()}g.globalAlpha=1
  // The petals of an opening drift below the swimmers and are pale after a third of a second; a dark rim keeps a swimmer apart from petals of its own colour.
  for(const p of petals){g.globalAlpha=Math.min(1,p.life)*(.2+.65*Math.max(0,1-(2-p.life)/.33));dot(p.x,p.y,p.r,C[p.i])}g.globalAlpha=1
  for(let i=0;i<3;i++)fade(trail[i],.5,9,C[i])
  fade(flight,.6,14,PALE)
  let hx=h.x,hy=h.y
  if(l.on){const p=v.swimmers[h.holder],w=l.warn,u=l.at,at=v=>[p.x+v*(h.x-p.x),p.y+v*(h.y-p.y)]
    g.lineCap="round";g.strokeStyle=C[h.holder];g.lineWidth=5;path([p.x,p.y],[h.x,h.y])
    // The warning is on the line: white runs out from the place the strike will cross, and fills the line when the leap begins. The heart shrinks back from it.
    if(w>0){g.strokeStyle="#fff";g.lineWidth=5+5*w;path(at(u*(1-w)),at(u+(1-u)*w));const o=v.swimmers[l.from],x=h.x-o.x,y=h.y-o.y,d=Math.hypot(x,y)||1;hx+=x/d*9*w+2.5*w*Math.sin(pictures*1.8);hy+=y/d*9*w}}
  const n=h.stake,big=(n?17+2.2*Math.sqrt(n):14)+glow*4-3*(l.on?l.warn:0)
  // Fifteen petals close round the heart, one a second, until the song opens it.
  if(near)for(let j=0;j<15;j++){const z=Math.min(1,near*15-j);if(z<=0)break;const a=j*2*Math.PI/15-Math.PI/2,R=big+7+3*glow;g.save();g.translate(hx+R*Math.cos(a),hy+R*Math.sin(a));g.rotate(a);g.scale(z,z);g.fillStyle="#f7b9d0";g.beginPath();g.ellipse(0,0,8,4,0,0,7);g.fill();g.restore()}
  else if(n){g.globalAlpha=.45;dot(hx,hy,big+5,C[h.holder]);g.globalAlpha=1}
  if(!over)dot(hx,hy,big,PALE);if(n)number(n,hx,hy,n>99?18:22,"#2b353a")
  // A robbery: the line snaps, and its two ends fly back.
  for(const f of flash){const e=1-(1-f.life)**.5;g.globalAlpha=Math.min(1,2*f.life);g.strokeStyle=C[f.was];g.lineWidth=6;const m=[f.x,f.y],back=(o,a)=>path(o,[o[0]+(m[0]-o[0])*e+14*a*(1-f.life),o[1]+(m[1]-o[1])*e]);back(f.a,1);back(f.b,-1);g.strokeStyle="#fff";g.lineWidth=8*f.life;g.beginPath();g.arc(f.x,f.y,30+40*(1-f.life),0,7);g.stroke()}g.globalAlpha=1
  for(let i=0;i<3;i++){const p=v.swimmers[i],coil=p.mode==="coil",leap=p.mode==="leap",tumble=p.mode==="tumble",tired=p.mode==="tired",w=coil?p.k:leap?1:0,a=tumble?(1-p.k)*19:Math.atan2(p.dy,p.dx)
    // The sign on the thief: the body stretches towards the line and a ring closes round it. The leap draws a wake.
    if(coil){g.globalAlpha=.3+.7*w;g.strokeStyle="#fff";g.lineWidth=2+3*w;g.beginPath();g.arc(p.x,p.y,48-20*w,0,7);g.stroke();g.globalAlpha=1}
    if(leap)fade(trail[i].slice(-10),.9,16,"#a9c3cb")
    g.save();g.translate(p.x,p.y);g.rotate(a);g.scale(leap?1.9:1+.55*w,1-.3*w);g.globalAlpha=tumble?.5:tired?.6:1;g.fillStyle=C[i];g.beginPath();g.ellipse(0,0,19,11,0,0,7);g.fill();g.beginPath();g.moveTo(-14,0);g.lineTo(-30,-10);g.lineTo(-30,10);g.fill();if(petals.length){g.globalAlpha=Math.min(1,petals[0].life);g.strokeStyle="#20262a";g.lineWidth=4;g.beginPath();g.ellipse(0,0,21,13,0,0,7);g.stroke()}g.restore();g.globalAlpha=1
    // A strike broken off: the ring bursts, and the swimmer is pale and slow for a while.
    if(tired){const u=1-p.k;g.globalAlpha=u;g.strokeStyle="#fff";g.lineWidth=3;for(let j=0;j<4;j++){g.beginPath();g.arc(p.x,p.y,62-30*u,j*1.57+.3,j*1.57+.95);g.stroke()}g.globalAlpha=1}
    if(tumble){g.strokeStyle="#c9d6d8";g.lineWidth=1.5;for(let j=0;j<3;j++){const e=a*.6+j*2.1;g.beginPath();g.arc(p.x+30*Math.cos(e),p.y+30*Math.sin(e),3,0,7);g.stroke()}}
    if(i===0){g.strokeStyle="#fff";g.lineWidth=2;g.beginPath();g.arc(p.x,p.y,26,0,7);g.stroke()}}
  // Three scores at the top edge; a bright field marks the one who leads. What is saved or robbed flies there as a number.
  const lead=first();for(let i=0;i<3;i++){const[x,y]=place(i),n=score(i),z=(i===lead&&n?30:22)+10*pop[i]+(over&&i===lead?24*Math.min(1,over):0),Y=y+(over&&i===lead?90*Math.min(1,over):0);if(i===lead&&n){g.fillStyle=C[i];g.beginPath();g.roundRect(x-z*1.05,Y-z*.66,z*2.1,z*1.32,z*.66);g.fill();number(n,x,Y,z,"#20262a")}else number(n,x,Y,z,C[i]);if(i===0){g.strokeStyle="#fff";g.lineWidth=2;g.beginPath();g.roundRect(x-z*1.05-4,Y-z*.66-4,z*2.1+8,z*1.32+8,z*.66+4);g.stroke()}}
  for(const f of flying){const t=Math.max(0,1-f.life),e=t*t*(3-2*t),[x,y]=place(f.i),X=f.x+(x-f.x)*e,Y=f.y+(y-f.y)*e;g.lineWidth=6;g.strokeStyle="#20262a";g.lineJoin="round";g.font=`700 ${34-8*e}px system-ui,sans-serif`;g.textAlign="center";g.textBaseline="middle";g.strokeText("+"+f.n,X,Y+2);number("+"+f.n,X,Y,34-8*e,C[f.i])}
}
// The words of a first match, and the finger that shows what they mean.
let said=""
function teach(dt){
  const word=v.word;read=word.text===said?read+dt:0;said=word.text;if(!word.text||v.phase!=="ready"&&v.phase!=="playing")return
  const t=read%1.1/1.1,e=t*t*(3-2*t),in_=Math.min(1,read*8),swipes=word.hand==="swipe"||word.hand==="drag",x=W/2+(swipes?(e-.5)*80*word.dx:0),y=668+(swipes?(e-.5)*80*word.dy:word.hand==="lift"?-34*e:word.hand==="hold"?-26*Math.max(0,1-3*t):0),on=word.hand==="lift"?1-e:word.hand==="hold"?Math.min(1,3*t):1
  g.globalAlpha=in_;g.font="700 40px system-ui,sans-serif";g.textAlign="center";g.textBaseline="middle";g.lineJoin="round";g.lineWidth=8;g.strokeStyle="#20262a";g.strokeText(word.text,W/2,598);g.fillStyle="#fff";g.fillText(word.text,W/2,598)
  if(swipes&&word.hand==="swipe"){g.globalAlpha=.5*in_;g.strokeStyle="#fff";g.lineWidth=12;g.lineCap="round";path([W/2-40*word.dx,668-40*word.dy],[x,y])}
  g.globalAlpha=in_*(.25+.55*on);g.strokeStyle="#fff";g.lineWidth=3;g.beginPath();g.arc(x,668*(swipes?0:1)+y*(swipes?1:0),24+10*(1-on),0,7);g.stroke()
  g.globalAlpha=.9*in_;g.fillStyle="#fff";g.strokeStyle="#20262a";g.lineWidth=3;g.beginPath();g.roundRect(x-13,y-13,26,90,13);g.fill();g.stroke();g.globalAlpha=1
}
// What happened since the last picture, and what of it goes on for a while.
function happen(dt){
  for(let j=0;j<v.count;j++){const e=v.events[j],{kind,who,n,x,y}=e
    if(kind==="theft"){const p=v.swimmers[e.from];flash=[{x,y,i:who,was:e.from,a:[p.x,p.y],b:[v.heart.x,v.heart.y],life:1}]}
    if(n&&(kind==="theft"||kind==="save"||kind==="free"||kind==="opening"&&who>=0))flying.push({n,i:who,x,y:y+42,life:1.15})
    if(kind==="opening"){flight=[];e.colours.forEach((n,i)=>{for(let j=0;j<n*3*e.size;j++){const a=r()*7,s=60+r()*330*(i===who?1.3:1);petals.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,r:5+r()*9,i,life:2})}})}}
  pop=pop.map(p=>p*.92);for(const f of flying){f.life-=1.4*dt;if(f.life<=0)pop[f.i]=1}flying=flying.filter(f=>f.life>0)
  const flow=line=>line.map(([x,y])=>[x,y+168*dt]);if(v.phase!=="playing")return
  flight=v.heart.holder<0?flow([...flight,[v.heart.x,v.heart.y]].slice(-20)):[];v.swimmers.forEach((p,i)=>{trail[i]=flow([...trail[i],[p.x,p.y]].slice(-33))})
}
function water(dt){for(const m of motes){m.y+=225*m.z*dt;if(m.y>H)m.y=-16}for(const p of petals){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=1-1.8*dt;p.vy*=1-1.8*dt;p.life-=dt}petals=petals.filter(p=>p.life>0);for(const f of flash)f.life-=2.4*dt;flash=flash.filter(f=>f.life>0)}
let last=null
function frame(now){const dt=last===null?0:(now-last)/1000,seen=Math.min(.1,dt);last=now;pictures++;tune(dt);water(seen)
  if(thumb&&v.phase==="ready")bridge.touch("d",200,660);if(thumb&&v.phase==="playing"){thumb.look(player,seen);thumb.step(player);thumb.step(player)}
  bridge.picture(now/1000,radio);if(early&&v.phase==="ready"){touch("d",early);early=null}if(v.phase==="playing"&&!begun)begun=radio.at
  happen(seen);draw();teach(seen);const f=bridge.match.s.finger;if(watch&&f.down){g.globalAlpha=.3;dot(f.x,f.y,22,"#fff");g.globalAlpha=1}requestAnimationFrame(frame)}
requestAnimationFrame(frame)
export const look=()=>({s:bridge.match.s,phase:v.phase,at:begun||from,over:v.over,level:bridge.career.evening-1,scores:[0,1,2].map(score),song:radio.at,word:v.word.text,view:v})
