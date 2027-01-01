// The seeds of the pomegranate and the shader words every part of it shares:
// the five segments and how each is carried, the dusk, the walker's lamp.
import {normals} from "./night-pieces.js"

export const SEGMENTS = 5
export const COMMON = `
uniform float uT, uOpen, uGather, uBuild, uKick, uLow, uLevel, uCrownAmt, uLampAmt, uSeam, uReveal, uFly, uDrift;
uniform vec3 uCrownPos, uLampPos, uAxis, uUp, uGlow, uHeart;
uniform vec4 uTurn[5]; uniform vec3 uTo[5]; uniform vec3 uFrom[5];
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec3 quatRot(vec4 q, vec3 p) { return p + 2. * cross(q.xyz, cross(q.xyz, p) + q.w * p); }
vec3 rotAxis(vec3 p, vec3 ax, float a) { float c = cos(a), s = sin(a); return p * c + cross(ax, p) * s + ax * dot(ax, p) * (1. - c); }
// A segment is carried whole: turned about its own middle, and moved.
vec3 carry(vec3 p, float seg) { int i = int(seg + .5); return quatRot(uTurn[i], p - uFrom[i]) + uTo[i]; }
vec3 carryDir(vec3 d, float seg) { int i = int(seg + .5); return quatRot(uTurn[i], d); }
// The evening outside: blue-green above, rose below, one soft glow.
vec3 dusk(vec3 d) {
  float x = dot(d, normalize(cross(uAxis, uUp))), h = dot(d, uUp), g = max(dot(d, uGlow), 0.);
  h += x * x * (.5 - .9 * smoothstep(-.1, .3, h)) + .05 * sin(x * 5. + 1.) * smoothstep(.15, .5, abs(x));   // no level line anywhere
  vec3 c = mix(vec3(.016, .078, .088), vec3(.003, .022, .038), smoothstep(.06, .46, h));
  c = mix(c, vec3(.088, .026, .046), (1.-smoothstep(-.17,.20, h)));
  c = mix(c, vec3(.012, .004, .012), (1.-smoothstep(-.42,-.08, h)));
  c += vec3(.170, .052, .050) * pow(max(g,0.), 70.);
  c += vec3(.56, .235, .105) * pow(max(g,0.), 700.);
  return c;
}
`

