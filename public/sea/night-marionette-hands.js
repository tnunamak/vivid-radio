// The two hands of evening cloud, and the long bank of cloud that they grow out of. A hand is a few round bones in a soft field. The field is looked through into a small picture of its own:
// which way the surface looks, how deep inside or how far outside of the outline a place is, how much light comes by. Then bank, arms and hands are laid over the sky as one cloud:
// its edge is soft and frayed at every size, and the fingers can really open.
// In the picture's own room x goes right, y up, z to the eye. One unit is about the width of a palm.
export const SUMS = /* glsl */`
float sat(float x){return clamp(x,0.,1.);} float sq(float x){return x*x;} float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
`
const mix = (a, b, k) => a + (b - a) * k
// index, middle, ring, little finger: knuckle, root at the wrist, lengths. x to the thumb, y to the fingertips, z out of the back of the hand
const KNUCKLE = [[.27, .93, .00], [.09, 1.00, .04], [-.10, .95, .03], [-.26, .82, -.02]], ROOT = [[.10, .04, 0], [.04, .0, .01], [-.04, .0, .01], [-.10, .04, 0]], LONG = [[.56, .44, .36], [.64, .49, .38], [.59, .46, .36], [.44, .36, .31]]
const RADII = [.112, .104, .090, .074, .046], THUMB = {at: [.16, .12, -.05], long: [.48, .42, .36], r: [.150, .130, .108, .086, .050]}
// How a hand is held: yaw turns it to the side, lean in the picture, nod to or from the eye; spread and curl for each finger; the thumb's three directions. hold: with the threads; open: they have gone; cup: round the moon
export const POSES = {
  left: {
    hold: {yaw: .46, lean: .20, nod: .04, spread: [.15, .03, -.10, -.26], curl: [[.04, .24, .20], [.20, .28, .22], [.34, .32, .24], [.30, .30, .22]], thumb: [[.60, .74, -.32], [.34, .88, -.34], [.16, .94, -.28]]},
    open: {yaw: .30, lean: .04, nod: -.08, spread: [.24, .06, -.12, -.34], curl: [[-.10, .12, .10], [-.02, .16, .12], [.06, .18, .13], [.04, .17, .12]], thumb: [[.70, .66, -.22], [.56, .80, -.18], [.44, .88, -.10]]},
    cup: {yaw: 1.00, lean: -.20, nod: .04, spread: [.13, .03, -.07, -.18], curl: [[.12, .38, .34], [.20, .40, .34], [.27, .42, .34], [.33, .44, .34]], thumb: [[.50, .78, -.40], [.26, .90, -.38], [.10, .95, -.30]]},
  },
  right: {
    hold: {yaw: .70, lean: .08, nod: .06, spread: [.11, .02, -.08, -.20], curl: [[-.06, .22, .18], [.10, .26, .20], [.24, .28, .22], [.34, .28, .22]], thumb: [[.54, .80, -.32], [.36, .90, -.28], [.24, .95, -.20]]},
    open: {yaw: .50, lean: -.04, nod: -.08, spread: [.22, .05, -.11, -.30], curl: [[-.22, .10, .10], [-.08, .14, .11], [.08, .17, .12], [.18, .18, .12]], thumb: [[.70, .66, -.26], [.60, .78, -.18], [.50, .86, -.06]]},
    cup: {yaw: 1.12, lean: -.14, nod: .02, spread: [.11, .02, -.08, -.20], curl: [[.06, .36, .32], [.15, .38, .33], [.23, .41, .34], [.30, .43, .34]], thumb: [[.48, .80, -.36], [.30, .90, -.32], [.18, .95, -.24]]},
  },
}
const P4 = [0, 1, 2, 3].map(() => [0, 0, 0]), BEND = [[1, 0, 0, 0], [.25, .625, .125, 0], [0, .5, .5, 0], [0, .125, .625, .25], [0, 0, 0, 1]] // a finger is one round curve along its bones, never a row of links
/** Lays one hand's bones: joints is a Float32Array(100), five times five points (the thumb first) with their radii; palm a Float32Array(24). open: five numbers 0..1, one finger after the other; cup 0..1; play: how far each finger dips. */
export function pose(P, side, open, cup, play, joints, palm) {
  const {hold: A, open: B, cup: C} = P, all = (open[0] + open[1] + open[2] + open[3] + open[4]) / 5, three = (a, b, c, o) => mix(mix(a, b, o), c, cup), yaw = three(A.yaw, B.yaw, C.yaw, all), lean = three(A.lean, B.lean, C.lean, all), nod = three(A.nod, B.nod, C.nod, all)
  // Y: to the fingertips, Z: out of the back of the hand, X: to the thumb, for the hand on the left; the other one is its mirror
  const yx = Math.sin(lean) * Math.cos(nod), yy = -Math.cos(lean) * Math.cos(nod), yz = Math.sin(nod); let zx = -Math.sin(yaw), zy = 0, zz = Math.cos(yaw); const d = zx * yx + zy * yy + zz * yz; zx -= d * yx; zy -= d * yy; zz -= d * yz; const l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l
  const xx = -(yy * zz - yz * zy), xy = -(yz * zx - yx * zz), xz = -(yx * zy - yy * zx), m = -side
  const put = (out, i, x, y, z, r) => { out[i * 4] = m * (x * xx + y * yx + z * zx); out[i * 4 + 1] = x * xy + y * yy + z * zy; out[i * 4 + 2] = x * xz + y * yz + z * zz; out[i * 4 + 3] = r }
  const round = (f, radii, thin) => { for (let i = 0; i < 5; i++) { let x = 0, y = 0, z = 0; for (let j = 0; j < 4; j++) { const w = BEND[i][j]; x += P4[j][0] * w; y += P4[j][1] * w; z += P4[j][2] * w } put(joints, f * 5 + i, x, y, z, radii[i] * thin) } }
  const at = (j, x, y, z) => { P4[j][0] = x; P4[j][1] = y; P4[j][2] = z }
  let x = THUMB.at[0], y = THUMB.at[1], z = THUMB.at[2]; at(0, x, y, z)
  for (let j = 0; j < 3; j++) { const a = A.thumb[j], b = B.thumb[j], c = C.thumb[j], u = three(a[0], b[0], c[0], open[0]) - .25 * play[0] * (j > 0), v = three(a[1], b[1], c[1], open[0]), w = three(a[2], b[2], c[2], open[0]) - .35 * play[0], n = THUMB.long[j] / Math.hypot(u, v, w); x += u * n; y += v * n; z += w * n; at(j + 1, x, y, z) }
  round(0, THUMB.r, 1)
  for (let f = 0; f < 4; f++) { const o = open[f + 1], s = three(A.spread[f], B.spread[f], C.spread[f], o); let c = play[f + 1]; x = KNUCKLE[f][0]; y = KNUCKLE[f][1]; z = KNUCKLE[f][2]; at(0, x, y, z); put(palm, f, ...ROOT[f], .140)
    for (let j = 0; j < 3; j++) { c += three(A.curl[f][j], B.curl[f][j], C.curl[f][j], o); x += Math.sin(s) * Math.cos(c) * LONG[f][j]; y += Math.cos(s) * Math.cos(c) * LONG[f][j]; z -= Math.sin(c) * LONG[f][j]; at(j + 1, x, y, z) } round(f + 1, RADII, f === 3 ? .86 : 1) }
  put(palm, 4, 0, .10, 0, .150); put(palm, 5, 0, -.30, 0, .185)
}
export const BOX = [0, -1.10, 1.50, 1.75] // the part of a hand's room that its small picture shows: middle, half sizes
export const WIDE = 192, TALL = 224

