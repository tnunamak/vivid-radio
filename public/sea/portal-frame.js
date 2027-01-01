// What the opening has grown in. Three kinds, by seed, each solid from every side:
//   0 bone    a spine that closed on itself, crowned with long ribs, flowering at the joints
//   1 wood    six living trunks wound round each other, branches above, roots below, in blossom
//   2 shell   the lips of a vast fluted shell, nacre within, ridged and scaled without
// It grows from a single thread that parts like an eye. Everything is in the opening's own space: x across, y up, z to the outside.
import {gateGLSL, rimAt} from "./portal-gate.js"
import {roomGLSL} from "./portal-room.js"
import {publish} from "./figure-parts.js"

const NOISE = /* glsl */`
float hh(vec3 p){uvec3 q=uvec3(ivec3(floor(p)))*uvec3(1597334673U,3812015801U,2798796415U); uint n=(q.x^q.y^q.z)*1597334673U; return float(n^(n>>16))*2.3283064e-10;}
// The eight corners are worked out together: asked for one by one, a phone's compiler copied the corner two hundred times into one program.
float vn(vec3 p){vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); highp uvec3 K=uvec3(1597334673U,3812015801U,2798796415U),a=uvec3(ivec3(i))*K,b=a+K; highp uvec4 n=uvec4(a.x,b.x,a.x,b.x)^uvec4(a.yy,b.yy),l=(n^a.z)*K.x,m=(n^b.z)*K.x; vec4 h=mix(vec4(l^(l>>16)),vec4(m^(m>>16)),f.z)*2.3283064e-10; vec2 g=mix(h.xz,h.yw,f.x); return mix(g.x,g.y,f.y);}
float fb(vec3 p){return vn(p)*.55+vn(p*2.13+3.1)*.29+vn(p*4.37+7.7)*.16;}
`
// How far the growth has come at this height: from the foot up both sides.
const GROW = `uniform float uGrow,uKind,uGateSeed; float grown(float y,float late){float h=clamp(y/(uGateR*2.6)+.5,0.,1.); return smoothstep(0.,1.,clamp((uGrow*1.75-h*.55-late)/.5,0.,1.));}\n`
const LIGHT = /* glsl */`
varying vec3 vP,vN,vQ; varying vec4 vS; uniform float uCross;
vec3 framed(vec3 albedo,vec3 N,float thin,float ao){
  vec3 d=vP-cameraPosition; float D=length(d); vec3 rd=d/D,V=-rd; vec2 r=vQ.xy; float R=length(r),k=smoothstep(1.3,-1.3,vQ.z);
  // Most of it stands wholly in one medium. The light of the other is not asked for there: it would count for nothing.
  vec3 c=vec3(0.); for(int i=k<1.?0:1;i<(k>0.?2:1);i++){ uSide=i; vec3 one=seaLight(albedo,N,V,vP,thin,ao); c=i==0||k>=1.?one:mix(c,one,k); }
  // the room's own light falls out through the opening and catches the inner side of the frame
  vec3 toMid=normalize(uGate*vec3(-r/max(R,.01)*.8,-.35)); float near=exp(-max(R-uGateR,0.)*.42),spill=max(dot(N,toMid)*.75+.25,0.)*near*uGateOpen;
  c+=albedo*mix(vec3(1.25,1.32,1.6),vec3(1.5,.42,.10),uDark)*spill*mix(1.,ao,.6)*(KIND==2?1.7:1.)*(1.-.75*k)+albedo*sqrt(albedo)*thin*mix(vec3(1.3),vec3(1.,.3,.08),uDark)*near*.4;
  if(uCross<=0.)return through(0,c,rd,D*.8);
  vec3 room=roomSeen(c,rd,D); return uCross>=1.?room:mix(through(0,c,rd,D*.8),room,uCross);
}`
const SKIN = /* glsl */`
attribute float iStrand; varying vec3 vP,vN,vQ; varying vec4 vS;
const float TAU=6.28318530718;
vec4 look;
vec3 skin(float u,float v){
  float a=u*TAU,ca=cos(a),sa=sin(a); vec2 out2=vec2(ca,sa); float rim=rimAt(a),b=v*TAU; look=vec4(0.);
#if KIND==0
  float s=u*30.,f=fract(s),d=min(f,1.-f),h=hh(vec3(floor(s),3.,uGateSeed)); float flare=pow(abs(2.*f-1.),2.6);
  float r=.60+.40*flare-.34*exp(-d*d*1700.)+.05*sin(b*3.+h*6.); float up=pow(max(cos(b-.0),0.),3.); r+=up*.42*exp(-pow(abs((f-.5)*4.6),2.)); r+=.16*pow(abs(sin(b)),4.)*exp(-pow(abs((f-.5)*5.),2.));
  vec3 q=vec3(out2*(rim+.52+r*cos(b)),r*1.06*sin(b)); r=vn(q*2.3+h*5.); q+=vec3(out2*cos(b),sin(b))*(r-.5)*.10; look=vec4(d,f,h,up);
#elif KIND==1
  float k=iStrand,ph=k*TAU/6.+.7*sin(a*2.+k*2.3+uGateSeed),w=a*(k<3.?5.:-4.)+ph,wide=.62+.24*sin(a*3.+k*1.9+uGateSeed),thick=(.34+.16*hh(vec3(k,1.,floor(uGateSeed))))*(1.+.28*sin(a*4.+k*2.7))*(1.12-.22*sa);
  vec3 c=vec3(out2*(rim+.80+cos(w)*wide),sin(w)*wide*1.15); float bark=vn(vec3(u*150.,v*9.,k*7.))*.6+abs(sin(b*4.+u*60.+3.*vn(vec3(u*40.,v*4.,k))))*.4,knot=smoothstep(.74,.95,vn(vec3(u*46.,v*2.+k*5.,uGateSeed)));
  float r=thick*(1.+.17*(bark-.5)+.5*knot); vec3 q=c+vec3(out2*cos(b),sin(b))*r; look=vec4(bark,knot,k/6.,0.);
#else
  // v runs from the opening out over the front, round the lip and home along the back
  float w=1.-abs(2.*v-1.),back=step(.5,v),lobe=vn(vec3(ca*1.3,sa*1.3,uGateSeed)),wide=(2.6+3.6*lobe*lobe+1.5*max(-sa,0.)); float L=w*wide,e=w*w;
  float ruf=sin(a*13.+2.*sin(a*3.+uGateSeed)),fin=sin(a*37.+3.*ruf+1.5*sin(a*5.)); float z=.55*L-.055*L*L+e*(1.05*ruf+.34*fin)*(.6+.6*lobe);
  float ring=L*2.3+.22*fin+.3*lobe; z+=.05*sin(ring*TAU)*smoothstep(.05,.2,w); float flute=pow(.5+.5*fin,4.)*.22*w;
  float thick=mix(.46,.07,smoothstep(0.,1.,w))*sqrt(clamp(w*16.,0.,1.))+flute*back; vec3 q=vec3(out2*(rim-.30+L*(1.-.10*ruf*e)),z-.25-(back*2.-1.)*thick*(w>.995?0.:1.)*sqrt(clamp((1.-w)*14.,0.,1.))); q.z+=.10*sin(uTime*.45+a*3.)*e; look=vec4(w,ring,back,fin);
#endif
  return q;
}
void main(){
  float u=position.x,v=position.y,e=KIND==0?.0004:.0006,ev=KIND==2?.004:.008; vec3 q=skin(u,v),qa=skin(u+e,v)-skin(u-e,v),qb=skin(u,min(v+ev,1.))-skin(u,max(v-ev,0.)); skin(u,v); vS=look; vec3 n=cross(qa,qb); n=dot(n,n)>1e-16?normalize(n):vec3(0.,0.,1.);
#if KIND==2
  n=-n;
#endif
  // younger is thinner: the section shrinks onto the rim, and the rim onto a line
  float a=u*TAU,g=grown(q.y,0.); vec3 core=vec3(vec2(cos(a),sin(a))*(rimAt(a)+.3),0.); q=mix(core,q,.03+.97*g)*vec3(1.,1.,1.); q.x*=mix(1.,uGateOpen,1.-smoothstep(uGateR*.0,uGateR*1.5,abs(q.x))*0.);
  q*=1.+.006*uRoomPulse; vQ=q; vP=uGate*q+uGateAt; vN=uGate*n; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
const SKIN_FRAG = /* glsl */`
void main(){
  vec3 N=normalize(vN),rd=normalize(vP-cameraPosition);
#if KIND==2
  N=-N; // its sheet runs the other way round, so that what one sees is always the back of it
#else
  if(!gl_FrontFacing)N=-N;
#endif
  vec3 q=vQ; float far=length(vP-cameraPosition),fine=1.-smoothstep(25.,60.,far);
  vec3 g=vec3(fb(q*3.1+vec3(.13,0.,0.)),fb(q*3.1+vec3(0.,.13,0.)),fb(q*3.1+vec3(0.,0.,.13)))-fb(q*3.1); float t=fb(q*1.1+5.),m=fb(q*7.); vec3 c; float ao=1.,thin=0.;
#if KIND==0
  float joint=exp(-vS.x*vS.x*900.); c=mix(vec3(.80,.66,.50),vec3(.96,.88,.76),t); c=mix(c,vec3(.52,.25,.26),smoothstep(.45,.78,m)*.42); c=mix(c,vec3(.42,.22,.34),smoothstep(.28,0.,vS.x)*.38); float pore=smoothstep(.62,.80,vn(q*17.))*fine; c*=1.-.45*pore; ao=1.-.75*joint-.25*pore; thin=.22;
  c=mix(c,vec3(.10,.34,.26),smoothstep(.56,.74,fb(q*.8+2.)+.10*N.y)*.7);
#elif KIND==1
  c=mix(vec3(.19,.085,.07),vec3(.50,.29,.20),vS.x); c=mix(c,vec3(.30,.12,.20),t*.5); c=mix(c,vec3(.14,.40,.26),smoothstep(.50,.72,fb(q*1.3)+.22*N.y)*.85); c=mix(c,vec3(.66,.50,.33),vS.y*.6); ao=.35+.65*smoothstep(0.,.55,vS.x)*smoothstep(.2,1.3,length(vec2(length(q.xy)-uGateR-.6,q.z))+.35);
#else
  float w=vS.x,front=1.-vS.z,rp=max(fwidth(vS.y),.001),lap=mix(smoothstep(0.,.45,fract(vS.y)),.6,smoothstep(.25,.7,rp)); float film=.5+.5*sin(w*9.+t*7.+dot(N,rd)*6.); vec3 nacre=mix(vec3(.94,.60,.66),vec3(.52,.80,.86),film); nacre=mix(nacre,vec3(1.,.86,.74),.45); vec3 band=mix(vec3(.72,.30,.20),vec3(.36,.13,.34),smoothstep(.3,.7,fract(w*2.6+t*.5))); band=mix(band,vec3(.94,.72,.48),smoothstep(.62,.92,w)*.8);
  c=mix(band*(.65+.6*m),nacre,front*smoothstep(1.05,.35,w+.25*(t-.5))); ao=mix(mix(.55,1.,lap),1.,front*.75)*mix(.72,1.,smoothstep(0.,.35,w)); ao*=.78+.22*vS.w; thin=.35+.5*w*w; c*=1.+.10*(lap-.6)*front; g*=1.-.8*front*smoothstep(.8,.3,w);
#endif
  N=normalize(N-g*2.6*(.35+.65*fine)); vec3 col=framed(c,N,thin,clamp(ao,.12,1.));
  gl_FragColor=vec4(col,1.);
}`
// Limbs: tapered, bent, jointed growths, each from a point, in a direction. Leaves and petals sit on their ends.
const LIMB = /* glsl */`
attribute vec4 iFrom,iWay,iBend; varying vec3 vP,vN,vQ; varying vec4 vS; // place, thickness | direction, length | bend, lateness
vec3 limb(float t){vec3 d=iWay.xyz; float L=iWay.w; vec3 p=iFrom.xyz+d*L*t+iBend.xyz*L*t*t; float s=t*t*.05*L; return p+s*vec3(sin(uTime*.5+iFrom.x),sin(uTime*.41+iFrom.y),sin(uTime*.46+iFrom.z*2.));}
void main(){
  float t=position.x,b=position.y*6.28318530718,g=grown(iFrom.y,iBend.w); float T=t*g; vec3 c=limb(T),d=normalize(limb(T+.02)-limb(T-.02)),s=normalize(cross(d,abs(d.z)<.9?vec3(0.,0.,1.):vec3(1.,0.,0.))),u=cross(s,d);
  float r=iFrom.w*g*(mix(1.,TIP,pow(t,.8))+.55*exp(-t*9.))*(t>.999?.02:1.); vec3 n=s*cos(b)*FLAT+u*sin(b)/FLAT; vec3 q=c+(s*cos(b)/FLAT+u*sin(b)*FLAT)*r; r=vn(q*3.)-.5; q+=normalize(n)*r*iFrom.w*.35; q.x*=mix(uGateOpen,1.,smoothstep(.4,1.,uGateOpen)); vS=vec4(t,position.y,iBend.w,r); vQ=q; vP=uGate*q+uGateAt; vN=uGate*normalize(n); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
const LIMB_FRAG = /* glsl */`
void main(){
  vec3 N=normalize(vN); if(!gl_FrontFacing)N=-N; float t=fb(vQ*2.),m=fb(vec3(vS.x*30.,vS.y*7.,vS.z*50.)); vec3 c;
#if KIND==0
  c=mix(vec3(.62,.44,.36),vec3(.97,.90,.78),smoothstep(0.,.4,vS.x)*.7+t*.3); c=mix(c,vec3(.78,.34,.38),smoothstep(.62,1.,vS.x)*.55); c*=.75+.4*m; float th=.35;
#elif KIND==1
  c=mix(vec3(.17,.08,.07),vec3(.46,.26,.20),m); c=mix(c,vec3(.16,.40,.26),smoothstep(.5,.7,t)*.6); float th=0.;
#else
  c=mix(vec3(.90,.42,.40),vec3(.98,.80,.50),vS.x); c=mix(c,vec3(.36,.12,.42),smoothstep(.35,.6,m)*.5); float th=.8;
#endif
  gl_FragColor=vec4(framed(c,N,th,.45+.55*smoothstep(0.,.25,vS.x)),1.);
}`
const LEAF = /* glsl */`
attribute vec4 iFrom,iWay,iBend; varying vec3 vP,vN,vQ; varying vec4 vS; // place, size | direction, chance | the way it faces, lateness
void main(){
  float t=position.x,x=position.y,g=grown(iFrom.y,iBend.w); g*=.55+.45*uLife; vec3 d=normalize(iWay.xyz),f=normalize(iBend.xyz-d*dot(iBend.xyz,d)),s=cross(d,f);
  float open=.35+.45*uLife+.12*uRoomPulse+.10*sin(uTime*.8+iWay.w*30.),wide=.60*pow(t,.65)*sqrt(max(1.-t*t*t*t,0.))+.03; vec3 dd=normalize(d*(1.-open*.5)+f*open*.8);
  vec3 q=iFrom.xyz+(dd*t+s*x*wide+f*(x*x*wide*.7-t*t*.35*open))*iFrom.w*g; vec3 n=normalize(f-dd*open*.5-s*x*.8); q.x*=mix(uGateOpen,1.,smoothstep(.4,1.,uGateOpen)); vS=vec4(t,x,iWay.w,0.); vQ=q; vP=uGate*q+uGateAt; vN=uGate*n; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
const LEAF_FRAG = /* glsl */`
uniform vec3 uPetalA,uPetalB;
void main(){
  vec3 N=normalize(vN); if(!gl_FrontFacing)N=-N; float vein=smoothstep(.10,.02,abs(vS.y))*.5+.25*smoothstep(.3,.0,abs(fract(vS.x*7.-abs(vS.y)*2.)-.5)); vec3 c=mix(uPetalA,uPetalB,clamp(vS.x*.8+.5*(vS.z-.5),0.,1.)); c*=1.-.35*vein*(1.-vS.x*.5); c=mix(c,vec3(1.,.72,.22),smoothstep(.22,.0,vS.x)*.8);
  gl_FragColor=vec4(framed(c,N,1.,.55+.45*vS.x),1.);
}`

export function createFrame(ctx, gate, own) {
  const {THREE, water, quality} = ctx, d = quality.detail, object = new THREE.Group(), petalA = {value: new THREE.Color()}, petalB = {value: new THREE.Color()}
  const uniforms = {...water.uniforms, ...gate.uniforms, ...own, uPetalA: petalA, uPetalB: petalB}
  const sea = water.glsl.replace(/int sideOf\(vec3 p\)\{[^}]*\}/, "int uSide=0; int sideOf(vec3 p){return uSide;}") // the frame stands in both media, so it asks for each in turn
    // The shadow on a dot is the same in both, and the dearest thing it reads: it is looked up for the first and kept for the second.
    .replace("float seaShade(vec3 p,vec3 N){", "float shadeKept=-1.; mediump float shadeOnce(vec3 p,vec3 N); mediump float seaShade(vec3 p,vec3 N){if(shadeKept<0.)shadeKept=shadeOnce(p,N); return shadeKept;}\nmediump float shadeOnce(vec3 p,vec3 N){")
  const sheet = (n, m) => { const p = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) p.push(i / n, j / m, 0); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, b, b + 1, a + 1) } return [p, ix] }
  const made = [], KINDS = [[Math.round(900 * d), Math.round(40 * d), 1], [Math.round(520 * d), Math.round(20 * d), 6], [Math.round(900 * d), Math.round(76 * d), 1]]
  const mesh = (geo, kind, vert, frag, more = {}, side = THREE.DoubleSide) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({uniforms, defines: {STILL: 1, KIND: kind, ...more} /* the opening is found ray by ray at its resting place (portal-pass.js): its frame stays there with it */, vertexShader: water.glsl + gateGLSL + GROW + "uniform float uRoomPulse;\n" + NOISE + vert, fragmentShader: sea + gateGLSL + roomGLSL + NOISE + LIGHT + frag, side})); m.frustumCulled = false; m.userData.shadow = false; m.renderOrder = -55; object.add(m); made.push(m); return m }
  const copies = (p, ix, names, max) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); names.forEach(n => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4))); return g }
  // The shell is closed all round, so its far side is never seen: coloured first and painted over, it cost a third more.
  // Bone and wood fold over themselves, at the ends of each vertebra and at the knots. There the far side does show, most of all at a slant.
  const SIDES = [THREE.DoubleSide, THREE.DoubleSide, THREE.BackSide]
  const skins = KINDS.map(([n, m, k], kind) => { const [p, ix] = sheet(n, m), g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute("iStrand", new THREE.InstancedBufferAttribute(Float32Array.from({length: k}, (_, i) => i), 1)); g.instanceCount = k; return mesh(g, kind, SKIN, SKIN_FRAG, {}, SIDES[kind]) })
  const LIMBS = 900, LEAVES = quality.name === "phone" ? 700 : 2600, names = ["iFrom", "iWay", "iBend"], stem = copies(...sheet(quality.name === "phone" ? 6 : 10, quality.name === "phone" ? 4 : 6), names, LIMBS), blade = (() => { const p = [], ix = []; for (let i = 0; i <= 7; i++) for (let j = 0; j <= 2; j++) p.push(1 - (1 - i / 7) ** 1.6, j - 1, 0); for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j, b = a + 3; ix.push(a, b, a + 1, b, b + 1, a + 1) } return copies(p, ix, names, LEAVES) })()
  const limbs = [0, 1].map(k => mesh(stem, k, LIMB, LIMB_FRAG, {TIP: ["0.22", "0.16"][k], FLAT: ["0.72", "1.0"][k]})), leaves = mesh(blade, 0, LEAF, LEAF_FRAG)

  // The lens can pass through the hole without seeing any of the rim, and close by it sees the top and the foot of it and neither side.
  // The index runs round it in order: the arcs in the picture are put one behind the other in it, so it stays one draw.
  const arcs = [], point = new THREE.Vector3(), rounds = new Map() // the whole round of each kind, kept to copy from
  let skin, round, shown = null
  function measure(kind) {
    skin = skins[kind].geometry; shown = null
    if (!rounds.has(kind)) { rounds.set(kind, skin.index.array.slice()); skin.index.setUsage(THREE.DynamicDrawUsage) }
    round = rounds.get(kind)
    const [rows, sides] = KINDS[kind], rim = gate.uniforms.uRim.value
    // SKIN above, in metres from the rim. Bone reaches .52 ± 1.68,
    // wood .80 ± (.86 + 1.36). The shell runs outwards by at most
    // 7.7 * 1.1 from -.30 and bends by less than four metres in z.
    const shell = kind === 2, reach = shell ? 4 : 2.5
    arcs.length = 0
    for (let i = 0; i < rows; i += 16) {
      const end = Math.min(i + 16, rows), box = new THREE.Box3()
      for (let j = i; j <= end; j++) {
        const a = j / rows * 2 * Math.PI, x = Math.cos(a), y = Math.sin(a), r = rimAt(rim, gate.R, a)
        const lo = r - (shell ? .32 : 1.5), hi = r + (shell ? 8.2 : 3.1)
        box.expandByPoint(point.set(x * lo, y * lo, -reach))
        box.expandByPoint(point.set(x * hi, y * hi, reach))
      }
      arcs.push({start: i * sides * 6, end: end * sides * 6, box: box.expandByScalar(.02)})
    }
  }
  function fit(lens) {
    if (!skin) return
    const beat = 1 + .006 * own.uRoomPulse.value
    const seen = []
    arc: for (const {box: {min, max}, start: a, end: b} of arcs) {
      for (const plane of lens.planes) {
        // Project the local box onto the plane, including the actual beat
        // and the squeeze to a line while the opening grows.
        const n = plane.normal, x = n.dot(gate.X) * gate.open, y = n.dot(gate.Y), z = n.dot(gate.N)
        const far = x * (x < 0 ? min.x : max.x) + y * (y < 0 ? min.y : max.y) + z * (z < 0 ? min.z : max.z)
        if (plane.distanceToPoint(gate.at) + beat * far < 0) continue arc
      }
      seen.push([a, b])
    }
    const now = seen.join(); if (now === shown) return
    shown = now; let end = 0
    for (const [a, b] of seen) { skin.index.array.set(round.subarray(a, b), end); end += b - a }
    publish(skin, end)
  }

  // Where the limbs and petals stand on this one. Drawn once, when the opening is made.
  function grow(seed, kind) {
    let s = Math.floor(seed * 9973) >>> 0; const R = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
    const V = THREE.Vector3, L = [], F = [], rim = a => rimAt(gate.uniforms.uRim.value, gate.R, a), TAU = Math.PI * 2
    const limb = (p, w, d, len, b, late) => { if (L.length < LIMBS) L.push([p.x, p.y, p.z, w, d.x, d.y, d.z, len, b.x, b.y, b.z, late]) }, tip = (p, d, len, b) => new V().copy(p).addScaledVector(d, len).addScaledVector(b, len)
    const flower = (p, d, size, late, many = 6) => { const a = new V(d.y, -d.x, .3).normalize(), b = new V().crossVectors(d, a), roll = R() * 6; for (let i = 0; i < many && F.length < LEAVES; i++) { const w = roll + i / many * TAU, o = new V().copy(a).multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)); F.push([p.x, p.y, p.z, size * (.8 + .4 * R()), o.x + d.x * .5, o.y + d.y * .5, o.z + d.z * .5, R(), d.x, d.y, d.z, late]) } }
    if (kind === 0) for (let i = 0; i < 30; i++) {
      const u = (i + .5 + .7 * (R() - .5)) / 30, a = u * TAU, o = new V(Math.cos(a), Math.sin(a), 0), side = new V(-o.y, o.x, 0), P = new V().copy(o).multiplyScalar(rim(a) + 1.35), crown = .5 + .5 * Math.sin(a + .3 + .5 * Math.sin(seed)), len = 1.5 + 4.6 * crown * crown + 2.4 * R() * R(), lean = .18 * (R() - .5)
      limb(P, .26, new V().copy(o).addScaledVector(side, lean).normalize(), len, new V(0, 0, -.30).addScaledVector(side, .22 * Math.cos(a)), .1 + .12 * R())
      for (const z of [1, -1]) { const from = new V().copy(o).multiplyScalar(rim(a) + .95); from.z = z * .55; const w = new V(0, 0, z * .85).addScaledVector(o, .55).normalize(), l = (z > 0 ? 2.6 + 2.2 * crown : 1.3) * (.8 + .4 * R()); limb(from, .19, w, l, new V(0, 0, -z * .10).addScaledVector(o, z > 0 ? .62 : .25), .16 + .1 * R())
        if (z > 0) flower(tip(from, w, l, new V(0, 0, -.10).addScaledVector(o, .62)), new V().copy(o).multiplyScalar(.6).add(new V(0, 0, .7)).normalize(), .9 + 1.0 * R(), .34, 7) }
      const b = new V(0, 0, -.30).addScaledVector(side, .22 * Math.cos(a)); for (let k = 0; k < 2; k++) { const t = .5 + .5 * k - .2 * R() * (1 - k), D = new V().copy(o); flower(new V().copy(P).addScaledVector(D, len * t).addScaledVector(b, len * t * t), new V(R() - .5, R() - .5, .9).normalize(), .65 + .75 * R(), .36 + .05 * k, 6) }
    }
    if (kind === 1) { const branch = (p, d, len, w, depth, late, root) => { const b = new V((R() - .5) * .7, root ? -.35 : .32, (R() - .5) * .7); limb(p, w, d, len, b, late); const end = tip(p, d, len, b), on = new V().copy(d).addScaledVector(b, 2).normalize()
      if (depth) for (let i = 0; i < 2 + (R() < .5); i++) { const t = .45 + .5 * R(), at = new V().copy(p).addScaledVector(d, len * t).addScaledVector(b, len * t * t); branch(at, new V().copy(on).add(new V(R() - .5, R() - .5, R() - .5).multiplyScalar(1.5)).normalize(), len * (.45 + .25 * R()), w * .5, depth - 1, late + .07, root) }
      if (!root) { for (let k = 0; k < (depth ? 1 : 3); k++) { const t = 1 - k * .28; flower(new V().copy(p).addScaledVector(d, len * t).addScaledVector(b, len * t * t), new V().copy(on).add(new V(R() - .5, R() - .5, R() - .2)).normalize(), .34 + .3 * R(), late + .12, 5) } } }
      for (let i = 0; i < 34; i++) { const a = (i + R()) / 34 * TAU, up = Math.sin(a), o = new V(Math.cos(a), up, (R() - .5) * 1.1), P = new V(Math.cos(a), up, 0).multiplyScalar(rim(a) + 1.5); P.z = (R() - .5) * 1.1; const root = up < -.35; branch(P, o.add(new V(0, root ? -.5 : .35, 0)).normalize(), (root ? 2.2 : 1.7) * (.7 + .9 * R()) + 1.6 * Math.max(0, Math.abs(up) - .3), .24 + .12 * R(), root ? 1 : 2, .08 + .12 * R(), root) } }
    for (const [g, list] of [[stem, L], [blade, F]]) { names.forEach((n, k) => { const b = g.getAttribute(n); list.forEach((x, i) => b.array.set(x.slice(k * 4, k * 4 + 4), i * 4)); b.needsUpdate = true }); g.instanceCount = list.length }
    const hue = [[[.98, .30, .34], [1, .74, .42]], [[.98, .42, .62], [1, .82, .84]], [[.30, .42, .95], [.62, .86, 1]], [[1, .56, .16], [1, .84, .36]]][Math.floor(R() * 4)]; petalA.value.setRGB(...hue[0]); petalB.value.setRGB(...hue[1])
    if (quality.name === "phone") measure(kind)
    skins.forEach((m, k) => { m.visible = k === kind }); limbs.forEach((m, k) => { m.visible = k === kind && L.length > 0 }); leaves.visible = kind < 2
  }
  const of = kind => kind < 2 ? [skins[kind], limbs[kind], leaves] : [skins[kind]]
  return {object, of, grow, fit, dispose() { for (const m of made) { m.geometry.dispose(); m.material.dispose() } }}
}