export function* addSeeds(THREE, o) {
  const {mat, add, resources, seeds} = o
  const drop = function* (around, along) {
    const g = new THREE.SphereGeometry(1, around, along), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { if (i % 128 === 127) yield "seeds"
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const az = Math.atan2(z, x), six = Math.PI / 3
      const hex = Math.cos(six / 2) / Math.cos(((az % six) + six) % six - six / 2)
      const top = Math.max(0, Math.min(1, (y + .1) / 1.1)), press = 1 + (hex - 1) * .5
      const taper = (1 - .24 * top * top * (3 - 2 * top)) * (.86 + .14 * Math.cos(y * 1.9)) * press
      p.setXYZ(i, x * taper + .10 * y * y, y * 1.26, z * taper)
    }
    yield* normals(THREE, g)
    // the seam of the ball must not show as an edge
    const n = g.attributes.normal, row = around + 1
    for (let j = 0; j <= along; j++) {
      const a = j * row, b = a + around, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize()
      n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z)
    }
    for (let a = 0; a < row; a++) { n.setXYZ(a, 0, 1, 0); n.setXYZ(along * row + a, 0, -1, 0) }
    resources.push(g); return g
  }
  const material = mat(COMMON + `
    attribute vec4 aHome, aQuat, aInfo, aPush, aGoal; attribute float aSeg;
    varying vec3 vNorm, vWorld, vAxis, vCenter; varying vec4 vInfo; varying float vFree, vScale, vSeam;
    void main() {
      vInfo = aInfo;
      float cracked = smoothstep(aPush.w, aPush.w + .12, uReveal * 1.12);
      float near = exp(-aInfo.y * aInfo.y * .16);
      vSeam = cracked * exp(-aInfo.y * .75);
      float swell = 1. + .035 * uGather + .02 * uBuild + .05 * uKick * exp(-length(aHome.xyz - uLampPos) * .15);
      vec3 home = aHome.xyz + aPush.xyz * cracked * near * (.10 + .55 * uGather + 1.2 * uOpen);
      vec3 center = carry(home, aSeg);
      vec3 local = carryDir(quatRot(aQuat, position), aSeg) * swell;
      vec3 nrm = carryDir(quatRot(aQuat, normal), aSeg);
      vec3 axis = carryDir(quatRot(aQuat, vec3(0., 1., 0.)), aSeg);
      float size = aHome.w, k = 0.;
      if (aGoal.w > 0.) {
        float late = aInfo.x * .34;
        k = smoothstep(0., 1., clamp((uFly - late) / (1. - late), 0., 1.));
        vec3 off = aGoal.xyz - uHeart; off -= uAxis * dot(off, uAxis) * .92;      // outward past the eye, never into it
        vec3 goal = aGoal.xyz + off * uDrift * (.7 + aInfo.x);
        goal += vec3(sin(uT * .37 + aInfo.x * 63.), sin(uT * .5 + aInfo.x * 40.), cos(uT * .31 + aInfo.x * 21.)) * .55;
        center = mix(center, goal, k);
        size = mix(size, aGoal.w, k);
        vec3 spin = normalize(vec3(sin(aInfo.x * 91.), .7, cos(aInfo.x * 57.)));
        float ang = k * (2. + aInfo.x * 5.) + uT * (.14 + .2 * fract(aInfo.x * 9.7)) * k;
        if (aInfo.w > .5) {                                       // the lamplighter's: it lies still, long side level
          vec3 r = normalize(cross(uAxis, uUp)), b = cross(uUp, r);
          local = mix(local, r * position.y + uUp * position.x + b * position.z, k); nrm = normalize(mix(nrm, r * normal.y + uUp * normal.x + b * normal.z, k)); axis = normalize(mix(axis, r, k));
        } else { local = rotAxis(local, spin, ang); nrm = rotAxis(nrm, spin, ang); axis = rotAxis(axis, spin, ang); }
      }
      vFree = k; vScale = size; vCenter = center; vAxis = axis; vNorm = nrm;
      vWorld = center + local * size;
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
    }`, COMMON + `
    varying vec3 vNorm, vWorld, vAxis, vCenter; varying vec4 vInfo; varying float vFree, vScale, vSeam;
    void main() {
      vec3 n = normalize(vNorm), v = normalize(cameraPosition - vWorld);
      float ndv = clamp(dot(n, v), 0., 1.);
      vec3 across = n - v * ndv;
      vec3 albedo = mix(vec3(.15, .011, .019), vec3(.34, .030, .046), vInfo.x);
      vec3 lc = uCrownPos - vWorld; float crownD = length(lc); lc /= max(crownD, .001);
      vec3 ll = uLampPos - vWorld; float lampD = length(ll); ll /= max(lampD, .001);
      float crownAtt = exp(-crownD * .055) * uCrownAmt, lampAtt = exp(-lampD * .15) * uLampAmt;
      float transC = pow(max(dot(v, -lc), 0.), 2.5), transL = pow(max(dot(v, -ll), 0.), 3.);
      float diffC = pow(abs(.5 + .5 * dot(n, lc)), 2.), diffL = pow(abs(.5 + .5 * dot(n, ll)), 2.);

      // the kernel, seen through the flesh: how near the bent ray passes to the axis
      vec3 a0 = vCenter - vAxis * vScale * .62, seg = vAxis * vScale * 1.30;
      vec3 rd = normalize(-v - across * .22), w0 = vWorld - a0;
      float bb = dot(rd, seg), cc = dot(seg, seg), dd = dot(rd, w0), ee = dot(seg, w0), den = cc - bb * bb;
      float ts = den > .00001 ? clamp((ee - bb * dd) / den, 0., 1.) : .5;
      float away = length(w0 + rd * max(bb * ts - dd, 0.) - seg * ts);
      float kr = vScale * (.045 + .205 * pow(max(4. * ts * (1. - ts), 0.), .8) * (1.15 - .5 * ts)), kernel = exp(-away * away / (kr * kr));

      // ---- pressed in the vault: garnet, woken by the crown and the lamp ----
      vec3 wall = albedo * (.10 + .10 * uLevel);
      wall += albedo * vec3(1.15, .32, .30) * crownAtt * (transC * 1.5 + diffC * .35);
      wall += albedo * vec3(1.20, .55, .25) * lampAtt * (diffL * 1.25 + transL * .5);
      float wave = pow(max(.5 + .5 * sin(vInfo.z * 11. - uT * .8 + vInfo.x * .9),0.), 5.);                    // light runs slowly out along the rows
      wall += vec3(.85, .16, .07) * (kernel * .5 + .07) * wave * (.16 + .5 * uLow) * (1. - .6 * uGather) * (1. - .6 * uOpen);
      // opened: the evening comes in over the torn tips and runs along the rows
      vec3 lg = uHeart - vWorld; float gd = length(lg); lg /= max(gd, .001);
      float reach = exp(-max(gd - 28., 0.) * .038) * uOpen;
      wall += albedo * vec3(3.1, .55, .62) * reach * (.22 + .95 * pow(abs(.5 + .5 * dot(n, lg)), 2.));
      wall *= mix(.30, 1., pow(max(ndv,0.), 1.35));
      wall += vec3(.62, .44, .28) * kernel * ndv * (.02 + .34 * crownAtt * transC + .30 * lampAtt + reach * (.30 + .5 * uLow));
      wall += vec3(1.6, .40, .07) * vSeam * uSeam * (.05 + .5 * pow(abs(1. - ndv), 2.));
      wall += vec3(1.7, 1.05, .50) * pow(max(dot(n, normalize(ll + v)), 0.), 90.) * lampAtt * (2. + 1.2 * uKick);
      wall += vec3(1.5, .80, .35) * pow(max(dot(n, normalize(lc + v)), 0.), 70.) * crownAtt * 1.1;
      wall += vec3(1.5, .86, .55) * pow(max(dot(n, normalize(lg + v)), 0.), 110.) * reach * .9;
      wall *= (1. - .22 * uGather) * mix(mix(.46, 1., smoothstep(-7., 15., vWorld.y)), 1., uOpen);

      // ---- loose in the air: a clear ruby with the evening behind it ----
      vec3 col = wall;
      if (vFree > .001) {
        vec3 through = normalize(-v - across * 1.25);            // a round drop turns what is behind it upside down
        float thick = ndv * 1.5;
        vec3 ruby = exp(-vec3(.16, 2.7, 2.1) * (thick + .18));
        vec3 gem = (dusk(through) * vec3(1.7, 2.4, 2.4) + vec3(.05, .02, .02)) * ruby;
        gem += vec3(1.05, .030, .060) * pow(max(dot(through, uGlow), 0.), 14.) * .40 * (.35 + .65 * ndv);
        gem += vec3(.16, .005, .012) * (.25 + .75 * ndv) * .5;
        float pip = smoothstep(.16, .86, kernel);                 // a pale kernel with an edge, lit from the glow's side, and its light in the flesh
        gem += vec3(.60, .03, .035) * kernel * (.35 + .7 * uLow);
        gem = mix(gem, vec3(1.20, .47, .25) * (.30 + .9 * uLow) * (.45 + .75 * pow(max(.5 + .5 * dot(n, normalize(uUp - v * .4)),0.), 1.5)), pip * .86);
        gem += vec3(1., .22, .12) * lampAtt * diffL * .35;
        gem *= mix(.07, 1., smoothstep(.06, .50, ndv));           // the dark rim
        gem += dusk(reflect(-v, n)) * pow(abs(1. - ndv), 4.) * .9;
        vec3 key = normalize(uUp * .75 + v * .85 - cross(uUp, uAxis) * .45);
        gem += vec3(1.9, 1.55, 1.3) * smoothstep(.985, .996, dot(n, normalize(key + v)));
        col = mix(wall, gem, vFree);
      }
      gl_FragColor = vec4(col, 1.);
    }`)
  const put = function* (list, geometry, order) {
    const g = new THREE.InstancedBufferGeometry(); g.index = geometry.index
    g.setAttribute("position", geometry.attributes.position); g.setAttribute("normal", geometry.attributes.normal)
    for (const [name, n] of [["aHome", 4], ["aQuat", 4], ["aInfo", 4], ["aPush", 4], ["aGoal", 4], ["aSeg", 1]]) {
      const a = new Float32Array(list.length * n)
      for (let i = 0; i < list.length; i++) { for (let c = 0; c < n; c++) a[i * n + c] = list[i][name][c]; if (i % 128 === 127) yield "seeds" }
      g.setAttribute(name, new THREE.InstancedBufferAttribute(a, n)); yield "seeds" }
    g.instanceCount = list.length
    add(g, material, order)
  }
  const close = seeds.filter(s => s.close), rest = seeds.filter(s => !s.close)
  o.drop = yield* drop(7, 4); yield "seeds"                                            // small ones for the far fruits
  yield* put(rest, yield* drop(10, 6), 2); yield "seeds"; yield* put(close, yield* drop(30, 18), 2)
}
