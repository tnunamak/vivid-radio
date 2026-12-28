import test from "node:test"
import assert from "node:assert/strict"
// The page with a stand-in for the browser: a finger, a clock, and a canvas that draws nothing.
// The canvas only notes how strongly each dot is painted that is as big as a petal, and whether a swimmer lies below it.
const pen={alpha:1,swimmers:0,petals:[]},petal=r=>r>5&&r<14&&r%1&&pen.fill!=="#fff3d6"
const on={},written=[],g=new Proxy({},{get:(_,name)=>(...a)=>{if(name==="fillText")written.push(a[0]);if(name==="setTransform"){pen.swimmers=0;pen.petals=[]}if(name==="ellipse"&&a[2]===19)pen.swimmers++;if(name==="arc"&&petal(a[2]))pen.petals.push([pen.alpha,pen.swimmers])},set:(_,name,v)=>{if(name==="globalAlpha")pen.alpha=v;if(name==="fillStyle")pen.fill=v;return true}}),canvas={clientWidth:400,getContext:()=>g,setPointerCapture(){},getBoundingClientRect:()=>({width:400,height:760}),addEventListener:(n,f)=>on[n]=f}
let next,now=0;Object.assign(globalThis,{location:{search:"?seed=8&level=1"},document:{querySelector:()=>canvas,addEventListener:(n,f)=>on[n]=f},devicePixelRatio:1,requestAnimationFrame:f=>{next=f}})
const{look}=await import("./page.mjs"),frames=n=>{while(n--)next(now+=1000/60)},finger=(n,x=200,y=650)=>on[n]({pointerId:1,clientX:x,clientY:y,timeStamp:now})
const swipe=(x,y)=>{for(let n=1;n<=5;n++){finger("pointermove",200+x*n/5,650+y*n/5);frames(1)}}
test("time stands still until the first touch, and the player has the heart",()=>{
  frames(200);assert.equal(look().s.tick,0);assert.equal(look().s.heart.tower,0);finger("pointerdown");frames(30);assert.ok(look().s.tick>50)
})
test("the match ends with the song's last opening; a touch begins the next one, and an old swipe does not steer it",()=>{
  let was=look().scores,n=0;while(!look().over&&n++<60*160){if(n%200===0){finger("pointerup");frames(2);finger("pointerdown")}frames(1);const a=look().scores;assert.ok(a.every((v,i)=>v>=was[i]),`${was} -> ${a}`);was=a}
  assert.equal(look().song,look().end);const at=look().at;swipe(80,60);finger("pointerup");frames(180);assert.ok(look().over>2);assert.deepEqual(look().scores,look().s.flowers)
  finger("pointerdown");assert.equal(look().over,0);assert.notEqual(look().at,at);const x=look().s.players[0].x;for(let i=1;i<=12;i++){finger("pointermove",200-i*3,650);frames(4)}assert.ok(look().s.players[0].x<x-60,`${x} -> ${look().s.players[0].x}`)
})
test("the petals of an opening never hide a swimmer: they lie below, and are pale after a third of a second",()=>{
  let opened=null,seen=0;for(let n=0,sum=0;n<60*50;n++){frames(1);const now=look().s.flowers.reduce((a,b)=>a+b,0);if(now>sum)opened=n;sum=now;for(const[alpha,swimmers]of pen.petals){seen++;assert.equal(swimmers,0);if(n-opened>21)assert.ok(alpha<.25,`${alpha} after ${n-opened} pictures`)}}
  assert.ok(seen>500,`${seen}`)
})
test("a first match waits for the finger, says what to do, and goes on when it lifts",async()=>{
  location.search="?seed=8";const{look}=await import("./page.mjs?first");finger("pointerdown");let n=0;while(look().word!=="Let go!"&&n++<900){const p=look().s.players[0].x;frames(1);if(n%4===0)finger("pointermove",200+(200-p)*.3,640)}
  frames(60);const{tick}=look().s;frames(120);assert.equal(look().s.tick,tick);assert.equal(look().s.heart.tower,0);written.length=0;frames(1);assert.ok(written.includes("Let go!"))
  const kept=look().s.rings[0];finger("pointerup");frames(12);assert.ok(look().s.tick>tick);assert.equal(look().s.saves,1);assert.equal(look().s.rings[0],kept);assert.notEqual(look().word,"Let go!")
  // Nobody plays on behind a hidden page.
  document.hidden=true;on.visibilitychange();assert.ok(look().s.over);assert.equal(look().s.left,1)
})
