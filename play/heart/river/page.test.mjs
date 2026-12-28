import test from "node:test"
import assert from "node:assert/strict"
// The page with a stand-in for the browser: a finger, a clock, and a canvas that draws nothing.
const on={},g=new Proxy({},{get:()=>()=>{},set:()=>true}),canvas={clientWidth:400,getContext:()=>g,setPointerCapture(){},getBoundingClientRect:()=>({width:400,height:760}),addEventListener:(n,f)=>on[n]=f}
let next,now=0;Object.assign(globalThis,{location:{search:"?seed=8"},document:{querySelector:()=>canvas},devicePixelRatio:1,requestAnimationFrame:f=>{next=f}})
const{look}=await import("./page.mjs"),frames=n=>{while(n--)next(now+=1000/60)},finger=(n,x=200,y=650)=>on[n]({pointerId:1,clientX:x,clientY:y,timeStamp:now})
const swipe=(x,y)=>{for(let n=1;n<=5;n++){finger("pointermove",200+x*n/5,650+y*n/5);frames(1)}}
test("time stands still until the first touch, and the player has the heart",()=>{
  frames(200);assert.equal(look().s.tick,0);assert.equal(look().s.heart.tower,0);finger("pointerdown");frames(30);assert.ok(look().s.tick>50)
})
test("the match ends with the song's last opening; a touch begins the next one, and an old swipe does not steer it",()=>{
  let was=look().scores,n=0;while(!look().over&&n++<60*160){if(n%200===0){finger("pointerup");frames(2);finger("pointerdown")}frames(1);const a=look().scores;assert.ok(a.every((v,i)=>v>=was[i]),`${was} -> ${a}`);was=a}
  assert.equal(look().s.tick,140*120);swipe(80,60);finger("pointerup");frames(180);assert.ok(look().over>2);assert.deepEqual(look().scores,look().s.flowers)
  finger("pointerdown");assert.equal(look().over,0);const x=look().s.players[0].x;for(let i=1;i<=12;i++){finger("pointermove",200-i*3,650);frames(4)}assert.ok(look().s.players[0].x<x-60,`${x} -> ${look().s.players[0].x}`)
})
