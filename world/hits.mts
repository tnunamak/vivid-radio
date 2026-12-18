export type Band = Readonly<{at:readonly number[], strength:readonly number[]}>
export type Hits = Readonly<{low:Band, mid:Band}>
const RATE=8000,HOP=80,GAP=50,LIMIT=8000
const band=(at:number[],strength:number[]):Band=>Object.freeze({at:Object.freeze(at),strength:Object.freeze(strength)})

function readBand(input:unknown,durationMs:number):Band {
  if(input===null||typeof input!=="object")throw RangeError("Invalid hit band")
  const {at,strength}=input as Partial<Band>
  if(!Array.isArray(at)||!Array.isArray(strength)||at.length!==strength.length||at.length>LIMIT)throw RangeError("Invalid hit band")
  const times:number[]=[],values:number[]=[]
  for(let i=0;i<at.length;i++){
    const t=at[i],s=strength[i]
    if(!Number.isSafeInteger(t)||t<0||t>=durationMs||t-(times.at(-1)??-Infinity)<GAP||
      !Number.isSafeInteger(s)||s<1||s>255)throw RangeError("Invalid hit event")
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
function observe(out:Attack,now:number,energy:number,other:number,floor:number):void {
  const rise=Math.log((energy+floor)/(out.prev+floor))
  // Keep a rise over the local floor, not a steady tone or another band's tail.
  if(out.at.length<LIMIT&&energy>12*floor&&energy>1.8*out.mean&&energy>.25*other&&
      rise>.75&&now-(out.at.at(-1)??-Infinity)>=GAP){
    out.at.push(now);out.magnitude.push(Math.sqrt(energy)*Math.min(rise,4))
  }
  out.mean+=(energy-out.mean)*(energy>out.mean?.35:.12)
}
function scale({at,magnitude}:Attack):Band {
  const sorted=magnitude.slice().sort((a,b)=>a-b)
  const strong=sorted[Math.floor((sorted.length-1)*.95)]??1
  return band(at,magnitude.map(x=>Math.max(1,Math.min(255,Math.round(255*x/strong)))))
}

export function hits(pcm8k:Int16Array):Hits {
  let peak=0
  for(const x of pcm8k)peak=Math.max(peak,Math.abs(x))
  if(!peak)return Object.freeze({low:band([],[]),mid:band([],[])})
  // A floor relative to the recording's peak preserves unclipped gain invariance.
  const floor=peak*peak*1e-7,low=attack(),mid=attack()
  const low1=filter(150),low2=filter(150),mid1=filter(300,true),mid2=filter(300,true),mid3=filter(3000)
  for(let i=0;i<pcm8k.length;i+=HOP){
    const n=Math.min(HOP,pcm8k.length-i)
    let lo=0,mi=0
    for(let k=i;k<i+n;k++){
      const x=pcm8k[k]!,l=low2(low1(x)),m=mid3(mid2(mid1(x)))
      lo+=l*l;mi+=m*m
    }
    lo/=n;mi/=n
    const now=i*1000/RATE
    observe(low,now,lo,Math.max(mi,mid.prev),floor)
    observe(mid,now,mi,Math.max(lo,low.prev),floor)
    low.prev=lo;mid.prev=mi
  }
  return Object.freeze({low:scale(low),mid:scale(mid)})
}
