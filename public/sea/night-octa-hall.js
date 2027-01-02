// The hall of petals. Each lies on a ball round the eye; aPetal.x tells how far from the middle (0 in the heart, 1 behind us), aPetal.y how far round. From ring to ring they grow by the same part,
// so that the hall can go on opening for ever: what leaves it behind us begins again, too small to be seen, in the heart.
export const RINGS = 14, ROUND = 16
const STEP = .285, FIRST = -3.75, LONG = .66
const COMMON = `uniform float uBloom, uFlow, uSpin, uWave, uWaveOn, uT, uCalm, uLevel, uHerPulse, uClose, uWake; uniform vec3 uAxis, uHerDir;
mat3 toward(){ vec3 z = -uAxis, x = normalize(vec3(z.z, 0., -z.x)); return mat3(x, cross(z, x), z); }
`
export const PETALS_VERT = COMMON + `attribute vec3 aPetal; varying vec3 vP; varying vec2 v; varying float vS, vOwn, vWide;
void main(){ float ring = mod(aPetal.x + uFlow * ${(1 / STEP).toFixed(3)}, ${RINGS}.), s0 = ${FIRST} + ring * ${STEP}, y = position.y, x = position.x; v = position.xy; vOwn = aPetal.z;
  float k = clamp(uBloom * 1.35 - .35 * mix(1. - ring / ${RINGS}., ring / ${RINGS}., uClose), 0., 1.) /* opening from the heart out; on the way back, closing from outside in */, s = s0 - (1. - uBloom) * 4.6 + y * ${LONG} * mix(.55, 1., k); vS = s;
  float w = (y < .46 ? mix(.55, 1., y / .46) : (1. - y) / .54) * mix(.45, 1., k); vWide = w; float a = (aPetal.y + x * w * .72 * ${(1 / ROUND).toFixed(5)} ) * 6.2831853 + uSpin * (mod(aPetal.x, 2.) < .5 ? 1. : -1.) + (1. - uBloom) * 1.1, th = 2. * atan(exp(s));
  float r = 30. * (1. - .16 * y - .030 * (1. - abs(x)) * w + .05 * (1. - k) * y); vec3 p = vec3(sin(th) * cos(a), sin(th) * sin(a), cos(th)) * r; p.z = -p.z; p = toward() * p; vP = p;
  gl_Position = projectionMatrix * vec4(p, 1.); gl_Position.z = -gl_Position.w + (gl_Position.z + gl_Position.w) * .1; }`
export const PETALS_FRAG = COMMON + `varying vec3 vP;varying vec2 v;varying float vS,vOwn,vWide;
float hash(vec2 p){ p=fract(p*vec2(.1031,.1030));p += dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
void main(){ vec3 N=normalize(cross(dFdx(vP),dFdy(vP)));if (N.z < 0.) N=-N;float x=v.x*vWide,y=v.y,px=fwidth(y);
  float h=.47+.05*sin(uT*.23+vOwn*40.)+.10*(N.y*.4+N.x*.2),e=y-h;vec3 sky=mix(vec3(.62,.190,.175),vec3(.155,.070,.215),smoothstep(0.,.16,e));sky=mix(sky,vec3(.020,.030,.130),smoothstep(.08,.34,e));sky=mix(sky,vec3(.006,.011,.050),smoothstep(.28,.5,e));
  vec3 land=mix(vec3(.19,.085,.095),vec3(.030,.018,.045),smoothstep(0.,.14,-e));float lw=max(px,.004);vec3 col=mix(land,sky,smoothstep(-lw,lw,e));
  vec2 g=vec2(x*9.,y*14.)+vOwn*50.,id=floor(g),f=fract(g)-.5;col += vec3(.5,.6,.85)*step(.86,hash(id))*exp(-dot(f,f)*90.)*smoothstep(.18,.3,e)*.7;
  vec2 q=vec2(x*.62+.03+.05*sin(uT*.17+vOwn*30.),e);float w=max(px,.003),man=max(abs(q.x)-mix(.034,.016,clamp((q.y+.02)/.105,0.,1.)),abs(q.y-.032)-.052);
  man=min(man,max(abs(q.x)-.03,abs(q.y-.078)-.01));man=min(man,length(q-vec2(0.,.104))-.025);
  vec2 ap=q-vec2(.012,.062),ab=vec2(.036,.004);man=min(man,length(ap-ab*clamp(dot(ap,ab)/dot(ab,ab),0.,1.))-.007);
  col=mix(col,vec3(.01,.007,.018),1.-smoothstep(-w,w,man));col=mix(col,vec3(.16,.07,.05),1.-smoothstep(-w,w,length(q-vec2(.004,.1))-.013));
  vec2 l=q-vec2(.052,.066);float ll=dot(l,l),wake=smoothstep(vS,vS+.7,mix(-4.1,1.4,uWake));col+=vec3(1.,.52,.18)*(3.4*exp(-ll/max(.00022,w*w))+.42*exp(-ll*190.))*(.12+.88*wake);
  vec3 V=normalize(-vP);float face=dot(N,V),side=.5+.5*dot(normalize(N.xy+1e-4),vec2(-.6,.8));col *= .42+.75*side*(.6+.8*(1.-face))+.25*vOwn;float go=(vS-uWave) / .34;col *= 1.+1.1*uWaveOn*exp(-go*go);
  col *= .22+.78*smoothstep(.26,.62,y);
  float in_=exp(-(vS+3.1)*1.7);col += vec3(1.,.40,.20)*.20*min(in_,2.)*(.3+.7*y);
  float edge=(1.-abs(v.x))*vWide*.6,ew=fwidth(edge),rim=1.-smoothstep(.006,.006+1.5*ew,edge-.5*ew),fold=1.-smoothstep(0.,1.3*fwidth(x),abs(x));vec3 gold=vec3(.95,.50,.17)*(.30+.9*side)*(.5+.9*uWaveOn*exp(-go*go)+.5*min(in_,1.)+.6*uHerPulse);col=mix(col,gold,rim*.9);col += gold*fold*.16;
  float low=(gl_FragCoord.w > 0. ? vP.y / -vP.z : 0.);col *= mix(.34,1.,smoothstep(-.34,.10,low));
  float hd=max(dot(normalize(vP),uHerDir),0.);col += vec3(1.,.52,.24)*pow(max(hd,0.),6.)*(.10+.55*uHerPulse);// her light on the petals toward her
  gl_FragColor=vec4(col,1.);}`
