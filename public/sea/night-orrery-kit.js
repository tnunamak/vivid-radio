// Orrery kit: the night air, the brass and the small worlds, as shaders; and the swept ring with its bevels and teeth.
export const AIR = `
uniform vec3 uLamp; uniform float uT,uFront,uOpen,uFire,uSeed,uOwn,uPlace;
float sq(float x){return x*x;} vec3 nat(vec3 p){return p*2.8571;} // the scene stands at .35 of its own measure in the sea; nat is back to its own metres
float hash(vec2 p){p=fract(p*vec2(123.34,456.21)+uSeed*.017);p+=dot(p,p+45.32);return fract(p.x*p.y);}
uniform sampler2D uGrain;
float noise(vec2 p){return texture2D(uGrain,(p+.5)/256.).r;}
// The air of the night without its stars: every far thing fades into exactly this.
vec3 air(vec3 d){
 float h=max(d.y,0.);
 vec3 c=mix(vec3(.030,.052,.118),vec3(.0045,.011,.040),1.-exp(-h*3.4));
 c+=vec3(.040,.040,.062)*exp(-h*15.)*(1.-.35*uOpen);
 float az=atan(d.x,-d.z)+.15;
 c+=vec3(.20,.088,.026)*uOpen*exp(-h*9.-az*az*5.);
 return c*(1.-.22*uOpen);
}
// The line of the far hills round us: below it there is land, and no sky.
float ridge(float az){return .012+.022*noise(vec2(az*5.+3.,1.))+.010*noise(vec2(az*17.,4.));}
// How far the light has climbed: one where it has been, nought above it.
float reached(float e,float soft){return 1.-smoothstep(uFront-soft,uFront,e);}
float burning(float e){float q=(e-uFront+.115)/.050;return exp(-q*q)*uFire;}`
export const BODY_VERT = `
attribute vec4 aFace; varying vec3 vP,vN,vTan; varying vec4 vFace;
void main(){
 vFace=aFace; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal;
 vTan=mat3(modelMatrix)*vec3(-position.y,position.x,0.); gl_Position=projectionMatrix*viewMatrix*w;
}`
// Brass in a small invented surrounding: the warm dome below, the blue night above, a bright thin horizon between them.
const METAL = `
const vec3 BRASS=vec3(1.,.68,.29);
vec3 around(vec3 r,vec3 l,float power){
 vec3 c=mix(vec3(.016,.022,.046),vec3(.010,.030,.115),smoothstep(-.2,.8,r.y));
 float q=max(dot(r,l),0.),q4=q*q*q*q;
 c+=vec3(.50,.31,.15)*power*.20*(1.-smoothstep(-.75,.15,r.y));
 c+=vec3(1.,.68,.36)*power*(q4*q*.20+q4*q4*q4*.75+pow(max(q,0.),50.)*3.4);
 c+=vec3(.9,.62,.38)*power*exp(-abs(r.y+.10)*24.)*.34;
 return c;
}
float lampPower(vec3 P,vec3 V){vec3 l=uLamp-P;return 2.0/(1.+dot(l,l)/900000.)*mix(1.3,.55,smoothstep(.08,.66,-V.y));}
vec3 metal(vec3 P,vec3 N,vec3 V,float polish,float dirt){
 vec3 l=normalize(uLamp-P);float power=lampPower(P,V);
 vec3 r=reflect(-V,N);float f=pow(max(1.-max(dot(N,V),0.),0.),4.);
 vec3 a=around(r,l,power),c=BRASS*a*mix(.55,1.,polish)+BRASS*vec3(.9,.66,.50)*max(dot(N,l),0.)*power*.050;
 c+=vec3(.9,.8,.7)*a*f*.5*polish;
 return mix(c,c*vec3(.13,.15,.24)+vec3(.0012,.0030,.0075),dirt);
}`
export const RING_FRAG = AIR + METAL + `
varying vec3 vP,vN,vTan; varying vec4 vFace; // across, half width, kind, angle
uniform float uCount,uArc,uLate,uHaze,uNear,uShow; uniform vec4 uPlanet;
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/(dot(e,e)+1e-4),0.,1.));}
vec2 nine(float i){return vec2(mod(i,3.)-1.,floor(i/3.)-1.)*vec2(.58,.80);}
// A sign nobody can read: two strokes between nine points, and a ring or a dot.
float sign_(vec2 p,float k){
 float h=hash(vec2(k,3.7)),g=hash(vec2(k,9.1)),i=floor(h*9.),j=mod(i+2.+floor(g*6.),9.),m=mod(j+2.+floor(fract(h*17.)*6.),9.);
 vec2 a=nine(i),b=nine(j),c=nine(m);float d=min(seg(p,a,b),seg(p,b,c));
 return min(d,g>.5?abs(length(p-vec2(0.,.35*sign(h-.5)))-.40):length(p+a*.8)-.10);
}
void main(){
 vec3 V=normalize(cameraPosition-vP),N=normalize(vN),T=normalize(vTan),B=cross(N,T);
 float e=-V.y+uLate,on=max(reached(e,.17),uShow),far=length(cameraPosition-vP)*2.8571;
 vec3 mist=air(-V);
 if(on<.004||-V.y<ridge(atan(-V.x,V.z)))discard; // the far foot of a ring stands behind the hills
 float s=vFace.w*uCount/6.2831853,across=vFace.x*vFace.y; // in divisions, in lengths
 float px=fwidth(s)*uArc+fwidth(across); // one picture point, in lengths
 float grime=noise(vec2(s*.33,across*.11+uLate*40.)),polish=.86+.14*noise(vec2(s*.05,vFace.y+across*.9)),dirt=.06+.30*smoothstep(.5,.95,grime);
 // plates lean a hair each, so a highlight leaps from one to the next
 float plate=floor(s/10.);vec2 lean=vec2(hash(vec2(plate,1.3)),hash(vec2(plate,7.7)))-.5;
 N=normalize(N+T*lean.x*.085+B*lean.y*.05);
 if(vFace.z>.5&&vFace.z<1.5){
  float q=abs(vFace.x),w=vFace.y,fine=1.-smoothstep(.5,1.6,px/(uArc*.16));
  N=normalize(N+B*vFace.x*.42); // the bar is a little arched, so the light runs along it in one long streak
  // raised rims and the two grooves beside them
  float rim=smoothstep(.80,.84,q),g1=exp(-sq((q-.80)*w/(px*.6+w*.014))),g2=exp(-sq((q-.30)*w/(px*.6+w*.010)));
  N=normalize(N+B*sign(vFace.x)*(exp(-sq((q-.835)/.02))*-.55));
  float cut=max(g1,g2*.8);
  // the scale: short, longer, longest
  float side=vFace.x,near1=abs(fract(s+.5)-.5)*uArc,near5=abs(fract(s/5.+.5)-.5)*uArc*5.,near10=abs(fract(s/10.+.5)-.5)*uArc*10.;
  float lw=uArc*.055,t1=(1.-smoothstep(lw,lw+px,near1))*step(.60,side)*step(side,.78)*fine,t5=(1.-smoothstep(lw*1.5,lw*1.5+px,near5))*step(.46,side)*step(side,.78),t10=(1.-smoothstep(lw*2.2,lw*2.2+px,near10))*step(.32,side)*step(side,.78)+(1.-smoothstep(lw*2.,lw*2.+px,abs(fract(s/50.+.5)-.5)*uArc*50.))*step(q,.80);
  cut=max(cut,max(t1,max(t5,t10)));
  // a sign in each tenth
  float size=min(w*.235,uArc*1.6);vec2 p=vec2((fract(s/5.)-.5)*uArc*5.,across)/size;
  float stroke=1.-smoothstep(.13,.13+px/size*1.1,sign_(p.yx*vec2(-1.,1.),floor(s/5.)));
  cut=max(cut,stroke*step(max(abs(p.x),abs(p.y)),1.3)*(1.-smoothstep(.25,.8,px/size)));
  // a wave of two threads in the lower field
  float yy=(side+.55)/.17,ph=s*.6283*2.;float thread=min(abs(yy-.72*sin(ph)),abs(yy+.72*sin(ph)))*w*.17;
  cut=max(cut,(1.-smoothstep(w*.008,w*.008+px,thread))*step(abs(yy),1.)*.8*(1.-smoothstep(.15,.5,px/(w*.17))));
  // rivets on the rims, round and catching the light
  vec2 rv=vec2((fract(s/5.)-.5)*uArc*5.,(q-.91)*w);float rr=min(w*.052,uArc*.9),rd=length(rv)/rr;
  float riv=(1.-smoothstep(.85,1.,rd))*(1.-smoothstep(.4,1.,px/rr));
  N=normalize(mix(N,normalize(N*.75+(T*rv.x+B*rv.y*sign(vFace.x))/rr*.95),riv));
  float pit=exp(-sq((rd-1.12)/.16))*(1.-smoothstep(.4,1.,px/rr));
  dirt=mix(dirt,1.,clamp(max(cut,pit*.8),0.,1.)*.93);dirt*=1.-rim*.6*(1.-pit);polish=max(polish,rim);
  dirt=mix(dirt,dirt*.5+.28,(1.-smoothstep(.27,.30,q))*.7);
 }else if(vFace.z>1.5&&vFace.z<2.5){polish=1.;dirt*=.15;}
 else if(vFace.z>2.5){polish=.9;dirt=mix(dirt,.75,(1.-smoothstep(-.9,.55,vFace.x)));}
 vec3 c=metal(nat(vP),N,V,polish,dirt);
 // the long streak of the lamp on turned metal; it breaks from plate to plate and glides as they pass
 vec3 h=normalize(normalize(uLamp-nat(vP))+V);float sb=dot(h,cross(N,T))/(vFace.z>.5&&vFace.z<1.5?.105:.22),gl=exp(-sb*sb)*max(dot(N,h),0.);
 c+=vec3(1.,.74,.38)*gl*lampPower(nat(vP),V)*(.30+.20*polish)*(1.-dirt*.93)*(vFace.z<.5?.4:vFace.z>2.5?.5:1.);
 c+=vec3(1.9,.86,.24)*burning(e)*(vFace.z>1.5?1.6:.34)*(1.-dirt*.7);
 vec3 ray=nat(vP)-uLamp;float along=clamp(dot(uPlanet.xyz-uLamp,ray)/max(dot(ray,ray),1e-5),0.,1.);
 float shadow=length(uLamp+ray*along-uPlanet.xyz);c*=mix(1.,.48,step(.01,uPlanet.w)*(1.-smoothstep(uPlanet.w*.82,uPlanet.w*1.15+.001,shadow)));
 float haze=1.-exp(-far*uHaze);haze=max(haze,1.-smoothstep(-.01,.085,-V.y));
 float vis=max(uPlace,uShow);gl_FragColor=vec4(mix(mist,mix(c,mist+vec3(.030,.016,.006)*uOpen,haze),on)*vis,vis);
}`
// Arms, little wheels, counterweights and moons: one mesh of copies each.
export const PART_VERT = `
attribute float aMoon; varying vec3 vP,vN,vO; varying float vMoon;
void main(){vO=position;vMoon=aMoon;mat4 m=modelMatrix*instanceMatrix;vec4 w=m*vec4(position,1.);vP=w.xyz;vN=mat3(m)*(normal/vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz)));gl_Position=projectionMatrix*viewMatrix*w;}`
export const PART_FRAG = AIR + METAL + `
varying vec3 vP,vN,vO; varying float vMoon; uniform float uShow;
void main(){vec3 V=normalize(cameraPosition-vP),N=normalize(vN);float e=-V.y,on=max(reached(e,.17),uShow);if(max(uPlace,uShow)<.004)discard;float thin=smoothstep(.06,.42,length(fwidth(N)));N=normalize(mix(N,normalize(V+vec3(0.,-.35,0.)),thin));vec3 mist=air(-V);
 vec3 c=metal(nat(vP),N,V,.95,.14+.3*smoothstep(.5,.9,noise(vO.yz*6.+3.)));c*=1.-.62*thin;
 if(vMoon>.5){vec3 l=normalize(uLamp-nat(vP)+vec3(0.,-60.,0.));float k=smoothstep(-.08,.75,dot(N,l)),g=noise(vO.xy*4.+vO.z*3.)*.6+noise(vO.yz*9.)*.4;c=vec3(.52,.47,.42)*(.55+.7*g)*(k*vec3(1.15,.80,.50)+vec3(.010,.018,.045));}
 c+=vec3(1.6,.74,.22)*burning(e)*.5;
 float vis=max(uPlace,uShow);gl_FragColor=vec4(mix(mist,mix(c,mist,1.-exp(-length(cameraPosition-vP)*.00149)),on)*vis,vis);}`
