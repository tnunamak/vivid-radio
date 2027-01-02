// The feathers of the peacock. One instance is one feather: a strip that follows a bent spine, from a pose in the hanging curtain to a pose in the
// standing wheel. Everything is laid out on one plane in units of half the picture's height; each feather is then pushed away along the line of sight
// (vFar), so that only a small drift of the camera tells near from far. The feather itself is grown, not cut out: every spot asks which barb it lies on
// (barbs leave the shaft obliquely and stand up at its end), and each barb has its own length, so the edge is hair.
// Two pieces, both cut to the feather's outline: first the solid hearts, near before far, which hide what is behind them, so that a hidden spot costs nothing
// (nothing in their shader may discard: that would undo it); then the narrow rim of loose hair, far before near, mixed softly.
import {HER} from "./night-her.js"
// The blue-green of the room as she leaves it, where nothing brighter stands: the same light in every direction for the wall and for the wheel, so that the wheel can sink into it
export const ROOM = `uniform float uRoom; vec3 room(vec3 c,vec3 d){d=normalize(d);return c+exp(-18.*(c.r+c.g+c.b))*uRoom*(vec3(.002,.013,.020)+vec3(.003,.024,.030)*exp(-4.*dot(d.xy,d.xy)));}
`
// As the bird rises out of its heart the wheel comes up with it, and stands behind it as wide as it was
export const RISE = `uniform float uExit,uOuter,uReveal; vec3 rise(vec3 w){float k=uExit*uOuter*uReveal;return vec3((w.xy-vec2(0.,4.))*(1.+.9*k)+vec2(0.,4.+12.*k),w.z);}
`
export const ROWS = 8, FIRST = .43, GROW = 1.22, EYE = .113, CENTRE = -.84

const VERT = RISE + /* glsl */ `
attribute vec4 aOpen, aFold, aMore;
uniform float uT, uOpen, uGather, uAfter, uSpread, uWide, uTurn;
uniform vec4 uBough; uniform vec3 uBoughMore; uniform vec3 uRing, uRingPow;
varying float vRoot; varying vec2 vAt, vPlane, vUp; varying vec4 vSelf; varying vec3 vState,vWorld,vRoom;
float ease(float x) { x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); }
float halfOf(float y, float foot, float in_) { // half the width of a feather at y, and with in_ that of its solid heart
  float o = 1.24 - in_, vane = mix(1., .55, 1. - smoothstep(-14., -2., y)) * smoothstep(-1., 6., y + foot) - in_;
  return max(sqrt(max(o * o - .5776 * y * y, 0.)) / 1.02, y < -in_ ? max(vane, in_ > 0. ? 0. : .06) : 0.);
}
float glow(float r) { vec3 q = (vec3(r) - uRing) / .17; return dot(exp(-q * q), uRingPow); }
void main() {
  float theta = aOpen.x + uTurn * (.4 + .09 * aOpen.y), row = aOpen.y, radius = aOpen.z, rnd = aOpen.w, side = aOpen.x < 0. ? -1. : 1. /* the feather's own, not that of the turning wheel */, rank = aMore.x;
  float late = abs(aFold.x) * .26 + row * .022 + aMore.z * .05;
  float e = ease((uOpen * 1.02 - late) / .64), lit = clamp((uOpen - .50 - row * .035 - aMore.z * .05) / .22, 0., 1.);
  float far = mix(mix(1., 1.9, rank), mix(2.1, .8, row / 7.), e), wave = glow(radius) * uAfter;
  // The pose: root, direction, bend, length, half the width of an eye
  vec2 rootF = vec2(aFold.x * uSpread, 1.55 + .5 * aFold.w), root = mix(rootF, vec2(0., ${CENTRE.toFixed(2)}), e);
  float dir = mix(side * (3.14159 - side * aFold.y * .6), theta, e), bend = mix(aFold.z, aMore.y, e) + side * 1.15 * sin(3.14159 * e);
  float len = mix(1.0 + 2.1 * aMore.w, radius, e), w = mix((.100 + .055 * (1. - rank)) * uWide, radius * ${EYE.toFixed(3)}, e), roll = mix(.62, 1., e);
  float breath = sin(uT * (.35 + .2 * rnd) + rnd * 40.);
  dir += breath * mix(.010, .010, e) + sin(uT * 23. + rnd * 90.) * (.0035 * uGather * uGather * (1. - e) + .006 * wave * e);
  bend += sin(uT * .5 + rnd * 70.) * .03 + sin(uT * 19. + rnd * 50.) * .022 * uGather * uGather * (1. - e) + .10 * wave * sin(uT * 9. + rnd * 30.);
  if (row < -.5) { w = 0.; root = uBough.xy; dir = uBough.z; bend = uBough.w; len = uBoughMore.x; w = uBoughMore.y; roll = 1.; far = .9; lit = 0.; e = uOpen; }
  float along = position.y < 2. ? position.y : mix(-1.8, -len / w, position.y - 2.), across = position.x * mix(halfOf(along, len / w, .18), halfOf(along, len / w, 0.), position.z), s = (len + along * w) / len; 
  bend += bend < 0. ? -.002 : .002;
  float a = dir + bend * s;
  vec2 up = vec2(sin(a), cos(a)), out2 = vec2(up.y, -up.x);
  vec2 p = root + len / bend * vec2(cos(dir) - cos(a), sin(a) - sin(dir)) + out2 * across * w * roll;
  vRoot = along + len / w; vAt = vec2(across, along); vPlane = p; vUp = up; vSelf = vec4(row, rnd, rank, w); vState = vec3(e, lit, wave);
  vWorld=vec3(p,-1.921)*far*8.+vec3(0.,4.,0.); vRoom=rise(vWorld);gl_Position = projectionMatrix * viewMatrix * vec4(vRoom, 1.);vRoom-=cameraPosition;
  gl_Position.z = (uExit*uOuter>.5 ? .9975 + .0014 * rank : rank * 1.8 - .9) * gl_Position.w; // she leaves: behind the bird
}`

