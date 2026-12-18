// A lab checkpoint is a reproducible input history plus a boundary observation.
// No GPU buffers or DOM objects cross browser sessions. Verify the restored
// view before allowing the first command of an alternative continuation.
import {createHash} from "node:crypto"
import {checkpointIndex} from "./branch.mjs"

function observation(sample){
  const {tick, time, cursor, airing, follow, targets, flight, location, velocity,
    contact, yaw, pitch, pan, dist, cameraPosition, cameraQuaternion, fov,
    beat, answering, music, pixelHash}=sample
  return {tick,time,cursor,airing,follow,targets,flight,location,velocity,
    contact,yaw,pitch,pan,dist,cameraPosition,cameraQuaternion,fov,
    beat,answering,music,pixelHash}
}

export function seal(report,ms){
  const {start,seconds,viewport,fps,tier,variant,patch,encounter,warmup,info}=report.summary
  const index=checkpointIndex(ms,fps,seconds)
  const suffix=report.samples.slice(index).map(observation)
  const boundary=suffix[0]
  if(report.version!==2 || report.samples.length!==seconds*fps || !boundary || boundary.tick!==warmup+ms*60/1000+1 ||
     boundary.cursor!==report.commands.filter(c=>c.atMs<=ms).length ||
     suffix.some(s=>!/^[a-f0-9]{64}$/.test(s.pixelHash) || !s.music))
    throw Error("Incomplete checkpoint")
  const data={ms,start,seconds,viewport,fps,tier,variant,...(patch===undefined?{}:{patch}),encounter,warmup,seed:info.seed,
    sheet:report.sheet,tape:report.tape,commands:report.commands,suffix}
  const digest=createHash("sha256").update(JSON.stringify(data)).digest("hex")
  return {version:1,ms,digest}
}

export function openCheckpoint(report){
  const checkpoint=report?.checkpoint
  if(checkpoint?.version!==1)throw Error("Resume needs a checkpoint report")
  if(seal(report,checkpoint.ms).digest!==checkpoint.digest)throw Error("Checkpoint digest mismatch")
  return checkpoint.ms
}

export function differences(expected,actual){
  const a=observation(expected), b=observation(actual)
  // Compare as recorded. JSON normalizes negative zero even when the
  // renderer happened to produce it on the second run.
  return Object.keys(a).filter(key=>JSON.stringify(a[key])!==JSON.stringify(b[key]))
}
