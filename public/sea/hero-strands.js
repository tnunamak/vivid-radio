// Everything that trails: four oral arms and many tentacles, simulated as ropes in the open water.
//
// A rope may go slack but not stretch. Water drags it sideways far more than lengthwise, so a strand follows its own path,
// lags behind each stroke and folds up when the animal slows. Slack is passed on, and the drawing turns it into curls.
//
// Each time the bell closes it throws a ring of water back. The ring runs down all strands side by side: where it passes they
// bow outward, and behind it they swing in a little too far before they hang again. It starts only from the bell's own closing,
// so it keeps the time of the song without knowing it. A quick stroke throws a short fast ring, a slow one a long slow breath.
//
// The snare is the second voice: it throws all strands round the axis to the other side, left, then right, like a skirt at a
// turn. There they stay until the next one, so that they move on the hit and are still between two. It goes across the way of
// the ring and far faster, so both can pass the same place. Without a snare the strands slowly hang straight again.
export const NODES = 32
export const ARMS = 4
const PAST = 512, CELLS = 72, CELL = .1 // steps remembered, and the ring's place along a strand in tenths of a metre
const SNARE_GAP = .42, CRACK = 14 // seconds between two twists at least, and how fast one runs down in metres a second

// What leaves the bell runs down the strands: row[k] is what passes k cells below it now.
function runner() {
  const thrown = new Float32Array(PAST), passed = new Float64Array(PAST), row = new Float32Array(CELLS)
  let head = 0, way = 0
  return {row, step(value, pace, dt) {
    way += pace * dt; head = (head + 1) % PAST; thrown[head] = value; passed[head] = way
    // what left the bell when the water had gone x metres less is at x now
    for (let k = 0, ago = 0; k < CELLS; k++) {
      const gone = way - k * CELL; while (ago < PAST - 2 && passed[(head - ago - 1 + PAST) % PAST] > gone) ago++
      const a = (head - ago + PAST) % PAST, b = (a - 1 + PAST) % PAST, far = passed[a] - passed[b]
      row[k] = far > 0 && passed[b] <= gone ? thrown[a] + (thrown[b] - thrown[a]) * Math.min(1, Math.max(0, (passed[a] - gone) / far)) : 0
    }
  }}
}

