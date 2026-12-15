// All measurements refer to the same decoded mono 8 kHz master. These are
// spectral and envelope contrasts, not guesses about instruments or genre.
export type Texture = Readonly<{weight:number, brilliance:number, attack:number, contrast:number}>
const unit=(x:number)=>Math.max(0,Math.min(1,x))

export function texture(samples:Int16Array, atMs:number):Texture {
  function window(start:number,end:number){
    let slow=0,previous=0,power=0,low=0,high=0,block=0,last=0,flux=0
    for(let i=Math.max(0,start);i<Math.min(samples.length,end);i++){
      const x=samples[i]!/32768
      slow+=.124*(x-slow) // one-pole low pass, about 170 Hz
      power+=x*x
      low+=slow*slow
      high+=(x-previous)**2
      previous=x
      block+=x*x
      if(i%400===399){
        flux+=Math.max(0,block-last)
        last=block
        block=0
      }
    }
    const denom=power+1e-9
    return {weight:unit(low/denom),brilliance:unit(Math.sqrt(high/denom)),attack:unit(2*flux/denom)}
  }
  const i=atMs*8, before=window(i-12800,i), after=window(i,i+12800)
  const contrast=unit(Math.abs(after.weight-before.weight)+Math.abs(after.brilliance-before.brilliance)+.5*Math.abs(after.attack-before.attack))
  return {...after,contrast}
}

export function readTexture(t:Texture):Texture {
  const {weight,brilliance,attack,contrast}=t
  if(![weight,brilliance,attack,contrast].every(v=>Number.isFinite(v)&&v>=0&&v<=1))
    throw RangeError("Invalid phrase texture")
  return Object.freeze({weight,brilliance,attack,contrast})
}