const FRAG = HER + ROOM + /* glsl */ `
uniform float uT, uOpen, uGather, uAfter, uLampPow,uInside,uExit; uniform vec2 uLamp, uLook;
varying float vRoot; varying vec2 vAt, vPlane, vUp; varying vec4 vSelf; varying vec3 vState,vWorld,vRoom;
float hash(float n) { return fract(sin(n * 12.9898 + vSelf.y * 78.233) * 43758.5453); }
float band(float a, float b, float soft, float r) { return smoothstep(a - soft, a + soft, r) * (1. - smoothstep(b - soft, b + soft, r)); }
void main() {
  float x = vAt.x, ax = abs(x), y = vAt.y, side = x < 0. ? -1. : 1., row = vSelf.x, e = vState.x * smoothstep(.50, .88, uOpen);
  // Which barb: it leaves the shaft a way d below the shaft's end and climbs the steeper the nearer it is to that end
  float below = .02 - y, lean = below + .75 * ax * smoothstep(.2, 2.5, below), root = sqrt(lean * lean + 2.2 * ax), d = lean > 0. ? .5 * (lean + root) : 1.1 * ax / max(root - lean, 1e-4);
  float rise = max(d - below, 0.), way = length(vec2(ax, rise));
  float count = d * 15. + side * 3.7, id = floor(count), fine = fwidth(d) * 15.; fine = min(fine, 2.);
  float own = hash(id + side * 91.), tuft = hash(floor(count / 5.) + side * 17.), strand = mix(1. - abs(fract(count) * 2. - 1.), .5, smoothstep(.35, .95, fine));
  // How far the feather reaches here, and how far this one barb does
  float oval = length(vec2(x * 1.02, y * .76)) - 1.24, vane = max(ax - mix(1.0, .55, (1.-smoothstep(-14.,-2., y))) * smoothstep(-1., 6., vRoot), y);
  float reach = min(oval, vane) + .20 * own * own + .14 * tuft, px = max(fwidth(way), .02);
  float body = 1. - smoothstep(-.30, -.16, reach), hair = (1. - smoothstep(-px, px, reach)) * smoothstep(.30, .62, strand + .25 * (1. - smoothstep(-.3, 0., reach)));
  float cover = max(body, hair);
  float shaftW = mix(.016, .055, (1.-smoothstep(-12.,0., y))), shaft = (1. - smoothstep(shaftW, shaftW + max(fwidth(x), .015), ax)) * (1.-smoothstep(-1.1,-.35, y)) * smoothstep(.1, 2.5, vRoot);
  cover = max(cover, shaft);
#ifdef RIM
  if (cover < .02) discard;
#endif
  // The barb's direction on the picture, and how it shines: hair is bright where it stands across the light
  vec2 acrossV = vec2(vUp.y, -vUp.x), t = normalize(acrossV * side * ax + vUp * rise + vec2(1e-5));
  vec2 from = vPlane - vec2(0., -.20); float far = length(from);
  float tremble = .25 * sin(uT * .8 + vSelf.y * 30. + y * .7) + .5 * vState.z;
  float skew = dot(t, normalize(from)) + .22 * tremble, sheen = pow(max(1. - skew * skew, 0.), 3.);
  float gloss = .35 + .65 * strand;
  vec2 to = uLamp - vPlane; float gap = length(to), pool = uLampPow * (.55 * exp(-gap * gap * 30.) + .42 * exp(-gap * gap * 5.5) + .05 * exp(-gap * 2.2)), fall = pool * (1. - .8 * uOpen), sky = exp(-dot(vPlane - vec2(.10, .55), (vPlane - vec2(.10, .55)) * vec2(1.6, .9)) * 1.3);
  vec3 col = vec3(0.); float still = row < -.5 ? 1. : 1. - smoothstep(.84, .96, uOpen);
  if (still > 0.) { // --- the quiet: nearly black, a grazing light from above on the left
  float graze = pow(max(0., 1. - pow(abs(dot(t, normalize(vec2(.72, .69))) + .18 * sin(uT * .4 + vSelf.y * 50. + vPlane.y * 3.)), 2.)), 5.);
  float deepIn = vSelf.z * vSelf.z, halfLit = side * sign(vSelf.y - .5) > 0. ? 1. : .28;
  vec3 quiet = mix(vec3(.0015, .006, .010), vec3(.010, .085, .105), deepIn) * (.12 + sky) * (.55 + .45 * strand);
  quiet += mix(vec3(.008, .085, .095), vec3(.020, .045, .13), fract(vSelf.y * 7.)) * graze * gloss * halfLit * (.25 + .9 * sky) * (1. - .5 * vSelf.z);
  quiet += vec3(.17, .075, .022) * graze * strand * smoothstep(.55, 1.05, ax + .25 * own) * (.2 + sky);
  // --- the lamp: what it touches burns, the colour by angle and way
  float turn = dot(t, to / max(gap, .01)), hue = clamp(gap * 1.5 + .30 * turn + .12 * own, 0., 1.);
  vec3 burn = mix(mix(vec3(1.05, .50, .13), vec3(.16, .60, .22), smoothstep(.20, .62, hue)), vec3(.02, .38, .50), smoothstep(.55, 1., hue));
  col = quiet + burn * fall * (.12 + .88 * pow(abs(1. - turn * turn), 2.)) * gloss * 1.1 * mix(1., .4, vSelf.z);
  // The upper-left sixth of the quiet curtain catches a broad, reflected light; the foot where she swims remains blue-black. Gone completely by the wheel.
  vec2 hush=(vPlane-vec2(-.24,.29))*vec2(2.0,1.7);float readable=exp(-dot(hush,hush))*(1.-smoothstep(.07,.51,uOpen));
  col+=vec3(.025,.18,.17)*readable*(.35+.65*graze)*(.42+.58*gloss)+vec3(.12,.052,.018)*readable*shaft*.64; col *= still;
  }
  // --- the wheel: one light behind its foot, green and bronze hair
  float near = exp(-far * far * 1.35);
  vec3 air = mix(vec3(.003, .026, .040), vec3(.42, .17, .035), near);
  if (e > 0. && row > -.5) {
  vec3 green = mix(vec3(.0015, .012, .014), mix(vec3(.010, .085, .070), vec3(.19, .095, .022), near), sheen * gloss) * (.45 + .9 * near);
  green += mix(vec3(.05, .07, .025), vec3(.34, .135, .034), near) * sheen * strand * smoothstep(-.50, .0, reach) * .8;
  green *= mix(.16, 1., smoothstep(-4.2, -.9, y));
  col = mix(col, green, e);
  }
  // --- the eye, which grows out of its middle as the feather comes to stand
  float grow = mix(.80, 1., vState.y * vState.y * (3. - 2. * vState.y)), /* asleep an eye is a little smaller */ rag = (own - .5) * .085;
  if (row > -.5) {
    vec2 look = vec2(dot(uLook, vec2(vUp.y, -vUp.x)), dot(uLook, vUp));
    float r = (length(vec2(x * 1.10, y * .80)) + rag) / (.25 + .75 * grow), heart = (length(vec2(x * 1.10, (y - .05) * .90) - look) + .13 * exp(-ax * ax * 40.) * (1.-smoothstep(-.3,.1, y)) + rag * .5) / (.1 + .9 * grow);
    float soft = .038 + fwidth(r), shine = (.20 + 1.15 * sheen) * (.55 + .6 * strand), lift = 1. + 1.9 * vState.z;
    vec3 eyeC = vec3(.24, .125, .020) * shine * band(.90, .99, soft, r);
    eyeC += vec3(.018, .115, .060) * shine * band(.80, .90, soft, r);
    eyeC += mix(vec3(.30, .065, .016), vec3(.62, .26, .045), smoothstep(.55, .80, r)) * shine * band(.55, .80, soft, r);
    eyeC += mix(vec3(.008, .10, .42), vec3(.02, .52, .46), smoothstep(.34, .55, r)) * (.35 + .95 * shine) * (1. - smoothstep(.55 - soft, .55 + soft, r)) * smoothstep(.32 - soft, .32 + soft * 2., heart);
    eyeC += mix(vec3(.003, .004, .035), vec3(.010, .014, .15), smoothstep(.05, .32, heart)) * (1. - smoothstep(.32 - soft, .32 + soft, heart));
    vec2 in2 = vec2(x, y) - look * .5; float inside = (1. - smoothstep(.20, .32, heart)) * smoothstep(.05, .09, vSelf.w);
    eyeC += vec3(.03, .07, .24) * (1.-smoothstep(-.25,.15, in2.y)) * inside * .6;
    vec2 cell = in2 * mat2(.8, .6, -.6, .8) * 17. + vSelf.y * 40., home = floor(cell); float star = fract(sin(dot(home, vec2(12.99, 78.23))) * 43758.55);
    vec2 spot = fract(cell) - .25 - .5 * vec2(fract(star * 91.7), fract(star * 37.3));
    eyeC += vec3(.65, .80, 1.) * smoothstep(.70, 1., star) * exp(-dot(spot, spot) * 90.) * inside * (.8 + .3 * sin(uT * 1.7 + star * 60.));
    col = mix(col, eyeC * lift * mix(vec3(.10 + .36 * sky * (1. - .6 * vSelf.z)) + vec3(1.9, 1.45, 1.1) * fall, vec3(.26 + 1.45 * near), e), (1. - smoothstep(.99 - soft, .99 + soft, r)) * grow);
  }
  col += mix(vec3(.02, .16, .15), vec3(.50, .24, .06), near) * vState.z * .55 * (.25 + sheen) * gloss * e;
  float glint = pow(max(.5 + .5 * sin(vPlane.y * 4. + vSelf.y * 60. + uT * .35),0.), 6.);
  vec3 quill = mix(vec3(.045, .022, .009) * (.15 + 1.6 * glint) * (1.1 - vSelf.z) * (.2 + sky), vec3(.34, .17, .05) * (.05 + near) * (row < -.5 ? .12 : 1.) * smoothstep(-7., -1., y), e) + vec3(.9, .5, .18) * fall * .6;
  col = mix(col, quill, shaft * .8);
  // Far rows stand in golden air; the foot goes down into the dark
  float deep = (1. - smoothstep(-.5, 3.5, row)) * e;
  col = mix(col, air * .55, deep * .45);
  col *= mix(1., smoothstep(-.52, .16, vPlane.y + .10 * abs(vPlane.x)), e * .97);
  vec2 haze = (vPlane - vec2(0., .10)) * vec2(.9, 1.5); if (row > -.5) col += vec3(.42, .17, .045) * exp(-dot(haze, haze) * 9.) * e * .24;
  else col = mix(col, vec3(.0015, .002, .003) + vec3(.07, .032, .010) * shaft * smoothstep(-.01, .03, x * -1.), e);
  col+=her(vWorld,vec3(0.,0.,1.))*vec3(.08,.14,.13); float a=uInside; if(uExit>.5){col=room(col*a,vRoom);a=1.;}
#ifdef RIM
  a*=cover;
#endif
  gl_FragColor=vec4(col*a,a);
}`

