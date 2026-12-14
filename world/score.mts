// Analysis is done once, off the render path. A lift is a sustained change
// in recorded energy. It is deliberately not labelled a chorus or a beat.
export type Lift = Readonly<{ atMs: number, strength: number }>
export type Score = Readonly<{
  version: 1, recording: string, durationMs: number, lifts: readonly Lift[]
}>

export function score(recording: string, durationMs: number, lifts: readonly Lift[]): Score {
  if (!recording || !Number.isSafeInteger(durationMs) || durationMs <= 0 || durationMs > 3600000)
    throw RangeError("Invalid recording or duration")
  let previous = -Infinity
  const cues = lifts.map(({atMs,strength}) => {
    if (!Number.isSafeInteger(atMs) || atMs < 0 || atMs >= durationMs ||
        atMs - previous < 8000 || !(strength > 0 && strength <= 1) || !Number.isFinite(strength))
      throw RangeError("Invalid or overlapping lift")
    previous = atMs
    return Object.freeze({atMs,strength})
  })
  return Object.freeze({version:1, recording, durationMs, lifts:Object.freeze(cues)})
}

export function analyze(recording: string, pcm8k: Int16Array): Score {
  const hop = 800 // 100 ms, mono, signed 16 bit
  const n = Math.floor(pcm8k.length/hop)
  const energy = new Float64Array(n)
  for (let i=0; i<n; i++) {
    let sum=0
    for (let j=i*hop; j<(i+1)*hop; j++) sum += (pcm8k[j]!/32768)**2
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
    if (after < -38 || after-before < 4 || energy[i]! < 10**((after-5)/10)) continue
    candidates.push({atMs:i*100,strength:after-before})
  }
  const selected:Lift[]=[]
  for (const cue of candidates.sort((a,b)=>b.strength-a.strength)) {
    if (selected.every(other=>Math.abs(other.atMs-cue.atMs)>=8000))
      selected.push({...cue,strength:Math.min(1,cue.strength/14)})
  }
  return score(recording, Math.ceil(pcm8k.length/8), selected.sort((a,b)=>a.atMs-b.atMs))
}
