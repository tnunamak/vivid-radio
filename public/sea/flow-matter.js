// Matter that flows: one body of luminous stuff, folded by a slow current, with its own shade inside it.
//
// The body lives in a box. Its thickness and how much light reaches each place are kept in one flat picture of many slices (the store),
// for two moments at once: this half second and the next. So a reader needs one look for a body that never stops moving, and the store
// is painted a few lines with each picture. Nothing here remembers anything but the last moment: the same time gives the same body.
//
//   fold   the next moment, a few lines at a time: every place asks where the current brought it from, and how deep it lies in shade
//   march  a small picture of the body from the lens, front to back, stopping at whatever solid stands in it
export const SPAN = .5 // seconds between two moments
const TAU = Math.PI * 2, mod = (a, n) => ((a % n) + n) % n

/** Sums for the two small blocks of noise, both endless in every direction. flow: a current that neither gathers nor thins, and a slow
 * unevenness for the dark lanes. lumps: heaps upon heaps, which is what stuff poured into stuff looks like. */
export function flowNoise(seed, n = 32) {
  let s = seed >>> 0; const random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const flow = new Float32Array(n * n * n * 4), lumps = new Uint8Array(n * n * n * 2), waves = []
  while (waves.length < 26) { const k = [0, 0, 0].map(() => Math.round(random() * 6 - 3)), l = Math.hypot(...k); if (l < 1 || l > 3.4) continue
    const a = [0, 0, 0].map(() => random() * 2 - 1), c = [k[1] * a[2] - k[2] * a[1], k[2] * a[0] - k[0] * a[2], k[0] * a[1] - k[1] * a[0]].map(x => x / l ** 1.9) // across k: a wave that only slides
    waves.push([...k, ...c, (random() * 2 - 1) / l, random() * TAU]) }
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) for (const [a, b, c, u, v, w, e, p] of waves) {
    const f = Math.cos((a * x + b * y + c * z) / n * TAU + p); flow[o] += u * f; flow[o + 1] += v * f; flow[o + 2] += w * f; flow[o + 3] += e * f }
  const bytes = new Uint8Array(flow.length), most = [1e-6, 1e-6]; flow.forEach((x, i) => { const k = i % 4 === 3 ? 1 : 0; most[k] = Math.max(most[k], Math.abs(x)) }); flow.forEach((x, i) => { bytes[i] = Math.round(127.5 + 127.5 * x / most[i % 4 === 3 ? 1 : 0]) })
  const heap = cells => { const at = Array.from({length: cells ** 3}, () => [random(), random(), random()])
    return (x, y, z) => { const p = [x, y, z].map(v => v / n * cells), i = p.map(Math.floor); let d = 9
      for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const q = at[(mod(i[2] + c, cells) * cells + mod(i[1] + b, cells)) * cells + mod(i[0] + a, cells)]; d = Math.min(d, (i[0] + a + q[0] - p[0]) ** 2 + (i[1] + b + q[1] - p[1]) ** 2 + (i[2] + c + q[2] - p[2]) ** 2) }
      return 1 - Math.min(1, d) } } // the square of the distance: round tops and sharp valleys
  const big = heap(4), small = heap(8)
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 2) { lumps[o] = Math.round(255 * big(x, y, z)); lumps[o + 1] = Math.round(255 * small(x, y, z)) }
  return {flow: bytes, lumps}
}

