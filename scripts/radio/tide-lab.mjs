// The assembled production document, real controls and a local browser.
// Intercept every request before opening a tab. No sockets or station traffic.
import {chromium} from "playwright-core";
import {readFileSync,existsSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {radioAssets} from "./assets.mjs";

function sample() {
  return execFileSync("ffmpeg",["-loglevel","error","-f","lavfi","-i",
    "sine=frequency=220:sample_rate=16000:duration=300","-b:a","32k","-f","mp3","-"],{maxBuffer:2*1024*1024});
}
function media(route,bytes) {
  const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range||"");
  const headers = {"accept-ranges":"bytes"};
  let data = bytes;
  if (range) {
    const start = Number(range[1]), end = Math.min(Number(range[2]||bytes.length-1),bytes.length-1);
    if (start>end) return route.fulfill({status:416});
    headers["content-range"]="bytes "+start+"-"+end+"/"+bytes.length;
    data=bytes.subarray(start,end+1);
  }
  return route.fulfill({contentType:"audio/mpeg",status:range?206:200,headers,body:data});
}
export async function openLab(options={}) {
  const {width=390,height=844,world="sea",reduced=false,images,blocked=false,source,score,position=0}=options;
  const assets=radioAssets(), bytes = source ? readFileSync(source) : sample();
  const track={title:"Sea Lantern",durationSec:options.duration||300,startedAt:Date.now()-position*1000,
    id:options.id||"11223344aa55bb66",tags:"warm, gentle, glass",cover:false};
  const state={current:track,studio:{audience:true},station:{tasteSummary:{}},queue:[],history:[],likes:{},myLikes:[]};
  const errors=[],requests=[];
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",
    args:["--use-angle=swiftshader","--enable-unsafe-swiftshader","--mute-audio",...(blocked?["--disable-webgl"]:[])]});
  try {
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:width<850,
      serviceWorkers:"block",reducedMotion:reduced?"reduce":"no-preference"});
    page.on("pageerror",e=>errors.push(e.stack.slice(0,800)));
    page.on("console",m=>{if(/Shader Error|VALIDATE_STATUS|THREE.WebGLProgram/.test(m.text()))errors.push(m.text().slice(0,1200));});
    const origin="https://radio.invalid";
    await page.route("**/*",route=>{
      const u=new URL(route.request().url()), p=u.pathname;
      if (u.origin!==origin) return route.abort();
      requests.push(p);
      if (p==="/api/state") return route.fulfill({json:{...state,serverNow:Date.now()}});
      if (p.startsWith("/audio/")) return media(route,bytes);
      if (score && p==="/api/score/"+track.id) return route.fulfill({json:{id:track.id,sheet:score}});
      if (p==="/api/private/access") return route.fulfill({json:{active:false}});
      if (p==="/vendor/three-160.min.js") return route.fulfill({path:"node_modules/three/build/three.min.js"});
      if (/^\/api\/direction-v1\/[\w-]+\.mjs$/.test(p)) {
        const core="runtime/world/core/"+p.split("/").pop();
        if (existsSync(core)) return route.fulfill({path:core,contentType:"text/javascript"});
      }
      if (images && (p==="/" || /^\/(session\/)?[\w.-]+$/.test(p))) {
        const file=images+(p==="/"?"/index.html":p);
        if (existsSync(file)) return route.fulfill({path:file});
        return route.fulfill({status:404});
      }
      if (assets.has(p)) return route.fulfill(assets.get(p));
      if (/^\/[\w.-]+$/.test(p) && existsSync("public"+p)) return route.fulfill({path:"public"+p});
      return route.fulfill({status:404});
    });
    if (options.seed) await page.addInitScript(seed=>{
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    },options.seed);
    await page.goto(origin+"/?world="+world,{waitUntil:"domcontentloaded"});
    return {browser,page,errors,requests,state};
  } catch(error) { await browser.close(); throw error; }
}
