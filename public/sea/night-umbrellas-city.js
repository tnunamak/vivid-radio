// The city round the square: its streets are laid like the petals of one great flower, ring behind ring, the inner ones covering the outer. From the ground nobody can know it.
// Here: the plan, the streets as ribbons of light, the houses along them, and the square itself, wet stone with the lamps lying in it.
const TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k
export const SQUARE = 22
export const AIR = /* glsl */`
uniform float uUp,uFar,uFog,uRim; uniform vec3 uHaze;
vec3 air(vec3 c,vec3 w){ float d=distance(w,cameraPosition),k=1.-exp(-d*uFog); k=max(k,smoothstep(uRim*.42,uRim*1.30,length(w.xz*vec2(.8,1.)-vec2(0.,uRim*.30)))*.95*uUp); return mix(c,uHaze+vec3(.085,.034,.095)*uUp*smoothstep(350.,2400.,-w.z),k); }
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ p=mod(p,289.); return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
vec3 warm(float r){ vec3 a=vec3(1.,.62,.24),b=vec3(1.,.47,.17),c=vec3(.95,.33,.17),d=vec3(.62,.22,.34); return r<150.?mix(a,b,smoothstep(40.,150.,r)):r<290.?mix(b,c,smoothstep(150.,290.,r)):mix(c,d,smoothstep(290.,520.,r)); }
float glow(float r){ return .16+1.15*exp(-r/190.); }
// the city blooms: each petal is a quarter that rises toward its tip and its edges like a hand that opens, the inner rings first
uniform float uBloom;
float rise(vec3 q,vec2 w){ if(q.z>6.5) return 0.; float t=clamp(q.x,0.,1.),e=q.y,b=clamp(uBloom*1.9-q.z*.3,0.,1.); b=b*b*(3.-2.*b); b*=mix(1.,.30,smoothstep(-.3,.9,w.y/max(length(w),1.))*min(1.,q.z*.7)); return b*(20.+q.z*30.)*(t*t*(1.35-.35*t)+.75*e*e*t*(1.-t)); }
// the body of a petal: in shadow where the ring before it lies over it, light toward its edge and its tip
vec3 petal(vec3 q,float r){ vec3 a=vec3(1.,.44,.10),b=vec3(.74,.085,.12),c=vec3(.40,.030,.17),d=vec3(.13,.050,.34); vec3 k=q.z<.9?mix(a,b,clamp(q.z*.55+q.x*.45,0.,1.)):q.z<1.9?mix(b,c,clamp(q.z-1.+q.x*.35,0.,1.)):mix(c,d,clamp(q.z-2.+q.x*.5,0.,1.)); float t=clamp(q.x,0.,1.),e=clamp(abs(q.y),0.,1.);
 float open=smoothstep(.16,.95,t),e4=e*e*e*e; return k*(.02+.46*open*open+.50*e4*e4*smoothstep(.1,.5,t)+.10*(1.-e*e)*open)*(.55+.75*exp(-r/240.))+vec3(1.,.42,.12)*.16*exp(-r/70.); }
`
// Four rings of nine large petals: where a petal begins and ends, and how wide its streets are
const RINGS = [[20, 88, 1.5], [54, 178, 2.1], [112, 312, 3.1], [205, 500, 4.6]], MANY = 9
const SIZE = [4.6, 6.6, 9.6, 14]
export function* cityPlan(random) {
  const petals = RINGS.map(([r0, r1, w], k) => Array.from({length: MANY}, (_, i) => ({a: (i + (k & 1) * .5) / MANY * TAU + (random() - .5) * .035, r0, r1: r1 * (1 + (random() - .5) * .07), w, k, fat: TAU / MANY / 2 * (k ? 1.12 : 1) * (1 + (random() - .5) * .08)})))
  const half = (p, t) => t <= 0 ? p.fat * .8 : t >= 1 ? 0 : p.fat * Math.pow(1 - t, .66) * (.56 + 1.12 * t) / .69
  const inside = (r, a, upTo, slack) => { if (r < SQUARE - .5) return true; for (let k = 0; k < upTo; k++) for (const p of petals[k]) { if (r > p.r1 || r < p.r0) continue; const d = Math.abs(((a - p.a) % TAU + TAU * 1.5) % TAU - Math.PI); if (d * r < half(p, (r - p.r0) / (p.r1 - p.r0)) * r - slack) return true } return false }
  const lines = [], line = (p, f, w, lum, N = 20) => { let run = []; const end = () => { if (run.length > 2) lines.push({pts: run, w, lum, k: p.k}); run = [] }
    for (let i = 0; i <= N; i++) { const [t, d] = f(i / N), r = mix(p.r0, p.r1, t), a = p.a + d; if (inside(r, a, p.k, .6)) end(); else run.push([Math.cos(a) * r, Math.sin(a) * r, r, t, half(p, t) > 1e-4 ? Math.max(-1, Math.min(1, d / half(p, t))) : 0]) } end() }
  for (const p of petals.flat()) { yield "streets"
    for (const s of [-1, 1]) line(p, t => [t, s * half(p, t)], p.w * (p.k > 2 ? .8 : 1), 1 - .17 * p.k)
    if (p.k) line(p, t => [t * .9, 0], p.w * .6, .55, 12)
    if (p.k > 1) for (const s of [-1, 1]) for (const at of [.26, .46, .64]) line(p, t => { const q = at + t * .2; return [q, s * half(p, q) * .97 * Math.pow(t, .8)] }, p.w * .38, .30, 9)
  }
  const side = (x, z) => Math.floor(x / 24) * 4096 + Math.floor(z / 24), cells = new Map(), put = (map, x, z, v) => { const c = side(x, z), l = map.get(c); l ? l.push(v) : map.set(c, [v]) }
  const free = (map, x, z, need) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of map.get(side(x + i * 24, z + j * 24)) ?? []) if (Math.hypot(q[0] - x, q[1] - z) < need + q[2]) return false; return true }
  yield "streets"; let some = 0; for (const l of lines) for (let i = 1; i < l.pts.length; i++) { if (++some % 800 === 0) yield "streets"; const a = l.pts[i - 1], b = l.pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let j = 0; j < n; j++) put(cells, mix(a[0], b[0], j / n), mix(a[1], b[1], j / n), [mix(a[0], b[0], j / n), mix(a[1], b[1], j / n), l.w]) }
  yield "streets"; const houses = [], built = new Map(); let tried = 0
  const build = (x, z, a, big) => { const d = big * (.8 + random() * .25), w = big * (.85 + random() * .4); if (Math.hypot(x, z) < SQUARE + d * .6 || !free(cells, x, z, d * .52) || !free(built, x, z, d * .5)) return; put(built, x, z, [x, z, d * .46]); houses.push({x, z, a, w, d, h: big * (.6 + random() * .55), s: random()}) }
  // round the square first, a closed row; then along every street, on both sides; then a second row behind
  for (let i = 0; i < 26; i++) { const a = (i + .5) / 26 * TAU, r = SQUARE + 5.5; build(Math.cos(a) * r, Math.sin(a) * r, a + Math.PI / 2, 6.6) }
  yield "houses"; for (const row of [0, 1]) for (const l of lines) { let gone = 0; const big = SIZE[l.k]
    for (let i = 1; i < l.pts.length; i++) { const a = l.pts[i - 1], b = l.pts[i], n = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / n, dz = (b[1] - a[1]) / n; for (; gone < n; gone += big * .5) { if (++tried % 60 === 0) yield "houses"; for (const s of [-1, 1]) { const off = l.w + big * (.56 + row * 1.02); build(a[0] + dx * gone - dz * s * off, a[1] + dz * gone + dx * s * off, Math.atan2(dz, dx), big) } } gone -= n } }
  // what is left inside the petals, courts left open here and there
  for (const p of petals.flat()) for (let i = 0; i < 190; i++) { if (++tried % 120 === 0) yield "houses"; const t = .08 + .86 * random(), d = (random() * 2 - 1) * half(p, t) * .92, r = mix(p.r0, p.r1, t), a = p.a + d; if (!inside(r, a, p.k, .5)) build(Math.cos(a) * r, Math.sin(a) * r, a + (random() < .5 ? 0 : Math.PI / 2), SIZE[p.k] * .9) }
  for (const h of houses) { if (++tried % 300 === 0) yield "houses"; const r = Math.hypot(h.x, h.z), a = Math.atan2(h.z, h.x); h.p = [0, 0, 7]; for (let k = 0; k < petals.length && h.p[2] > 6; k++) for (const p of petals[k]) { const t = (r - p.r0) / (p.r1 - p.r0); if (t < 0 || t > 1) continue; const e = Math.abs(((a - p.a) % TAU + TAU * 1.5) % TAU - Math.PI) / half(p, t); if (e < 1.05) h.p = [t, Math.min(1, e), k] } }
  return {lines, houses, leaves: petals.flat().map(p => ({...p, half: t => half(p, t)}))}
}
// The petals as surfaces. Each ring lies a little over the next one, and the inner ones are drawn first, so what they cover costs nothing
export function leafGeometry(THREE, leaves) {
  const pos = [], q = [], ix = []; for (const p of leaves) { const first = pos.length / 3; for (let i = 0; i <= 16; i++) for (let j = -4; j <= 4; j++) { const t = i / 16, a = p.a + p.half(t) * j / 4, r = mix(p.r0, p.r1, t); pos.push(Math.cos(a) * r, 3.6 - p.k * .55, Math.sin(a) * r); q.push(t, j / 4, p.k); if (i && j > -4) { const n = first + i * 9 + j + 4; ix.push(n - 10, n - 9, n - 1, n - 9, n, n - 1) } } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aLeaf", new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); return g
}
export const LEAF_V = AIR + `attribute vec3 aLeaf; varying vec3 vW,vQ; void main(){ vW=position+vec3(0.,rise(aLeaf,position.xz),0.); vQ=aLeaf; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`
export const LEAF_F = AIR + `uniform float uOpen; varying vec3 vW,vQ; void main(){ float r=length(vW.xz),lit=smoothstep(r-6.,r+36.,uOpen); if(r<22.) discard; gl_FragColor=vec4(air(vec3(.006,.005,.016)+petal(vQ,r)*lit*.8*mix(.25,1.,uFar),vW),1.); }`
export function* streets(THREE, lines) {
  const pos = [], nor = [], run = [], leaf = [], ix = []
  for (const [i, l] of lines.entries()) { if (i % 60 === 59) yield "streets"; let v = Math.abs(l.pts[0][0] * 7.3) % 97; const first = pos.length / 3
    l.pts.forEach((p, i) => { const a = l.pts[Math.max(0, i - 1)], b = l.pts[Math.min(l.pts.length - 1, i + 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / n, nz = (b[0] - a[0]) / n; if (i) v += Math.hypot(p[0] - a[0], p[1] - a[1])
      for (const s of [-1, 1]) { pos.push(p[0], 4, p[1]); nor.push(nx * s, nz * s, s); leaf.push(p[3], p[4], l.k); run.push(v, l.w, l.lum * (i && i < l.pts.length - 1 ? 1 : .12)) } if (i) { const q = first + i * 2; ix.push(q - 2, q - 1, q, q - 1, q + 1, q) } }) }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aSide", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("aRun", new THREE.Float32BufferAttribute(run, 3)); g.setAttribute("aLeaf", new THREE.Float32BufferAttribute(leaf, 3)); yield "streets"; g.setIndex(ix); return g
}
export const STREET_V = wide => AIR + /* glsl */`uniform float uHigh; attribute vec3 aSide,aRun,aLeaf; varying vec3 vW,vRun; varying float vS;
void main(){ vec3 p=position; p.xz+=aSide.xy*aRun.y*${wide}*(1.+.25*uHigh); p.y+=rise(aLeaf,position.xz)+1.5*uUp; vW=p; vRun=aRun; vS=aSide.z*${wide}; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const STREET_F = AIR + /* glsl */`uniform float uTime,uOpen,uLow; varying vec3 vW,vRun; varying float vS;
void main(){ float r=length(vW.xz),lit=smoothstep(r-6.,r+36.,uOpen); if(lit<.004) discard;
 float a=abs(vS),body=.42*(1.-smoothstep(.30,1.,a)),v=vRun.x/vRun.y; // v counts street widths
 float pool=.5+.5*cos(v*.62),run=.62+.75*pool*pool,x=(fract(v/7.)-.5)*7.,y=a-.62,spot=exp(-(x*x+y*y)*mix(26.,6.,uFar)); vec3 c=warm(r)*glow(r)*vRun.z*(body*run*mix(.30,1.,uFar)+spot*mix(1.3,.9,uFar))*(.9+.2*uLow);
 c+=warm(r)*glow(r)*vRun.z*mix(.16,1.15,uFar)*exp(-vS*vS*22.)*(.55+.6*pool);
 float way=vS>0.?1.:-1.,go=v*.16-way*uTime*.10,n=floor(go),f=fract(go)-.5,on=step(.45,h1(n+way*3.+floor(vRun.y*10.+.5))); float car=on*exp(-f*f*900.)*exp(-(a-.42)*(a-.42)*60.);
 c+=(way>0.?vec3(1.,.86,.6):vec3(1.,.22,.10))*car*3.2*smoothstep(.3,.7,vRun.z)*glow(r);
 c*=mix(1.,.62+.20*sin(r*.028-uTime*1.15),uFar); // light goes slowly outward through the streets
 gl_FragColor=vec4(air(c*lit,vW)-air(vec3(0.),vW),1.); }`
// The same streets once more above the roofs, wide and faint: light in the rain
export const MIST_F = AIR + /* glsl */`uniform float uTime,uOpen; varying vec3 vW,vRun; varying float vS;
void main(){ float r=length(vW.xz),lit=smoothstep(r-6.,r+36.,uOpen),a=clamp(1.-abs(vS)/2.9,0.,1.); vec3 c=warm(r+30.)*glow(r)*vRun.z*a*a*.14*mix(.25,1.,uFar); gl_FragColor=vec4(air(c*lit,vW)-air(vec3(0.),vW),1.); }`

export function* houseGeometry(THREE, houses) {
  const pos = [], nor = [], quad = (a, b, c, d, n) => { for (const p of d ? [a, b, c, a, c, d] : [a, b, c]) { pos.push(...p); nor.push(...n) } }, e = .5, t = 1, k = 1.42, r = .2
  quad([-e, 0, e], [e, 0, e], [e, t, e], [-e, t, e], [0, 0, 1]); quad([e, 0, -e], [-e, 0, -e], [-e, t, -e], [e, t, -e], [0, 0, -1]); quad([e, 0, e], [e, 0, -e], [e, t, -e], [e, t, e], [1, 0, 0]); quad([-e, 0, -e], [-e, 0, e], [-e, t, e], [-e, t, -e], [-1, 0, 0])
  quad([-e, t, e], [e, t, e], [r, k, 0], [-r, k, 0], [0, .76, .65]); quad([e, t, -e], [-e, t, -e], [-r, k, 0], [r, k, 0], [0, .76, -.65]); quad([e, t, e], [e, t, -e], [r, k, 0], null, [.6, .8, 0]); quad([-e, t, -e], [-e, t, e], [-r, k, 0], null, [-.6, .8, 0])
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  yield "house"; g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(houses.flatMap(h => [h.x, h.z, Math.cos(h.a), Math.sin(h.a)])), 4)); yield "houses"; g.setAttribute("aBig", new THREE.InstancedBufferAttribute(new Float32Array(houses.flatMap(h => [h.w, h.d, h.h, h.s])), 4)); yield "houses"; g.setAttribute("aLeaf", new THREE.InstancedBufferAttribute(new Float32Array(houses.flatMap(h => h.p)), 3)); g.instanceCount = houses.length; return g
}
export const HOUSE_V = AIR + /* glsl */`attribute vec4 aAt,aBig; attribute vec3 aLeaf; varying vec3 vW,vN,vP,vQ; varying vec4 vBig;
void main(){ vec3 p=position*vec3(aBig.x,aBig.z,aBig.y); vP=p; vBig=aBig; vQ=aLeaf; vec2 c=aAt.zw; vec3 w=vec3(p.x*c.x-p.z*c.y+aAt.x,p.y+rise(aLeaf,aAt.xy),p.x*c.y+p.z*c.x+aAt.y); vW=w; vN=vec3(normal.x*c.x-normal.z*c.y,normal.y,normal.x*c.y+normal.z*c.x); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`
export const HOUSE_F = AIR + /* glsl */`uniform float uOpen; varying vec3 vW,vN,vP,vQ; varying vec4 vBig;
void main(){ float r=length(vW.xz),lit=smoothstep(r-6.,r+36.,uOpen),near=max(lit,.5*(1.-smoothstep(20.,40.,r))),s=vBig.w; vec3 c,g=warm(r)*glow(r);
 if(vN.y<.1){ float up=vP.y/vBig.z; c=vec3(.020,.018,.034)+g*.62*near*mix(.30,1.,uFar)*exp(-up*2.2); vec2 q=vec2((abs(vN.y)<.1?(vP.x+vP.z):0.)*.55,vP.y*.5),i=floor(q),f=abs(q-i-.5); float win=step(.50,h2(i+floor(s*91.)))*(1.-smoothstep(.2,.27,f.x))*(1.-smoothstep(.26,.33,f.y)); c+=vec3(1.,.62,.26)*win*mix(.55,1.1,uFar)*near; }
 else { float cold=clamp(dot(vN,normalize(vec3(-.55,.6,-.6))),0.,1.),eave=1.-clamp((vP.y/vBig.z-1.)/.42,0.,1.); c=mix(vec3(.013,.014,.034),vec3(.036,.036,.082),cold)*(.65+.7*s); c+=g*.07*near*eave*eave; if(vQ.z<6.5) c+=petal(vQ,r)*lit*(.50+.60*cold+.22*s)*mix(.45,1.,uFar); c*=1.+.9*step(.93,s)*uFar; }
 gl_FragColor=vec4(air(c,vW),1.); }`

// The square. Setts lie in rings round its middle; each has its own small tilt, so a lamp's image breaks over them into a long trembling streak.
export const GROUND_V = `varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`
export const GROUND_F = AIR + /* glsl */`uniform float uTime,uNear,uDrops,uOpen,uPix,uLow,uBreath; uniform vec3 uLamp[8],uRed; varying vec3 vW;
void main(){ vec2 p=vW.xz; float r=length(p),a=atan(p.y,p.x); vec3 c=vec3(.010,.011,.026); vec3 gold=vec3(1.,.55,.17);
 if(uNear>.002&&r<60.){ float fp=distance(vW,cameraPosition)*uPix;
  float ring=r/.25,ri=floor(ring),rf=ring-ri,many=max(3.,floor(6.2832*(ri+.5)*.25/.34)),q=(a/6.2832+.5)*many+h1(ri)*.9,qi=floor(q),qf=q-qi; qi=mod(qi,many);
  float band=step(.5,abs(mod(ri,13.)-6.))<.5?1.:0.; vec2 id=vec2(ri,qi); float tone=h2(id),t1=h2(id+37.)-.5,t2=h2(id+71.)-.5;
  float gap=min(min(rf,1.-rf)*.25,min(qf,1.-qf)*.33),joint=(1.-smoothstep(.006,.022+fp*.8,gap))*clamp(.036/fp,0.,1.);
  float wet=vn(p*.19+3.)*.65+vn(p*.55)*.35,pud=smoothstep(.60,.70,wet); 
  // drops falling into it: a ring in every cell, each at its own time
  vec2 cell=p*.85,ci=floor(cell); float when=uTime*(.5+.35*h2(ci+5.))+h2(ci+2.)*7.,no=floor(when),ph=when-no; vec2 cf=cell-ci-vec2(.25+.5*h2(ci+no*3.),.25+.5*h2(ci+no*5.+9.)); float cd=length(cf),grow=.06+ph*(.08+.20*h2(ci+no*7.)),wave=(cd-grow)*42.,rip=sin(wave)*exp(-wave*wave*.10)*(1.-ph)*(1.-ph)*uDrops*step(.35,h2(ci+no*11.))*1.6; vec2 rn=cf/max(cd,.02)*rip;
  float still=mix(1.,.16,pud); vec2 tilt=vec2(t1,t2)*still+rn*mix(.30,1.,pud)+.10*vec2(vn(p*2.3+uTime*.5)-.5,vn(p*2.3-uTime*.4+40.)-.5);
  c=mix(vec3(.007,.011,.030),vec3(.016,.024,.058),tone*.8+.2*band); c=mix(c,vec3(.012,.021,.047),pud*.8); c*=1.-.72*joint*(1.-.8*pud);
  c+=vec3(.05,.08,.17)*max(0.,rip)*(.25+.75*pud);
  vec2 foot=cameraPosition.xz; float hc=cameraPosition.y; vec3 shine=vec3(0.);
  for(int i=0;i<8;i++){ vec2 L=uLamp[i].xy; float s=uLamp[i].z; vec2 b=p-L; float near=1.-smoothstep(70.,190.,dot(b,b)); if(near<=0.) continue; vec2 to=foot-L; float far=length(to); to/=max(far,.01); vec2 m=p-mix(L,foot,4.2/(4.2+hc)); float al=dot(m,to)+tilt.y*1.5,ac=dot(m,vec2(-to.y,to.x))+tilt.x*.40; 
   float w=.11+.030*abs(al); float st=.50*exp(-ac*ac/(w*w*2.))*exp(-al*al*(al<0.?.5:.030))+.10*exp(-ac*ac*1.3)*exp(-al*al*.05); shine+=s*near*(gold*st*(1.-.75*joint*(1.-pud))*(.75+.5*tone)+vec3(1.,.40,.12)*.036/(1.+dot(b,b)*.30)*(.7+.6*tone)*(1.-.6*joint)); }
  // the red one lies in the wet stone under itself
  { vec2 m=p-uRed.xy,to=normalize(foot-uRed.xy); float al=dot(m,to)-1.2+tilt.y*1.1,ac=dot(m,vec2(-to.y,to.x))+tilt.x*.5; shine+=vec3(.55,.02,.03)*uRed.z*exp(-ac*ac*2.2)*exp(-al*al*.45)*.42*(1.-.6*joint); }
  // tram rails, two tracks in long curves
  float rails=0.; for(int i=0;i<2;i++){ float R=i==0?64.:-88.,d=abs(abs(length(p-vec2(R>0.?-R+5.6:-R-7.5,i==0?-9.:14.))-abs(R))-.72); rails+=(1.-smoothstep(.035,.05+fp,d))*clamp(.09/fp,0.,1.); }
  c=mix(c,vec3(.035,.048,.085),rails*.8); c+=shine*(.95+rails*1.5)*(.9+.2*uLow);
  c*=mix(1.,.86,uBreath); }
 // from high above: the heart of the flower, lamps in a ring with their light lying inward and outward like stamens
 if(uUp>.002&&r<40.){ float ray=.5+.5*cos(a*24.+sin(r*.5)*.4),heart=exp(-r*r*.0042)*(.55+.45*ray)+.9*exp(-(r-17.5)*(r-17.5)*.12)*(.45+.55*ray)+1.1*exp(-r*r*.05); vec3 h=gold*heart*mix(.22,.85,uFar)*smoothstep(4.,40.,uOpen)*(1.-smoothstep(21.,25.,r)); c=mix(c,h+vec3(.02,.014,.02),uUp); }
 gl_FragColor=vec4(air(c,vW),1.); }`

export const RAIN_V = /* glsl */`attribute vec4 aDrop; uniform vec3 uEyeAt,uWind; uniform float uRun,uLong,uPix,uTime,uStill; varying float vA,vE,vS;
void main(){ vec3 box=vec3(34.,44.,40.),o=aDrop.xyz*box; o.y+=uRun*(.8+.4*aDrop.w); vec3 base=uEyeAt+vec3(0.,-23.5,-10.); vec3 p=mod(o-base+box*.5,box)-box*.5+base; 
 vec3 q=p+uWind*position.y*uLong; vec4 v=viewMatrix*vec4(q,1.); vec3 d=normalize((viewMatrix*vec4(uWind,0.)).xyz),s=normalize(cross(d,normalize(v.xyz))); float z=-v.z,w=max(.013,z*uPix*.85); v.xyz+=s*position.x*w; gl_Position=projectionMatrix*v;
 vE=position.x; vS=position.y; vA=clamp(.013/(z*uPix*.85),.45,1.)*smoothstep(2.,7.,z)*(1.-smoothstep(30.,45.,z)); float tw=sin(uTime*5.+aDrop.w*90.); vA*=mix(1.,.5+2.6*tw*tw*tw*tw,uStill); }`
export const RAIN_F = /* glsl */`uniform float uThick; uniform vec3 uRainTone; varying float vA,vE,vS; void main(){ float a=(1.-vE*vE)*(1.-vS*vS*.9)*vA*uThick; gl_FragColor=vec4(uRainTone*a,1.); }`

// The lamps themselves, as lights in the rain
export const LAMP_V = `attribute vec4 aLamp; varying vec2 vQ; varying float vA; uniform float uNear,uUp; void main(){ vQ=position.xy; vA=aLamp.w<0.?-aLamp.w*uUp:aLamp.w*uNear; vec4 v=viewMatrix*vec4(aLamp.xyz,1.); v.xy+=position.xy*(aLamp.w<0.?95.:1.25); gl_Position=projectionMatrix*v; }`
export const LAMP_F = `varying vec2 vQ; varying float vA; void main(){ float d=length(vQ),h=clamp(1.-d,0.,1.); gl_FragColor=vec4((vec3(1.,.78,.45)*3.2*(1.-smoothstep(.085,.13,d))+vec3(1.,.5,.17)*(h*h*h*.55+.05*h))*vA,1.); }`