const VERT = "void main(){gl_Position=vec4(position.xy,0.,1.);}"
const store = ({x, y, z, across}) => `
const vec3 N=vec3(${x}.,${y}.,${z}.); const float ACROSS=${across}.; const vec2 SHEET=vec2(${x * across}.,${y * Math.ceil(z / across)}.);
uniform highp sampler2D uStore;
vec4 stored(highp vec3 p){ highp vec3 q=(p*.5+.5)*N; q.xy=clamp(q.xy,vec2(.5),N.xy-.5); highp float s=clamp(q.z-.5,0.,N.z-1.001),i=floor(s);
 highp vec2 a=vec2(mod(i,ACROSS),floor(i/ACROSS)),b=vec2(mod(i+1.,ACROSS),floor((i+1.)/ACROSS));
 return mix(textureLod(uStore,(a*N.xy+q.xy)/SHEET,0.),textureLod(uStore,(b*N.xy+q.xy)/SHEET,0.),s-i);}
`
// p is in the box, -1 to 1 each way. HALF turns it into lengths of about 40 m, in which currents and heaps are round.
const FOLD = size => `precision highp float; precision highp sampler3D;
uniform sampler3D uFlow,uLumps; uniform vec3 uHalf,uSun,uHeart; uniform vec4 uBalls[7]; uniform float uT,uSwell,uOpen,uGlow; uniform vec2 uAge,uAgeShare;
${store(size)}
float within(vec3 q){ vec3 e=abs(q)/uHalf; return 1.-smoothstep(.55,.98,max(e.x,max(e.y,e.z))); } // the current dies out before the box does, so nothing is ever cut by a wall
vec3 current(vec3 q,float t){ return ((textureLod(uFlow,q*.115+vec3(0.,t*.0035,0.),0.).xyz*2.-1.)*.5+(textureLod(uFlow,q*.27+vec3(.37,.11,t*-.006),0.).zxy*2.-1.)*.5)*within(q); }
vec3 born(vec3 q,float age){ float h=age/8.; for(int i=0;i<8;i++) q-=current(q,uT-h*float(i))*h; return q; }
vec2 body(vec3 q){ float f=0.; for(int i=0;i<7;i++){ vec3 d=(q-uBalls[i].xyz)*vec3(1.,1.15,1.); f+=exp(-dot(d,d)/(uBalls[i].w*uBalls[i].w)); }
 vec2 a=textureLod(uLumps,q*.25,0.).xy; float b=textureLod(uLumps,q*.55+.3,0.).x,lane=textureLod(uFlow,q*.30+.6,0.).w*2.-1.;
 return vec2(min(f,1.25)*.95-.70+uSwell*.14+(a.x-.60)*1.15+(1.-smoothstep(0.,.5,abs(textureLod(uFlow,q*.24+.2,0.).w*2.-1.))-.4)*.42+(b-.62)*.26, lane); }
void main(){ vec2 at=floor(gl_FragCoord.xy); vec2 tile=floor(at/N.xy); vec3 c=vec3(at-tile*N.xy,tile.x+tile.y*ACROSS)+.5,p=c/N*2.-1.; if(c.z>N.z){gl_FragColor=vec4(0.);return;}
 vec3 q=p*uHalf; vec4 was=stored(p);
 // The great moment: a hollow opens inside, and the stuff that was there moves outward and lies closer there.
 vec3 o=q-uHeart; float r=length(o),way=.35+1.3*textureLod(uFlow,normalize(o)*.23+.5,0.).w,a=uOpen*way; float in_=max(r-a*exp(-max(r-a,0.)*1.5),0.); vec3 e=uHeart+o*(in_/max(r,1e-3));
 vec2 one=body(born(e,uAge.x)),two=body(born(e,uAge.y)),f=one*uAgeShare.x+two*uAgeShare.y; f/=length(uAgeShare)*.55+.45;
 f.x-=smoothstep(a+.12,a-.05,r)*step(.01,uOpen)*1.2;
 vec3 edge=abs(p); f.x-=1.6*smoothstep(.72,1.,max(edge.x,max(edge.y,edge.z)));
 // How much stuff lies between here and the light, out of the moment before: looks that grow longer.
 float deep=0.,step_=.06; vec3 s=p; for(int i=0;i<7;i++){ s+=uSun/uHalf*step_; if(max(abs(s.x),max(abs(s.y),abs(s.z)))>1.)break; deep+=smoothstep(.46,.66,stored(s).z)*step_; step_*=1.42; }
 // Its form: bright where it turns to the light, dark in the gaps between two heaps.
 float here=was.z,turned=clamp(.42+(here-stored(p+uSun/uHalf*.085).z)*6.,0.,1.),gap=0.;
 for(int i=0;i<6;i++){ vec3 o_=vec3(i<2?1.:0.,i>1&&i<4?1.:0.,i>3?1.:0.)*(mod(float(i),2.)*2.-1.); gap+=smoothstep(.40,.72,stored(p+o_/uHalf*.17).z); }
 float open_=1.-gap/6.,lit=exp(-deep*8.)*turned*mix(1.,.22,smoothstep(.22,.5,f.y))*.86+open_*open_*.045;
 vec3 to=(uHeart-q)/5.5; float turnedIn=clamp(.35+(here-stored(p+normalize(uHeart-q)/uHalf*.085).z)*7.,0.,1.); float held=0.; for(int i=0;i<5;i++) held+=smoothstep(.47,.62,stored((q+to*(float(i)+.5))/uHalf).z); held*=length(to); lit=max(lit*.42,min(1.,uGlow/(1.+r*r*.75))*exp(-held*2.3)*mix(.45+.55*turnedIn,1.,smoothstep(.5,.2,r)));
 gl_FragColor=vec4(was.zw,clamp(f.x*.5+.5,0.,1.),sqrt(clamp(lit,0.,1.))); }`

