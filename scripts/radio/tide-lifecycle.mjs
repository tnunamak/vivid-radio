// Opt in on the integrated build: node scripts/radio/tide-lifecycle.mjs [images]
// tide-lab owns the fully intercepted document, MP3, station and browser.
import assert from "node:assert/strict";
import {openLab} from "./tide-lab.mjs";

const wait={timeout:8000};
const {browser,page,errors,requests,state}=await openLab({width:390,height:844,seed:17,images:process.argv[2]});
try {
  page.setDefaultTimeout(wait.timeout);
  const modal=page.locator("#tidepool[open]"), entry=page.locator("#playAlong");
  const water=page.locator("#tide-water"), audio=page.locator("audio");
  const probe=await audio.evaluateHandle(element=>{
    // Observe the existing media and transport events, never replace them.
    const loads=[], plays=[];
    const path=el=>{
      const url=el.getAttribute("src")||el.currentSrc;
      return url?new URL(url,location.href).pathname:"";
    };
    let clicks=0;
    document.querySelector("#playBtn").addEventListener("click",()=>clicks++);
    document.addEventListener("loadstart",e=>{if(e.target instanceof HTMLAudioElement)loads.push(path(e.target));},true);
    document.addEventListener("play",e=>{if(e.target instanceof HTMLAudioElement)plays.push(path(e.target));},true);
    return {read:()=>({
      path:path(element),t:element.currentTime,paused:element.paused,muted:element.muted,
      remote:window.jamPlayer.state().observed==="remote"||!!element.webkitCurrentPlaybackTargetIsWireless,
      mode:window.jamPlayer.state().mode, same:document.querySelector("audio")===element,
      elements:document.querySelectorAll("audio").length,frames:window.__jam?.drawnFrames,
      steering:document.body.classList.contains("steering"),loads:[...loads],plays:[...plays],clicks,
    })};
  });
  const read=()=>probe.evaluate(p=>p.read());
  function local(s,boundary){
    assert.ok(s.same&&s.elements===1&&!s.remote&&s.mode==="live",boundary+": replaced the local station player");
  }
  async function play(){
    await page.waitForFunction(()=>{const a=document.querySelector("audio");return !a.paused&&!a.muted&&a.currentTime>.15;},null,wait);
  }
  async function still(frames){
    await page.waitForTimeout(320);
    assert.equal((await read()).frames,frames,"world rendered while tidepool owned the frame");
  }
  async function wakes(){
    await page.evaluate(()=>{for(let i=0;i<3;i++)window.dispatchEvent(new Event("jam:world-wake"));});
  }
  async function resumed(frames){
    await modal.waitFor({state:"detached"});
    await page.waitForFunction(n=>window.__jam?.drawnFrames>=n+3,frames,wait);
    assert.ok(await page.evaluate(()=>document.activeElement===document.querySelector("#playAlong")||
      document.activeElement===document.querySelector("#playBtn")),"close did not restore usable station focus");
  }
  await page.locator("#tune").click();
  await play();
  await page.waitForFunction(()=>window.__jam?.drawnFrames>3,null,wait);
  const A=await read();local(A,"tune");
  await entry.click();await modal.waitFor();await water.focus();
  assert.ok(await water.evaluate(el=>el===document.activeElement),"the real water control did not take focus");
  await page.waitForTimeout(180);
  const open=await read();
  local(open,"entry");
  assert.ok(!open.paused&&open.clicks===A.clicks&&open.loads.length===A.loads.length,"entry changed transport");
  await wakes();await still(open.frames);
  const held=await read();local(held,"held open");
  assert.ok(!held.paused&&held.t-open.t>.12,"audio stopped advancing while the world slept");
  await page.keyboard.down("w");await page.keyboard.press("Space");
  assert.ok(await modal.isVisible(),"the focused pool did not retain its keyboard input");
  const keys=await read();
  assert.ok(!keys.paused&&keys.clicks===open.clicks,"pool keyboard activated the station player");

  const id=state.current.id==="5eec0ffee0000001"?"5eec0ffee0000002":"5eec0ffee0000001";
  state.current={...state.current,id,title:"Second tide fixture",durationSec:300,startedAt:Date.now()};
  await page.waitForFunction(id=>{
    const a=document.querySelector("audio");
    return !!a.currentSrc&&new URL(a.currentSrc,location.href).pathname==="/audio/"+id&&!a.paused&&a.currentTime>.15;
  },id,{timeout:18000});
  assert.ok(await modal.isVisible(),"song turnover closed the tidepool");
  await wakes();await still(open.frames);
  const B=await read();local(B,"turnover");
  assert.deepEqual(B.loads.slice(open.loads.length),["/audio/"+id],"station turnover triggered duplicate or stale audio loads");
  assert.equal(B.clicks,open.clicks,"song turnover activated the station player");

  const music=modal.locator("[data-music]");
  assert.equal(await music.getAttribute("aria-label"),"Mute");
  assert.match(await music.textContent(),/Second tide fixture/);
  await music.click();
  await page.waitForFunction(()=>document.querySelector("audio").muted,null,wait);
  assert.equal(await music.getAttribute("aria-label"),"Unmute");
  const muted=await read();
  assert.ok(!muted.paused && muted.muted);
  assert.equal(muted.clicks,B.clicks+1,"modal music control did not forward exactly one action");
  await modal.locator("[data-leave]").click();await resumed(open.frames);
  const leave=await read();local(leave,"leave");
  assert.equal(leave.steering,false,"held pool input leaked into sea thrust");
  await page.keyboard.up("w");
  await page.waitForTimeout(440);
  const after=await read();
  assert.ok(after.muted&&!after.paused&&after.t>muted.t&&after.plays.length===muted.plays.length&&after.loads.length===B.loads.length,
    "leaving the tidepool unmuted or replaced the station");

  await page.locator("#playBtn").click();await play();
  const beforeEscape=await read();
  await entry.click();await modal.waitFor();await water.focus();await page.waitForTimeout(180);
  const escapeFrames=(await read()).frames;
  await page.keyboard.press("Escape");await resumed(escapeFrames);
  const escaped=await read();local(escaped,"Escape");
  assert.ok(!escaped.paused&&escaped.path===B.path&&escaped.loads.length===beforeEscape.loads.length&&
    escaped.clicks===beforeEscape.clicks,"Escape changed the playing station");
  assert.equal(errors.length,0,"page errors: "+JSON.stringify(errors));
  console.log("PASS tide-lifecycle",JSON.stringify({framesHeld:open.frames,afterLeave:leave.frames,
    afterEscape:escaped.frames,track:B.path,turnoverLoads:1,musicButtonClicks:1,
    fixtureRequests:Array.isArray(requests)?requests.length:null}));
} finally {
  await browser.close();
}
