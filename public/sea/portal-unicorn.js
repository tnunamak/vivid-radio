// One unicorn, a long way off, galloping on nothing. It is modelled as a solid (soft joined volumes), skinned once into a mesh
// when the playroom is made, and run by the vertex shader. Mane and tail are bundles of long locks that trail in the current.
export function createUnicorn(ctx, uniforms, head) {
  const {THREE, quality, make} = ctx, g = new THREE.BufferGeometry()
  const wear = ({pos, nor, leg, part, lock, index}) => { for (const [name, a, n] of [["position", pos, 3], ["normal", nor, 3], ["iLeg", leg, 2], ["iPart", part, 1], ["iLock", lock, 3]]) g.setAttribute(name, new THREE.BufferAttribute(a, n)); g.setIndex(new THREE.BufferAttribute(index, 1)) }
  wear({pos: new Float32Array(3), nor: new Float32Array(3), leg: new Float32Array(2), part: new Float32Array(1), lock: new Float32Array(3), index: new Uint32Array(3)}) // nothing to see until the shape is there
  make("unicorn", [quality.name === "phone"], shape => { g.dispose(); wear(shape) })
  const at3 = {value: new THREE.Vector3()}, way = {value: new THREE.Vector3(1, 0, 0)}, size = {value: 0}, run = {value: 0}
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {...uniforms, uAt: at3, uWay: way, uSize: size, uRun: run}, vertexShader: /* glsl */`
uniform vec3 uAt,uWay; uniform float uSize,uRun,uTime; attribute vec2 iLeg; attribute float iPart; attribute vec3 iLock; varying vec3 vP,vN,vQ,vK; varying float vPart;
vec2 spin(vec2 p,vec2 o,float a){p-=o; float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y)+o;}
void body(inout vec3 p,inout vec3 n){
  float r=uRun; if(iLeg.x>-.5){ // each leg swings from the hip, folds at the knee as it comes forward, and flicks at the ankle
    bool back=iLeg.x>1.5; float ph=r+(back?2.6:0.)+mod(iLeg.x+.1,2.)*.55; vec2 hip=back?vec2(-.44,-.02):vec2(.42,-.04),knee=hip+(back?vec2(-.02,-.32):vec2(.04,-.32)),ank=knee+(back?vec2(-.13,-.25):vec2(-.03,-.27));
    float sw=(back?-.10:.12)+.80*sin(ph),fold=.95*max(cos(ph),0.)+.12,low=smoothstep(hip.y+.10,hip.y-.16,p.y),k=smoothstep(knee.y+.06,knee.y-.06,p.y),a=smoothstep(ank.y+.03,ank.y-.04,p.y);
    float f=(back?1.15:-1.45)*fold; p.xy=spin(p.xy,ank,a*f*.55); n.xy=spin(n.xy,vec2(0.),a*f*.55); p.xy=spin(p.xy,knee,k*f*(back?1.:1.)); n.xy=spin(n.xy,vec2(0.),k*f); p.xy=spin(p.xy,hip,low*sw); n.xy=spin(n.xy,vec2(0.),low*sw); }
  float nod=.10*sin(r+.6)*smoothstep(.35,.7,p.x+p.y*.5); p.xy=spin(p.xy,vec2(.46,.16),nod); n.xy=spin(n.xy,vec2(0.),nod); float bend=.07*sin(r+1.2)*p.x; p.y+=.05*sin(r*1.)-abs(p.x)*.05*cos(r+.4); p.xy=spin(p.xy,vec2(0.),.10*sin(r-.5)); n.xy=spin(n.xy,vec2(0.),.10*sin(r-.5));
}
void main(){
  vec3 p=position,n=normal; vPart=iPart; vK=iLock; vQ=position;
  if(iPart>1.5){ float t=iLock.x,h=iLock.z,tail=step(2.5,iPart),l=mix(.55,1.05,tail)*(.75+.5*h); body(p,n); float w=uRun*.9-t*4.+h*2.5;
    vec3 d=mix(vec3(-.86,.10+.22*h,0.),vec3(-.95,.30*(1.-1.6*t),0.),tail); p+=d*l*t+vec3(0.,.10*sin(w)+.05*sin(w*2.3+h*9.),(h-.5)*.34*t+.07*sin(w*1.3+h*5.))*t*l*1.3; p.y-=.22*t*t*l*(1.-tail*.2)-.10*sin(t*3.1)*l;
    float wide=(mix(.040,.055,tail))*sin(pow(min(t+.06,1.),.6)*3.0)*(1.1-.4*t); vec3 u=normalize(vec3(.25*sin(w),1.,.8*cos(w*.8+h*6.))); p+=u*wide*iLock.y; n=normalize(cross(u,d)+u*iLock.y*.6); }
  else body(p,n);
  vec3 F=normalize(uWay),S=normalize(cross(F,vec3(0.,1.,0.))),U=cross(S,F); mat3 M=mat3(F,U,S); vP=uAt+M*p*uSize; vN=M*n; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`, fragmentShader: head + /* glsl */`
varying vec3 vP,vN,vQ,vK; varying float vPart;
void main(){
  if(worldOf(vP)<.5)discard; vec3 d=vP-cameraPosition; float D=length(d); vec3 rd=d/D,N=normalize(vN); if(dot(N,rd)>0.)N=-N; float nv=clamp(-dot(N,rd),0.,1.); vec3 c=vec3(1.08,1.10,1.20),L=vQ;
  c=mix(c,vec3(.62,.42,.62),smoothstep(-.60,-.86,L.y)*step(vPart,.5)*.8); c=mix(c,vec3(.95,.56,.60),smoothstep(1.02,1.14,L.x)*step(vPart,.5)*.6); c*=.95+.10*vn(L*9.); if(uWhite>.5&&vPart<.5)c*=mix(vec3(.70,.55,.86),vec3(.96,.80,.90),smoothstep(-.4,.5,L.y));
  if(vPart<.5){float eye=length(vec3(L.x-.905,L.y-.705,abs(L.z)-.088)); c=mix(c,vec3(.03,.02,.06),smoothstep(.034,.024,eye));}
  else if(vPart<1.5)c=mix(vec3(1.,.72,.26),vec3(1.,.94,.80),.5+.5*sin(vK.y*12.566-vK.x*46.));
  else{float k=fract(vK.z*1.0+vK.x*.25); c=.55+.45*cos(6.2832*(k+vec3(.0,.36,.66))); c=mix(c*c,vec3(1.,.93,.88),.18+.25*vK.x); c*=.82+.30*sin(vK.y*7.+vK.z*30.);}
  vec3 lit=roomLit(c,N,rd,1.,.35+.65*clamp(N.y+.6,0.,1.),.25)*1.06; lit+=roomFar(reflect(rd,N))*.10*pow(1.-nv,3.)+vec3(1.,.75,.5)*pow(1.-nv,3.)*max(dot(N,sunDir())+.3,0.)*.5; lit+=c*uRoomPulse*.12*step(1.5,vPart);
  vec3 col=roomSeen(lit,rd,D*.62); if(uWorld<.5)col=toRoom(col,rd,gateHit(rd)); gl_FragColor=vec4(col,1.);
}`})); mesh.frustumCulled = false; mesh.renderOrder = -59; mesh.userData.shadow = false; mesh.visible = false
  return {mesh, at: at3.value, way: way.value, size, run, get triangles() { return g.index.count / 3 }, dispose() { g.dispose(); mesh.material.dispose() }}
}
