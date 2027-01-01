// The lead jellyfish.
//
// Nothing here is an X-ray. The far wall, the organs and the strands are solid and hide each other. The near wall is drawn
// last as one thick lens: it reads the finished picture behind it, bends and softens it, then adds its own lit gel.
import {createAccent, createShape, shapeGlsl} from "./hero-shape.js"
import {ARM_FRAG, ARM_VERT, ARMS, createStrands, TENT_FRAG, TENT_VERT} from "./hero-strands.js"
import {geometryUpload} from "./gpu-upload.js"
import {gelGlsl, lookGlsl} from "./hero-look.js"

function grid(THREE, along, around, closed = true) {
  const p = new Float32Array((along + 1) * (around + 1) * 3), ix = new Uint32Array(along * around * 6)
  let k = 0
  for (let i = 0; i <= along; i++) for (let j = 0; j <= around; j++) { p[k++] = i / along; p[k++] = j / around; p[k++] = 0 }
  k = 0
  for (let i = 0; i < along; i++) for (let j = 0; j < around; j++) { const a = i * (around + 1) + j, b = a + around + 1; ix[k++] = a; ix[k++] = a + 1; ix[k++] = b; ix[k++] = b; ix[k++] = a + 1; ix[k++] = b + 1 }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1))
  return g
}

const WALL_VERT = /* glsl */`
varying vec3 vP,vN,vL; varying vec2 vS; varying vec4 vW;
void main(){
  float s=position.x,a=position.y*6.28318530718; vec3 p,n,q,m; int wall=WALL;
  if(WALL==0&&s>1.){s=1.;wall=1;}
  bell(s,a,wall,p,n);
  vec4 wallHere=profile(s,2); vec4 pr=profile(max(s,.12),0); // the crown's curve, not the zero radius at its tip
  vW=vec4(wallHere.x,wallHere.y,clamp(pr.x/max(pr.z,.12),.45,1.5),0.);
  vL=p; vS=vec2(cos(a),sin(a))*max(s,1e-4);
  vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w;
}`

