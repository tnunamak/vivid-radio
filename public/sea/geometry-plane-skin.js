// The substance of the skin and what grows on both of its faces. All of it in the skin's own frame: X and Y along it, N toward the side we came from.
import {grain} from "./geometry-rooms.js"

const BODY = /* glsl */`
uniform vec3 uFoot,uAxisN,uAxisX,uAxisY; uniform vec4 uHole,uPress,uRing,uEyeFoot; uniform vec2 uQ; uniform float uReach,uLine,uSide,uTall,uBeat,uGrow,uSlack,uOther;
float K(vec2 l){return pow(1.+dot(l,l)/(uPress.y*uPress.y),-.72);}
// How far the skin lies beyond its resting plane, at l metres from the lead's foot. Folds of every width, the lead's weight, and slow rings in the substance.
float deep(vec2 l){
  vec2 q=l+uQ; float r=length(l),far=1.-smoothstep(300.,2000.,r);
  float f=1.7*sin(q.x*.061+1.6*sin(q.y*.043))*sin(q.y*.052+1.1*sin(q.x*.031)+1.)+.55*sin(q.x*.17+q.y*.13+1.8*sin(q.y*.11))+.16*sin(q.x*.55-q.y*.41+1.5*sin(q.x*.23));
  f+=.05*uBeat*sin(q.x*.9+uTime*1.3)*sin(q.y*.8-uTime);
  float k=K(l),w=f*far*(1.-k)+uPress.x*k;
  float a=uRing.x*3.1-r; w+=uRing.y*.62*sin(a*1.5)*smoothstep(0.,2.5,a)*exp(-max(a,0.)*.16)*exp(-uRing.x*.16)/(1.+r*.03);
  return w;
}
vec3 onSkin(vec2 l,float w){return uFoot+uAxisX*l.x+uAxisY*l.y-uAxisN*w;}
`
// The same rest in numbers, without the slow rings: how far the skin lies beyond its plane at x, y metres from the lead's foot.
const deepAt = (own, time, x, y) => { const Q = own.uQ.value, press = own.uPress.value, a = x + Q.x, b = y + Q.y, r = Math.hypot(x, y), {sin} = Math, k = (1 + r * r / (press.y * press.y)) ** -.72
  return (1.7 * sin(a * .061 + 1.6 * sin(b * .043)) * sin(b * .052 + 1.1 * sin(a * .031) + 1) + .55 * sin(a * .17 + b * .13 + 1.8 * sin(b * .11)) + .16 * sin(a * .55 - b * .41 + 1.5 * sin(a * .23)) + .05 * own.uBeat.value * sin(a * .9 + time * 1.3) * sin(b * .8 - time)) * (1 - soft(300, 2000, r)) * (1 - k) + press.x * k }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), soft = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