/** Four kinds of unevenness in one small picture without a seam: large round billows, soft cloud, long wisps, a slow swell. Made once, in pieces. */
export function* billows(THREE, random, N = 128) {
  const data = new Uint8Array(N * N * 4), n0 = 5, at = Float32Array.from({length: n0 * n0 * 2}, random), nets = [4, 8, 16, 32].map(n => ({n, v: Float32Array.from({length: n * n}, random)}))
  const noise = ({n, v}, x, y) => { const a = Math.floor(x), b = Math.floor(y); let p = x - a, q = y - b; p = p * p * p * (p * (p * 6 - 15) + 10); q = q * q * q * (q * (q * 6 - 15) + 10); const i = (a % n + n) % n, j = (b % n + n) % n, k = (i + 1) % n, l = (j + 1) % n; return mix(mix(v[j * n + i], v[j * n + k], p), mix(v[l * n + i], v[l * n + k], p), q) }
  for (let y = 0; y < N; y++) { for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, u = x / N * n0, v = y / N * n0, a = Math.floor(u), b = Math.floor(v); let sum = 0
      for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const c = ((b + q + n0) % n0 * n0 + (a + p + n0) % n0) * 2, dx = a + p + at[c] - u, dy = b + q + at[c + 1] - v, e = Math.max(0, 1 - (dx * dx + dy * dy) * .86); sum += e ** 3 } sum = Math.cbrt(sum)
      const X = x / N, Y = y / N, m0 = noise(nets[0], X * 4, Y * 4), m1 = noise(nets[1], X * 8, Y * 8), m2 = noise(nets[2], X * 16, Y * 16), m3 = noise(nets[3], X * 32, Y * 32), U = X * Math.PI * 2, V = Y * Math.PI * 2
      data[i] = Math.min(255, sum * 205); data[i + 1] = 255 * (.58 * m0 + .30 * m1 + .12 * m2); data[i + 2] = 255 * (1 - Math.abs(2 * (.50 * m1 + .32 * m2 + .18 * m3) - 1) ** .8)
      data[i + 3] = 127 + 42 * Math.sin(U + 1.3 * Math.sin(V)) + 42 * Math.sin(V * 2 + Math.sin(U) * 1.1 + 2) + 42 * Math.sin(U * 2 - V + 4) } if (y % 4 === 3) yield "billows" }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t
}

