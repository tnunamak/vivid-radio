// The two hands of evening cloud. A hand is a few round bones in a soft field. The field is looked through once for every picture into a small picture of its own (which way the surface looks, how near the edge is, how much light comes by),
// and that is lit as cloud when it is laid over the sky: so its edge is soft at every size, and the fingers can really open.
// In the picture's own room x goes right, y up, z to the eye. One unit is about the width of a palm.
export const SUMS = /* glsl */`
float sat(float x){return clamp(x,0.,1.);} float sq(float x){return x*x;} float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
`
const mix = (a, b, k) => a + (b - a) * k
// index, middle, ring, little finger: knuckle, root at the wrist, lengths. x to the thumb, y to the fingertips, z out of the back of the hand
const KNUCKLE = [[.27, .93, .00], [.09, 1.00, .05], [-.10, .95, .04], [-.26, .82, -.02]], ROOT = [[.13, .04, 0], [.05, .0, .02], [-.05, .0, .02], [-.13, .04, 0]], LONG = [[.58, .42, .33], [.66, .47, .35], [.61, .44, .33], [.46, .34, .29]]
const RADII = [.108, .086, .068, .034], THUMB = {at: [.20, .16, -.06], long: [.46, .40, .34], r: [.140, .104, .082, .040]}
// How a hand is held: yaw turns it to the side, lean in the picture, nod to or from the eye; arm is where the forearm goes; spread and curl for each finger; the thumb's three directions
export const POSES = {
  left: {
    hold: {yaw: .46, lean: .22, nod: .04, arm: [-.80, 1.75, -.25], spread: [.15, .03, -.10, -.26], curl: [[.02, .26, .20], [.22, .30, .22], [.38, .34, .24], [.30, .32, .22]], thumb: [[.60, .74, -.32], [.30, .90, -.34], [.14, .95, -.26]]},
    open: {yaw: .26, lean: .02, nod: -.12, arm: [-.80, 1.75, -.25], spread: [.28, .07, -.15, -.42], curl: [[-.14, .10, .08], [-.04, .14, .10], [.04, .17, .11], [.0, .15, .10]], thumb: [[.74, .62, -.20], [.62, .76, -.14], [.50, .86, -.04]]},
  },
  right: {
    hold: {yaw: .84, lean: .06, nod: .08, arm: [.75, 1.85, -.20], spread: [.10, .02, -.08, -.20], curl: [[-.10, .24, .20], [.18, .32, .24], [.46, .38, .26], [.74, .40, .28]], thumb: [[.54, .80, -.32], [.34, .92, -.26], [.22, .96, -.16]]},
    open: {yaw: .56, lean: -.06, nod: -.10, arm: [.75, 1.85, -.20], spread: [.24, .06, -.13, -.34], curl: [[-.28, .08, .08], [-.10, .13, .10], [.08, .17, .11], [.22, .19, .12]], thumb: [[.74, .62, -.24], [.66, .74, -.16], [.58, .82, -.02]]},
  },
}
/** Lays one hand's bones: joints is a Float32Array(80), five times four points (the thumb first) with their radii; palm a Float32Array(24), the roots and the arm. open 0..1, play: five numbers, how far each finger dips. */
export function pose(P, side, open, play, joints, palm) {
  const A = P.hold, B = P.open, yaw = mix(A.yaw, B.yaw, open), lean = mix(A.lean, B.lean, open), nod = mix(A.nod, B.nod, open)
  // Y: to the fingertips, Z: out of the back of the hand, X: to the thumb, for the hand on the left; the other one is its mirror
  const yx = Math.sin(lean) * Math.cos(nod), yy = -Math.cos(lean) * Math.cos(nod), yz = Math.sin(nod); let zx = -Math.sin(yaw), zy = 0, zz = Math.cos(yaw); const d = zx * yx + zy * yy + zz * yz; zx -= d * yx; zy -= d * yy; zz -= d * yz; const l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l
  const xx = -(yy * zz - yz * zy), xy = -(yz * zx - yx * zz), xz = -(yx * zy - yy * zx), m = -side
  const put = (out, i, x, y, z, r) => { out[i * 4] = m * (x * xx + y * yx + z * zx); out[i * 4 + 1] = x * xy + y * yy + z * zy; out[i * 4 + 2] = x * xz + y * yz + z * zz; out[i * 4 + 3] = r }
  let x = THUMB.at[0], y = THUMB.at[1], z = THUMB.at[2]; put(joints, 0, x, y, z, THUMB.r[0])
  for (let j = 0; j < 3; j++) { const a = A.thumb[j], b = B.thumb[j], u = mix(a[0], b[0], open) - .25 * play[0] * (j > 0), v = mix(a[1], b[1], open), w = mix(a[2], b[2], open) - .35 * play[0], n = THUMB.long[j] / Math.hypot(u, v, w); x += u * n; y += v * n; z += w * n; put(joints, j + 1, x, y, z, THUMB.r[j + 1]) }
  for (let f = 0; f < 4; f++) { const s = mix(A.spread[f], B.spread[f], open); let c = play[f + 1]; x = KNUCKLE[f][0]; y = KNUCKLE[f][1]; z = KNUCKLE[f][2]; put(joints, f * 4 + 4, x, y, z, RADII[0] * (f === 3 ? .88 : 1)); put(palm, f, ...ROOT[f], .145)
    for (let j = 0; j < 3; j++) { c += mix(A.curl[f][j], B.curl[f][j], open); x += Math.sin(s) * Math.cos(c) * LONG[f][j]; y += Math.cos(s) * Math.cos(c) * LONG[f][j]; z -= Math.sin(c) * LONG[f][j]; put(joints, f * 4 + 5 + j, x, y, z, RADII[j + 1] * (f === 3 ? .86 : 1)) } }
  put(palm, 4, 0, .02, 0, .140); for (let i = 0; i < 3; i++) palm[20 + i] = mix(A.arm[i], B.arm[i], open); palm[23] = .27
}
export const BOX = [0, -.50, 1.75, 2.15] // the part of a hand's room that its small picture shows: middle, half sizes
export const WIDE = 208, TALL = 244

