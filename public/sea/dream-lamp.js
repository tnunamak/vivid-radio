// A chandelier as tall as a cathedral, hanging from a chain that hangs from nothing. Its flames are small animals.
// At rest each one sleeps head down on its wick with its tail licking upward, and is a candle flame. When the song opens they let go one by one,
// and what was a flame is a swimmer with fins and a burning tail. In the hush they come home. The brass, the wax and the glass never change.
import {pile, mix, clamp, ss, curve, unit, cross, LIGHT} from "./dream-kit.js"
const {sin, cos, PI} = Math, TAU = PI * 2
// tiers: how many arms, their scale, the height of the hub
const TIERS = [[12, 1, -7.2], [8, .66, .6], [6, .40, 6.6]], ARM = [[.7, 0], [2.0, -1.5], [4.6, -2.7], [7.6, -2.5], [10.1, -.9], [11.5, .7], [11.7, 2.0]], TOP = 5.15, OUT = 11.7

export function createLamp({THREE, water, quality, random}, share) {
  const object = new THREE.Group(), phone = quality.detail < 1, q = phone ? .6 : 1, seg = n => Math.max(3, Math.round(n * q)), COUNT = TIERS.reduce((a, t) => a + t[0], 0)
  const home = Array.from({length: COUNT}, () => new THREE.Vector4()), own = {uTick: {value: 0}, uSwing: {value: 0}, uHome: {value: home}, uLit: {value: 1}}, uniforms = {...water.uniforms, ...share, ...own} // home: x how far gone, y its own clock, z tier scale
  const add = (g, m) => { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; object.add(mesh); return mesh }
  const arms = []; TIERS.forEach(([n, s, y], t) => { for (let i = 0; i < n; i++) arms.push([(i + (t & 1) * .5) / n * TAU, s, y, arms.length]) })

  // ---- brass, wax and stem. tag.x: 0 brass, 1 wax, 2 wick, 3 the house in the stem
  const HEAD = /* glsl */`uniform float uTick,uSwing,uLit,uPulse; uniform vec4 uHome[${COUNT}]; vec3 swing(vec3 c){ float a=uSwing*sin(uTick*.55)*.035,b=uSwing*sin(uTick*.41+1.)*.03,h=c.y-20.; return c+vec3(-a*h,0.,-b*h); }
`
  const metal = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + HEAD + /* glsl */`attribute vec4 tag,arm; varying vec3 p,n,l,m; varying vec4 g; varying vec2 fire;
void main(){ float C=cos(arm.x),S=sin(arm.x); vec3 a=position*arm.y; a.y+=arm.z; l=position; m=normal; a=vec3(C*a.x-S*a.z,a.y,S*a.x+C*a.z); vec3 b=vec3(C*normal.x-S*normal.z,normal.y,S*normal.x+C*normal.z);
  vec4 at=modelMatrix*vec4(swing(a),1.); p=at.xyz; n=mat3(modelMatrix)*b; g=vec4(tag.xyz,arm.w); fire=arm.w<0.?vec2(uLit,0.):vec2(1.-uHome[int(arm.w+.5)].x,1.); gl_Position=projectionMatrix*viewMatrix*at; }`,
    fragmentShader: water.glsl + LIGHT + /* glsl */`uniform float uTick,uLit; varying vec3 p,n,l,m; varying vec4 g; varying vec2 fire;
float pick(vec2 a){return fract(sin(dot(a,vec2(41.3,289.1)))*4375.85);}
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n),M=normalize(m); if(dot(N,V)<0.){N=-N;M=-M;} float kind=floor(g.x+.5); vec3 x=l+g.w*3.1; vec4 A=skin(x*.12,M),B=skin(x*.6,M); float far=smoothstep(.02,.15,length(fwidth(l))); vec3 L;
  vec3 f=vec3(${OUT.toFixed(2)},${(TOP + .5).toFixed(2)},0.)-l; float r2=dot(f,f),near=fire.y*fire.x*max(dot(M,f)/sqrt(r2+.01)*.75+.25,0.)/(.5+r2*.22); vec3 glow=vec3(3.4,1.35,.34)*near*(.45+.55*uWake)*(.93+.07*sin(uTick*7.+g.w*3.));
  if(kind<.5||kind>2.5){ float dark=smoothstep(.42,.72,A.b*.6+A.r*.4),deep=clamp(g.z,0.,1.); vec3 alb=mix(vec3(1.,.66,.26),vec3(.78,.40,.20),smoothstep(.3,.8,B.r)); vec3 green=vec3(.16,.42,.36);
    float old=clamp(dark*.55+deep*.6*A.r,0.,1.); alb=mix(alb,green,old*.7); N=rough(N,p,B.r*.4+A.r*.5,.10*(1.-far)); float ao=1.-deep*.65;
    L=whole(seaLight(alb*alb*.30,N,V,p,0.,ao),N,p); L+=alb*mirror(N,V,mix(46.,12.,old))*mix(1.25,.28,old)*ao; L+=alb*glow*1.3+alb*vec3(1.5,.55,.14)*uLit*(.10+.22*uWake)*(1.-fire.y)*(.5+.5*A.r);
    if(kind>2.5){ // someone lives in the stem: rings of tall windows, each as high as a person
      float a=atan(l.z,l.x)/6.2831853*g.y,row=floor((l.y+40.)/2.1); vec2 c=vec2(fract(a)-.5,fract((l.y+40.)/2.1)); vec2 id=vec2(floor(a),row); float w=.20,h=c.y<.62?abs(c.x)-w:length(vec2(c.x,(c.y-.62)*.9))-w; h=max(h,.14-c.y); float e=fwidth(a)+fwidth(l.y)*.4,on=smoothstep(e,-e*.4,h),frame=smoothstep(.07+e,.05,abs(h-.03)); float bar=smoothstep(.012,.03,abs(c.x))*smoothstep(.012,.03,abs(c.y-.45));
      float awake=step(.35,pick(id+3.)); L=mix(L,L*.35,frame*.6); L=mix(L,mix(vec3(.02,.03,.07),mix(vec3(2.3,1.05,.30),vec3(.75,.16,.05),smoothstep(.1,.95,c.y))*(.35+.6*pick(id))*(.45+.7*uWake),awake)*mix(.25,1.,bar),on); } }
  else if(kind<1.5){ float d=${TOP.toFixed(2)}-l.y; vec3 alb=mix(vec3(.96,.90,.78),vec3(.95,.78,.60),A.b); N=rough(N,p,A.r,.12*(1.-far)); L=whole(seaLight(alb,N,V,p,.55,1.-.4*g.z),N,p)+mirror(N,V,24.)*fresnel(N,V,.03)*.5;
    L+=vec3(3.0,1.05,.26)*exp(-max(d,0.)*1.15)*fire.x*(.45+.55*uWake)*(.8+.3*A.r); L+=alb*glow*.4; } // light sinks into wax
  else L=vec3(.03,.02,.02)+vec3(2.6,.6,.12)*smoothstep(${(TOP + .1).toFixed(2)},${(TOP + .45).toFixed(2)},l.y)*(.5+.5*uWake);
  gl_FragColor=finish(L,p); }`})
  const arm = pile(), c = curve(ARM.map(([r, y]) => [r, y, 0]))
  arm.tube(ARM.map(([r, y]) => [r, y, 0]), u => mix(.34, .17, u) * (1 + .35 * Math.exp(-(((u - .5) * 16) ** 2)) + .25 * Math.exp(-(((u - .08) * 20) ** 2))), seg(30), seg(9), [0, 0, 0, 0])
  // scrolls: the arm throws off curls, as wrought brass does
  const scroll = (u0, turn, size, thick, side) => { const o = c(u0), a = c(u0 + .02), t = Math.atan2(a[1] - o[1], a[0] - o[0]); const line = []; let x = o[0], y = o[1], h = t; for (let i = 0; i <= 22; i++) { line.push([x, y, 0]); const s = size * (1 - i / 25) * .23; h += turn * (.10 + i * .021); x += cos(h) * s; y += sin(h) * s } arm.tube(line, u => thick * mix(1, .45, u) * (1 + 1.3 * ss(.93, 1, u)), seg(24), seg(6), [0, 0, .2, 0]) }
  scroll(.16, 1, 1.9, .20); scroll(.42, -1, 2.0, .18); scroll(.62, 1, 1.55, .15); scroll(.80, -1, .9, .11)
  const lathe = (line, round, along, tag, bend, at = 0) => { const s = arm.P.length; arm.lathe(line, seg(round), seg(along), tag, bend); for (let i = s; i < arm.P.length; i += 3) arm.P[i] += at }
  lathe([[.05, 1.7], [.3, 1.75], [.35, 2.0], [.22, 2.15], [.5, 2.3], [1.25, 2.55], [1.42, 2.78], [1.36, 2.84], [.9, 2.66], [.55, 2.62], [.56, 3.0], [.50, 3.02], [.4, 2.9]], 48, 19, [0, 0, .05, 0], (u, a) => u > .38 && u < .66 ? 1 + .05 * cos(a * 12) : 1, OUT)
  lathe([[.44, 2.7], [.45, 3.4], [.43, 4.2], [.42, 4.9], [.43, 5.1], [.38, 5.17], [.25, 5.08], [.02, 5.02]], 20, 22, [1, 0, 0, 0], (u, a, y) => { let k = 1; for (const [b, w, d] of [[.4, .30, 1.5], [1.7, .22, .8], [2.6, .32, 2.1], [4.1, .2, 1.1], [5.3, .28, 1.7]]) { const x = Math.abs(((a - b + PI) % TAU + TAU) % TAU - PI) / w, low = TOP - d; if (y > low - .15 && y < 5.14) k += .19 * Math.exp(-x * x) * ss(low - .15, low + .1, y) * (1 + .5 * Math.exp(-(((y - low - .12) * 6) ** 2))) } return k }, OUT)
  arm.tube([[OUT, 5.0, 0], [OUT + .01, 5.3, 0], [OUT + .06, 5.55, 0]], .035, 4, 6, [2, 0, 0, 0])
  const stem = pile(), L0 = (line, along, tag, bend) => stem.lathe(line, seg(48), seg(along * .85), tag, bend), lobes = (n, k) => (u, a) => 1 + k * Math.abs(cos(a * n / 2)) - k * .5
  L0([[.02, -14.6], [.35, -14.3], [.55, -13.8], [.3, -13.3], [.25, -13.0], [.9, -12.7], [1.5, -12.0], [1.3, -11.2], [.6, -10.8]], 40, [0, 0, .1, 0], lobes(12, .10))
  L0([[.6, -10.8], [.9, -10.6], [1.0, -10.4], [2.6, -9.9], [3.5, -8.8], [3.3, -8.1], [2.3, -7.8], [2.2, -7.5], [1.2, -7.2], [1.2, -6.8], [1.9, -6.5], [1.5, -6.1]], 50, [0, 0, .1, 0], (u, a) => u > .25 && u < .6 ? 1 + .06 * Math.abs(cos(a * 10)) : 1)
  L0([[1.4, -6.1], [1.9, -5.4], [2.05, -4.2], [1.9, -2.6], [1.45, -1.2], [1.2, -.7]], 30, [3, 11, 0, 0])
  L0([[1.2, -.7], [1.9, -.4], [2.0, 0], [1.2, .3], [1.2, .9], [1.7, 1.2], [1.2, 1.6]], 30, [0, 0, .1, 0], lobes(16, .06)); L0([[1.15, 1.6], [1.45, 2.4], [1.4, 3.6], [1.1, 4.8], [.85, 5.6]], 24, [3, 8, 0, 0])
  L0([[.8, 5.6], [1.5, 5.9], [1.4, 6.3], [.7, 6.6], [.7, 7.0], [1.0, 7.3], [.6, 7.8], [.45, 9.2], [.8, 9.6], [1.5, 10.0], [1.7, 10.5], [1.1, 10.7], [.5, 10.9], [.3, 11.6], [.05, 11.7]], 60, [0, 0, .1, 0], lobes(10, .08))
  const LINKS = 11; for (let i = 0; i < LINKS; i++) { const open = i === LINKS - 1, y = 12.35 + i * 1.32, flat = i & 1; stem.sheet((u, v) => { const a = (open ? mix(-.95, 3.6, u) : u * TAU), A = v * TAU, r = .15 + .0 * u, cx = .48 * cos(a), cy = .86 * sin(a), nx = cos(a), ny = sin(a), x = cx + nx * cos(A) * r, z = sin(A) * r, yy = y + cy + ny * cos(A) * r; return flat ? [z, yy, x] : [x, yy, z] }, seg(26), seg(9), [0, 0, .15, 0], !flat) }
  const flat = a => a.flat()
  const parts = [add(arm.done(THREE, {arm: [flat(arms), 4]}, arms.length), metal), add(stem.done(THREE, {arm: [[0, 1, 0, -1], 4]}, 1), metal)]

  // ---- glass: a cut drop, many times. at.xyz where it hangs, at.w its size, look.x its turn, look.y 0 bead 1 drop, look.z how loosely it swings
  const H = [], K = [], hang = (x, y, z, s, kind, loose = 0) => { H.push(x, y, z, s); K.push(random() * TAU, kind, loose, random()) }, polar = (a, r) => [cos(a) * r, sin(a) * r]
  for (const [a, s, y, id] of arms) { const n = s > .9 ? 9 : 7; for (let i = 0; i < n; i++) { const b = i / n * TAU, [cx, cz] = polar(a, OUT * s); hang(cx + cos(b) * 1.36 * s, y + 2.72 * s, cz + sin(b) * 1.36 * s, (i % 2 ? .52 : .85) * Math.max(s, .55), 1, .6) } }
  const strand = (A, B, sag, n, size) => { for (let i = 1; i < n; i++) { const u = i / n, k = 4 * u * (1 - u); hang(mix(A[0], B[0], u), mix(A[1], B[1], u) - sag * k, mix(A[2], B[2], u), size * (.75 + .5 * k), 0, k); if (i === n >> 1) hang(mix(A[0], B[0], u), mix(A[1], B[1], u) - sag * k - size, mix(A[2], B[2], u), size * 4.2, 1, 1) } }
  { let e = 0; TIERS.forEach(([n, s, y], t) => { const up = t < 2 ? TIERS[t + 1] : null; for (let i = 0; i < n; i++) { const a = arms[e + i][0], b = arms[e + (i + 1) % n][0], [ax, az] = polar(a, 9.9 * s), [bx, bz] = polar(b, 9.9 * s), yy = y - 1.05 * s; strand([ax, yy, az], [bx, yy, bz], 1.5 * s, seg(t ? 13 : 19), .20 * Math.max(s, .6))
    if (t < 2) { const [hx, hz] = polar(a, 1.5), [ox, oz] = polar(a, (OUT - 1.2) * s); strand([hx, up[2] + (t ? 3.6 : 4.4), hz], [ox, y + 2.75 * s, oz], t ? 1.1 : 1.9, seg(t ? 18 : 30), .17) } } e += n }) }
  for (let i = 0; i < 16; i++) { const [x, z] = polar(i / 16 * TAU, 2.75); hang(x, -9.75, z, i % 2 ? 1.0 : 1.6, 1, .5) }
  const drop = pile(), rings = [[0, .5], [.36, .30], [.5, -.05], [.34, -.38], [0, -.55]], sides = 6; for (let r = 0; r < 4; r++) for (let i = 0; i < sides; i++) { const v = (k, j) => { const [rad, y] = rings[k], a = (j + (k & 1) * .5) / sides * TAU; return [cos(a) * rad, y, sin(a) * rad] }, tri = (...t) => { if (t.some((a, i) => t.some((b, j) => j > i && a.every((x, k) => Math.abs(x - b[k]) < 1e-6)))) return; const s = drop.P.length / 3, [a, b, c0] = t, n = unit(cross(b.map((x, k) => x - a[k]), c0.map((x, k) => x - a[k]))), out = n[0] * a[0] + n[1] * (a[1] + b[1] + c0[1]) / 3 + n[2] * a[2] < 0 ? -1 : 1; for (const p of out > 0 ? t : [a, c0, b]) { drop.P.push(...p); drop.N.push(...n.map(x => x * out)); drop.T.push(0, 0, 0, 0) } drop.I.push(s, s + 1, s + 2) }
    const k = r & 1; tri(v(r, i), v(r, i + 1), v(r + 1, i + k)); tri(v(r + 1, i), v(r + 1, i + 1), v(r, i + 1 - k)) }
  const glass = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + HEAD + /* glsl */`attribute vec4 tag,at,look; varying vec3 p,n; varying vec3 g;
void main(){ vec3 a=position,b=normal; if(look.y>.5){ float w=.62*(.55+.9*smoothstep(.45,-.4,a.y)); a.xz*=w; a.y=(a.y-.5)*1.7; b=normalize(vec3(b.x,b.y*.45+.12,b.z)); } float t=look.x+sin(uTick*.7+look.w*20.)*.6*look.z,C=cos(t),S=sin(t); a.xz=mat2(C,S,-S,C)*a.xz; b.xz=mat2(C,S,-S,C)*b.xz;
  float w=.10*look.z*sin(uTick*1.1+at.x*.7+at.z*.5); a.xy=mat2(cos(w),sin(w),-sin(w),cos(w))*a.xy; vec3 c=at.xyz+a*at.w+vec3(0.,.06*look.z*sin(uTick*.9+at.x*.4+at.z*.6),0.); vec4 o=modelMatrix*vec4(swing(c),1.); p=o.xyz; n=mat3(modelMatrix)*b; g=vec3(look.w,look.y,at.w); gl_Position=projectionMatrix*viewMatrix*o; }`,
    fragmentShader: water.glsl + LIGHT + /* glsl */`uniform float uLit,uTick; varying vec3 p,n,g;
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; // light bent through and bounced inside: the far side turned over, each colour by a little more
  vec3 a=refract(-V,N,.66),b=reflect(a,normalize(N.zxy+vec3(.2,.6,-.1))); vec3 thru=seaScatter(b); thru=thru*.75+vec3(seaScatter(normalize(b+N*.12)).r,thru.g,seaScatter(normalize(b-N*.14)).b)*.55;
  vec3 fire=vec3(3.2,1.25,.34)*uLit*(.3+.7*uWake); float s1=pow(max(dot(b,normalize(vec3(sin(g.x*40.),.35,cos(g.x*40.)))),0.),14.),s2=pow(max(dot(reflect(-V,N),uSun),0.),30.),s3=pow(max(dot(b,uSun),0.),20.);
  float split=fract(dot(b,vec3(3.1,2.3,1.7))+g.x); vec3 rain=.5+.5*cos(6.2831853*(split+vec3(0.,.33,.67))); vec3 L=thru*1.35+vec3(.05,.045,.06)+fire*(s1*1.5+.05)+uSunColor*(s2*1.6+s3*1.6)*seaShade(p,N)*mix(vec3(1.),rain*1.6,.65)+mirror(N,V,60.)*fresnel(N,V,.06);
  gl_FragColor=finish(whole(L,N,p),p); }`})
  parts.push(add(drop.done(THREE, {at: [H, 4], look: [K, 4]}, H.length / 4), glass))

  // ---- the flames. s.x runs from the head (0) to the tip of the tail (1)
  const body = pile(); body.sheet((u, v) => [u, v, 0], Array.from({length: seg(22) + 1}, (_, i) => (i / seg(22)) ** 1.35), seg(16), [0, 0, 0, 0])
  for (const s of [-1, 1]) body.sheet((u, v) => [u, v, 0], seg(9), 4, [1, s, 0, 0]); for (let i = 0; i < 3; i++) body.sheet((u, v) => [u, v, 0], seg(12), 2, [2, i, 0, 0])
  const flame = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + HEAD + /* glsl */`attribute vec4 tag,arm; varying vec3 p,n; varying vec4 g; varying vec3 l;
float h1(float a){return fract(sin(a*91.7+3.1)*4375.85);}
vec3 fly(float id,float t){ float a=h1(id),b=h1(id+.37),c=h1(id+.71),w=(.16+.10*b)*(a<.5?1.:-1.),f=arm.x+t*w+c*1.4; float r=8.5+5.5*b+3.2*sin(t*.31+a*6.3)+1.2*sin(t*.83+c*9.),y=-4.+15.*(c-.35)+3.4*sin(t*.37+b*6.3)+1.1*sin(t*.93+a*8.); return vec3(cos(f)*r,y,sin(f)*r); }
vec3 spine(float u,float id,float s,vec3 wick,vec4 h){ float len=2.3*s,k=clamp(h.x*1.12-u*.12,0.,1.); k=k*k*(3.-2.*k); vec3 rest=wick+vec3(0.,u*len*(1.+.07*sin(uTick*5.+id*4.)),0.)+vec3(sin(uTick*2.3+id*2.-u*3.),0.,cos(uTick*1.9+id*3.-u*3.))*.20*s*u*u; if(k<=0.)return rest;
  float t=h.y; vec3 d=normalize(fly(id,t+.05-u*.5)-fly(id,t-.05-u*.5)); vec3 X=normalize(cross(d,vec3(0.,1.,0.))); vec3 free=fly(id,t)-d*u*len*1.25+X*sin(uTick*5.5+id-u*5.)*.34*u*s; return mix(rest,free,k); } // a body keeps its length and follows its head
void main(){ int e=int(arm.w+.5); vec4 h=uHome[e]; float id=arm.w,s=mix(.62,1.,arm.y); vec3 wick=swing(vec3(cos(arm.x)*${OUT.toFixed(2)}*arm.y,arm.z+${(TOP + .12).toFixed(2)}*arm.y,sin(arm.x)*${OUT.toFixed(2)}*arm.y)); float free=smoothstep(.2,.9,h.x);
  float u=position.x,v=position.y; vec3 c,o; float uu=tag.x<.5?u:.26+.05*u; if(tag.x>1.5) uu=.34+.40*u; c=spine(uu,id,s,wick,h); vec3 T=normalize(spine(uu+.02,id,s,wick,h)-spine(uu-.02,id,s,wick,h)),X=cross(T,vec3(0.,1.,0.)); vec3 flat0=vec3(-sin(arm.x),0.,cos(arm.x)); X=normalize(mix(flat0,X/max(length(X),1e-3),smoothstep(.12,.4,length(X)))); vec3 Y=normalize(cross(X,T)); X=cross(T,Y); 
  float fat=.46*s*(1.+.08*uPulse)*pow(sin(3.14159*pow(min(uu+.004,1.),.52)),.9)*(1.-.35*uu); if(uu>.995)fat=.002;
  if(tag.x<.5){ float A=v*6.2831853; o=X*cos(A)+Y*sin(A); float lick=1.+.10*sin(A*3.+uu*9.-uTick*4.+id)*uu; c+=o*fat*lick; float sl=mix(-1.,.35,smoothstep(0.,.3,uu)); n=normalize(o+T*sl); }
  else if(tag.x<1.5){ float flap=sin(uTick*(4.5+2.*h1(id))+id*2.-u*1.2)*.75*free,open=mix(.10,1.,free),w=sin(3.14159*pow(min(u*.96+.02,1.),.6))*.62*s; vec3 side=X*tag.y; vec3 out1=normalize(side*open*cos(flap)+Y*sin(flap)*open+T*mix(1.6,.45+.5*u,free)); c+=side*fat*.75+out1*u*1.55*s*mix(.55,1.,free); vec3 wide=normalize(T-out1*dot(T,out1)+1e-4); c+=wide*(v-.35)*w*mix(.5,1.,free); o=normalize(cross(out1,wide)); n=o; }
  else { float a=tag.y*2.094+id+uu*1.5; o=X*cos(a)+Y*sin(a); c+=o*(fat*.9+u*u*.34*s*(1.+.4*sin(uTick*3.+id+tag.y*2.)))+T*u*.55*s; vec3 wide=cross(o,T); c+=wide*(v-.5)*.26*s*(1.-u)*smoothstep(0.,.1,u+.05); n=o; }
  vec4 at=modelMatrix*vec4(c,1.); p=at.xyz; n=mat3(modelMatrix)*n; g=vec4(tag.x,uu,v,id); l=vec3(u,free,dot(n,mat3(modelMatrix)*Y)); gl_Position=projectionMatrix*viewMatrix*at; }`,
    fragmentShader: water.glsl + LIGHT + /* glsl */`uniform float uTick; varying vec3 p,n; varying vec4 g; varying vec3 l;
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n); float nv=abs(dot(N,V)),u=clamp(g.y,0.,1.),seed=fract(g.w*.618); vec3 tip=mix(vec3(2.2,.26,.16),vec3(1.7,.16,.75),smoothstep(.45,.75,seed)); if(seed>.86) tip=vec3(.35,.55,2.2);
  vec3 core=mix(vec3(3.6,2.1,.70),vec3(3.2,.95,.18),smoothstep(.06,.42,u)); core=mix(core,tip,smoothstep(.32,.85,u)); core*=mix(.62,.40,l.y*smoothstep(.0,.5,u)); core=mix(core,vec3(.35,.50,1.9),smoothstep(.10,.0,u)*.75*(1.-l.y)); // blue at the wick, then white gold, then red
  vec3 L=mix(core*vec3(.42,.16,.20),core,smoothstep(.05,.95,nv)); float stripe=.5+.5*sin(u*34.+g.w); L*=mix(1.,.72+.42*stripe,l.y*smoothstep(.2,.5,u)*.8);
  if(g.x>.5&&g.x<1.5){ float ray=.5+.5*cos(g.z*24.); L=mix(vec3(2.6,.75,.14),tip,l.x)*(.45+.45*ray)*(.7+.3*nv); } if(g.x>1.5) L=tip*(.8+.4*(1.-l.x));
  if(g.x<.5){ float a=g.z,e=min(abs(a-.10),abs(a-.40)); vec2 q=vec2(e*3.6,(u-.15)*3.4); float r=length(q); float eye=smoothstep(.13,.10,r); L=mix(L,vec3(.03,.012,.03),eye*smoothstep(0.,.35,.35+l.y)); L+=vec3(2.2)*smoothstep(.040,.022,length(q-vec2(.035,-.045)))*eye; }
  gl_FragColor=finish(L*(.55+.45*uWake+.15*uPulse),p); }`})
  parts.push(add(body.done(THREE, {arm: [flat(arms), 4]}, arms.length), flame)); parts[3].userData.shadow = false; parts[2].userData.shadow = false

  const goAt = home.map(() => .15 + .7 * random()), gone = new Float32Array(COUNT); let tick = 0, loose = 0, swing = .4, lit = 1
  return {
    object, size: 19, name: "lamp",
    step({music: M, dt, life}) { tick += dt
      const aim = clamp(1.5 * (M.level - .38) + .9 * (M.release ?? 0) + .35 * (life - .5) - 1.2 * (M.hush ?? 0)); loose += (aim - loose) * dt * (aim > loose ? .8 : .22); swing += ((.25 + M.level) - swing) * dt * .3; let on = 0
      for (let i = 0; i < COUNT; i++) { const to = loose > goAt[i] * .75 ? 1 : 0; gone[i] = clamp(gone[i] + (to ? dt / 3.2 : -dt / 5)); home[i].x = ss(0, 1, gone[i]); home[i].y += dt * (.55 + .75 * M.level); on += 1 - home[i].x } lit = .35 + .65 * on / COUNT },
    draw() { own.uTick.value = tick; own.uSwing.value = swing; own.uLit.value = lit },
    clear(x, y, z) { const r = Math.hypot(x, z); let d = Math.max(r - 3, -y - 15, y - 26); for (const [, s, h] of TIERS) { const dy = Math.max(h - 3 * s - y, y - h - 7.5 * s, 0), dr = Math.max(r - 13 * s, 0); d = Math.min(d, Math.hypot(dy, dr) || -1) } return d },
    dispose() { for (const m of parts) m.geometry.dispose(); metal.dispose(); glass.dispose(); flame.dispose() },
  }
}
