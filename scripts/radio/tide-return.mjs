// Opt in on the integrated checkout: node scripts/radio/tide-return.mjs [images]
import assert from "node:assert/strict";
import {openLab} from "./tide-lab.mjs";

const {browser,page,errors}=await openLab({width:390,height:844,seed:17,images:process.argv[2]});
try {
  page.setDefaultTimeout(8000);
  const tune=page.locator("#tune"), entry=page.locator("#playAlong");
  const pool=page.locator("#tidepool[open]"), water=pool.locator("#tide-water");
  const school=page.locator("#tide-school");
  const game=()=>page.evaluate(()=>window.__jam?.tidepool?.game??null);
  const ranked=g=>({
    index:g.index,phase:g.phase,practice:g.practice,strokes:g.strokes,
    position:{x:g.position.x,y:g.position.y},remaining:g.remaining,
    taken:g.plankton.map(({id,taken})=>[id,taken]),
  });
  async function ready(index,practice=false){
    await pool.waitFor();
    await page.waitForFunction(({index,practice})=>{
      const g=window.__jam?.tidepool?.game;
      return g?.index===index&&g.practice===practice&&["aim","spent","won"].includes(g.phase);
    },{index,practice},{timeout:10000});
    return game();
  }
  async function join(){
    await tune.tap();
    await page.waitForFunction(()=>{
      const a=document.querySelector("audio");
      return a&&!a.paused&&a.currentTime>.1;
    },null,{timeout:12000});
  }
  async function enter(index){
    await entry.tap();
    return ready(index);
  }
  async function leave(){
    await pool.locator("[data-leave]").tap();
    await pool.waitFor({state:"detached"});
  }
  async function tapStar(){
    const before=await game();
    assert.equal(before.phase,"aim","cannot aim the next fixture shot");
    const radius=p=>Math.hypot(p.x-before.position.x,p.y-before.position.y);
    const star=before.plankton.filter(p=>!p.taken).sort((a,b)=>radius(a)-radius(b)||a.id-b.id)[0];
    assert.ok(star,"missing target");
    const box=await water.boundingBox();
    assert.ok(box&&Math.abs(box.width-box.height)<1,"expected square CSS playfield");
    await page.touchscreen.tap(box.x+box.width/2+.46*box.width*star.x,box.y+box.height/2-.46*box.width*star.y);
    await page.waitForFunction(({index,strokes,practice})=>{
      const g=window.__jam?.tidepool?.game;
      return g?.index===index&&g.practice===practice&&g.strokes>strokes&&g.phase!=="glide";
    },before,{timeout:12000});
    const after=await game();
    assert.equal(after.strokes,before.strokes+1,"one tap produced multiple strokes");
    return after;
  }
  async function openSchool(){
    await pool.locator("[data-school]").tap();
    await school.waitFor({state:"visible"});
  }

  await join();
  let first=await enter(0);
  for(let i=0;i<3&&first.phase==="aim";i++)first=await tapStar();
  assert.equal(first.phase,"won","known seed 17 starter did not clear in three taps");
  await pool.locator("[data-next]").tap();await ready(1);
  const saved=ranked(await tapStar());
  assert.equal(saved.phase,"aim","fixture must save a still-playable unfinished swim");
  assert.ok(Number.isFinite(saved.remaining)&&saved.remaining>0&&saved.strokes===1);
  await leave();
  assert.deepEqual(ranked(await enter(1)),saved,"leaving and reopening changed the ranked swim");
  await openSchool();
  await school.locator("[data-replay='0']").tap();await ready(0,true);
  assert.equal((await tapStar()).practice,true,"replay stroke was not practice");
  await openSchool();
  await school.locator("[data-current]").tap();
  assert.deepEqual(ranked(await ready(1)),saved,"practice changed the ranked swim");

  await page.reload({waitUntil:"domcontentloaded",timeout:10000});
  await join();
  assert.deepEqual(ranked(await enter(1)),saved,"reload did not restore the ranked swim");
  for(const [width,height] of [[320,568],[718,390]]){
    await page.setViewportSize({width,height});
    const controls=pool.locator("button:visible");
    assert.ok(await controls.count()>=3,"pool controls unexpectedly missing");
    for(const el of await controls.all()){
      const ok=await el.evaluate(button=>{
        const r=button.getBoundingClientRect(),at=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        return r.width>0&&r.height>0&&r.left>=-.5&&r.top>=-.5&&r.right<=innerWidth+.5&&
          r.bottom<=innerHeight+.5&&!!at&&button.contains(at);
      });
      assert.ok(ok,"clipped "+width+"x"+height+" control: "+await el.evaluate(e=>e.getAttribute("aria-label")||e.textContent));
    }
  }
  const panels=()=>page.locator("dialog[open]").count();
  const layerCount=await panels(), beforeGuide=await pool.innerText();
  await pool.locator("[data-help]").tap();
  assert.ok((await panels())>layerCount||await pool.innerText()!==beforeGuide,"help action did not reveal a visible guide");
  await page.keyboard.press("Escape");
  await page.waitForFunction(({layerCount,beforeGuide})=>document.querySelectorAll("dialog[open]").length===layerCount&&
    document.querySelector("#tidepool[open]")?.innerText===beforeGuide,{layerCount,beforeGuide},{timeout:6000});
  assert.deepEqual(ranked(await game()),saved,"opening or leaving help altered progress");
  assert.equal(errors.length,0,"page errors: "+JSON.stringify(errors));
  console.log("PASS tide-return",JSON.stringify({starterStrokes:first.strokes,currentStroke:saved.strokes,remaining:saved.remaining,
    returns:["reopen","practice","reload"],viewports:["320×568","718×390"],guideEscape:true}));
} finally {
  await browser.close();
}
