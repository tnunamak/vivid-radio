// Almost all of the sea stands still, yet three.js composes every object's matrix anew for every picture, and then
// its place in the world from that: a fifth of its own time. This composes a matrix only where the object's place, turn,
// size or holder has changed since it was last composed, and three.js then leaves the place in the world alone too.
// Whoever writes an object's matrix directly sets its matrixAutoUpdate to false, as three.js asks.
export function keepStill(THREE) {
  const object = THREE.Object3D.prototype, compose = object.updateMatrix
  if (compose.still) return
  object.updateMatrix = function() {
    const p = this.position, q = this.quaternion, s = this.scale, w = this.composed
    if (w && w.holder === this.parent && w.x === p.x && w.y === p.y && w.z === p.z && w.a === q._x && w.b === q._y && w.c === q._z && w.d === q._w && w.u === s.x && w.v === s.y && w.w === s.z) return
    if (w) { w.holder = this.parent; w.x = p.x; w.y = p.y; w.z = p.z; w.a = q._x; w.b = q._y; w.c = q._z; w.d = q._w; w.u = s.x; w.v = s.y; w.w = s.z }
    else this.composed = {holder: this.parent, x: p.x, y: p.y, z: p.z, a: q._x, b: q._y, c: q._z, d: q._w, u: s.x, v: s.y, w: s.z}
    compose.call(this)
  }
  object.updateMatrix.still = true
}
