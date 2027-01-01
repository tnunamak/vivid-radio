// The threads of the rain. Each is one thin ribbon with two ways down: straight, and along the ribs, webs and pillars of a hall. One number leads it from one to the other.
export const NOISE = /* glsl */`
float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){return smoothstep(a,b,x);} float sq(float x){return x*x;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
`
/** The hall: half width of the nave, length of a bay, where the vault springs, its crown, and the arches to the aisles. */
export const HALL = {W: 6.2, B: 11, SPRING: 14.5, CROWN: 30, LOW: 7.5, ARCH: 12.2, BAYS: 9, NEAR: 16}
const F = x => x.toFixed(4), {W, B, SPRING, CROWN, LOW, ARCH} = HALL

// fall: where it falls (x, z), a number of its own, how thick (less than 0: it falls close round the walker and goes with them).  stand: the pillar it goes to (x, z), the heading away from it, reach to the crown.  more: kind (0 rib, 1 web, 2 wall, 3 stays outside), radius on the pillar, place along the wall, strength
export const RAIN_VERT = NOISE + /* glsl */`
attribute vec4 fall,stand,more; uniform vec3 uEye,uWho; uniform float uOpen,uTime,uPixel,uBell,uBellTall,uSway,uFocus,uHigh;
varying float vShaft; varying float vX,vD,vK,vOwn,vKind,vPower,vFar,vY,vWide; varying vec3 vN,vP;
vec3 arc(float R,float h,float th,out float ang){ float r=(R*R+h*h)/(2.*R); float most=acos(clamp((r-R)/r,-1.,1.)); ang=most*th; return vec3(r-r*cos(ang),r*sin(ang),r*(most-ang)); }
// along the hall: u 0 at the crown, 1 on the floor. Gives the place, the way from the crown, and the side that looks into the nave
vec3 built(float u,out float d,out vec3 n){ vec3 out1=vec3(sin(stand.w),0.,cos(stand.w)),P=vec3(stand.x,0.,stand.y)+out1*more.y; float R=stand.z-more.y,ang; 
  if(more.x<1.5){ float h=${F(CROWN - SPRING)}; vec3 a=arc(R,h,1.-sat(u/.58),ang); float y=${F(SPRING)}*pow(1.-sat((u-.58)/.42),2.); d=a.z+(u>.58?${F(SPRING)}-y:0.); n=normalize(out1*cos(ang)-vec3(0.,sin(ang),0.)); return P+out1*a.x+vec3(0.,u<.58?${F(SPRING)}+a.y:y,0.); }
  float q=more.z,ang0,h=${F(ARCH - LOW)}; vec3 dir=vec3(0.,0.,sign(out1.z)); float half1=${F(B / 2)};
  float r=(half1*half1+h*h)/(2.*half1),tq=acos(clamp((r-q)/r,-1.,1.)),rr=(half1*half1+${F((CROWN - SPRING) ** 2)})/(2.*half1); float top=${F(SPRING)}+rr*sin(acos(clamp((rr-q)/rr,-1.,1.))),yq=${F(LOW)}+r*sin(tq);
  n=vec3(-sign(stand.x),0.,0.); vec3 p=vec3(stand.x,0.,stand.y)+n*more.y*.6;
  if(u<.4){ float y=mix(top,yq,u/.4); d=${F(CROWN)}-y; return p+dir*q+vec3(0.,y,0.); }
  if(u<.75){ ang0=tq*(1.-(u-.4)/.35); d=${F(CROWN)}-yq+r*(tq-ang0); return p+dir*(r-r*cos(ang0))+vec3(0.,${F(LOW)}+r*sin(ang0),0.); }
  float y=${F(LOW)}*pow(1.-(u-.75)/.25,1.5); d=${F(CROWN)}-yq+r*tq+${F(LOW)}-y; return p+vec3(0.,y,0.); }
const float ROOM=2.3; float beside(){ return mod(fall.y-uWho.z+ROOM,2.*ROOM)-ROOM; }
vec3 falls(float u,float y){ y+=9.*sq(1.-ss(0.,.4,u)); return vec3((fall.w<0.?uWho.x:0.)+fall.x+.05*sin(uTime*.4+fall.z*40.+y*.3)*uSway*step(0.,fall.w),y,fall.w<0.?uWho.z+beside():fall.y); }
float turn(float u){ float far=sat(abs(stand.y-uWho.z)/90.),late=.34*(1.-u)+.26*far+.14*fract(fall.z*7.); return more.x>2.5?0.:ss(0.,1.,sat(uOpen*1.74-late)); }
vec3 way(float u,out float d,out float k,out vec3 n){ float e; vec3 m,c=built(u,e,m),a=falls(u,c.y); k=turn(u);
  // the dry bell round the lifted hand; at the great moment it grows, and what it pushes away becomes the hall
  vec2 o=a.xz-uWho.xz; float r=max(length(o),.02),b=uBell*sqrt(max(1.-sq(min(a.y/uBellTall,1.)),0.)); float r2=pow(pow(r,5.)+pow(b,5.)+1e-9,.2); a.xz=uWho.xz+o/r*r2;
  n=vec3(o/r,0.).xzy*sat((r2-r)/max(uBell,.1)*2.5); d=39.-a.y; d=mix(d,e,k); n=mix(n,m,k); c.y*=uHigh; return mix(a,c,k); }
void main(){ float u=position.y,d,d2,k,k2; vec3 n,n2,p=way(u,d,k,n),q; vec3 v=uEye-p; float far=length(v);
  // rain too far off to be seen in the quiet, or wholly behind us, is not drawn: one answer for a whole thread
  float seen=max(fall.w<0.?1.:1.-ss(36.,54.,uEye.z-fall.y),ss(0.,.25,uOpen)); if(seen<=0.||(fall.w>0.&&fall.y>uEye.z+1.&&stand.y>uEye.z+12.)){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(k<=0.&&distance(p.xz,uWho.xz)>2.5*uBell+.5)q=p+vec3(0.,u<.5?-1.:1.,0.);else q=way(u<.5?u+.012:u-.012,d2,k2,n2); vec3 T=u<.5?q-p:p-q; if(dot(T,T)<1e-9)T=vec3(0.,-1.,0.);
  v/=max(far,.01); vec3 side=cross(normalize(T),v); side/=max(length(side),.05);
  float web=step(.5,more.x)*(1.-step(2.5,more.x)),wide=mix(abs(fall.w),mix(.10,.30,more.w)*mix(.50,1.05,k),web);
  float blur=uFocus*abs(1./max(far,.6)-1./13.)*far*.055*(1.-step(13.,far)),w=max(wide+blur,uPixel*far*mix(.62,1.2,web)); vPower=more.w*wide/w*seen*mix(1.,ss(0.,.42,u),step(.72,abs(cos(stand.w)))*step(stand.y,uEye.z)*k)*(fall.w<0.?mix(1.-ss(.6*ROOM,ROOM,abs(beside())),1.,k):1.); vWide=w/(uPixel*far);
  vX=position.x; vD=d; vK=k; vOwn=fall.z; vKind=web; vShaft=ss(.50,.64,u)*(1.-step(1.5,more.x)); vFar=far; vN=n; vP=p; vY=u; gl_Position=projectionMatrix*viewMatrix*vec4(p+side*position.x*w,1.); }`

