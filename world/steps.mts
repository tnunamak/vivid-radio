export type StepLane = Readonly<{at:readonly number[],size:readonly number[]}>
export type Steps = Readonly<{up:StepLane,down:StepLane}>

const RATE=8000, FRAME_MS=20, FRAME_SAMPLES=RATE*FRAME_MS/1000
const WINDOW=20, MIN_DB=3, GAP_MS=200, FLOOR_DB=-100
// Size is the absolute mean-level change in half-decibel units, rounded.
const MAX_SIZE=255, MAX_DURATION_MS=3600000
const lane=(at:number[]=[],size:number[]=[]):StepLane=>
  Object.freeze({at:Object.freeze(at),size:Object.freeze(size)})
const result=(up=lane(),down=lane()):Steps=>Object.freeze({up,down})
const maxEvents=(durationMs:number)=>Math.ceil(durationMs/GAP_MS)

function readLane(value:unknown,durationMs:number):StepLane {
  if(!value||typeof value!=="object"||Array.isArray(value))throw RangeError("Invalid step lane")
  const {at,size}=value as Partial<StepLane>
  if(!Array.isArray(at)||!Array.isArray(size)||at.length!==size.length||at.length>maxEvents(durationMs))
    throw RangeError("Invalid step lane")
  const times:number[]=[],sizes:number[]=[]
  let previous=-1
  for(let i=0;i<at.length;i++){
    const time=at[i], amount=size[i]
    if(!Number.isSafeInteger(time)||time<=previous||time>=durationMs||
      !Number.isSafeInteger(amount)||amount<1||amount>MAX_SIZE)throw RangeError("Invalid step event")
    times.push(time);sizes.push(amount);previous=time
  }
  return lane(times,sizes)
}

export function readSteps(value:unknown,durationMs:number):Steps {
  if(!value||typeof value!=="object"||Array.isArray(value)||!Number.isSafeInteger(durationMs)||durationMs<=0||durationMs>MAX_DURATION_MS)
    throw RangeError("Invalid steps")
  const {up,down}=value as Partial<Steps>
  return result(readLane(up,durationMs),readLane(down,durationMs))
}

type Candidate={frame:number,db:number}
function keep(candidates:Candidate[],frames:number):StepLane {
  const blocked=new Uint8Array(frames), picked:Candidate[]=[]
  // Largest first; on exact ties take the earlier boundary. Then put back in audio order.
  candidates.sort((a,b)=>b.db-a.db||a.frame-b.frame)
  const radius=GAP_MS/FRAME_MS-1
  for(const x of candidates)if(!blocked[x.frame]){
    picked.push(x)
    blocked.fill(1,Math.max(0,x.frame-radius),Math.min(frames,x.frame+radius+1))
  }
  picked.sort((a,b)=>a.frame-b.frame)
  return lane(picked.map(x=>x.frame*FRAME_MS),picked.map(x=>Math.min(MAX_SIZE,Math.round(2*x.db))))
}

export function steps(pcm8k:Int16Array):Steps {
  // Full frames only: no invented padding beyond the recording.
  const frames=Math.floor(pcm8k.length/FRAME_SAMPLES)
  if(frames<2*WINDOW)return result()
  const db=new Float64Array(frames), sum=new Float64Array(frames+1)
  for(let i=0,k=0;i<frames;i++){
    let energy=0
    for(let n=0;n<FRAME_SAMPLES;n++,k++){const x=pcm8k[k]!;energy+=x*x}
    db[i]=Math.max(FLOOR_DB,10*Math.log10(energy/(FRAME_SAMPLES*32768**2)))
    sum[i+1]=sum[i]!+db[i]!
  }
  const climb=(i:number)=>((sum[i+WINDOW]!-sum[i]!)-(sum[i]!-sum[i-WINDOW]!))/WINDOW
  // One very loud frame can exceed 3 dB against the floor. Confirm persistence
  // without the loudest frame on each side; rank and size the untrimmed climb.
  function persistent(i:number):number {
    let before=-Infinity,after=-Infinity
    for(let n=0;n<WINDOW;n++){
      before=Math.max(before,db[i-WINDOW+n]!)
      after=Math.max(after,db[i+n]!)
    }
    const a=sum[i+WINDOW]!-sum[i]!-after,b=sum[i]!-sum[i-WINDOW]!-before
    return (a-b)/(WINDOW-1)
  }
  const up:Candidate[]=[],down:Candidate[]=[]
  for(let i=WINDOW;i<=frames-WINDOW;i++){
    const c=climb(i)
    if(Math.abs(c)<MIN_DB)continue
    const sign=c>0?1:-1, magnitude=sign*c
    if(i>WINDOW&&sign*climb(i-1)>=magnitude)continue
    if(i<frames-WINDOW&&sign*climb(i+1)>magnitude)continue
    if(sign*persistent(i)<MIN_DB)continue
    const candidates=sign>0?up:down
    candidates.push({frame:i,db:magnitude})
  }
  return result(keep(up,frames),keep(down,frames))
}