export function* createPlumes({THREE, uniforms, random}) {
  const ACROSS = 19, REACH = 2.0, total = ROWS * ACROSS + 1
  // Rows across the feather: close together round the eye, then, as 2 .. 3, down the shaft to its root. x: which side; z: 0 the edge of the heart, 1 the edge of the hair
  const rows = [...Array.from({length: 15}, (_, i) => -.08 + 1.72 * Math.cos(Math.PI * i / 14)), ...Array.from({length: 10}, (_, i) => 2 + (i + 1) / 10)]
  const ribbon = lines => { const pos = [], index = []; for (const [[x0, z0], [x1, z1]] of lines) { const at = pos.length / 3; rows.forEach((y, i) => { pos.push(x0, y, z0, x1, y, z1); if (i) { const a = at + i * 2 - 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } }) } return [pos, index] }
  const open = new Float32Array(total * 4), fold = new Float32Array(total * 4), more = new Float32Array(total * 4)
  open.set([0, -1, 1, .37]); more.set([0, 0, 0, 0]) // the one somebody stands on, in front of all
  for (let row = 0, k = 1; row < ROWS; row++) for (let i = 0; i < ACROSS; i++, k++) {
    const lane = (i + (row % 2 ? .5 : 0) - 9.25) / 9.25, theta = lane * REACH + (random() - .5) * .07, side = theta < 0 ? -1 : 1
    open.set([theta, row, FIRST * GROW ** row * (1 + (random() - .5) * .07), random()], k * 4)
    fold.set([side * Math.abs(lane * .55 + .45 * (random() * 2 - 1) * 1.0), (random() - .5) * .30, (random() - .5) * .5, random()], k * 4)
    more.set([k / total, (random() - .5) * .16 + theta * .10, random(), random()], k * 4); if(i%6===5||i===ACROSS-1)yield "inner row"
  }
  yield "geometry"; const back = a => { const b = new Float32Array(a.length); for (let i = 0; i < total; i++) b.set(a.subarray(i * 4, i * 4 + 4), (total - 1 - i) * 4); return b }
  const geos = [], mats = [], meshes = []
  for (const rim of [0, 1]) {
    const geo = new THREE.InstancedBufferGeometry(), [pos, index] = ribbon(rim ? [[[-1, 1], [-1, 0]], [[1, 0], [1, 1]]] : [[[-1, 0], [1, 0]]]); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(index); geo.instanceCount = total
    for (const [name, a] of [["aOpen", open], ["aFold", fold], ["aMore", more]]) { geo.setAttribute(name, new THREE.InstancedBufferAttribute(rim ? back(a) : a, 4)); yield "inner list" }
    const mat = new THREE.ShaderMaterial({uniforms, defines: rim ? {RIM: 1} : {}, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: !rim, extensions: {derivatives: true}})
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 1 + rim; geos.push(geo); mats.push(mat); meshes.push(mesh); yield "inner feathers"
  }
  return {meshes, dispose() { for (const x of [...geos, ...mats]) x.dispose() }}
}
