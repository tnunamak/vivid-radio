// The ten thousand. Every bird has two homes: a place in a folded cloth, and a place in one great bird. The vertex shader knows both, and a wave runs from the head outwards and carries each from the one to the other.
export const KIT = /* glsl */`
float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){return smoothstep(a,b,x);} float sq(float x){return x*x;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
`
const WRIST = .42, HEAD = .40

// sheet: along and across the cloth, off the cloth, a number of its own.  spot: the place in the great bird (1 = half its span): along the wing, forwards, upwards; then how late the wave arrives (0..1).  own: how thin it is there, size
export const FLOCK_VERT = KIT + /* glsl */`
attribute vec4 sheet,spot; attribute vec2 own;
uniform vec3 uFlock,uBirdAt,uWingWay,uHeadWay,uBackWay,uFirst; uniform vec4 uWing;
uniform float uTime,uFold,uSheet,uLoose,uSpan,uWave,uSize,uPixel,uTurn,uBloom,uPulse,uPulseGlow;
varying float vA,vThin,vFar;
void main(){
  float t=uFold,seed=sheet.w;
  // the cloth: a long ribbon that twists about its own length. Seen on its edge it is dense and narrow, seen flat it is thin and wide
  float a=sheet.x+.09*sin(sheet.x*5.1-t*.7)+.05*sin(sheet.y*3.+t*.5);
  float phi=1.20*sin(a*2.7+t*.55)+.50*sin(a*5.3-t*.41+sheet.y*.8),b=(sheet.y+.16*sin(a*4.+t*.6))*.46;
  float ring=uPulseGlow*exp(-sq((abs(a)-uPulse)/.22));
  vec3 q=vec3(a*.96,.30*sin(a*2.1+t*.33+.6)+.10*sin(a*5.-t*.5)+b*cos(phi)+.05*ring,1.3*b*sin(phi)+.25*sin(a*1.7-t*.29));
  q+=sheet.z*vec3(.05,.07,.16)+.018*sin(vec3(1.1,.9,1.3)*t*2.+seed*vec3(37.,61.,83.));
  float ct=cos(uTurn),st=sin(uTurn); q=vec3(ct*q.x+st*q.z,q.y,ct*q.z-st*q.x);
  vec3 cloth=uFlock+q*uSheet;

  // the great bird: uWing is the angle of the arm, of the hand, how far the hand folds back, and the tail's spread
  float ax=abs(spot.x),side=spot.x<0.?-1.:1.,arm=min(ax,${WRIST.toFixed(2)}),palm=max(ax-${WRIST.toFixed(2)},0.);
  float out1=arm*cos(uWing.x)+palm*cos(uWing.y)*(1.-.35*uWing.z),up=arm*sin(uWing.x)+palm*sin(uWing.y)+.20*palm*palm;
  float ahead=spot.y-palm*uWing.z*.50,rear=ss(.0,.25,-spot.y);
  out1*=mix(1.,uWing.w,(1.-ss(.10,.24,ax))*ss(.28,.60,-spot.y));
  float ring2=uPulseGlow*exp(-sq((length(spot.xy)-uPulse)/.16));
  up+=.022*sin(ax*9.-t*1.9+spot.y*5.)*ss(.15,.5,ax)*(.4+.6*rear)+.03*ring2;
  vec3 shake=.006*sin(vec3(1.3,1.1,.9)*t*2.+seed*vec3(41.,67.,89.));
  vec3 great=uBirdAt+uSpan*(uWingWay*(side*out1+shake.x)+uHeadWay*(ahead+shake.y)+uBackWay*(up+spot.z+shake.z));

  float k=sat((uWave-.20-spot.w*1.20)/1.15); k=k*k*k*(k*(k*6.-15.)+10.);
  float mid=sin(k*3.14159); // on the way all of them bend towards the one that flew first
  vec3 p=mix(cloth,great,k)+mid*((uFirst-cloth)*.16+uSpan*.14*vec3(sin(a*3.+1.),cos(a*2.3),sin(a*2.+sheet.y)));

  // neighbours fly together: the way of each is that of the cloth, or of the great bird
  vec3 d0=vec3(1.,.5*cos(a*2.1+t*.33+.6),.45*cos(a*2.7+t*.55)); d0=vec3(ct*d0.x+st*d0.z,d0.y,ct*d0.z-st*d0.x);
  vec3 d=normalize(mix(normalize(d0),uHeadWay+uWingWay*side*.30*ax,k)+vec3(.0001,.0002,0.));
  vec3 s=normalize(cross(d,vec3(.2,.45,.87))+vec3(.0001,0.,0.)),n=cross(s,d); float roll=mix(.95*sin(phi+a*1.5),.35*sin(ax*5.-t*.8),k);
  vec3 s2=s*cos(roll)+n*sin(roll),n2=n*cos(roll)-s*sin(roll);
  float flap=.22+.50*sin(uTime*(8.+2.5*seed)+seed*40.);

  float far=max(-(viewMatrix*vec4(p,1.)).z,1.),size=own.y*uSize*mix(uLoose,uSpan/24.,k),big=max(size,uPixel*far*1.15); // never finer than a point of the picture: paler in its place
  p+=(s2*position.x+d*position.y+n2*flap*abs(position.x))*big;
  vA=.90*min(1.,sq(size/big)); vFar=1.-exp(-far*.0021);
  vThin=mix(.10*ss(.55,1.,abs(sheet.y)),own.x*uBloom,k)+.25*mix(ring,ring2*uBloom,k);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
export const FLOCK_FRAG = KIT + /* glsl */`
varying float vA,vThin,vFar;
void main(){ vec3 c=mix(vec3(.018,.012,.032),vec3(.95,.43,.19),sat(vThin*.42)); c=mix(c,vec3(.33,.22,.31),vFar*.9); gl_FragColor=vec4(c*vA,vA); }`

const smooth01 = x => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k) }
/** The outline of a wing seen from below, x 0 at the back of the bird .. 1 at the tip: its front edge comes forward to the wrist and then sweeps back. */
const front = x => x < WRIST ? .13 + .15 * Math.sin(x / WRIST * Math.PI / 2) : .28 - .40 * ((x - WRIST) / (1 - WRIST)) ** 1.4
const rear = x => x < WRIST ? -.13 + .05 * Math.sin(x / WRIST * Math.PI / 2) : -.08 - .07 * (x - WRIST) / (1 - WRIST)

/** All birds as one drawing: two small triangles for the body and two for each wing. */
export function flock(THREE, count, random) {
  const g = new THREE.InstancedBufferGeometry(), at = [0, .55, 0, -.09, .1, 0, 0, -.5, 0, .09, .1, 0], index = [0, 1, 2, 0, 2, 3]
  for (const s of [-1, 1]) { const o = at.length / 3; at.push(s * .05, .22, 0, s * .05, -.12, 0, s * .45, .30, 0, s, -.12, 0); index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index)
  const sheet = new Float32Array(count * 4), spot = new Float32Array(count * 4), own = new Float32Array(count * 2), bell = () => (random() + random() + random()) / 1.5 - 1
  const body = Math.floor(count * .15), tail = Math.floor(count * .10)
  for (let i = 0; i < count; i++) {
    let x = 0, y = 0, z = 0, thin = 0, a = 0, b = 0
    if (i < body) { // a spindle, a small round head, a short beak
      const part = random()
      if (part < .80) { const v = random() * 2 - 1, w = Math.sqrt(Math.max(0, 1 - v * v)); y = .02 + .31 * v; x = bell() * .085 * w; z = bell() * .07 * w }
      else if (part < .96) { const q = random() * 6.2832, r = Math.sqrt(random()) * .056; x = Math.cos(q) * r; y = HEAD - .01 + Math.sin(q) * r * 1.15; z = bell() * .04 }
      else { const v = random(); y = HEAD + .05 + .075 * v; x = bell() * .018 * (1 - v) }
      a = bell() * .55; b = (random() * 2 - 1) * .8
    } else if (i < body + tail) { // a fan with light between its feathers
      let v = 0, w = 0, lane = 1; for (let n = 0; n < 40; n++) { v = random(); w = random() * 2 - 1; lane = .5 + .5 * Math.cos(w * 5 * Math.PI); if (random() < 1 - v * .65 * (1 - lane)) break }
      y = -.24 - .36 * v * (1 - .14 * (1 - w * w)); x = w * (.045 + .125 * v); z = bell() * .012; thin = smooth01(v) * (.45 + .55 * (1 - lane))
      a = bell() * .7; b = -1 + 1.3 * random()
    } else { // a wing: close at the front edge, and towards the back the long feathers stand apart
      let w = 0, c = 0, lane = 1, deep = 0; for (let n = 0; n < 60; n++) { w = random(); deep = front(w) - rear(w); if (random() * .40 > deep) continue; c = random() ** 1.3; lane = .5 + .5 * Math.cos((w * 11 + c * 1.1) * Math.PI * 2); if (random() < 1 - c * .70 * (1 - lane)) break }
      const s = random() < .5 ? -1 : 1; x = s * (.04 + .96 * w); y = front(w) - deep * c * (1 + .12 * c * lane); z = bell() * .018
      thin = Math.min(1, smooth01((c - .25) / .75) * (.40 + .60 * (1 - lane)) + .35 * smooth01((w - .65) / .35)); a = s * (.06 + .94 * w); b = 1 - 2 * c
    }
    b *= Math.max(.05, 1 - a * a) ** .55
    sheet.set([a, b, bell() * (random() < .06 ? 2.2 : 1), random()], i * 4); spot.set([x, y, z, Math.min(1, Math.hypot(x, y - HEAD) / 1.16)], i * 4); own.set([thin, .82 + .36 * random()], i * 2)
  }
  g.setAttribute("sheet", new THREE.InstancedBufferAttribute(sheet, 4)); g.setAttribute("spot", new THREE.InstancedBufferAttribute(spot, 4)); g.setAttribute("own", new THREE.InstancedBufferAttribute(own, 2)); g.instanceCount = count
  return g
}
