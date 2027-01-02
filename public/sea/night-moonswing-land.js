// The land under the moon swing: one rolling hill of combed grass, three bare trees, a fence and
// a small house. The moon is its only light, so every shadow points away from the place under the
// moon and turns when the moon swings. The shadows are drawn first into a small picture of the ground.
import {Numbers} from "./night-pieces.js"
import {HER} from "./night-her.js"
export const LAND = `
float land(vec2 p){
 float top=-64.+5.*sin(p.x*.05+.6),d=p.y-top,w=d>0.?25.:15.;
 float h=7.1*exp(-d*d/(w*w))*(.90+.10*sin(p.x*.085+1.2));
 float a=(p.y+128.)/24.,b=(p.y+215.)/40.;
 h+=9.3*exp(-a*a)*(.86+.22*sin(p.x*.045+2.))+15.*exp(-b*b)*(.80+.26*sin(p.x*.022+4.4));
 return h+(.62*sin(p.x*.13+p.y*.06)*sin(p.y*.11-p.x*.04)+.30*sin(p.x*.27-p.y*.16+1.))*(1.-smoothstep(-22.,-4.,p.y))*(1.-smoothstep(45.,62.,-p.y)*.75);
}`
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
export function landAt(x, z) {
  const s = Math.sin, top = -64 + 5 * s(x * .05 + .6), d = z - top, w = d > 0 ? 25 : 15, a = (z + 128) / 24, b = (z + 215) / 40
  return 7.1 * Math.exp(-d * d / (w * w)) * (.90 + .10 * s(x * .085 + 1.2)) + 9.3 * Math.exp(-a * a) * (.86 + .22 * s(x * .045 + 2)) + 15 * Math.exp(-b * b) * (.80 + .26 * s(x * .022 + 4.4))
    + (.62 * s(x * .13 + z * .06) * s(z * .11 - x * .04) + .30 * s(x * .27 - z * .16 + 1)) * smooth(-4, -22, z) * (1 - smooth(45, 62, -z) * .75)
}
// Where a point of the ground lies in the small picture of shadows: finer near the eye.
const MAP = `uniform float uSpan; vec2 mapOf(vec2 p){float d=max(4.,-p.y); return vec2(p.x/(6.+uSpan*d),log(d/12.)/log(8.)*2.-1.);}`
const CAST = MAP + `uniform vec3 uLight; vec3 fall(vec3 P){vec3 S=P; for(int i=0;i<4;i++){float up=max(0.,P.y-land(S.xz)); S=P+(P-uLight)*min(.9,up/max(4.,uLight.y-P.y)); } return S;}`
const LIT = MAP + `uniform sampler2D uCloth,uShade; uniform vec3 uLight; uniform float uT,uWind,uShow,uWarm,uFront,uGlowX,uLow,uIn;
// How much of the moon reaches a spot; softer toward us, where the shadows are long
float moonAt(vec2 p){vec2 u=mapOf(p)*.5+.5; float k=(1.-smoothstep(.25,.95,u.y)); vec2 e=vec2(.0016+.0048*k,.0012+.0034*k); float s=texture2D(uShade,u).r*.28;
 s+=(texture2D(uShade,u+e).r+texture2D(uShade,u-e).r+texture2D(uShade,u+vec2(e.x,-e.y)).r+texture2D(uShade,u+vec2(-e.x,e.y)).r)*.18; return 1.-min(1.,s*1.15)*(.97-.34*k);}
float gust(vec2 p){return texture2D(uCloth,p*vec2(.0085,.013)+vec2(-uWind*.020,uWind*.006)).r;}
// The silver front that comes over the hill on the release and runs down to us
float front(vec2 p){return smoothstep(uFront-9.,uFront+9.,-p.y+3.*sin(p.x*.11));}`
const GROUND = `varying vec3 vW,vN;` + LIT + `
void main(){vec2 p=vW.xz; vec3 to=cameraPosition-vW; float dist=length(to); vec3 V=to/dist,N=normalize(vN),L=normalize(uLight-vW);
 float g=gust(p),comb=smoothstep(.40,.66,g+.10*texture2D(uCloth,p*.031+uWind*.01).g);
 vec2 along=vec2(p.x*.82+p.y*.30,p.y*.95-p.x*.30)+2.2*(g-.5); float blade=texture2D(uCloth,along*vec2(.20,.040)).a,fine=texture2D(uCloth,along*vec2(.47,.085)+.3).a; float hair=(blade*.6+fine*.4-.5)*mix(2.6,1.5,smoothstep(25.,60.,dist));
 float graze=1.-clamp(dot(N,V),0.,1.),rim=pow(max(graze,0.),3.5); vec2 a=normalize(p-cameraPosition.xz),b=normalize(uLight.xz-cameraPosition.xz); float path=exp(-pow(abs((a.x-b.x)*3.4),2.));
 float hill=(1.-smoothstep(-58.,-16.,p.y)),far=smoothstep(72.,110.,-p.y),lit=uShow*front(p),moon=mix(1.,moonAt(p),1.-far);
 float face=clamp(dot(N,L)*1.15+.30,0.,1.);
 vec3 ivory=mix(vec3(.60,.70,.86),vec3(.90,.70,.46),uWarm);
 vec3 c=vec3(.0042,.0085,.024)+vec3(.014,.030,.076)*(.25+.75*hill)*(.55+.55*comb)*(1.+.5*hair);
 float quiet=exp(-pow(abs((p.x-uGlowX)*.055),2.))*(1.-.7*uShow); c+=vec3(.074,.092,.134)*quiet*hill*(.35+.9*rim+.5*comb*rim)*(1.+.7*hair);
 c*=mix(1.,.30+.70*moon,uShow);
 c+=ivory*lit*moon*(.030+.34*face*hill+.30*rim*hill)*(.72+.50*comb)*(.58+.42*path)*(1.+.8*hair)*mix(.20,1.,hill);
 vec3 air=mix(vec3(.030,.060,.140),vec3(.040,.074,.155),uShow*.8); c=mix(c,air+ivory*.10*path*uShow,(1.-exp(-pow(max(0.,dist-66.)*.0072,1.1)))*.96);
 gl_FragColor=vec4(c*uIn,uIn);}`
