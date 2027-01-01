// The ten thousand. Every bird has two homes: a place in a folded cloth, and a place in one great bird. Between them runs a river: it begins at a lifted hand and ends at the great bird's breast.
// The vertex shader knows all three. Between the birds lie soft puffs of their own tone, with the same homes: what is too small to be seen as birds is smoke.
export const KIT = /* glsl */`
float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){return smoothstep(a,b,x);} float sq(float x){return x*x;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
`
const LAG = "1.25" // how far the stroke of the wings is behind at the tips

// sheet: along and across the cloth, off the cloth, a number of its own. spot: the place in the great bird (1 = half its span): along the wing, forwards, upwards; then how late it arrives (0..1).
// own: how thin it is there, size, how far behind the front edge (-1: body, -2: tail), how close it is there. position.z: 0 a bird, 1 a puff
export const FLOCK_VERT = KIT + /* glsl */`
attribute vec4 sheet,spot,own;
uniform vec3 uFlock,uBirdAt,uWingWay,uHeadWay,uBackWay,uRiver[4]; uniform vec4 uWing; uniform vec2 uLift;
uniform float uTime,uFold,uSheet,uLoose,uSpan,uWave,uBack,uSize,uPixel,uTurn,uBloom,uPulse,uPulseGlow;
varying vec4 vC; varying vec3 vQ;
void main(){
  float t=uFold,seed=sheet.w,puff=position.z;
  // the cloth: a long ribbon that twists about its own length. Seen on its edge it is close and dark, seen flat it is thin and wide
  float a=sheet.x+.09*sin(sheet.x*5.1-t*.7)+.05*sin(sheet.y*3.+t*.5);
  float phi=1.20*sin(a*2.7+t*.55)+.50*sin(a*5.3-t*.41+sheet.y*.8),b=(sheet.y+.16*sin(a*4.+t*.6))*.46,ring=uPulseGlow*exp(-sq((abs(a)-uPulse)/.22));
  vec3 q=vec3(a*.96,.30*sin(a*2.1+t*.33+.6)+.10*sin(a*5.-t*.5)+b*cos(phi)+.05*ring,1.3*b*sin(phi)+.25*sin(a*1.7-t*.29));
  q+=sheet.z*vec3(.05,.07,.16)+.018*sin(vec3(1.1,.9,1.3)*t*2.+seed*vec3(37.,61.,83.));
  float ct=cos(uTurn),st=sin(uTurn); q=vec3(ct*q.x+st*q.z,q.y,ct*q.z-st*q.x);
  vec3 cloth=uFlock+q*uSheet;

  // the great bird. uWing: where the stroke is, how strong, how far the wings are open, the tail's spread. The stroke runs from the shoulder to the tip, and the rear edge comes after the front one
  float ax=abs(spot.x),side=spot.x<0.?-1.:1.,palm=max(ax-.44,0.),c=max(own.z,0.),run=uWing.x-${LAG}*ax,wing=step(-.5,own.z);
  float up=uLift.x*ax+uLift.y*ax*ax+uWing.y/${LAG}*(cos(run)-cos(uWing.x));
  up*=wing*ss(.03,.24,ax);
  float open=sat(uWing.z*1.6-.6*ax); open=open*open*(3.-2.*open);
  float out1=sqrt(max(ax*ax-.85*up*up,.05*ax*ax))*mix(.12,1.,open),ahead=spot.y-(1.-open)*ax*.80-palm*.60*uWing.y*sat(cos(uWing.x-.5));
  up+=c*.15*uWing.y*sin(run-1.2)+wing*.016*sin(ax*11.-t*2.3+c*4.)*ss(.1,.5,ax);
  if(own.z<-1.5) out1*=uWing.w;
  ahead+=.010*sin(ax*9.+t*1.3+spot.y*7.); out1+=.006*sin(spot.y*17.-t*1.7);
  vec3 shake=.0055*sin(vec3(1.3,1.1,.9)*t*2.+seed*vec3(41.,67.,89.));
  vec3 great=uBirdAt+uSpan*(uWingWay*(side*out1+shake.x)+uHeadWay*(ahead+shake.y)+uBackWay*(up+spot.z+shake.z));

  // the river: all of it follows the one that flew first, those nearest to the breast in front
  float late=spot.w,go=.04+1.02*late+.10*seed,travel=1.95-.70*late,x=sat((uWave-go)/travel),u=x*(1.6-.6*x),v=1.-u;
  vec3 line=uRiver[0]*v*v*v+3.*uRiver[1]*v*v*u+3.*uRiver[2]*v*u*u+uRiver[3]*u*u*u;
  float wide=mix(.10,.085*uSpan,u*u)*(1.-.84*ss(.48,1.,u)); line+=wide*vec3(sheet.y+.3*sin(u*11.-t*2.),sheet.z+.3*cos(u*9.-t*2.),sheet.z*.8);
  float join=ss(-.42,.10,uWave-go)*ss(0.,.34,uWave),k=ss(.56,1.06,(uWave-go)/travel);
  // and back: no river, the cloth of the wings loosens where it is
  float back=sat(uBack*1.9-.9*(.5+.5*sin(a*3.1+sheet.y*2.3+1.))); back=back*back*(3.-2.*back);
  vec3 p=mix(mix(mix(cloth,line,join),great,k),cloth,back); p+=sin(back*3.14159)*uSheet*.25*vec3(sin(a*3.+1.),cos(a*2.3),sin(a*2.+sheet.y));
  float is=k*(1.-back),flow=join*(1.-k)*(1.-back);

  float far=max(-(viewMatrix*vec4(p,1.)).z,1.),shine=.5+.5*sin(run-c*1.4-.4),ring2=uPulseGlow*exp(-sq((length(spot.xy)-uPulse)/.16))*ss(.12,.34,ax);
  float thin=mix(.12*ss(.5,1.,abs(sheet.y))+.2*ring,own.x*uBloom*(.72+.45*shine)+.25*ring2*uBloom,is),alpha;
  if(puff<.5){
    vec3 d0=vec3(1.,.5*cos(a*2.1+t*.33+.6),.45*cos(a*2.7+t*.55)); d0=vec3(ct*d0.x+st*d0.z,d0.y,ct*d0.z-st*d0.x);
    vec3 d=normalize(mix(normalize(d0),uHeadWay+uWingWay*side*.45*ax,is)+flow*.9*normalize(uRiver[3]-uRiver[0]+.001)+vec3(.0001,.0002,0.));
    vec3 s=normalize(cross(d,vec3(.2,.45,.87))+vec3(.0001,0.,0.)),n=cross(s,d); float roll=mix(.95*sin(phi+a*1.5),.5*sin(run)+.35*sin(ax*5.-t*.8),is);
    vec3 s2=s*cos(roll)+n*sin(roll),n2=n*cos(roll)-s*sin(roll); float flap=.22+.50*sin(uTime*(8.+2.5*seed)+seed*40.);
    float size=own.y*uSize*mix(mix(uLoose,uSpan*.031,is),.34,flow*(1.-u)),big=max(size,uPixel*far*1.5); // never finer than a point of the picture: paler in its place
    p+=(s2*position.x+d*position.y+n2*flap*abs(position.x))*big; alpha=.92*min(1.,sq(size/big)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); vQ=vec3(0.);
  } else {
    float solid=step(-1.5,own.z)*step(own.z,-.5),size=mix(mix(uSheet*.075,uSpan*mix(.036*own.y,own.y,solid),is),mix(.28,uSpan*.055,u*u)*(1.-.5*ss(.62,1.,u)),flow); vec4 w=viewMatrix*vec4(p-uHeadWay*uSpan*.022*is*wing*(1.-ss(0.,.3,c)),1.); w.xy+=position.xy*size; gl_Position=projectionMatrix*w;
    alpha=mix(mix(.085+.06*abs(sin(phi)),mix(.25*own.w*(1.-.5*sat(thin)),.55,solid),is),.12,flow); vQ=vec3(position.xy,1.+solid*is);
  }
  float haze=(1.-exp(-far*.0021))*(1.-.88*is);
  vec3 col=mix(mix(vec3(.022,.014,.036),vec3(.16,.060,.055),sat(thin*1.6)),vec3(1.75,.74,.21),sat(thin*thin*1.25)); col=mix(col,vec3(.30,.17,.25),haze);
  vC=vec4(col,alpha);
}`
export const FLOCK_FRAG = /* glsl */`
float sat(float x){return clamp(x,0.,1.);} varying vec4 vC; varying vec3 vQ;
void main(){ float a=vC.a; if(vQ.z>.5){ float d=max(1.-dot(vQ.xy,vQ.xy),0.); a*=mix(d*d,smoothstep(0.,.25,d),sat(vQ.z-1.)); } gl_FragColor=vec4(vC.rgb*a,a); }`

