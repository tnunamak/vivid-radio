import {score} from "../../runtime/world/core/score.mjs"
import {PATCHES,patchFor} from "../../runtime/world/core/patch.mjs"

export const labPatchNames=Object.keys(PATCHES).join("|")
const resolved=name=>typeof name==="string"&&Object.hasOwn(PATCHES,name)?name:"default"

// Reports from before patch selection replay the legacy sea they recorded.
export function labPatch(requested, previous, resume) {
  const saved=previous?resolved(previous.patch??"legacy"):null
  const selected=resolved(requested??saved??"default")
  if(resume && (saved===null || patchFor(selected)!==patchFor(saved)))
    throw Error("A checkpoint resumes with its original patch; use REPLAY for a paired film")
  return selected
}

// The simulation reuses its frame and slots. Save only the diagnostic values
// so a later tick can never change a recorded source or edge.
export function snapshotDrives(drives){
  const entries=Object.entries(drives??{})
  if(!entries.length)throw Error("Lab tick did not provide its drive frame")
  return Object.fromEntries(entries.map(([name,drive])=>[
    name,{source:typeof drive?.source==="string"?drive.source:null,
      ...(typeof drive?.value==="number"?{value:drive.value}:{}),
      ...(typeof drive?.lock==="number"?{value:drive.lock,phase:drive.count?drive.cycles?.[0]?.phase??null:null}:{}),
      ...(Object.hasOwn(drive??{},"part")?{part:drive.part}:{}),
      ...(name==="stroke"&&typeof drive?.spread==="string"?{spread:drive.spread}:{}),
      ...(name==="place.turn"&&typeof drive?.count==="number"?{count:drive.count,strength:drive.strength}:{}),
      ...(typeof drive?.fresh==="boolean"?{fresh:drive.fresh}:{})}
  ]))
}

export function replaySheet(saved, recording) {
  if(saved?.version!==1 || saved.recording!==recording)throw Error("Replay requires the same recording")
  return score(saved.recording,saved.durationMs,saved.lifts,saved.arc,{
    tone:saved.tone,hits:saved.hits,pulse:saved.pulse,steps:saved.steps,bands:saved.bands
  })
}