const BLADE_VERT = `attribute vec4 aRoot; attribute vec3 aKind; uniform float uPix; varying vec3 vC; varying float vU;` + LAND + LIT + `
void main(){vec2 r=aRoot.xy; float y=land(r),d=-r.y,t=position.y; vec3 R=vec3(r.x,y-.06,r.y); float g=gust(r),sway=(g-.42)*1.9+.10*sin(uT*1.7+aRoot.z*6.3+r.x*.7);
 float h=aRoot.w; vec3 P=R+vec3((sway+aKind.x*.45)*h*t*t*.75,h*t*(1.-.18*abs(sway)*t),aKind.y*h*t*t*.3); float px=uPix*d/60.; P.x+=position.x*max(.026*(1.-t*.75),px*.62);
 float moon=moonAt(r),hill=smoothstep(16.,56.,d),lit=uShow*front(r); vec2 a=normalize(r-cameraPosition.xz),b=normalize(uLight.xz-cameraPosition.xz); float path=exp(-pow(abs((a.x-b.x)*3.4),2.)),comb=smoothstep(.40,.66,g);
 vec3 ivory=mix(vec3(.60,.70,.86),vec3(.90,.70,.46),uWarm); float quiet=exp(-pow(abs((r.x-uGlowX)*.055),2.))*(1.-.7*uShow);
 vC=vec3(.0048,.0105,.029)+vec3(.012,.026,.066)*hill+vec3(.074,.092,.134)*quiet*hill*(.25+.75*t)*(.45+.6*comb); vC+=ivory*lit*moon*(.25+.75*t)*(.02+.36*hill)*(.55+.55*comb)*(.55+.45*path)*(.55+.9*aKind.z); vU=t;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`
// Trees, fence and house are made of straight pieces that always turn their flat side to whoever looks: the eye, or the moon.
const PIECE = `attribute vec4 aA,aB; attribute vec3 aC; uniform float uPix,uT,uWind;
vec3 swayed(vec3 P,float k){return P+vec3(1.,0.,.3)*k*(.020*sin(uT*1.1+P.y*.35+P.x)+.012*sin(uT*2.3+P.x*2.1));}`
const WOOD_VERT = PIECE + `varying float vSide,vUp; varying vec2 vDir2; uniform vec3 uLight; varying vec3 vP; varying float vThin,vWide;
void main(){vec3 A=swayed(aA.xyz,aC.z),B=swayed(aB.xyz,aC.z),P=mix(A,B,aC.x),t=normalize(B-A),e=normalize(cameraPosition-P),s=normalize(cross(t,e)); if(s.y<0.)s=-s; float r=mix(aA.w,aB.w,aC.x),d=distance(P,cameraPosition),m=uPix*d/60.*.62; vThin=clamp(r/m,.30,1.); r=max(r,m);
 vWide=smoothstep(.3,1.,r); P+=s*aC.y*r+t*(aC.x*2.-1.)*min(r,.08)*.8; vSide=aC.y; vUp=s.y; vDir2=s.xy; vP=P; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`