const MARCH = (size, steps) => `const float LEAST=${steps > 40 ? ".014" : ".022"};
precision highp float; precision highp sampler3D;
uniform sampler3D uFlow; uniform mediump sampler3D uLumps; uniform vec3 uHalf,uSun,uHeart,uEye,uFore,uLead,uTrail,uLit,uShade,uMid,uMidB,uLitB,uRim,uAir,uInner; uniform mat4 uRay; uniform vec2 uPx; uniform float uBetween,uGlow,uNarrow,uT,uShown,uUnit,uThick,uFire,uDusk,uDuskFrom;
uniform highp sampler2D uDepth; uniform vec2 uLens; uniform float uSolid;
${store(size)}
float away(vec3 p,vec3 a,vec3 b){vec3 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/max(dot(d,d),1e-6),0.,1.));}
void main(){ vec2 v=gl_FragCoord.xy*uPx; vec4 h=uRay*vec4(v*2.-1.,1.,1.); vec3 rd=h.xyz/h.w; float far_=1./length(rd); rd*=far_; // in lengths of the body
 vec3 ro=uEye,inv=1./(rd/uHalf),t0=(-1.-ro/uHalf)*inv,t1=(1.-ro/uHalf)*inv,lo=min(t0,t1),hi=max(t0,t1); float t=max(max(lo.x,max(lo.y,lo.z)),0.),end=min(hi.x,min(hi.y,hi.z)),solid=6.;
 if(uSolid>.5){ float z=texture2D(uDepth,v).r; z=uLens.x*uLens.y/(uLens.y-z*(uLens.y-uLens.x)); solid=z/uUnit/max(dot(rd,uFore),.1); end=min(end,solid); }
 float dusk=uDusk*smoothstep(uDuskFrom,uDuskFrom+.7,solid); // all that lies further off sinks into the dark, so that one thing is the picture and nearer worlds stand before it as outlines
 if(end<=t){gl_FragColor=vec4(vec3(0.),dusk)*uShown;return;}
 vec2 o_=mod(floor(gl_FragCoord.xy),2.); float n=(o_.x*2.+o_.y*3.-4.*o_.x*o_.y)*.25+.125; /* four starts, which the tent of whoever shows this picture evens out */ t+=LEAST*2.2*n;
 float thin=uSolid>.5?mix(.05,1.,smoothstep(2.3,4.,solid)):1.; /* before a solid thing that is near it is only a veil, so that worlds stay crisp */ vec3 sum=vec3(0.); float clear_=1.,ph=dot(rd,uSun),halo=.28+1.5*pow(max(ph*.5+.5,0.),6.);
 for(int i=0;i<${steps};i++){ if(t>end||clear_<.03)break; vec3 q=ro+rd*t,p=q/uHalf; vec4 m=stored(p); vec2 s=mix(m.xy,m.zw,uBetween);
  float near=max(away(q,uLead,uTrail)-.26,0.); float part=1.-smoothstep(0.,.42,near); float lensward=away(q,uEye,uLead); part=max(part,1.-smoothstep(.06,.42,lensward));
  float f=s.x-.5-part*.42-.34*(1.-smoothstep(.15,.75,t)),least=LEAST+t*.006; float step_=max(-f*.8,least);
  vec3 g=q-uHeart; float inner=uGlow/(1.+dot(g,g)*uNarrow);
  if(f>-.19){ // The fine of it: a slow noise bent by itself twice, so its noughts are long curled threads and lips; heaps only where it is thick
   vec4 w=textureLod(uFlow,q*.31+vec3(0.,uT*.006,0.),0.); vec3 bent=q+(w.xyz-.5)*1.1; vec4 w2=textureLod(uFlow,bent*.86+vec3(uT*.005,0.,.4),0.); vec3 u=bent+(w2.zxy-.5)*.55;
   vec2 a=textureLod(uLumps,u*.72,0.).xy; vec4 w3=textureLod(uFlow,u*1.9,0.); float lip=1.-min(1.,abs(w2.w-.5)*7.),thread=1.-min(1.,abs(w3.w-.5)*6.);
   float near_=1.-smoothstep(.25,1.1,t),big=smoothstep(.35,.65,w.y);
   float fine=(a.x-.62)*mix(.05,.17,big)+(lip-.35)*.085+(thread-.35)*.036; if(near_>.01) fine+=near_*.035*(1.-min(1.,abs(textureLod(uFlow,u*3.7+w3.xyz*.4,0.).w-.5)*6.)-.35);
   // Glowing gas: thin skins far out, more the deeper one looks, and its own light goes through it. Dust is the same stuff, cold: it only takes light away
   float g_=f+fine,d=smoothstep(.0,.09,g_),veil=smoothstep(-.17,.04,g_); d=d*.8+veil*veil*(.03+.16*lip*lip);
   if(d>.003){ float ahead=1.-min(1.,abs(textureLod(uFlow,(bent+uSun*.04)*.86+vec3(uT*.005,0.,.4),0.).w-.5)*7.),relief=clamp(.42+(lip-ahead)*2.2+(thread-.35)*.55,0.,1.7);
    float far_from=length(g)/(1.+.28*uGlow),x=s.y*s.y,dust=smoothstep(.53,.60,w2.y*.5+w.w*.5+(lip-.4)*.05)*smoothstep(.0,.10,g_); step_=max(least*.9,-g_*.4); float op=1.-exp(-d*thin*uThick*(1.+5.*dust)*step_);
    vec3 fire=mix(mix(uInner,uLit,smoothstep(.10,.42,far_from)),mix(uMid,uMidB,smoothstep(.62,1.25,far_from+(w.y-.5)*.9)),smoothstep(.34,.86,far_from+(w2.y-.5)*.5));
    vec3 c=fire*x*uFire*(.05+inner*.9+1.05*relief*relief*relief+1.2*thread*thread*lip)+uShade; float line=smoothstep(.80,.93,lip)*smoothstep(1.6,.5,t)+smoothstep(.88,.97,lip)*.6; c+=(fire*.55+uRim*.45)*x*line*1.5; c=mix(c,uShade+mix(uMidB,uMid,.15)*x*.20*(.3+relief),dust*.85); c=mix(c,uAir,1.-exp(-max(t-1.4,0.)*.10));
    sum+=clear_*op*c; clear_*=1.-op; } }
  else if(inner>.01) sum+=clear_*thin*uInner*inner*inner*step_*.7;
  t+=step_*(1.+.02*float(i)); }
 gl_FragColor=vec4(sum,1.-clear_*(1.-dusk))*uShown; }`

