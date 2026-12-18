import {score} from "../../runtime/world/core/score.mjs"

// Reports before patch selection replay the free-swimming sea they recorded.
export function labPatch(requested, previous, resume) {
  const saved=previous && (previous.patch??"none")
  const selected=requested??saved??"sea"
  if(!["sea","unison","none"].includes(selected))throw RangeError("WORLD_PATCH must be sea, unison or none")
  if(resume && selected!==saved)throw Error("A checkpoint resumes with its original patch; use REPLAY for a paired film")
  return selected
}

export function replaySheet(saved, recording) {
  if(saved?.version!==1 || saved.recording!==recording)throw Error("Replay requires the same recording")
  return score(saved.recording,saved.durationMs,saved.lifts,saved.arc,{
    tone:saved.tone,hits:saved.hits,pulse:saved.pulse
  })
}