const WOOD = `varying float vSide,vUp,vThin,vWide; varying vec2 vDir2; varying vec3 vP; uniform vec3 uLight; uniform float uShow,uWarm,uIn;
void main(){vec2 to=normalize((uLight-vP).xy*vec2(1.,1.)); float toward=dot(vDir2,to)*vSide,e=smoothstep(mix(.15,.90,vWide),1.,toward); vec3 ivory=mix(vec3(.56,.66,.82),vec3(.90,.68,.43),uWarm);
 float far=smoothstep(60.,110.,-vP.z); vec3 c=mix(vec3(.0035,.0065,.018),vec3(.016,.034,.086),far)+ivory*e*(.030+.36*uShow)*(1.-.5*far)*(1.-.35*vWide); gl_FragColor=vec4(c,vThin*uIn);}`
const WOOD_SHADE = PIECE + LAND + CAST + `void main(){vec3 A=aA.xyz,B=aB.xyz,a=fall(A),b=fall(B),P=mix(a,b,aC.x); vec2 t=b.xz-a.xz; if(dot(t,t)<1e-4)t=vec2(1.,0.); t=normalize(t); float r=max(mix(aA.w,aB.w,aC.x)*1.25,.075); P.xz+=vec2(-t.y,t.x)*aC.y*r; gl_Position=vec4(mapOf(P.xz),0.,1.);}`
const CHILD_FALL = LAND + CAST.replaceAll("uLight.y-P.y", "uLight.y+34.-P.y").replace("(P-uLight)", "(P-uLight-vec3(0.,34.,0.))") + `uniform vec3 uPlace; uniform float uRoll,uPlane,uSize,uEye; varying vec2 vP; void main(){vP=position.xy*1.9+vec2(0.,.75); vec2 p=vP*uSize; float c=cos(uRoll),s=sin(uRoll); p=vec2(c*p.x-s*p.y,s*p.x+c*p.y)+uPlace.xy; gl_Position=vec4(mapOf(fall(vec3(p.x,p.y+uEye,uPlane)).xz),0.,1.);}`

