// Integration only: node scripts/radio/tide-touch.mjs [images]
import assert from "node:assert/strict";
import {Vector3,Euler} from "three";
import {openLab} from "./tide-lab.mjs";

const {browser,page,errors}=await openLab({width:390,height:844,images:process.argv[2],seed:Number(process.env.SEED||17)});
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
// The camera lags the swimmer. Recover the target in the swimmer's
// world axes before converting its bearing to screen drag in YXZ order.
function bearing({course,yaw,pitch}){
  const v=new Vector3(...course).applyEuler(new Euler(-pitch,yaw,0,"YXZ"));
  const turn=Math.atan2(-v.x,-v.z)-yaw;
  return [-Math.atan2(Math.sin(turn),Math.cos(turn))/.005,
    (-Math.atan2(v.y,Math.hypot(v.x,v.z))-pitch)/.004];
}
let touch=null,cdp;
async function end(){
  if(!touch)return;
  await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  touch=null;
}
try{
  page.setDefaultTimeout(8000);
  cdp=await page.context().newCDPSession(page);
  await page.locator("#tune").tap();
  await page.waitForFunction(()=>{
    const a=document.querySelector("audio"),j=window.__jam,t=j?.tidepool;
    return a&&!a.paused&&!a.muted&&a.currentTime>.15&&Number.isFinite(t?.distance)&&
      Array.isArray(t.course)&&t.course.length===3&&t.course.every(Number.isFinite)&&Number.isFinite(j.world.location[1]);
  },null,{timeout:14000});
  const pool=page.locator("#tidepool[open]"),canvas=page.locator("#abyss");
  const probe=await canvas.evaluateHandle(water=>{
    const audio=document.querySelector("audio");
    let presses=0,moves=0,playerClicks=0;
    water.addEventListener("pointerdown",e=>{if(e.isTrusted&&e.pointerType==="touch")presses++;});
    water.addEventListener("pointermove",e=>{if(e.isTrusted&&e.pointerType==="touch")moves++;});
    document.querySelector("#playBtn").addEventListener("click",()=>playerClicks++);
    return {read:()=>{
      const j=window.__jam,w=j.world,t=j.tidepool;
      return {y:w.location[1],vy:w.velocity[1],yaw:j.yaw,pitch:j.pitch,
        distance:t?.distance,course:t?.course,approaching:!!t?.approaching,
        open:!!document.querySelector("#tidepool[open]"),game:!!t?.game,
        steering:document.body.classList.contains("steering"),presses,moves,playerClicks,
        src:audio.currentSrc,time:audio.currentTime,paused:audio.paused,muted:audio.muted,
        local:document.querySelector("audio")===audio&&window.jamPlayer.state().observed!=="remote"&&
          !audio.webkitCurrentPlaybackTargetIsWireless};
    }};
  });
  const read=()=>probe.evaluate(x=>x.read());
  async function sample(type,point){
    const p={x:point.x,y:point.y,id:1,radiusX:2,radiusY:2,force:.5};
    await cdp.send("Input.dispatchTouchEvent",{type,touchPoints:[p]});
    touch=point;
  }
  async function hold(){
    const point=await canvas.evaluate(el=>{
      const box=el.getBoundingClientRect();
      const viewport=window.visualViewport;
      const mX=viewport?.width??innerWidth,mY=viewport?.height??innerHeight;
      const screen=window.__jam.tidepool.screen;
      const sx=Array.isArray(screen)?screen[0]:screen?.x,sy=Array.isArray(screen)?screen[1]:screen?.y;
      for(const [u,v] of [[.49,.68],[.52,.63],[.62,.53],[.68,.70]]){
        const x=box.left+u*box.width,y=box.top+v*box.height;
        if(x<=innerWidth*.4||x>=mX||y>=mY)continue; // do not start in the stick zone
        if(Number.isFinite(sx)&&Number.isFinite(sy)&&Math.hypot(sx-x,sy-y)<54)continue;
        if(document.elementFromPoint(x,y)===el)return {x,y};
      }
      return null;
    });
    assert.ok(point,"no uncovered, off-stick water for the hold");
    await sample("touchStart",point);
    // Do not let the previous grip’s steering class shortcut hold recognition.
    await page.waitForTimeout(430);
    await page.waitForFunction(()=>document.body.classList.contains("steering")||
      document.querySelector("#tidepool[open]"),null,{timeout:2100});
  }
  const viewport=page.viewportSize();
  const limits={left:12,right:viewport.width-12,top:60,bottom:viewport.height-54};
  const bounded=(dx,dy)=>({x:clamp(touch.x+dx,limits.left,limits.right),
    y:clamp(touch.y+dy,limits.top,limits.bottom)});

  for(let i=0;i<3;i++){assert.equal((await read()).open,false,"pool entered without touch");await page.waitForTimeout(140);}
  const start=await read();
  assert.ok(start.local&&start.distance>3,"fixture did not start local and well outside the pool");
  await hold();
  let s=await read();
  assert.ok(!s.open&&s.steering&&s.presses===1,"hold did not start real forward swimming in water");
  const baseY=s.y, riseBy=Date.now()+1700;
  // Right-side held drag: negative dy makes look.pitch negative and
  // therefore sends the pilot's forward vector to positive world Y.
  const [turn,lift]=bearing(s);
  const pitchStep=bounded(clamp(turn,-162,162),clamp(lift,-355,-27));
  if(process.env.TRACE)console.log("start",s.course,"aim",turn,lift,pitchStep);
  await sample("touchMove",pitchStep);
  let rise=0,climbVelocity=0;
  do{
    await page.waitForTimeout(90);s=await read();
    rise=Math.max(rise,s.y-baseY);climbVelocity=Math.max(climbVelocity,s.vy);
  }while(!s.open&&rise<.32&&Date.now()<riseBy);
  assert.ok(rise>=.32&&climbVelocity>.15,
    "pitch changed the view but not upward swim: "+JSON.stringify({rise,climbVelocity,pitch:s.pitch}));

  const until=Date.now()+24000, shots=[];
  let closest=Math.min(start.distance,Number.isFinite(s.distance)?s.distance:Infinity), regrips=0;
  for(let i=0;i<260&&Date.now()<until&&!s.open;i++){
    assert.ok(Number.isFinite(s.distance)&&s.course?.length===3&&s.course.every(Number.isFinite),"course lost before entry");
    closest=Math.min(closest,s.distance);
    if(process.env.TRACE) console.log(i,s.distance.toFixed(2),s.course.map(q=>q.toFixed(2)),s.pitch.toFixed(2),s.yaw.toFixed(2),touch);
    const [turn,lift]=bearing(s);
    const dx=clamp(turn*.85,-74,74),dy=clamp(lift*.85,-74,74);
    const next=bounded(dx,dy);
    // When the target is already straight ahead, keep thrust held.
    const [x,y,z]=s.course;
    const aimed=z<0&&Math.hypot(x,y)<.8;
    if(!aimed && ((Math.abs(dx)>9&&Math.abs(next.x-touch.x)<2)||(Math.abs(dy)>9&&Math.abs(next.y-touch.y)<2))){
      assert.ok(++regrips<=6,"kept reaching the screen edge without acquiring a forward course");
      await end();assert.equal((await read()).open,false,"pool entered on release instead of held thrust");
      await hold();
    }else if(Math.hypot(next.x-touch.x,next.y-touch.y)>1.5)await sample("touchMove",next);
    if(i%16===0&&shots.length<10)shots.push({distance:s.distance,course:s.course,pitch:s.pitch});
    await page.waitForTimeout(clamp(s.distance*21,60,145));
    s=await read();
  }
  await end();
  if(Number.isFinite(s.distance))closest=Math.min(closest,s.distance);
  assert.ok(s.open&&s.game&&s.moves>0&&start.distance-closest>=Math.max(.75,start.distance*.24),
    "real touch did not reach/open glass: "+JSON.stringify({from:start.distance,closest,shots}));
  const inside=await read();
  assert.ok(inside.local&&!inside.paused&&!inside.muted&&inside.src===start.src&&inside.playerClicks===start.playerClicks,
    "physical entry changed playback");
  await pool.locator("[data-leave]").tap();await pool.waitFor({state:"detached"});
  for(let i=0;i<6;i++){await page.waitForTimeout(180);assert.equal((await read()).open,false,"Listen caused re-entry");}
  const after=await read();
  assert.ok(after.local&&!after.paused&&!after.muted&&after.src===start.src&&
    after.time>inside.time&&after.playerClicks===start.playerClicks,"Listen changed local playback");
  assert.equal(errors.length,0,"page errors: "+JSON.stringify(errors));
  console.log("PASS tide-touch",JSON.stringify({from:start.distance,closest,rise,climbVelocity,regrips,shots}));
}finally{
  try{await end();}
  finally{await browser.close();}
}
