// Geometry for the shaft, built by rule: banded wall, gallery ledges and
// balustrades, instanced piers, steps, ribbon, people and lamps.
const TAU = Math.PI * 2

function geometry(THREE, pos, norm, extra, index) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  if (norm) g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3))
  for (const [name, arr, size] of extra) g.setAttribute(name, new THREE.Float32BufferAttribute(arr, size))
  if (index) g.setIndex(index)
  return g
}

// The wall: one cylindrical band per storey, so neighbouring storeys can turn
// against each other on the release without tearing a shared vertex.
export function wallGeometry(THREE, detail) {
  const around = Math.round(140 * detail) + 40, bands = 30, pos = [], band = [], idx = []
  for (let b = 0; b < bands; b++) {
    const y0 = -270 + b * 18, sign = b % 2 ? -1 : 1, base = pos.length / 3
    for (let row = 0; row <= 2; row++) {
      const y = y0 + row * 9
      for (let i = 0; i <= around; i++) {
        const th = i / around * TAU
        pos.push(Math.cos(th) * 90, y, Math.sin(th) * 90)
        band.push(sign)
      }
    }
    for (let row = 0; row < 2; row++) for (let i = 0; i < around; i++) {
      const a = base + row * (around + 1) + i, c = a + around + 1
      idx.push(a, c, a + 1, a + 1, c, c + 1)
    }
  }
  return geometry(THREE, pos, null, [['aBand', band, 1]], idx)
}

// Gallery ledges: a stone annulus at the foot of every storey, plus its
// balustrade band. Both carry their band sign so they turn with the wall.
export function ledgeGeometry(THREE, detail) {
  const around = Math.round(110 * detail) + 30, pos = [], norm = [], band = [], idx = []
  for (let b = 0; b < 30; b++) {
    const y = -270 + b * 18, sign = b % 2 ? -1 : 1
    // Top face, underside and inner edge of the ledge (r 81.5 to 90).
    const rings = [[90, y, 0, -1, 0], [81.5, y, 0, -1, 0], [81.5, y + .9, 0, 1, 0], [90, y + .9, 0, 1, 0], [81.5, y, 1, 0, 0], [81.5, y + .9, 1, 0, 0]]
    for (let pair = 0; pair < 3; pair++) {
      const base = pos.length / 3, r0 = rings[pair * 2], r1 = rings[pair * 2 + 1]
      for (let i = 0; i <= around; i++) {
        const th = i / around * TAU, c = Math.cos(th), s = Math.sin(th)
        for (const r of [r0, r1]) {
          pos.push(c * r[0], r[1], s * r[0])
          norm.push(r[2] ? -c : 0, r[3], r[2] ? -s : 0)
          band.push(sign)
        }
      }
      for (let i = 0; i < around; i++) {
        const a = base + i * 2
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
      }
    }
  }
  return geometry(THREE, pos, norm, [['aBand', band, 1]], idx)
}

export function balustradeGeometry(THREE, detail) {
  const around = Math.round(150 * detail) + 50, pos = [], norm = [], band = [], idx = []
  for (let b = 0; b < 30; b++) {
    const y = -270 + b * 18 + .9, sign = b % 2 ? -1 : 1, base = pos.length / 3
    for (let row = 0; row <= 1; row++) {
      for (let i = 0; i <= around; i++) {
        const th = i / around * TAU, c = Math.cos(th), s = Math.sin(th)
        pos.push(c * 82.2, y + row * 1.4, s * 82.2)
        norm.push(-c, 0, -s)
        band.push(sign)
      }
    }
    for (let i = 0; i < around; i++) {
      const a = base + i
      idx.push(a, a + around + 1, a + 1, a + 1, a + around + 1, a + around + 2)
    }
  }
  return geometry(THREE, pos, norm, [['aBand', band, 1]], idx)
}

function instanced(THREE, base, info) {
  const g = new THREE.InstancedBufferGeometry()
  g.index = base.index
  for (const name of Object.keys(base.attributes)) g.setAttribute(name, base.attributes[name])
  g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(info), 4))
  g.instanceCount = info.length / 4
  return g
}

// Piers between arches: 28 around, one per storey.
export function pierGeometry(THREE, random) {
  const info = []
  for (let b = 0; b < 30; b++) for (let i = 0; i < 28; i++) {
    info.push(i / 28 * TAU, -270 + b * 18 + 9, random(), 0)
  }
  const g = new THREE.InstancedBufferGeometry()
  const box = new THREE.BoxGeometry(1, 1, 1)
  g.index = box.index
  for (const name of Object.keys(box.attributes)) g.setAttribute(name, box.attributes[name])
  g.setAttribute('aPlace', new THREE.InstancedBufferAttribute(new Float32Array(info), 4))
  g.instanceCount = info.length / 4
  return g
}