/** How much of what is at `at` the skin takes from the eye, 0..1. The same shape, tear, spread and thin places as in the shaders of this file: who changes one changes the other. */
export function coverOf(own, {uTime, uPlane}, eye, at) {
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z, less = (a, b) => ({x: a.x - b.x, y: a.y - b.y, z: a.z - b.z}), {sin, cos, hypot, atan2, abs} = Math
  const N = own.uAxisN.value, X = own.uAxisX.value, Y = own.uAxisY.value, Q = own.uQ.value, press = own.uPress.value, ring = own.uRing.value, hole = own.uHole.value, time = uTime.value, from = less(eye, own.uFoot.value), way = less(at, eye), all = hypot(way.x, way.y, way.z)
  const e = [from, way].map(v => [dot(v, X), dot(v, Y), dot(v, N)]), pressed = r => (1 + r * r / (press.y * press.y)) ** -.72
  const deep = (x, y) => { const a = x + Q.x, b = y + Q.y, r = hypot(x, y), k = pressed(r), far = 1 - soft(300, 2000, r), t = ring.x * 3.1 - r
    const f = 1.7 * sin(a * .061 + 1.6 * sin(b * .043)) * sin(b * .052 + 1.1 * sin(a * .031) + 1) + .55 * sin(a * .17 + b * .13 + 1.8 * sin(b * .11)) + .16 * sin(a * .55 - b * .41 + 1.5 * sin(a * .23)) + .05 * own.uBeat.value * sin(a * .9 + time * 1.3) * sin(b * .8 - time)
    return f * far * (1 - k) + press.x * k + ring.y * .62 * sin(t * 1.5) * soft(0, 2.5, t) * Math.exp(-Math.max(t, 0) * .16) * Math.exp(-ring.x * .16) / (1 + r * .03) }
  // The sheet stays within so many metres of its plane. Only there does the line of sight have to be looked at closely
  const most = 2.41 + .05 * own.uBeat.value + .62 * ring.y + .12 + abs(press.x), near = e[1][2] ? [(-e[0][2] - most) / e[1][2], (-e[0][2] + most) / e[1][2]].map(t => clamp(t)).sort((a, b) => a - b) : [0, abs(e[0][2]) < most ? 1 : 0]; if (near[1] <= near[0]) return 0
  const over = t => { const x = e[0][0] + e[1][0] * t, y = e[0][1] + e[1][1] * t; return e[0][2] + e[1][2] * t + deep(x, y) }
  let left = 1, t0 = near[0], h0 = over(t0); for (let i = 1; i <= 24; i++) { const t1 = near[0] + (near[1] - near[0]) * i / 24, h1 = over(t1); if (h0 < 0 !== h1 < 0) { const t = t0 + (t1 - t0) * h0 / (h0 - h1), x = e[0][0] + e[1][0] * t - hole.x, y = e[0][1] + e[1][1] * t - hole.y, a = atan2(y, x)
      if (hole.z <= 0 || hypot(x, y) > hole.z * (1 + .13 * sin(a * 3 + 1) + .08 * sin(a * 7 + time * .4) + .05 * sin(a * 13))) { // beside the tear
        const graze = abs(e[1][2]) / all, g = atan2(e[1][1], e[1][0]), front = own.uReach.value * (.8 + .2 * sin(g * 5 + 2 * sin(g * 2))) + .0012, tongue = .5 + .3 * sin(g * 5 + 1.7 * sin(g * 2) + 1) + .2 * sin(g * 11 + 2 * sin(g * 3)), P = uPlane.value
        const edge = graze > front ? 0 : soft(front, front * .35, graze) * soft(.07 + .07 * tongue, .24 + .24 * tongue, graze) * (.3 + .7 * soft(1, 9, abs(dot(eye, P) + P.w))); const bare = own.uBare.value, there = edge * edge; if (there >= bare) left *= 1 - there * (bare > 0 ? soft(bare, bare + Math.min(.12, bare), there) : 1) } }
    t0 = t1; h0 = h1 }
  return 1 - left
}
export function createSkin(ctx) {
  const {THREE, water, quality, random} = ctx, phone = quality.detail < 1, v2 = () => ({value: new THREE.Vector2()}), v3 = () => ({value: new THREE.Vector3()}), v4 = () => ({value: new THREE.Vector4()}), f = (x = 0) => ({value: x})
  const tex = grain(THREE, random, ctx.make); tex.anisotropy = 8
  const own = {uFoot: v3(), uTail: v3(), uAxisN: v3(), uAxisX: v3(), uAxisY: v3(), uHole: v4(), uPress: v4(), uRing: v4(), uEyeFoot: v4(), uQ: v2(), uReach: f(), uLine: f(), uSide: f(), uTall: f(), uBare: f(), uBeat: f(), uGrow: f(), uSlack: f(), uOther: f(1), uGrain: f(tex)}
  // The common shade is drawn too coarsely for a face this wide and close. The lead's own, bell and long tail, is worked out here instead and is soft.
  const softly = "uniform vec3 uTail;\n" + water.glsl.replace("mediump float lit=seaShade(p,N);", "").replace("  mediump vec3 sun=mix(MED(M_moon,s)", "  mediump float lit=1.; for(int i=0;i<5;i++){ float back=float(i)*1.05; vec3 q=uHeroPos-uTail*back-p; float s=dot(q,uSun),d=length(q-uSun*s),r=1.-.17*float(i); lit*=1.-(.86-.12*float(i))*smoothstep(0.,.6,s)*exp(-max(s,0.)*.045)*(1.-smoothstep(r*.45,r*1.15+s*.16,d)); }\n$&") // cheap, so it comes where it is needed
  const uniforms = {...water.uniforms, ...own}, object = new THREE.Group(); object.visible = false; object.name = "plane"
  // Rings of a web, fine at the wound and as wide as the horizon at the end. No level of detail is needed.
  const RINGS = phone ? 96 : 150, SPOKES = phone ? 96 : 160, P = [], I = []
  const radii = Array.from({length: RINGS + 1}, (_, i) => .12 * Math.expm1(12 * i / RINGS)), chord = Math.cos(Math.PI / SPOKES), indicesPerRing = SPOKES * 6
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SPOKES; j++) P.push(i / RINGS, j / SPOKES * Math.PI * 2, i)
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SPOKES; j++) { const a = i * (SPOKES + 1) + j, b = a + SPOKES + 1; I.push(a, b, a + 1, a + 1, b, b + 1) }
  const web = new THREE.BufferGeometry(); web.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); web.setIndex(I)
  const stuff = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: true, vertexShader: water.glsl + BODY + /* glsl */`varying vec3 p,n; varying vec2 l; varying float lip,sunk;
void main(){
  float a=position.y,t=position.x; vec2 dir=vec2(cos(a),sin(a)); float rim=uHole.z*(1.+.13*sin(a*3.+1.)+.08*sin(a*7.+uTime*.4)+.05*sin(a*13.)),wide=.12*(exp(12.*t)-1.);
  l=uHole.xy+dir*(rim+wide); float w=deep(l),e=.05+wide*.02; vec2 g=vec2(deep(l+vec2(e,0.))-w,deep(l+vec2(0.,e))-w)/e; n=normalize(uAxisN+uAxisX*g.x+uAxisY*g.y);
  // Where it has parted, the edge is thick and rolls back on itself.
  float open=smoothstep(.0,1.2,uHole.z),roll=1.-smoothstep(0.,1.5,wide); lip=roll*open; float turn=(1.-min(wide/1.1,1.))*3.6*open; w+=.55*open*(1.-cos(turn)); l-=dir*0.; vec3 out3=uAxisX*dir.x+uAxisY*dir.y; n=normalize(n*cos(turn)-out3*sin(turn)); sunk=K(l)*uPress.x;
  p=onSkin(l,w)+out3*(.55*sin(turn)-.0*wide)*open; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.z=min(gl_Position.z,gl_Position.w*.99998);
}`, fragmentShader: softly + BODY + /* glsl */`varying vec3 p,n; varying vec2 l; varying float lip,sunk; uniform sampler2D uGrain; uniform float uBare;
vec4 G(vec2 q){return texture2D(uGrain,q);}
void main(){
  vec3 ray=p-cameraPosition; float L=length(ray); vec3 rd=ray/L; float graze=abs(dot(rd,uAxisN));
  vec2 q=l+uQ; float patchy=G(q*.0031).a,ang=atan(dot(rd,uAxisY),dot(rd,uAxisX))*.15915,front=uReach*(.8+.2*sin(ang*31.416+2.*sin(ang*12.566)))+.0012; if(graze>front)discard;
  // Its own horizon is no edge either: toward it the sheet thins out in long tongues, or it would end in a straight line across whatever is painted behind.
  float tongue=.5+.3*sin(ang*31.416+1.7*sin(ang*12.566)+1.)+.2*sin(ang*69.115+2.*sin(ang*18.85));
  float edge=smoothstep(front,front*.35,graze)*smoothstep(.07+.07*tongue,.24+.24*tongue,graze); if(edge<.004)discard; // 0 at the growing edge
  vec3 N=normalize(n); float flip=dot(N,rd)>0.?-1.:1.; N*=flip; vec3 V=-rd;
  vec2 away=l/(length(l)+.4); float k=K(l),near=k*smoothstep(0.,1.,abs(uPress.x)); vec3 alb; float thin=.3,ao=1.; vec2 slope; vec3 extra=vec3(0.);
  { // a pile, combed by the wind of whatever comes near
    vec2 comb=normalize(vec2(1.,.35)+.9*vec2(sin(q.y*.10+sin(q.x*.05)),sin(q.x*.08+1.4*sin(q.y*.06)))+away*near*7.); vec2 s=vec2(dot(q,comb),dot(q,vec2(-comb.y,comb.x)));
    vec4 a=G(vec2(s.x*.035,s.y*.42)),b=G(vec2(s.x*.09+.3,s.y*1.3)); float strand=a.r*.6+b.r*.4; slope=vec2(-comb.y,comb.x)*(strand-.45)*1.5+comb*.35; ao=mix(.35,1.,smoothstep(.12,.62,strand));
    float lay=dot(normalize(uAxisX*comb.x+uAxisY*comb.y),V)*.5+.5; alb=mix(vec3(.30,.03,.16),vec3(.93,.44,.20),smoothstep(.25,.8,lay*.7+patchy*.4)); alb=mix(alb,vec3(.10,.42,.36),smoothstep(.55,.75,patchy)*.8); extra=alb*pow(1.-abs(dot(N,V)),2.)*.6*uSunColor*strand; thin=.35;
  }
  N=normalize(N+flip*(uAxisX*slope.x+uAxisY*slope.y)*.8/(1.+L*.012)); ao*=mix(1.,.45,clamp(sunk*.12,0.,1.)); 
  // Drawn thin, it lets the light of the other side come through as colour.
  float drawn=smoothstep(.9,6.,sunk)*smoothstep(.05,.5,k); int s=sideOf(cameraPosition);
  vec3 c=seaLight(alb,N,V,p,thin,ao)+extra; c+=alb*scatterOf(1-s,rd)*drawn*2.2*ao*ao*uOther; c=mix(c,(alb*alb*1.2+vec3(.16,.02,.06))*uSunColor*.6+c*.45,lip*.65);
  c=through(s,c,rd,min(L,130.));
  edge*=mix(.30,1.,smoothstep(1.,9.,abs(dot(cameraPosition,uPlane.xyz)+uPlane.w))); // right at the lens it is a breath of colour, never a curtain over the picture
  if(edge*edge<uBare)discard; // in a rare world: where it is less than half there it leaves nothing, not even its depth
  float there=edge*edge; if(uBare>0.)there*=smoothstep(uBare,uBare+min(.12,uBare),there); // what lies just above the cut is faint, so a wide even part comes and goes over some pictures
  gl_FragColor=vec4(c,there);
}`})
  const mesh = new THREE.Mesh(web, stuff); mesh.frustumCulled = false; mesh.renderOrder = -1; mesh.userData.shadow = false; // laid down before every other thing that is part clear
  object.add(mesh)

  // What hangs and what stands: one shape, a stalk with a heavy head. Small and hanging on our side, tall and standing on the other, from the same roots.
  const COUNT = phone ? 100 : 144, CELL = 13, across = Math.ceil(Math.sqrt(COUNT)), dice = new Float32Array(COUNT * 4).map(() => random())
  const pod = (S, NV, NA) => {
    const Q = [], J = [], seat = new Float32Array(COUNT * 4), g = new THREE.InstancedBufferGeometry()
    for (let i = 0; i <= NV; i++) for (let j = 0; j <= NA; j++) Q.push(i / NV, j / NA * Math.PI * 2, 0)
    for (let i = 0; i < NV; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; J.push(a, b, a + 1, a + 1, b, b + 1) }
    for (let i = 0; i < COUNT; i++) seat.set([(i % across + dice[i * 4]) * CELL, (Math.floor(i / across) + dice[i * 4 + 1]) * CELL, S, across * CELL], i * 4)
    g.setAttribute("position", new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(J); g.setAttribute("seat", new THREE.InstancedBufferAttribute(seat, 4)); g.setAttribute("dice", new THREE.InstancedBufferAttribute(dice, 4)); g.instanceCount = COUNT; return g
  }
  const buds = pod(0, 12, phone ? 9 : 13), giants = pod(1, phone ? 14 : 20, phone ? 12 : 20)
  const flesh = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + BODY + /* glsl */`attribute vec4 seat,dice; varying vec3 p,n; varying vec4 D; varying float v,S,A;
float girth(float v){return mix(.075,.05,v)+.12*exp(-v*14.)+.17*pow(max(sin(3.1416*clamp((v-.60)/.40,0.,1.)),0.),.7)*(1.+.25*v);}
void main(){
  v=position.x; A=position.y; S=seat.z; D=dice; float wide=seat.w*(S<.5?.29:1.); vec2 l=mod(seat.xy*(S<.5?.29:1.)-uQ-uEyeFoot.xy,wide)-wide*.5+uEyeFoot.xy; float r=length(l-uHole.xy),grow=1.-smoothstep(.36,.5,length(l-uEyeFoot.xy)/wide); vec3 root=onSkin(l,deep(l));
  float big=dice.x*dice.x,len=S<.5?mix(.5,2.4,dice.y*dice.y)*uGrow:mix(16.,62.,big)*uTall; vec3 up=S<.5?normalize(vec3(0.,-1.,0.)+uAxisN*.35):normalize(-uAxisN+.22*(uAxisX*(dice.z-.5)+uAxisY*(dice.w-.5)));
  grow*=smoothstep(uHole.z+1.,uHole.z+5.+len*.12,r)*smoothstep(.5,4.,length(l)); 
  vec3 mid=root+up*len*.5; float room=min(length(cross(cameraPosition-root,up)),length(cross(uHeroPos-root,up))); if(S>.5)grow*=smoothstep(7.,17.,room); else grow*=smoothstep(1.2,3.,room);
  grow*=1.-smoothstep(uReach*.5,uReach*.9,abs(dot(normalize(root-cameraPosition),uAxisN))); len*=grow; // they draw in with the skin, none is switched off
  vec3 a=normalize(cross(up,vec3(.31,.2,.93))),b=cross(up,a); float bend=len*(.10*sin(uTime*.5+dice.z*6.3)+.12*(dice.w-.5)),rooted=smoothstep(.5,3.,uReach),g=(girth(v)-(1.-rooted)*.12*exp(-v*14.))*mix(smoothstep(0.,.16,v),1.,rooted)*len*(S<.5?.42:.40)*(1.+.10*sin(position.y*5.)*smoothstep(.55,.8,v)),dg=(girth(v+.01)-girth(v-.01))/.02*.41;
  vec3 side3=a*cos(position.y)+b*sin(position.y); vec3 grownOut=S<.5?uAxisN*len*.30*(1.-(1.-v)*(1.-v)):vec3(0.); p=root+up*len*v*mix(v,1.,S)+grownOut+a*bend*v*v+side3*g*(1.+(.22*cos(position.y*(5.))+.0*dice.x)*smoothstep(.58,.8,v)); n=normalize(side3-up*dg); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(grow<.01)gl_Position=vec4(2.,2.,2.,1.);
}`, fragmentShader: water.glsl + BODY + /* glsl */`varying vec3 p,n; varying vec4 D; varying float v,S,A; uniform sampler2D uGrain;
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; float h=smoothstep(.55,.75,v); vec4 a=texture2D(uGrain,vec2(A*.955+D.x+.12*sin(v*9.),D.y+v*.35)),b=texture2D(uGrain,vec2(A*2.865,D.y+v*.9)),wide=texture2D(uGrain,vec2(A*.1592,v*.8+D.w)); float strand=a.r*.6+b.r*.4; N=normalize(N+cross(N,vec3(.3,.9,.2))*(strand-.42)*1.5);
  vec3 alb=mix(vec3(.20,.03,.17),mix(vec3(.80,.30,.16),vec3(.10,.32,.34),smoothstep(.35,.7,D.z*.5+wide.a*.6)),h)*(.12+1.7*strand*strand+.3*strand); alb=mix(alb,vec3(.95,.82,.62),smoothstep(.93,1.,v)*.7); vec3 c=seaLight(alb,N,V,p,.30+.25*h,mix(.25,1.,smoothstep(0.,.3,v))*mix(.45,1.,smoothstep(.15,.6,strand)))+alb*pow(1.-abs(dot(N,V)),2.5)*uSunColor*.5; gl_FragColor=vec4(seaFog(c,p),1.); }`})
  const [short, tall] = [buds, giants].map(g => { const m = new THREE.Mesh(g, flesh); m.frustumCulled = false; m.userData.shadow = false; object.add(m); return m })
  // Of the hundred that stand round the lens most are behind it or beside the picture. The first of each list are those it can see.
  const lens = new THREE.Frustum(), sight = new THREE.Matrix4(), ball = new THREE.Sphere(), root = new THREE.Vector3(), first = [buds, giants].map(g => ({g, seats: g.attributes.seat.array.slice(), at: g.attributes.seat.array, dice: new Float32Array(COUNT * 4)}))
  for (const f of first) f.g.setAttribute("dice", new THREE.InstancedBufferAttribute(f.dice, 4))
  const choose = ({g, seats, at, dice: thrown}, tall) => {
    const wide = across * CELL * (tall ? 1 : .29), k = tall ? 1 : .29, Q = own.uQ.value, E = own.uEyeFoot.value, X = own.uAxisX.value, Y = own.uAxisY.value, N = own.uAxisN.value, ring = own.uRing.value, time = water.uniforms.uTime.value, hero = water.uniforms.uHeroPos.value; let n = 0
    const round = (x, m) => x - m * Math.floor(x / m)
    for (let i = 0; i < COUNT; i++) {
      const x = round(seats[i * 4] * k - Q.x - E.x, wide) - wide / 2 + E.x, y = round(seats[i * 4 + 1] * k - Q.y - E.y, wide) - wide / 2 + E.y
      if (Math.hypot(x - E.x, y - E.y) > wide * .5) continue // it has drawn in there
      const long = tall ? (16 + 46 * dice[i * 4] ** 2) * own.uTall.value : (.5 + 1.9 * dice[i * 4 + 1] ** 2) * own.uGrow.value
      root.copy(own.uFoot.value).addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(N, -deepAt(own, time, x, y))
      // Half of it on each side of its middle; how far that can lean, bend and be thick; the rings of the skin; and what the song carries it.
      if (tall) ball.center.copy(N).multiplyScalar(-1).addScaledVector(X, .22 * (dice[i * 4 + 2] - .5)).addScaledVector(Y, .22 * (dice[i * 4 + 3] - .5)).normalize().multiplyScalar(long * .5).add(root)
      else ball.center.copy(root)
      const own_ = tall ? long * .5 + long * .34 : long * 1.7, r = ball.center.distanceTo(hero); ball.radius = own_ + ring.y * .65 + .5
      if (!lens.intersectsSphere(ball)) { ball.radius += water.pulse ? water.pulse.reach(Math.max(0, r - own_), r + own_) : 0; if (!lens.intersectsSphere(ball)) continue }
      for (let c = 0; c < 4; c++) { at[n * 4 + c] = seats[i * 4 + c]; thrown[n * 4 + c] = dice[i * 4 + c] } n++
    }
    g.instanceCount = n; g.attributes.seat.needsUpdate = g.attributes.dice.needsUpdate = n > 0; return n > 0
  }
  const eye = new THREE.Vector3(); let cutAt = -99
  const draw = () => {
    if (!object.visible) return
    const camera = ctx.camera.position, hole = own.uHole.value, reach = own.uReach.value
    eye.copy(camera).sub(own.uFoot.value)
    const x = eye.dot(own.uAxisX.value), y = eye.dot(own.uAxisY.value), z = eye.dot(own.uAxisN.value)
    // The fragment fades out below .07 at the horizon and above at most reach + .0012.
    // Bound the world-space ray for a whole ring, including the chord between its vertices.
    // A rare world (rare.js, ink.js) is made on whatever the depth holds. A sheet that is nearly clear would hide
    // everything seen through it from the paper, the cloth, the glass and the pen, so there it has a cut edge. The cut
    // eats its way in from the faintest parts in half a second, and gives them back the same way.
    const now = water.uniforms.uTime.value, goal = water.portal?.drawing?.on ? .5 : 0, past = Math.abs(now - cutAt); cutAt = now
    own.uBare.value = past > .5 ? goal : own.uBare.value + Math.max(-past, Math.min(past, goal - own.uBare.value))
    const grazing = .06999, front = reach + .00121, slack = .02 + camera.length() * 1e-6
    const depth = Math.max(2.41 + .05 * own.uBeat.value, Math.abs(own.uPress.value.x)) + .62 * own.uRing.value.y + 1.10 + slack // folds, travelling ring and rolled lip
    // What grows draws in where the spread ends (see grow in its shader). Where that reaches nobody in the field round the eye, none is drawn.
    const some = wide => { const h = Math.max(0, Math.abs(z) - depth); return reach * .9 > h / Math.hypot(h, wide / 2 + depth) }
    ctx.camera.updateMatrixWorld(); lens.setFromProjectionMatrix(sight.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse))
    short.visible = own.uGrow.value > 0 && some(across * CELL * .29) && choose(first[0], false); tall.visible = own.uTall.value > 0 && some(across * CELL) && choose(first[1], true)
    const apart = Math.hypot(x - hole.x, y - hole.y) + .55 + slack
    const outer = (Math.abs(z) + depth) * Math.sqrt(1 / (grazing * grazing) - 1)
    const inner = front < 1 ? Math.max(0, Math.abs(z) - depth) * Math.sqrt(1 / (front * front) - 1) : 0
    let end = front > grazing ? RINGS : 0, from = 0
    while (end > 0 && chord * (radii[end - 1] * .99999 + .74 * hole.z) - apart > outer) end--
    while (from < end && radii[from + 1] * 1.00001 + 1.26 * hole.z + apart < inner) from++
    mesh.visible = from < end
    web.setDrawRange(from * indicesPerRing, (end - from) * indicesPerRing)
  }
  return {object, own, draw, dispose() { web.dispose(); buds.dispose(); giants.dispose(); stuff.dispose(); flesh.dispose(); tex.dispose() }}
}