const sat = x => Math.max(0, Math.min(1, x)), smooth = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = smooth(0, 1, x - i), g = smooth(0, 1, y - j), m = (a, b, k) => a + (b - a) * k; return m(m(hash(i, j), hash(i + 1, j), f), m(hash(i, j + 1), hash(i + 1, j + 1), f), g) }
const WRIST = .44
/** The outline of a wing seen from below, s 0 at the back of the bird .. 1 at the tip: the front edge goes forward to the wrist, and from there the long hand sweeps back like a sickle. */
const front = s => s < WRIST ? .14 + .15 * Math.sin(s / WRIST * Math.PI / 2) : .29 - .37 * ((s - WRIST) / (1 - WRIST)) ** 1.8
const rear = s => front(s) - (s < WRIST ? .43 - .10 * smooth(0, WRIST, s) : .33 * (1 - (s - WRIST) / (1 - WRIST)) ** .72)

/** Half the width of the body, y -.40 (root of the tail) .. .35 (point of the beak): a drop, widest close behind the head; a short neck, a small round head, a tiny beak. */
const girth = y => Math.max(y < .07 ? .018 + .114 * smooth(-.46, .07, y) : y < .24 ? .132 - .082 * smooth(.07, .215, y) : 0, Math.sqrt(Math.max(0, .057 ** 2 - (y - .245) ** 2)), y > .27 && y < .35 ? .030 * (1 - (y - .27) / .08) : 0)