export const FIELD_VERT = `uniform vec4 uBox; varying vec2 q; void main(){ q=uBox.xy+position.xy*uBox.zw; gl_Position=vec4(position.xy,0.,1.); }`
// -> x, y of the surface's direction; how deep inside the outline (above 0) or how far outside; how much of the moon's light comes by
export const FIELD_FRAG = SUMS + /* glsl */`uniform vec4 uJoint[25],uPalm[6]; uniform sampler2D uPuff; uniform float uTime,uSide; varying vec2 q;
float cap(vec3 p,vec4 a,vec4 b){ vec3 d=b.xyz-a.xyz,e=p-a.xyz; float h=sat(dot(e,d)/max(dot(d,d),1e-5)); return length(e-d*h)-mix(a.w,b.w,h); }
float melt(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float swell;
float field(vec3 p){ float palm=cap(p,uPalm[4],uPalm[5]),d; for(int i=0;i<4;i++) palm=melt(palm,cap(p,uPalm[i],uJoint[5+i*5]),.20);
  d=palm-swell*.030; for(int f=0;f<5;f++){ float g=9.; for(int s=0;s<4;s++) g=min(g,cap(p,uJoint[f*5+s],uJoint[f*5+s+1])); d=melt(d,g-swell*.018,f==0?.16:.10); } return d; }
// The field is asked for in one place only, for a phone stands still while it builds every copy of it: 26 steps to the surface, 5 on into the cloud, 6 round the place for its direction, 3 towards the moon.
void main(){ swell=texture2D(uPuff,q*.145+vec2(uSide*.31,uTime*.006)).g*2.-1.; float z=.72,near=9.,d=9.,deep=9.,s=1.; vec3 at=vec3(q,0.),n=vec3(0.),L=normalize(vec3(-uSide*.25,-.80,.50)); bool there=false;
  for(int i=0;i<40;i++){ if(i<26&&there||i>25&&i<31&&near>=.03)continue; if(i>25&&near>=.34)break; if(i==37)n/=max(length(n),1e-5);
    int k=i-31; float r=.15*float(i-36),side=(k&1)==0?.05:-.05; vec3 axis=vec3(k<2,k>1&&k<4,k>3),p=i<26?vec3(q,z):i<31?vec3(q,z-.055*float(i-25)):i<37?at+axis*side:at+n*.06+L*r;
    d=field(p);
    if(i<26){ if(d<near){ near=d; at=p; deep=d; } there=d<.012||z<-1.25; if(!there)z-=max(d,.018); } else if(i<31)deep=min(deep,d); else if(i<37)n+=axis*side*d; else s=min(s,sat(.62+(d-max(near,0.))/r*.95)); }
  gl_FragColor=near<.34?vec4(n.xy,-deep,s):vec4(0.,0.,-near,1.); }`