const WALL_FRAG = /* glsl */`
varying vec3 vP,vN,vL; varying vec2 vS; varying vec4 vW;
uniform sampler2D uBehind; uniform vec2 uPixel; uniform float uLens;
mediump vec3 behind(vec3 N,vec3 rd,float path){
  vec2 uv=gl_FragCoord.xy*uPixel; float far=length(vP-cameraPosition);
  vec3 vn=mat3(viewMatrix)*N; float scale=projectionMatrix1/far;
  vec2 bend=-vn.xy*path*.34*scale*vec2(uPixel.x/uPixel.y,1.); float blur=path*.028*scale;
  mediump vec3 c=vec3(0.); mediump float sum=0.;
  for(int i=0;i<TAPS;i++){float r=sqrt((float(i)+.5)/float(TAPS)),t=float(i)*2.399963; vec2 o=vec2(cos(t),sin(t))*r*blur*vec2(uPixel.x/uPixel.y,1.);
    c+=min(texture2D(uBehind,uv+bend+o).rgb,vec3(12.)); sum+=1.;}
  return c/sum;
}
void main(){
  vec3 rd=normalize(vP-cameraPosition),N=vN/max(length(vN),1e-4)*(WALL==1?-1.:1.); float mu=clamp(dot(-rd,N),0.,1.),h=max(vW.x,.002),R=clamp(vW.z,.45,1.5);
  float s=clamp(length(vS),1e-4,1.),a=s>2e-4?atan(vS.y,vS.x):0.; vec2 dx=dFdx(vS),dy=dFdy(vS);
  // how much gel the eye looks through: the chord of a curved shell
  float disc=R*R*mu*mu-h*(2.*R-h), grazing=smoothstep(.02,-.05,disc);
  float path=R*mu-sqrt(max(disc,0.)); path=min(mix(path,R*mu*1.7,grazing),.75);
#if WALL==1
  path=min(h/max(mu,.16),.5);
#endif
  path=max(path,h*.8);
  // pigment lies near the inner side of the wall, so it slides under the surface as the view turns
  vec3 ro=rd*uTurn; vec3 radial=vec3(vS.x,0.,vS.y)/s; vec3 No=N*uTurn; vec3 along=cross(vec3(-radial.z,0.,radial.x),No); along/=max(length(along),1e-3); if(along.y>0.)along=-along;
#if WALL==0
  vec3 q=vL+refract(ro,No,.82)*min(h*.85,.16)/max(.45,mu);
  float a2=mix(a,atan(q.z-0.,q.x),step(.02,s)),s2=clamp(s+dot(q-vL,along)/1.62,0.,1.);
#else
  float a2=a,s2=s;
#endif
  float fw=length(vec2(length(dx),length(dy)))*.8; mediump vec4 g=pigment(s2,a2,fw,fw/max(s,.03));
  float rim=smoothstep(.93,1.,s),lappet=smoothstep(.8,.97,s);
  // colours: amber gel, crimson flames, gold canals. Asleep it is rose and violet.
  mediump vec3 gel=mix(vec3(.62,.36,.68),vec3(1.,.26,.07),uWarm),flame=mix(vec3(.36,.06,.38),vec3(.72,.018,.045),uWarm),gold=mix(vec3(.8,.62,.85),vec3(1.,.66,.24),uWarm);
  mediump float out1=smoothstep(.45,1.,s2); gel=mix(gel,mix(vec3(.5,.3,.85),vec3(.86,.10,.30),uWarm),out1*.85); flame=mix(flame,mix(vec3(.28,.05,.5),vec3(.40,.012,.24),uWarm),out1);
  gel=mix(gel,mix(vec3(.55,.4,.8),vec3(1.,.44,.16),uWarm),smoothstep(.5,.0,s)*.6);
  mediump vec3 pig=mix(gel,flame,g.x*.88); pig=mix(pig,gold,g.y*.42*(1.-g.x*.5)); pig*=.82+.36*g.z;
  // the crown wears a star, so that from above it is not one plain dome
  float star=.235+.06*cos(a2*8.)+.022*cos(a2*16.),crown=smoothstep(star+.012+fw,star-.012-fw,s2),line=exp(-pow(abs((s2-star)/(.010+fw)),2.)),pip=smoothstep(.052+fw,.036-fw,s2);
  mediump vec3 wine=mix(vec3(.20,.05,.42),vec3(.42,.008,.12),uWarm); pig=mix(pig,wine*(.75+.5*g.z),crown*.82*(1.-pip)); pig=mix(pig,gold,line*.75+pip*.6); gel=mix(gel,wine,crown*.9*(1.-pip));
  mediump float dens=crown*7.*(1.-pip)+line*4.+(mix(1.1,2.7,smoothstep(.12,.6,s))+2.2*out1+g.x*11.+g.y*3.+(g.z-.5)*1.6+g.w*1.4*(.3+vW.y))*(1.+lappet*2.2)*(1.+1.3*uPale*smoothstep(.05,.4,s));
  float tau=path*dens;
  mediump vec3 T=exp(-tau*mix(vec3(.55,.75,.6),vec3(.20,1.35,.80),uWarm)); // thin gel swallows the green, so the sea seen through it turns violet and never grey
  // light: the sun straight on, the sun through the body, the sky, and the animal's own lamp
  vec3 sun=sunHere(vP),L=uSun; float nl=dot(N,L);
#if WALL==1
  nl=-nl; // the lit face of this wall is its outer one
#endif
  float reach=exp(-h*dens*.35/max(abs(nl),.25));
  mediump float front=pow(max((nl+.35)/1.35,0.),1.5),through=max(-nl,0.)*.55+.18,forwardS=pow(max(dot(rd,L)*.5+.5,0.),3.);
  mediump vec3 deep=pig*pig*1.3; // light that crossed more pigment is more saturated
  mediump vec3 col=pig*sun*front*.42+mix(pig,deep,.7)*sun*through*(.22+1.5*forwardS)*reach;
#if WALL==1
  col=deep*sun*(.10+.42*front*reach+.25*through*forwardS); // light here has already crossed the wall
#endif
  col+=pig*skyHere(N)*(WALL==1?.10:.20);
#if WALL==1
  // The quiet impossibility: between the flames the hollow opens on a night far deeper than the animal.
  mediump float open=smoothstep(.8,.5,s)*(1.-.92*g.x)*(1.-.7*g.y)*smoothstep(.12,.3,mu); mediump vec3 night=nightInside(normalize(ro+vL*.07),open);
  col*=mix(.35,1.,smoothstep(.1,.95,s)); // the hollow is lit from its mouth
#endif
  col+=mix(pig,gel,.65)*innerLight(vL)*(WALL==1?.45:.72*(1.-.45*crown*(1.-pip)));
  mediump vec3 body=col*(1.-exp(-tau*1.15));
  // the skin
  vec3 q3=vec3(vS*34.,s*9.); vec3 dent=vec3(noise3(q3),noise3(q3+7.3),noise3(q3+15.1))-.5; vec3 Ns=normalize(N+dent*.16);
  vec3 H=normalize(L-rd); float wet=pow(max(dot(Ns,H),0.),240.)*.42*(.4+.6*caustic(vP))+pow(max(dot(N,H),0.),16.)*.022, f=pow(1.-mu,3.);
#if WALL==0
  body+=sun*wet+skyHere(reflect(rd,N))*f*.4+mix(vec3(.5,.45,.9),vec3(1.,.55,.4),uWarm)*f*.3*(.3+uGlow)*carry(vP);
#endif
  // rim: a fine bright seam, and sixteen small lamps that answer the hits
  mediump float seam=smoothstep(.965,.992,s); mediump float bead=smoothstep(.13,.02,abs(sin(a*8.)))*smoothstep(.93,.985,s);
  body+=gold*seam*(.12+.5*uLife)*(.4+uGlow)*carry(vP)+vec3(1.,.72,.38)*bead*(.35+1.3*uGlow+1.6*uHits)*carry(vP);
#if WALL==1
  body=mix(body,body*.3+night,open*.85); T*=1.-open*.85;
#endif
  // on white it is drawn in ink: a dark wine edge, and a heart that light does not get through
  mediump float ink=uPale*pow(1.-mu,1.6); body=mix(body,body*vec3(.50,.16,.34)+vec3(.05,.004,.045),ink*.85); T*=mix(vec3(1.),vec3(.42,.16,.34),ink);
  float dist=distance(vP,cameraPosition); mediump vec3 keep=exp(-(uAbsorb+uHaze*.6)*dist*.8); mediump vec3 haze=seaScatter(rd)*(1.-exp(-uHaze*dist*1.25));
  body=body*keep+haze*(1.-dot(T,vec3(.333)));
#if TAPS>0
  gl_FragColor=vec4(behind(N,rd,path)*T+body,1.);
#else
  gl_FragColor=vec4(body,1.-dot(T,vec3(.4,.4,.2)));
#endif
}`

