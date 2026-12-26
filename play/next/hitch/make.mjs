// Sculpt the next animal and grow its reef while the current one swims.
// The wave tile and sound bank are shared through the whole visit.
import { sculpt } from "./sculpt.mjs";
import { garden } from "./reef.mjs";
import { currents } from "./water.mjs";
import { prepare } from "./voice.mjs";

export async function make(seed,world,pause) {
  const model={seed,body:sculpt(seed)};
  if(pause)await pause();
  model.reef=garden(seed);
  if(world) {
    if(pause)await pause();
    model.waves=currents();
    if(pause)await pause();
    model.samples=prepare();
  }
  return model;
}

if(typeof WorkerGlobalScope!=="undefined" && self instanceof WorkerGlobalScope) {
  self.onmessage=async ({data:{seed,world}})=>{
    const model=await make(seed,world);
    const transfer=[model.body.vertices.buffer,model.body.indices.buffer,model.reef.points.buffer];
    if(world) {
      transfer.push(model.waves.buffer);
      for(const a of Object.values(model.samples))transfer.push(a.buffer);
    }
    self.postMessage(model,transfer);
  };
}
