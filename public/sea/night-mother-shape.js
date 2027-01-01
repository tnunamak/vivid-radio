// The one body of this world. Seen from inside it is a vault with sixteen ribs, seen from outside the bell of a jellyfish: the same curve, spun round an axis, bent by one number.
import {Numbers} from "./night-pieces.js"
export const ROWS = 96
const LENGTH = 1.72, PAST = 64, ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }

// The curve from the crown (s 0) to the rim (s 1). Its length never changes, muscles only bend it, and each ring hears of a stroke later the nearer it is to the rim.
export function* createProfile(THREE) {
  const data = new Float32Array(ROWS * 4), texture = new THREE.DataTexture(data, ROWS, 1, THREE.RGBAFormat, THREE.FloatType), past = new Float32Array(PAST), ds = LENGTH / (ROWS - 1)
  let head = 0
  const heard = ago => { const i = Math.floor(ago), f = ago - i, a = past[(head - i + PAST * 2) % PAST], b = past[(head - i - 1 + PAST * 2) % PAST]; return a + (b - a) * f }
  const profile = {texture, crown: 0, rim: 0, rimRadius: 1, rimSqueeze: 0,
    // squeeze: -.3 wide open, 0 at rest, 1 closed. vault: 1 gives the pointed top of a cathedral.
    step(squeeze, vault, drawn = 0) {
      head = (head + 1) % PAST; past[head] = squeeze; let r = 0, y = 0
      for (let i = 0; i < ROWS; i++) {
        const s = (i - .5) / (ROWS - 1), q = heard(3 + 34 * Math.max(0, s) ** 1.6), e = Math.max(0, s), angle = .24 * e + 1.3 * e ** 1.5 + vault * .5 * (1 - e) ** 1.6 * ss(0, .1, e) + q * (.16 * ss(0, .3, e) + .62 * ss(.1, .75, e) + .3 * ss(.6, 1, e))
        if (i) { r += Math.cos(angle) * ds; y -= Math.sin(angle) * ds }
        const o = i * 4; data[o] = Math.max(r, 0); data[o + 1] = y; data[o + 2] = q; data[o + 3] = angle
      }
      const tall = 1.28 + (.50 - .92 * drawn) * vault, mid = y * .5 * tall; for (let i = 0; i < ROWS; i++) data[i * 4 + 1] = data[i * 4 + 1] * tall - mid
      profile.crown = -mid; profile.rim = mid; profile.rimRadius = r; profile.rimSqueeze = heard(37); texture.needsUpdate = true
    },
    dispose() { texture.dispose() }}
  for (let i = 0; i < PAST; i++) { profile.step(0, 1); if (i % 4 === 3) yield "profile" }
  return profile
}

// A net of nx by ny cells, several copies in one drawing: position is (0..1 along, 0..1 across, which copy). Made in pieces, with yield*.
export function* net(THREE, nx, ny, copies = 1) {
  const at = new Float32Array((nx + 1) * (ny + 1) * copies * 3), index = new Numbers(); let o = 0, rounds = 0
  for (let c = 0; c < copies; c++) { const first = o / 3
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { at[o++] = i / nx; at[o++] = j / ny; at[o++] = c; if (++rounds % 512 === 0) yield "net" }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = first + i * (ny + 1) + j, b = a + ny + 1; index.push(a, b, a + 1, b, b + 1, a + 1); if (++rounds % 512 === 0) yield "net" } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(at, 3)); yield "net"; g.setIndex(new THREE.BufferAttribute(yield* index.array(at.length > 196605 ? Uint32Array : Uint16Array), 1)); return g
}

export const SUMS = /* glsl */`
float sq(float x){return x*x;} float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`
// Place of a point of the bell. a goes round, s from crown to rim; window() is -1..1 between two ribs.
export const BELL = SUMS + /* glsl */`
uniform highp sampler2D uProfile; uniform float uTime,uAlive,uLift;
float gate(float a){return ss(.62,.965,sin(a));} // 1 at the place of the rim that is raised like a curtain, towards +z
vec4 profile(float s){float x=clamp(s,0.,1.)*${(ROWS - 1).toFixed(1)};int i=int(min(floor(x),${(ROWS - 2).toFixed(1)}));return mix(texelFetch(uProfile,ivec2(i,0),0),texelFetch(uProfile,ivec2(i+1,0),0),x-float(i));}
float window(float a){return fract(a*${(8 / Math.PI).toFixed(7)})*2.-1.;}
// The rim is scalloped: how far down the cloth goes at a, and back from a place on the cloth to s, which is 1 along the whole scalloped rim
float scallop(float a){return .915+.085*sqrt(abs(sin(a*16.))+1e-3);}
float along(float c,float a){float w=scallop(a);return c/mix(1.,w,ss(.7,1.,c/w));}
vec3 cloth(float c,float s,float a){
  float u=window(a),web=1.-u*u,edge=ss(.7,1.,s);
  vec4 q=profile(c);
  float out1=web*mix(.06,mix(-.27*ss(1.,.55,s),-.10,uAlive),sat(q.z))*ss(.06,.4,s);                                       // the skins belly out between the ribs, and fold in when it closes
  float flap=uAlive*edge*edge*(.055*sin(a*5.-uTime*1.3)+.030*sin(a*9.+uTime*1.7+1.)+.05*web-.02); // the rim ripples like cloth
  vec3 n=vec3(sin(q.w)*cos(a),cos(q.w),sin(q.w)*sin(a));
  float up=uLift*gate(a),hem=ss(.12,1.,s); // the curtain: up, and a little out. Lifted over its whole length, so that it does not fold over itself
  return vec3(q.x*cos(a),q.y,q.x*sin(a))+n*(out1+flap)+vec3(cos(a)*.16,1.,sin(a)*.16)*up*hem;
}
vec3 bell(float s,float a){return cloth(s*mix(1.,scallop(a),ss(.7,1.,s)),s,a);}
`