export const RAIN_FRAG = NOISE + /* glsl */`
uniform float uDeep,uFall,uLit,uWave,uWaveGlow,uChoir,uTime,uMoon,uGoldK; uniform vec3 uWho,uLampAt;
varying float vShaft,vX,vD,vK,vOwn,vKind,vPower,vFar,vY,vWide; varying vec3 vN,vP;
void main(){ float x=vX; float one=exp(-x*x*3.5)-.03;
  // a web carries several fine threads side by side
  float c=(x+vOwn*7.)*3.,show=1.-ss(.3,.9,fwidth(c)),cell=floor(c),h=fract(cell*.381966+vOwn*53.7),f=fract(c)-.5,fine=mix(.42,exp(-f*f*40.)*(.5+h),show)*(1.-ss(.75,1.,abs(x)));
  float line=mix(one,fine,vKind),own=mix(vOwn,fract(h*7.31),vKind*show);
  // drops: long soft streaks that run down it
  float run=vD*mix(.085,.095,vK)-uFall*(.75+.5*own)+own*37.,a=fract(run),drop=ss(0.,.75,a)*(1.-ss(.88,1.,a)),b=fract(run*2.7+own*11.); drop=mix(.45,drop*1.1+.16*ss(.2,.8,b)*(1.-ss(.85,1.,b)),1.-ss(40.,110.,vFar));
  vec3 L=normalize(vec3(-.55,.35,.62)); float lam=dot(vN,L)*.5+.5; lam=mix(.55,lam*lam*lam*1.9+.04+.20*sat(-vN.y),sat(dot(vN,vN)));
  vec3 silver=mix(vec3(.50,.66,1.),vec3(.86,.93,1.),lam);
  float near=ss(1.2,5.,vFar),mist=exp(-max(vFar-8.,0.)/mix(20.,58.,vK));
  // in the quiet one slanting beam from the upper left finds the rain round the walker
  vec3 w=vP-uWho; float beam=exp(-sq((w.x+.15+w.y*.42)/(1.7+.16*max(w.y,0.)))-sq(w.z/mix(14.,6.,step(0.,w.z))))*(1.-.5*ss(6.,22.,w.y)); float light=mix((.16+2.7*beam)*(.25+1.5*vOwn*vOwn),1.,vK);
  float e=line*vPower*near*mix(.30+.95*drop,.10+1.45*drop*drop*(.4+1.2*own),vK*(1.-.5*ss(50.,100.,vFar)))*lam*mist*light*mix(1.,mix(mix(1.35,.62,vKind),mix(.50,.16,vKind),vShaft)*(.30+.70*(1.-ss(uDeep-7.,uDeep+7.,uWho.z-vP.z))),vK); vec3 col=silver*e*uMoon*mix(1.,uLit,vK);
  // the small gold light at the end of the hall
  vec3 g=uLampAt-vP; float gd=length(g); col+=vec3(1.,.58,.22)*line*vPower*near*uGoldK*mix(1.,.42,vShaft)*mix(.35+.65*drop,.15+.95*drop*drop,vK)*(.22+.78*sat(dot(vN,g/max(gd,.1))*.5+.5))/(1.+sq(gd/mix(5.,15.,vK)));
  // the low notes: a wave of brighter drops comes down from the crown
  col+=vec3(.75,.88,1.)*line*vPower*near*mist*uWaveGlow*vK*(exp(-sq((vD-uWave)/2.2))*(.4+drop));
  float foot=ss(0.,mix(1.1,.5,ss(5.,16.,vFar)),vP.y)*mix(.35+.65*ss(3.,11.,vFar),1.,vK); col*=foot;
  gl_FragColor=vec4(col,line*vPower*near*foot*.5*mist); }`

