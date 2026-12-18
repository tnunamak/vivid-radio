export const MAX_PULSE_BEATS=6000
export type Pulse = Readonly<{beats:readonly number[], bars:readonly number[]}>

export function readPulse(input:unknown, durationMs:number):Pulse {
  if(input===null||typeof input!=="object"||!Number.isSafeInteger(durationMs)||durationMs<=0)throw RangeError("Invalid pulse")
  const {beats,bars}=input as Partial<Pulse>
  if(!Array.isArray(beats)||beats.length<2||beats.length>MAX_PULSE_BEATS||!Array.isArray(bars)||bars.length>beats.length)throw RangeError("Invalid pulse")
  const beatCopy:number[]=[],barCopy:number[]=[]
  for(const t of beats){
    if(!Number.isSafeInteger(t)||t<0||t>=durationMs||t-(beatCopy.at(-1)??-Infinity)<200)throw RangeError("Invalid pulse beat")
    beatCopy.push(t)
  }
  for(const i of bars){
    if(!Number.isSafeInteger(i)||i<0||i>=beatCopy.length||i<=(barCopy.at(-1)??-1))throw RangeError("Invalid bar index")
    barCopy.push(i)
  }
  return Object.freeze({beats:Object.freeze(beatCopy),bars:Object.freeze(barCopy)})
}

/** Convert tracker seconds to actual kept beat times and bar indexes. */
export function fromTimes(beatSeconds:unknown,barStartSeconds:unknown,durationMs:number):Pulse {
  if(!Array.isArray(beatSeconds)||!Array.isArray(barStartSeconds))throw RangeError("Invalid tracker times")
  const times=(items:unknown[])=>items.filter((x):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x*1000<durationMs)
    .map(x=>Math.round(x*1000)).filter(x=>x<durationMs).sort((a,b)=>a-b)
  const beats:number[]=[],bars:number[]=[]
  for(const t of times(beatSeconds))if(t-(beats.at(-1)??-Infinity)>=200)beats.push(t)
  let i=0
  for(const t of times(barStartSeconds)){
    while(i+1<beats.length&&Math.abs(t-beats[i+1]!)<Math.abs(t-beats[i]!))i++
    if(Math.abs(t-beats[i]!)<=70&&i!==bars.at(-1))bars.push(i)
  }
  return readPulse({beats,bars},durationMs)
}
