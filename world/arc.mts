// One small sample per half second. Level uses a local noise floor. Colour
// change uses pitch-class distributions so a gain change alone cannot win.
export type Slice=readonly [number,number,number,number]
export type Tone=readonly [number,number]
const unit=(v:number)=>Math.max(0,Math.min(1,v))
export function traceBands(pcm:Int16Array):{arc:readonly Slice[],tone:readonly Tone[]}{
  const arc:Slice[]=[],tone:Tone[]=[]
  const size=1024, window=new Float64Array(size)
  for(let j=0;j<size;j++)window[j]=.5-.5*Math.cos(2*Math.PI*j/(size-1))
  // A Hann-windowed Goertzel bank at 4 octaves of equal-tempered notes.
  const coeff=Array.from({length:48},(_,n)=>2*Math.cos(2*Math.PI*110*2**(n/12)/8000))
  const pitches=new Float64Array(12),previous=new Float64Array(12)
  let low=0
  const bassStep=1-Math.exp(-2*Math.PI*150/8000)
  for(let pos=0;pos<pcm.length;pos+=4000){
    const n=Math.min(4000,pcm.length-pos),partial=n<4000
    let sum=0,high=0,prev=0,onsets=0,block=0,last=0,bass=0
    if(partial&&pos>0){
      // Start with the adjacent block, not an artificial rise from silence.
      prev=pcm[pos-1]!/32768
      for(let j=pos-400;j<pos;j++)last+=(pcm[j]!/32768)**2
    }
    for(let j=pos;j<pos+n;j++){
      const x=pcm[j]!/32768
      sum+=x*x;high+=(x-prev)**2;prev=x;block+=x*x
      low+=bassStep*(x-low);bass+=low*low
      if(j%400===399){onsets+=Math.max(0,block-last);last=block;block=0}
      else if(partial&&j===pos+n-1){
        const present=(j%400)+1
        onsets+=Math.max(0,block-last*present/400)
      }
    }
    const level=unit((10*Math.log10(sum/n+1e-10)+52)/45)
    pitches.fill(0)
    let total=0,change=0,weighted=0
    if(level>.05){
      // Center a real window in the tail, using only its available samples.
      const width=partial?Math.min(n,size):size,start=partial?Math.floor((n-width)/2):1488
      const taper=width===size?window:Float64Array.from({length:width},(_,j)=>
        width<3?1:.5-.5*Math.cos(2*Math.PI*j/(width-1)))
      for(let n=0;n<coeff.length;n++){
        let a=0,b=0
        const k=coeff[n]!
        for(let j=0;j<width;j++){
          const y=(pcm[pos+start+j]??0)*taper[j]!+k*a-b
          b=a;a=y
        }
        const power=Math.max(0,a*a+b*b-k*a*b)
        pitches[n%12]!+=power
        total+=power;weighted+=n*power
      }
    }
    if(total>0){
      for(let j=0;j<12;j++){
        const weight=pitches[j]!/total
        change+=Math.abs(weight-previous[j]!)
        previous[j]=weight
      }
    }
    // Register describes where the bank holds energy, not the melody.
    arc.push([level,unit(Math.sqrt(high/(sum+1e-8))),unit(.5*change),unit(onsets/(sum+1e-8))]
      .map(v=>Math.round(255*v)) as [number,number,number,number])
    tone.push([Math.round(255*unit(bass/(sum+1e-8))),total>0?Math.round(255*unit(weighted/(47*total))):0])
  }
  return {arc,tone}
}
export function trace(pcm:Int16Array):readonly Slice[]{return traceBands(pcm).arc}
export function readTone(input:unknown,arcLength:number):readonly Tone[]{
  if(!Array.isArray(input)||input.length!==arcLength||!arcLength)throw RangeError("Invalid tone")
  return Object.freeze(Array.from(input,s=>{
    if(!Array.isArray(s)||s.length!==2||[...s].some(v=>!Number.isInteger(v)||v<0||v>255))throw RangeError("Invalid tone slice")
    return Object.freeze([...s]) as Tone
  }))
}
export function readArc(input:readonly Slice[],ms:number){
  if(!Array.isArray(input)||input.length!==Math.ceil(ms/500))throw RangeError("Invalid musical contour")
  return Object.freeze(Array.from(input,s=>{
    if(!Array.isArray(s)||s.length!==4||[...s].some(v=>!Number.isInteger(v)||v<0||v>255))throw RangeError("Invalid musical slice")
    return Object.freeze([...s]) as Slice
  }))
}
// Keep analysis out of the render loop. Each frame reads two neighbouring
// decisions. Seeking backwards to a phrase must give the same performance.
export function composeArc(source:readonly Slice[]|undefined){
  if(!source?.length)return null
  const mean=(from:number,to:number,band:number)=>{
    let n=0,sum=0
    for(let j=Math.max(0,from);j<Math.min(source.length,to);j++){sum+=source[j]![band]!;n++}
    return sum/(255*Math.max(1,n))
  }
  const notes=source.map((_,i)=>{
    const now=mean(i-2,i+3,0),past=mean(i-20,i+1,0),future=mean(i,i+17,0)
    const intimacy=unit((.76-now)*1.55+unit((past-now)*3))
    return {build:unit((future-now)*5),after:unit((past-now)*4),intimacy,
      harmonic:mean(i-3,i+3,2),spark:mean(i-1,i+2,3),air:mean(i-2,i+3,1),level:now}
  })
  return (seconds:number)=>{
    if(!Number.isFinite(seconds)||seconds<0||seconds>=notes.length*.5)return null
    const i=Math.floor(seconds*2),a=notes[i]!,b=notes[i+1]??a
    const u=seconds*2-i,f=u*u*(3-2*u)
    const read=(key:keyof typeof a)=>a[key]+(b[key]-a[key])*f
    return {build:read("build"),after:read("after"),intimacy:read("intimacy"),harmonic:read("harmonic"),
      spark:read("spark"),air:read("air"),level:read("level")}
  }
}
