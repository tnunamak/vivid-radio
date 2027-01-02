// The celestial globe outside the herd: one glass skin and one brass/wood/cloth material, all geometric, no painted sprite at the gate.
import {HER} from "./night-her.js"
export const GATE = [0, .65, 8.8], SHUT = [-21, -12, -29, 21, 29, 14], WIDE = [-24, -13, -33, 24, 30, 18]
const R = 18, Y = 8, Z = -8, TAU = Math.PI * 2
const V = `attribute vec3 color; varying vec3 p,n,c; void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=mat3(modelMatrix)*normal;c=color;gl_Position=projectionMatrix*viewMatrix*w;}`
const F = HER + `varying vec3 p,n,c; uniform float uShell,uFade,uLit,uT; uniform sampler2D uDust;
void main(){vec3 N=normalize(n),v=normalize(cameraPosition-p); float front=gl_FrontFacing?1.:0.; if(front<.5)N=-N;
 float a=abs(p.x),b=p.y-2.55;
 if(uShell>.5&&p.z>0.&&p.y>-3.55&&a<3.65&&(b<=0.||length(vec2(p.x,b))<3.65))discard;
 float diff=.16+.84*max(0.,dot(N,normalize(vec3(-.64,.72,.70)))), rim=pow(1.-abs(dot(N,v)),3.);
 vec3 col=c*(diff+her(p,N)*1.5)+c*.20*rim;
 if(uShell>.5){vec3 d=normalize(p-vec3(0.,8.,-8.));vec2 q=vec2(atan(d.z,d.x)/6.28318+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5);
   vec4 g=texture2D(uDust,q*vec2(3.,2.));float band=exp(-pow((d.y+.22*sin(atan(d.z,d.x)*2.))*3.2,2.));float lines=pow(abs(sin(q.x*94.2478)),45.)*.018+pow(abs(sin(q.y*31.4159)),45.)*.028;
   vec3 inner=vec3(.013,.034,.095)+vec3(.09,.22,.48)*(g.r*.42+band*g.g)*(.44+.85*uLit)+vec3(.73,.85,1.)*g.b*g.b*(.35+uLit*1.25);
   vec3 light=normalize(vec3(-.43,.78,.48));float gloss=pow(max(0.,dot(reflect(-light,N),v)),28.);
   float door=exp(-length(vec2(max(0.,a-3.55),max(0.,abs(p.y-1.)-4.4)))*.35)*smoothstep(.5,8.5,p.z);
   col=mix(inner*(.38+.62*diff),inner,.4+front*.15)+vec3(.06,.14,.29)*rim+vec3(.39,.60,.72)*gloss*.65+
   vec3(.65,.37,.10)*lines+vec3(.32,.13,.032)*door*(.35+.65*uLit)+her(p,N)*.27;
   if(front<.5)col=inner*(.65+.35*uLit)+vec3(.22,.095,.021)*door;
 }else{vec3 l=normalize(vec3(-.4,.8,.45));float sh=pow(max(0.,dot(reflect(-l,N),v)),18.);col+=c*sh*.8+c*uLit*.15;}
 gl_FragColor=vec4(col*uFade,uFade);}`
