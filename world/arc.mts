// One small sample per half second. Level uses a local noise floor. Colour
// change uses pitch-class distributions so a gain change alone cannot win.
export type Slice=readonly [number,number,number,number]
export type Tone=readonly [number,number]
const unit=(v:number)=>Math.max(0,Math.min(1,v))
export const ARC_LEVEL_DB_SPAN=45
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
    const level=unit((10*Math.log10(sum/n+1e-10)+52)/ARC_LEVEL_DB_SPAN)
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

// These are absolute band levels, not the shares in the original arc and tone.
// One byte on a fixed dBFS scale, far enough below a quiet tone to keep its range.
export type BandLevels=readonly [number,number,number,number]
export const BAND_SAMPLE_RATE=24000
const BAND_FLOOR_DB=-100, BAND_CEILING_DB=0
export const BAND_DB_PER_BYTE=(BAND_CEILING_DB-BAND_FLOOR_DB)/255
const AUDIBLE_BANDS=[[35,130],[150,500],[800,3000],[4000,9000]] as const
const FFT_SIZE=2048, WINDOWS_PER_SLICE=8

/** Hann-windowed, single-sided bin power averaged over each band and slice. */
export function measureBandLevels(pcm24k:Int16Array):readonly BandLevels[] {
  const hop=BAND_SAMPLE_RATE/2, binHz=BAND_SAMPLE_RATE/FFT_SIZE
  const bounds=AUDIBLE_BANDS.map(([lo,hi])=>[Math.max(1,Math.round(lo/binHz)),Math.round(hi/binHz)] as const)
  const re=new Float64Array(FFT_SIZE),im=new Float64Array(FFT_SIZE)
  const rotateRe=new Float64Array(FFT_SIZE/2),rotateIm=new Float64Array(FFT_SIZE/2)
  for(let i=0;i<rotateRe.length;i++){
    const a=-2*Math.PI*i/FFT_SIZE
    rotateRe[i]=Math.cos(a);rotateIm[i]=Math.sin(a)
  }
  const permute=new Uint16Array(FFT_SIZE)
  for(let i=1,j=0;i<FFT_SIZE;i++){
    let bit=FFT_SIZE>>1
    for(;j&bit;bit>>=1)j^=bit
    permute[i]=j^=bit
  }
  const hann=(n:number)=>Float64Array.from({length:n},(_,i)=>n<3?1:.5-.5*Math.cos(2*Math.PI*i/(n-1)))
  const fullWindow=hann(FFT_SIZE), norm=(window:Float64Array)=>window.reduce((p,x)=>p+x*x,0)*FFT_SIZE
  const fullNorm=norm(fullWindow)
  const sums=new Float64Array(AUDIBLE_BANDS.length), levels:BandLevels[]=[]
  for(let pos=0;pos<pcm24k.length;pos+=hop){
    const available=Math.min(hop,pcm24k.length-pos), width=Math.min(FFT_SIZE,available)
    const window=width===FFT_SIZE?fullWindow:hann(width), powerNorm=window===fullWindow?fullNorm:norm(window)
    const frames=Math.min(WINDOWS_PER_SLICE,1+Math.floor((available-width)/(FFT_SIZE/2)))
    sums.fill(0)
    for(let frame=0;frame<frames;frame++){
      const at=pos+(frames===1?0:Math.round(frame*(available-width)/(frames-1)))
      im.fill(0)
      for(let j=0;j<FFT_SIZE;j++)re[permute[j]!]=j<width?pcm24k[at+j]!*window[j]!/32768:0
      for(let size=2;size<=FFT_SIZE;size*=2){
        const half=size/2,step=FFT_SIZE/size
        for(let off=0;off<FFT_SIZE;off+=size)for(let i=0;i<half;i++){
          const a=off+i,b=a+half,w=i*step
          const vr=rotateRe[w]!*re[b]!-rotateIm[w]!*im[b]!
          const vi=rotateRe[w]!*im[b]!+rotateIm[w]!*re[b]!
          re[b]=re[a]!-vr;im[b]=im[a]!-vi
          re[a]=re[a]!+vr;im[a]=im[a]!+vi
        }
      }
      for(let i=0;i<bounds.length;i++){
        const [first,last]=bounds[i]!
        let total=0
        for(let k=first;k<=last;k++)total+=re[k]!**2+im[k]!**2
        sums[i]=sums[i]!+total
      }
    }
    levels.push(bounds.map(([first,last],i)=>{
      const power=2*sums[i]!/(powerNorm*frames*(last-first+1))
      return Math.round(255*unit((10*Math.log10(power)-BAND_FLOOR_DB)/(BAND_CEILING_DB-BAND_FLOOR_DB)))
    }) as unknown as BandLevels)
  }
  return levels
}

export function readBandLevels(input:unknown,arcLength:number):readonly BandLevels[]{
  if(!Array.isArray(input)||!input.length||!arcLength||Math.abs(input.length-arcLength)>1)throw RangeError("Invalid band levels length")
  const bands=Array.from(input,span=>{
    if(!Array.isArray(span)||span.length!==4||[...span].some(v=>!Number.isInteger(v)||v<0||v>255))throw RangeError("Invalid band level slice")
    return Object.freeze([...span]) as BandLevels
  })
  if(bands.length<arcLength)bands.push(bands.at(-1)!)
  else bands.length=arcLength
  return Object.freeze(bands)
}
