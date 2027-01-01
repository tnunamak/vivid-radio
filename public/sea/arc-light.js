// The light of the arc (arc.js): it dims and opens the whole world by its colours, which are numbers. No shader knows of it.
import {ROWS} from "./media.js"

const LIT = ["deep", "mid", "bright", "nightDeep", "nightMid", "nightBright", "sun", "moon", "low", "high", "beam", "wall", "crest", "heart"].map(r => ROWS.indexOf(r)), SINGLE = ["uDeep", "uMid", "uShallow", "uNightDeep", "uNightMid", "uNightShallow", "uSunColor", "uMoonColor"]
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k

export function lightOfArc({water, post}) {
  const arc = water.arc; if (!water.stepMedium) return // a rig without water
  // The world sinks to its own night, and the jellyfish, which burns by itself, does not: what sun, moon and sky lay on things is turned down, and the far with them.
  // stepMedium has just worked all of these out afresh, so nothing adds up from step to step.
  let apart = 0, shown = 1; const turn = water.stepMedium.bind(water), u = water.uniforms, COUNT = ROWS.length
  water.stepMedium = (dt, eye) => { turn(dt, eye)
    const night = water.night; apart = clamp(apart + (night?.state === "inside" || night?.state === "home" ? dt / 2 : -dt / 12)) // another world has a dark and a climax of its own, and so has the way home from it (night-stage.js): the two never add up
    const k = mix(arc.light, 1, apart), whole = 1 - (night?.k ?? 0), pale = water.medium.pale, own = k < 1 ? mix(k, 1, .2 * pale) * mix(1, k, .7 * clamp(water.medium.gold + .5 * pale)) /* gold is far brighter than a picture can show: it takes more to see it sink */ : mix(1, k, .5 * (1 - .7 * pale))
    for (const r of LIT) { for (let m = 0; m < 4; m++) u.uTable.value[m * COUNT + r].multiplyScalar(own); u.uMedium.value[r].multiplyScalar(own); if (u.uPlaneOn.value > 0) u.uMedium.value[COUNT + r].multiplyScalar(own) }
    for (const name of SINGLE) u[name].value.multiplyScalar(own)
    const seen = post?.grade; if (seen) { const want = water.dive?.active ? .8 : k < 1 ? mix(1, k, .1 * whole) : 1 + (k - 1) * whole * .6 * (1 - .6 * pale); shown = clamp(want, shown - .5 * dt, shown + .5 * dt); seen.uExposure.value = shown; /* slowly, a little low in the fall, and never by how deep the fall is: cells fly past in there, and brighter ones would flicker */ seen.uVignette.value = .35 + .45 * clamp(1 - k) * whole } }
}
