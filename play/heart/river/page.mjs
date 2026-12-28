import{HZ,W,H,random,current,coiled,leaping,crossing}from"./rules.mjs"
import{play,after,lessonFor,warm}from"./match.mjs"
import{says}from"./first.mjs"
import{createThumb}from"./thumb.mjs"
import{matchFrom}from"./song.mjs"
import{TIMELINES,timeline}from"../hands.mjs"
const q=new URLSearchParams(location.search),watch=q.has("watch"),secs=t=>t/HZ
// Four made-up songs stand in for the radio. It runs on and on: a match begins wherever the song is, and may last into the next one.
const songs=TIMELINES.map(t=>{const{beats,openings}=timeline(t);return{secs:150,beats:[...beats].map(secs),cues:[...openings].map(([t,size])=>({t:secs(t),size}))}})
let song=Math.max(0,TIMELINES.findIndex(t=>t.name===(q.get("song")??"normal"))),from0=Math.max(0,Math.min(149,+(q.get("from")??0)||0)),beats,openings,end
const c=document.querySelector("canvas"),g=c.getContext("2d")
const C=["#ff8f7e","#6fd6ce","#e6c65c"],PALE="#fff3d6",r=random(9),motes=Array.from({length:60},()=>({x:r()*W,y:r()*H,z:.4+r()*.8}))
let seed=+(q.get("watch")??q.get("seed")??1)||1,career={evening:+(q.get("level")??1)||1,learned:+(q.get("learned")??(q.has("level")?2:0))}
let m,s,thumb,trail,flight,petals,flash,flying,pop,sign,over,read=0,held=false,going=watch;const word={}
// The player begins with the heart. Time stands still until the first touch.
function start(){
  ({beats,openings,end}=matchFrom(songs[song],from0,songs[(song+1)%songs.length]))
  m=play({seed,evening:career.evening,teach:lessonFor(career),beats,openings,end});s=m.s;thumb=watch?createThumb("person",seed*7):null;if(watch)m.send("d",200,660)
  trail=[[],[],[]];flight=[];petals=[];flash=[];flying=[];pop=[0,0,0];sign={w:0,u:.5,x:0,y:0};over=0;held=false
}
start()
const touch=(letter,e)=>{const b=c.getBoundingClientRect();m.send(letter,(e.clientX-(b.left??0))*W/b.width,(e.clientY-(b.top??0))*W/b.width)}
c.addEventListener("pointerdown",e=>{if(over>2){career=after(career,s);seed++;from0+=m.clock/HZ+over;while(from0>=songs[song].secs){from0-=songs[song].secs;song=(song+1)%songs.length}start()}going=held=true;c.setPointerCapture(e.pointerId);touch("d",e)})
c.addEventListener("pointermove",e=>{if(held)touch("m",e)})
for(const[n,letter]of[["pointerup","u"],["pointercancel","c"]])c.addEventListener(n,e=>{if(held)touch(letter,e);held=false})
// Nobody plays on behind a hidden page.
document.addEventListener?.("visibilitychange",()=>{if(document.hidden)m.leave()})
// What counts for good: all rings but those at stake and those still flying up to the score.
const score=i=>Math.round(s.score[i]-flying.reduce((n,f)=>n+(f.i===i?f.n:0),0)),first=()=>{const a=[0,1,2].map(score);return a.indexOf(Math.max(...a))},place=i=>[W/2+(i===0?0:i===1?-120:120),30]
const dot=(x,y,r,f)=>{g.fillStyle=f;g.beginPath();g.arc(x,y,r,0,7);g.fill()},path=(...p)=>{g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()}
const number=(n,x,y,size,colour)=>{g.font=`700 ${size}px system-ui,sans-serif`;g.textAlign="center";g.textBaseline="middle";g.fillStyle=colour;g.fillText(n,x,y+size*.05)}
const fade=(points,most,wide,colour)=>{g.strokeStyle=colour;g.lineCap="round";for(let j=1;j<points.length;j++){g.globalAlpha=most*j/points.length;g.lineWidth=2+wide*j/points.length;path(points[j-1],points[j])}g.globalAlpha=1}
function draw(){
  const b=c.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);c.width=b.width*d;c.height=b.height*d;const k=c.width/W;g.setTransform(k,0,0,k,0,0)
  const h=s.heart,glow=.97**m.since,next=[...openings.keys()].find(t=>t>m.clock),near=next?Math.max(0,1-(next-m.clock)/(15*HZ)):0,hit=flash[0]
  g.fillStyle="#2b353a";g.fillRect(0,0,W,H);for(const m of motes){g.fillStyle="#55656c";g.fillRect(m.x,m.y,1.5,6+10*m.z)}
  g.beginPath();for(let y=-10;y<=H+10;y+=20){const x=current(s,y)-s.k.lane;y<0?g.moveTo(x,y):g.lineTo(x,y)}for(let y=H+10;y>=-10;y-=20)g.lineTo(current(s,y)+s.k.lane,y);g.closePath();g.fillStyle="#3f5a63";g.fill()
  // The water grows light while the song's opening comes near, and takes the thief's colour for a moment after a robbery.
  if(near){g.globalAlpha=.3*near;g.fillStyle="#f4ead0";g.fill()}if(hit){g.globalAlpha=.5*hit.life;g.fillStyle=C[hit.i];g.fill()}g.globalAlpha=1
  // The petals of an opening drift below the swimmers and are pale after a third of a second; a dark rim keeps a swimmer apart from petals of its own colour.
  for(const p of petals){g.globalAlpha=Math.min(1,p.life)*(.2+.65*Math.max(0,1-(2-p.life)/.33));dot(p.x,p.y,p.r,C[p.i])}g.globalAlpha=1
  for(let i=0;i<3;i++)fade(trail[i],.5,9,C[i])
  fade(flight,.6,14,PALE)
  let hx=h.x,hy=h.y
  if(h.tower>=0){const p=s.players[h.tower],w=sign.w,u=sign.u,at=v=>[p.x+v*(h.x-p.x),p.y+v*(h.y-p.y)]
    g.lineCap="round";g.strokeStyle=C[h.tower];g.lineWidth=5;path([p.x,p.y],[h.x,h.y])
    // The warning is on the line: white runs out from the place the strike will cross, and fills the line when the leap begins. The heart shrinks back from it.
    if(w>0){g.strokeStyle="#fff";g.lineWidth=5+5*w;path(at(u*(1-w)),at(u+(1-u)*w));const x=h.x-sign.x,y=h.y-sign.y,d=Math.hypot(x,y)||1;hx+=x/d*9*w+2.5*w*Math.sin(s.tick*.9);hy+=y/d*9*w}}
  const n=h.loose,big=(n?17+2.2*Math.sqrt(n):14)+glow*4-3*sign.w
  // Fifteen petals close round the heart, one a second, until the song opens it.
  if(near)for(let j=0;j<15;j++){const v=Math.min(1,near*15-j);if(v<=0)break;const a=j*2*Math.PI/15-Math.PI/2,R=big+7+3*glow;g.save();g.translate(hx+R*Math.cos(a),hy+R*Math.sin(a));g.rotate(a);g.scale(v,v);g.fillStyle="#f7b9d0";g.beginPath();g.ellipse(0,0,8,4,0,0,7);g.fill();g.restore()}
  else if(n){g.globalAlpha=.45;dot(hx,hy,big+5,C[h.tower]);g.globalAlpha=1}
  if(!over)dot(hx,hy,big,PALE);if(n)number(n,hx,hy,n>99?18:22,"#2b353a")
  // A robbery: the line snaps, and its two ends fly back.
  for(const f of flash){const e=1-(1-f.life)**.5;g.globalAlpha=Math.min(1,2*f.life);g.strokeStyle=C[f.was];g.lineWidth=6;const m=[f.x,f.y],back=(o,a)=>path(o,[o[0]+(m[0]-o[0])*e+14*a*(1-f.life),o[1]+(m[1]-o[1])*e]);back(f.a,1);back(f.b,-1);g.strokeStyle="#fff";g.lineWidth=8*f.life;g.beginPath();g.arc(f.x,f.y,30+40*(1-f.life),0,7);g.stroke()}g.globalAlpha=1
  for(let i=0;i<3;i++){const p=s.players[i],coil=coiled(s,i),leap=leaping(s,i),w=coil?p.strike/(s.k.coil*HZ):leap?1:0,a=p.tumble?p.tumble/HZ*16:coil?Math.atan2(p.ay-p.y,p.ax-p.x):leap?Math.atan2(p.vy,p.vx):Math.atan2(p.vy-150,p.vx)
    // The sign on the thief: the body stretches towards the line and a ring closes round it. The leap draws a wake.
    if(coil){g.globalAlpha=.3+.7*w;g.strokeStyle="#fff";g.lineWidth=2+3*w;g.beginPath();g.arc(p.x,p.y,48-20*w,0,7);g.stroke();g.globalAlpha=1}
    if(leap)fade(trail[i].slice(-10),.9,16,"#a9c3cb")
    g.save();g.translate(p.x,p.y);g.rotate(a);g.scale(leap?1.9:1+.55*w,1-.3*w);g.globalAlpha=p.tumble?.5:p.tired?.6:1;g.fillStyle=C[i];g.beginPath();g.ellipse(0,0,19,11,0,0,7);g.fill();g.beginPath();g.moveTo(-14,0);g.lineTo(-30,-10);g.lineTo(-30,10);g.fill();if(petals.length){g.globalAlpha=Math.min(1,petals[0].life);g.strokeStyle="#20262a";g.lineWidth=4;g.beginPath();g.ellipse(0,0,21,13,0,0,7);g.stroke()}g.restore();g.globalAlpha=1
    // A strike broken off: the ring bursts, and the swimmer is pale and slow for a while.
    if(p.tired){const u=p.tired/(s.k.tired*HZ);g.globalAlpha=u;g.strokeStyle="#fff";g.lineWidth=3;for(let j=0;j<4;j++){g.beginPath();g.arc(p.x,p.y,62-30*u,j*1.57+.3,j*1.57+.95);g.stroke()}g.globalAlpha=1}
    if(p.tumble){g.strokeStyle="#c9d6d8";g.lineWidth=1.5;for(let j=0;j<3;j++){const e=a*.6+j*2.1;g.beginPath();g.arc(p.x+30*Math.cos(e),p.y+30*Math.sin(e),3,0,7);g.stroke()}}
    if(i===0){g.strokeStyle="#fff";g.lineWidth=2;g.beginPath();g.arc(p.x,p.y,26,0,7);g.stroke()}}
  // Three scores at the top edge; a bright field marks the one who leads. What is saved or robbed flies there as a number.
  const lead=first();for(let i=0;i<3;i++){const[x,y]=place(i),n=score(i),z=(i===lead&&n?30:22)+10*pop[i]+(over&&i===lead?24*Math.min(1,over):0),Y=y+(over&&i===lead?90*Math.min(1,over):0);if(i===lead&&n){g.fillStyle=C[i];g.beginPath();g.roundRect(x-z*1.05,Y-z*.66,z*2.1,z*1.32,z*.66);g.fill();number(n,x,Y,z,"#20262a")}else number(n,x,Y,z,C[i]);if(i===0){g.strokeStyle="#fff";g.lineWidth=2;g.beginPath();g.roundRect(x-z*1.05-4,Y-z*.66-4,z*2.1+8,z*1.32+8,z*.66+4);g.stroke()}}
  for(const f of flying){const t=Math.max(0,1-f.life),e=t*t*(3-2*t),[x,y]=place(f.i),X=f.x+(x-f.x)*e,Y=f.y+(y-f.y)*e;g.lineWidth=6;g.strokeStyle="#20262a";g.lineJoin="round";g.font=`700 ${34-8*e}px system-ui,sans-serif`;g.textAlign="center";g.textBaseline="middle";g.strokeText("+"+f.n,X,Y+2);number("+"+f.n,X,Y,34-8*e,C[f.i])}
}
// The words of a first match, and the finger that shows what they mean.
function teach(dt){
  const was=word.text;says(s,word);read=word.text===was?read+dt:0;if(!word.text||over)return
  const t=read%1.1/1.1,e=t*t*(3-2*t),in_=Math.min(1,read*8),swipes=word.hand==="swipe"||word.hand==="drag",x=W/2+(swipes?(e-.5)*80*word.dx:0),y=668+(swipes?(e-.5)*80*word.dy:word.hand==="lift"?-34*e:word.hand==="hold"?-26*Math.max(0,1-3*t):0),on=word.hand==="lift"?1-e:word.hand==="hold"?Math.min(1,3*t):1
  g.globalAlpha=in_;g.font="700 40px system-ui,sans-serif";g.textAlign="center";g.textBaseline="middle";g.lineJoin="round";g.lineWidth=8;g.strokeStyle="#20262a";g.strokeText(word.text,W/2,598);g.fillStyle="#fff";g.fillText(word.text,W/2,598)
  if(swipes&&word.hand==="swipe"){g.globalAlpha=.5*in_;g.strokeStyle="#fff";g.lineWidth=12;g.lineCap="round";path([W/2-40*word.dx,668-40*word.dy],[x,y])}
  g.globalAlpha=in_*(.25+.55*on);g.strokeStyle="#fff";g.lineWidth=3;g.beginPath();g.arc(x,668*(swipes?0:1)+y*(swipes?1:0),24+10*(1-on),0,7);g.stroke()
  g.globalAlpha=.9*in_;g.fillStyle="#fff";g.strokeStyle="#20262a";g.lineWidth=3;g.beginPath();g.roundRect(x-13,y-13,26,90,13);g.fill();g.stroke();g.globalAlpha=1
}
function tick(go){
  const h=s.heart,was=h.tower,n=h.loose,cuts=s.cuts,at=[h.x,h.y],own=was>=0?[s.players[was].x,s.players[was].y]:at
  thumb?.step(m);const o=go(),now=s.heart
  pop=pop.map(v=>v*.96)
  if(s.cuts>cuts){flash=[{...s.spark,was,a:own,b:at,life:1}]}
  if(n&&(o||now.tower!==was))flying.push({n,i:s.cuts>cuts?now.tower:was,x:at[0],y:at[1]+42,life:1.15})
  for(const f of flying){f.life-=1.4/HZ;if(f.life<=0)pop[f.i]=1}flying=flying.filter(f=>f.life>0)
  // The strike that has come farthest warns; when it is over or broken off, the white runs back.
  let w=0;if(now.tower>=0)s.players.forEach((p,i)=>{if(i!==now.tower&&p.strike>=0){const v=Math.min(1,(p.strike+1)/(s.k.coil*HZ));if(v>w){w=v;sign.x=p.x;sign.y=p.y}}});if(now.tower>=0)sign.u=crossing(s);sign.w=now.tower!==was?w:Math.max(w,sign.w-8/HZ)
  if(o)o.colours.forEach((n,i)=>{for(let j=0;j<n*3*o.size;j++){const a=r()*7,v=60+r()*330*(i===o.tower?1.3:1);petals.push({x:o.x,y:o.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:5+r()*9,i,life:2})}})
  if(s.tick%3===0)flight=now.tower<0?[...flight,[now.x,now.y]].slice(-14).map(([x,y])=>[x,y+4.2]):[]
  if(s.tick%3===0)s.players.forEach((p,i)=>{trail[i].push([p.x,p.y]);trail[i]=trail[i].slice(-22).map(([x,y])=>[x,y+4.2])})
}
function water(dt){for(const m of motes){m.y+=225*m.z*dt;if(m.y>H)m.y=-16}for(const p of petals){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=1-1.8*dt;p.vy*=1-1.8*dt;p.life-=dt}petals=petals.filter(p=>p.life>0);for(const f of flash)f.life-=2.4*dt;flash=flash.filter(f=>f.life>0)}
let last=null
function frame(now){const dt=last===null?0:(now-last)/1000,seen=Math.min(.1,dt);last=now
  // The first pictures are slow ones; the phone gets to know the rules before they count.
  if(!going||over)warm()
  // With the last opening the match is over; a touch begins the next one.
  water(seen);if(s.over){over+=seen;for(const f of flying)f.life-=1.4*seen;flying=flying.filter(f=>f.life>0)}else if(going){thumb?.look(m,seen);m.run(dt,undefined,tick)}
  draw();teach(seen);if(watch&&s.finger.down){g.globalAlpha=.3;dot(s.finger.x,s.finger.y,22,"#fff");g.globalAlpha=1}requestAnimationFrame(frame)}
requestAnimationFrame(frame)
export const look=()=>({s,end,at:from0,over,level:career.evening-1,scores:[0,1,2].map(score),song:m.clock,word:word.text})
