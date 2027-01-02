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
// Dark cast bronze faces, rubbed rim and tooth edges, blue distance. Real
// perforations are geometry, not an alpha pattern over a solid disc.
export const RING_FRAG = AIR + `
varying vec3 vP,vN,vTan; varying vec4 vFace;
uniform float uCount,uLate,uHaze,uNear,uShow;
void main(){
 vec3 V=normalize(cameraPosition-vP),N=normalize(vN),L=normalize(uLamp-nat(vP)),T=normalize(vTan);
 if(dot(N,V)<0.)N=-N;
 float e=-V.y,on=uShow,vis=uPlace*on;
 if(vis<.004||e<ridge(atan(-V.x,V.z)))discard;
 float s=vFace.w*uCount/6.2831853,q=abs(vFace.x),px=fwidth(s);
 float seam=(1.-smoothstep(.02,.065+px,abs(fract(s/4.+.5)-.5)))*.60;
 float castGrain=noise(vec2(s*.45+uLate*11.,vFace.x*5.)),patina=smoothstep(.32,.82,castGrain);
 float key=max(dot(N,L),0.),edge=pow(max(1.-abs(dot(N,V)),0.),3.);
 vec3 base=mix(vec3(.037,.022,.014),vec3(.075,.101,.095),patina)*(.52+.48*clamp(uNear,0.,1.));
 vec3 c=base*(.48+.65*key)*(1.-seam*.6);
 // thin highlights on bevel, rim and face grooves; the middle remains dark.
 float bevel=step(1.5,vFace.z),lip=smoothstep(.76,.94,q),groove=exp(-sq((q-.67)/.035))*.45;
 float polish=max(bevel,lip);vec3 H=normalize(L+V);
 float softGlint=pow(max(dot(N,H),0.),13.),grazed=exp(-sq(dot(H,T)/.20));
 c+=vec3(.83,.48,.16)*key*(.08+.38*polish)*(.55+.45*grazed)+vec3(.72,.39,.12)*softGlint*(.13+.34*polish);
 c+=vec3(.40,.25,.11)*edge*(.06+.26*polish);c*=1.-.45*groove;
 float r=length(cameraPosition-vP)*2.8571,haze=1.-exp(-r*uHaze),blue=clamp(uLate*2.3,0.,.90);
 c=mix(c,c*vec3(.48,.83,1.35)+vec3(.014,.028,.052)*polish,blue);
 vec3 mist=air(-V);
 gl_FragColor=vec4(mix(c,mist+vec3(.013,.020,.033),haze)*vis,vis);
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
// One shared sphere program. The reveal controls opacity, not the position
// of its terminator; both night/day belong to exactly the same solid sphere.
export const worldFrag = kind => AIR + `
uniform float uKind;
varying vec3 vP,vN,vO;uniform float uSpin,uHaze,uLit,uEbb,uShow;uniform vec3 uLight,uRingN;uniform vec4 uOccult;
float cloud(vec3 p){return .69*noise(p.xy+p.z*vec2(.47,.81))+.31*noise(p.yz*2.4-p.x);}
void main(){
 vec3 V=normalize(cameraPosition-vP),N=normalize(vN),o=normalize(vO),L=uLight;
 float vis=uPlace*uLit;if(vis<.004)discard;
 float cs=cos(uSpin),sn=sin(uSpin);o=vec3(cs*o.x-sn*o.z,o.y,sn*o.x+cs*o.z);
 float drift=cloud(vec3(o.x*2.5,o.y*6.,o.z*2.5)),curl=cloud(vec3(o.x*5.+drift*2.,o.y*17.,o.z*5.));
 float y=o.y+(drift-.5)*.075+(curl-.5)*.045;
 vec3 a;
 if(uKind<.5){
   float band=.5+.5*sin(y*12.3+.55),seam=.5+.5*sin(y*26.2+1.8);
   a=mix(vec3(.76,.46,.38),vec3(.95,.83,.61),smoothstep(.17,.74,band));
   a=mix(a,vec3(.72,.34,.25),smoothstep(.66,.96,seam)*.52);
   a=mix(a,vec3(.99,.93,.78),smoothstep(.47,.89,drift)*.36);
   a=mix(a,vec3(.87,.58,.36),smoothstep(.31,.72,curl)*.36);
   float lon=atan(o.z,o.x),dx=atan(sin(lon-1.35),cos(lon-1.35))*.78;
   float storm=length(vec2(dx,(o.y+.34)*2.2));a=mix(a,vec3(.70,.30,.24),(1.-smoothstep(.15,.34,storm))*.52);
 }else{
   a=mix(vec3(.70,.48,.29),vec3(.96,.82,.55),.5+.5*sin(y*15.));
   a=mix(a,vec3(.94,.88,.73),smoothstep(.55,.95,sin(y*30.))*.33);
   float band=exp(-sq((dot(N,uRingN)-.30)/.075));a*=1.-.56*band*step(0.,dot(N,uRingN));
 }
 float q=dot(N,L),day=smoothstep(-.22,.58,q),dusk=exp(-sq((q-.01)/.23));
 float rim=pow(max(1.-abs(dot(N,V)),0.),3.);
 vec3 c=a*(day*vec3(1.02,.80,.64)+dusk*vec3(.13,.075,.053)+vec3(.066,.068,.10));
 if(uKind<.5&&uOccult.w>0.){
   vec3 to=uOccult.xyz-nat(vP);float along=dot(to,L),off=length(to-L*along);
   float shade=step(0.,along)*(1.-smoothstep(uOccult.w*.72,uOccult.w*1.18,off));
   c*=1.-.68*shade*day;
 }
 c+=rim*(vec3(.035,.068,.13)+vec3(.44,.28,.15)*day*.66);
 vec3 mist=air(-V);gl_FragColor=vec4(mix(c,mist,1.-exp(-length(cameraPosition-vP)*2.8571*uHaze))*vis,vis);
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
// Cast wheel with continuous outer and inner rails and open radial windows.
// The teeth are carried by the outer rail; no transparency punches the holes.
export function* perforatedRim(THREE,{radius,tall,deep,segments,teeth,tooth,braces=36}) {
  const outer=yield* ringGeometry(THREE,{radius:radius+deep*.33,tall,deep:deep*.34,segments,teeth,tooth,onRim:true})
  const inner=yield* ringGeometry(THREE,{radius:radius-deep*.35,tall:tall*.68,deep:deep*.30,segments,teeth:0,tooth:0,onRim:true})
  const p=[],n=[],f=[],ix=[]
  for(const g of [outer,inner]){
    const base=p.length/3,a=g.attributes.position.array,b=g.attributes.normal.array,c=g.attributes.aFace.array
    for(let i=0;i<a.length;i++){p.push(a[i]);n.push(b[i]);if(i%1800===1799)yield "rail vertices"}
    for(let i=0;i<c.length;i++){f.push(c[i]);if(i%2400===2399)yield "rail faces"}
    for(let i=0;i<g.index.count;i++){ix.push(base+g.index.array[i]);if(i%3000===2999)yield "rail indices"}g.dispose();yield "a rail"
  }
  // Tapered castings joining the rails, with four slanted solid edges and
  // a broad front/back; the gap between consecutive castings is open sky.
  for(let j=0;j<braces;j++){
    const a=j/braces*2*Math.PI,span=Math.PI/braces*.29,r0=radius-deep*.25,r1=radius+deep*.25,z=tall*.38
    const pts=[]
    for(const zz of [-z,z])for(const [r,d] of [[r0,-span*.82],[r1,-span],[r1,span],[r0,span*.82]])pts.push([r*Math.cos(a+d),r*Math.sin(a+d),zz])
    for(const [aa,bb,cc,dd] of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]){
      const A=pts[aa],B=pts[bb],C=pts[cc],x=B[0]-A[0],y=B[1]-A[1],zz=B[2]-A[2],X=C[0]-A[0],Y=C[1]-A[1],Z=C[2]-A[2],nx=y*Z-zz*Y,ny=zz*X-x*Z,nz=x*Y-y*X,l=Math.hypot(nx,ny,nz)||1,base=p.length/3
      for(const [k,v] of [[aa,-1],[bb,1],[cc,1],[dd,-1]]){p.push(...pts[k]);n.push(nx/l,ny/l,nz/l);f.push(v,deep*.25,2,a)}
      ix.push(base,base+1,base+2,base,base+2,base+3)
    }if(j%8===7)yield "cast bridges"
  }
  const out=new THREE.BufferGeometry();out.setAttribute("position",new THREE.Float32BufferAttribute(p,3));yield "rim points";out.setAttribute("normal",new THREE.Float32BufferAttribute(n,3));yield "rim normals";out.setAttribute("aFace",new THREE.Float32BufferAttribute(f,4));yield "rim faces";out.setIndex(ix);yield "rim indices";return out
}
// A small toothed wheel with spokes, flat in the xy plane, radius one.
export function wheelGeometry(THREE, teeth) {
  const s = new THREE.Shape(); for (let i = 0; i < teeth; i++) for (const [k, r] of [[0, .86], [.22, .86], [.32, 1], [.60, 1], [.70, .86]]) { const a = (i + k) / teeth * Math.PI * 2; s[i + k ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r) }
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, p = new THREE.Path(); p.moveTo(Math.cos(a + .18) * .28, Math.sin(a + .18) * .28); p.lineTo(Math.cos(a + .12) * .68, Math.sin(a + .12) * .68); p.absarc(0, 0, .68, a + .12, a + 1.13, false); p.lineTo(Math.cos(a + 1.07) * .28, Math.sin(a + 1.07) * .28); p.absarc(0, 0, .28, a + 1.07, a + .18, true); s.holes.push(p) }
  return new THREE.ExtrudeGeometry(s, {depth: .16, bevelEnabled: false, curveSegments: 4})
}