// Steps: a box every 0.19 m of rise on each of the two strands.
export function stepGeometry(THREE, detail, random) {
  const info = [], dy = detail < .6 ? .28 : .19
  for (let side = 0; side < 2; side++) {
    for (let y = -178; y <= 178; y += dy) info.push(y, side, random(), 0)
  }
  return instanced(THREE, new THREE.BoxGeometry(1, 1, 1), info)
}

// Ribbon under the steps (across -1..1 at up 0) and the outer handrail strip
// (across .96, up 0..1). One parametric strip each, both strands together.
export function ribbonGeometry(THREE, detail, rail) {
  const steps = Math.round(700 * detail) + 200, pos = [], info = [], idx = []
  for (let side = 0; side < 2; side++) {
    const base = pos.length / 3
    for (let i = 0; i <= steps; i++) {
      const y = -180 + i / steps * 360
      const ends = rail ? [[.96, 0], [.96, 1]] : [[-1, 0], [-.34, 0], [.34, 0], [1, 0]]
      for (const [across, up] of ends) {
        pos.push(0, 0, 0) // placed in the shader from aInfo
        info.push(y, side, across, up)
      }
    }
    const cols = rail ? 2 : 4
    for (let i = 0; i < steps; i++) for (let c = 0; c < cols - 1; c++) {
      const a = base + i * cols + c
      idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1)
    }
  }
  return geometry(THREE, pos, null, [['aInfo', info, 4]], idx)
}

// One tiny person, merged from primitives, with a part number per vertex:
// 0 coat, 1 head, 2 scarf, 3 legs and hat. Instanced along the stair.
function mergedFigure(THREE) {
  const parts = []
  const add = (geo, x, y, z, part, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z)
    geo.applyMatrix4(m)
    parts.push({geo, part})
  }
  add(new THREE.CylinderGeometry(.17, .27, .92, 7), 0, .92, 0, 0)          // coat
  add(new THREE.SphereGeometry(.135, 8, 6), 0, 1.56, 0, 1)                 // head
  add(new THREE.CylinderGeometry(.20, .20, .07, 8), 0, 1.68, 0, 3)         // hat brim
  add(new THREE.CylinderGeometry(.12, .13, .16, 8), 0, 1.78, 0, 3)         // hat crown
  add(new THREE.BoxGeometry(.11, .52, .13), -.10, .26, .02, 3)             // legs
  add(new THREE.BoxGeometry(.11, .52, .13), .10, .26, -.02, 3)
  add(new THREE.BoxGeometry(.30, .13, .30), 0, 1.40, 0, 2)                 // scarf wrap
  add(new THREE.BoxGeometry(.16, .07, .62), .05, 1.36, -.42, 2)            // scarf tail
  let total = 0, indexTotal = 0
  for (const p of parts) { total += p.geo.attributes.position.count; indexTotal += p.geo.index.count }
  const pos = new Float32Array(total * 3), norm = new Float32Array(total * 3)
  const part = new Float32Array(total), idx = new Uint32Array(indexTotal)
  let vo = 0, io = 0
  for (const p of parts) {
    pos.set(p.geo.attributes.position.array, vo * 3)
    norm.set(p.geo.attributes.normal.array, vo * 3)
    part.fill(p.part, vo, vo + p.geo.attributes.position.count)
    const src = p.geo.index.array
    for (let i = 0; i < src.length; i++) idx[io + i] = src[i] + vo
    vo += p.geo.attributes.position.count; io += src.length
    p.geo.dispose()
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(norm, 3))
  g.setAttribute('aPart', new THREE.BufferAttribute(part, 1))
  g.setIndex(new THREE.BufferAttribute(idx, 1))
  return g
}

export function peopleGeometry(THREE, detail, random) {
  const count = Math.round(46 * detail) + 18, info = []
  for (let i = 0; i < count; i++) {
    // The first of them wears the red scarf, placed where the verse can find her.
    if (i === 0) info.push(18, 0, .5, 1)
    else info.push(-165 + random() * 330, i % 2, random(), 0)
  }
  return instanced(THREE, mergedFigure(THREE), info)
}

// Lamps: one in some arches of every storey; the shader lights only the
// night hours, so the same lamps serve every passage of the day.
export function lampGeometry(THREE, random) {
  const pos = [], seed = []
  for (let b = 0; b < 30; b++) for (let i = 0; i < 28; i++) {
    if (random() < .42) continue
    const th = (i + .5) / 28 * TAU + (random() - .5) * .04
    pos.push(Math.cos(th) * 86.5, -270 + b * 18 + 5.2 + random() * 2.5, Math.sin(th) * 86.5)
    seed.push(random())
  }
  return geometry(THREE, pos, null, [['aSeed', seed, 1]], null)
}
