// What Two and a Sun looks like: a lotus that is a bowl, afloat on a lagoon while the day comes up.
// The eye stands still and sees all of it, so a hit can be judged; shade, rings of height and a
// mark on the floor under each ball say where in the bowl everything is.
import * as THREE from "/vendor/three-160.module.js";
import { WIND, WIDE, LONG, DEEP, BALL, SUN, CLOCK, THIRD, height, lips, aim } from "../games/bowl.mjs";

const f = v => v.toFixed(3), SEA = -2.4, DOTS = 16, TRAIL = 200, PETALS = 30;
const LIGHT = `uniform vec3 sun, you, foe, day, dusk; uniform vec4 leanYou, leanFoe, burst; uniform vec2 open; uniform float time, noon, glow;
const float WIDE=${f(WIDE)}, LONG=${f(LONG)}, DEEP=${f(DEEP)}, BALL=${f(BALL)};
vec3 eye(vec3 c){ c=1.-exp(-max(c,0.)*1.5); return max(vec3(0.),mix(vec3(dot(c,vec3(.30,.59,.11))),c,1.42)); }
float shade(vec3 p, vec3 b, vec3 from, float r){ vec3 d=from-p; float l=length(d); d/=l; vec3 m=b-p; float t=dot(m,d); if(t<0.||t>l) return 1.; float s=.15+t*.06; return smoothstep(r-s, r+s, length(m-d*t)); }
float reach(float l){ return glow*16./(3.+l*l*.8); }
const vec3 SKY=vec3(.28,.90,.34);
`;
const superR = (c, s) => (c * c * c * c + s * s * s * s) ** -.25;
export function createView(canvas, { calm = false } = {}) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" }); if (!gl) throw new Error("No WebGL 2");
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, .5, 1, 300), v3 = () => ({ value: new THREE.Vector3() }), v4 = () => ({ value: new THREE.Vector4() });
  const u = { sun: v3(), you: v3(), foe: v3(), day: v3(), dusk: v3(), leanYou: v4(), leanFoe: v4(), burst: v4(), time: { value: 0 }, noon: { value: 0 }, glow: { value: 1 }, open: { value: new THREE.Vector2(3, 3) }, sharp: { value: 1 } };
  const paint = (vertex, fragment, more = {}, options = {}) => new THREE.ShaderMaterial({ uniforms: { ...u, ...more }, vertexShader: vertex, fragmentShader: LIGHT + fragment, ...options });
  const add = (geometry, material, order = 0) => { const m = new THREE.Mesh(geometry, material); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; }, glowing = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const place = "varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }";

  // The lagoon: warm where the day is, deep where it is not, with leaves, blooms and slow lights under it.
  const water = new THREE.PlaneGeometry(150, 150); water.rotateX(-Math.PI / 2); water.translate(0, SEA, 30);
  add(water, paint(place, `varying vec3 p; float h(vec2 v){ return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453); }
    float wave(vec2 v){ return sin(v.x*.9+time*.7+sin(v.y*.7-time*.4)*1.6)*sin(v.y*1.1-time*.5+sin(v.x*.6+time*.3)*1.4); }
    void main(){ vec2 v=p.xz; float w=wave(v*vec2(.45,.9))+.5*wave(v*vec2(1.,2.1)+4.), far=smoothstep(-20.,34.,p.z);
      vec3 deep=mix(vec3(.02,.20,.34),vec3(.02,.46,.52),noon), warm=mix(vec3(.95,.36,.46),vec3(.98,.80,.52),noon); vec3 c=mix(deep,warm,far*far*.8+.05*w); c+=mix(vec3(1.,.55,.40),vec3(1.,.92,.66),noon)*pow(max(0.,w*.5+.40),9.)*(.12+.30*far);
      // Lights that drift below.
      for(int i=0;i<5;i++){ float k=float(i); vec2 at=vec2(sin(time*.05*(1.+k*.3)+k*2.4)*15., -14.+k*9.+cos(time*.07+k*1.7)*6.); float d=length(v-at); vec3 ink=k<1.?vec3(.1,.9,.8):k<2.?vec3(.9,.3,.6):k<3.?vec3(.4,.4,1.):k<4.?vec3(1.,.6,.2):vec3(.2,.9,.5); c+=ink*(.30*exp(-d*d*.18)+.10*exp(-abs(d-2.2-.3*sin(time+k))*2.4)); }
      // Leaves, with a notch and a vein, and a bloom on some.
      vec2 g=v/5.6, id=floor(g); for(int a=0;a<2;a++) for(int b=0;b<2;b++){ vec2 q=id+vec2(a,b)-step(fract(g),vec2(.5))*1.; float r=h(q); if(r>.42) continue; vec2 o=(q+.5+(vec2(h(q+3.1),h(q+7.7))-.5)*.5)*5.6; o+=.12*vec2(sin(time*.6+r*40.),cos(time*.5+r*30.)); vec2 e=v-o; float size=1.1+2.6*r, d=length(e), an=atan(e.y,e.x)+r*30.; float leaf=smoothstep(size,size-.09,d)*smoothstep(.16,.24,abs(mod(an,6.2832)-3.1416)); float vein=.5+.5*cos(an*9.);
        c*=1.-.35*smoothstep(size+.7,size-.1,length(e-vec2(-.25,-.35)))*(1.-leaf); vec3 green=mix(vec3(.05,.44,.32),vec3(.36,.72,.24),noon*.5+.5*h(q+1.3)); c=mix(c,green*(.75+.35*vein*smoothstep(0.,size,d))+vec3(.35,.12,.15)*smoothstep(size-.35,size,d),leaf);
        if(r<.24){ float s=d/(.62+.28*cos(an*8.)); vec3 pink=mix(vec3(1.,.95,.8),mix(vec3(1.,.36,.58),vec3(1.,.72,.35),h(q+9.)),smoothstep(0.,.75,s)); c=mix(c,pink*1.15,smoothstep(1.,.86,s)); } }
      // The shade of the flower, and the light and ripples of a sun that has gone over the lip.
      float out4=pow(pow(abs(v.x)/(WIDE+2.4),4.)+pow(abs(v.y)/(LONG+2.4),4.),.25); c*=1.-.6*smoothstep(1.22,.9,out4); float d=length(v-burst.xy), age=burst.z; c+=day*burst.w*(exp(-d*d*.03/(1.+age*3.))+.9*exp(-abs(d-age*13.)*1.3)+.6*exp(-abs(d-age*8.)*1.6))*exp(-age*1.5);
      gl_FragColor=vec4(eye(c*1.25),1.); }`), -5);

  // Petals round the rim. Each is a little spring that a blow on the wall sets going.
  const springs = Array.from({ length: PETALS }, () => ({ x: 0, v: 0 })), bends = { value: new Float32Array(PETALS) };
  const leaf = new THREE.PlaneGeometry(1, 1, 8, 9); leaf.translate(0, .5, 0); const petals = new THREE.InstancedBufferGeometry(); petals.index = leaf.index; petals.setAttribute("position", leaf.attributes.position); petals.instanceCount = PETALS * 2; petals.setAttribute("n", new THREE.InstancedBufferAttribute(new Float32Array(PETALS * 2).map((_, i) => i), 1));
  add(petals, paint(`attribute float n; uniform float bends[${PETALS}]; uniform float time; varying vec3 p; varying vec2 q; varying float side, low; const float WIDE=${f(WIDE)}, LONG=${f(LONG)}, DEEP=${f(DEEP)};
    void main(){ low=step(${f(PETALS)}-.5,n); float i=mod(n,${f(PETALS)}), a=(i+.5*low)/${f(PETALS)}*6.2831853; vec2 d=vec2(cos(a),sin(a)); float e=pow(pow(d.x,4.)+pow(d.y,4.),-.25); vec2 rim=d*e*vec2(WIDE,LONG); vec2 out2=normalize(vec2(pow(d.x,3.)/WIDE*sign(1.),pow(d.y,3.)/LONG)+d*.25), along=vec2(-out2.y,out2.x);
      float t=position.y, w=position.x; q=vec2(w*2.,t); float bend=bends[int(i)]+.05*sin(time*1.1+i*1.7); float wide=(3.9+low*.8)*sin(3.1416*pow(clamp(t*.93+.07,0.,1.),.62)), len=2.5+low*1.6; float up=(.55-low*.65+bend)*len*t-len*.62*t*t;
      vec2 at=rim+out2*.01+out2*len*t*(.95-.15*bend)+along*w*wide; p=vec3(at.x, DEEP-.16-low*.6+up+.10*w*w*wide, at.y); side=rim.y; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `varying vec3 p; varying vec2 q; varying float side, low; void main(){ float mine=smoothstep(5.,-5.,side); vec3 ink=mix(vec3(1.,.42,.40),vec3(.22,.82,.80),mine); vec3 c=mix(vec3(1.,.93,.82),ink,.50+.50*pow(q.y,.8)); float vein=.90+.10*cos(q.x*22.); c*=vein*(1.-.16*abs(q.x))*(1.-.28*low)*(.70+.40*q.y); vec3 lamp=mix(vec3(1.05,.84,1.02),vec3(1.30,1.22,1.08),noon); float l=length(sun-p); c=c*lamp*.85+c*day*reach(l)*.55; c+=ink*pow(1.-q.y,3.)*.12; gl_FragColor=vec4(eye(c),1.); }`, { bends }, { side: THREE.DoubleSide }));

  const N = 44, M = 112, spots = [], index = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) { const a = i / M * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = superR(c, s) * j / N, x = c * e * WIDE, z = s * e * LONG; spots.push(x, height(x, z), z); if (j < N && i < M) { const k = j * (M + 1) + i; index.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); } }
  const dish = new THREE.BufferGeometry(); dish.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3)); dish.setIndex(index);
  add(dish, paint(place, `varying vec3 p; float line(float g, float w){ float d=fwidth(g); return 1.-smoothstep(w,w+d*1.4,abs(fract(g-.5)-.5)); }
    void mark(inout vec3 c, vec3 b, vec4 lean, vec3 ink){ vec2 e=p.xz-b.xz; float d=length(e); float ring=smoothstep(.13,.02,abs(d-BALL*1.36)); float round=atan(e.x,-e.y)/6.2831853+.5, full=step(.999,lean.w); ring*=mix(.28,1.,step(round,lean.w)); ring=max(ring,full*(.55+.25*sin(time*6.))*smoothstep(.10,.02,abs(d-BALL*1.60))); vec2 to=lean.xy; float m=length(to); float way=m>.02?max(0.,dot(e/max(d,.01),to/m)):0.; float tongue=smoothstep(.93,.985,way)*smoothstep(BALL*1.42,BALL*1.52,d)*smoothstep(BALL*1.6+m*2.7,BALL*1.4+m*2.4,d); c=mix(c,ink,ring*.55+ring*lean.z*.45); c+=ink*tongue*(.75+lean.z*1.2); }
    void main(){ float a=p.x/WIDE, b=p.z/LONG; vec3 n=normalize(vec3(-DEEP*(3.52*a*a*a+.24*a)/WIDE,1.,-DEEP*(3.52*b*b*b+.24*b)/LONG)); float up=p.y/DEEP;
      float mine=smoothstep(2.2,-2.2,p.z+.5*sin(p.x*.9)); vec3 ink=mix(vec3(.98,.40,.38),vec3(.10,.72,.74),mine); vec3 c=mix(vec3(1.,.90,.76),ink,.26+.62*smoothstep(.0,.9,up));
      // Petals pressed into the bowl, and a gold ring for every step of height.
      float an=atan(p.z/LONG,p.x/WIDE)/6.2831853*${f(PETALS)}; float seam=1.-smoothstep(0.,.05+fwidth(an),abs(fract(an)-.5)*-1.+.5); c*=1.-.20*seam*smoothstep(.02,.35,up); c*=.95+.05*cos(an*50.)*smoothstep(.1,.5,up); float rings=line(up*8.,.018)*smoothstep(.04,.07,up); c=mix(c,vec3(.86,.60,.26),rings*.62); float half2=smoothstep(.10,.03,abs(p.z))+smoothstep(.12,.04,abs(length(p.xz)-2.6)); c=mix(c,vec3(.86,.60,.26),min(1.,half2)*.55);
      // The line of each third: a touch from behind your own does not open the far lip.
      c=mix(c,p.z>0.?vec3(1.,.30,.28):vec3(.02,.50,.56),smoothstep(.17,.09,abs(abs(p.z)-${f(THIRD)}))*.75);
      vec3 sky=mix(vec3(.98,.80,1.02),vec3(1.28,1.20,1.08),noon); vec3 d=normalize(SKY); float open2=min(shade(p,you,p+d*30.,BALL),shade(p,foe,p+d*30.,BALL))*shade(p,sun,p+d*30.,${f(SUN)}); float face=max(dot(n,d),0.);
      vec3 s=sun-p; float l=length(s); s/=l; float seen=min(shade(p,you,sun,BALL),shade(p,foe,sun,BALL)); float near=reach(l)*(max(dot(n,s),0.)*.75+.25)*seen;
      vec3 w=normalize(cameraPosition-p), k=normalize(s+w); float wet=pow(max(dot(n,k),0.),60.)*reach(l)*seen;
      vec3 lit=c*sky*(.34+.62*face*(.30+.70*open2))+c*day*near*.95+day*wet*.35; float foot=min(length(p-you)-BALL,length(p-foe)-BALL); lit*=1.-.55*smoothstep(.8,0.,foot); lit*=1.-.4*smoothstep(.7,0.,length(p-sun)-${f(SUN)})*(1.-min(1.,glow));
      mark(lit,you,leanYou,vec3(.05,1.,.92)); mark(lit,foe,leanFoe,vec3(1.,.16,.12));
      // The lips shine while they are open, wider when the time is up.
      float way2=b>0.?open.y:open.x, gate=smoothstep(way2+.12,way2-.12,abs(p.x))*smoothstep(.70,1.02,abs(b)); lit+=(b>0.?vec3(1.,.34,.26):vec3(.10,.95,.95))*gate*(.30+.28*sin(abs(p.z)*5.-time*5.*1.)*.5+.22);
      gl_FragColor=vec4(eye(lit*1.15),1.); }`, {}, { side: THREE.DoubleSide }));

  // The rim is a gold bead that is only there where the sun cannot go over.
  const edge = [], rail = []; const RN = 160; for (let i = 0; i <= RN; i++) { const a = i / RN * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = superR(c, s); for (let k = 0; k < 6; k++) { const t = k / 6 * Math.PI * 2, r = 1 + Math.cos(t) * .16 / 11; edge.push(c * e * WIDE * r, DEEP + .10 + Math.sin(t) * .22, s * e * LONG * r); if (i < RN) { const q = i * 6 + k, z = i * 6 + (k + 1) % 6; rail.push(q, z, q + 6, z, z + 6, q + 6); } } }
  const bead = new THREE.BufferGeometry(); bead.setAttribute("position", new THREE.Float32BufferAttribute(edge, 3)); bead.setIndex(rail); add(bead, paint(place, `varying vec3 p; void main(){ if(abs(p.x)<(p.z>0.?open.y:open.x) && abs(p.z)>LONG*.8) discard; float l=length(sun-p); vec3 c=vec3(.95,.70,.32)*(mix(.55,1.05,noon)+.5*smoothstep(DEEP,DEEP+.3,p.y))*.8+day*reach(l)*.7; gl_FragColor=vec4(eye(c),1.); }`, {}, { side: THREE.DoubleSide }));

  const round = new THREE.SphereGeometry(1, 40, 26), body = `uniform vec3 here; uniform float size; varying vec3 p,n; void main(){ n=position; p=here+position*size; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const pearl = (ink, deep) => { const own = { here: v3(), size: { value: BALL }, spin: { value: new THREE.Matrix4() }, ink: { value: new THREE.Color(...ink) }, deep: { value: new THREE.Color(...deep) }, other: v3(), hot: { value: 0 }, charge: { value: 1 } };
    return { own, turn: new THREE.Quaternion(), was: new THREE.Vector3(), mesh: add(round, paint(body, `uniform mat4 spin; uniform vec3 ink, deep, other; uniform float hot, charge; varying vec3 p,n; void main(){ vec3 m=normalize(n), w=normalize(cameraPosition-p), d=sun-p; float l=length(d); d/=l; vec3 b=(spin*vec4(m,0.)).xyz; float band=smoothstep(.24,.21,abs(b.x+.16*sin(atan(b.y,b.z)*3.))), edge2=smoothstep(.05,.02,abs(abs(b.x+.16*sin(atan(b.y,b.z)*3.))-.26));
      vec3 c=mix(ink,deep,smoothstep(.2,.9,abs(b.x))*.55); float lit2=step(atan(b.y,b.z)/6.2831853+.5,charge), full=step(.999,charge); c=mix(c,mix(deep*.7,vec3(1.,.97,.9),lit2),band); c=mix(c,vec3(.95,.68,.28),edge2); vec3 sky=mix(vec3(1.,.86,1.06),vec3(1.28,1.22,1.12),noon), up2=normalize(SKY); vec3 r=reflect(-w,m); float rim=pow(1.-max(dot(m,w),0.),3.);
      vec3 q=c*sky*(.30+.70*max(dot(m,up2),0.))+c*day*reach(l)*max(dot(m,d),0.)*.9; q+=vec3(1.,.97,.92)*pow(max(dot(r,up2),0.),50.)*.9+day*pow(max(dot(r,d),0.),40.)*reach(l)*1.2+mix(sky,ink,.4)*rim*.5+ink*hot+vec3(1.,.78,.30)*band*full*(.55+.25*sin(time*6.)); gl_FragColor=vec4(eye(q*1.1),1.); }`, own)) }; };
  const you = pearl([.04, .74, .76], [.02, .22, .42]), foe = pearl([1, .27, .22], [.45, .03, .16]);
  const star = add(round, paint(body, `varying vec3 p,n; float h(vec3 q){ return sin(q.x)*sin(q.y)*sin(q.z); } void main(){ vec3 m=normalize(n), w=normalize(cameraPosition-p), q=m*4.+vec3(0.,time*.7,time*.4); float b=h(q)+.5*h(q*2.1+1.7), e=max(dot(m,w),0.); gl_FragColor=vec4(mix(vec3(1.,.50,.08),vec3(1.,.96,.70),smoothstep(.12,.85,e+b*.2)),1.); }`, { here: v3(), size: { value: SUN } }));
  const halo = add(new THREE.PlaneGeometry(2, 2), paint(`uniform vec3 here; uniform float size; varying vec2 q; void main(){ q=position.xy; vec4 v=viewMatrix*vec4(here,1.); v.xy+=position.xy*size; v.z+=1.; gl_Position=projectionMatrix*v; }`, `varying vec2 q; void main(){ float e=max(0.,1.-length(q)); gl_FragColor=vec4(day*(e*e*e*.55+e*e*.12)*glow,1.); }`, { here: v3(), size: { value: 3 } }, glowing), 5);

  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), paint(`void main(){ gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }`, `uniform vec3 ink; void main(){ gl_FragColor=vec4(ink,1.); }`, { ink: { value: new THREE.Color() } }), DOTS); beads.frustumCulled = false; beads.renderOrder = 3; scene.add(beads); const pose = new THREE.Matrix4();

  // Streamers behind the sun, each link pulled only by the one before it.
  const LINKS = 22, STRANDS = 3, silk = new THREE.BufferGeometry(), silkAt = new THREE.BufferAttribute(new Float32Array(LINKS * STRANDS * 6), 3).setUsage(THREE.DynamicDrawUsage), k1 = new Float32Array(LINKS * STRANDS * 2), weave = []; for (let c = 0; c < STRANDS; c++) for (let i = 0; i < LINKS; i++) { const n = (c * LINKS + i) * 2; k1[n] = k1[n + 1] = i / (LINKS - 1); if (i < LINKS - 1) weave.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
  silk.setAttribute("position", silkAt); silk.setAttribute("k", new THREE.BufferAttribute(k1, 1)); silk.setIndex(weave); const chains = Array.from({ length: STRANDS }, () => Array.from({ length: LINKS }, () => ({ x: 0, y: 0, z: 0 })));
  add(silk, paint(`attribute float k; varying float h; void main(){ h=k; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, `varying float h; void main(){ gl_FragColor=vec4(mix(vec3(1.,.85,.45),vec3(1.,.35,.12),h),(1.-h)*.8); }`, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), 4);
  const trail = (at, now, fresh) => chains.forEach((chain, c) => { const a0 = c / STRANDS * 6.283 + now * 2; let px = at.x + Math.cos(a0) * SUN * .45, py = at.y + .1, pz = at.z + Math.sin(a0) * SUN * .45; chain.forEach((q, i) => { if (fresh) Object.assign(q, { x: px, y: py, z: pz }); q.x += Math.sin(now * 5 + i * .6 + c * 2) * .012; q.z += Math.cos(now * 4.4 + i * .5 + c) * .012; const dx = q.x - px, dy = q.y - py, dz = q.z - pz, d = Math.hypot(dx, dy, dz) || 1, most = i ? .21 : .01; if (d > most) { q.x = px + dx / d * most; q.y = py + dy / d * most; q.z = pz + dz / d * most; } const w = .20 * (1 - i / LINKS), l = Math.hypot(dx, dz) || 1, n = (c * LINKS + i) * 2; silkAt.setXYZ(n, q.x - dz / l * w, q.y + .05, q.z + dx / l * w); silkAt.setXYZ(n + 1, q.x + dz / l * w, q.y + .05, q.z - dx / l * w); px = q.x; py = q.y; pz = q.z; }); });

  const dust = new THREE.BufferGeometry(), dustAt = new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3).setUsage(THREE.DynamicDrawUsage), dustLook = new THREE.BufferAttribute(new Float32Array(TRAIL * 4), 4).setUsage(THREE.DynamicDrawUsage), flying = Array.from({ length: TRAIL }, () => ({ t: 9, life: 1, size: 0, c: [1, 1, 1], x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0 })); let next = 0; dust.setAttribute("position", dustAt); dust.setAttribute("look", dustLook);
  { const m = new THREE.Points(dust, paint(`attribute vec4 look; uniform float sharp; varying vec3 c; void main(){ c=look.rgb; vec4 v=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(24.*sharp,sharp*look.a*900./max(1.,-v.z)); }`, `varying vec3 c; void main(){ float l=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c*max(0.,1.-l*l),1.); }`, {}, glowing)); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); }
  const throws = (at, n, speed, size, c, life = .6, rise = 1) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = speed * (.3 + Math.random()); Object.assign(flying[next++ % TRAIL], { t: 0, life: life * (.5 + Math.random()), size: size * (.5 + Math.random()), c, x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * v, vy: speed * rise * Math.random(), vz: Math.sin(a) * v }); } };
  const AQUA = [.25, 1, .95], CORAL = [1, .35, .28], GOLD = [1, .75, .3], put = (b, r) => new THREE.Vector3(-b.x, height(b.x, b.z) + r, b.z);

  const step = new THREE.Quaternion(), axis = new THREE.Vector3(), back = { jolt: 0, flare: 0, x: 0 }; let was = null, noon = 0;
  return {
    size(w, h, sharp) { renderer.resetState(); /* Another 3D game may have drawn here since. */ renderer.setPixelRatio(sharp); renderer.setSize(w, h, false); u.sharp.value = sharp * h / 785; camera.aspect = w / h; fit(camera, w, h); },
    get cost() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
    draw({ s, session, juice }, dt = 1 / 60) {
      const fresh = !was || was.s !== s && s.t < was.t; if (fresh) { was = { hits: 0, foeHits: 0, goalAt: s.goalAt, wall: 0, wait: 0 }; for (const q of flying) q.t = 9; noon = 0; u.burst.value.set(0, 0, 99, 0); for (const p of [you, foe]) p.turn.identity(); }
      const at = put(s.sun, SUN), fallen = s.goal ? 1.7 - s.pause : 0; if (s.goal) { at.y = Math.max(SEA - 1.5, DEEP + SUN + fallen * 5 - fallen * fallen * 22); } const moved = fresh || was.wait <= 0 && s.wait > 0; // A new kick-off, not a throw.
      for (const [p, b, l, mind] of [[you, s.you, s.lean, null], [foe, s.foe, s.their, s.mind]]) {
        const now = put(b, BALL); if (!moved) { const dx = now.x - p.was.x, dz = now.z - p.was.z, d = Math.hypot(dx, dz); if (d > 1e-5) { axis.set(dz / d, 0, -dx / d); step.setFromAxisAngle(axis, d / BALL); p.turn.premultiply(step); } } p.was.copy(now); p.own.here.value.copy(now); p.own.spin.value.makeRotationFromQuaternion(p.turn).transpose();
        const keen = mind ? mind.plan === "shoot" ? .6 + .4 * Math.sin(s.real * 18) : 0 : 0, mark = mind ? u.leanFoe : u.leanYou; const go = mind && mind.go && mind.wind > 0 ? mind.go : null; if (go) mark.value.set(go.x * 1.9, -go.z * 1.9, 1, b.charge); else mark.value.set(-l.x, l.z, keen, b.charge); p.own.charge.value = b.charge; if (go) p.own.hot.value = .7 * (1 - mind.wind / WIND);
        if (b.dash > 0) throws(now, 3, 2.2, .16, mind ? CORAL : AQUA, .45, .5); p.own.hot.value += ((mind && mind.plan === "shoot" ? .16 : 0) - p.own.hot.value) * Math.min(1, dt * 8);
      }
      u.you.value.copy(you.was); u.foe.value.copy(foe.was); u.sun.value.copy(at);
      if (s.hits > was.hits || s.foeHits > was.foeHits) { throws(at, 12, 7, .10, s.hits > was.hits ? AQUA : CORAL); throws(at, 8, 5, .12, GOLD); back.flare = 1; }
      if (s.goalAt > was.goalAt) { const spill = { x: at.x, y: DEEP + 1, z: Math.sign(at.z) * (LONG + 1) }; throws(spill, 70, 12, .16, GOLD, 1.3, 1.3); throws(spill, 40, 9, .14, s.goal > 0 ? AQUA : CORAL, 1.5, 1.5); u.burst.value.set(at.x, Math.sign(at.z) * (LONG + 4), -.3, 1.4); back.flare = 2; springs.forEach((q, i) => { const a = (i + .5) / PETALS * 6.283; q.v += 5 + 5 * Math.sin(a) * Math.sign(at.z); }); }
      // The wall is struck: the petals there are thrown out and swing back.
      const speed = Math.hypot(s.sun.vx, s.sun.vz), gone = Math.hypot(s.sun.vx - (was.vx ?? 0), s.sun.vz - (was.vz ?? 0)); springs.forEach((q, i) => { const a = (i + .5) / PETALS * 6.283, c = Math.cos(a), b = Math.sin(a), e = superR(c, b), dx = c * e * WIDE - at.x, dz = b * e * LONG - at.z, near = Math.exp(-(dx * dx + dz * dz) * .16); if (gone > 3 && !moved) q.v += near * Math.min(14, gone * .9); q.v += near * speed * dt * 2.2; q.v += (-q.x * 70 - q.v * 5) * Math.min(dt, .03); q.x = Math.max(-.6, Math.min(1.1, q.x + q.v * Math.min(dt, .03))); bends.value[i] = q.x * .8; });
      Object.assign(was, { s, t: s.t, hits: s.hits, foeHits: s.foeHits, goalAt: s.goalAt, wait: s.wait, vx: s.sun.vx, vz: s.sun.vz }); back.flare *= Math.exp(-4 * dt); u.burst.value.z += dt;
      const late = Math.min(1, s.clock / CLOCK); noon += (.12 + .88 * late - noon) * (fresh ? 1 : Math.min(1, dt)); u.noon.value = noon; u.time.value = s.real; u.day.value.set(1, .56 + .2 * noon, .20 + .2 * noon); u.glow.value = (1.15 - .25 * noon) * (1 + back.flare * .3) * (s.goal ? Math.max(0, 1 - fallen * .5) : 1); 
      // A lip is shut by the gold bead closing over it from both ends, and opens the same way.
      const { near, far } = lips(s), quick = fresh || moved ? 1 : 1 - Math.exp(-16 * dt); u.open.value.x += ((near || -.3) - u.open.value.x) * quick; u.open.value.y += ((far || -.3) - u.open.value.y) * quick;
      star.material.uniforms.here.value.copy(at); star.material.uniforms.size.value = SUN * (1 + back.flare * .06); halo.material.uniforms.here.value.copy(at); halo.material.uniforms.size.value = 2.5 + back.flare * .9;

      const { hit, line } = aim(s), ink = beads.material.uniforms.ink.value; if (line.over > 0) ink.setRGB(1, 1, .9); else if (line.over < 0) ink.setRGB(.45, 0, .06); else ink.setRGB(.03, .15, .36);
      for (let n = 0; n < DOTS; n++) { const q = line[2 + n * 5], r = q && hit ? Math.min(1, (1 - hit.t) * 3) * (line.over ? .40 : .28) * (1 - n / DOTS * .5) : 0; pose.makeScale(r, r, r); if (q) pose.setPosition(-q.x, height(q.x, q.z) + .4, q.z); beads.setMatrixAt(n, pose); } beads.instanceMatrix.needsUpdate = true;
      trail(at, s.real, moved); silkAt.needsUpdate = true;
      flying.forEach((q, j) => { q.t += dt; const e = Math.max(0, 1 - q.t / q.life); if (e) { q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vy -= 16 * dt; } dustAt.setXYZ(j, q.x, q.y, q.z); dustLook.setXYZW(j, q.c[0] * e, q.c[1] * e, q.c[2] * e, e ? q.size : 0); }); dustAt.needsUpdate = dustLook.needsUpdate = true;
      const shaken = calm ? 0 : juice.force * .25; camera.position.copy(camera.userData.home); camera.position.x += (Math.random() - .5) * shaken; camera.position.y += (Math.random() - .5) * shaken; renderer.render(scene, camera);
    },
  };
}
// Stand back just far enough that the whole rim fits, between the score above and the thumb below.
export function fit(camera, w, h, pitch = .93, top = Math.max(.165, 100 / h), foot = .09) {
  const rim = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = superR(c, s); rim.push(new THREE.Vector3(-c * e * (WIDE + .3), DEEP, s * e * (LONG + .3))); }
  camera.clearViewOffset(); for (let far = 20; far < 150; far += .5) {
    camera.position.set(0, Math.sin(pitch) * far, -Math.cos(pitch) * far); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); const q = rim.map(v => v.clone().project(camera)), ys = q.map(v => v.y), high = Math.max(...ys), low = Math.min(...ys);
    if (Math.max(...q.map(v => Math.abs(v.x))) < .995 && (high - low) / 2 < 1 - top - foot) { camera.setViewOffset(w, h, 0, (foot - top - (high + low) / 2) / 2 * h, w, h); break; }
  }
  (camera.userData.home ??= new THREE.Vector3()).copy(camera.position); camera.updateProjectionMatrix();
}