/** Round billows, each square as large as the next and without a seam: large ones, middle ones, small ones, and a slow unevenness. Made once, in pieces. */
export function* billows(THREE, random, N = 128) {
  const data = new Uint8Array(N * N * 4), sets = [5, 11, 23].map(n => ({n, at: Float32Array.from({length: n * n * 2}, random)}))
  for (let y = 0; y < N; y++) { for (let x = 0; x < N; x++) { const i = (y * N + x) * 4
      for (let s = 0; s < 3; s++) { const {n, at} = sets[s], u = x / N * n, v = y / N * n, a = Math.floor(u), b = Math.floor(v); let sum = 0; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const c = ((b + q + n) % n * n + (a + p + n) % n) * 2, dx = a + p + at[c] - u, dy = b + q + at[c + 1] - v, e = Math.max(0, 1 - (dx * dx + dy * dy) * .86); sum = Math.max(sum, e) + Math.min(sum, e) * .18 } data[i + s] = Math.min(255, sum * 215) }
      const U = x / N * Math.PI * 2, V = y / N * Math.PI * 2; data[i + 3] = 127 + 42 * Math.sin(U + 1.3 * Math.sin(V)) + 42 * Math.sin(V * 2 + Math.sin(U) * 1.1 + 2) + 42 * Math.sin(U * 2 - V + 4) } if (y % 4 === 3) yield "billows" }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t
}

export const FIELD_VERT = `uniform vec4 uBox; varying vec2 q; void main(){ q=uBox.xy+position.xy*uBox.zw; gl_Position=vec4(position.xy,0.,1.); }`
export const FIELD_FRAG = SUMS + /* glsl */`uniform vec4 uJoint[20],uPalm[6]; uniform sampler2D uPuff; uniform float uTime,uSide; varying vec2 q;
float cap(vec3 p,vec4 a,vec4 b){ vec3 d=b.xyz-a.xyz,e=p-a.xyz; float h=sat(dot(e,d)/max(dot(d,d),1e-5)); return length(e-d*h)-mix(a.w,b.w,h); }
float melt(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float field(vec3 p){ float arm=9.,palm=cap(p,uPalm[4],uPalm[5]),d; for(int i=0;i<4;i++) palm=melt(palm,cap(p,uPalm[i],uJoint[4+i*4]),.13);
  d=palm; for(int f=0;f<5;f++){ float g=9.; for(int s=0;s<3;s++) g=melt(g,cap(p,uJoint[f*4+s],uJoint[f*4+s+1]),.05); arm=min(arm,g); d=melt(d,melt(palm,g,.14),.016); }
  vec4 t=texture2D(uPuff,p.xy*.30+p.z*vec2(.13,.19)+vec2(uSide*.31,uTime*.0045)); float w=ss(-.10,.16,arm-palm); return d-mix(.050,.150,w)*(t.r-.45)-mix(.012,.024,w)*(t.g-.45); }
void main(){ float z=.95,near=9.,d=9.; vec3 p; for(int i=0;i<26;i++){ p=vec3(q,z); d=field(p); near=min(near,d); if(d<.006||z<-1.4)break; z-=d*.86; }
  if(d<.02){ vec2 e=vec2(.022,0.); vec3 n; for(int i=0;i<3;i++){ vec3 o=i==0?e.xyy:i==1?e.yxy:e.yyx; n[i]=field(p+o)-d; } n/=max(length(n),1e-5);
    vec3 L=normalize(vec3(-uSide*.25,-.86,.42)); float s=1.; for(int i=1;i<5;i++){ float r=.10*float(i)*(1.+.35*float(i)); s=min(s,sat(.42+field(p+n*.05+L*r)/r*1.5)); }
    gl_FragColor=vec4(n.xy,max(n.z,0.),s); }
  else gl_FragColor=vec4(0.,0.,-near*3.2,1.); }`

