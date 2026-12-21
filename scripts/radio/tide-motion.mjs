// Integration-only, intercepted local browser: node scripts/radio/tide-motion.mjs [images]
import assert from "node:assert/strict";
import {openLab} from "./tide-lab.mjs";

const args={width:390,height:844,seed:17,images:process.argv[2]};
async function run(blocked,scenario){
  const {browser,page,errors}=await openLab({...args,blocked});
  try{
    page.setDefaultTimeout(8000);
    if(!blocked){
      await page.emulateMedia({reducedMotion:"reduce"});
      await page.reload({waitUntil:"domcontentloaded",timeout:10000});
      assert.ok(await page.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches));
    }
    await page.locator("#tune").tap();
    await page.waitForFunction(()=>{
      const a=document.querySelector("audio");
      return a&&!a.paused&&!a.muted&&a.currentTime>.1;
    },null,{timeout:12000});
    const entry=page.locator("#playAlong"),pool=page.locator("#tidepool[open]");
    const water=pool.locator("#tide-water");
    const probe=await page.locator("audio").evaluateHandle(original=>{
      let clicks=0;
      document.querySelector("#playBtn").addEventListener("click",()=>clicks++);
      return {read:()=>({clicks,t:original.currentTime,src:original.currentSrc,paused:original.paused,muted:original.muted,
        local:original===document.querySelector("audio")&&document.querySelectorAll("audio").length===1&&
          window.jamPlayer.state().observed!=="remote"&&!original.webkitCurrentPlaybackTargetIsWireless})};
    });
    const media=()=>probe.evaluate(p=>p.read());
    const before=await media();
    assert.ok(before.local,"fixture must start with local audio");
    const enter=async()=>{await entry.tap();await pool.waitFor();};
    await enter();
    const proof=await scenario({page,pool,water,enter});
    const after=await media();
    assert.ok(after.local&&!after.paused&&!after.muted&&after.clicks===before.clicks&&
      after.src===before.src&&after.t>before.t,"game controls affected local playback");
    assert.equal(errors.length,0,"page errors: "+JSON.stringify(errors));
    console.log(blocked?"PASS blocked WebGL":"PASS reduced motion",JSON.stringify(proof));
  }finally{await browser.close();}
}

await run(false,async({page,pool,water,enter})=>{
  const game=()=>page.evaluate(()=>window.__jam?.tidepool?.game??null);
  const waitAim=()=>page.waitForFunction(()=>window.__jam?.tidepool?.game?.phase==="aim",null,{timeout:8000});
  await waitAim();
  const start=await game(), star=start.plankton.find(p=>!p.taken);
  assert.ok(star,"no untaken target in starter");
  const trace=await page.evaluateHandle(strokes=>{
    let id=0,glided=false;const positions=new Set();
    function observe(){
      const g=window.__jam?.tidepool?.game;
      if(g&&g.strokes>strokes){
        glided||=g.phase==="glide";
        positions.add(JSON.stringify([g.position.x,g.position.y]));
      }
      id=requestAnimationFrame(observe);
    }
    id=requestAnimationFrame(observe);
    return {stop:()=>{cancelAnimationFrame(id);return {glided,positions:[...positions]};}};
  },start.strokes);
  const box=await water.boundingBox();
  assert.ok(box&&Math.abs(box.width-box.height)<1,"water must be square in CSS pixels");
  await page.touchscreen.tap(box.x+box.width/2+.46*box.width*star.x,box.y+box.height/2-.46*box.width*star.y);
  await page.waitForFunction(n=>{
    const g=window.__jam?.tidepool?.game;
    return g&&g.strokes>n&&g.phase!=="glide";
  },start.strokes,{timeout:8000});
  await page.waitForTimeout(125);
  const settle=await game(), motion=await trace.evaluate(p=>p.stop());
  assert.equal(settle.strokes,start.strokes+1,"touch did not produce exactly one stroke");
  assert.ok(settle.plankton.some(p=>p.id===star.id&&p.taken),"first star was not collected");
  assert.deepEqual(motion,{glided:false,positions:[JSON.stringify([settle.position.x,settle.position.y])]},
    "reduced motion exposed an intermediate glide pose");
  const state=g=>[g.index,g.phase,g.strokes,g.position,g.remaining,g.plankton.map(p=>[p.id,p.taken])];
  await water.focus();await page.keyboard.press("Escape");await pool.waitFor({state:"detached"});
  await enter();await waitAim();
  assert.deepEqual(state(await game()),state(settle),"Escape/reopen lost the reduced-motion swim");
  return {strokes:settle.strokes,animatedFrames:0,reopened:true};
});

await run(true,async({page,pool,water})=>{
  // No reads of __jam on the no-WebGL route. The player-facing DOM is the contract.
  const count=pool.locator("[data-count]"),stars=pool.locator("[data-stars]");
  await count.waitFor({state:"attached"});await stars.waitFor({state:"attached"});
  const before=await count.textContent();
  assert.equal(before,"100% glow");
  const initialStars=await stars.textContent();
  await pool.locator("[data-help]").focus();await page.keyboard.press("Enter");
  const guide=page.locator("#tide-guide");
  await guide.waitFor();
  await page.keyboard.press("Escape");
  await guide.waitFor({state:"hidden"});
  assert.ok(await pool.isVisible(),"Escape from guide also dismissed the tidepool");
  await water.focus();
  assert.ok(await water.evaluate(el=>el===document.activeElement),"water is not keyboard focusable");
  await page.keyboard.press("[");await page.keyboard.press("]");
  const quote=await count.textContent();
  assert.match(quote,/Glow 100 → 79%/);
  assert.equal(await stars.textContent(),initialStars,"aiming cannot spend a shot");
  await page.keyboard.press("Enter");
  await page.waitForFunction(()=>document.querySelector("#tidepool[open]")?.dataset.phase==="aim",null,{timeout:8000});
  const after=await count.textContent();
  assert.equal(after,"79% glow","Enter spends one 64% shot");
  assert.notEqual(await stars.textContent(),initialStars,"the targeted opening star was reached");
  await pool.locator("[data-leave]").tap();await pool.waitFor({state:"detached"});
  return {before,after,guideEscape:true,starsObserved:true};
});
