import {traceBands,readArc,readTone,readBandLevels,type Slice,type Tone,type BandLevels} from "./arc.mjs"
import {texture, readTexture, type Texture} from "./phrasing.mjs"
import {readPulse,type Pulse} from "./pulse.mjs"
import {hits,readHits,type Hits} from "./hits.mjs"
import {steps,readSteps,type Steps} from "./steps.mjs"
// Analysis is done once, off the render path. A lift is a sustained change
// in energy or a sustained shift out of the bass register. Neither is a chorus label.
export type Lift = Readonly<{ atMs: number, strength: number, texture?:Texture }>
export type Score = Readonly<{
  version: 1, recording: string, durationMs: number, lifts: readonly Lift[], arc?:readonly Slice[], tone?:readonly Tone[], pulse?:Pulse, hits?:Hits, steps?:Steps, bands?:readonly BandLevels[]
}>

export function score(recording: string, durationMs: number, lifts: readonly Lift[],arc?:readonly Slice[],extra?:Readonly<{pulse?:unknown,hits?:unknown,steps?:unknown,tone?:unknown,bands?:unknown}>): Score {
  if (!recording || !Number.isSafeInteger(durationMs) || durationMs <= 0 || durationMs > 3600000)
    throw RangeError("Invalid recording or duration")
  let previous = -Infinity
  const cues = lifts.map(({atMs,strength,texture}) => {
    if (!Number.isSafeInteger(atMs) || atMs < 0 || atMs >= durationMs ||
        atMs - previous < 8000 || !(strength > 0 && strength <= 1) || !Number.isFinite(strength))
      throw RangeError("Invalid or overlapping lift")
    previous = atMs
    return Object.freeze(texture===undefined ? {atMs,strength} : {atMs,strength,texture:readTexture(texture)})
  })
  return Object.freeze({version:1, recording, durationMs, lifts:Object.freeze(cues),...(arc===undefined?{}:{arc:readArc(arc,durationMs)}),
    ...(extra?.tone===undefined?{}:{tone:readTone(extra.tone,arc?.length??0)}),
    ...(extra?.pulse===undefined?{}:{pulse:readPulse(extra.pulse,durationMs)}),
    ...(extra?.hits===undefined?{}:{hits:readHits(extra.hits,durationMs)}),
    ...(extra?.steps===undefined?{}:{steps:readSteps(extra.steps,durationMs)}),
    ...(extra?.bands===undefined?{}:{bands:readBandLevels(extra.bands,arc?.length??0)})})
}

/** Parse a public score, keeping valid optional parts independent of each other. */
export function readScore(input:Score) {
  if(input?.version!==1||typeof input.recording!=="string"||!/^[a-f0-9]{64}$/.test(input.recording)||!Array.isArray(input.lifts)||input.lifts.length>450)
    throw RangeError("Invalid recording score")
  const {recording,durationMs,lifts,arc}=input
  const base=score(recording,durationMs,lifts,arc)
  const dropped:("pulse"|"hits"|"tone"|"bands"|"steps")[]=[]
  function optional<T>(part:typeof dropped[number],read:()=>T):T|undefined {
    if(input[part]===undefined)return undefined
    try{return read()}catch{dropped.push(part);return undefined}
  }
  // The part validators bound input sizes before copying them.
  const pulse=optional("pulse",()=>readPulse(input.pulse,durationMs))
  const hits=optional("hits",()=>readHits(input.hits,durationMs))
  const tone=optional("tone",()=>readTone(input.tone,base.arc?.length??0))
  const steps=optional("steps",()=>readSteps(input.steps,durationMs))
  const bands=optional("bands",()=>readBandLevels(input.bands,base.arc?.length??0))
  return {sheet:{...base,pulse,hits,tone,...(steps===undefined?{}:{steps}),...(bands===undefined?{}:{bands})},dropped}
}

export function attachBandLevels(sheet:Score,bands:unknown):Score {
  return Object.freeze({...sheet,bands:readBandLevels(bands,sheet.arc?.length??0)})
}

// The sidecar names the master bytes, not the digest of decoded PCM.
export function attachPulse(sheet:Score,input:unknown,fileDigest:string):Score {
  if(!input||typeof input!=="object"||Array.isArray(input)||!(/^[a-f0-9]{64}$/.test(fileDigest)))
    throw RangeError("Invalid pulse sidecar")
  const fields=input as Record<string,unknown>
  if(Object.keys(fields).sort().join(",")!=="bars,beats,file"||fields.file!==fileDigest)
    throw RangeError("Pulse sidecar does not match the recording")
  return Object.freeze({...sheet,pulse:readPulse(fields,sheet.durationMs)})
}

export function analyze(recording: string, pcm8k: Int16Array): Score {
  const hop = 800 // 100 ms, mono, signed 16 bit
  const n = Math.floor(pcm8k.length/hop)
  const energy = new Float64Array(n), bassShare = new Float64Array(n)
  let low=0
  for (let i=0; i<n; i++) {
    let sum=0, bass=0
    for (let j=i*hop; j<(i+1)*hop; j++){
      const sample=pcm8k[j]!/32768
      low+=.124*(sample-low)
      bass+=low*low
      sum+=sample*sample
    }
    bassShare[i]=Math.min(1,bass/(sum+1e-9))
    energy[i]=sum/hop
  }
  // Compare trimmed means so a lone drum transient cannot win.
  function level(start:number, end:number) {
    const window=energy.slice(start,end).sort()
    const cut=Math.floor(window.length/5)
    let total=0
    for (let i=cut; i<window.length-cut; i++) total+=window[i]!
    return 10*Math.log10(1e-9+total/(window.length-2*cut))
  }
  const candidates: Lift[]=[]
  for (let i=20; i<=n-14; i++) {
    const after=level(i,i+14), before=level(i-20,i)
    if(after < -38 || energy[i]! < 10**((after-5)/10))continue
    if(after-before>=4){
      candidates.push({atMs:i*100,strength:after-before})
      continue
    }
    // A new upper register can enter at the same loudness. Require a
    // sustained separation across both windows, not just a missing kick.
    if(before < -38 || after<before-2 || bassShare[i-1]!-bassShare[i]!<.18)continue
    const shift=bassShare.slice(i-20,i).sort()[4]!-bassShare.slice(i,i+14).sort()[10]!
    if(shift>.32)candidates.push({atMs:i*100,strength:4+5*shift})
  }
  const selected:Lift[]=[]
  for (const cue of candidates.sort((a,b)=>b.strength-a.strength)) {
    if (selected.every(other=>Math.abs(other.atMs-cue.atMs)>=8000))
      selected.push({...cue,texture:texture(pcm8k,cue.atMs),strength:Math.min(1,cue.strength/14)})
  }
  const {arc,tone}=traceBands(pcm8k)
  return score(recording, Math.ceil(pcm8k.length/8), selected.sort((a,b)=>a.atMs-b.atMs),arc,{tone,hits:hits(pcm8k),steps:steps(pcm8k)})
}
