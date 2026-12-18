const {parentPort,workerData:{raw,digest}} = require("node:worker_threads");
const {createHash} = require("node:crypto");
(async ()=>{
  const {analyze} = await import("./runtime/world/core/score.mjs");
  if (raw.byteLength % 2) throw RangeError("Decoder returned incomplete PCM");
  const recording = digest || createHash("sha256").update(raw).digest("hex");
  // Decode signed little-endian words without assuming native byte order.
  const bytes = new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
  const samples = new Int16Array(bytes.byteLength / 2);
  for(let i=0;i<samples.length;i++) samples[i]=bytes.getInt16(i*2,true);
  parentPort.postMessage({sheet:analyze(recording,samples)});
})().catch(error=>parentPort.postMessage({error:error.message}));
