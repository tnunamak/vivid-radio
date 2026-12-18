/** Strength ranks hits within this band of one recording, never across bands or recordings. */
export type Band = Readonly<{at:readonly number[], strength:readonly number[]}>
export type Hits = Readonly<{low:Band, mid:Band}>
const RATE=8000,HOP=80,GAP=50,WARMUP=100,DC_TRANSIENT_MS=60
const LOW_CUTOFF=150,LOW_DC_BLOCK=15,MID_START=300,MID_END=3000
const PEAK_FLOOR=1e-7,FLOOR_MULTIPLIER=12,MEAN_MULTIPLIER=1.8,MIN_RISE=.75,MAX_RISE=4
const MEAN_ATTACK=.35,MEAN_RELEASE=.12,STRENGTH_QUANTILE=.95,MAX_STRENGTH=255
export const maxHits=(durationMs:number)=>Math.ceil(durationMs/GAP)
const band=(at:number[],strength:number[]):Band=>Object.freeze({at:Object.freeze(at),strength:Object.freeze(strength)})

function readBand(input:unknown,durationMs:number):Band {
  if(input===null||typeof input!=="object")throw RangeError("Invalid hit band")
  const {at,strength}=input as Partial<Band>
  if(!Array.isArray(at)||!Array.isArray(strength)||at.length!==strength.length||at.length>maxHits(durationMs))throw RangeError("Invalid hit band")
  const times:number[]=[],values:number[]=[]
  for(let i=0;i<at.length;i++){
    const t=at[i],s=strength[i]
    if(!Number.isSafeInteger(t)||t<0||t>=durationMs||t-(times.at(-1)??-Infinity)<GAP||
      !Number.isSafeInteger(s)||s<1||s>MAX_STRENGTH)throw RangeError("Invalid hit event")
    times.push(t);values.push(s)
  }
  return band(times,values)
}

export function readHits(input:unknown,durationMs:number):Hits {
  if(input===null||typeof input!=="object"||!Number.isSafeInteger(durationMs)||durationMs<=0)throw RangeError("Invalid hits")
  const {low,mid}=input as Partial<Hits>
  return Object.freeze({low:readBand(low,durationMs),mid:readBand(mid,durationMs)})
}

function filter(hz:number,high=false):(x:number)=>number {
  const w=2*Math.PI*hz/RATE,c=Math.cos(w),a=1+Math.sin(w)/Math.SQRT2
  const b0=(1+(high?c:-c))/(2*a),b1=(high?-2:2)*b0,a1=-2*c/a,a2=(2-a)/a
  let z1=0,z2=0
  return x=>{
    const y=b0*x+z1
    z1=b1*x-a1*y+z2;z2=b0*x-a2*y
    return y
  }
}

type Attack = {at:number[], magnitude:number[], prev:number, mean:number}
const attack=():Attack=>({at:[],magnitude:[],prev:0,mean:0})
function observe(out:Attack,now:number,energy:number,floor:number,limit:number,dcTransient:boolean):void {
  if(now===0){out.prev=energy;out.mean=energy;return}
  const rise=Math.log((energy+floor)/(out.prev+floor))
  if(now>=WARMUP&&!dcTransient&&out.at.length<limit&&energy>FLOOR_MULTIPLIER*floor&&energy>MEAN_MULTIPLIER*out.mean&&
      rise>MIN_RISE&&now-(out.at.at(-1)??-Infinity)>=GAP){
    out.at.push(now);out.magnitude.push(Math.sqrt(energy)*Math.min(rise,MAX_RISE))
  }
  out.mean+=(energy-out.mean)*(energy>out.mean?MEAN_ATTACK:MEAN_RELEASE)
  out.prev=energy
}
function scale({at,magnitude}:Attack):Band {
  const sorted=magnitude.slice().sort((a,b)=>a-b)
  const strong=sorted[Math.floor((sorted.length-1)*STRENGTH_QUANTILE)]??1
  return band(at,magnitude.map(x=>Math.max(1,Math.min(MAX_STRENGTH,Math.round(MAX_STRENGTH*x/strong)))))
}

export function hits(pcm8k:Int16Array):Hits {
  let peak=0
  for(const x of pcm8k)peak=Math.max(peak,Math.abs(x))
  if(!peak)return Object.freeze({low:band([],[]),mid:band([],[])})
  // A floor relative to the recording's peak preserves unclipped gain invariance.
  const floor=peak*peak*PEAK_FLOOR,low=attack(),mid=attack()
  const dc=filter(LOW_DC_BLOCK,true),low1=filter(LOW_CUTOFF),low2=filter(LOW_CUTOFF)
  const mid1=filter(MID_START,true),mid2=filter(MID_START,true),mid3=filter(MID_END)
  const limit=maxHits(Math.ceil(pcm8k.length*1000/RATE))
  let previous=pcm8k[0]??0,dcUntil=-Infinity
  for(let i=0;i<pcm8k.length;i+=HOP){
    const n=Math.min(HOP,pcm8k.length-i)
    let lo=0,mi=0,transitions=0
    for(let k=i;k<i+n;k++){
      const x=pcm8k[k]!,l=low2(low1(dc(x))),m=mid3(mid2(mid1(x)))
      if(x!==previous)transitions++
      previous=x
      lo+=l*l;mi+=m*m
    }
    lo/=n;mi/=n
    const now=i*1000/RATE
    // A lone edge between constant samples is DC, not an audible attack.
    if(transitions===1)dcUntil=now+DC_TRANSIENT_MS
    const dcTransient=now<dcUntil&&transitions<=1
    observe(low,now,lo,floor,limit,dcTransient)
    observe(mid,now,mi,floor,limit,dcTransient)
  }
  return Object.freeze({low:scale(low),mid:scale(mid)})
}