/** One place in the great bird and in the cloth: [sheet 4, spot 4, own 4]. */
function place(random, part, puff) {
  const bell = () => (random() + random() + random()) / 1.5 - 1, some = (lo, hi) => lo + (hi - lo) * random()
  let x = 0, y = 0, z = 0, thin = 0, a = 0, b = 0, c = -1, close = 1, late = 0, size = .80 + .42 * random()
  if (part < (puff ? .34 : .17)) { // round like a body, and nothing of it stands over its edge
    for (let n = 0; n < 60; n++) { y = random() < .05 ? some(.285, .35) : some(-.40, .30); if (y > .285 || random() * .132 < girth(y) * (y > .17 ? 1.8 : 1)) break } const w = girth(y), r = puff ? Math.min(.030, w * .62) : .004, q = random() * 6.2832, o = Math.sqrt(random()) * Math.max(0, w - r)
    x = Math.cos(q) * o; z = Math.sin(q) * o * .8; thin = puff ? 0 : .20 * smooth(.78, 1, o / w) * (y < .15 ? 1 : .4); a = bell() * .30; b = some(-.8, .8); late = .12 * (1 - smooth(-.40, .25, y)); close = 1; size = puff ? r : size * (y > .16 ? .55 : .85)
  } else if (part < (puff ? .42 : .30)) { // the tail: short in the middle, and two long outer feathers that end in smoke
    c = -2; let v = 0, w = 0, long = 0, n1 = 0; for (let n = 0; n < 60; n++) { v = random() * 1.12; w = random() * 2 - 1; long = .22 + .72 * Math.abs(w) ** 2.6; n1 = noise(w * 7 + 9, v * 2 + long); if (random() < (1 - .75 * smooth(.3, 1.1, v) * (1 - n1)) * (.45 + .55 * Math.abs(w)) * (v > 1 ? .3 : 1) * (.22 + .78 * smooth(0, .42, v))) break }
    y = -.33 - long * v; x = Math.sign(w) * (Math.abs(w) ** 1.1 * (.055 + .25 * (long * v) ** .85)) + .006 * bell(); z = .012 * bell() + .05 * v * v; thin = smooth(.25, 1, v) * (.55 + .45 * (1 - n1)); close = (1 - .7 * v) * .55; late = .30 + .25 * v; a = bell() * .7; b = -1 + 1.2 * random()
  } else { // a wing: close at the front edge, thinner and thinner towards the rear one, and behind it some that stream after
    let s = 0, n1 = 0, deep = 0; for (let n = 0; n < 80; n++) { s = random(); deep = front(s) - rear(s); if (random() * .44 > deep) continue; c = random() ** 1.35 * 1.45; n1 = .65 * noise(s * 17 - c * 3.2 * s + 3, c * 1.6 + s * 2) + .35 * noise(s * 41 - c * 6 * s, c * 3 + 7)
      const keep = (1 - smooth(.18, 1, c) * (1 - smooth(.30, .68, n1)) * .95) * (1 - .45 * smooth(.3, 1, c)) * (c > 1 ? .55 * Math.exp(-(c - 1) * 6) : 1); if (random() < keep) break }
    const sd = part < (puff ? .71 : .65) ? 1 : -1, ragged = 1 + .10 * (n1 - .5); x = sd * (.030 + .970 * s + .06 * c * smooth(.35, 1, s) * (1 - s)); y = front(s) - deep * c * ragged - .03 * Math.max(0, c - 1); z = bell() * (.022 * (1 - s) + .006) - .03 * (1 - smooth(0, .35, c)) * (1 - s)
    thin = smooth(.34, 1.05, c) * (.45 + .55 * (1 - n1)) * smooth(.02, .16, s) + .25 * smooth(.75, 1, s); close = (1.15 - .95 * smooth(.05, .95, c)) * (.45 + .9 * n1) * (1 - smooth(.88, 1.02, s)); late = .10 + .90 * s; a = sd * (.06 + .94 * s); b = 1 - 2 * Math.min(1, c) }
  b *= Math.max(.05, 1 - a * a) ** .55
  return [a, b, bell() * (random() < .06 ? 2.2 : 1), random(), x, y, z, late, thin, size, c, close]
}
/** All birds as one drawing (two small triangles for the body and two for each wing), or all puffs. */
export function* flock(THREE, count, random, puffs = false) {
  const g = new THREE.InstancedBufferGeometry(), at = puffs ? [-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1] : [0, .55, 0, -.09, .1, 0, 0, -.5, 0, .09, .1, 0], index = [0, 1, 2, 0, 2, 3]
  if (!puffs) for (const s of [-1, 1]) { const o = at.length / 3; at.push(s * .05, .22, 0, s * .05, -.12, 0, s * .45, .30, 0, s, -.12, 0); index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index)
  const sheet = new Float32Array(count * 4), spot = new Float32Array(count * 4), own = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) { const r = place(random, ((i + .5) * .6180339887) % 1, puffs); for (let j = 0; j < 4; j++) { sheet[i * 4 + j] = r[j]; spot[i * 4 + j] = r[4 + j]; own[i * 4 + j] = r[8 + j] } if (i % 160 === 159) yield "the flock" }
  g.setAttribute("sheet", new THREE.InstancedBufferAttribute(sheet, 4)); g.setAttribute("spot", new THREE.InstancedBufferAttribute(spot, 4)); g.setAttribute("own", new THREE.InstancedBufferAttribute(own, 4)); g.instanceCount = count
  return g
}
