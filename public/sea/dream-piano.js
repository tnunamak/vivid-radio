// A spiral stair whose steps are the 88 keys of a piano. Nobody plays it and nothing holds it up.
// Two laws are broken: it hangs in nothing, and it answers the song. All else is a piano: ivory on spruce, ebony between, a
// hinge at the back, strings of gold. A struck key sinks under its note, glows from the gap beneath, and a bead of light runs up its string
// to the key one turn above, which answers. The stair climbs steeper as the song builds and settles into a wide fan when it rests.
// It plays to whoever is looking: of the keys that stand in the picture the lowest are the kick's, the middle ones the snare's, the highest the melody's.
// When the song lets go, and only then, the whole stair opens from the bottom up into a flower of keys.
import {pile, mix, clamp, ss, LIGHT} from "./dream-kit.js"
const {max, min} = Math
const WHITE = 52, TURN = 26, R0 = 3.3, R1 = 10.8, DA = Math.PI * 2 / TURN, MID = 24.5
const BLACK = [1, 0, 1, 1, 0, 1, 1] // from A: is there a black key after this white one?

export function createPiano({THREE, water, quality, reduced}, share) {
  const object = new THREE.Group(), phone = quality.detail < 1
  const store = new Float32Array(64 * 2 * 4), keys = new THREE.DataTexture(store, 64, 2, THREE.RGBAFormat, THREE.FloatType); keys.needsUpdate = true
  const own = {uKeys: {value: keys}, uRise: {value: .4}, uWaveK: {value: 0}, uTick: {value: 0}}, uniforms = {...water.uniforms, ...share, ...own}
  // i counts white keys and may lie between them. Everything on the stair, rail and strings too, asks here where a key is.
  const PATH = /* glsl */`uniform sampler2D uKeys; uniform float uRise,uWaveK,uTick;
vec4 key(float i,float row){return i<0.||i>63.?vec4(0.):texelFetch(uKeys,ivec2(int(i+.5),int(row)),0);}
float loose(float i){float a=max(i-43.,0.)/8.,b=max(4.-i,0.)/4.; return a*a+b*b*.35;}
float turnOf(float i){float a=max(i-43.,0.)/8.,b=max(4.-i,0.)/4.; return (i-${MID})*${DA.toFixed(5)}*mix(1.06,.98,uRise)+a*a*.75-b*b*.16;}
float highOf(float i){float a=max(i-43.,0.)/8.,b=max(4.-i,0.)/4.; return (i-${MID})*mix(.27,.50,uRise)+a*a*4.6-b*b*1.1+uWaveK*sin(i*.42-uTick*1.7)+.10*sin(uTick*.5+i*1.9)*loose(i);}
float sink(float r,float press){return press*1.35*(r-${R0.toFixed(1)})/${(R1 - R0).toFixed(1)};}
vec3 put(float a,float r,float y){return vec3(cos(a)*r,y,sin(a)*r);}
`
  const VERT = water.glsl + PATH + /* glsl */`attribute vec4 tag; attribute vec2 which; varying vec3 p,n,l,m; varying vec4 g; varying vec4 k0;
void main(){ float i=which.x,row=which.y; vec4 k=key(i,row); float c=i+row*.5,a0=turnOf(c),h=highOf(c),free=loose(c);
  // local: x across -1..1, y up in metres, z 0 at the hinge to 1 at the front
  float z=position.z,r=${R0.toFixed(1)}+z*(row<.5?${(R1 - R0).toFixed(1)}:${((R1 - R0) * .63).toFixed(3)}),half1=row<.5?.485:.27,w=r*${DA.toFixed(5)}*half1;
  w-=(row<.5?.0:.10); float tilt=free*.22*sin(uTick*.35+i*2.1); vec3 q=vec3(r,position.y-sink(r,k.r)*(row<.5?1.:.62)+tilt*(r-7.),-position.x*w);
  vec3 o=normal; o.z+=k.r*(row<.5?.18:.1116)*o.y; float C=cos(a0),S=sin(a0); vec3 e=vec3(C*q.x-S*q.z,q.y+h,S*q.x+C*q.z); vec3 b=vec3(o.z,o.y,-o.x); b=vec3(C*b.x-S*b.z,b.y,S*b.x+C*b.z);
  vec4 at=modelMatrix*vec4(e,1.); p=at.xyz; n=mat3(modelMatrix)*b; l=vec3(position.x*w,position.y,r); m=normal; g=vec4(position.x,tag.x,i,row); k0=vec4(k.g,row<.5?key(i-1.,0.).g:0.,row<.5?key(i+1.,0.).g:0.,k.r); gl_Position=projectionMatrix*viewMatrix*at; }`
  const mat = new THREE.ShaderMaterial({uniforms, vertexShader: VERT, fragmentShader: water.glsl + LIGHT + /* glsl */`varying vec3 p,n,l,m; varying vec4 g,k0;
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n),M=normalize(m); float i=floor(g.z+.5),row=step(.5,g.w),part=floor(g.y+.5); vec3 x=vec3(l.x+i*3.7,l.y+i*1.3,l.z+i*2.1);
  vec4 A=skin(x*vec3(.21,.21,.21),M),B=skin(x*.93,M); vec4 F=texture2D(uGrain,vec2((M.x*M.x>.5?l.y:l.x)*.55+i*.31,l.z*.045+i*.17)); float far=smoothstep(.02,.12,length(fwidth(l)));
  float up=smoothstep(.5,.9,M.y),front=smoothstep(.6,.9,M.z),side=clamp(1.-up-front,0.,1.); vec3 L; float edge=1.-abs(g.x);
  if(row<.5){ // ivory over spruce
    float wide=l.z*${(DA * .485).toFixed(5)},toEdge=wide-abs(l.x);
    if(part<.5){ float fibre=F.g*.6+B.g*.0+A.r*.4,crack=smoothstep(.16,.02,A.a)*smoothstep(.52,.70,A.b);
      vec3 alb=mix(vec3(.93,.88,.76),vec3(.88,.74,.50),smoothstep(.45,.75,A.b)*.75); alb*=mix(.86,1.05,fibre); alb=mix(alb,vec3(.30,.19,.12),crack*.55*(1.-far*.7));
      float tread=smoothstep(.55,.0,abs(l.z-9.2)/2.2)*smoothstep(.9,.2,abs(g.x)); alb=mix(alb,vec3(.97,.94,.86),tread*.5*up); alb*=mix(.55,1.,smoothstep(0.,.10+.12*A.r,toEdge)*.75+.25); // grime where the keys meet, polish where feet would go
      float ao=mix(1.,smoothstep(-.1,.55,toEdge)*.35+.65,up)*mix(.45,1.,smoothstep(3.3,4.6,l.z)); N=rough(N,p,fibre*.5+crack*-.6,.05*(1.-far));
      L=whole(seaLight(alb,N,V,p,.30,ao),N,p); L+=mirror(N,V,mix(60.,180.,tread))*fresnel(N,V,.045)*mix(.35,1.,tread*.6+.4*A.r)*ao;
      float gap=exp(-max(toEdge,0.)*3.2); L+=warm(i/${WHITE}.)*(k0.x*(.16+.95*gap*up+.90*front+.55*up*smoothstep(6.5,10.6,l.z))*(.6+.6*fibre)+(g.x<0.?k0.y:k0.z)*gap*.55); }
    else { // the wooden body, with its grain, its lead weights and the dust of a century
      float ring=mix(F.g*.7+F.r*.3,.5,far*.8); vec3 alb=mix(vec3(.62,.36,.17),vec3(.86,.62,.36),ring); alb=mix(alb,vec3(.30,.13,.08),smoothstep(.55,.75,A.b)*.55); 
      vec2 w=vec2(mod(l.z,1.25)-.62,l.y+.62); float lead=length(w)-.20,on=side*step(abs(M.y),.5)*step(6.2,l.z)*step(l.z,9.95); alb=mix(alb,vec3(.20,.21,.25),on*smoothstep(.02,-.02,lead)); float rim=on*smoothstep(.05,.0,abs(lead));
      float ao=mix(.35,1.,smoothstep(.05,-.55,l.y+.0))*mix(1.,.7,step(M.y,-.5)); ao=mix(ao,1.,.35); N=rough(N,p,ring*.6-rim*.3,.10*(1.-far)); L=whole(seaLight(alb,N,V,p,.08,ao*(1.-.5*rim)),N,p); L+=mirror(N,V,20.)*fresnel(N,V,.02)*.25;
      float near=(g.x<0.?k0.y:k0.z); L+=alb*warm(i/${WHITE}.)*(side*near*1.6*smoothstep(-1.4,.1,l.y)+k0.x*.5*step(M.y,-.5)); }
  } else { // ebony: nearly nothing but what it mirrors
    vec3 alb=mix(vec3(.014,.010,.016),vec3(.040,.024,.030),A.r*A.b); float worn=smoothstep(.45,.95,edge<.12?A.r+.35:A.r*.6)*up; alb=mix(alb,vec3(.16,.10,.09),worn*.5); N=rough(N,p,A.r*.5,.03*(1.-far));
    float ao=mix(.4,1.,smoothstep(.15,.8,l.y)); L=whole(seaLight(alb,N,V,p,0.,ao),N,p)+mirror(N,V,110.)*fresnel(N,V,.055)*ao*mix(1.,.5,worn); L+=warm(i/${WHITE}.)*k0.x*.55*exp(-max(l.y-.1,0.)*2.4); }
  gl_FragColor=finish(L,p); }`})
  const add = (geometry, material) => { const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; object.add(mesh); return mesh }
  // a key lies along z from 0 (hinge) to 1 (front). Its rounding is given in metres, so lengths are divided back afterwards
  const block = (len, hw, y0, y1, r, tag, out, shrink = 0) => { const s = out.P.length, h = (y1 - y0) / 2; out.box(hw, h, len / 2, r, phone ? 1 : 2, 1, phone ? 1 : 8, tag); for (let i = s; i < out.P.length; i += 3) { out.P[i] = out.P[i] / hw * (1 - shrink); out.P[i + 1] += (y0 + y1) / 2; out.P[i + 2] = (out.P[i + 2] + len / 2) / len * (1 - shrink * .5) } }
  const white = pile(), black = pile(), W = [], K = []
  block(R1 - R0, .95, -.17, 0, .07, [0, 0, 0, 0], white); block(R1 - R0, .95, -1.05, -.19, .04, [1, 0, 0, 0], white, .05)
  { const s = black.P.length; block((R1 - R0) * .63, .42, -.5, .80, .10, [2, 0, 0, 0], black); for (let i = s; i < black.P.length; i += 3) { const y = black.P[i + 1], f = ss(.0, .8, y); black.P[i] *= 1 - .22 * f; if (black.P[i + 2] > .5) black.P[i + 2] -= .13 * f } }
  for (let i = 0; i < WHITE; i++) { W.push(i, 0); if (BLACK[i % 7] && i < WHITE - 1) K.push(i, 1) }
  const parts = [add(white.done(THREE, {which: [W, 2]}, W.length / 2), mat), add(black.done(THREE, {which: [K, 2]}, K.length / 2), mat)]

  // Strings and rail: brass. tag.x 0 = string, 1 = rail, 2 = post, 3 = lamp post, 4 = the lamp's flame
  const wire = pile(), ring = phone ? 5 : 8
  for (let i = 0; i < WHITE; i++) { const tall = i + TURN < WHITE - 6; wire.sheet((u, v) => [u, v, 0], tall ? (phone ? 10 : 18) : 2, ring, [tall ? 0 : 2, i, 0, 0]) }
  wire.sheet((u, v) => [u, v, 0], phone ? 160 : 320, ring, [1, 0, 0, 0])
  for (let i = 2; i < WHITE; i += 7) { wire.sheet((u, v) => [u, v, 0], [0, .02, .03, .05, .08, .5, .9, .93, .95, .97, 1], ring, [3, i, 0, 0]); wire.sheet((u, v) => [u, v, 0], 8, 10, [4, i, 0, 0]) }
  const brass = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + PATH + /* glsl */`attribute vec4 tag; varying vec3 p,n; varying vec4 g; varying vec2 s0;
vec3 spot(float u,vec4 t){ float i=t.y; 
  if(t.x>.5&&t.x<1.5){ float j=mix(-.4,${WHITE - 1}.4,u); return put(turnOf(j),${(R0 - .25).toFixed(2)},highOf(j)+1.45); }
  float a=turnOf(i),y=highOf(i); if(t.x<.5||t.x<2.5&&t.x>1.5){ float top=t.x<.5?mix(highOf(i+${TURN}.)-1.0,0.,0.):y+1.45,b=t.x<.5?turnOf(i+${TURN}.):a; vec4 k=key(i,0.); float r=${(R0 - .25).toFixed(2)},ring=k.g*k.g*.20*sin(u*3.14159)*sin(u*9.42478+uTick*17.); return put(mix(a,b-6.2831853*mix(1.06,.98,uRise)*0.,0.)+(t.x<.5?u*(b-a-6.2831853):0.)+ring*.5,r+ring,mix(y-.1,top,u)); }
  vec4 k=key(i,0.); float r=9.6,yy=y-sink(r,k.r); return put(a+.075,r,yy)+vec3(0.,t.x<3.5?u*2.35:2.35+u*.55,0.); }
void main(){ float u=position.x,A=position.y*6.2831853; vec3 c=spot(u,tag),d=spot(u+.002,tag)-spot(u-.002,tag),T=normalize(d+vec3(0.,1e-6,0.)),X=normalize(cross(T,abs(T.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.))),Y=cross(X,T); vec4 k=key(tag.y,0.);
  float bead=tag.x<.5?exp(-pow(abs((u-k.b)*9.),2.))*step(.001,k.b)*step(k.b,1.):0.; float r=tag.x<.5?.026+.05*bead:tag.x<1.5?.085:tag.x<2.5?.035+.03*exp(-pow(abs((u-.5)*7.),2.)):tag.x<3.5?mix(.16,.045,smoothstep(0.,.06,u))+.05*smoothstep(.90,.95,u):.24*sqrt(max(1.-pow(abs(u*2.-1.),2.6),0.))+.001;
  r*=max(1.,distance(cameraPosition,(modelMatrix*vec4(c,1.)).xyz)*.00075/r); vec3 o=X*cos(A)+Y*sin(A); vec4 at=modelMatrix*vec4(c+o*r,1.); p=at.xyz; n=mat3(modelMatrix)*o; g=vec4(tag.x,tag.y,bead,k.g); s0=vec2(u,position.y); gl_Position=projectionMatrix*viewMatrix*at; }`,
    fragmentShader: water.glsl + LIGHT + /* glsl */`varying vec3 p,n; varying vec4 g; varying vec2 s0;
void main(){ vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; vec4 A=texture2D(uGrain,vec2(s0.x*3.+g.y*.13,s0.y)); vec3 brass=mix(vec3(1.,.70,.30),vec3(.55,.42,.20),smoothstep(.45,.75,A.r));
  vec3 L=whole(seaLight(brass*.45,N,V,p,0.,1.),N,p)+brass*mirror(N,V,40.)*.75; vec3 hue=warm(g.y/${WHITE}.);
  if(g.x<.5) L=L*.8+hue*(g.w*.5+g.z*3.2); if(g.x>3.5){ float c=abs(dot(N,V)),wick=smoothstep(.72,.98,c)*smoothstep(.95,.55,s0.x),cage=smoothstep(.86,.97,abs(cos(s0.y*18.8496)))+smoothstep(.10,.04,s0.x)+smoothstep(.90,.96,s0.x); vec3 fire=mix(vec3(1.5,.42,.10),vec3(3.6,2.1,.8),wick)*(.35+.65*uWake+.25*uPulse); L=mix(fire*(.35+.65*c)+mirror(N,V,90.)*.6,L*.6,clamp(cage,0.,1.)); }
  gl_FragColor=finish(L,p); }`})
  parts.push(add(wire.done(THREE), brass))

  // ---- the player. The tape has no notes, only bands and strikes, so it listens for what starts. Which key answers depends on what the lens has before it.
  const list = n => new Float32Array(n), press = list(104), speed = list(104), want = list(104), held = list(104), energy = list(104), bead = list(104).fill(2), slow = {low: 0, pres: 0, air: 0}, rest = {low: 0, pres: 0, air: 0, kick: 0, snare: 0}, hit = {kick: 0, snare: 0}
  let rise = .4, tick = 0, wave = 0, kicks = 0, snares = 0, since = 9, steps = 0, bass = 6, back = 20, line = 34, mean = .4, wide = .1, before = 0, gone = 99, bloom = 0, notch = 0, turned = 0, most = 0, shown = []
  const loose = i => { const a = max(i - 43, 0) / 8, b = max(4 - i, 0) / 4; return [a, b] }, eye = new THREE.Vector3(), tip = new THREE.Vector3(), out = new THREE.Vector3(), turn = new THREE.Quaternion()
  const angle = i => { const [a, b] = loose(i); return (i - MID) * DA * mix(1.06, .98, rise) + a * a * .75 - b * b * .16 }, height = i => { const [a, b] = loose(i); return (i - MID) * mix(.27, .5, rise) + a * a * 4.6 - b * b * 1.1 }
  // The white keys that turn their front to us and stand in the picture, lowest first. At least three: then also those nearest to its edge.
  const look = ({camera}) => { const near = []; turn.copy(camera.quaternion).invert(); const e = camera.projectionMatrix.elements
    for (let i = 1; i < WHITE - 1; i++) { const a = angle(i); tip.set(Math.cos(a) * 8.5, height(i), Math.sin(a) * 8.5).applyMatrix4(object.matrixWorld); out.set(Math.cos(a), 0, Math.sin(a)).transformDirection(object.matrixWorld); eye.copy(camera.position).sub(tip); const away = out.dot(eye) < .04 * eye.length()
      eye.negate().applyQuaternion(turn); near.push([i, (away ? 50 : 0) + (eye.z > -1 ? 99 : max(Math.abs(eye.x * e[0]), Math.abs(eye.y * e[5])) / -eye.z)]) }
    near.sort((a, b) => a[1] - b[1]); shown = near.filter(([, far], n) => n < 3 || far < .86).map(([i]) => i).sort((a, b) => a - b) }
  const among = (share, more = 0) => shown[clamp(Math.round(share * (shown.length - 1)) + more, shown.length < 5 ? 0 : 1, shown.length - 1)]
  const middle = more => shown.find(i => i >= max(among(.36, more), bass + 4)) ?? shown.at(-1) // never so near the foot that two drums look like one
  const strike = (i, v, row = 0) => { if (!Number.isFinite(i) || !Number.isFinite(v) || i < 1 || i > WHITE - 2 || row && !BLACK[i % 7]) return; const e = i + row * WHITE; want[e] = max(want[e], v); if (!reduced) speed[e] += 9 * v; energy[e] = max(energy[e], v); if (!row && bead[i] > .5) bead[i] = 1e-3 }
  const play = ({music: M, dt, camera}) => {
    for (const k in rest) rest[k] -= dt; since += dt; steps++
    const start = (band, gate, wait) => { const d = M[band] - slow[band]; slow[band] += d * (d > 0 ? .10 : .20); if (d < gate || rest[band] > 0) return 0; rest[band] = wait; return clamp(.45 + d * 1.6) }
    const drum = (name, x) => { const fresh = x > .3 && x > hit[name] + .1 && rest[name] <= 0; hit[name] = x; if (fresh) rest[name] = .15; return fresh }
    const kick = drum("kick", M.hitKick), snare = drum("snare", M.hitSnare), low = start("low", .10, .3), pres = start("pres", .07, .2), air = start("air", .08, .22)
    if (kick || snare || pres || air || steps % 30 === 0) { look({camera}); if (!shown.includes(bass)) bass = among(.08); if (shown.at(-1) < bass + 2) bass = shown[0]; if (!shown.includes(back) || back < bass + 2) back = middle(0) }
    // The foot of the stair: three steps go down together, the same three for a bar. They wait a little raised, and are only changed when they no longer stand in the picture or the bar is over.
    const foot = v => { for (const k of [-1, 0, 1]) strike(bass + k, k ? v * .85 : v) }
    if (kick) { since = 0; foot(.75 + .25 * M.hitKick); notch++; if (++kicks % 4 === 0) bass = among(.08, min([0, 2, 1, 3][(kicks >> 2) & 3], shown.length >> 2)); if (shown.at(-1) < bass + 2) bass = shown[0] }
    else if (low && since > 1.5) foot(.5 * low) // no drums: the bass plays it softly
    if (snare) { strike(back, .7 + .3 * M.hitSnare); strike(back + 2, .6 + .3 * M.hitSnare); if (++snares % 4 === 0) back = middle([0, 1, 2, 1][(snares >> 2) & 3]) }
    // The line: the brighter the sound, measured against its last notes, the higher the key
    if (pres || air) { const off = .45 * M.air + .35 * M.pres + .2 * M.harmonic - mean; mean += off * .15; wide += (Math.abs(off) - wide) * .15; const from = min(shown.length - 4, Math.round(.36 * (shown.length - 1)) + 2), k = clamp(.5 + off / (2.2 * max(wide, .02))); let i = shown[clamp(Math.round(mix(from, shown.length - 1, k)), 0, shown.length - 1)]; if (i === line && want[i] > .3) i = line + (off > 0 ? 1 : -1); line = i; if (pres) strike(line, .9 * pres); if (air) strike(line, air * .9, 1) }
  }
  // The song lets go: the keys, held down through its last breath, swing up one after another, from the lowest to the highest in half a second, and stand in petals of five. Each kick turns the flower by one key.
  const flower = ({music: M, dt}) => { const now = M.release ?? 0; if (now > .03 && before <= .03 && gone > 5) { gone = 0; most = 0 } before = now; gone += dt; most = max(most, now); turned += (notch - turned) * (1 - Math.exp(-dt * 14)); bloom = 0
    const quiet = 1 - ss(.15, .55, M.level ?? 0), breath = (M.gather ?? 0) ** 2 * .6, ready = ss(.2, .6, M.level ?? 0) * .22 * (1 - ss(0, .3, M.gather ?? 0)), size = 1 + .5 * clamp(most * 1.2)
    for (let i = 0; i < WHITE; i++) for (let row = 0; row < 2; row++) { const c = i + row * .5, t = gone - .012 * c, e = i + row * WHITE, open = ss(0, .22, t) * (1 - ss(3.6, 6.4, gone + .02 * c)); bloom = max(bloom, open)
      if (t >= 0 && t - dt < 0) energy[e] = max(energy[e], .8)
      if (reduced) { held[e] = bloom = 0; continue } // less motion: the light alone runs up the stair
      const petal = open * size * (1.55 + 1.25 * Math.cos((c - turned) * Math.PI * 2 / 5.2)), mine = row ? 0 : Math.abs(i - bass) < 2 || i === back || i === back + 2 ? ready * (1 - open) : 0, sway = quiet * .10 * Math.sin(tick * .8 - c * .35)
      held[e] = (breath * (gone < 1 ? 0 : 1) - petal - mine + sway) * (row ? 1.61 : 1) } } // a black key has to stay above its white ones: its own stroke is .62 of theirs
  return {
    object, size: 17, name: "piano", get play() { return {press, energy, want, shown, bass, back, line, bloom} },
    step(frame) {
      const {music: M, dt, life} = frame; tick = (tick + dt) % (40 * Math.PI) /* whole turns of every wave that reads it, so it stays smooth for hours */; play(frame); flower(frame)
      const aim = clamp(.12 + .55 * M.level + .5 * (M.release ?? 0) + .25 * life - .3 * (M.hush ?? 0)); rise += (aim - rise) * dt * .35; wave += ((.05 + .10 * M.hitSwell) * (1 - .5 * (M.hush ?? 0)) - wave) * dt * .6
      for (let e = 0; e < 104; e++) { want[e] *= want[e] > .02 ? 1 - dt * 4.5 : 0; if (reduced) press[e] = speed[e] = 0; else { const f = (max(held[e], min(1.1, held[e] + 1.6 * want[e])) - press[e]) * 520 - speed[e] * 34; speed[e] += f * dt; press[e] += speed[e] * dt } energy[e] *= 1 - dt * 2.2
        if (e < WHITE && bead[e] < 1.5) { const was = bead[e]; bead[e] += dt * .75; if (was < 1 && bead[e] >= 1 && e + TURN < WHITE - 6) { want[e + TURN] = max(want[e + TURN], .12); energy[e + TURN] = max(energy[e + TURN], .4) } }
        const o = (e < WHITE ? e : e - WHITE + 64) * 4; store[o] = press[e]; store[o + 1] = energy[e]; store[o + 2] = e < WHITE && bead[e] < 1 ? bead[e] : 0 }
    },
    draw() { keys.needsUpdate = true; own.uRise.value = rise; own.uWaveK.value = wave; own.uTick.value = tick },
    clear(x, y, z) { const r = Math.hypot(x, z), a = Math.atan2(z, x) / (DA * mix(1.06, .98, rise)), s = mix(.27, .5, rise); let d = 1e9; const up = 5.5 * bloom * clamp((r - R0) / (R1 - R0)); for (let k = -2; k < 3; k++) { const i = clamp(a + k * TURN, -MID, WHITE - 1 - MID), da = (a + k * TURN - i) * DA * r, h = y - i * s + .1, dy = Math.max(0, h - 1.1 - up, -h - 1.1), dr = Math.max(R0 - .4 - r, r - R1); d = Math.min(d, dr < 0 && dy === 0 && da === 0 ? Math.max(dr, -1) : Math.hypot(Math.max(0, dr), dy, da)) } return d },
    dispose() { for (const m of parts) m.geometry.dispose(); mat.dispose(); brass.dispose(); keys.dispose() },
  }
}
