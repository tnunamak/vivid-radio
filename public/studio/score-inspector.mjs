const bands=[["level","Level"],["air","Air share"],["change","Change"],["spark","Spark"],
  ["bass","Bass share"],["register","Register"],["kickLevel","Kick level"],["lowLevel","Low level"],
  ["presenceLevel","Presence level"],["airLevel","Air level"]]
const eventNames=["Bars / beats","Tap","Low attacks","Mid attacks","Lifts","Level rises","Level drops"]
const names=[...eventNames,...bands.map(([,name])=>name)]

export function fitScoreCurves(sheet,read){
  return (sheet.arc??[]).map((_,i)=>{
    const at=read(i*sliceMs)
    return bands.map(([band])=>at?.[band]??null)
  })
}
const back=4000,span=12000,sliceMs=500,readEveryMs=200,fetchTimeoutMs=10_000

// All sorting, lane selection and fitting happen at load, not while painting.
export function plotScore(sheet,taps,curves){
  const {beats=[],bars=[]}=sheet.pulse??{}
  const {low,mid}=sheet.hits??{}
  const {up,down}=sheet.steps??{}
  const lane=(at,index,kind,strength)=>({at,index,kind,strength})
  return {durationMs:sheet.durationMs,curves,lanes:[
    lane(beats,0,"beat"),lane(bars.map(i=>beats[i]),0,"bar"),lane(taps,1,"tap"),
    lane(low?.at??[],2,"low",low?.strength.map(n=>n/255)),
    lane(mid?.at??[],3,"mid",mid?.strength.map(n=>n/255)),
    lane(sheet.lifts.map(l=>l.atMs),4,"lift",sheet.lifts.map(l=>l.strength)),
    lane(up?.at??[],5,"up",up?.size.map(n=>n/255)),
    lane(down?.at??[],6,"down",down?.size.map(n=>n/255))
  ]}
}

const atOrAfter=(items,time,upperBound)=>{
  const i=upperBound(items,time)
  return i>0&&items[i-1]===time?i-1:i
}

// Milliseconds in. Each x is a fraction of the plotted window.
export function laneMap(plot,upperBound,timeMs){
  const start=timeMs-back,end=start+span,marks=[],curves=bands.map(()=>[])
  for(const {at,index,kind,strength} of plot.lanes){
    for(let i=atOrAfter(at,start,upperBound);i<at.length&&at[i]<=end;i++){
      marks.push({lane:index,kind,x:(at[i]-start)/span,strength:strength?.[i]??1})
    }
  }
  const first=Math.max(0,Math.floor(start/sliceMs)),last=Math.min(plot.curves.length-1,Math.ceil(end/sliceMs))
  for(let i=first;i<=last;i++){
    const x=(i*sliceMs-start)/span
    for(let k=0;k<bands.length;k++)curves[k].push({x,value:plot.curves[i][k]??null})
  }
  const final=plot.curves.length-1
  if(last>=0&&last===final&&plot.durationMs>last*sliceMs){
    const x=(plot.durationMs-start)/span
    for(let k=0;k<bands.length;k++)curves[k].push({x,value:plot.curves[last][k]??null})
  }
  return {playhead:back/span,marks,curves}
}

export function tickWindow(beats,upperBound,cursor,timeMs,rate,horizon=.14){
  const first=Math.max(cursor,atOrAfter(beats,timeMs-8,upperBound))
  return [first,Math.max(first,upperBound(beats,timeMs+1000*rate*horizon))]
}

export function dueForReading(now,last){return now-last>=readEveryMs}
export function fetchScore(id,request=fetch,deadline=AbortSignal.timeout){
  return request("/api/score/"+id,{signal:deadline(fetchTimeoutMs)})
}

export function scoreStatus(sheet,dropped){
  const base=sheet.pulse?.beats.length?"Score ready.":"Score ready. This recording has no prepared beat grid."
  return dropped.length?base+" Invalid score parts omitted: "+dropped.join(", ")+".":base
}

export function inspectorClock(page,audio){
  let lastFrame
  const reset=()=>{lastFrame=undefined}
  page.addEventListener("visibilitychange",reset)
  audio.addEventListener("playing",reset)
  return {reset,elapsed(frame){
    const dt=(frame-(lastFrame??frame))/1000
    lastFrame=frame
    return dt
  }}
}