export function* globe(THREE, u, random) {
  const root = new THREE.Group(), made = [], val = value => ({value}), p = [], n = [], c = [], a = new THREE.Vector3(), b = new THREE.Vector3(), z = new THREE.Vector3(0,1,0), q = new THREE.Quaternion(), mid = new THREE.Vector3(), brass = [.38,.22,.073], gold = [.83,.54,.18], blue = [.038,.10,.24]
  const add = (g, color, position = null, scale = null, turn = null) => {
    if (scale) g.scale(...scale); if (turn) g.applyQuaternion(turn); if (position) g.translate(...position)
    const at = g.getAttribute("position"), norm = g.getAttribute("normal"), ix = g.index, count = ix ? ix.count : at.count
    for (let i=0;i<count;i++) { const j=ix?ix.getX(i):i; p.push(at.getX(j),at.getY(j),at.getZ(j)); n.push(norm.getX(j),norm.getY(j),norm.getZ(j)); c.push(...color) } g.dispose()
  }
  const mesh = shell => { const g = new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(p.splice(0),3));g.setAttribute("normal",new THREE.Float32BufferAttribute(n.splice(0),3));g.setAttribute("color",new THREE.Float32BufferAttribute(c.splice(0),3));g.computeBoundingBox()
    const m = new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{...u,uShell:val(shell?1:0),uLit:val(0),uFade:val(1)},vertexShader:V,fragmentShader:F,toneMapped:false,side:THREE.DoubleSide,transparent:true,depthWrite:true,premultipliedAlpha:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}));m.renderOrder=shell?-.4:0;root.add(m);made.push(m);return m }
  const rod = (A,B,r,col,segments=6) => {a.set(...A);b.set(...B);mid.copy(a).add(b).multiplyScalar(.5);b.sub(a);q.setFromUnitVectors(z,b.clone().normalize());add(new THREE.CylinderGeometry(r,r,b.length(),segments,1),col,mid.toArray(),null,q) }
  const ball = (at,s,col) => add(new THREE.SphereGeometry(1,6,4),col,at,Array.isArray(s)?s:[s,s,s])
  add(new THREE.SphereGeometry(R,40,24),blue,[0,Y,Z]); const shell=mesh(true);yield "globe"
  for (let k=0;k<2;k++){const g=new THREE.TorusGeometry(19.15+k*.48,k?.13:.38,6,72);g.rotateX(.34);g.rotateY(.70);add(g,k?gold:brass,[0,Y,Z]);yield "ring"}
  // The arched hatch is cut through the skin itself; a pair of rims follow its curved surface and the inner sleeve.
  const rim=[];rim.push([-3.65,-3.55],[-3.65,2.55]);for(let i=1;i<=24;i++){const t=Math.PI-i*Math.PI/24;rim.push([3.65*Math.cos(t),2.55+3.65*Math.sin(t)])}rim.push([3.65,-3.55],[-3.65,-3.55])
  const front=(x,y)=>Z+Math.sqrt(Math.max(0,R*R-x*x-(y-Y)*(y-Y)))
  for(let inset=0;inset<2;inset++){let last=null;for(let i=0;i<rim.length;i++){const [x,y]=rim[i],at=[x,y,front(x,y)-(inset?1.45:-.14)];if(last)rod(last,at,inset?.19:.27,inset?gold:brass,8);ball(at,inset?.19:.27,inset?gold:brass);if(inset&&i%4===0)rod(at,[x,y,front(x,y)+.08],.16,gold);last=at;if(i%8===7)yield "hatch"}}
  // In the throat: three deep lantern-stars on a curve, not a luminous plane.
  for(const [x,y,z] of [[-1.9,2.2,5.5],[1.55,4.1,3.8],[.22,1.9,1.4]]){ball([x,y,z],[.36,.46,.31],[1.5,.82,.22]);rod([x,y+.35,z],[x,y+1.85,z],.04,brass)}yield "lamps"
  // The rails lean along the skin; the tiny keeper has his long coat, head, neck, arms and separate legs.
  const rail = (x,t)=>[x,-4+25*t,9.1-10.0*t]
  for(const x of [-8.2,-6.25])rod(rail(x,0),rail(x,1),.12,brass,8)
  for(let i=0;i<24;i++){const t=i/23;rod(rail(-8.2,t),rail(-6.25,t),.085,gold);if(i%8===7)yield "ladder"}
  const P=rail(-7.22,.42), at=(x,y,z)=>[P[0]+x,P[1]+y,P[2]+z], coat=[.12,.14,.19], face=[.72,.43,.24]
  ball(at(0,2.1,.25),[.31,.36,.29],face);rod(at(0,1.77,.25),at(0,1.92,.25),.16,face);ball(at(0,2.35,.25),[.37,.18,.33],coat)
  add(new THREE.CylinderGeometry(.39,.55,1.14,8,1),coat,at(0,1.11,.23),[1,.99,.62]);ball(at(0,1.57,.24),[.50,.20,.23],coat)
  for(const s of [-1,1]){rod(at(s*.23,.61,.18),at(s*.29,.05,.07),.13,coat);rod(at(s*.29,.05,.07),at(s*.41,0,.33),.13,coat);rod(at(s*.44,1.49,.22),at(s*.62,1.12,.38),.13,coat);rod(at(s*.62,1.12,.38),at(s*.77,1.52,.54),.10,face)}
  ball(at(.8,1.72,.58),[.16,.24,.16],[1.6,.85,.23]);yield "keeper"
  // Wire constellations and studs trace the glass's curvature. Keep the hatch clear.
  function point(t,lat,r=18.18){return [r*Math.cos(lat)*Math.sin(t),Y+r*Math.sin(lat),Z+r*Math.cos(lat)*Math.cos(t)]}
  for(let k=0;k<12;k++){let last=null;const t=TAU*k/12;for(let j=0;j<5;j++){const lat=.55*Math.sin(k*1.8+j*1.4)+.05*j,ang=t+.15*j,pt=point(ang,lat);if(!(pt[2]>0&&Math.abs(pt[0])<4.5&&pt[1]<7&&pt[1]>-4)){ball(pt,.15+random()*.16,[.68,.77,1.2]);if(last)rod(last,pt,.035,brass);last=pt}else last=null}yield "constellation"}
  mesh(false);yield "brass"
  return {root,made,show(k,lit,t){root.visible=k>.001;for(const m of made){m.material.uniforms.uFade.value=k;m.material.uniforms.uLit.value=lit;m.material.depthWrite=k>.98}},dispose(){for(const m of made){m.geometry.dispose();m.material.dispose()}}}
}
