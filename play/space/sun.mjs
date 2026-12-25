// What Little Sun looks like. The rules say where things are; this lights them. Every shadow and
// shine is worked out from the one sun, in the shader that draws the thing, so there is no
// shadow map, no second pass and no picture to download.
import * as THREE from "/vendor/three-160.module.js";
import { PIPE, YOU, SUN, RS, RY, RIM, WALL, ahead, drive, spot, through, wants } from "../games/sun.mjs";

// The pipe winds, but only in the picture: the rules run down a straight one. Everything is bent
// by the same line, measured from where you are.
const BEND = `uniform float at;
vec2 line(float z){ return vec2(sin(z*.0105)*24.+sin(z*.0231+1.)*7., sin(z*.0083+2.)*13.-z*.11); }
vec3 bend(vec3 p){ vec2 c=line(at), d=line(at+.5)-line(at-.5); float q=p.z-at; return vec3(p.xy+(line(p.z)-c-d*q)*smoothstep(0.,30.,q)*.9, p.z); }
`;
const f = v => v.toFixed(3), LIGHT = `uniform vec3 sun, you, tone, rock, far; uniform float glow, pulse, time; const float YOU=${f(YOU)}; const float SUN=${f(SUN)};
// How much of the sun this spot can see past the ball. The edge softens with distance, as real shade does.
float seen(vec3 p){ vec3 d=sun-p; float l=length(d); d/=l; vec3 m=you-p; float t=dot(m,d); if(t<0.||t>l) return 1.; float s=.12+t*.045; return smoothstep(YOU-s, YOU+s, length(m-d*t)); }
float reach(float l){ return glow*25./(4.6+l*l*.46); }
// Bright things bend towards white without ever going flat.
vec3 eye(vec3 c){ return 1.-exp(-c*1.25); }
vec3 mist(vec3 c, float z, float at){ float q=clamp((z-at)/200.,0.,1.); return mix(c, far, q*q*(3.-2.*q)); }
`;
const TRAIL = 220, MOTES = 110, DOTS = 26;

