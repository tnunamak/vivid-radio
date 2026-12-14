// Build a standalone, offline review folder from anonymous A/B/C cuts.
// Copies only the three MP4s per case under opaque ids. Key, metrics and
// source paths stay out. Open index.html from disk; no server or network.
import {readFileSync,copyFileSync,existsSync,mkdirSync,rmSync,statSync,writeFileSync} from "node:fs"
import {randomBytes,randomInt} from "node:crypto"
import {resolve,join} from "node:path"
import {fileURLToPath} from "node:url"

const LABELS=["A","B","C"]

export function buildReview(output,cutDirs,{id=()=>randomBytes(6).toString("hex")}={}){
  if(!output || !cutDirs.length)throw Error("Usage: review-kit.mjs OUTPUT_DIR CUT_DIR...")
  const out=resolve(output)
  if(existsSync(out)||existsSync(out+".private.json"))throw Error("Refusing to overwrite "+out)
  for(const dir of cutDirs)for(const l of LABELS){
    const file=join(dir,l+".mp4")
    if(!existsSync(file) || !statSync(file).isFile())throw Error("Missing "+file)
  }
  const ids=new Set(cutDirs.map(()=>id()))
  if([...ids].some(c=>!/^[0-9a-f]{12}$/.test(c)))throw Error("Invalid case id")
  if(ids.size!==cutDirs.length)throw Error("Case ids collided")
  // Present cases in random order, independent of the argument order.
  const order=[...ids]
  for(let i=order.length-1;i>0;i--){const j=randomInt(i+1);[order[i],order[j]]=[order[j],order[i]]}
  const dirs=new Map([...ids].map((c,i)=>[c,cutDirs[i]]))
  mkdirSync(out,{recursive:false})
  try{
    for(const c of ids){
      mkdirSync(join(out,"cases",c),{recursive:true})
      for(const l of LABELS)copyFileSync(join(dirs.get(c),l+".mp4"),join(out,"cases",c,l+".mp4"))
    }
    writeFileSync(join(out,"index.html"),page(order))
    const keys=Object.fromEntries([...dirs].map(([c,d])=>[c,JSON.parse(readFileSync(join(d,"key.json"),"utf8"))]))
    writeFileSync(out+".private.json",JSON.stringify(keys,null,2),{flag:"wx",mode:0o600})
  }catch(error){
    rmSync(out,{recursive:true,force:true})
    throw error
  }
  return out
}

export function page(order){
  const data=JSON.stringify(order).replace(/</g,"\\u003c")
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Review</title>
<style>
*{box-sizing:border-box}
body{margin:0;font:16px/1.45 system-ui,sans-serif;background:#10131a;color:#e8ecf4}
main{max-width:520px;margin:0 auto;padding:16px}
h1{font-size:1.1rem;margin:.2rem 0 1rem;font-weight:600}
video{width:100%;max-height:60vh;background:#000;border-radius:12px}
.row{display:flex;gap:8px;margin:12px 0}
button{flex:1;padding:14px;border:0;border-radius:10px;background:#2a3350;color:inherit;font:inherit;font-weight:600}
button:disabled{opacity:.35}
button.go{background:#4b7bff}
textarea{width:100%;min-height:110px;padding:10px;border-radius:10px;border:1px solid #3a4468;background:#171c29;color:inherit;font:inherit}
fieldset{border:1px solid #3a4468;border-radius:10px;margin:12px 0;padding:8px 12px}
label{display:inline-block;margin:6px 14px 6px 0}
.muted{color:#97a1bd;font-size:.9rem}
.done{color:#7be0a0}
[hidden]{display:none!important}
</style></head><body><main>
<h1 id="title"></h1>
<div id="case" hidden>
  <video id="v" playsinline preload="auto"></video>
  <p class="muted">Watch each take to the end, in order, with sound. You can replay any of them afterwards.</p>
  <div class="row" id="takes"></div>
  <section id="s2" hidden>
    <p><b>What happened, and in what order?</b> Describe what caused what, as you saw and heard it. Do this before the next questions.</p>
    <textarea id="obs"></textarea>
    <div class="row"><button id="unsure">Can't tell</button><button class="go" id="cont" disabled>Continue</button></div>
  </section>
  <section id="s3" hidden>
    <fieldset><legend>Which take lands on time?</legend><span id="ontime"></span></fieldset>
    <fieldset><legend>Which is the most compelling?</legend><span id="pref"></span></fieldset>
    <fieldset><legend>How confident are you?</legend><span id="conf"></span></fieldset>
    <div class="row"><button class="go" id="next" disabled>Next</button></div>
  </section>
</div>
<div id="end" hidden>
  <p>All done. Save your ballot and send the file back.</p>
  <div class="row"><button class="go" id="save">Save ballot</button></div>
  <p class="muted">The ballot holds only case ids, your answers and notes. Nothing is sent anywhere.</p>
  <textarea id="raw" readonly></textarea>
</div>
<script>
const order=${data},L=["A","B","C"],$=i=>document.getElementById(i)
const ballot=[];let n=-1,cur,seen
function radios(el,name,vals){el.innerHTML=vals.map(v=>'<label><input type="radio" name="'+name+'" value="'+v+'"> '+v+'</label>').join("")}
const pick=name=>{const r=document.querySelector('input[name="'+name+'"]:checked');return r&&r.value}
function ready(){$("next").disabled=!(pick("on")&&pick("pref")&&pick("conf"))}
$("s3").addEventListener("change",ready)
function start(){
  n++
  if(n>=order.length){$("case").hidden=true;$("end").hidden=false;$("title").textContent="Finished";$("raw").value=json();return}
  $("end").hidden=true;$("case").hidden=false
  $("title").textContent="Case "+(n+1)+" of "+order.length
  cur={id:order[n]};seen={A:false,B:false,C:false}
  $("s2").hidden=$("s3").hidden=true;$("obs").value="";$("cont").disabled=true
  radios($("ontime"),"on",L);radios($("pref"),"pref",L);radios($("conf"),"conf",[1,2,3,4,5]);$("next").disabled=true
  $("takes").innerHTML="";const v=$("v");v.removeAttribute("src");v.load()
  for(const l of L){const b=document.createElement("button");b.textContent="Play "+l;b.id="t"+l;$("takes").append(b)
    b.onclick=()=>{v.src="cases/"+cur.id+"/"+l+".mp4";v.dataset.l=l;v.play()};}
  lock()
}
function lock(){
  L.forEach((l,i)=>{const b=$("t"+l);b.disabled=i>0&&!seen[L[i-1]];b.classList.toggle("done",seen[l])})
}
$("v").onended=()=>{
  seen[$("v").dataset.l]=true;lock()
  if(L.every(l=>seen[l]))$("s2").hidden=false
}
$("obs").oninput=()=>{$("cont").disabled=!$("obs").value.trim()}
$("cont").onclick=()=>{cur.observation=$("obs").value.trim();$("s3").hidden=false;$("s2").hidden=true}
$("unsure").onclick=()=>{cur.observation=$("obs").value.trim();cur.abstain=true;finish()}
$("next").onclick=()=>{cur.abstain=false;cur.onTime=pick("on");cur.preferred=pick("pref");cur.confidence=+pick("conf");finish()}
function finish(){cur.viewedToEnd={...seen};ballot.push(cur);start()}
function json(){return JSON.stringify({version:1,cases:ballot},null,2)}
$("save").onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([json()],{type:"application/json"}));a.download="ballot.json";a.click()}
start()
</script></main></body></html>
`
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [output,...dirs]=process.argv.slice(2)
  console.log(buildReview(output,dirs))
}