// The heart: the evening itself, far behind the last petals, and the same small person before it.
export const HEART_VERT = COMMON + `varying vec2 v; void main(){ v = position.xy; vec3 p = toward() * vec3(position.xy * 5.2 * mix(.02, 1., uBloom), -28.); gl_Position = projectionMatrix * vec4(p, 1.); gl_Position.z = -gl_Position.w; }`
export const HEART_FRAG = COMMON + `varying vec2 v; void main(){ float r = length(v), w = .8 * fwidth(v.x), sun = 1. - smoothstep(.30 - w, .30 + w, r); vec3 col = mix(vec3(1.5, .62, .24), vec3(2.6, 1.55, .75), smoothstep(.32, .0, r)) * sun;
  vec2 q = v - vec2(0., -.13); float turn = mix(-.20, .20, uWake) + .03 * sin(uT * .45); q.x = q.x / max(cos(turn), .82) + (q.y + .10) * sin(turn) * .30;
  float cw = mix(.082, .040, clamp((q.y + .145) / .26, 0., 1.)), man = max(abs(q.x) - cw, abs(q.y + .015) - .130);
  man = min(man, length(vec2(max(abs(q.x) - .062, 0.), q.y - .105)) - .030); man = min(man, length(q - vec2(0., .178)) - .056);
  vec2 ap = q - vec2(.035, .075), ab = vec2(.073, .013); man = min(man, length(ap - ab * clamp(dot(ap, ab) / dot(ab, ab), 0., 1.)) - .014);
  man = min(man, max(q.y + .10, r - .30)); col = mix(col, vec3(.030, .010, .022) * sun, 1. - smoothstep(-w, w, man));
  col = mix(col, vec3(.20, .09, .06) * sun, 1. - smoothstep(-w, w, length(q - vec2(sin(turn) * .022, .172)) - .030)); vec2 l = q - vec2(.115, .085);
  float on = smoothstep(.0, .35, uBloom); col += vec3(1., .55, .2) * (1. + .4 * uHerPulse) * (2.2 * exp(-dot(l, l) * 2600.) + .30 * exp(-max(r - .30, 0.) * 9.) * (1. - sun) * (1. - smoothstep(.7, 1., r))); gl_FragColor = vec4(col, sun) * on; }`

/** One folded petal and where each of them stands */
export function* petals(THREE) {
  const p = [], ix = [], ROWS = [0, .15, .30, .46, .60, .74, .87, 1]; for (const y of ROWS) for (const x of [-1, 0, 1]) p.push(x, y, 0); for (let j = 0; j < ROWS.length - 1; j++) for (let i = 0; i < 2; i++) { const a = j * 3 + i, b = a + 3; ix.push(a, a + 1, b, b, a + 1, b + 1) } yield "a petal"
  const at = []; for (let j = 0; j < RINGS; j++) for (let i = 0; i < ROUND; i++) { const h = Math.sin((j * 31 + i) * 78.233) * 43758.5453; at.push(j, (i + j % 2 * .5) / ROUND, h - Math.floor(h)) } yield "petals"
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute("aPetal", new THREE.InstancedBufferAttribute(new Float32Array(at), 3)); g.instanceCount = at.length / 3; return g
}