const ORGAN_VERT = /* glsl */`
attribute float part; varying vec3 vP,vN,vL; varying vec3 vC;
// four ruffled horseshoes tucked under the crown, and the stomach with its hanging mouth
vec3 organ(float u,float v){
  vec3 p,n;
  if(part<3.5){
    float a0=part*1.5707963+.7853982,t=(u-.5)*4.9,fr=sin(t*21.+part*2.+2.*sin(t*5.+part))*.5+.5;
    float rad=.16+.012*sin(t*9.+part*3.);
    vec2 c=vec2(.335,0.)+vec2(cos(t),sin(t)*1.12)*rad; c=mat2(cos(a0),sin(a0),-sin(a0),cos(a0))*c;
    float s=length(c)/1.36,a=atan(c.y,c.x); bell(s,a,1,p,n);
    float ends=sqrt(max(1.-pow(abs(u*2.-1.),6.),0.)),w=(.04+.011*fr)*ends*(1.+.2*sin(v*18.85+t*8.)); float b=v*6.2831853;
    vec2 out2=normalize(mat2(cos(a0),sin(a0),-sin(a0),cos(a0))*vec2(cos(t),sin(t)));
    return p-n*(.055)+vec3(out2.x,0.,out2.y)*cos(b)*w*1.05+n*sin(b)*w;
  }
  bell(.04,0.,1,p,n); float top=p.y-.01,a=v*6.2831853,y=u;
  float r=mix(.25,.105,smoothstep(.0,.42,y))+.075*smoothstep(.6,1.,y); r*=sqrt(clamp(y*14.,0.,1.));
  r*=1.+(.24+.22*smoothstep(.45,1.,y))*cos(a*4.)*smoothstep(.0,.1,y)+.05*sin(a*12.+y*20.)*smoothstep(.55,1.,y);
  r*=1.-.12*uSqueezeV; return vec3(cos(a)*r,top-y*(.62+.08*uSqueezeV),sin(a)*r)+vec3(uBend.x,0.,uBend.y)*y*y*.3;
}
void main(){
  float u=position.x,v=position.y,e=.004; vec3 p=organ(u,v),a=organ(min(u+e,1.),v)-organ(max(u-e,0.),v),b=organ(u,v+e)-organ(u,v-e);
  vec3 n=cross(b,a); n=dot(n,n)>1e-14?normalize(n):vec3(0.,1.,0.); if(part>3.5)n=-n; vC=vec3(u,v,part);
  vL=p; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w;
}`
const ORGAN_FRAG = /* glsl */`
varying vec3 vP,vN,vL,vC;
void main(){
  vec3 rd=normalize(vP-cameraPosition),N=normalize(vN); N*=sign(dot(-rd,N)+1e-5); float mu=clamp(dot(-rd,N),0.,1.),sac=step(3.5,vC.z);
  mediump float grain=noise3(vL*46.),fold=noise3(vL*17.);
  mediump vec3 skin=mix(mix(vec3(.75,.45,.8),vec3(1.,.36,.22),uWarm),mix(vec3(.6,.4,.75),vec3(1.,.34,.2),uWarm),sac);
  skin*=.7+.5*grain; mediump vec3 sun=sunHere(vP)*vec3(.8,.4,.2)*.5;
  float nl=dot(N,uSun); mediump vec3 c=skin*(sun*max((nl+.4)/1.4,0.)+skyHere(N)*.2);
  // they glow from within: brightest where the eye looks deepest into them
  mediump vec3 ember=mix(mix(vec3(.75,.35,.8),vec3(3.6,1.9,.72),uWarm),mix(vec3(.5,.25,.6),vec3(1.7,.34,.12),uWarm),sac);
  c=mix(c,c*vec3(.75,.35,.4),uPale); c+=ember*mix(vec3(1.),vec3(.62,.26,.30),uPale)*uGlow*carry(vP)*(.16+.8*mu*mu)*(.65+.6*fold)*mix(1.,mix(1.1,1.0,smoothstep(.1,.9,vC.x)),sac);
  gl_FragColor=vec4(seaFog(c,vP),1.);
}`

