// The bell's cross-section, solved on the processor once per step.
//
// A bell is a curve from crown (s=0) to rim (s=1) spun round an axis. Its length never changes. Muscles only bend it:
// each point has a rest angle and a squeezed angle, and the squeeze reaches it later the nearer it is to the rim.
// Integrating the angle gives the curve, so the travelling squeeze, the taller body and the narrowed mouth all follow.
// The wall keeps its volume: where the ring around the axis shrinks, the wall thickens by the same factor.
export const ROWS = 160
const LENGTH = 1.62, HISTORY = 64
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// A short tightening on each beat that is played, on top of the long swimming stroke. It is the plainest thing on screen that keeps
// the song's time, so it comes only with a beat, never by itself, and at most twice a second or so.
const DEPTH = .36, REST = .43, TIGHTENS = .09, OPENS = .4
export function createAccent() {
  let age = 9, depth = 0
  return {step(beat, strength, life, dt) {
    age += dt
    if (beat && age >= REST) { age = 0; depth = DEPTH * Math.min(1, strength) * (.2 + .8 * Math.min(1, Math.max(0, life))) }
    return depth * smooth(0, TIGHTENS, age) * (1 - smooth(TIGHTENS, OPENS, age))
  }}
}

export function createShape(THREE) {
  // row 0 outer wall (radius, height, normal radius, normal height), row 1 inner wall, row 2 (wall thickness, squeeze here, 0, 0)
  const data = new Float32Array(ROWS * 3 * 4)
  const texture = new THREE.DataTexture(data, ROWS, 3, THREE.RGBAFormat, THREE.FloatType)
  const past = new Float32Array(HISTORY), beats = new Float32Array(HISTORY), rest = new Float32Array(ROWS)
  const mid = new Float32Array(ROWS * 3), ds = LENGTH / (ROWS - 1)
  // The same rings bend at every stroke. Only the squeeze travelling down them changes.
  const ring = s => ({delay: 17 * s * s + 2 * s, angle: .3 * s + 1.3 * Math.pow(s, 1.35) - .16 * smooth(.84, 1, s), bend: .8 * smooth(.12, .8, s) + .3 * smooth(.6, 1, s)})
  const rings = [], halves = [], thick = []
  for (let i = 0, q = 0; i < ROWS; i++) {
    const s = i / (ROWS - 1), a = (i - .5) / (ROWS - 1)
    rings.push(ring(s)); halves.push(i ? ring(s - .5 / (ROWS - 1)) : null)
    thick.push(.013 + .2 * Math.pow(1 - s, .75) * (1 - .35 * smooth(.0, .5, s)))
    if (i) q += Math.cos(.3 * a + 1.3 * Math.pow(a, 1.35)) * ds
    rest[i] = q + 1e-3
  }
  let head = 0, soft = 0, flick = 0, flickSpeed = 0, rim = 0, sink = 0, hurry = 1
  const at = (row, ago) => { const i = Math.floor(ago), f = ago - i, a = row[(head - i + HISTORY * 4) % HISTORY], b = row[(head - i - 1 + HISTORY * 4) % HISTORY]; return a + (b - a) * f }
  // The stroke takes a third of a second to the rim. A beat would be over by then, so it runs down four times as fast, and takes only what the stroke leaves.
  const heard = ago => { const stroke = at(past, ago / hurry); return stroke + at(beats, ago / 4) * (1 - stroke) }
  const shape = {
    texture, flick: 0, rimSqueeze: 0, height: 0,
    // squeeze 0..1 from the director, life 0..1. An awake animal strokes deeper.
    step(squeeze, life, dt, accent = 0, quick = 0) {
      hurry += (1 + 1.2 * quick - hurry) * dt // a quick stroke also runs faster down the bell
      soft += (squeeze - soft) * Math.min(1, dt * 16)
      head = (head + 1) % HISTORY; past[head] = soft * (.72 + .28 * life); beats[head] = accent
      rim = heard(17)
      // the lappets are passive flaps on a spring: they trail the rim, then overshoot
      flickSpeed += ((heard(15) - heard(23)) * 5.5 - flick) * 90 * dt - flickSpeed * 8 * dt; flick += flickSpeed * dt
      shape.flick = flick; shape.rimSqueeze = rim
      let r = 0, y = 0
      for (let i = 0; i < ROWS; i++) {
        const point = rings[i], c = heard(point.delay), a = point.angle + c * point.bend
        if (i) { const half = halves[i], b = half.angle + heard(half.delay) * half.bend; r += Math.cos(b) * ds; y -= Math.sin(b) * ds }
        mid[i * 3] = Math.max(r, 0); mid[i * 3 + 1] = y; mid[i * 3 + 2] = a
        data[(ROWS * 2 + i) * 4 + 1] = c
      }
      sink += ((-y) * .5 - sink) * Math.min(1, dt * 6); shape.height = -y
      for (let i = 0; i < ROWS; i++) {
        const rr = mid[i * 3], yy = mid[i * 3 + 1] + sink, a = mid[i * 3 + 2]
        const h = thick[i] * Math.min(1.7, rest[i] / (rr + 1e-3)), nr = Math.sin(a), ny = Math.cos(a), o = i * 4, n = (ROWS + i) * 4
        data[o] = rr + nr * h * .5; data[o + 1] = yy + ny * h * .5; data[o + 2] = nr; data[o + 3] = ny
        data[n] = Math.max(0, rr - nr * h * .5); data[n + 1] = yy - ny * h * .5; data[n + 2] = nr; data[n + 3] = ny
        data[(ROWS * 2 + i) * 4] = h
      }
      data[0] = 0; data[ROWS * 4] = 0
      texture.needsUpdate = true
    },
    // point on the inner wall, for hanging strands: returns [radius, height]
    at(s, wall = 1) { const x = Math.min(ROWS - 1.001, s * (ROWS - 1)), i = Math.floor(x), f = x - i, o = (ROWS * wall + i) * 4; return [data[o] + (data[o + 4] - data[o]) * f, data[o + 1] + (data[o + 5] - data[o + 1]) * f] },
    dispose() { texture.dispose() },
  }
  return shape
}

