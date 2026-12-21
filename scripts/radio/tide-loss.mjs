// node scripts/radio/tide-loss.mjs [images]
// Add JAM_TIDE_CANCEL=1 for the separate delayed-entry cancellation case.
import assert from "node:assert/strict";
import {openLab} from "./tide-lab.mjs";

const opts={width:390,height:844,images:process.argv[2],reduced:true,seed:17};
const routePattern="**/tide-game.mjs*";
const LIMIT=8000;
function deferred(){
  let resolve;
  const promise=new Promise(done=>{resolve=done;});
  return {promise,resolve};
}
async function bound(promise,label){
  let timer;
  try{
    return await Promise.race([promise,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error(label)),LIMIT);
    })]);
  }finally{clearTimeout(timer);}
}
async function run(cancel){
  const {browser,page,errors}=await openLab(opts);
  const intercepted=deferred(), release=deferred(), drained=deferred();
  let hits=0;
  try{
    page.setDefaultTimeout(LIMIT);
    assert.equal(new URL(page.url()).hostname,"radio.invalid","not the isolated tide fixture");
    await page.route(routePattern,async route=>{
      const url=new URL(route.request().url());
      if(url.hostname!=="radio.invalid"){
        await route.abort();
        intercepted.resolve({wrongHost:true});
        return;
      }
      const n=++hits;
      if(n===1)intercepted.resolve({wrongHost:false});
      if(!cancel){await route.abort();return;}
      if(n===1){
        await release.promise;
        try{await route.fallback();}
        finally{drained.resolve();}
      }else await route.fallback();
    });
    await page.locator("#tune").tap();
    await page.waitForFunction(()=>{
      const a=document.querySelector("#audio");
      return a&&!a.muted&&!a.paused&&a.readyState>=3&&a.currentTime>.35;
    },null,{timeout:12000});
    const entry=page.locator("#playAlong"), modal=page.locator("#tidepool[open]");
    const probe=await page.locator("#audio").evaluateHandle(audio=>{
      const breaks=[], rejected=[];
      for(const type of ["pause","waiting","seeking","loadstart","emptied","error","ended"])
        audio.addEventListener(type,()=>breaks.push(type));
      window.addEventListener("unhandledrejection",e=>rejected.push(String(e.reason)));
      let sawOpen=false;
      const watch=new MutationObserver(()=>{
        sawOpen||=!!document.querySelector("#tidepool[open]");
      });
      watch.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["open"]});
      return {sample:()=>({
        same:document.querySelector("#audio")===audio&&document.querySelectorAll("audio").length===1,
        local:window.jamPlayer.state().observed!=="remote"&&!audio.webkitCurrentPlaybackTargetIsWireless,
        paused:audio.paused, muted:audio.muted, src:audio.currentSrc,t:audio.currentTime,
        sawOpen,breaks:[...breaks],rejected:[...rejected],
      })};
    });
    const read=()=>probe.evaluate(p=>p.sample());
    const before=await read(), oldToast=await page.locator("#jamToast").allTextContents();
    assert.equal(hits,0,"optional module requested before the real Play control");
    await entry.tap();
    assert.equal((await bound(intercepted.promise,"Play did not request the optional module")).wrongHost,false);
    if(cancel){
      await page.keyboard.press("Escape");
      release.resolve();
      await bound(drained.promise,"intercepted module did not pass to the local fixture");
    }else{
      await page.waitForFunction(prior=>{
        const toast=document.querySelector("#jamToast"),msg=toast?.textContent?.trim();
        return msg&&!prior.some(s=>s.trim()===msg)&&toast.getClientRects().length&&
          getComputedStyle(toast).visibility!=="hidden"&&getComputedStyle(toast).opacity!=="0"&&
          /unavailable|fail|can.t|couldn.t|could not|didn.t|try again|not ready/i.test(msg);
      },oldToast,{timeout:LIMIT});
    }
    await page.waitForFunction(()=>{
      const entry=document.querySelector("#playAlong");
      return entry&&entry.getClientRects().length&&!entry.disabled&&entry.getAttribute("aria-disabled")!=="true"&&
        !entry.closest('[aria-busy="true"]')&&!document.querySelector('#tidepool[aria-busy="true"]');
    },null,{timeout:LIMIT});
    await page.waitForTimeout(460);
    assert.equal(await modal.count(),0,"failed or canceled import opened a dialog");
    const after=await read();
    assert.ok(!after.sawOpen,"an unwanted dialog opened transiently");
    assert.ok(after.same&&after.local&&!after.paused&&!after.muted&&after.src===before.src&&after.t-before.t>.25,
      "optional game load interrupted or replaced the sole local audio");
    assert.deepEqual(after.breaks,[],"native audio interruption during the lazy request");
    assert.deepEqual(after.rejected,[],"optional import failure escaped its handler");
    if(cancel){
      await entry.tap();await modal.waitFor({state:"visible"});
      assert.ok((await read()).same,"explicit retry replaced the station element");
    }
    assert.equal(errors.length,0,"page errors: "+JSON.stringify(errors));
    console.log(cancel?"PASS tide-loss cancel then explicit retry":"PASS tide-loss import failure",JSON.stringify({
      attempts:hits,sameSource:before.src===after.src,audioAdvance:Number((after.t-before.t).toFixed(3)),
    }));
  }finally{
    release.resolve();
    await browser.close();
  }
}
await run(false);
if(process.env.JAM_TIDE_CANCEL==="1")await run(true);
