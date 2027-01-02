// The dragon kite, as the masters of Weifang build them: a hundred hoops of split bamboo with painted silk, a lamp behind each,
// three cords through them all, and a great carved head. The body follows its head along one long path out of the cloud and back.
import {carve} from "./night-kite-head.js"
const COUNT = 100, STEPS = 720, SIDE = .5206 * .4619 // half the width of an upright phone, one metre ahead
// across (-1 to 1 on the phone), height above the horizon and distance, as seen from the place of the eye
const WAY = [[.25, .350, 158], [.20, .345, 146], [.02, .300, 133], [.30, .262, 124], [.66, .330, 116], [.50, .440, 107], [-.05, .487, 97], [-.50, .455, 86], [-.64, .365, 75], [-.42, .290, 65], [.14, .292, 57], [.62, .268, 50], [.66, .190, 43],
  [.28, .158, 37], [-.10, .190, 33], [-.38, .258, 34], [-.52, .365, 42], [-.36, .470, 55], [.06, .520, 74], [.42, .470, 102], [.40, .385, 130], [.27, .350, 152]]
const NEAR = 14 // here the head is nearest
export function* createDragon({THREE, scene, u, random, eye0}) {
  const made = [], keep = x => (made.push(x), x)
  const path = new Float32Array((STEPS + 1) * 3); let length = 1, near = 1
  function* layPieces(spread) {
    const pts = WAY.map(([x, y, d]) => new THREE.Vector3(eye0.x + x * SIDE * spread * d, eye0.y + y * d, eye0.z - d)), curve = new THREE.CatmullRomCurve3(pts, false, "centripetal"); curve.arcLengthDivisions = 1400
    const all = curve.getLengths(); length = all[1400]; near = all[Math.round(1400 * NEAR / (WAY.length - 1))]
    const p = new THREE.Vector3(); for (let i = 0; i <= STEPS; i++) { curve.getPointAt(i / STEPS, p); p.toArray(path, i * 3); if(i%80===79)yield "path" }
  }
  const lay=spread=>{for(const _ of layPieces(spread)){} }; yield "path"
  const at = (s, out) => { const k = Math.min(.99999, Math.max(0, s / length)) * STEPS, i = Math.floor(k), f = k - i, o = i * 3; return out.set(path[o] + (path[o + 3] - path[o]) * f, path[o + 1] + (path[o + 4] - path[o + 1]) * f, path[o + 2] + (path[o + 5] - path[o + 2]) * f) }
  // every disc: where, its right hand, its up, and light. Kept in a small texture, so that the cords can see two discs at once.
  const data = new Float32Array(COUNT * 4 * 3), tex = keep(new THREE.DataTexture(data, COUNT, 3, THREE.RGBAFormat, THREE.FloatType)); tex.needsUpdate = true; u.uBody = {value: tex}; u.uPaint = {value: 0}
  const size = new Float32Array(COUNT), off = new Float32Array(COUNT); let sum = 2.9
  for (let i = 0; i < COUNT; i++) { const s = i / (COUNT - 1); size[i] = 1.22 * (1 - .56 * Math.pow(s, 1.15)) * (i < 4 ? .84 + .04 * i : 1); off[i] = sum; sum += size[i] * 1.62 }
  const FETCH = `uniform sampler2D uBody; uniform float uPix; vec4 at(float i,float r){ return texture2D(uBody,vec2((i+.5)/${COUNT}.,(r+.5)/3.)); }`
  // one disc is a quad for the silk, two rods and two feathers
  const P = [], K = [], I = [], quad = (a, k) => { const b = P.length / 3; for (const q of a) { P.push(q[0], q[1], 0); K.push(k) } I.push(b, b + 1, b + 2, b, b + 2, b + 3) }
  for (const s of [-1, 1]) { for (let j = 0; j < 4; j++) { const a = s * (.9 + j * .47), b = s * (.9 + (j + 1) * .47); quad([[a, -1], [b, -1], [b, 1], [a, 1]], 1) } quad([[s * 2.62, -.30], [s * 3.42, -.30], [s * 3.42, .30], [s * 2.62, .30]], 2) }
  quad([[-1.03, -1.03], [1.03, -1.03], [1.03, 1.03], [-1.03, 1.03]], 0)
  const geo = keep(new THREE.InstancedBufferGeometry()); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("aKind", new THREE.Float32BufferAttribute(K, 1)); geo.setIndex(I)
  const ids = new Float32Array(COUNT).map((_, i) => COUNT - 1 - i), aId = new THREE.InstancedBufferAttribute(ids, 1).setUsage(THREE.DynamicDrawUsage); geo.setAttribute("aId", aId); geo.instanceCount = COUNT
  const mat = (vs, fs, more) => keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, transparent: true, side: THREE.DoubleSide, ...more}))
  const mesh = (g, m, order) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; scene.add(x); return x }
  const AIR = `vec3 air(vec3 c,float far){ return mix(c,vec3(.050,.052,.085),far*.62); }`
  const discs = mesh(geo, mat(FETCH + `attribute float aKind,aId; uniform float uT,uWind; varying vec2 vP; varying float vKind,vId,vLit,vFar,vSeen,vPix,vTurn;
void main(){ vec4 a=at(aId,0.),b=at(aId,1.),c=at(aId,2.); float R=length(b.xyz), dist=length(a.xyz-cameraPosition), px=dist*uPix/R;
 vec2 p=position.xy; if(aKind>.5&&aKind<1.5) p.y*=max(.012,px*.62); 
 float o=max(0.,abs(p.x)-.9); vec3 n=normalize(cross(b.xyz,c.xyz));
 vec3 w=a.xyz+b.xyz*p.x+c.xyz*(p.y+o*(.20+.10*sin(uT*1.9-aId*.42))-o*o*.10)-n*R*o*(.16+.10*sin(uT*1.3-aId*.36));
 vP=position.xy; vKind=aKind; vId=aId; vLit=b.w; vSeen=a.w; vFar=1.-exp(-max(0.,dist-30.)*.0085); vPix=px; vTurn=abs(dot(n,normalize(cameraPosition-a.xyz)));
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, AIR + `varying vec2 vP; varying float vKind,vId,vLit,vFar,vSeen,vPix,vTurn;
float ln(float d,float w){ float p=max(w,vPix*.55); return (1.-smoothstep(p*.45,p*1.25,abs(d)))*min(1.,w/p*1.25); }
void main(){
 if(vKind>1.5){ // feather
  vec2 p=vec2((abs(vP.x)-2.62)/.80,vP.y/.30); float w=.18+.78*sin(3.1416*pow(clamp(p.x,0.,1.),.7)); float a=(1.-smoothstep(w*.35,w,abs(p.y)))*(1.-smoothstep(.72,1.,p.x));
  a*=.72+.28*sin(p.x*26.+abs(p.y)*9.); gl_FragColor=vec4(air(mix(vec3(.72,.44,.20),vec3(.95,.72,.44),p.x)*(.35+.65*vLit),vFar),a*vSeen*.85); return; }
 if(vKind>.5){ gl_FragColor=vec4(air(vec3(.62,.34,.13)*(.35+.65*vLit),vFar),(1.-smoothstep(.45,1.,abs(vP.y)))*vSeen*.9); return; }
 float r=length(vP), a=atan(vP.y,vP.x), edge=1.-smoothstep(1.-vPix*.9,1.+vPix*.5,r); if(edge<.01) discard;
 float fine=1.-smoothstep(.035,.11,vPix);
 // dye: long waves of vermilion and saffron along the body
 float tone=.5+.5*sin(vId*.46+.8), deep=.5+.5*sin(vId*.17+2.);
 vec3 ver=mix(vec3(.92,.036,.012),vec3(.60,.013,.010),deep), saf=vec3(1.,.25,.022), dye=mix(ver,saf,smoothstep(.62,.99,tone));
 vec3 other=mix(saf,ver,smoothstep(.62,.99,tone));
 vec3 c=mix(dye,other,smoothstep(.60,.63,r)*(1.-smoothstep(.80,.83,r))*.75);
 // brush work: a wheel of scales, a cloud scroll in the middle, a jade edge
 float n=14., aa=a/6.2832*n, row=step(.5,fract(r*6.2*.5)); vec2 cell=vec2(fract(aa+row*.5)-.5,fract(r*6.2)); float scale=ln(length(cell*vec2(1.,.9))-.47,.045);
 float in_=smoothstep(.30,.34,r)*(1.-smoothstep(.60,.62,r)), spiral=ln(sin(a*1.+log(max(r,.02))*5.5)*r,.030)*(1.-smoothstep(.25,.29,r));
 float petal=ln(r-.715-.045*cos(a*18.),.018), rings=ln(r-.31,.014)+ln(r-.615,.014)+ln(r-.815,.014);
 float ink=clamp(scale*in_+spiral+petal+rings,0.,1.)*fine;
 c=mix(c,vec3(.05,.34,.20),(smoothstep(.845,.865,r)*(1.-smoothstep(.91,.925,r)))*.80*mix(.6,1.,fine));
 // the lamp behind the silk, and what stands before it
 float lamp=1.05*exp(-r*r*2.9)+.13; vec3 glow=c*lamp+vec3(1.,.50,.13)*exp(-r*r*10.)*1.10;
 glow*=1.-.72*ink;
 float rib=max(ln(vP.x,.020),max(ln(vP.y,.020),ln(abs(vP.x)-.52-.10*vP.y*vP.y,.012)*.7)); glow*=1.-.50*rib*(.35+.65*fine);
 float hoop=smoothstep(.935-vPix*.5,.945+vPix*.3,r); glow=mix(glow,vec3(.80,.42,.15)*(.50+.45*vP.y),hoop*.9);
 glow*=.62+.38*vTurn;
 gl_FragColor=vec4(air(glow*vLit,vFar),edge*vSeen*mix(.97,.90,exp(-r*r*3.)));
}`, {depthWrite: false}), 6)
  // three cords from disc to disc
  const CP = [], CI = []; for (let c = 0; c < 3; c++) { const b = CP.length / 3; CP.push(c, 0, -1, c, 1, -1, c, 1, 1, c, 0, 1); CI.push(b, b + 1, b + 2, b, b + 2, b + 3) }
  const cg = keep(new THREE.InstancedBufferGeometry()); cg.setAttribute("position", new THREE.Float32BufferAttribute(CP, 3)); cg.setIndex(CI); cg.setAttribute("aId", new THREE.InstancedBufferAttribute(new Float32Array(COUNT - 1).map((_, i) => i), 1)); cg.instanceCount = COUNT - 1
  const cords = mesh(cg, mat(FETCH + `attribute float aId; uniform float uAspect; varying float vA,vSide,vLit,vFar; vec3 on(float i,float k){ float g=k*2.0944+1.5708; return at(i,0.).xyz+.96*(at(i,1.).xyz*cos(g)+at(i,2.).xyz*sin(g)); }
void main(){ vec4 a=projectionMatrix*viewMatrix*vec4(on(aId,position.x),1.), b=projectionMatrix*viewMatrix*vec4(on(aId+1.,position.x),1.); vec2 d=normalize((b.xy/b.w-a.xy/a.w)*vec2(uAspect,1.)+1e-6);
 vec4 p=mix(a,b,position.y); p.xy+=vec2(-d.y/uAspect,d.x)*position.z*uPix*1.5*p.w; vSide=position.z; vA=min(at(aId,0.).w,at(aId+1.,0.).w); vLit=at(aId,1.).w; vFar=1.-exp(-max(0.,p.w-30.)*.0085); gl_Position=p; }`,
    AIR + `varying float vA,vSide,vLit,vFar; void main(){ gl_FragColor=vec4(air(vec3(.55,.24,.08)*(.3+.7*vLit),vFar),(1.-abs(vSide))*vA*.85); }`, {depthWrite: false}), 5)
  yield "body"; const head = yield* carve({THREE, u, random, keep, scene})
  // state
  let arc = 0, flying = false, out = 0, pulse = -9, pulseOn = 0, wave = 0, lit = 0
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), n = new THREE.Vector3(), r = new THREE.Vector3(), up = new THREE.Vector3(), to = new THREE.Vector3(), headAt = new THREE.Vector3(), gaze = new THREE.Vector3(), far = new Float32Array(COUNT), UP = new THREE.Vector3(0, 1, 0)
  const sm = (x, y, v) => { v = Math.min(1, Math.max(0, (v - x) / (y - x))); return v * v * (3 - 2 * v) }
  // the long body swings about its path: slow swells run from the head to the tail
  const place = (s, i, low, out_) => { at(s, out_); const k = sm(6, 50, s) * (1 - sm(length - 60, length - 10, s)) * (.55 + .9 * low), w = Math.sin(i * .30 - wave) * .95 * k, v = Math.sin(i * .17 - wave * .7 + 1.) * .8 * k; out_.y += w; out_.x += v; return out_ }
  return {
    headAt, get flying() { return flying }, get out() { return out }, get lit() { return lit }, lampAt: new THREE.Vector3(),
    go() { if (!flying) { flying = true; arc = 2 } },
    lay,layPieces,
    step(dt, {t: T, low, level, rest, kick, hold}, eye, child) {
      wave += dt * (1.5 + 1.5 * level)
      if (flying) { const k = arc < near ? 30 * (1 - .80 * sm(near - 34, near - 4, arc)) : 6 + 15 * sm(near + 6, near + 42, arc); arc += dt * k * length / 400 * (1 + .9 * rest * sm(near, near + 10, arc)) * (.85 + .25 * level) * (1.3) * Math.min(1, .25 + arc / 14) }
      if(hold&&flying) arc=Math.min(arc,near+14); if (arc > length + sum + 4) { flying = false; arc = 0 }
      if (kick > .5 && pulse > 30) { pulse = 0; pulseOn = kick } pulse += dt * 46; pulseOn *= Math.exp(-dt * .8)
      let seen = 0; lit = 0; this.lampAt.set(0, 0, 0)
      for (let i = 0; i < COUNT; i++) {
        const s = arc - off[i], o = i * 4; place(s, i, low, p); place(s + 1.2, i - .6, low, a); place(s - 1.2, i + .6, low, b)
        t.copy(a).sub(b).normalize(); to.copy(eye).sub(p); const d = to.length(); to.divideScalar(d); far[i] = d
        n.copy(to).multiplyScalar(.80).addScaledVector(t, .78); n.y -= .10; n.x += .07 * Math.sin(T * 1.7 - i * .5); n.normalize()
        r.crossVectors(UP, n).normalize(); up.crossVectors(n, r); const roll = .16 * Math.sin(T * .9 - i * .23), c = Math.cos(roll) * size[i], q = Math.sin(roll) * size[i]
        const vis = flying ? sm(3, 30, s) * (1 - sm(length - 34, length - 8, s)) : 0; seen += vis
        const e = (i - pulse) / 5, light = (.70 + .22 * Math.sin(i * .36 - wave * 1.25) * (.4 + level) + .30 * level + .55 * pulseOn * Math.exp(-e * e)) * (.45 + .55 * vis)
        data[o] = p.x; data[o + 1] = p.y; data[o + 2] = p.z; data[o + 3] = vis
        const o1 = o + COUNT * 4, o2 = o1 + COUNT * 4
        data[o1] = r.x * c + up.x * q; data[o1 + 1] = r.y * c + up.y * q; data[o1 + 2] = r.z * c + up.z * q; data[o1 + 3] = light
        data[o2] = up.x * c - r.x * q; data[o2 + 1] = up.y * c - r.y * q; data[o2 + 2] = up.z * c - r.z * q; data[o2 + 3] = d
        const w = vis / (d * d); this.lampAt.addScaledVector(p, w); lit += w
      }
      if (lit > 1e-7) this.lampAt.divideScalar(lit); lit = Math.min(1, lit * 34); out += (seen / COUNT - out) * Math.min(1, dt * 2)
      for (let i = 1; i < COUNT; i++) { const v = ids[i], d = far[v]; let j = i - 1; while (j >= 0 && far[ids[j]] < d) { ids[j + 1] = ids[j]; j-- } ids[j + 1] = v }
      tex.needsUpdate = true; aId.needsUpdate = true; discs.visible = cords.visible = flying
      // the head goes ahead of the first disc and looks at the child, then at the one who listens, then on
      place(arc, 0, low, headAt); place(arc + 1.5, -.7, low, a); place(arc - 1.5, .7, low, b); t.copy(a).sub(b).normalize(); to.copy(eye).sub(headAt).normalize()
      const meet = sm(near - 48, near - 16, arc) * (1 - sm(near + 22, near + 52, arc)), you = sm(near + 2, near + 14, arc)
      gaze.copy(child).sub(headAt).normalize(); a.copy(eye); a.y -= 1.5; a.sub(headAt).normalize(); gaze.lerp(a, .45 + .5 * you)
      n.copy(t).multiplyScalar(.62).addScaledVector(to, .62); n.lerp(gaze, .82 * meet); n.normalize()
      head.step(dt, headAt, n, .13 * Math.sin(wave * .33), low, flying ? sm(6, 34, arc) * (1 - sm(length - 40, length - 12, arc)) : 0)
    },
    dispose() { for (const m of made) m.dispose() }
  }
}