// Small worlds, each lit by the one lamp from below.
export const WORLD_VERT = `
varying vec3 vP,vN,vO; void main(){vO=position;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`
/** One shared planet program; the kind is a uniform and all original colour branches stay intact. */
export const worldFrag = kind => AIR + `
uniform float uKind;
varying vec3 vP,vN,vO; uniform float uSpin,uHaze,uLit,uEbb,uShow; uniform vec3 uLight,uRingN;
// Two oblique samples wrap continuously over the poles as well as the equator.
float clouds(vec3 p){return .69*noise(p.xy+p.z*vec2(.47,.81))+.31*noise(p.yz*2.4-p.x);}
void main(){
 vec3 V=normalize(cameraPosition-vP),N=normalize(vN),o=normalize(vO),L=uLight;vec3 mist=air(-V);
 float on=max(mix(smoothstep(0.,.35,uLit),uLit*uLit,uEbb),uShow);if(on<.004)discard;
 float cs=cos(uSpin),sn=sin(uSpin);o=vec3(cs*o.x-sn*o.z,o.y,sn*o.x+cs*o.z);
 vec3 a;float gloss=0.;
 if(uKind<.5){ // cream and rust, and one storm
  float lon=atan(o.z,o.x);vec2 sp=vec2(atan(sin(lon-1.35),cos(lon-1.35))*.78,(o.y+.34)*2.2);float r=length(sp),near=exp(-r*r*11.);
  float drift=clouds(vec3(o.x*2.2,o.y*9.,o.z*2.2)),curl=clouds(vec3(o.x*6.+drift*5.,o.y*34.+drift*3.,o.z*6.)),shear=clouds(vec3(o.x*14.+curl*4.,o.y*62.,o.z*14.-curl*4.));
  float y=o.y+(drift-.5)*.055+(curl-.5)*.034+near*.07*sign(sp.y)*smoothstep(0.,.3,abs(sp.y));
  float b1=.5+.5*sin(y*18.+.9),b2=.5+.5*sin(y*41.+1.3),b3=.5+.5*sin(y*97.+2.);
  a=mix(vec3(.84,.70,.52),vec3(.42,.19,.095),smoothstep(.45,.95,b1)*.88);a=mix(a,vec3(.93,.85,.72),smoothstep(.55,1.,b2)*.55);a=mix(a,vec3(.30,.13,.075),smoothstep(.62,1.,b3)*.30);
  a*=.66+.40*curl+.34*shear;
  float eye=(1.-smoothstep(.22,.31,r+(curl-.5)*.05));a=mix(a,mix(vec3(.50,.155,.065),vec3(.74,.40,.22),clouds(vec3(r*19.,atan(sp.y,sp.x)*.6+r*3.,2.))),eye*.92);a=mix(a,vec3(.92,.84,.70),exp(-sq((r-.35)/.045))*.5);
  a*=mix(1.,.50,smoothstep(.66,1.,abs(o.y)));
 }else if(uKind<1.5){ // blue with cloud
  float land=clouds(o*2.6+4.),cl=clouds(vec3(o.x*3.,o.y*6.,o.z*3.)+clouds(o*4.)*1.3);a=mix(vec3(.030,.13,.34),vec3(.06,.27,.46),land);gloss=.5;
  float k=smoothstep(.44,.74,cl)*.9;a=mix(a,vec3(.90,.92,.95),k);gloss*=1.-k;
 }else if(uKind<2.5){ // grey and cratered
  a=vec3(.46,.44,.43)*(.55+.8*clouds(o*3.));
  for(int i=0;i<2;i++){float f=3.+float(i)*4.2;vec3 g=o*f,c=floor(g),m=fract(g)-.5;vec3 j=vec3(hash(c.xy+c.z*7.1),hash(c.yz+c.x*3.3),hash(c.zx+c.y*5.7))-.5;vec3 q=m-j*.45;float d=length(q),R=.20+.16*j.x;
   float bowl=(1.-smoothstep(R*.55,R,d)),rim=exp(-sq((d-R)/.05));N=normalize(N+(q/max(d,.01))*(bowl*(d/R))*.75);a*=1.-.28*bowl;a+=.10*rim;}
 }else{ // pale gold with quiet bands
  float y=o.y+(clouds(vec3(o.x*2.,o.y*9.,o.z*2.))-.5)*.07;a=mix(vec3(.80,.63,.38),vec3(.60,.42,.22),.5+.5*sin(y*17.));a=mix(a,vec3(.92,.80,.58),smoothstep(.5,1.,sin(y*41.))*.4);
  float h=dot(N,uRingN);float band=exp(-sq((dot(N,uRingN)-.30)/.055));a*=1.-.62*band*step(0.,h); // the shadow its ring lays on it
 }
 float q=dot(N,L)-(1.-smoothstep(.1,1.,uLit))*1.25*(1.-uEbb),day=smoothstep(-.06,.95,q),dusk=exp(-sq((q-.02)/.11))*max(uEbb,smoothstep(.1,.3,uLit)),rim=pow(max(1.-max(dot(normalize(vN),V),0.),0.),3.2);
 vec3 sun=vec3(1.02,.74,.49);
 vec3 c=a*(day*sun+dusk*vec3(.15,.045,.014)+vec3(.007,.014,.038)*(1.+max(N.y,0.)));
 c+=sun*gloss*pow(max(dot(reflect(-V,N),L),0.),26.)*.8;
 c+=rim*(vec3(.020,.040,.105)+(uKind>.5&&uKind<1.5?vec3(.10,.26,.55):vec3(.55,.32,.15))*day*.55);
 float vis=max(uPlace,uShow);gl_FragColor=vec4(mix(mist,mix(c,mist,1.-exp(-length(cameraPosition-vP)*2.8571*uHaze)),on)*vis,vis);
}`
export const DUST_FRAG = AIR + `
varying vec3 vP,vN,vO; uniform vec3 uCentre,uLight; uniform float uBall,uLit,uShow;
void main(){vec3 V=normalize(cameraPosition-vP);float r=length(vO.xy),on=smoothstep(.1,.9,uLit),w=fwidth(r)+.004;
 float a=smoothstep(1.28,1.34,r)*(1.-smoothstep(2.28,2.36,r));
 a*=.34+.66*noise(vec2(r*17.,1.))*(.72+.5*noise(vec2(r*61.,4.))*(1.-smoothstep(.01,.05,w))*1.);a=mix(a,.62*smoothstep(1.28-w,1.34+w,r)*(1.-smoothstep(2.28-w,2.36+w,r)),smoothstep(.02,.12,w));
 float gw=.028+w*.9;a*=1.-.90*.028/gw*exp(-sq((r-1.93)/gw))-.45*.02/gw*exp(-sq((r-1.52)/gw));
 vec3 q=nat(vP)-uCentre;float along=dot(q,uLight);float off=length(q-uLight*along)/uBall;
 float shade=along<0.?smoothstep(.90,1.06,off):1.; // the shadow of the ball lies across it
 vec3 c=mix(vec3(.80,.56,.32),vec3(.95,.82,.62),noise(vec2(r*9.,8.)))*vec3(1.1,.80,.52)*(.03+.80*shade);
 gl_FragColor=vec4(c,a*max(on,uShow)*.90*exp(-length(cameraPosition-vP)*.00086)*max(uPlace,uShow));}`
