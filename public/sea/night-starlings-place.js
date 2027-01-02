// A bare tree seen whole from the sea. Its two trunks enclose the hollow and continue into one crown.
import {HER} from "./night-her.js"
export const GATE = [0,.8,29], BOX = [-26,-17,3,26,32,46]
export const TREE_V = /* glsl */`attribute float kind; attribute vec3 anchor; uniform float uTime,uOut,uReturn,uSettle; varying vec3 vP,vN; varying float vKind;
void main(){ vec3 p=position;
 if(kind>0.){ vec3 d=p-anchor; float sway=.10*sin(uTime*.8+anchor.x*.72+anchor.z*.4); p.y+=abs(d.x)*sway*(.4+.6*uReturn); if(kind<1.5){float a=anchor.x*.31+anchor.z*.17; vec3 band=vec3(20.*sin(a),20.+1.3*cos(2.*a),24.+12.*cos(a)); p=mix(band+d,p,uSettle);} }
 vP=p; vN=normal; vKind=kind; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const TREE_F = HER+/* glsl */`uniform float uOut,uReturn; varying vec3 vP,vN; varying float vKind;
void main(){ vec3 n=normalize(vN),p=vP,light=vec3(0.,.8,24.)-p; float lamp=1./(1.+dot(light,light)*.045);
 float warm=max(.12,dot(n,normalize(light+vec3(.001))))*lamp, edge=max(0.,dot(n,normalize(vec3(-.48,.56,.7))));
 float bark=.58+.20*sin(p.x*6.+p.z*3.+sin(p.y*.7))+.14*sin(p.x*13.-p.z*8.+p.y*.78);
 vec3 c=vec3(.035,.025,.052)*(.65+.9*edge)*bark+vec3(.75,.28,.08)*warm*(.55+.3*uReturn)*bark+vec3(.09,.07,.15)*edge;
 if(vKind>0.){ float k=.26+.74*lamp; c=mix(vec3(.12,.08,.15),vec3(1.8,.76,.24),k)*(.45+.55*uReturn+.6*step(1.5,vKind)); }
 c+=her(p,n)*vec3(.37,.23,.15); gl_FragColor=vec4(c*uOut,uOut); }`

export function* exterior(THREE, random){
  const at=[],norm=[],ix=[],kind=[],anchors=[],perches=[],V=(x,y,z)=>new THREE.Vector3(x,y,z),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,k)=>a+(b-a)*k
  const vertex=(p,n,k=0,a=p)=>{at.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);kind.push(k);anchors.push(a.x,a.y,a.z)}
  function tube(points,radii,sides=9){const off=at.length/3
    for(let i=0;i<points.length;i++){const p=points[i],d=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize(),a=V(0,0,1);if(Math.abs(d.z)>.90)a.set(1,0,0);a.cross(d).normalize();const b=d.clone().cross(a)
      for(let j=0;j<sides;j++){const t=j/sides*Math.PI*2,n=a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b,Math.sin(t)),r=radii[i]*(1+.09*Math.sin(3*t+i*.8));vertex(p.clone().addScaledVector(n,r),n)}}
    for(let i=0;i<points.length-1;i++)for(let j=0;j<sides;j++){const a=off+i*sides+j,b=off+i*sides+(j+1)%sides;ix.push(a,b,a+sides,b,b+sides,a+sides)}
    for(const i of [0,points.length-1]){const center=at.length/3;vertex(points[i],points[i===0?1:i-1].clone().sub(points[i]).normalize().negate());for(let j=0;j<sides;j++){const a=off+i*sides+j,b=off+i*sides+(j+1)%sides;ix.push(center,a,b)}}
  }
  // Two folded jambs with a clear 6 m by 9 m hollow; wide curved roots and a back bough give it depth.
  for(const s of [-1,1]){const p=[V(s*6,-6,25),V(s*5.1,-3,29),V(s*4.9,3,29),V(s*4.7,7.4,28),V(s*2.7,12,25),V(s*1.3,16,24)]
    tube(p,[2.6,1.9,1.6,1.5,1.9,1.35],14); yield "split bark"
    tube([V(s*5.7,-5,26),V(s*5.7,1,22),V(s*5.7,7,20),V(s*3.5,12,23)],[1.8,1.9,1.65,1.0],11);yield "the hollow"
    // Long outer folds, lit on their inward faces, rather than a smooth column.
    for(let i=0;i<7;i++){const a=(i/7-.5)*Math.PI*1.2,z=26+2*Math.cos(a),x=s*(5.8+1.35*Math.sin(a));tube([V(x+s*.9,-6,z-2),V(x,-1,z),V(x-s*.35,5,z-.3),V(s*2.7,12,24.5)],[.7,.60,.48,.07],6);yield "bark folds"}
    for(let i=0;i<5;i++){const a=(i+.35)/5*Math.PI,x=s*(7+Math.sin(a)*12),z=25+Math.cos(a)*13;
      tube([V(s*5.5,-5,26),V(s*9,-8,25+Math.cos(a)*5),V(x*.82,-11.5,z),V(x,-14,z+2)],[1.85,.95,.40,.035],8);yield "roots"}
  }
  tube([V(-2.7,12,25),V(0,14,25),V(2.7,12,25)],[1.7,1.55,1.7],12);yield "the arch"
  // Fan of branches in three dimensions, split twice into a thousand fine angular twigs.
  const limb=function*(start,end,r,level){const bend=start.clone().lerp(end,.47);bend.x+=(random()-.5)*Math.min(3,r*2.8);bend.z+=(random()-.5)*Math.min(3,r*2.8);bend.y+=.45
    tube([start,bend,end],[r,r*.60,Math.max(.018,r*.26)],level===0?9:level===1?6:4)
    perches.push([bend.clone().add(V(0,r*.6,0)),r],[end.clone().add(V(0,r*.2,0)),r]);
    if(level<2){for(let j=0;j<(level===0?5:3);j++){const f=.40+j*.13,p=start.clone().lerp(end,f),d=end.clone().sub(start).normalize(),a=j*2.4+random()*.6,s=level===0?5.5:2.4;
      const q=p.clone().addScaledVector(d,s*.65).add(V(Math.cos(a)*s,1.0+random()*s*.6,Math.sin(a)*s));q.set(clamp(q.x,-23,23),clamp(q.y,-2,29.5),clamp(q.z,7,42));yield*limb(p,q,r*(level===0?.40:.42),level+1)}}
    if(level===1)yield "twigs"
  }
  for(let i=0;i<12;i++){const a=i*2.39996,start=V(Math.cos(a)*1.8,12.8+i%3,24+Math.sin(a)*1.8),end=V(Math.cos(a)*(15+random()*4),20+random()*6,24+Math.sin(a)*(12+random()*4));yield*limb(start,end,1.05+random()*.35,0)}
  yield "crown"
  const bird=(p,s,t,k)=>{const f=at.length/3,cos=Math.cos(t),sin=Math.sin(t),n=V(.15,.95,.15).normalize()
    const add=(x,y,z)=>vertex(p.clone().add(V(s*(x*cos-z*sin),s*y,s*(x*sin+z*cos))),n,k,p)
    add(0,.07,.53);add(-.12,0,.10);add(0,-.06,-.52);add(.12,0,.10);ix.push(f,f+1,f+2,f,f+2,f+3)
    for(const a of [-1,1]){const o=at.length/3;add(a*.04,0,.23);add(a*.05,-.04,-.15);add(a*.55,.16,.20);add(a*.90,.23,-.27);ix.push(o,o+1,o+2,o+1,o+3,o+2)}
  }
  for(let i=0;i<430;i++){const [p,r]=perches[i%perches.length],q=p.clone().add(V((random()-.5)*r,.12+random()*.12,(random()-.5)*r));bird(q,.23+random()*.24,random()*Math.PI*2,1);if(i%80===79)yield "sleeping birds"}
  // A few actual small paper wings hang at different depths in the hollow, not an opaque disc of light.
  for(let i=0;i<24;i++)bird(V(Math.sin(i*2.4)*(1.15+.7*random()),-.2+i*.11,21.5+(i%6)*.55),.35+random()*.12,i*.7,2)
  yield "the hollow's light"
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(at,3));yield "outside positions";g.setAttribute("normal",new THREE.Float32BufferAttribute(norm,3));g.setAttribute("kind",new THREE.Float32BufferAttribute(kind,1));yield "outside normals";g.setAttribute("anchor",new THREE.Float32BufferAttribute(anchors,3));yield "outside wing anchors";g.setIndex(ix);return g
}
