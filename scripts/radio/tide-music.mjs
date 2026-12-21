import {openLab} from "./tide-lab.mjs";
import {createScores} from "../../recording-score.js";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";

// Optional offline check with a local recording. Observe the value passed to
// the canvas on every paint. Never change the score or the transport clock.
const [file,offset="0",images="public"]=process.argv.slice(2);
if (!file) throw Error("Supply a local MP3, optional start in seconds and an image directory");
const pcm=execFileSync("ffmpeg",["-v","error","-nostdin","-i",file,"-ac","1","-ar","8000","-f","s16le","-"],{maxBuffer:64*1024*1024});
const recording=createHash("sha256").update(pcm).digest("hex");
const score=await createScores(undefined,undefined,{awaitBands:true})(recording,file,pcm,recording);
const {page,browser,errors,requests}=await openLab({source:file,score,seed:17,position:+offset,
  duration:score.durationMs/1000,id:recording.slice(0,16),images:images==="public"?null:images});
try{
  const game=readFileSync(images+"/tide-game.mjs","utf8");
  const observed=game.replace("pulse:reduced?0:pulse(),","pulse:window.paintPulse(reduced?0:pulse()),");
  assert.notEqual(game,observed);
  await page.route("**/tide-game.mjs*",route=>route.fulfill({body:observed,contentType:"text/javascript"}));
  const audio=await page.evaluateHandle(()=>{
    const values=[],interruptions=[],a=document.querySelector("audio");
    window.paintPulse=v=>{values.push(v);return v};
    return {watch(){
      for(const ev of ["pause","seeking","loadstart","volumechange"])a.addEventListener(ev,()=>interruptions.push(ev));
    },inspect(){return {same:document.querySelector("audio")===a,elements:document.querySelectorAll("audio").length,
      pauses:interruptions,started:!a.muted&&!a.paused,position:a.currentTime,frames:values.length,
      low:Math.min(...values),high:Math.max(...values),different:new Set(values).size}}};
  });
  await page.locator("#tune").tap();
  await page.waitForFunction(p=>document.querySelector("audio").currentTime>p+1.5&&window.__jam?.tidepool?.visible,+offset,{timeout:23000});
  const first=await audio.evaluate(a=>{a.watch();return a.inspect()});
  assert.equal(requests.includes("/tide-game.mjs"),false);
  await page.locator("#playAlong").tap();
  await page.locator("#tidepool[open]").waitFor({state:"visible",timeout:6000});
  await page.waitForTimeout(6600);
  await page.locator("#tidepool [data-leave]").tap();
  const last=await audio.evaluate(a=>a.inspect());
  console.log(JSON.stringify({first,last,scoreRequests:requests.filter(p=>p.startsWith("/api/score/")).length,errors}));
  assert.ok(first.started&&last.started&&last.same&&last.elements===1&&last.position>first.position+6);
  assert.deepEqual(last.pauses,[]);
  assert.ok(last.different>12&&last.high-last.low>.25,"the real score should move the light in the pool");
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