// A ring swept from a bevelled bar, its axis along z. tall = along the axis, deep = along the radius. The broad faces carry the engraving.
export function* ringGeometry(THREE, {radius, tall, deep, segments, teeth = 0, tooth = 0, onRim = false}) {
  const b = Math.min(tall, deep) * .22, w = tall / 2, h = deep / 2, broad = tall > deep
  const P = [[-w + b, -h], [w - b, -h], [w, -h + b], [w, h - b], [w - b, h], [-w + b, h], [-w, h - b], [-w, -h + b]]
  const kind = broad ? [1, 2, 0, 2, 1, 2, 0, 2] : [0, 2, 1, 2, 0, 2, 1, 2]
  const count = 8 * (segments + 1) * 2 + teeth * 20 * (onRim ? 1 : 2), pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), face = new Float32Array(count * 4), idx = []
  let n = 0
  const put = (r, a, z, nr, na, nz, q, hw, k) => { const c = Math.cos(a), s = Math.sin(a); pos[n * 3] = r * c; pos[n * 3 + 1] = r * s; pos[n * 3 + 2] = z; nor[n * 3] = nr * c - na * s; nor[n * 3 + 1] = nr * s + na * c; nor[n * 3 + 2] = nz; face[n * 4] = q; face[n * 4 + 1] = hw; face[n * 4 + 2] = k; face[n * 4 + 3] = a; return n++ }
  for (let f = 0; f < 8; f++) {
    const A = P[f], B = P[(f + 1) % 8], dx = B[0] - A[0], dr = B[1] - A[1], l = Math.hypot(dx, dr), nz = dr / l, nr = -dx / l, base = n
    for (let i = 0; i <= segments; i++) { const a = i / segments * Math.PI * 2; put(radius + A[1], a, A[0], nr, 0, nz, -1, l / 2, kind[f]); put(radius + B[1], a, B[0], nr, 0, nz, 1, l / 2, kind[f]) }
    for (let i = 0; i < segments; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    yield "rings"
  }
  // teeth: short tapered blocks along both edges, or round the rim
  const t = Math.PI * 2 / Math.max(1, teeth)
  for (let side = onRim ? 0 : -1; side < (onRim ? 1 : 2); side += onRim ? 1 : 2) for (let i = 0; i < teeth; i++) {
    if (i % 50 === 49) yield "teeth"
    const a = i * t, root = t * .29, tip = t * .17
    // four corners at the root and at the tip: (along, across)
    const c = onRim ? (al, hi, x) => [radius + h + hi * tooth, a + al, x * w * .8] : (al, hi, x) => [radius + x * h * .8, a + al, side * (w + hi * tooth)]
    const quad = (p, q, r, s, N) => { const v = [p, q, r, s].map(([e, v]) => put(...e, ...N, v, tooth, 3)); idx.push(v[0], v[1], v[2], v[0], v[2], v[3]) }
    const R0 = -root, R1 = root, T0 = -tip, T1 = tip, out = onRim ? [1, 0, 0] : [0, 0, side]
    quad([c(T0, 1, -1), 1], [c(T1, 1, -1), 1], [c(T1, 1, 1), 1], [c(T0, 1, 1), 1], out)
    quad([c(R0, 0, -1), -1], [c(T0, 1, -1), 1], [c(T0, 1, 1), 1], [c(R0, 0, 1), -1], onRim ? [.25, -.97, 0] : [0, -.97, side * .25])
    quad([c(R1, 0, -1), -1], [c(T1, 1, -1), 1], [c(T1, 1, 1), 1], [c(R1, 0, 1), -1], onRim ? [.25, .97, 0] : [0, .97, side * .25])
    quad([c(R0, 0, -1), -1], [c(R1, 0, -1), -1], [c(T1, 1, -1), 1], [c(T0, 1, -1), 1], onRim ? [0, 0, -1] : [-1, 0, 0])
    quad([c(R0, 0, 1), -1], [c(R1, 0, 1), -1], [c(T1, 1, 1), 1], [c(T0, 1, 1), 1], onRim ? [0, 0, 1] : [1, 0, 0])
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos.subarray(0, n * 3), 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor.subarray(0, n * 3), 3)); g.setAttribute("aFace", new THREE.BufferAttribute(face.subarray(0, n * 4), 4)); g.setIndex(idx)
  return g
}
// A small toothed wheel with spokes, flat in the xy plane, radius one.
export function wheelGeometry(THREE, teeth) {
  const s = new THREE.Shape(); for (let i = 0; i < teeth; i++) for (const [k, r] of [[0, .86], [.22, .86], [.32, 1], [.60, 1], [.70, .86]]) { const a = (i + k) / teeth * Math.PI * 2; s[i + k ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r) }
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, p = new THREE.Path(); p.moveTo(Math.cos(a + .18) * .28, Math.sin(a + .18) * .28); p.lineTo(Math.cos(a + .12) * .68, Math.sin(a + .12) * .68); p.absarc(0, 0, .68, a + .12, a + 1.13, false); p.lineTo(Math.cos(a + 1.07) * .28, Math.sin(a + 1.07) * .28); p.absarc(0, 0, .28, a + 1.07, a + .18, true); s.holes.push(p) }
  return new THREE.ExtrudeGeometry(s, {depth: .16, bevelEnabled: false, curveSegments: 4})
}