async function main(){
  const byId=id=>document.getElementById(id)
  const audio=byId("recording"),canvas=byId("lanes"),status=byId("status"),display=byId("reading")
  const offset=byId("offset"),offsetValue=byId("offset-value"),checkbox=byId("clicks"),ctx=canvas.getContext("2d")
  const follow=byId("follow-delay"),latency=byId("reported-delay")
  const id=new URLSearchParams(location.search).get("id")?.toLowerCase()
  if(!id||!(/^[a-f0-9]{16}$/.test(id)))throw Error("Provide a recording ID in the page URL.")
  audio.src="/audio/"+id+"?replay=1"
  const [response,{reader,tapBeats,upperBound,blank},core,{heardDelay}]=await Promise.all([
    fetchScore(id),
    import("/api/direction-v1/reading.mjs"),import("/api/direction-v1/score.mjs"),
    import("/api/direction-v1/heard.mjs")])
  if(!response.ok||response.status===204)throw Error("This recording does not have a prepared score.")
  const raw=await response.json()
  if(raw.id!==id||raw.sheet?.version!==1)throw Error("This recording does not have a prepared score.")
  const {sheet,dropped}=core.readScore(raw.sheet),read=reader(sheet)
  const curves=fitScoreCurves(sheet,read)
  const plot=plotScore(sheet,sheet.pulse?tapBeats(sheet.pulse):[],curves),out=blank()
  const beats=sheet.pulse?.beats??[],barStarts=new Set(sheet.pulse?.bars??[])
  status.textContent=scoreStatus(sheet,dropped)
  checkbox.disabled=!beats.length||typeof AudioContext==="undefined"
  follow.disabled=typeof AudioContext==="undefined"
  let synth,cursor=-1,applied=0
  const clock=inspectorClock(document,audio)
  // The media clock advances at playbackRate while reported output delay is wall time.
  const time=()=>1000*(audio.currentTime-applied*audio.playbackRate)+Number(offset.value)
  const sounding=new Set()
  const clearTicks=()=>{
    for(const wave of sounding){try{wave.stop()}catch{/* already stopped */}}
    sounding.clear();cursor=-1
  }
  for(const event of ["seeking","seeked","pause","playing","waiting","ratechange","ended"])audio.addEventListener(event,clearTicks)
  offset.addEventListener("input",()=>{offsetValue.value=offset.value+" ms";clearTicks()})
  checkbox.addEventListener("change",async()=>{
    clearTicks()
    if(!checkbox.checked)return
    try{synth??=new AudioContext();await synth.resume();clock.reset()}
    catch{checkbox.checked=false;status.textContent="The browser could not enable beat clicks."}
  })
  follow.addEventListener("change",async()=>{
    clearTicks()
    if(!follow.checked){applied=0;return}
    try{synth??=new AudioContext();await synth.resume();clock.reset()}
    catch{follow.checked=false;latency.value="Browser output delay unavailable."}
  })
  const reported=value=>Number.isFinite(value)&&value>=0?value:0
  setInterval(()=>{
    if(!checkbox.checked||synth?.state!=="running"||audio.paused||audio.seeking||audio.ended||audio.readyState<3||audio.playbackRate<=0)return
    const now=time(),rate=audio.playbackRate,start=synth.currentTime
    const [first,last]=tickWindow(beats,upperBound,cursor,now,rate)
    cursor=last
    for(let i=first;i<last;i++){
      const at=start+Math.max(.005,(beats[i]-now)/(rate*1000))
      const wave=synth.createOscillator(),gain=synth.createGain()
      wave.frequency.value=barStarts.has(i)?1320:880
      gain.gain.setValueAtTime(.18,at);gain.gain.exponentialRampToValueAtTime(.001,at+.045)
      wave.connect(gain);gain.connect(synth.destination);sounding.add(wave)
      wave.onended=()=>{sounding.delete(wave);wave.disconnect();gain.disconnect()}
      wave.start(at);wave.stop(at+.05)
    }
  },25)

  let lastTime,lastWidth,lastHeight,lastRead=-Infinity
  const colors={beat:"#74c8ed",bar:"#ffe4a3",tap:"#ffee70",low:"#6aebbd",mid:"#ffad80",lift:"#ec9bf5",up:"#a7eb89",down:"#a99df4"}
  function render(frame){
    requestAnimationFrame(render)
    const elapsed=clock.elapsed(frame)
    if(follow.checked&&synth?.state==="running"){
      applied=heardDelay(applied,synth.baseLatency,synth.outputLatency,elapsed)
    }
    const now=time()
    if(dueForReading(frame,lastRead)){
      lastRead=frame
      const reading=read(now,out)
      display.textContent=reading?JSON.stringify(reading,(_,v)=>v===Infinity?"∞":v,2):"No reading at this position."
      const available=synth?.state==="running"&&(Number.isFinite(synth.baseLatency)||Number.isFinite(synth.outputLatency))
      latency.value=available
        ? `Browser reports ${Math.round(1000*(reported(synth.baseLatency)+reported(synth.outputLatency)))} ms, applying ${Math.round(1000*applied)} ms`
        : "Browser output delay unavailable."
    }
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(!ctx||width<1||height<1||(lastTime===now&&lastWidth===width&&lastHeight===height))return
    lastTime=now;lastWidth=width;lastHeight=height
    const dpr=Math.min(devicePixelRatio||1,2),w=Math.round(width*dpr),h=Math.round(height*dpr)
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height)
    const map=laneMap(plot,upperBound,now),label=Math.min(112,width/3),row=height/names.length
    const xAt=x=>label+x*(width-label)
    ctx.font="12px system-ui"
    names.forEach((name,i)=>{
      ctx.fillStyle="#b2ccd9";ctx.fillText(name,6,row*(i+.62),Math.max(1,label-10))
      ctx.fillStyle="#213944";ctx.fillRect(label,row*(i+1)-1,width-label,1)
    })
    for(const m of map.marks){
      const size=(.22+.66*m.strength)*row
      ctx.fillStyle=colors[m.kind]
      ctx.fillRect(xAt(m.x)-1,row*(m.lane+.96)-size,m.kind==="bar"?3:2,size)
    }
    ctx.save();ctx.beginPath();ctx.rect(label,0,width-label,height);ctx.clip()
    ctx.strokeStyle="#8ad6e9"
    map.curves.forEach((points,i)=>{
      ctx.beginPath();let previous=null
      for(const p of points){
        if(p.value===null){previous=null;continue}
        const x=xAt(p.x),y=row*(i+eventNames.length+.92-.84*p.value)
        if(previous){
          const third=(x-previous.x)/3
          ctx.bezierCurveTo(previous.x+third,previous.y,x-third,y,x,y)
        }else ctx.moveTo(x,y)
        previous={x,y}
      }
      ctx.stroke()
    })
    ctx.fillStyle="#fff";ctx.fillRect(xAt(map.playhead),0,1,height)
    ctx.restore()
  }
  requestAnimationFrame(render)
}
if(typeof document!=="undefined")void main().catch(error=>{
  document.getElementById("status").textContent=error.message||"Could not load the recording score."
})
