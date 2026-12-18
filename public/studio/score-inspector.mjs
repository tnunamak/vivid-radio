const bands=["level","air","change","spark","bass","register"]
const names=["Bars / beats","Low attacks","Mid attacks","Lifts",...bands]
const back=4000,span=12000
const identity=x=>x

function bound(items,time,at=identity,inclusive=false){
  let lo=0,hi=items.length
  while(lo<hi){
    const i=(lo+hi)>>>1,t=at(items[i])
    if(t<time||(inclusive&&t===time))lo=i+1
    else hi=i
  }
  return lo
}

// Milliseconds in. Each x is a fraction of the plotted window.
export function laneMap(sheet,read,timeMs,steps=48){
  const start=timeMs-back,end=start+span,marks=[],curves=bands.map(()=>[])
  const add=(items,at,lane,kind,strength=()=>1)=>{
    for(let i=bound(items,start,at);i<items.length;i++){
      const t=at(items[i])
      if(t>end)break
      marks.push({lane,kind,x:(t-start)/span,strength:strength(items[i],i)})
    }
  }
  if(sheet.pulse){
    add(sheet.pulse.beats,identity,0,"beat")
    add(sheet.pulse.bars,i=>sheet.pulse.beats[i],0,"bar")
  }
  for(const [lane,kind] of [[1,"low"],[2,"mid"]]){
    const band=sheet.hits?.[kind]
    if(band)add(band.at,identity,lane,kind,(_,i)=>band.strength[i]/255)
  }
  add(sheet.lifts,l=>l.atMs,3,"lift",l=>l.strength)
  for(let i=0;i<=steps;i++){
    const x=i/steps,r=read(start+span*x)
    for(let k=0;k<bands.length;k++)curves[k].push({x,value:r?.[bands[k]]??null})
  }
  return {playhead:back/span,marks,curves}
}

export function tickWindow(beats,cursor,timeMs,rate,horizon=.14){
  const first=Math.max(cursor,bound(beats,timeMs-8))
  return [first,Math.max(first,bound(beats,timeMs+1000*rate*horizon,identity,true))]
}

async function main(){
  const byId=id=>document.getElementById(id)
  const audio=byId("recording"),canvas=byId("lanes"),status=byId("status"),display=byId("reading")
  const offset=byId("offset"),offsetValue=byId("offset-value"),checkbox=byId("clicks"),ctx=canvas.getContext("2d")
  const id=new URLSearchParams(location.search).get("id")?.toLowerCase()
  if(!id||!(/^[a-f0-9]{16}$/.test(id)))throw Error("Provide a recording ID in the page URL.")
  audio.src="/audio/"+id+"?replay=1"
  const [response,{reader},core]=await Promise.all([fetch("/api/score/"+id),
    import("/api/direction-v1/reading.mjs"),import("/api/direction-v1/score.mjs")])
  if(!response.ok||response.status===204)throw Error("This recording does not have a prepared score.")
  const raw=await response.json()
  if(raw.id!==id||raw.sheet?.version!==1)throw Error("This recording does not have a prepared score.")
  const {recording,durationMs,lifts,arc,pulse,hits}=raw.sheet
  if(!Array.isArray(lifts)||lifts.length>450)throw Error("Invalid recording score.")
  const sheet=core.score(recording,durationMs,lifts,arc,{pulse,hits}),read=reader(sheet)
  const beats=sheet.pulse?.beats??[],barStarts=new Set(sheet.pulse?.bars??[])
  status.textContent=beats.length?"Score ready.":"Score ready. This recording has no prepared beat grid."
  checkbox.disabled=!beats.length||typeof AudioContext==="undefined"
  const time=()=>audio.currentTime*1000+Number(offset.value)
  let synth,cursor=-1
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
    try{synth??=new AudioContext();await synth.resume()}
    catch{checkbox.checked=false;status.textContent="The browser could not enable beat clicks."}
  })
  setInterval(()=>{
    if(!checkbox.checked||synth?.state!=="running"||audio.paused||audio.seeking||audio.ended||audio.readyState<3||audio.playbackRate<=0)return
    const now=time(),rate=audio.playbackRate,start=synth.currentTime
    const [first,last]=tickWindow(beats,cursor,now,rate)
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

  let lastTime,lastWidth,lastHeight
  const colors={beat:"#74c8ed",bar:"#ffe4a3",low:"#6aebbd",mid:"#ffad80",lift:"#ec9bf5"}
  function render(){
    requestAnimationFrame(render)
    const width=canvas.clientWidth,height=canvas.clientHeight,now=time()
    if(!ctx||width<1||height<1||(lastTime===now&&lastWidth===width&&lastHeight===height))return
    lastTime=now;lastWidth=width;lastHeight=height
    const dpr=Math.min(devicePixelRatio||1,2),w=Math.round(width*dpr),h=Math.round(height*dpr)
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height)
    const map=laneMap(sheet,read,now),label=Math.min(112,width/3),row=height/names.length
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
    ctx.strokeStyle="#8ad6e9"
    map.curves.forEach((points,i)=>{
      ctx.beginPath();let drawing=false
      for(const p of points){
        if(p.value===null){drawing=false;continue}
        const x=xAt(p.x),y=row*(i+4.92-.84*p.value)
        if(drawing)ctx.lineTo(x,y);else ctx.moveTo(x,y)
        drawing=true
      }
      ctx.stroke()
    })
    ctx.fillStyle="#fff";ctx.fillRect(xAt(map.playhead),0,1,height)
    const reading=read(now)
    display.textContent=reading?JSON.stringify(reading,(_,v)=>v===Infinity?"∞":v,2):"No reading at this position."
  }
  render()
}
if(typeof document!=="undefined")void main().catch(error=>{
  document.getElementById("status").textContent=error.message||"Could not load the recording score."
})
