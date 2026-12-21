// Opt in: node scripts/radio/tide-swim.mjs [images]
// tide-lab provides the intercepted fixture, not a public network target.
import assert from "node:assert/strict";
import {openLab} from "./tide-lab.mjs";

const {browser,page,errors}=await openLab({width:390,height:844,images:process.argv[2],seed:17});
const held=new Set(), axes=[["a","d"],["q","e"],["w","s"]];
const choices=[];
for(const x of [-1,0,1])for(const y of [-1,0,1])for(const z of [-1,0,1]){
  if(!x&&!y&&!z)continue;
  const v=[x,y,z];
  choices.push({v,n:Math.hypot(...v),keys:v.flatMap((a,i)=>a?[axes[i][a>0?1:0]]:[])});
}
let presses=0;
async function steer(keys){
  for(const key of [...held])if(!keys.includes(key)){await page.keyboard.up(key);held.delete(key);}
  for(const key of keys)if(!held.has(key)){await page.keyboard.down(key);held.add(key);presses++;}
}
function toward(course){
  const d=Math.hypot(...course);
  if(d<.005)return [];
  let best=null, merit=-Infinity;
  for(const choice of choices){
    const directional=choice.v.reduce((v,x,i)=>v+x*course[i],0)/(choice.n*d);
    const switches=choice.keys.filter(k=>!held.has(k)).length+[...held].filter(k=>!choice.keys.includes(k)).length;
    const score=directional-.018*switches;
    if(score>merit){best=choice;merit=score;}
  }
  return best.keys;
}
try{
  page.setDefaultTimeout(8000);
  await page.locator("#tune").click();
  await page.waitForFunction(()=>{
    const a=document.querySelector("audio"),tide=window.__jam?.tidepool;
    return a&&!a.paused&&!a.muted&&a.currentTime>.1&&Number.isFinite(tide?.distance)&&
      Array.isArray(tide.course)&&tide.course.length===3&&tide.course.every(Number.isFinite);
  },null,{timeout:16000});
  const pool=page.locator("#tidepool[open]");
  const handle=await page.locator("audio").evaluateHandle(audio=>{
    let clicks=0;
    document.querySelector("#playBtn").addEventListener("click",()=>clicks++);
    return {read:()=>{
      const tide=window.__jam?.tidepool;
      return {
        distance:tide?.distance,course:tide?.course,approaching:!!tide?.approaching,
        open:!!document.querySelector("#tidepool[open]"),hasGame:!!tide?.game,
        src:audio.currentSrc, time:audio.currentTime, paused:audio.paused, muted:audio.muted, clicks,
        local:audio===document.querySelector("audio")&&document.querySelectorAll("audio").length===1&&
          window.jamPlayer.state().observed!=="remote"&&!audio.webkitCurrentPlaybackTargetIsWireless,
      };
    }};
  });
  const read=()=>handle.evaluate(p=>p.read());
  for(let i=0;i<4;i++){
    assert.equal((await read()).open,false,"tidepool opened without deliberate steering");
    await page.waitForTimeout(120);
  }
  const start=await read();
  assert.ok(!start.open&&start.local&&start.distance>=1.5,"fixture did not begin with a closed, distant pool and local audio");
  let s=start, closest=start.distance, improving=closest, lastGain=Date.now();
  let detours=0, detourUntil=0, approaching=false;
  const until=Date.now()+36000, trace=[];
  for(let i=0;i<430&&Date.now()<until&&!s.open;i++){
    assert.ok(Number.isFinite(s.distance)&&s.distance>=0&&Array.isArray(s.course)&&s.course.length===3&&s.course.every(Number.isFinite),
      "physical course unavailable before entry");
    closest=Math.min(closest,s.distance);
    approaching||=s.approaching;
    const now=Date.now();
    if(s.distance<improving-.18){improving=s.distance;lastGain=now;}
    // A short lateral/upward hold breaks a stalled straight line without
    // teleporting, overriding flight, or hardcoding a route to this seed.
    if(now>=detourUntil&&now-lastGain>2350&&s.distance>2.0){
      detours++;detourUntil=now+480;lastGain=now;improving=s.distance;
    }
    const keys=now<detourUntil?(detours%2?["d","e"]:["a","e"]):toward(s.course);
    await steer(keys);
    if(i%15===0&&trace.length<16)trace.push([Number(s.distance.toFixed(2)),keys.join("")]);
    await page.waitForTimeout(Math.max(52,Math.min(165,s.distance*22)));
    s=await read();
  }
  await steer([]);
  if(!s.open)s=await read();
  if(Number.isFinite(s.distance))closest=Math.min(closest,s.distance);
  assert.ok(s.open&&s.hasGame,"physical steering did not open a game: "+JSON.stringify({closest,trace}));
  assert.ok(presses&&start.distance-closest>=Math.max(.75,start.distance*.24),
    "entry lacked a measurable far-to-near approach: "+JSON.stringify({from:start.distance,closest,trace}));
  const inside=await read();
  assert.ok(inside.local&&!inside.paused&&!inside.muted&&inside.src===start.src&&inside.clicks===start.clicks&&
    inside.time>start.time,"steering or entry changed the station player");
  await pool.locator("[data-leave]").click();
  await pool.waitFor({state:"detached"});
  for(let i=0;i<8;i++){
    await page.waitForTimeout(180);
    assert.equal((await read()).open,false,"Listen allowed automatic re-entry without new input");
  }
  const after=await read();
  assert.ok(after.local&&!after.paused&&!after.muted&&after.src===start.src&&after.clicks===start.clicks&&
    after.time>inside.time,"Listen changed or stopped local audio");
  assert.equal(errors.length,0,"page errors: "+JSON.stringify(errors));
  console.log("PASS tide-swim",JSON.stringify({from:start.distance,closest,presses,detours,
    approachingSeen:approaching||s.approaching,trace,listenStayedClosed:true}));
}finally{
  try{await steer([]);}
  finally{await browser.close();}
}