export function createStrands(THREE, random, tentacles, reduced = false) { // reduced: the viewer wants less motion
  const chains = ARMS + tentacles, count = chains * NODES
  const x = new Float32Array(count * 3), old = new Float32Array(count * 3), shown = new Float32Array(count * 3)
  const data = new Float32Array(count * 2 * 4) // row 2c: place and slack. row 2c+1: a steady sideways direction and length
  const texture = new THREE.DataTexture(data, NODES, chains * 2, THREE.RGBAFormat, THREE.FloatType)
  const info = Array.from({length: chains}, (_, c) => {
    if (c < ARMS) return {arm: true, angle: c * Math.PI / 2, length: [3.9, 4.7, 3.4, 4.3][c], drag: .26, stiff: .05, seed: random() * 40}
    const k = c - ARMS, cleft = Math.round(k * 16 / tentacles * 1) % 16
    const long = random()
    return {arm: false, angle: (tentacles <= 16 ? cleft : k % 16) * Math.PI / 8 + (Math.floor(k / 16) - 1) * .085 * (tentacles > 32 ? 1 : 0) + (random() - .5) * .03, length: 1.1 + 4.2 * long * long * long + random() * 1.3, drag: .2 + random() * .1, stiff: .02 + random() * .03, seed: random() * 40}
  })
  const lengths = new Float64Array(chains)
  const stroke = runner(), crack = runner(), ring = stroke.row, snap = crack.row
  let started = false, pace = 1.9, closed = 0, heave = 0, heaving = 0, twist = 0, twisting = 0, side = 0, since = 9, quickly = 0, turn = 1, was = 0
  const throwRing = (squeeze, quick, dt) => {
    // a heavy spring, pushed only while the bell closes: it goes past its rest once, which is the follow-through
    const push = Math.min(1, Math.max(0, squeeze - closed) / dt * .5) ** .7; closed = squeeze
    heaving += ((push * 1.1 - heave) * 130 - heaving * 9) * dt; heave += heaving * dt
    pace += (1.9 + 3.3 * quick - pace) * dt * 1.5; stroke.step(heave, pace, dt)
  }
  const throwSnap = (snare, life, dt) => {
    since += dt; if (snare > .35 && snare > was + .08 && since > SNARE_GAP) { since = 0; turn = -turn; side = turn * (.55 + .45 * Math.min(1, snare)) * (.35 + .65 * life) }
    was = snare; if (since > 1.2) side -= side * dt * .8
    twisting += ((side - twist) * 520 - twisting * 32) * dt; twist += twisting * dt; crack.step(twist, CRACK, dt)
  }
  const at = (row, x) => { const q = Math.min(x / CELL, CELLS - 1.001), i = q | 0; return row[i] + (row[i + 1] - row[i]) * (q - i) }
  // roots[c] = {p, d, side}: where the strand is held, which way it leaves, and a sideways direction
  const step = (roots, lead, life, squeeze, t, dt, snare = 0) => {
    if (started) { // when the lead is set down in another place, its strands go with it
      const a = roots[0].p.x - x[0], b = roots[0].p.y - x[1], c = roots[0].p.z - x[2]
      if (a * a + b * b + c * c > 64) for (let i = 0; i < x.length; i += 3) { x[i] += a; old[i] += a; x[i + 1] += b; old[i + 1] += b; x[i + 2] += c; old[i + 2] += c }
    }
    const f = lead.forward, reach = .72 + .28 * Math.min(1, life * 1.6), quick = lead.quick ?? 0, sink = (.035 + .16 * (1 - quick)) * dt // in a quiet part they hang
    throwRing(squeeze, quick, dt); throwSnap(snare, life, dt); quickly = quick
    for (let c = 0; c < chains; c++) {
      const s = info[c], r = roots[c], o = c * NODES * 3, seg = s.length * reach / (NODES - 1)
      lengths[c] = seg
      if (!started) for (let i = 0; i < NODES; i++) for (let k = 0; k < 3; k++) { const q = i * seg; x[o + i * 3 + k] = old[o + i * 3 + k] = r.p.getComponent(k) + r.d.getComponent(k) * q }
      for (let k = 0; k < 3; k++) { x[o + k] = r.p.getComponent(k); x[o + 3 + k] = x[o + k] + r.d.getComponent(k) * seg }
      for (let i = 2; i < NODES; i++) {
        const a = o + i * 3, b = a - 3, u = i / (NODES - 1)
        let tx = x[a] - x[b], ty = x[a + 1] - x[b + 1], tz = x[a + 2] - x[b + 2]; const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= tl; ty /= tl; tz /= tl
        // slow currents, and the stream that the ring drags along: strong behind the bell, and never gone further down, so it draws the strand long
        const px = x[a], py = x[a + 1], pz = x[a + 2], q = i * seg, drawn = -(.35 + .6 * Math.exp(-q * .7)) * Math.max(0, at(ring, q)) * dt
        const wx = (Math.sin(py * .9 + t * .33 + s.seed) + Math.sin(pz * 1.7 - t * .47)) * .05 * dt + f.x * drawn
        const wy = (Math.sin(pz * .8 - t * .29 + s.seed * 1.7) + Math.sin(px * 1.5 + t * .41)) * .04 * dt + f.y * drawn - sink
        const wz = (Math.sin(px * .9 + t * .37 + s.seed * .6) + Math.sin(py * 1.6 + t * .43)) * .05 * dt + f.z * drawn
        let vx = px - old[a] - wx, vy = py - old[a + 1] - wy, vz = pz - old[a + 2] - wz
        const along = vx * tx + vy * ty + vz * tz, side = 1 - s.drag, slip = 1 - s.drag * .5
        vx = wx + (vx - tx * along) * side + tx * along * slip; vy = wy + (vy - ty * along) * side + ty * along * slip; vz = wz + (vz - tz * along) * side + tz * along * slip
        old[a] = px; old[a + 1] = py; old[a + 2] = pz
        const stiff = s.stiff * (1 - u) * (1 - u) * 2 + .004, e = a - 6
        x[a] = px + vx + (2 * x[b] - x[e] - px) * stiff; x[a + 1] = py + vy + (2 * x[b + 1] - x[e + 1] - py) * stiff; x[a + 2] = pz + vz + (2 * x[b + 2] - x[e + 2] - pz) * stiff
      }
    }
    // the four arms keep a little room between them
    for (let i = 3; i < NODES; i++) for (let c = 0; c < ARMS; c++) for (let e = c + 1; e < ARMS; e++) {
      const a = (c * NODES + i) * 3, b = (e * NODES + i) * 3, dx = x[a] - x[b], dy = x[a + 1] - x[b + 1], dz = x[a + 2] - x[b + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, want = .36 + .4 * i / NODES
      if (d < want) { const g = (want - d) / d * .03; x[a] += dx * g; x[a + 1] += dy * g; x[a + 2] += dz * g; x[b] -= dx * g; x[b + 1] -= dy * g; x[b + 2] -= dz * g }
    }
    // Each link needs the corrected position of its neighbour. Work across the ropes so those waits overlap.
    // After the arms have parted the ropes are independent. Each still gets all nine passes, from root to tip.
    for (let pass = 0; pass < 9; pass++) for (let i = 2; i < NODES; i++) {
      const last = pass === 8 || i === 2
      for (let c = 0, a = i * 3; c < chains; c++, a += NODES * 3) {
        const seg = lengths[c], b = a - 3, dx = x[a] - x[b], dy = x[a + 1] - x[b + 1], dz = x[a + 2] - x[b + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6
        const least = seg * .8, want = d > seg ? seg : d < least ? least : d; if (want === d) continue
        const g = (d - want) / d * (last ? 1 : .5)
        x[a] -= dx * g; x[a + 1] -= dy * g; x[a + 2] -= dz * g
        if (!last) { x[b] += dx * g; x[b + 1] += dy * g; x[b + 2] += dz * g }
      }
    }
    started = true
  }
  const base = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3()
  const write = roots => {
    const fast = Math.min(1, quickly), calm = (reduced ? .3 : 1) * (1 - .4 * fast) // quick strokes follow each other so closely that full bows would only be a flutter
    // Slack makes neighbouring nodes buckle left and right. Draw the smooth path between them; the curls below show the slack.
    base.copy(roots[0].p); for (let i = 0; i < x.length; i += 3) { shown[i] = x[i] - base.x; shown[i + 1] = x[i + 1] - base.y; shown[i + 2] = x[i + 2] - base.z }
    for (let pass = 0; pass < 6; pass++) for (let c = 0; c < chains; c++) for (let k = 0; k < 3; k++) {
      const o = c * NODES * 3 + k; let was = shown[o + 3]
      for (let i = 2; i < NODES - 1; i++) { const a = o + i * 3, here = shown[a]; shown[a] = was * .25 + here * .5 + shown[a + 3] * .25; was = here }
    }
    for (let c = 0; c < chains; c++) {
      const seg = info[c].length / (NODES - 1); S.copy(roots[c].side)
      let slack = 0
      for (let i = 0; i < NODES; i++) {
        const a = (c * NODES + i) * 3, q = (c * 2 * NODES + i) * 4, w = ((c * 2 + 1) * NODES + i) * 4, n = i < NODES - 1 ? a : a - 3
        T.set(shown[n + 3] - shown[n], shown[n + 4] - shown[n + 1], shown[n + 5] - shown[n + 2]); const l = T.length() || 1e-6; T.divideScalar(l)
        slack += (Math.max(0, 1 - l / seg) - slack) * .4
        S.addScaledVector(T, -S.dot(T)).normalize() // carried along the strand without twisting
        // The ring bows the strand away from the others. It is drawn, not pushed: pushes add up over some strokes and fold the strand.
        const now = Math.min(1.2, Math.max(-.4, at(ring, i * seg))), u = i / (NODES - 1), bow = (info[c].arm ? .36 : .2) * u / (u + .3) * (1 - .45 * u * u) * now * calm, over = at(snap, i * seg), front = Math.min(1, Math.abs(over - at(snap, i * seg + 1.4))), aside = (info[c].arm ? 1 : .55) * (.36 - .12 * fast) * u / (u + .3) * (1 - .45 * u * u) * over * (reduced ? 0 : 1), long = 1 + now + .35 * front // long: the ring is kept as the length of this direction
        data[q] = shown[a] + (S.y * T.z - S.z * T.y) * bow + S.x * aside; data[q + 1] = shown[a + 1] + (S.z * T.x - S.x * T.z) * bow + S.y * aside; data[q + 2] = shown[a + 2] + (S.x * T.y - S.y * T.x) * bow + S.z * aside; data[q + 3] = slack
        data[w] = S.x * long; data[w + 1] = S.y * long; data[w + 2] = S.z * long; data[w + 3] = info[c].length
      }
    }
    texture.needsUpdate = true
  }
  return {texture, base, info, chains, step, write, dispose() { texture.dispose() }}
}

const SPLINE = /* glsl */`
uniform highp sampler2D uStrands; uniform highp vec3 uStrandBase; // places are kept from the first root: far out in the open sea small numbers stay exact
vec4 node(int i,int row){return texelFetch(uStrands,ivec2(clamp(i,0,${NODES - 1}),row),0);}
void strand(float t,int c,out vec4 p,out vec3 tan1,out vec3 side,out float len,out float ring){ // ring: the ring that passes here
  float x=clamp(t,0.,1.)*${(NODES - 1).toFixed(1)}; int i=int(min(floor(x),${(NODES - 2).toFixed(1)})); float f=x-float(i);
  vec4 a=node(i-1,c*2),b=node(i,c*2),d=node(i+1,c*2),e=node(i+2,c*2);
  p=.5*((2.*b)+(d-a)*f+(2.*a-5.*b+4.*d-e)*f*f+(3.*b-a-3.*d+e)*f*f*f);
  tan1=normalize(((d-a)+2.*(2.*a-5.*b+4.*d-e)*f+3.*(3.*b-a-3.*d+e)*f*f).xyz+1e-6);
  vec4 s=mix(node(i,c*2+1),node(i+1,c*2+1),f); side=normalize(s.xyz-tan1*dot(s.xyz,tan1)); len=s.w; p.xyz+=uStrandBase; ring=length(s.xyz)-1.;
  // The song's great moment: the wave that wakes the water leaves the bell, and the strands open behind it from root to tip, and stay open for some breaths.
  if(uWave.w>=0.){float gone=(uWave.w-2.)*.28; ring+=uWaveFade*smoothstep(gone,gone-.9,t*len)*(1.-smoothstep(22.,36.,uWave.w));}
}
`
// An arm is a folded sheet whose edge is far longer than its middle, so the edge must ruffle: small folds on large ones.
export const ARM_VERT = SPLINE + /* glsl */`
attribute float part; uniform float uOpen; varying vec3 vP,vN; varying vec4 vC; varying mediump float vRun;
float wide(float t){return mix(.06,.25,smoothstep(0.,.2,t))*pow(max(1.-t,0.),.62)*(1.-.35*smoothstep(.0,.6,t))+.006;}
vec3 sheet(float t,float u,float len,float slack,float ring){ // where the ring passes the silk spreads. It never reaches .7 m from the middle: dive-eye.js counts on it
  float x=t*len,e=abs(u),w=min(wide(t)*(.62+.38*uOpen)*(1.+.4*ring),.25),sd=u<0.?1.7:0.,q=part*2.1+sd;
  float drift=uTime*.35, k=8.+1.5*sin(part*3.);
  float a=k*x+q+1.3*sin(x*3.1+q)-drift, b=k*2.2*x+q*2.+1.0*sin(x*5.+q)-drift*1.6, c=k*3.4*x+q*3.+sin(x*8.)-drift*2.2;
  float e2=e*e, vary=.62+.38*sin(x*5.3+q*1.7)*sin(x*2.1+q)+.25*sin(x*11.+q*3.); float A=w*(.03+.66*e2)*(1.+slack)*vary;
  float up=A*(.7*sin(a)+e2*.30*sin(b+.6*sin(x*6.+q))+e2*e2*.07*sin(c)), run=A*.05*sin(2.*b+.6)*e2;
  float out1=u*w*(1.+.17*sin(a*.5+1.)+.06*sin(b+2.))+sign(u)*A*.06*sin(b+1.2)*e2;
  return vec3(out1,up+e*w*.55,run); // across, out of the sheet, along the arm
}
void main(){
  float t=position.x,u=position.y*2.-1.; vec4 p; vec3 T,B; float len,ring; int c=int(part+.5); strand(t,c,p,T,B,len,ring); vRun=ring;
  float tw=t*2.6+part*1.3+sin(uTime*.13+part)*.4; vec3 M=cross(T,B); vec3 X=B*cos(tw)+M*sin(tw),Y=cross(T,X);
  float sl=p.w; vec3 o=sheet(t,u,len,sl,ring); float et=.0022/len,eu=.012;
  vec3 dt=(sheet(t+et,u,len,sl,ring)-sheet(t-et,u,len,sl,ring))/(2.*et*len)+vec3(0.,0.,1.), du=sheet(t,u+eu,len,sl,ring)-sheet(t,u-eu,len,sl,ring);
  vec3 n=cross(du,dt); n=normalize(n+vec3(0.,1e-6,0.));
  vP=p.xyz+X*o.x+Y*o.y+T*o.z; vN=X*n.x+Y*n.y+T*n.z; vC=vec4(t,u,o.y/wide(t),part);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
// It must be found on any ground, dark, white or crowded, so it brings its own: a pale hem, a dark line inside it, a deep middle. On white the hem is ink.
export const ARM_FRAG = /* glsl */`
varying vec3 vP,vN; varying vec4 vC; varying mediump float vRun;
void main(){
  vec3 rd=normalize(vP-cameraPosition),N=normalize(vN); N*=sign(dot(-rd,N)+1e-5); float mu=clamp(dot(-rd,N),0.,1.),t=vC.x,e=abs(vC.y);
  float nl=dot(N,uSun),thin=smoothstep(.15,.95,e),grain=noise3(vec3(vC.y*7.,t*150.,vC.w*9.)),fibre=noise3(vec3(vC.y*2.5,t*620.,vC.w*9.+4.));
  vec3 core=mix(vec3(.30,.10,.42),vec3(.62,.025,.06),uWarm),silk=mix(vec3(.62,.42,.82),vec3(1.,.36,.13),uWarm),tip=mix(vec3(.45,.4,.85),vec3(.62,.12,.55),uWarm);
  vec3 skin=mix(core,silk,smoothstep(.05,.8,e+grain*.25-.1)); skin=mix(skin,tip,smoothstep(.25,1.,t)*.75); skin*=.75+.4*grain; mediump float hem=smoothstep(.70,.88,e),line=smoothstep(.34,.60,e)*(1.-hem),ring=clamp(vRun,0.,1.2); skin*=(1.-.5*line)*mix(.55,1.,thin); skin*=1.+(fibre-.5)*.5*thin*smoothstep(7.,2.,distance(vP,cameraPosition));
  vec3 sun=sunHere(vP)*bellShade(vP); float fold=clamp(.5+vC.z*.75,.14,1.1); // deep in a fold it is darker
  float front=max((nl+.35)/1.35,0.),through=thin*(max(-nl,0.)*.9+.25)*(.5+1.2*pow(max(dot(rd,uSun)*.5+.5,0.),3.));
  vec3 c=skin*sun*(front*front*.5+through*.6)*fold+skin*skyHere(N)*.26*fold;
  vec3 h=uHeroPos-vP; float near=1./(1.+dot(h,h)*1.1);
  c+=skin*mix(vec3(.8,.4,.9),vec3(2.3,.85,.3),uWarm)*uGlow*carry(vP)*(near*1.3+.09)*(.45+.55*fold);
  c+=mix(silk,vec3(1.,.80,.56),.85*uWarm)*hem*(.20+.62*uGlow)*(.3+.7*fold)*(1.-.8*uPale);
  c+=mix(skin,silk,.35+.5*thin)*mix(vec3(.75,.5,1.),vec3(1.25,.72,.38),uWarm)*ring*(.10+.34*uGlow)*(.25+.75*thin)*(.3+.7*fold)*(1.-.5*line)*carry(vP); // the stroke's light goes down with the ring
  c+=silk*pow(1.-mu,3.)*(.03+.08*uLife);
  c=mix(c,seaScatter(rd),thin*(.05+.10*mu)*(1.-hem)); // thin silk lets some water colour through
  mediump float ink=uPale*max(hem,pow(1.-mu,2.)*.8); c=mix(c,c*vec3(.34,.07,.20)+vec3(.035,.0,.03),ink);
  gl_FragColor=vec4(seaFog(c,vP),1.);
}`
// Tentacles face the camera and never get thinner than a pixel: past that they fade instead, so they stay lines.
export const TENT_VERT = SPLINE + /* glsl */`
attribute float part; uniform float uTall; varying vec3 vP,vA; varying vec4 vC; varying mediump float vRun;
void main(){
  float t=position.x,sd=position.y*2.-1.; vec4 p; vec3 T,B; float len,ring; strand(t,int(part+.5),p,T,B,len,ring); vRun=ring;
  float h=fract(part*.618),x=t*len; vec3 M=cross(T,B);
  float curl=(.004+.06*smoothstep(.02,.45,p.w))*smoothstep(.10,.62,t)*(.5+h),w=x*(3.4+2.8*h)+part*2.+uTime*.2;
  vec3 at=p.xyz+(B*cos(w)+M*sin(w))*curl; T=normalize(T+(-B*sin(w)+M*cos(w))*curl*(3.4+2.8*h));
  vec3 view=at-cameraPosition; float far=length(view); vec3 across=normalize(cross(T,view)+1e-5);
  float r=mix(.0095,.0018,pow(t,.6))*(.75+.5*h)*(1.+1.5*exp(-x*16.))*sqrt(clamp(x*28.,.0,1.))*(1.+.12*sin(x*60.)*smoothstep(3.,1.5,far)),px=far/(projectionMatrix[1][1]*uTall*.5),draw=max(r,px*.7);
  at+=across*sd*draw; vP=at; vA=across; vC=vec4(t,sd,min(1.,r/draw),h);
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
}`
export const TENT_FRAG = /* glsl */`
varying vec3 vP,vA; varying vec4 vC; varying mediump float vRun;
void main(){
  vec3 rd=normalize(vP-cameraPosition),N=normalize(normalize(vA)*vC.y-rd*sqrt(max(1.-vC.y*vC.y,0.))); float t=clamp(vC.x,0.,1.),nl=dot(N,uSun);
  vec3 skin=mix(mix(vec3(.4,.18,.5),vec3(.7,.03,.05),uWarm),mix(vec3(.7,.55,.9),vec3(1.,.42,.14),uWarm),smoothstep(.0,.75,t+vC.w*.3)); skin=mix(skin,mix(vec3(.5,.3,.85),vec3(.86,.10,.30),uWarm),smoothstep(.04,.0,t));
  vec3 c=skin*(sunHere(vP)*bellShade(vP)*(max((nl+.4)/1.4,0.)*.5+.3*pow(max(dot(rd,uSun)*.5+.5,0.),2.))+skyHere(N)*.25);
  vec3 h=uHeroPos-vP; c+=skin*uGlow*vec3(1.6,.75,.35)*carry(vP)*(1.1/(1.+dot(h,h))+.16+.35*uHits*smoothstep(.0,.2,t)*(1.-t)+.30*clamp(vRun,0.,1.2));
  c*=mix(vec3(1.),vec3(.45,.14,.26),uPale*.8); // ink on white
  gl_FragColor=vec4(seaFog(c,vP),clamp(vC.z,0.,1.)*smoothstep(1.,.93,t)); // a sliver at the root can carry opacity past 1, which would take light away
}`