export function* createLand({THREE, scene, u, random, detail, childShade, kept = []}) {
  const made = [], keep = x => (made.push(x), kept.push(x), x)
  const mat = (vertexShader, fragmentShader, more) => keep(new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, ...more}))
  const mesh = (g, m, to = scene, order = 0) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; to.add(x); return x }
  // the ground
  const nx = Math.round(110 * Math.sqrt(detail)), nz = Math.round(170 * Math.sqrt(detail)), v = new Numbers(), ix = new Numbers()
  for (let j = 0; j <= nz; j++) { const z = -5 - 255 * Math.pow(j / nz, 1.35), span = 10 - z * .95; for (let i = 0; i <= nx; i++) v.push((i / nx * 2 - 1) * span, 0, z); if (j % 8 === 7) yield "ground" }
  for (let j = 0; j < nz; j++) { for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, a + 1, b, a + 1, b + 1, b) } if (j % 8 === 7) yield "ground" }
  const ground = keep(new THREE.BufferGeometry()); ground.setAttribute("position", new THREE.BufferAttribute(yield* v.array(), 3)); yield "ground"; ground.setIndex(new THREE.BufferAttribute(yield* ix.array(v.length > 196605 ? Uint32Array : Uint16Array), 1)); yield "ground"
  const groundMesh = mesh(ground, mat(LAND + `varying vec3 vW,vN; void main(){vec3 p=position; p.y=land(p.xz); float e=.35; vN=normalize(vec3(land(p.xz-vec2(e,0.))-land(p.xz+vec2(e,0.)),2.*e,land(p.xz-vec2(0.,e))-land(p.xz+vec2(0.,e)))); vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, GROUND, {side: THREE.DoubleSide}), scene, -5)
  // blades, most of them along the crest where they stand against the sky
  const count = Math.round(15000 * detail), root = new Float32Array(count * 4), kind = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) { const crest = random() < .45, d = crest ? 55 + random() * 13 : 17 + 42 * Math.pow(random(), .75), x = (random() * 2 - 1) * (4 + d * .9) * (random() < .6 ? .34 : 1); root.set([x, -d, random(), (.30 + .55 * random()) * (.45 + .55 * smooth(15, 55, d)) * (random() < .06 ? 1.6 : 1)], i * 4); kind.set([random() * 2 - 1, random() * 2 - 1, random()], i * 3); if (i % 512 === 511) yield "blades" }
  const blades = keep(new THREE.InstancedBufferGeometry()); blades.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -.8, .55, 0, .8, .55, 0, 0, 1, 0], 3)); blades.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4])
  blades.setAttribute("aRoot", new THREE.InstancedBufferAttribute(root, 4)); blades.setAttribute("aKind", new THREE.InstancedBufferAttribute(kind, 3)); blades.instanceCount = count
  const bladeMesh = mesh(blades, mat(BLADE_VERT, `varying vec3 vC; varying float vU; uniform float uIn; void main(){gl_FragColor=vec4(vC*uIn,uIn);}`, {side: THREE.DoubleSide}), scene, -4); yield "blades"
  // straight pieces
  const A = new Numbers(), B = new Numbers(), C = new Numbers(), id = new Numbers(); let grown = 0
  const piece = (a, b, ra, rb, sway = 0) => { const k = A.length / 4; for (const [e, s] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { A.push(...a, ra); B.push(...b, rb); C.push(e, s, sway) } id.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
  const tree = function* (x, z, tall, lean) {
    const turn = (d, much, up, side = 0) => { const q = [d[0] + side + (random() * 2 - 1) * much * .8, d[1] + up, d[2] + (random() * 2 - 1) * much * .8], l = Math.hypot(...q); return q.map(c => c / l) }
    const grow = function* (p, d, len, r, depth) { // each limb bends in three pieces, then divides
      if (++grown % 24 === 0) yield "trees"; let at = p, dir = d
      for (let i = 0; i < 3; i++) { const to = [0, 1, 2].map(k => at[k] + dir[k] * len / 3); piece(at, to, r * (1 - i * .13), r * (1 - (i + 1) * .13), (6 - depth) * .5); at = to; dir = turn(dir, .16, .05); if (depth < 5 && depth > 0 && i < 2 && random() < .55) yield* grow(at, turn(dir, .95, .10), len * .52, r * .42, depth - 2) }
      if (depth <= 0) return
      const n = depth > 4 ? 3 : 2; for (let i = 0; i < n; i++) yield* grow(at, turn(dir, .55, .04 - .05 * (5 - depth), n > 1 ? (i / (n - 1) * 2 - 1) * (.72 - .06 * (5 - depth)) : 0), len * (.58 + .32 * random()), r * .61 * (.72 + .28 * random()), depth - 1)
    }
    yield* grow([x, landAt(x, z) - .3, z], [lean, 1, 0], tall * .25, tall * .026, 5)
  }
  yield* tree(-10.2, -55, 11, .20); yield* tree(11.6, -57, 7.6, -.22); yield* tree(-5.3, -66, 5.2, .12); if (detail) { yield* tree(-27, -60, 9, .1); yield* tree(31, -58, 11, -.1) } yield "trees"
  // a fence that climbs the hill to the house
  let last = null; for (let i = 0; i < 34; i++) { const s = i / 33, x = -27 + s * 33.5, z = -35 - 25 * Math.pow(s, 1.1) + 1.2 * Math.sin(s * 8), y = landAt(x, z), tilt = (random() - .5) * .16, top = [x + tilt, y + 1.15 + random() * .15, z]; piece([x, y - .2, z], top, .06, .05); const wire = [[x + tilt * .8, y + .98, z], [x + tilt * .4, y + .55, z]]; if (last) for (let k = 0; k < wire.length; k++) piece(last[k], wire[k], .028, .028); last = wire; if (i % 8 === 7) yield "fence" }
  const hx = 7.4, hz = -62.5, hy = landAt(hx, hz) - .2; piece([hx, hy, hz], [hx, hy + 2.5, hz], 1.75, 1.75); piece([hx, hy + 2.35, hz], [hx, hy + 4.1, hz], 2.15, .25); piece([hx + .95, hy + 2.5, hz], [hx + .95, hy + 4.3, hz], .2, .2)
  // tall tufts here and there: each has its own long shadow
  for (let i = 0; i < 34; i++) { const d = 42 + 20 * random(), x = (random() * 2 - 1) * (2 + d * (i < 60 ? .24 : .8)), y = landAt(x, -d); for (let k = 0; k < 4; k++) { const a = (k - 1.5) * .20 + (random() - .5) * .12, h = .5 + random() * .5; piece([x + a * .3, y - .1, -d], [x + a * h + .08, y + h * .6, -d], .028, .022, 3); piece([x + a * h + .08, y + h * .6, -d], [x + a * h * 2.1 + .2, y + h, -d], .022, .008, 5) } if (i % 8 === 7) yield "tufts" }
  const wood = keep(new THREE.BufferGeometry()); wood.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(A.length / 4 * 3), 3)); wood.setAttribute("aA", new THREE.BufferAttribute(yield* A.array(), 4)); yield "wood"; wood.setAttribute("aB", new THREE.BufferAttribute(yield* B.array(), 4)); yield "wood"; wood.setAttribute("aC", new THREE.BufferAttribute(yield* C.array(), 3)); yield "wood"; wood.setIndex(new THREE.BufferAttribute(yield* id.array(A.length > 262140 ? Uint32Array : Uint16Array), 1)); yield "wood"
  const woodMesh = mesh(wood, mat(WOOD_VERT, WOOD, {side: THREE.DoubleSide, transparent: true}), scene, -3); yield "wood"
  // the picture of the shadows, seen straight down
  const shade = keep(new THREE.WebGLRenderTarget(768, 768, {depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter})), under = new THREE.Scene()
  const most = {side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}
  mesh(wood, mat(WOOD_SHADE, `void main(){gl_FragColor=vec4(1.);}`, most), under); yield "shade"
  mesh(keep(new THREE.PlaneGeometry(2, 2, 8, 8)), mat(CHILD_FALL, childShade, most), under); yield "shade"
  u.uShade.value = shade.texture
  const gate = mesh(keep(yield* gateGeometry(THREE, random)), mat(GATE_VERT, GATE, {alphaToCoverage: true, side: THREE.DoubleSide}), scene, 1); yield "gate"
  return {shade, under, gate, parts: [groundMesh, bladeMesh, woodMesh], dispose() { for (const m of made) m.dispose() }}
}

// The place from outside: a great pale crescent standing in the dark, its lower horn coming down
// to a gate of pale stone with a lamp in the arch, a thin empty swing hanging in its bow, and a
// low rocky mound under it all. One draw, one program; her light falls on what she passes.
const GATE_VERT = `attribute float aKind; attribute float aSway; attribute vec2 aLocal; uniform float uT; varying vec3 vP,vN; varying float vK; varying vec2 vL;
void main(){vec3 p=position; p.x+=sin(uT*.45)*.20*aSway; p.y+=cos(uT*.45)*.06*aSway; vP=p; vN=normal; vK=aKind; vL=aLocal; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const GATE = `varying vec3 vP,vN; varying float vK; varying vec2 vL; uniform sampler2D uCloth; uniform float uT,uShow,uWarm,uLow;` + HER + `
void main(){vec3 N=normalize(vN); if(!gl_FrontFacing)N=-N; vec3 V=normalize(cameraPosition-vP);
 vec4 cloth=texture2D(uCloth,vP.xy*.045+vP.z*.013); vec4 grain=texture2D(uCloth,vP.zy*.11+.37);
 vec3 ivory=mix(vec3(.72,.74,.80),vec3(1.02,.86,.62),uWarm);
 vec3 base=vK<.5?ivory*(.62+.55*cloth.r)*mix(.55,1.12,uShow):vK<1.5?mix(vec3(.30,.34,.42),vec3(.52,.50,.46),cloth.g)*(.75+.35*vL.x):vK<2.5?vec3(.10,.09,.10):vK<3.5?vec3(1.25,.78,.38):mix(vec3(.05,.07,.11),vec3(.16,.17,.20),cloth.r);
 if(vK<.5)base*=1.-.38*smoothstep(.58,.78,cloth.b); // the dark seas of the crescent, as on the moon inside
 vec3 lampAt=vec3(0.,12.85,13.55); vec3 toLamp=lampAt-vP; float lampD=length(toLamp);
 float lamp=max(0.,dot(N,toLamp/max(lampD,.01)))*14./(4.+lampD*lampD);
 float sky=.30+.34*max(N.y,0.)+.22*max(dot(N,normalize(vec3(.45,.25,.86))),0.);
 float rim=pow(1.-max(dot(N,V),0.),3.);
 vec3 c=base*(sky+.55*uShow*max(dot(N,normalize(vec3(-.3,-.75,.55))),0.))+base*lamp*vec3(1.,.72,.42)+ivory*rim*(.10+.30*uShow)+base*her(vP,N)*1.6;
 float a=1.;
 if(vK>2.5&&vK<3.5){float r=length(vL); a=r<1.1?pow(max(0.,1.-r),1.6)*.85:1.; c*=1.5+.5*uLow; if(a<.01)discard;}
 if(vK>3.5){a=1.-smoothstep(.72,1.,vL.x); if(a<.02)discard;}
 gl_FragColor=vec4(c,a);}`

function* gateGeometry(THREE, random) {
  const P = [], N = [], K = [], L = [], S = [], I = []
  const vert = (p, n, k, l = [0, 0], s = 0) => { P.push(...p); N.push(...n); K.push(k); L.push(...l); S.push(s); return P.length / 3 - 1 }
  const tri = (a, b, c) => I.push(a, b, c)
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d) }
  const sub = (a, b) => a.map((x, i) => x - b[i]), add = (a, b) => a.map((x, i) => x + b[i]), mul = (a, s) => a.map(x => x * s)
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l) }
  // a straight piece between two places, tapering, with a sway weight at each end
  const rod = (a, b, ra, rb, kind, sa = 0, sb = 0, seg = 8) => {
    const axis = norm(sub(b, a)), u = norm(cross(axis, Math.abs(axis[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = cross(axis, u), ring = []
    for (const [p, r, s] of [[a, ra, sa], [b, rb, sb]]) { const row = []; for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI * 2, n = add(mul(u, Math.cos(t)), mul(v, Math.sin(t))); row.push(vert(add(p, mul(n, r)), n, kind, [0, 0], s)) } ring.push(row) }
    for (let i = 0; i < seg; i++) quad(ring[0][i], ring[1][i], ring[1][i + 1], ring[0][i + 1])
  }
  const box = (c, axes, half, kind, local = [0, 0], sway = 0) => {
    for (let f = 0; f < 6; f++) { const ax = f >> 1, sign = f % 2 ? 1 : -1, o = [0, 1, 2].filter(i => i !== ax), n = mul(axes[ax], sign), row = []
      for (const [s1, s2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { let p = add(c, mul(axes[ax], sign * half[ax])); p = add(p, mul(axes[o[0]], s1 * half[o[0]])); p = add(p, mul(axes[o[1]], s2 * half[o[1]])); row.push(vert(p, n, kind, local, sway)) }
      if (sign > 0) quad(row[0], row[1], row[2], row[3]); else quad(row[3], row[2], row[1], row[0]) }
  }
  const ball = (c, r, kind, scale = [1, 1, 1], local = [2, 0]) => {
    const seg = 12, rings = 9, rows = []
    for (let j = 0; j <= rings; j++) { const ph = j / rings * Math.PI, row = []; for (let i = 0; i <= seg; i++) { const th = i / seg * Math.PI * 2, n = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)]
      row.push(vert([c[0] + n[0] * r * scale[0], c[1] + n[1] * r * scale[1], c[2] + n[2] * r * scale[2]], norm([n[0] / scale[0], n[1] / scale[1], n[2] / scale[2]]), kind, local)) } rows.push(row) }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) quad(rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1])
  }
  const glow = (c, r) => { const mid = vert(c, [0, 0, 1], 3, [0, 0]), ring = []; for (let i = 0; i <= 24; i++) { const t = i / 24 * Math.PI * 2; ring.push(vert([c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r, c[2]], [0, 0, 1], 3, [Math.cos(t), Math.sin(t)])) }
    for (let i = 0; i < 24; i++) tri(mid, ring[i], ring[i + 1]) }
  // the crescent: a tapering tube on a great arc, lower horn at the gate, upper horn pointed
  const C = [-4.5, 21, 11], R = 16, arc = s => { const a = (-55 - 180 * s) * Math.PI / 180; return [C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R, C[2]] }
  const thick = s => (1.45 + 2.05 * Math.sin(Math.PI * Math.pow(s, .82))) * (1 - .58 * smooth(.72, 1, s))
  const along = 92, round = 16, rows = []
  for (let j = 0; j <= along; j++) { const s = j / along, a = (-55 - 180 * s) * Math.PI / 180, c = arc(s), r = thick(s), row = []
    for (let i = 0; i <= round; i++) { const t = i / round * Math.PI * 2, n = [Math.cos(a) * Math.cos(t), Math.sin(a) * Math.cos(t), Math.sin(t)]
      row.push(vert([c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r * .82], norm([n[0], n[1], n[2] / .82]), 0, [s, 0])) }
    rows.push(row); if (j % 24 === 23) yield "crescent" }
  for (let j = 0; j < along; j++) for (let i = 0; i < round; i++) quad(rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1])
  yield "crescent"
  // lanterns hung along its inner bow, so its roundness shows from far off
  for (const s of [.30, .55, .80]) { const c = arc(s), inward = norm(sub(C, c)), at = add(add(c, mul(inward, thick(s) * .92)), [0, 0, 1.6]), hang = add(at, [0, -1.35, .55])
    rod(at, hang, .035, .035, 2); ball(hang, .24, 3); glow(add(hang, [0, 0, .16]), 1.15) }
  yield "lanterns"
  // the stone gate under the lower horn: two pillars, an arch of stones, a lamp in the arch
  for (const side of [-1, 1]) { box([side * 3.45, 6.5, 11], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [.85, 4.5, 1.85], 1, [side > 0 ? .6 : .2, 0])
    box([side * 3.45, 11.15, 11], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [1.05, .35, 2.0], 1, [.45, 0]); box([side * 3.45, 2.35, 11], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [1.1, .45, 2.05], 1, [.3, 0]) }
  for (let i = 0; i < 9; i++) { const a = (15 + i * 18.75) * Math.PI / 180, radial = [Math.cos(a), Math.sin(a), 0], tangent = [-Math.sin(a), Math.cos(a), 0]
    box([Math.cos(a) * 3.55, 11 + Math.sin(a) * 3.55, 11], [tangent, radial, [0, 0, 1]], [.98, .62, 1.85], 1, [i % 2 ? .75 : .25, 0]) }
  rod([0, 14.35, 12.85], [0, 13.6, 13.55], .07, .07, 2); rod([0, 13.62, 13.55], [0, 13.28, 13.55], .12, .5, 2); ball([0, 12.85, 13.55], .36, 3); glow([0, 12.85, 13.72], 2.5)
  yield "gate"
  // the thin empty swing in the bow, over the gate
  rod([-17.5, 20.3, 11], [-2.2, 15.75, 11], .04, .04, 2, 0, 1, 6); rod([-13.7, 34.1, 11], [0.2, 15.75, 11], .04, .04, 2, 0, 1, 6)
  box([-1, 15.6, 11], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [1.3, .09, .38], 2, [0, 0], 1)
  yield "swing"
  // the low rocky mound it stands on, fading at its edge
  const seg = 56, rings = 6, mound = []
  for (let j = 0; j <= rings; j++) { const q = j / rings, row = []; for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI * 2, wob = 1 + .10 * Math.sin(t * 5 + 1.7) + .06 * Math.sin(t * 11)
    const x = -4 + Math.cos(t) * 15 * q * wob, z = 11 + Math.sin(t) * 6.5 * q * wob, y = 2.7 * Math.pow(Math.max(0, 1 - q * q), 1.15) - .6 + .22 * Math.sin(t * 7 + q * 9) * q
    row.push(vert([x, y, z], norm([-Math.cos(t) * q * .55, 1, -Math.sin(t) * q * .8]), 4, [q, 0])) } mound.push(row) }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) quad(mound[j][i], mound[j + 1][i], mound[j + 1][i + 1], mound[j][i + 1])
  for (let i = 0; i < 14; i++) { const x = -17 + random() * 25, z = 6.5 + random() * 9; if (Math.abs(x) < 5.5 && z > 8) continue
    ball([x, .4 + random() * 1.1, z], .7 + random() * 1.5, 4, [1.25, .55, 1], [.45, 0]) }
  yield "mound"
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3))
  g.setAttribute("aKind", new THREE.Float32BufferAttribute(K, 1)); g.setAttribute("aLocal", new THREE.Float32BufferAttribute(L, 2)); g.setAttribute("aSway", new THREE.Float32BufferAttribute(S, 1))
  g.setIndex(I); return g
}
