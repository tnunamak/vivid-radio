export type Pulse = Readonly<{beats:readonly number[], bars:readonly number[], steady:number}>

export function readPulse(input:unknown, durationMs:number):Pulse {
  if(input===null||typeof input!=="object"||!Number.isSafeInteger(durationMs)||durationMs<=0)throw RangeError("Invalid pulse")
  const {beats,bars,steady}=input as Partial<Pulse>
  if(!Array.isArray(beats)||beats.length<2||beats.length>6000||!Array.isArray(bars)||bars.length>beats.length||
    typeof steady!=="number"||!Number.isFinite(steady)||steady<0||steady>1)throw RangeError("Invalid pulse")
  const beatCopy:number[]=[],barCopy:number[]=[]
  for(const t of beats){
    if(!Number.isSafeInteger(t)||t<0||t>=durationMs||t-(beatCopy.at(-1)??-Infinity)<200)throw RangeError("Invalid pulse beat")
    beatCopy.push(t)
  }
  for(const i of bars){
    if(!Number.isSafeInteger(i)||i<0||i>=beatCopy.length||i<=(barCopy.at(-1)??-1))throw RangeError("Invalid bar index")
    barCopy.push(i)
  }
  return Object.freeze({beats:Object.freeze(beatCopy),bars:Object.freeze(barCopy),steady})
}
