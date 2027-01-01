// A meadow seen from knee height. Wind comes from well beyond the ridge and crosses it.
export const about = {name: "field", says: "the last light travels through a silver meadow"}
const clamp = x => Math.min(1, Math.max(0, x))
const finite = x => Number.isFinite(x) ? x : 0
const ground = (x,z) => -.032*z + .38*Math.sin(x*.091-z*.049)+.24*Math.cos(x*.14+z*.11)
const common = `uniform float uT,uFull,uBorn,uGather,uSeed; varying vec3 vP;
vec3 dusk(vec3 c,vec3 p){float d=length(cameraPosition-p); return mix(c,vec3(.055,.070,.093),1.-exp(-d*.018));}
float hill(float x,float z){return -.032*z+.38*sin(x*.091-z*.049)+.24*cos(x*.14+z*.11);}`
export function create({THREE, seed, width, height, quality}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(47,width/Math.max(1,height),.05,240)
  let s = (finite(seed)*7919+13)|0
  const rnd = () => { s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296 }
  const u={uT:{value:0},uFull:{value:0},uBorn:{value:-100},uGather:{value:0},uSeed:{value:rnd()*31},uAspect:{value:width/Math.max(1,height)}}
  const made=[]
  const add=(g,vs,fs,side=THREE.FrontSide)=>{const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,side}));m.frustumCulled=false;scene.add(m);made.push(m);return m}
  const sky=add(new THREE.PlaneGeometry(2,2),`varying vec2 vUv_;void main(){vUv_=position.xy;gl_Position=vec4(position.xy,.99999,1.);}`,`uniform float uAspect,uFull; varying vec2 vUv_;
    void main(){vec2 p=vUv_*vec2(uAspect,1.);float y=smoothstep(-.45,.94,p.y); vec3 c=mix(vec3(.28,.13,.085),vec3(.008,.016,.039),y);float d=length(p-vec2(.21,-.27));c+=vec3(.52,.24,.08)*exp(-d*5.4);c+=vec3(1.5,.72,.24)*(1.-smoothstep(.034,.041,d))*.65;float cloud=sin(p.x*5.+sin(p.y*19.))+sin(p.x*13.+p.y*16.);c*=1.-.06*(.5+.25*cloud)*exp(-abs(p.y+.03)*5.);gl_FragColor=vec4(c,1.);}`)
  sky.material.depthWrite=false;sky.material.depthTest=false;sky.renderOrder=-10
  const terrain=new THREE.PlaneGeometry(126,104,40,36);terrain.rotateX(-Math.PI/2);terrain.translate(0,0,-41)
  const verts=terrain.attributes.position
  for(let i=0;i<verts.count;i++) verts.setY(i,ground(verts.getX(i),verts.getZ(i)))
  terrain.computeVertexNormals()
  const worldV=`varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
  add(terrain,worldV,common+`void main(){float f=.5+.5*sin(vP.x*1.3+sin(vP.z*.97));vec3 c=mix(vec3(.022,.026,.024),vec3(.055,.046,.034),f);gl_FragColor=vec4(dusk(c,vP),1.);}`)
  // The skyline has shoulders of dark stone, not a perfectly flat silhouette.
  const ridge=new THREE.BufferGeometry(), rp=[],ri=[]
  for(let j=0;j<3;j++)for(let i=0;i<=70;i++){const x=(i/70-.5)*170,z=-79-j*22; const h=ground(x,z)+1.3+1.2*Math.sin(x*.065+j*2.2)+.65*Math.cos(x*.19+j*4)+.3*Math.sin(x*.43+j);rp.push(x,-5,z,x,h,z);if(i<70){const k=(j*71+i)*2;ri.push(k,k+1,k+2,k+1,k+3,k+2)}}
  ridge.setAttribute('position',new THREE.Float32BufferAttribute(rp,3));ridge.setIndex(ri)
  add(ridge,worldV,common+`void main(){float f=smoothstep(-125.,-78.,vP.z);gl_FragColor=vec4(mix(vec3(.055,.052,.065),vec3(.017,.024,.037),f),1.);}`,THREE.DoubleSide)
  // One indexed strip per blade; roots and shape are immutable data, all wind on GPU.
  const detail=Math.max(.35,Math.min(1,finite(quality?.detail)||.68)), count=Math.round(5000+4500*detail),seg=6
  const g=new THREE.InstancedBufferGeometry(), p=[],ix=[],a=new Float32Array(count*4),b=new Float32Array(count*4)
  for(let j=0;j<=seg;j++)p.push(-1,j/seg,0,1,j/seg,0)
  for(let j=0;j<seg;j++){const k=j*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}
  for(let i=0;i<count;i++){
    // Perspective distribution: more nearby individuals without identical repeated tufts.
    const z=9-78*Math.pow(rnd(),1.7), x=(rnd()-.5)*(10+(-z+9)*1.08),j=i*4
    a[j]=x;a[j+1]=z;a[j+2]=.52+1.08*Math.pow(rnd(),.7);a[j+3]=rnd()*6.2831853
    b[j]=.022+.035*rnd();b[j+1]=rnd();b[j+2]=rnd();b[j+3]=.6+.4*rnd()
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.setAttribute('root',new THREE.InstancedBufferAttribute(a,4));g.setAttribute('blade',new THREE.InstancedBufferAttribute(b,4));g.instanceCount=count
  add(g,common+`attribute vec4 root,blade; varying vec4 vBlade; varying float vWind;
    float gust(float since,float delay){float a=max(since-delay,0.);return smoothstep(0.,.72,a)*exp(-a*.70)*(1.+.12*sin(a*6.));}
    void main(){float h=position.y,x=root.x,z=root.y,t=uT;
      float reach=(z+65.+3.*sin(x*.145))/14.;float since=t-uBorn;float w=gust(since,reach)+.45*gust(since-2.7,reach);vWind=w;
      float breath=.12*sin(x*.33-z*.16+t*1.1)+.06*sin(root.w+t*1.73);float bend=.20+breath+.96*w-.13*uGather;
      vec2 tilt=vec2(.83,.56);vec2 along=vec2(cos(root.w),sin(root.w));float curl=.12*sin(h*2.+root.w)*h;
      float tip=max(.004,(1.-h)*.95);float thin=blade.x*tip;vec2 at=vec2(x,z)+root.z*(tilt*bend*h*h+along*curl*h)+along*position.x*thin;
      float y=hill(x,z)+root.z*(h-.29*max(bend,0.)*bend*h*h*h); vP=vec3(at.x,y,at.y);vBlade=vec4(h,position.x,blade.y,blade.z);
      gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,common+`varying vec4 vBlade; varying float vWind;
    void main(){float h=vBlade.x,grain=vBlade.z,edge=abs(vBlade.y),tip=smoothstep(.36,.98,h);vec3 silver=mix(vec3(.12,.16,.18),vec3(.55,.63,.66),grain);vec3 gold=mix(vec3(.32,.16,.056),vec3(1.45,.81,.28),grain);vec3 lit=mix(silver,gold,clamp(vWind*.88,0.,1.));vec3 c=mix(vec3(.023,.028,.026),lit,tip*.87+.13*h);c+=lit*pow(edge,4.)*tip*.24;c*=.68+.32*vBlade.w;gl_FragColor=vec4(dusk(c,vP),1.);}`,THREE.DoubleSide)
  // One small lamp beyond the near grass, so the eye can read the height of the field.
  const lx=1.7,lz=-20,ly=ground(lx,lz)+2.05
  const post=new THREE.CylinderGeometry(.035,.075,2.05,7);post.translate(lx,ly-1.025,lz)
  add(post,worldV,common+`void main(){gl_FragColor=vec4(dusk(vec3(.019,.022,.028),vP),1.);}`)
  const lamp=new THREE.SphereGeometry(.105,10,8);lamp.translate(lx,ly,lz)
  add(lamp,worldV,`void main(){gl_FragColor=vec4(3.1,1.47,.42,1.);}`)
  const halo=add(new THREE.PlaneGeometry(1.35,1.35),`varying vec2 q;void main(){q=position.xy;vec4 p=viewMatrix*vec4(${lx},${ly},${lz.toFixed(1)},1.);p.xy+=position.xy;gl_Position=projectionMatrix*p;}`,`varying vec2 q;void main(){float a=exp(-length(q)*8.)*(1.-smoothstep(.45,.65,length(q)));gl_FragColor=vec4(vec3(1.1,.53,.15)*a,a);}`,THREE.DoubleSide)
  // Premultiplied glow; no depth writes, opaque grass naturally hides it.
  halo.material.transparent=true;halo.material.depthWrite=false;halo.material.blending=THREE.CustomBlending;halo.material.blendSrc=THREE.OneFactor;halo.material.blendDst=THREE.OneMinusSrcAlphaFactor
  let born=-100,latch=false
  const pose=t=>{const x=-1.35*Math.cos(t*.124);eye.position.set(x,ground(x,5)+1.42+.08*Math.sin(t*.22),5);eye.lookAt(.4+x*.19,2.05,-24)}
  pose(0)
  return {scene,eye,step({t,dt,music}){t=finite(t);dt=Math.max(0,Math.min(.1,finite(dt)));const m=music||{};const on=finite(m.release)>.12||finite(m.after)>.12;if(on&&!latch)born=t;latch=on;u.uBorn.value=born;u.uT.value=t;u.uFull.value+=(clamp(finite(m.after))-u.uFull.value)*Math.min(1,dt*1.4);u.uGather.value+=(clamp(finite(m.gather))-u.uGather.value)*Math.min(1,dt*2);pose(t)},resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();u.uAspect.value=eye.aspect},dispose(){for(const m of made){m.geometry.dispose();m.material.dispose()}}}
}