// Vertex side. bell(s, a, wall) gives place and normal in the animal's own space: the crown points to +y.
export const shapeGlsl = /* glsl */`
uniform highp sampler2D uProfile; uniform float uFlick,uFold; uniform vec2 uBend;
vec4 profile(float s,int row){
  float x=clamp(s,0.,1.)*${(ROWS - 1).toFixed(1)}; int i=int(min(floor(x),${(ROWS - 2).toFixed(1)}));
  return mix(texelFetch(uProfile,ivec2(i,row),0),texelFetch(uProfile,ivec2(i+1,row),0),x-float(i));
}
// Sixteen lappets with sharp clefts, eight of them a little longer.
float lobe(float a){return pow(abs(sin(a*8.))+1e-3,.5);}
float scallop(float s,float a){return s*mix(1.,.91+.075*lobe(a)+.015*abs(sin(a*4.)),smoothstep(.74,1.,s));}
float swell(float s,float a,float t){
  float edge=smoothstep(.62,1.,s), l=lobe(a), cleft=1.-l; // a hair below 0 in the middle of a lobe
  float d=-.014*cleft*cleft*smoothstep(.3,.8,s)+.03*(l-.55)*edge;                    // flutes, and each lappet a small cup
  d+=edge*edge*(uFlick*.11*(.8+.2*sin(a*5.+1.))+.022*sin(a*3.+t*.8)+.016*sin(a*8.*2.+t*1.3+sin(a*5.)*2.)); // the late flick, the idle flutter
  return d+.012*sin(a*2.+t*.31)*s+.008*sin(a*5.-t*.23)*s;
}
void bell(float s,float a,int wall,out vec3 p,out vec3 n){
  float e=scallop(s,a),t=uTime; vec4 q=profile(e,wall);
  vec3 radial=vec3(cos(a),0.,sin(a)),around=vec3(-sin(a),0.,cos(a));
  n=normalize(radial*q.z+vec3(0.,q.w,0.)); vec3 along=radial*q.w-vec3(0.,q.z,0.);
  float d=swell(s,a,t);
  p=radial*q.x+vec3(0.,q.y,0.)+n*d;
  float hs=.004,ha=.006,r=max(q.x,.02);
  float gs=(swell(s+hs,a,t)-d)/(hs*1.62),ga=(swell(s,a+ha,t)-d)/(ha*r);
  ga*=smoothstep(.0,.12,s);
  n=normalize(n-along*gs-around*ga);
  p.xz+=uBend*s*s;
}
`
