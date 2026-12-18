const {parentPort,workerData:{raw,digest,bandsDurationMs}} = require("node:worker_threads");
const {createHash} = require("node:crypto");
const BAND_DURATION_SLOP_MS=2;
(async ()=>{
  if (raw.byteLength % 2) throw RangeError("Decoder returned incomplete PCM");
  // Decode signed little-endian words without assuming native byte order.
  const bytes = new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
  const samples = new Int16Array(bytes.byteLength / 2);
  for(let i=0;i<samples.length;i++) samples[i]=bytes.getInt16(i*2,true);
  if(bandsDurationMs!==undefined){
    const {BAND_SAMPLE_RATE,measureBandLevels}=await import("./runtime/world/core/arc.mjs");
    // Independent resampling may round a final sample and the old duration
    // rounds up to milliseconds. Larger disagreements are not aligned data.
    if(Math.abs(samples.length*1000/BAND_SAMPLE_RATE-bandsDurationMs)>BAND_DURATION_SLOP_MS)
      throw RangeError("Band PCM does not match the recording duration");
    parentPort.postMessage({bands:measureBandLevels(samples)});
  }else{
    const {analyze}=await import("./runtime/world/core/score.mjs");
    const recording=digest||createHash("sha256").update(raw).digest("hex");
    parentPort.postMessage({sheet:analyze(recording,samples)});
  }
})().catch(error=>parentPort.postMessage({error:error.message}));