export function createView(canvas, { calm = false } = {}) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" }); if (!gl) throw new Error("No WebGL 2");
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(76, .5, .1, 420), aim = new THREE.Vector3(), v3 = () => ({ value: new THREE.Vector3() }), tint = () => ({ value: new THREE.Color() });
  const u = { at: { value: 0 }, sun: v3(), you: v3(), tone: tint(), rock: tint(), far: tint(), high: tint(), glow: { value: 1 }, pulse: { value: -99 }, time: { value: 0 }, sharp: { value: 1 } };
  const paint = (vertex, fragment, more = {}, options = {}) => new THREE.ShaderMaterial({ uniforms: { ...u, ...more }, vertexShader: (/uniform[^;]*\bsun\b/.test(vertex) ? "" : "uniform vec3 sun; uniform float time;\n") + BEND + vertex, fragmentShader: LIGHT + fragment, ...options });
  const add = (geometry, material, order = 0) => { const m = new THREE.Mesh(geometry, material); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
  const glowing = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

  // The night: one large triangle behind everything.
  const sheet = new THREE.BufferGeometry(); sheet.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const tip = { value: new THREE.Vector4() };
  add(sheet, paint(`varying vec2 q; void main(){ q=position.xy; gl_Position=vec4(position.xy,1.,1.); }`, `uniform vec3 high; uniform vec4 tip; varying vec2 q;
    float h(vec2 v){ return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453); }
    void main(){ vec2 p=vec2(q.x*tip.z,q.y); p=vec2(p.x*tip.x-p.y*tip.y,p.x*tip.y+p.y*tip.x); float y=p.y-.02; vec3 c=mix(far,high,smoothstep(-.05,.95,y)); c+=tone*glow*.10*exp(-abs(y)*5.);
      for(int i=0;i<2;i++){ float k=float(i), x=p.x+tip.w*(.3+.2*k), mid=.40+.22*k+.10*sin(x*2.3+time*.16+k*2.)+.05*sin(x*5.1-time*.23), up=y-mid; float veil=exp(-max(up,0.)*5.5)*smoothstep(-.05,.03,up)*(.55+.45*sin(x*21.+sin(x*4.+time*.3)*3.+k)); c+=mix(vec3(.05,.55,.45),vec3(.62,.16,.62),clamp(up*2.6+.35*k,0.,1.))*veil*.34*(.6+.4*glow); }
      vec2 g=(p+vec2(tip.w,0.))*26., i=floor(g); float s=h(i); vec2 o=fract(g)-.5-(vec2(h(i+3.),h(i+7.))-.5)*.7; c+=vec3(.75,.8,1.)*step(.86,s)*smoothstep(.075,.0,length(o))*(.35+.65*h(i+11.))*smoothstep(.05,.5,y);
      vec2 m=p-vec2(.30-tip.w*.5,.60); float mr=length(m); float disc=smoothstep(.172,.166,mr), dark=smoothstep(.150,.185,length(m-vec2(-.055,.035))); c=mix(c,mix(high*1.6,vec3(.78,.72,.86),dark*(.8+.2*sin(m.x*60.)*sin(m.y*47.))),disc); c+=vec3(.30,.26,.40)*exp(-max(0.,mr-.16)*9.)*.35*(1.-disc);
      gl_FragColor=vec4(c,1.); }`, { tip }, { depthTest: false, depthWrite: false }), -10);

  // The pipe is one mesh, fine near you and coarse far off, that is always around you.
  const pipe = new THREE.PlaneGeometry(1, 1, 44, 110); { const p = pipe.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) * 2 * RIM, z = (p.getY(i) + .5) ** 1.7 * 240 - 13; p.setXYZ(i, Math.sin(a) * PIPE, -Math.cos(a) * PIPE, z); } }
  add(pipe, paint(`varying vec3 p; void main(){ p=vec3(position.xy,position.z+at); gl_Position=projectionMatrix*viewMatrix*vec4(bend(p),1.); }`, `uniform float at; varying vec3 p;
    float cut(float g, float w){ float d=fwidth(g); return (1.-smoothstep(w, w+d*1.5, abs(fract(g-.5)-.5)))*(1.-smoothstep(.12,.5,d)); }
    void main(){ vec3 n=normalize(vec3(-p.xy,0.)); float a=atan(p.x,-p.y), side=abs(a);
      float ribs=cut(p.z/6.5,.013), runs=cut(a*3.5,.012)*step(side,1.86); float slab=fract(sin(mod(floor(p.z/6.5),97.)*12.98+floor(a*3.5)*78.2)*437.5);
      vec3 d=sun-p; float l=length(d); d/=l; float open=seen(p), near=reach(l), lay=max(dot(n,d),0.)*.8+.2;
      vec3 w=normalize(vec3(cameraPosition.xy,cameraPosition.z)-p), k=normalize(d+w); float wet=pow(max(dot(n,k),0.),38.)*(.55+.45*slab);
      float h2=fract(slab*7.31); vec3 glaze=mix(rock, h2<.33?vec3(.04,.66,.68):h2<.66?vec3(1.,.24,.34):vec3(.42,.22,1.), .22+.50*step(.70,slab));
      vec3 c=glaze*(.20+.08*slab)*(1.-.45*max(ribs,runs)); c+=glaze*(tone*.72+.28*glow)*near*lay*open*(.95+.35*slab)*(1.-.6*max(ribs,runs)); c+=tone*wet*near*open*.30;
      // Where each ball touches the wall.
      float mine=length(p-you)-YOU, its=l-SUN; c*=1.-.75*smoothstep(.95,.0,mine)*(.4+.6*open); c+=tone*glow*smoothstep(2.2,0.,its)*.5;
      // A blow and a ring each send a band of light down the pipe.
      float run=p.z-pulse; c+=mix(tone,glaze*2.,.6)*exp(-run*run*.02)*.42*(1.+2.*ribs)*step(-90.,pulse-at+90.);
      float lip=smoothstep(1.88,1.93,side); c=mix(c, rock*.55+tone*(near*.9+.05), lip);
      gl_FragColor=vec4(mist(eye(c),p.z,at),1.); }`, {}, { side: THREE.DoubleSide }));

  const here = () => ({ here: v3() }), round = new THREE.SphereGeometry(1, 40, 26);
  const spin = { value: new THREE.Matrix4() }, body = `uniform vec3 here; uniform float size; varying vec3 p,n,o; void main(){ n=position; o=position; p=here+position*size; gl_Position=projectionMatrix*viewMatrix*vec4(bend(p),1.); }`;
  // You: heavy polished iron with a cut band, so it can be seen to roll.
  const me = add(round, paint(body, `uniform mat4 spin; uniform vec3 high; varying vec3 p,n; void main(){ vec3 m=normalize(n), w=normalize(cameraPosition-p), d=sun-p; float l=length(d); d/=l; vec3 b=(spin*vec4(m,0.)).xyz;
      float band=smoothstep(.17,.15,abs(b.x)), dent=smoothstep(.09,.07,abs(abs(b.x)-.17)); float near=reach(l), face=max(dot(m,d),0.); vec3 r=reflect(-w,m);
      vec3 room=mix(rock*.35, high*1.5+far*.4, smoothstep(-.3,.8,r.y)); room+=tone*near*.5*pow(max(dot(r,d),0.),3.);
      float rim=pow(1.-max(dot(m,w),0.),3.); vec3 c=room*(.45+.55*rim)+vec3(.05,.055,.075); c+=tone*near*face*.30; c+=vec3(1.,.95,.85)*pow(max(dot(r,d),0.),60.)*near*1.4;
      c=mix(c, c*.35+tone*(.18+.5*glow*.4), band); c*=1.-.6*dent; c*=.55+.45*smoothstep(-1.,.2,dot(m,normalize(vec3(-you.xy,0.)))); gl_FragColor=vec4(eye(c*1.25),1.); }`, { ...here(), size: { value: YOU }, spin }));
  const star = add(round, paint(body, `varying vec3 p,n; float h(vec3 q){ return sin(q.x)*sin(q.y)*sin(q.z); } void main(){ vec3 m=normalize(n), w=normalize(cameraPosition-p); vec3 q=m*4.+vec3(0.,time*.7,time*.4); float b=h(q)+.5*h(q*2.1+1.7)+.25*h(q*4.3);
      float e=max(dot(m,w),0.); vec3 c=mix(tone*1.15, vec3(1.,.97,.86), smoothstep(.15,.9,e+b*.22)); gl_FragColor=vec4(c*(.45+.55*min(1.,glow*1.2)),1.); }`, { ...here(), size: { value: SUN } }));
  const card = `uniform vec3 here; uniform float size; varying vec2 q; void main(){ q=position.xy; vec4 v=viewMatrix*vec4(bend(here),1.); v.xy+=position.xy*size; v.z+=1.2; gl_Position=projectionMatrix*v; }`;
  const halo = add(new THREE.PlaneGeometry(2, 2), paint(card, `varying vec2 q; void main(){ float l=length(q), e=max(0.,1.-l); gl_FragColor=vec4(tone*(e*e*e*.42+e*.08)*glow,1.); }`, { ...here(), size: { value: 5 } }, glowing), 5);

  const hoop = new THREE.TorusGeometry(1, .075, 10, 56), film = new THREE.CircleGeometry(1, 40), rings = Array.from({ length: 14 }, () => {
    const own = { ...here(), size: { value: 1 }, ink: tint(), hot: { value: 0 }, fade: { value: 1 } }, place = `uniform vec3 here; uniform float size; varying vec3 p; varying vec2 q; void main(){ q=position.xy; p=here+position*size; gl_Position=projectionMatrix*viewMatrix*vec4(bend(p),1.); }`;
    return { own, bar: add(hoop, paint(place, `uniform vec3 ink; uniform float hot,fade,at; varying vec3 p; void main(){ gl_FragColor=vec4(mix(ink*(.95+hot*.9),far,clamp((p.z-at)/300.,0.,.5))*fade,1.); }`, own, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 3), skin: add(film, paint(place, `uniform vec3 ink; uniform float hot,fade; varying vec2 q; void main(){ float l=length(q); gl_FragColor=vec4(ink*(pow(l,4.)*.34+.05+hot*.20)*fade,1.); }`, own, { ...glowing, side: THREE.DoubleSide }), 2) };
  });

  // Beads of light show where the sun goes if you strike with the thumb where it is.
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), paint(`varying float k; void main(){ vec4 w=instanceMatrix*vec4(position,1.); k=length(instanceMatrix[0].xyz); gl_Position=projectionMatrix*viewMatrix*vec4(bend(w.xyz),1.); }`, `uniform vec3 ink; varying float k; void main(){ gl_FragColor=vec4(ink,1.); }`, { ink: tint() }), DOTS); beads.frustumCulled = false; scene.add(beads); const pose = new THREE.Matrix4();

  // What grows on the rims is blown about by the sun as it goes by, and leans in its wake for a while.
  // Jellies drift overhead; their arms hang behind the bell the way the air took them.
  const LIFE = `attribute vec4 root, look; attribute vec3 hue; varying vec3 ink; varying float k; varying vec3 p;
    void main(){ float t=position.y; k=t; ink=hue; float far=root.w; vec3 o=vec3(root.xy, at-12.+mod(root.z-at+12.,far)); float hang=look.y;
      float pulse=time*look.z+look.w, beat=sin(pulse), behind=sun.z-o.z, gust=exp(-behind*behind*(behind>0.?.012:.09))*(hang>0.?1.:.0), sway=sin(time*1.7+look.w+t*2.6+o.z*.3);
      float wide=look.x*(hang>0. ? (.35*(1.-t*.7)+1.9*exp(-(t-.92)*(t-.92)*90.)) : (1.-t)*.8);
      vec3 q=o; q.x+=position.x*wide; q.y+=t*hang; float bend2=t*t; q.x+=bend2*(sign(o.x)*(.9+gust*2.6*(1.+.5*sin(time*13.+look.w)))+sway*.35)*abs(hang)*.22; q.z+=bend2*abs(hang)*(gust*.55+.10*sway);
      if(hang<0.){ q.y+=.35*sin(pulse); q.x+=sin(t*5.-pulse*1.1+look.w*3.)*t*.55; q.z-=t*t*1.6; }
      p=q; gl_Position=projectionMatrix*viewMatrix*vec4(bend(q),1.); }`;
  const HUES = ["#ff5d73", "#19d3c5", "#ffb23e", "#9a6bff", "#ff7ad1", "#58e08a"].map(c => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace));
  const crowd = (count, each, geometry, fragment, vertex = LIFE, options = {}) => { const g = new THREE.InstancedBufferGeometry(); g.index = geometry.index; g.setAttribute("position", geometry.attributes.position); if (geometry.attributes.normal) g.setAttribute("normal", geometry.attributes.normal); g.instanceCount = count; const root = new Float32Array(count * 4), look = new Float32Array(count * 4), hue = new Float32Array(count * 3); for (let i = 0; i < count; i++) { const [a, b, c] = each(i); root.set(a, i * 4); look.set(b, i * 4); hue.set([c.r, c.g, c.b], i * 3); }
    for (const [name, list, n] of [["root", root, 4], ["look", look, 4], ["hue", hue, 3]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(list, n)); return add(g, paint(vertex, fragment, {}, { side: THREE.DoubleSide, ...options }), options.transparent ? 1 : 0); };
  const blade = new THREE.PlaneGeometry(1, 1, 2, 12); blade.translate(0, .5, 0); const lip = spot(RIM, PIPE), any = (a, b) => a + Math.random() * (b - a);
  crowd(190, i => { const side = i % 2 ? 1 : -1, tall = any(1.2, 2.6) * (Math.random() < .2 ? 1.7 : 1); return [[side * (lip.x + any(.05, 1.6)), lip.y - any(0, .5), i * .95 + any(-.6, .6), 180], [any(.11, .2), tall, 1, any(0, 6.3)], HUES[(Math.floor(i / 14) + (Math.random() < .3 ? 1 : 0)) % 6]]; }, blade,
    `uniform float at; varying vec3 ink,p; varying float k; void main(){ float l=length(sun-p); float tip2=smoothstep(.72,.95,k); vec3 c=ink*(.10+.16*k)+ink*tip2*.75+(ink*.6+tone*.5)*reach(l)*.55*(.3+.7*k); gl_FragColor=vec4(mist(eye(c),p.z,at),1.); }`);
  const DRIFT = Array.from({ length: 9 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * any(4, 15), y: any(8.5, 16), z: i * 26 + any(-6, 6), size: any(1.1, 2.5), phase: any(0, 6.3), beat: any(1.6, 2.4), hue: HUES[(i * 5 + 1) % 6] })), dome = new THREE.SphereGeometry(1, 24, 12, 0, 6.2832, 0, 1.75);
  crowd(DRIFT.length, i => { const d = DRIFT[i]; return [[d.x, d.y, d.z, 234], [d.size, 0, d.beat, d.phase], d.hue]; }, dome, `uniform float at; varying vec3 ink,p; varying float k; void main(){ float l=length(sun-p); vec3 c=ink*(.10+.95*k*k)+vec3(1.)*pow(k,6.)*.35+(ink*.6+tone*.4)*reach(l)*.5; float fog=1.-clamp((p.z-at)/215.,0.,1.); gl_FragColor=vec4(eye(c)*fog*fog,1.); }`,
    `attribute vec4 root,look; attribute vec3 hue; varying vec3 ink,p; varying float k; void main(){ ink=hue; float s=sin(time*look.z+look.w), open=1.+.16*s*(1.-position.y); vec3 o=vec3(root.x,root.y+.35*s,at-12.+mod(root.z-at+12.,root.w)); vec3 q=o+vec3(position.x*open,position.y*(.82-.14*s),position.z*open)*look.x; p=q; vec4 v=viewMatrix*vec4(bend(q),1.); vec3 n=normalize(mat3(viewMatrix)*normal); k=1.-abs(dot(n,normalize(v.xyz))); gl_Position=projectionMatrix*v; }`, glowing);
  crowd(DRIFT.length * 7, i => { const d = DRIFT[Math.floor(i / 7)], a = i % 7 / 7 * 6.283, w = d.size * .62; return [[d.x + Math.cos(a) * w, d.y - d.size * .12, d.z + Math.sin(a) * w, 234], [.14 * d.size, -d.size * any(2, 3.6), d.beat, d.phase + a * .12], d.hue]; }, blade, `uniform float at; varying vec3 ink,p; varying float k; void main(){ float fog=1.-clamp((p.z-at)/215.,0.,1.); gl_FragColor=vec4(ink*(1.-k)*.55*fog*fog,1.); }`, LIFE, glowing);

  // The sun trails three streamers. Each link is only pulled by the one before it, so a swing
  // runs down them and they are still turning when the sun has turned back.
  const LINKS = 26, STRANDS = 3, silk = new THREE.BufferGeometry(), silkAt = new THREE.BufferAttribute(new Float32Array(LINKS * STRANDS * 6), 3).setUsage(THREE.DynamicDrawUsage), along = new Float32Array(LINKS * STRANDS * 2), weave = [];
  for (let c = 0; c < STRANDS; c++) for (let i = 0; i < LINKS; i++) { const n = (c * LINKS + i) * 2; along[n] = along[n + 1] = i / (LINKS - 1); if (i < LINKS - 1) weave.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
  silk.setAttribute("position", silkAt); silk.setAttribute("k", new THREE.BufferAttribute(along, 1)); silk.setIndex(weave); const chains = Array.from({ length: STRANDS }, () => Array.from({ length: LINKS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 })));
  add(silk, paint(`attribute float k; varying float h; void main(){ h=k; gl_Position=projectionMatrix*viewMatrix*vec4(bend(position),1.); }`, `varying float h; void main(){ gl_FragColor=vec4(mix(vec3(1.,.9,.65),tone,min(1.,h*2.))*(1.-h)*(.35+.65*(1.-h))*.85*min(1.,glow),1.); }`, {}, { ...glowing, side: THREE.DoubleSide }), 4);
  const trail = (sun, dt, now, fresh) => chains.forEach((chain, c) => {
    const turn2 = c / STRANDS * 6.283 + now * 2.1; let px = sun.x + Math.cos(turn2) * SUN * .55, py = sun.y + Math.sin(turn2) * SUN * .55, pz = sun.z - SUN * .3;
    chain.forEach((q, i) => {
      if (fresh) Object.assign(q, { x: px, y: py, z: pz - i * .2, vx: 0, vy: 0, vz: 0 }); const steps = 2, h = Math.min(dt, .04) / steps;
      for (let n = 0; n < steps; n++) { q.vx += (Math.sin(now * 5 + i * .5 + c * 2) * 5 - q.vx * 3.2) * h; q.vy += (Math.cos(now * 4.3 + i * .45 + c) * 5 - 2 - q.vy * 3.2) * h; q.vz -= q.vz * 3.2 * h; q.x += q.vx * h; q.y += q.vy * h; q.z += q.vz * h; }
      const dx = q.x - px, dy = q.y - py, dz = q.z - pz, d = Math.hypot(dx, dy, dz) || 1, most = i ? .27 : .02; if (d > most) { const f2 = most / d - 1; q.x += dx * f2; q.y += dy * f2; q.z += dz * f2; if (dt > 0) { q.vx += dx * f2 / dt * .22; q.vy += dy * f2 / dt * .22; q.vz += dz * f2 / dt * .22; const v = Math.hypot(q.vx, q.vy, q.vz); if (v > 40) { q.vx *= 40 / v; q.vy *= 40 / v; q.vz *= 40 / v; } } }
      const l = Math.hypot(q.x, q.y), over = l - PIPE + .12; if (over > 0 && Math.abs(Math.atan2(q.x, -q.y)) < RIM) { q.x -= q.x / l * over; q.y -= q.y / l * over; }
      const w = .26 * (1 - i / LINKS) + .03, a = turn2 + i * .22, n = (c * LINKS + i) * 2; silkAt.setXYZ(n, q.x + Math.cos(a) * w, q.y + Math.sin(a) * w, q.z); silkAt.setXYZ(n + 1, q.x - Math.cos(a) * w, q.y - Math.sin(a) * w, q.z); px = q.x; py = q.y; pz = q.z;
    });
  });

  // Sparks fly and fade. Motes hang still in the air, so speed can be seen by them.
  const spots = (count, size) => { const g = new THREE.BufferGeometry(), place = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage), look = new THREE.BufferAttribute(new Float32Array(count * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute("position", place); g.setAttribute("look", look);
    const m = new THREE.Points(g, paint(`attribute vec2 look; uniform float sharp; varying vec2 k; void main(){ k=look; vec4 v=viewMatrix*vec4(bend(position),1.); gl_Position=projectionMatrix*v; gl_PointSize=min(22.*sharp, sharp*look.x*${f(size)}/max(1.,-v.z)); }`, `varying vec2 k; void main(){ float l=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(tone,vec3(1.),k.y*.6)*k.y*max(0.,1.-l*l),1.); }`, {}, glowing)); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return { place, look }; };
  const sparks = spots(TRAIL, 190), motes = spots(MOTES, 260), alive = Array.from({ length: TRAIL }, () => ({ t: 9, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0 })), hang = Array.from({ length: MOTES }, () => ({ x: (Math.random() - .5) * 15, y: Math.random() * 13 - 4.5, z: Math.random() * 110 })); let nextSpark = 0;
  const throws = (from, n, speed, size, forward = 0, life = .7) => { for (let i = 0; i < n; i++) { const k = alive[nextSpark++ % TRAIL], a = Math.random() * 6.283, b = Math.random() * 2 - 1, v = speed * (.3 + Math.random()), c = Math.sqrt(1 - b * b); Object.assign(k, { t: 0, life: life * (.5 + Math.random()), x: from.x, y: from.y, z: from.z, vx: Math.cos(a) * c * v, vy: Math.sin(a) * c * v, vz: b * v + forward, size: size * (.5 + Math.random()) }); } };

  // Each stretch of the way has its own stone and sky. They run into each other.
  const LANDS = [["#6a5f9e", "#2a1c44", "#0a0920"], ["#2f94a3", "#0f4a58", "#04162c"], ["#b0506a", "#5c1f3a", "#1d0620"], ["#5f9150", "#1f4f3a", "#04191c"]].map(list => list.map(c => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace))), ember = new THREE.Color(1, .34, .13), flame = new THREE.Color(1, .60, .24), gold = new THREE.Color(1, .82, .46);
  const turn = new THREE.Quaternion(), step = new THREE.Quaternion(), axis = new THREE.Vector3(), back = { a: 0, wide: 0, jolt: 0, flare: 0 }; let was = null, wide = 1;
  return {
    size(w, h, sharp) { renderer.resetState(); /* Another 3D game may have drawn here since. */ renderer.setPixelRatio(sharp); renderer.setSize(w, h, false); u.sharp.value = sharp * h / 785; wide = w / h; camera.aspect = wide; camera.updateProjectionMatrix(); },
    // What the last picture cost, for whoever is measuring.
    get cost() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
    draw({ s, session, juice }, dt = 1 / 60) {
      const { you, sun } = s, at = spot(you.a, RY), fresh = !was || was.s !== s || s.lost > was.lost; if (!was || was.s !== s && s.t < was.t) { was = { t: 0, z: you.z, a: you.a, hits: s.hits, lost: s.lost, warm: s.warm, pulse: -99 }; back.a = you.a; back.flare = back.jolt = back.wide = 0; for (const k of alive) k.t = 9; }
      // What changed since the last picture.
      if (s.hits > was.hits) { throws(sun, 14 + 10 * Math.min(1, Math.abs(sun.vx) / 12), 11, .8, you.v * 1.1); back.wide = 1; back.flare = 1; was.pulse = sun.z; }
      if (s.warm > was.warm) { throws(sun, 34, 15, 1, you.v * .9, 1); back.flare = 1.7; was.pulse = sun.z; }
      if (s.lost > was.lost) { back.jolt = 1; was.pulse = -99; }
      if (s.t > was.t && Math.random() < dt * 50) throws(sun, 1, 1.6, .7, sun.vz * .4, .8);
      axis.set(-(you.z - was.z) / YOU, 0, 0); { const side = (you.a - was.a) * RY / YOU, roll = Math.hypot(you.z - was.z, side * YOU) / YOU; if (roll > 1e-5) { axis.set(Math.cos(you.a) * (you.z - was.z), Math.sin(you.a) * (you.z - was.z), -side * YOU).normalize(); step.setFromAxisAngle(axis, roll); turn.premultiply(step); } }
      spin.value.makeRotationFromQuaternion(turn).transpose();
      if (was.pulse > 0) { was.pulse += dt * 95; if (was.pulse > you.z + 260) was.pulse = -99; }
      Object.assign(was, { s, t: s.t, z: you.z, a: you.a, hits: s.hits, lost: s.lost, warm: s.warm }); for (const [name, rate] of [["wide", 3.2], ["jolt", 3], ["flare", 4]]) back[name] *= Math.exp(-rate * dt);
      const land = you.z / 450, i = Math.floor(land), mixed = THREE.MathUtils.smoothstep(land - i, .72, 1), A = LANDS[i % 4], B = LANDS[(i + 1) % 4]; [u.rock, u.far, u.high].forEach((c, n) => c.value.copy(A[n]).lerp(B[n], mixed));
      const light = Math.max(0, s.light), lit = s.over ? Math.max(0, 1 - s.since * 1.6) * light : light, flicker = lit < .28 && !calm ? .86 + .14 * Math.sin(s.real * 23) * Math.sin(s.real * 9.7) : 1;
      u.tone.value.copy(ember).lerp(flame, Math.min(1, lit * 2.2)).lerp(gold, Math.min(.8, s.warm * .1)); u.glow.value = (.16 + .95 * Math.sqrt(lit)) * flicker * (1 + back.flare * .35);
      u.at.value = you.z; u.time.value = s.real; u.pulse.value = was.pulse; u.you.value.set(at.x, at.y, you.z); u.sun.value.set(sun.x, sun.y, sun.z);
      me.material.uniforms.here.value.copy(u.you.value); for (const m of [star, halo]) m.material.uniforms.here.value.copy(u.sun.value); star.material.uniforms.size.value = SUN * (1 + back.flare * .10); halo.material.uniforms.size.value = 3.4 + 2.2 * lit + back.flare * 1.6;

      const { hit, line } = ahead(s, session.input.down ? wants(session.input.x) : 0, drive(session.input), 2); let goal = null;
      if (hit) for (const row of s.row) { if (row.done) continue; const p = line.find(q => q.z >= row.z); if (!p) break; goal = row.rings.find(q => through(q, p)) ?? null; break; }
      const show = hit && !s.over ? Math.min(1, Math.max(0, (1.35 - hit.t) * 4)) : 0; beads.material.uniforms.ink.value.copy(goal ? goal.gold ? gold : u.tone.value : u.rock.value).lerp(new THREE.Color(1, 1, 1), goal ? .45 : .35);
      for (let n = 0; n < DOTS; n++) { const q = line[3 + n * 4], r = q ? show * (goal ? .19 : .13) * (1 - n / DOTS * .55) * (1 + .3 * Math.sin(s.real * 14 - n * .9)) : 0; pose.makeScale(r, r, r); if (q) pose.setPosition(q.x, q.y, q.z); beads.setMatrixAt(n, pose); } beads.instanceMatrix.needsUpdate = true;
      let n = 0; for (const row of s.row) for (const q of row.rings) { const r = rings[n]; if (!r) break; n++; const c = spot(q.a, RS); if (q.hit) q.hit === true && (r.t = 0); const gone = q.hit ? Math.min(1, Math.max(0, (sun.z - row.z) / 14)) : 0; r.own.here.value.set(c.x, c.y, row.z); r.own.size.value = q.r * (1 + gone * 1.1); r.own.fade.value = q.hit ? (1 - gone) * 1.3 * Math.min(1, Math.max(0, (row.z - you.z + 6) / 9)) : row.done ? .25 : 1; r.own.hot.value = goal === q ? 1 : 0; r.own.ink.value.setStyle(q.gold ? "#ffbe3c" : "#a9b4ff", THREE.LinearSRGBColorSpace); r.bar.visible = r.skin.visible = true; }
      for (; n < rings.length; n++) rings[n].bar.visible = rings[n].skin.visible = false;

      trail(sun, dt, s.real, fresh); silkAt.needsUpdate = true;
      alive.forEach((k, j) => { k.t += dt; const e = Math.max(0, 1 - k.t / k.life); if (e) { k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt; k.vy -= 9 * dt; const d = Math.exp(-1.6 * dt); k.vx *= d; k.vz *= d; } sparks.place.setXYZ(j, k.x, k.y, k.z); sparks.look.setXY(j, k.size * e, e); });
      hang.forEach((k, j) => { while (k.z < you.z - 10) k.z += 110; while (k.z > you.z + 100) k.z -= 110; motes.place.setXYZ(j, k.x, k.y, k.z); const l = Math.hypot(k.x - sun.x, k.y - sun.y, k.z - sun.z); motes.look.setXY(j, .32, Math.min(.8, .10 + 14 * u.glow.value / (30 + l * l))); });
      for (const q of [sparks, motes]) q.place.needsUpdate = q.look.needsUpdate = true;

      // The camera leans the way you roll and looks where you are going, a moment behind.
      back.a += (you.a - back.a) * (1 - Math.exp(-9 * dt)); const c = spot(back.a, RY), lean = calm ? 0 : back.a * .20, shaken = calm ? 0 : back.jolt * .35 + juice.force * .12;
      camera.position.set(c.x * .56 + (Math.random() - .5) * shaken, .35 + (c.y + RY) * .22 + (Math.random() - .5) * shaken, you.z - 8.6 - (calm ? 0 : back.wide * .9)); camera.up.set(-Math.sin(lean), Math.cos(lean), 0); aim.set(c.x * .40, -3.7 + (c.y + RY) * .12, you.z + 11); camera.lookAt(aim);
      const open = 74 + (calm ? 0 : 5 * back.wide + 8 * Math.min(1, (you.v - 25) / 15)); if (Math.abs(open - camera.fov) > .02) { camera.fov = open; camera.updateProjectionMatrix(); }
      tip.value.set(Math.cos(lean), Math.sin(lean), wide, Math.sin(you.z * .0105) * .9); renderer.render(scene, camera);
    },
  };
}
