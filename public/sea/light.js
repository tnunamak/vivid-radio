// Weight: what stands between a surface and the light, and what lies close to it, darkens it.
//
// Nobody has to ask for a shadow. Every solid already places itself in its own vertex shader, so the shadow picture draws the
// same meshes with the same vertex shader from the light's side, and only the pixel shader is swapped. Shapes that the graphics
// card bends therefore cast exactly the shape that is seen. Meshes come and go, so the list of casters is read from the scene.
//
//   seaShade(p, N)   0..1, how much of the main light reaches a point. seaLight already uses it.
//   seaShadeAir(p)   the same in one cheap look, for shafts and haze
//   seaLamp(p, N)    the lead's own light on a surface: a pool round it on whatever lies behind. seaLight already uses it. What stands
//                    between a surface and the lead throws a shadow outward: light-contact.js
//   seaStage(p), seaRim(..) and the light of each medium: see light-keys.js
//   mesh.userData.shadow = false keeps a mesh from casting.
import {createShadow} from "./light-shadow.js"
import {createContact} from "./light-contact.js"
import {createKeys, STUB} from "./light-keys.js"
import {createBurst} from "./light-burst.js"
import {createPlace} from "./light-place.js"
import {createSunBody} from "./light-sun.js"

export function create(ctx, scene) {
  const {water} = ctx, shadow = createShadow(ctx, scene), keys = createKeys(ctx), contact = createContact(ctx, keys), skip = {}, burst = createBurst(water), place = createPlace(ctx); let now = null, fire = null
  if (!water.glsl.includes(STUB)) throw Error("water.js has no key light to replace")
  water.glsl = water.glsl.replace(STUB, keys.glsl)
  const turn = water.stepMedium.bind(water); water.stepMedium = (dt, eye) => { turn(dt, eye); keys.step(dt); if (now && dt > 0) { place.step(now, dt); keys.fire(dt); fire.step(now) } } // the light follows the medium, step by step
  keys.step(0); fire = createSunBody(ctx, scene, place)
  return {
    parts: {shadow, contact}, skip, keys, burst, place, fire,         // skip is for measuring
    step(frame) { now = frame; burst.step(frame) }, // before the parts, so all of them read this step's burst
    draw(frame) { // the lamp swells a little as the bell squeezes and on the heartbeat: its pool is wide, and more would flash. Warm whatever colour the lead is
      const u = water.uniforms, g = u.uHeroGlow.value; shadow.own.uLampNow.value.setRGB(g.r * 3.2, g.g * 4.3, g.b * 4.3).multiplyScalar(1 + .25 * frame.lead.squeeze + .2 * (water.heart?.pulse ?? 0))
      if (!this.skip.shadow && !this.skip.all) shadow.draw(frame)
    },
    after(frame) { if (!this.skip.contact && !this.skip.all) contact.draw(frame); else ctx.post.shade = null }, // from the finished depth
    dispose() { shadow.dispose(); contact.dispose(); fire.dispose() },
  }
}