/** Strips, one for each thread: `n` pieces along, and three lists of four numbers for each. They are given from far to near. */
export function threads(THREE, list, n = 18) {
  const g = new THREE.InstancedBufferGeometry(), at = new Float32Array((n + 1) * 6), ix = new Uint16Array(n * 6), N = list.length, fall = new Float32Array(N * 4), stand = new Float32Array(N * 4), more = new Float32Array(N * 4)
  for (let j = 0; j <= n; j++) at.set([-1, j / n, 0, 1, j / n, 0], j * 6)
  for (let j = 0; j < n; j++) ix.set([j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2], j * 6)
  for (let i = 0; i < N; i++) { const t = list[i]; fall.set(t.fall, i * 4); stand.set(t.stand, i * 4); more.set(t.more, i * 4) }
  g.setAttribute("position", new THREE.BufferAttribute(at, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setAttribute("fall", new THREE.InstancedBufferAttribute(fall, 4)); g.setAttribute("stand", new THREE.InstancedBufferAttribute(stand, 4)); g.setAttribute("more", new THREE.InstancedBufferAttribute(more, 4)); g.instanceCount = N; return g
}

/** Which thread goes where. */
export function plot(random) {
  const list = [], {BAYS, NEAR} = HALL, diagonal = Math.atan2(B / 2, W), reach = f => Math.min(W / Math.max(Math.abs(Math.cos(f)), 1e-3), B / 2 / Math.max(Math.abs(Math.sin(f)), 1e-3))
  // the choir: pillars in a half circle, their ribs meet in one point, and slender shafts stand between them
  const end = NEAR - BAYS * B, apse = (a, kind, r, power, fat) => { const x = Math.sin(a) * W, z = end - Math.cos(a) * W; list.push({fall: [x * 2.2 + (random() - .5) * 9, z - random() * 9, random(), fat], stand: [x, z, W, Math.atan2(-x, end - z)], more: [kind, r, 0, power]}) }
  for (let i = 0; i < 44; i++) apse((i + .5) / 44 * Math.PI - Math.PI / 2, 0, 0, .28 + .2 * random(), .02)
  for (let j = -2; j <= 2; j++) for (let i = 0; i < 12; i++) apse(j * Math.PI / 6 + (random() - .5) * .07, 0, .1 * random(), .6 + .5 * random(), .03)
  for (let b = BAYS; b >= 0; b--) { const z = NEAR - b * B, far = b / BAYS
    for (const s of [-1, 1]) {
      const x = s * W, head = f => Math.atan2(-s * Math.cos(f), Math.sin(f)) // f 0 over the nave, a quarter turn along the wall
      const put = (f, kind, r, q, power, fat) => { const at = kind === 0 && far < .7 && random() < .42 ? null : [s * random() * 2.1 * W * (random() < .25 ? 1.9 : 1), z + (random() - .5) * B]; list.push({fall: at ? [...at, random(), fat] : [(random() * 2 - 1) * 2.3, random() * 40, random(), -fat * .8], stand: [x, z, reach(f), head(f)], more: [kind, r, q, power]}) }
      const last = b === BAYS, n = far > .6 ? 9 : 12
      for (const f of [0, diagonal, -diagonal, Math.PI / 2, -Math.PI / 2]) { const strong = f === 0 ? 1.25 : 1; if (last && f < 0) continue; for (let i = 0; i < n * strong; i++) { const a = random() * 2 - 1; put(f + a * .075, 0, .52 + .09 * random(), 0, (.3 + .8 * random() ** 2) * (f === 0 ? 1.15 : .9), .011 + .020 * random() ** 3) } }
      for (let i = 0; i < 38; i++) { const f = (i + random()) / 38 * Math.PI - Math.PI / 2; if (!last || f > 0) put(f, 1, .50, 0, .34 + .24 * random(), .02) }
      for (let i = 0; i < 20; i++) { const q = ((i >> 1) + .5 * random() + .25) / 10 * B / 2; put(i % 2 ? Math.PI / 2 : -Math.PI / 2, 2, .36, q, .20 + .14 * random(), .02) }
    } }
  return list
}
