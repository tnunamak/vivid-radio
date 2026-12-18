// Seconds in and out. Reported output delay is an estimate, not a hardware timestamp.
const leadMargin=.040, maxDelay=.5, settleSeconds=.25, maxStep=.050
const valid=(n:number|undefined):number=>typeof n==="number"&&Number.isFinite(n)&&n>0?n:0
export function heardDelay(previous:number,baseLatency:number|undefined,outputLatency:number|undefined,elapsed:number):number {
  const from=Math.min(maxDelay,valid(previous))
  const target=Math.min(maxDelay,Math.max(0,valid(baseLatency)+valid(outputLatency)-leadMargin))
  return from+(target-from)*(-Math.expm1(-Math.min(maxStep,valid(elapsed))/settleSeconds))
}
