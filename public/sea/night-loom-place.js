// The loom seen from the sea: its shed is the opening, not a doorway in front of it.
// Everything outside lives in the one bounded, opaque piece: wood, warp, cloth, tiny weaver and lamp, paper birds.
import {HER} from "./night-her.js"
const V = /* glsl */`
attribute float kind; attribute vec2 grain; uniform float uFinish,uT;
varying vec3 vP,vN; varying vec2 vUV; varying float vKind;
void main(){ vec3 p=position; vUV=grain; vKind=kind;
  if(kind>1.5&&kind<2.5) p.y=-4.+(p.y+4.)*mix(.13,1.,uFinish);
  if(kind>4.5){ p.x+=sin(uT*.38+grain.x)*.48; p.y+=sin(uT*.61+grain.x)*.30; }
  vP=p; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const F = /* glsl */`
precision highp float;
varying vec3 vP,vN; varying vec2 vUV; varying float vKind;
uniform float uFinish,uT,uOutside;
${HER}
void main(){
  if(uOutside<.002 || (vKind>4.5&&uFinish<.02))discard;
  vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.); vec3 P=vP; vec3 light=her(P,n);
  vec3 d=vec3(-3.,1.5,-1.)-P; float l=1./(1.+.065*dot(d,d));
  float moon=.24+.60*max(0.,dot(n,normalize(vec3(-.37,.46,.79))));
  vec3 c;
  if(vKind<.5){
    float g=.7+.21*sin(vUV.x*61.+1.5*sin(vUV.y*19.))+.09*sin(vUV.x*167.+vUV.y*7.);
    float seam=smoothstep(.02,.08,abs(fract(vUV.x*5.)-.5));
    c=vec3(.19,.065,.033)*g*seam*moon+vec3(.32,.13,.044)*l;
    c+=vec3(.40,.19,.08)*light;
  }else if(vKind<1.5){
    float k=.5+.5*sin(vUV.x*17.); c=mix(vec3(.14,.21,.45),vec3(.83,.36,.13),k)*(.40+.55*l+.30*moon)+light*.24;
  }else if(vKind<2.5){
    vec2 p=vUV; float h=.40+.085*sin(p.x*10.)+.05*sin(p.x*21.);
    float hill=.25+.055*sin(p.x*16.+2.)+.04*sin(p.x*6.);
    float m=1.-smoothstep(.077,.092,length((p-vec2(.69,.72))*vec2(1.26,1.)));
    float r=1.-smoothstep(.010,.052,abs(p.x-.48-.065*sin(p.y*13.+1.)));
    vec3 sky=mix(vec3(.15,.10,.30),vec3(.045,.08,.23),p.y);
    c=mix(sky,vec3(1.0,.72,.36),m);
    c=mix(c,vec3(.18,.29,.35),1.-smoothstep(h-.012,h+.012,p.y));
    c=mix(c,vec3(.045,.15,.20),1.-smoothstep(hill-.008,hill+.008,p.y));
    c+=vec3(.18,.47,.65)*r*(1.-smoothstep(.20,.48,p.y));
    float weave=.78+.12*sin(p.x*620.)+.10*sin(p.y*430.);
    c*=weave*(.72+.48*uFinish)*(.75+.25*moon); c+=light*.21;
  }else if(vKind<3.5){ c=vec3(3.3,1.42,.42)*(.95+.05*sin(uT*.6)); }
  else if(vKind<4.5){ c=vec3(.15,.075,.14)*moon+vec3(.52,.21,.073)*l+light*.2; }
  else { c=vec3(.96,.63,.30)*(.58+.42*moon); }
  float a=vKind>4.5?uOutside*smoothstep(.15,.75,uFinish):uOutside;
  gl_FragColor=vec4(c*a,a);
}`

export function* loomBody(THREE,u,random) {
  const pos=[], normal=[], uv=[], kind=[], ids=[];
  const point=(p,n,x,y,k)=>{pos.push(...p);normal.push(...n);uv.push(x,y);kind.push(k)};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d)}, sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const quad=(a,b,c,d,k,tex=[[0,0],[1,0],[1,1],[0,1]])=>{const n=unit(cross(sub(b,a),sub(d,a))),i=pos.length/3;[a,b,c,d].forEach((p,j)=>point(p,n,...tex[j],k));ids.push(i,i+1,i+2,i,i+2,i+3)};
  // Eight-sided chamfered timbers, joints and rounded thread cylinders all in this same buffer.
  const rod=(a,b,r,s=r,k=0,N=8,t=1)=>{const along=unit(sub(b,a)), n=unit(cross(along,Math.abs(along[1])>.9?[1,0,0]:[0,1,0])), w=cross(along,n), at=(p,R,i)=>{const h=2*Math.PI*i/N+Math.PI/8;return p.map((x,j)=>x+R*(n[j]*Math.cos(h)+w[j]*Math.sin(h)*t))};for(let i=0;i<N;i++){const p=at(a,r,i),q=at(a,r,i+1),v=at(b,s,i+1),z=at(b,s,i);quad(p,q,v,z,k);if(k!==1){quad(q,p,a,a,k);quad(z,v,b,b,k)}}};
  for(const x of [-19,19]){
    rod([x,-7,10],[x,28,10],1.75,1.45);rod([x,-7,-13],[x,25,-13],1.6,1.35);
    rod([x,22,10],[x,22,-13],1.15);rod([x,-5,14],[x,-5,-16],1.75);
    rod([x,3,-13],[x,23,10],.75);rod([x,10,-13],[x,-4,10],.67);yield;
  }
  for(const z of [-13,10]){rod([-20,27,z],[20,27,z],1.9);rod([-19,-5,z],[19,-5,z],1.5);yield}
  rod([-21,21,-12],[21,21,-12],1.25);rod([-20,25,-3],[20,25,-3],1.4);rod([-20,-1,-14],[20,-1,-14],1.25);yield;
  for(let i=0;i<164;i++){
    const x=-17.5+35*(i+.5)/164,r=.027+random()*.017,y=6.2-4.5*Math.abs(x/18);
    rod([x,25,-5],[x*.98,y,12],r,r,1,4);rod([x*.98,y,12],[x*.91,22,-12],r,r,1,4);
    rod([x,-4,-12],[x,-3.6+.32*Math.abs(x),12],r,r,1,4);if(i%8===7)yield;
  }
  // Cloth folds remain in the frame, behind both layers of warp and the lit worker.
  for(let j=0;j<12;j++){for(let i=0;i<32;i++){
    const at=(i,j)=>{const x=-17+34*i/32,y=-4+28*j/12;return [x,y,-11+.42*Math.sin(x*.85)+.16*Math.cos(y*.38+x*.55)]};
    quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),2,[[i/32,j/12],[(i+1)/32,j/12],[(i+1)/32,(j+1)/12],[i/32,(j+1)/12]]);
  }yield}
  // At the back of the shed, a small person at a lamp: broad coat, shoulder, neck, head, arms and separate legs.
  rod([-4,-4,-2],[4,-4,-2],.25,.25);rod([.9,-3.7,-2],[.9,-2.8,-2],.17,.18,4);
  rod([1.6,-3.7,-2.1],[1.6,-2.8,-2.1],.17,.18,4);rod([1.25,-2.9,-2],[1.25,-1.4,-2],.55,.35,4,8,.72);
  rod([1.25,-1.4,-2],[1.25,-1.08,-2],.15,.15,4);rod([1.25,-1.08,-2],[1.25,-.52,-2],.31,.22,4);
  rod([.93,-1.5,-2],[.35,-2.10,-1.8],.19,.11,4);rod([1.57,-1.5,-2],[2.12,-1.88,-1.65],.19,.11,4);
  rod([-3,-4,-1],[-3,.3,-1],.10,.1);rod([-3,.3,-1],[-3,.8,-1],.32,.23,3);yield;
  for(let i=0;i<7;i++){const x=-16+i*5.0,y=22.8+Math.sin(i*2.3)*2.7,z=-10+(i%3)*2.3,w=.9+.15*(i%3);quad([x-w,y,z],[x,y+.35,z],[x+w,y,z],[x,y-.32,z+.28],5,[[i,0],[i,0],[i,0],[i,0]])}
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));yield;g.setAttribute("normal",new THREE.Float32BufferAttribute(normal,3));yield;g.setAttribute("grain",new THREE.Float32BufferAttribute(uv,2));g.setAttribute("kind",new THREE.Float32BufferAttribute(kind,1));yield;g.setIndex(ids);yield;g.computeBoundingBox();yield;
  const material=new THREE.ShaderMaterial({vertexShader:V,fragmentShader:F,uniforms:u,side:THREE.DoubleSide,toneMapped:false,transparent:true,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
  const mesh=new THREE.Mesh(g,material);mesh.frustumCulled=false;mesh.renderOrder=12;return mesh;
}