// The small picture laid out as cloud: small billows on the large ones, torn a little at the edge, gold and rose where the moon below shines on it, blue and grey in its own shade, lost in haze above the wrist.
export const LAY_VERT = `uniform vec4 uBox; uniform vec3 uBase; uniform float uSize; varying vec2 q,v; void main(){ v=position.xy*.5+.5; q=uBox.xy+position.xy*uBox.zw; vec4 w=viewMatrix*vec4(uBase,1.); w.xy+=q*uSize; gl_Position=projectionMatrix*w; }`
export const LAY_FRAG = SUMS + /* glsl */`uniform sampler2D uField,uPuff; uniform vec3 uFrom; uniform vec2 uArm; uniform float uHalf,uTime,uSide,uShow,uGlow,uReach,uPlay; varying vec2 q,v;
vec3 puffs(vec2 p){ vec2 e=vec2(.03,0.); vec4 m=texture2D(uPuff,p); return vec3(texture2D(uPuff,p+e).g-m.g,texture2D(uPuff,p+e.yx).g-m.g,m.g); }
void main(){ vec2 drift=vec2(uSide*.31,uTime*.0045); vec4 a=texture2D(uPuff,q*.20+drift); vec3 b=puffs(q*.27+drift*1.5),e=puffs(q*.74-drift*2.3+.4);
  vec2 torn=vec2(b.z-.5,e.z-.5)*.050+vec2(e.z-.4,b.z-.4)*.022; vec2 at=clamp(v+torn*vec2(.5/uBoxHalf.x,.5/uBoxHalf.y),.004,.996); vec4 f=texture2D(uField,vec2((at.x+uHalf)*.5,at.y));
  float face=max(f.z,0.),up=dot(q,uArm); vec3 M=normalize(vec3(f.xy,face+.10)),N=normalize(vec3(f.xy-b.xy*1.15-e.xy*.42,face+.26)),to=vec3(uFrom.xy-q,uFrom.z); float far=length(to); to/=max(far,1e-3);
  float soft=sat(dot(M,to)*.60+.40),key=sat(dot(N,to)*.66+.34),cool=sat(dot(N,normalize(vec3(uSide*.5,.72,.35)))),open=.30+.70*f.w,thin=sq(1.-face);
  float near=exp(-max(far-1.2,0.)*.95),mid=exp(-max(far-1.2,0.)*.42);
  vec3 c=vec3(.020,.024,.062)*(.4+.6*open)+vec3(.050,.066,.135)*cool*cool*(.4+.6*a.r);
  float lump=sat(key*1.18-.20); c+=vec3(.46,.135,.175)*mid*soft*lump*open*.95+vec3(1.10,.69,.33)*(near*.95+mid*.24)*lump*sq(lump)*soft*open*(.55+.45*face)*1.15;
  c+=vec3(1.1,.62,.38)*thin*mid*(.03+.15*soft)*open; c*=.56+.50*b.z+.26*e.z;
  float body=f.z+.34*(b.z-.45)+.24*(e.z-.45),edge=ss(-.24,.56,body),vapour=.34*exp(min(f.z,0.)*2.1)*ss(.25,.9,b.z+.3*a.a),haze=1.-ss(-.10,.72,up+.70*(a.a-.5)+.50*(a.r-.5)),light=ss(-.35,.35,uReach-up);
  c=mix(vec3(.022,.022,.055)+vec3(.34,.15,.12)*mid*near,c,edge); float al=max(edge,vapour)*haze*uShow; vec2 rim=abs(v*2.-1.); al*=(1.-ss(.82,1.,rim.x))*(1.-ss(.82,1.,rim.y));
  gl_FragColor=vec4(c*mix(.10,1.,light)*uGlow*al,al); }`.replaceAll("uBoxHalf", `vec2(${BOX[2].toFixed(3)},${BOX[3].toFixed(3)})`)
