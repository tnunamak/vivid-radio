// WHOSE TURN IT IS. The ride shows one thing at a time beside the jellyfish: what the director visits, else a world of the garden, else one
// great flower. Everything that is not awake stands dark and bare, as the far shapes of the picture. Nothing waits its turn for long, so a
// minute shows as much as a crowd would, each with room of its own.
//
// stage = what the director looks at, if it stands in the picture: {id, world: is it one of the garden's}. things = the garden's worlds in the
// picture: {id, size (half heights of the picture), far (metres)}. Answers the id that is awake (-1: none) and whether the flower has its turn.
export const TURN = {stage: 6, world: 5, flower: 7, gone: .4}
export function createTurns() {
  const turn = {id: -1, flower: false, age: 0}, been = []; let host = -1, hosted = 0, lost = 0, last = "flower"
  const take = (id, flower) => { if (turn.id === id && turn.flower === flower) return; if (id >= 0) { been.push(id); if (been.length > 9) been.shift() } if (flower || id >= 0) last = flower ? "flower" : "world"; turn.id = id; turn.flower = flower; turn.age = 0; lost = 0 }
  const worth = o => (been.includes(o.id) ? .3 : 1) * Math.min(o.size, 1.2) * (o.far < 16 ? .3 : 1)
  const big = (things, id) => things.some(o => o.id === id && o.size > .7) // what fills the picture is what one looks at
  return {turn, step(dt, stage, things) {
    turn.age += dt
    if (!stage) host = -1; else if (stage.id !== host) { host = stage.id; hosted = 0 } else hosted += dt
    if (stage && (stage.world || hosted < TURN.stage)) { take(stage.world ? stage.id : -1, false); return turn } // a visit to a world keeps it awake to the end; a wonder has the picture to itself at first
    const here = turn.id >= 0 && things.some(o => o.id === turn.id); lost = turn.id >= 0 && !here ? lost + dt : 0
    if (turn.flower ? turn.age < TURN.flower && !stage : turn.id >= 0 && lost < TURN.gone && turn.age < TURN.world * (big(things, turn.id) ? 2 : 1)) return turn
    if (!stage && last === "world") { take(-1, true); return turn }
    let best = null; for (const o of things) if (o.id !== turn.id && o.size > .09 && (!best || worth(o) > worth(best))) best = o
    if (best) take(best.id, false); else if (!stage) { if (!turn.flower) take(-1, true) } else if (!here) take(-1, false)
    return turn
  }}
}