/** One body. size {x, y, z, across}: the store. steps: looks along one line of sight at most. */
export function createMatter({THREE, renderer, seed, size, steps, noise}) {
  const block = (data, format, type = THREE.UnsignedByteType) => { const t = new THREE.Data3DTexture(data, 32, 32, 32); t.format = format; t.type = type; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t }
  const flow = block(noise.flow, THREE.RGBAFormat), lumps = block(noise.lumps, THREE.RGFormat), W = size.x * size.across, H = size.y * Math.ceil(size.z / size.across)
  const stores = [0, 1].map(() => new THREE.WebGLRenderTarget(W, H, {depthBuffer: false, generateMipmaps: false}))
  let s = (seed * 77) >>> 0; const random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const half = new THREE.Vector3(2, 1.4, 1.5), heart = new THREE.Vector3(0, 0, 0)
  // A few great heaps along a bow that rises and bends towards one side, with room between them.
  const balls = Array.from({length: 7}, (_, i) => { const a = i / 6 * 2 - 1; return new THREE.Vector4(a * 1.22 + (random() - .5) * .2, .42 - a * a * .75 + (random() - .5) * .5, (random() - .5) * .9, .26 + .24 * random()) })
  { const b = balls.slice(1, 6).sort((a, b) => b.w - a.w)[0]; heart.set(b.x, b.y, b.z) } // the great moment begins in the largest of the middle ones
  const shared = {uFlow: {value: flow}, uLumps: {value: lumps}, uHalf: {value: half}, uSun: {value: new THREE.Vector3(.7, .6, .35).normalize()}, uHeart: {value: heart}, uT: {value: 0}, uStore: {value: null}}
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false})
  const fold = pass(FOLD(size), {...shared, uT: {value: 0}, uStore: {value: null}, uBalls: {value: balls}, uSwell: {value: 0}, uOpen: {value: 0}, uGlow: {value: 0}, uAge: {value: new THREE.Vector2()}, uAgeShare: {value: new THREE.Vector2()}})
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
  const march = pass(MARCH(size, steps), {...shared, uEye: {value: V()}, uFore: {value: V(0, 0, -1)}, uLead: {value: V()}, uTrail: {value: V()}, uLit: {value: V(1.5, .86, .50)}, uMid: {value: V(.40, .07, .20)}, uLitB: {value: V(.55, .95, 1.25)}, uMidB: {value: V(.05, .13, .34)}, uShade: {value: V(.004, .005, .022)}, uRim: {value: V(.9, .5, .42)}, uAir: {value: V()}, uInner: {value: V(1.6, .9, .5)}, uRay: {value: new THREE.Matrix4()}, uPx: {value: new THREE.Vector2()},
    uBetween: {value: 0}, uGlow: {value: 0}, uNarrow: {value: 14}, uShown: {value: 1}, uDusk: {value: 0}, uDuskFrom: {value: 1}, uUnit: {value: 40}, uThick: {value: 30}, uFire: {value: 1.8}, uDepth: {value: null}, uLens: {value: new THREE.Vector2(.05, 220)}, uSolid: {value: 0}})
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fold), cam = new THREE.Camera(); quad.frustumCulled = false
  const paint = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(quad, cam) }
  let now = -1, lines = 0, face = 0; const LIFE = 10
  const begin = k => { const t = (k + 1) * SPAN, u = fold.uniforms; u.uT.value = t
    const a = mod(t / LIFE, 1), b = mod(t / LIFE + .5, 1); u.uAge.value.set(.5 + a * 1.9, .5 + b * 1.9); const w = 1 - Math.abs(a * 2 - 1); u.uAgeShare.value.set(w, 1 - w); u.uStore.value = stores[face].texture }
  const lay = to => { if (to <= lines) return; const t = stores[1 - face], auto = renderer.autoClear; renderer.autoClear = false; t.scissorTest = true; t.scissor.set(0, lines, W, to - lines); paint(fold, t); renderer.autoClear = auto; lines = to }
  return {
    fill(more) { flow.image.data.set(more.flow); lumps.image.data.set(more.lumps); flow.needsUpdate = lumps.needsUpdate = true },
    fold: fold.uniforms, look: march.uniforms, half, passes: [fold, march], stores, W, H,
    /** The body as it is at t (seconds of its own life). set(t) gives its swelling and opening for a moment to come. */
    at(t, set, fresh = false) { const k = Math.floor(t / SPAN); if (fresh) { now = k; lines = 0; set(now * SPAN + SPAN); begin(now) } else if (now < 0 || k - now > 3 || k < now) { now = k - 3; lines = 0; set(now * SPAN + SPAN); begin(now) }
      while (now < k) { lay(H); face = 1 - face; now++; lines = 0; set((now + 1) * SPAN); begin(now) }
      const between = t / SPAN - k; lay(Math.min(H, Math.ceil(H * Math.min(1, between * 1.1)))); march.uniforms.uBetween.value = between; march.uniforms.uStore.value = stores[face].texture; march.uniforms.uT.value = t },
    draw(target) { march.uniforms.uPx.value.set(1 / target.width, 1 / target.height); paint(march, target) },
    dispose() { for (const x of [flow, lumps, fold, march, quad.geometry, ...stores]) x.dispose() },
  }
}
