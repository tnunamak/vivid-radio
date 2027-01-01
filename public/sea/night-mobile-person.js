// The somebody in the red coat, their hats, and the fishing rod whose
// line of light goes down into the depth. Built by rule, no textures.
import {Bag} from "./night-mobile-geo.js"

export function buildPerson(THREE, scene, propMat, rodMat, disposables) {
  // The somebody in the red coat, a twentieth of the picture's height,
  // fishing from the tree island's edge with legs hanging over.
  const person = new THREE.Group(); scene.add(person)
  const RED = [.72, .075, .045]
  let coatPivot
  {
    const bag = new Bag(THREE)
    bag.cyl(.52, 1.05, 0, 2.95, 0, RED)                          // coat body
    bag.ball(.46, .52, .46, 0, 3.95, 0, [.62, .43, .30])        // head
    bag.box(.95, .30, .30, 0, 3.42, 0, [.92, .78, .55])         // pale scarf
    const g = bag.build(); disposables.push(g)
    person.add(new THREE.Mesh(g, propMat))
    coatPivot = new THREE.Group(); coatPivot.position.y = 2.55; person.add(coatPivot)
    const cbag = new Bag(THREE)
    cbag.cone(.80, 2.2, 0, -1.0, 0, RED, {seg: 12})              // coat skirt, flies in the wind
    const cg = cbag.build(); disposables.push(cg)
    coatPivot.add(new THREE.Mesh(cg, propMat))
  }
  const limbs = []
  for (const [x, y, len, r, col] of [[-.62, 3.30, 1.65, .17, RED], [.62, 3.30, 1.65, .17, RED],
      [-.30, 1.05, 1.30, .20, [.13, .12, .15]], [.30, 1.05, 1.30, .20, [.13, .12, .15]]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0); person.add(pivot)
    const bag = new Bag(THREE)
    bag.cyl(r, len, 0, -len / 2, 0, col, {seg: 7})
    const g = bag.build(); disposables.push(g)
    pivot.add(new THREE.Mesh(g, propMat)); limbs.push(pivot)
  }
  person.scale.setScalar(1.32)

  // Hats: theirs, and a straw hat left on the house porch. Both take off.
  function makeHat(colA, colB) {
    const bag = new Bag(THREE)
    bag.cyl(.62, .13, 0, 0, 0, colA)
    bag.cyl(.40, .52, 0, .30, 0, colB)
    const g = bag.build(); disposables.push(g)
    const m = new THREE.Mesh(g, propMat); scene.add(m); return m
  }
  const hat = makeHat([.16, .11, .07], [.16, .11, .07])
  const strawHat = makeHat([.66, .52, .26], [.58, .44, .20])

  // The fishing rod and its line of light going down into the depth.
  const fishing = new THREE.Group(); scene.add(fishing)
  {
    const bag = new Bag(THREE)
    bag.cyl(.045, 6.4, 0, 3.2, 0, [.30, .20, .11], {seg: 5})
    const g = bag.build(); disposables.push(g)
    fishing.add(new THREE.Mesh(g, propMat))
  }
  const lineMesh = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 38, 5), rodMat)
  disposables.push(lineMesh.geometry); scene.add(lineMesh)
  const lure = (() => {
    const bag = new Bag(THREE)
    bag.ball(.30, .30, .30, 0, 0, 0, [1.5, .95, .42], {glow: 2.2})
    const g = bag.build(); disposables.push(g)
    const m = new THREE.Mesh(g, propMat); scene.add(m); return m
  })()

  return {person, limbs, coatPivot, hat, strawHat, fishing, lineMesh, lure}
}
