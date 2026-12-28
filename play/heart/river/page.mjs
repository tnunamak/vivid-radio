import{W}from"./rules.mjs"
import{createBridge}from"./bridge.mjs"
import{createPicture}from"./picture.mjs"
import{createThumb}from"./thumb.mjs"
// The grey page: a match to made-up songs.
const q=new URLSearchParams(location.search),watch=q.has("watch")
// Four made-up songs stand in for the radio. It runs on and on: a match begins wherever the song is, and may last into the next one.
const LONG=150,made={slow:[[.9,1.02,.95],[130,1]],normal:[[.54],[35,.85],[70,1],[105,.8],[140,1]],dance:[[.36],...[1,2,3,4,5,6,7,8].map(i=>[18*i,.65+(i-1)%3*.175])],uneven:[[.42,.64,.5,.88,.48,.57],[21,.7],[57,.95],[109,1],[143,.8]]}
const songs=Object.values(made).map(([steps,...cues])=>{const rows=Array.from({length:LONG*60},()=>({beat:false,level:0}));for(let t=steps[0],i=1;t<LONG;t+=steps[i++%steps.length])rows[t*60|0].beat=true;rows.cues=cues.map(([t,size])=>({t,size}));return rows})
let song=Math.max(0,Object.keys(made).indexOf(q.get("song")??"normal"))
const radio={id:song,rows:songs[song],at:Math.max(0,Math.min(LONG-1,+(q.get("from")??0)||0)),playing:true},from=radio.at
const tune=dt=>{radio.at+=dt;if(radio.at>=LONG){radio.at-=LONG;song=(song+1)%songs.length;radio.id=song;radio.rows=songs[song]}}
const c=document.querySelector("canvas"),g=c.getContext("2d"),bridge=createBridge({cuesFrom:rows=>rows.cues}),v=bridge.view
let seed=+(q.get("watch")??q.get("seed")??1)||1,thumb,picture,begun=0
function start(career){
  bridge.begin({seed,...career});begun=0;thumb=watch?createThumb("person",seed*7):null;picture=createPicture(v,bridge.stream)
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
let last=null
function frame(now){const dt=last===null?0:(now-last)/1000,seen=Math.min(.1,dt);last=now;tune(dt)
  if(thumb&&v.phase==="ready")bridge.touch("d",200,660);if(thumb&&v.phase==="playing"){thumb.look(player,seen);thumb.step(player);thumb.step(player)}
  bridge.picture(now/1000,radio);if(early&&v.phase==="ready"){touch("d",early);early=null}if(v.phase==="playing"&&!begun)begun=radio.at
  const b=c.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),k=b.width*d/W;c.width=b.width*d;c.height=b.height*d;g.setTransform(k,0,0,k,0,0);picture.run(seen);picture.draw(g)
  const f=bridge.match.s.finger;if(watch&&f.down){g.globalAlpha=.3;g.fillStyle="#fff";g.beginPath();g.arc(f.x,f.y,22,0,7);g.fill();g.globalAlpha=1}requestAnimationFrame(frame)}
requestAnimationFrame(frame)
export const look=()=>({s:bridge.match.s,phase:v.phase,at:begun||from,over:v.over,level:bridge.career.evening-1,scores:picture.scores,song:radio.at,word:v.word.text,view:v})