// The rim lamps answer kick and snare. hitSwell stays on through a whole chorus, so it is only a glow under the hits.
export const answer = (hits, m, dt) => { const finite = x => Number.isFinite(x) ? x : 0, hit = Math.max(finite(m.hitKick), finite(m.hitSnare) * .8); hits = finite(hits); dt = finite(dt); return hits + (Math.min(1, Math.max(hit, finite(m.hitSwell) * .1)) - hits) * dt * (hit > hits ? 14 : 4.5) }

export function create(ctx) {
  const {THREE, water, quality, renderer, post, camera, random} = ctx, detail = quality.detail, strong = quality.name === "strong"
  const shape = createShape(THREE), accent = ctx.reduced ? null : createAccent()
  const own = {uProfile: {value: shape.texture}, uFlick: {value: 0}, uFold: {value: 0}, uBend: {value: new THREE.Vector2()}, uWarm: {value: .5}, uGlow: {value: .5}, uHits: {value: 0},
    uSqueezeNow: {value: 0}, uSqueezeV: {value: 0}, uLamp: {value: new THREE.Vector3(0, .1, 0)}, uTurn: {value: new THREE.Matrix3()}, uBehind: {value: post.scene.texture}, uPixel: {value: new THREE.Vector2()}, projectionMatrix1: {value: 1}}
  const uniforms = {...water.uniforms, ...own}
  const vert = water.glsl + shapeGlsl, frag = water.glsl + lookGlsl
  const material = (v, f, more) => new THREE.ShaderMaterial({uniforms, vertexShader: v, fragmentShader: f, transparent: true, ...more})
  const taps = strong ? 9 : 0, premult = {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const wall = (n, t, side) => material(`#define WALL ${n}\n` + vert + WALL_VERT, `#define WALL ${n}\n#define TAPS ${t}\n` + "uniform float projectionMatrix1;\n" + frag + gelGlsl + WALL_FRAG, {side, ...(t ? {blending: THREE.NoBlending} : premult)})
  const root = new THREE.Group(); root.userData.lead = true
  const animal = new THREE.Group(); root.add(animal)
  const add = (geo, mat, order, parent = animal) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = order; m.frustumCulled = false; parent.add(m); return m }

  // Three finenesses of every sheet: past a few metres the finest folds are smaller than a pixel.
  const STEPS = [1, .56, .3], levels = [], swap = (mesh, forms) => { levels.push({mesh, forms}); return mesh }, sixteen = n => 16 * Math.max(3, Math.round(n / 16))
  const inner = STEPS.map(s => grid(THREE, Math.round(130 * detail * s), sixteen(320 * detail * s)))
  const outer = STEPS.map(s => { const rows = Math.round(130 * detail * s), g = grid(THREE, rows + 1, sixteen(320 * detail * s)), op = g.attributes.position.array
    for (let i = 0; i < op.length; i += 3) op[i] = op[i] * (rows + 1) / rows // one extra row closes the wall at the rim
    return g })
  const far = swap(add(inner[0], wall(1, 0, THREE.BackSide), -30), inner), near = swap(add(outer[0], wall(0, taps, THREE.FrontSide), -26), outer)

  const horseshoe = STEPS.map(s => grid(THREE, Math.round(150 * detail * s), Math.round(18 * detail * Math.max(s, .45)))), sac = STEPS.map(s => grid(THREE, Math.round(70 * detail * s), Math.round(110 * detail * s)))
  const organMat = material(vert + "uniform float uSqueezeV;\n" + ORGAN_VERT, frag + ORGAN_FRAG, {side: THREE.DoubleSide, blending: THREE.NoBlending})
  // Strands live in the open sea, not in the animal's space.
  const strands = createStrands(THREE, random, strong ? 48 : 36, ctx.reduced)
  own.uStrands = uniforms.uStrands = {value: strands.texture}; own.uStrandBase = uniforms.uStrandBase = {value: strands.base}; own.uOpen = uniforms.uOpen = {value: 1}; own.uTall = uniforms.uTall = {value: 720}
  const many = (geos, from) => { // several sheets as one thing to draw, each point knowing which sheet it is on
    const P = new Float32Array(geos.reduce((n, g) => n + g.attributes.position.array.length, 0)), I = new Uint32Array(geos.reduce((n, g) => n + g.index.array.length, 0)), part = new Float32Array(P.length / 3)
    let at = 0, to = 0
    geos.forEach((geo, k) => { const p = geo.attributes.position.array, ix = geo.index.array, first = at / 3; P.set(p, at); part.fill(from + k, first, first + p.length / 3); for (let i = 0; i < ix.length; i++) I[to++] = ix[i] + first; at += p.length })
    for (const geo of new Set(geos)) geo.dispose()
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("part", new THREE.BufferAttribute(part, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g
  }
  // Four horseshoes and the sac, parts 0 to 4: one material in one place, so one draw for the lens and one for each light.
  const organGeo = STEPS.map((_, i) => many([horseshoe[i], horseshoe[i], horseshoe[i], horseshoe[i], sac[i]], 0))
  swap(add(organGeo[0], organMat, -28), organGeo)
  const armGeo = STEPS.map(s => many(Array(ARMS).fill(grid(THREE, Math.round(620 * detail * Math.max(s, .4)), 2 * Math.round(10 * detail * s))), 0)), tentGeo = STEPS.map(s => many(Array(strands.chains - ARMS).fill(grid(THREE, Math.round(200 * detail * s), 1)), ARMS))
  const arms = swap(add(armGeo[0], material(water.glsl + ARM_VERT, frag + ARM_FRAG, {side: THREE.DoubleSide, blending: THREE.NoBlending}), -28, root), armGeo)
  const tents = swap(add(tentGeo[0], material(water.glsl + TENT_VERT, frag + TENT_FRAG, {side: THREE.DoubleSide}), -27, root), tentGeo)
  // The first picture puts its own grid on the card. Pour the other grids during
  // the approach, before a close pass or a turn can call for one all at once.
  const resident = ctx.patient && ctx.pace ? new Set() : null
  const atLevel = STEPS.map((_, i) => levels.map(({forms}) => forms[i]))
  if (resident) for (const geos of atLevel) for (const g of geos) g.index.onUpload(() => resident.add(g))
  let pictures = 0, pending = null
  const pour = want => {
    if (!pending) {
      const g = [want, 0, 1, 2].map(i => atLevel[i].find(geo => !resident.has(geo))).find(Boolean)
      if (!g) return
      pending = {g, upload: geometryUpload(ctx, g)}
    }
    const {g, upload} = pending
    upload.draw()
    if (!upload.ready) return
    resident.add(g); pending = null
  }
  // The same closed bell and strands, but with the detail of a light texel. The finer picture of
  // the light still sees the medium grid, so gills and small ripples keep their near shadows.
  if (!strong) for (const {mesh, forms} of levels) mesh.userData.shadowForm = (geometry, texel) => {
    const i = Math.max(forms.indexOf(geometry), texel >= .12 ? 2 : 1)
    if (!resident || pictures <= 1 || resident.has(forms[i])) return forms[i]
    return forms.slice(i + 1).find(g => resident.has(g)) ?? geometry
  }
  const roots = strands.info.map(() => ({p: new THREE.Vector3(), d: new THREE.Vector3(), side: new THREE.Vector3()}))
  const hold = t => strands.info.forEach((s, c) => {
    const {p, d, side} = roots[c], a = s.angle, cos = Math.cos(a), sin = Math.sin(a), b = own.uBend.value
    if (s.arm) { const top = shape.at(.04)[1]; p.set(cos * .1 + b.x * .2, top - .5, sin * .1 + b.y * .2); d.set(cos * .28, -1, sin * .28).normalize(); side.set(-sin, 0, cos) }
    else {
      const [r, y] = shape.at(.905, 1), [r0, y0] = shape.at(.84, 1), n = Math.hypot(r - r0, y - y0) || 1, f = shape.flick * .06
      p.set(cos * (r + f) + b.x * .8, y, sin * (r + f) + b.y * .8); d.set(cos * (r - r0) / n, (y - y0) / n - .6, sin * (r - r0) / n).normalize(); side.set(-sin, 0, cos)
    }
    p.applyMatrix4(animal.matrixWorld); d.transformDirection(animal.matrixWorld); side.transformDirection(animal.matrixWorld)
  })

  // The near wall reads the picture drawn so far. The scene is multisampled, so resolve it first.
  if (taps) near.onBeforeRender = () => {
    const p = renderer.properties.get(post.scene), gl = renderer.getContext(), w = post.scene.width, h = post.scene.height
    if (renderer.getRenderTarget() !== post.scene || !p.__webglMultisampledFramebuffer) return
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, p.__webglMultisampledFramebuffer); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, p.__webglFramebuffer)
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, p.__webglMultisampledFramebuffer)
  }

  const up = new THREE.Vector3(0, 1, 0), trail = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), roll = new THREE.Quaternion(), facing = new THREE.Quaternion(), pointed = new THREE.Vector3(0, 1, 0), back = new THREE.Quaternion()
  let level = 0, shown = 0
  const fit = () => { // coarser with distance, and a little slack so it never flickers between two
    const d = camera.position.distanceTo(animal.position); while (level < 2 && d > [7.5, 17][level]) level++; while (level > 0 && d < [6.8, 15.5][level - 1]) level--
    if (resident && pictures) pour(level)
    if (!resident || !pictures || atLevel[level].every(g => resident.has(g))) shown = level
    for (const {mesh, forms} of levels) mesh.geometry = forms[shown]
    pictures++
  }
  let first = true, warm = .5, glow = .4, hits = 0
  return {
    object: root,
    step(frame) {
      const {lead, life, music: m, dt, t} = frame
      if (first) { trail.copy(lead.forward); first = false }
      shape.step(lead.squeeze, life, dt, accent?.step(m.beat, m.hitKick, life, dt), lead.quick)
      animal.position.copy(lead.position); // turned on from where it pointed last, so no heading, not even straight down, can spin it
      facing.premultiply(back.setFromUnitVectors(pointed, lead.forward)).normalize(); pointed.copy(lead.forward)
      animal.quaternion.copy(facing).multiply(roll.setFromAxisAngle(up, t * .035)); animal.updateMatrixWorld()
      own.uTurn.value.setFromMatrix4(animal.matrixWorld)
      // when it turns, the crown leads and the rim follows
      trail.lerp(lead.forward, dt * 1.6).normalize(); v.copy(lead.forward).sub(trail).multiplyScalar(1.1).applyQuaternion(back.copy(animal.quaternion).invert()); own.uBend.value.set(v.x, v.z)
      warm += (Math.min(1, .12 + 1.15 * life + .2 * m.harmonic) - warm) * dt * .8
      glow += (.16 + .62 * life + .4 * m.level * (.4 + life) + .35 * m.harmonic - glow) * dt * 1.5
      hits = answer(hits, m, dt)
      own.uFlick.value = shape.flick; own.uSqueezeV.value = own.uSqueezeNow.value = shape.rimSqueeze; own.uWarm.value = warm; own.uGlow.value = glow * (1 + .22 * shape.rimSqueeze + .16 * (water.heart?.pulse || 0)); own.uHits.value = hits
      const top = shape.at(.05)[1]; own.uLamp.value.set(0, top - .12, 0)
      own.uOpen.value += (Math.min(1, .25 + life * 1.1) - own.uOpen.value) * dt * .6
      hold(t); strands.step(roots, lead, life, shape.rimSqueeze, t, dt, m.hitSnare)
      water.uniforms.uHeroGlow.value.setRGB(.8 + 1.1 * warm, .5 + .35 * warm, .95 - .6 * warm).multiplyScalar(.25 + glow * 1.1)
    },
    draw() { fit(); strands.write(roots); own.uTall.value = post.scene.height; own.uPixel.value.set(1 / post.scene.width, 1 / post.scene.height); own.projectionMatrix1.value = camera.projectionMatrix.elements[5] * .5 },
    dispose() { shape.dispose(); strands.dispose(); for (const {forms} of levels) for (const g of forms) g.dispose(); for (const x of [arms, tents, far, near]) x.material.dispose(); organMat.dispose() },
  }
}