// Bank, arms and hands as one cloud. s: hand widths from the middle of the picture, y from the moon's middle. uBase: where the wrists are, uTop: where the bank's lower edge lies. Gold and rose where the moon below shines on it, deep blue in its own shade.
export const LAY_VERT = `uniform vec4 uCloth; uniform vec3 uMiddle; uniform float uSize; varying vec2 s; void main(){ s=uCloth.xy+position.xy*uCloth.zw; vec4 w=viewMatrix*vec4(uMiddle,1.); w.xy+=s*uSize; gl_Position=projectionMatrix*w; }`
export const LAY_FRAG = SUMS + /* glsl */`uniform sampler2D uField,uPuff; uniform vec4 uBox; uniform vec2 uBase[2]; uniform float uTop,uTime,uShow,uGlow,uReach,uGone,uEdge,uAbove; uniform vec4 uCloth; varying vec2 s;
float both(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
void main(){ vec2 wind=vec2(uTime*.010,uTime*.004); float slow=texture2D(uPuff,s*.075+wind*.5).g,soft=texture2D(uPuff,s*.19-wind*.7+.3).g; vec2 rim=(s-uCloth.xy)/uCloth.zw; rim.y=max(rim.y+.15,0.); if(uEdge>.999&&length(rim)+(soft-.5)*.5>=1.)discard; /* clear there, see the end */ float wisp=texture2D(uPuff,s*vec2(.16,.40)+vec2(slow,-slow)*.5-vec2(uTime*.016,uTime*-.006)).g;
  float thread=texture2D(uPuff,s*vec2(.30,.46)+vec2(wisp-slow,soft-wisp)*.75-vec2(uTime*.024,uTime*-.010)).g;
  vec2 at=s*.31+vec2(slow,soft)*.16-wind*.35,e=vec2(.030,0.); float puff=texture2D(uPuff,at).r;
  // the bank: a long slow line, hanging lower where the arms come down
  float line=uTop+(slow-.5)*1.5+(soft-.5)*.9,D=s.y-line+(puff-.45)*.95,light=1.; vec2 n=vec2((slow-.5)*.9,-.55+(soft-.5)*1.6);
  float arms=-9.,hand=-9.; vec2 nh=vec2(0.),na=vec2(0.); float shade=1.;
  for(int i=0;i<2;i++){ vec2 q=s-uBase[i],top=vec2(float(i*2-1)*.55,uTop+1.6-uBase[i].y); float h=sat(dot(q,top)/dot(top,top)),r=mix(.19,.95,h*(.45+.55*h))+(soft-.5)*mix(.10,.80,h)+(puff-.5)*mix(.06,.50,h); vec2 o=q-top*h; float l=length(o),a=r-l;
    if(a>arms){ arms=a; na=o/max(r,.05)*.9; }
    vec2 v=(q-uBox.xy)/uBox.zw; if(abs(v.x)<1.&&abs(v.y)<1.){ vec2 o0=clamp(v*.5+.5,.004,.996); vec4 f=texture2D(uField,vec2((o0.x+float(i))*.5,o0.y)); if(f.z>-.45){ f=vec4(0.); for(int t=0;t<8;t++){ float g=float(t)*.7853982+.2; vec2 x=clamp((v+vec2(cos(g),sin(g))*(mod(float(t),2.)<.5?.017:.036)/uBox.zw)*.5+.5,.004,.996); f+=texture2D(uField,vec2((x.x+float(i))*.5,x.y)); } f*=.125; } float b=f.z-.8*ss(.72,1.,v.y)-.6*ss(.84,1.,max(abs(v.x),-v.y)); if(b>hand){ hand=b; nh=f.xy; shade=f.w; } } }
  float k=ss(-.12,.12,hand-arms); vec2 m=mix(na,nh,k); float body=both(hand,arms,.22)-uGone*(.10+.55*thread); light=mix(1.,.40+.60*shade,k);
  float kb=ss(-.35,.45,D-body),kc=sat((D-body+1.5)/2.1); kc*=kc; m=mix(m,n,kc); light=mix(light,1.,kc); D=both(D*.55,body,.45);
  float fray=(puff-.5)*.085+(wisp-.5)*.10+(thread-.5)*.13,wide=mix(.075+.40*uGone,.42,kb),al=ss(-wide,wide,D+fray),veil=ss(.44,.80,thread*.65+wisp*.35)*exp(min(D,0.)*mix(3.4,2.,kb))*.50*(1.-uGone*(1.-kb))*mix(ss(-.32,-.06,D),1.,kb);
  if(max(al,veil)<.001)discard; // no cloud here
  vec2 round1=vec2(texture2D(uPuff,at+e).r-texture2D(uPuff,at-e).r,texture2D(uPuff,at+e.yx).r-texture2D(uPuff,at-e.yx).r);
  float far=length(s),near=exp(-max(far-1.,0.)*.58),reach=ss(-.5,.5,uReach-far); vec3 N=vec3(m,sqrt(max(1.-dot(m,m),0.))),to=normalize(vec3(-s,1.0)); N=normalize(vec3(m*.86,.30+N.z*.8)-vec3(round1*mix(.85,1.3,kc),0.));
  float key=sat(dot(N,to)*.66+.34),lit=key*key*light*mix(1.,.8*key,kc),thin=1.-ss(-.02,.16,D),sky=sat(N.y*.65+.35)*(1.-key);
  vec3 c=(vec3(.018,.029,.078)*(.5+.9*soft)+vec3(.038,.060,.135)*sky*(.6+.8*slow))*(.65+.6*puff);
  c+=mix(vec3(.46,.165,.225),vec3(1.10,.76,.46),sat(lit*1.25*near+.05))*lit*(near*1.05+.045)*(.72+.50*puff)+vec3(1.,.60,.42)*thin*near*(.04+.18*key);
  c=mix(c,c*1.25+vec3(.20,.125,.20)*(.35+.75*key+.45*puff)*(.55+.45*light),uAbove); // alone in the sea they have a light of their own, for it may be bright behind them
  al*=mix((.80+.28*min(puff+.2,.72))*(1.-ss(.25,1.,uGone+(thread-.5)*2.*uGone*(1.-uGone))),1.,kb); float a=max(al,veil*(1.-al)); a*=mix(1.,ss(1.,.52,length(rim)+(soft-.5)*.5)*ss(1.,.9,max(abs(rim.x),rim.y-.15)),uEdge); /* seen from outside it is one cloud by itself */ gl_FragColor=vec4(c*mix(.12,1.,reach)*uGlow*a,a)*uShow;
}`
