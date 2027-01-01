// At the song's greatest moment the world falls to another place, hundreds of metres away. The jellyfish's company arrives there with it.
import test from "node:test"
import assert from "node:assert/strict"
import {open} from "./sea-calm-kit.mjs"

test("when the world has fallen to another place, the company is there, each where it was in the picture", () => {
  const it = open(11, {}), {camera, water} = it, host = it.sea.scene.children.find(o => o.userData.host).userData.host, eye = camera.position.clone()
  let was = null, falls = 0, open_ = 0, hidden = false
  for (let n = 0; n < 155 * 60 /* the world falls at the song's own peak (arc.js) */ && open_ < 300; n++) {
    it.step(); camera.updateMatrixWorld(); const jump = eye.distanceTo(camera.position), fell = n > 0 && jump > 20; eye.copy(camera.position)
    const now = host.company.map(f => ({pos: f.pos.clone(), at: f.pos.clone().applyMatrix4(camera.matrixWorldInverse), dir: f.dir.clone().transformDirection(camera.matrixWorldInverse)}))
    if (fell) { falls++; assert.ok(water.dive.covered, "the lens jumps only while the picture is covered") }
    if (was) host.company.forEach((f, i) => { const {pos, at, dir} = was[i], who = `${f.kind} ${i} at ${it.t.toFixed(2)}`
      if (fell) { assert.ok(now[i].at.distanceTo(at) < 1, `${who} moved ${now[i].at.distanceTo(at).toFixed(1)} m against the lens`); assert.ok(now[i].dir.dot(dir) > .98, `${who} was turned round`) }
      else if (!falls) assert.ok(pos.addScaledVector(f.vel, it.sea.frame.dt).distanceTo(f.pos) < 1e-6, `${who} was moved before the fall`) })
    if (falls && hidden && !water.dive.covered) open_ = 1
    if (open_) { open_++; const high = Math.tan(camera.fov * Math.PI / 360), seen = now.filter(({at: p}) => p.z < -.3 && Math.abs(p.y / p.z) < high && Math.abs(p.x / p.z) < high * camera.aspect).length; assert.ok(seen >= 5, `${seen} of the company in the picture ${(open_ / 60).toFixed(1)} s after the new place opened`) }
    hidden = water.dive.covered; was = now
  }
  it.sea.dispose?.(); assert.ok(falls && open_ >= 300, "the world fell and opened again")
})
