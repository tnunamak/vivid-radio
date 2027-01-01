// WHOSE TURN IT IS. The ride shows one thing at a time beside the jellyfish: what the director visits, a great creature that swims through, a
// world of the garden, a smaller creature that keeps the jellyfish company, or one great flower. What is not awake stands dark and bare, as
// the far shapes of the picture, or stays away. Nothing waits long for its turn, so that things follow one another instead of standing together.
//
// stage = what the director looks at, if it stands in the picture: {id, world: is it one of the garden's, size}. things = the garden's worlds in the
// picture: {id, size (half heights of the picture), far (metres)}. guest = a great creature or a guest of the song swims through: it is the one
// thing then. Only a world that the director visits stays awake beside it, and after a while alone it is seen past a flower now and then.
// turn.far = far-thing.js says that something stands far off, and we are on our way there.
// Answers {kind: "world", "creature", "flower", "guest" or null, id: the world that is awake or -1, age: seconds}.
export const TURN = {stage: 6, world: 5, creature: 9, flower: 7, guest: 8, gone: .4, large: .5}, ORDER = ["world", "creature", "flower"]
export function createTurns() {
  const turn = {kind: null, id: -1, age: 0, far: false}, been = []; let guested = 0, host = -1, hosted = 0, lost = 0, last = "flower"
  const take = (kind, id = -1) => { if (turn.kind === kind && turn.id === id) return turn; if (id >= 0) { been.push(id); if (been.length > 9) been.shift() } if (ORDER.includes(kind)) last = kind; turn.kind = kind; turn.id = id; turn.age = 0; lost = 0; return turn }
  const worth = o => (been.includes(o.id) ? .3 : 1) * Math.min(o.size, 1.2) * (o.far < 16 ? .3 : 1)
  const big = (things, id) => things.some(o => o.id === id && o.size > .7) // what fills the picture is what one looks at
  return {turn, step(dt, stage, things, guest = false) {
    turn.age += dt
    if (!stage) host = -1; else if (stage.id !== host) { host = stage.id; hosted = 0 } else hosted += dt
    if (turn.far) return take("guest") // what one sees from so far off is the one thing, all the way there: no flower before the lens, and every world dark
    if (stage?.world) return take("world", stage.id) // a visit to a world keeps it awake to the end
    guested = guest ? guested + dt : 0
    if (guest) return !stage && guested > TURN.guest && (turn.kind === "flower" ? turn.age < TURN.flower : turn.age >= TURN.guest) ? take("flower") : take("guest") // alone at first, then now and then a flower near the lens, past which one looks at it
    if (stage && hosted < TURN.stage) return take(null) // a wonder has the picture to itself at first
    const large = stage?.size > TURN.large, may = kind => kind === "creature" || (kind === "world" ? !large && things.some(o => o.id !== turn.id && o.size > .09) : !stage) // beside a large wonder no world, and beside any the director himself says when there is a flower
    lost = turn.id >= 0 && !things.some(o => o.id === turn.id) ? lost + dt : 0
    if (turn.kind === "world" ? !large && lost < TURN.gone && turn.age < TURN.world * (big(things, turn.id) ? 2 : 1) : ORDER.includes(turn.kind) && may(turn.kind) && turn.age < TURN[turn.kind]) return turn
    const from = ORDER.indexOf(last), next = [1, 2, 3].map(i => ORDER[(from + i) % 3]).find(may); if (next !== "world") { if (turn.kind === next) turn.age = 0; return take(next) }
    let best = null; for (const o of things) if (o.id !== turn.id && o.size > .09 && (!best || worth(o) > worth(best))) best = o
    return take("world", best.id)
  }}
}
