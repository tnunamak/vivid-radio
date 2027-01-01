// A long evening. Grass measures the space before the sun's travelling gust finds us.
export const about = {name:"field", says:"a silver-green valley turns to straw gold as the wind crosses the hill"}
const TAU=Math.PI*2, clamp=x=>Math.max(0,Math.min(1,x)), finite=x=>Number.isFinite(x)?x:0
const damp=(x,y,dt,k)=>x+(y-x)*(1-Math.exp(-dt*k))
const ground=(x,z)=>{const hollow=(z+47+8*Math.sin(x*.032))/36, crest=(z+137+.36*x+11*Math.sin(x*.028))/48, shoulder=(x+36)/35, near=(z+57)/46, other=(x-48)/43;return -8.6*Math.exp(-hollow*hollow)+17*Math.exp(-crest*crest)*(.74+.26*Math.cos((x+14)*.024)) + 8*Math.exp(-shoulder*shoulder-near*near)+5*Math.exp(-other*other-near*near)-.018*z+.7*Math.sin(x*.043+z*.019)}
const common=`uniform float uT,uAge,uHeld,uGather,uSeed; varying vec3 vP;
float hill(float x,float z){float a=(z+47.+8.*sin(x*.032))/36.,b=(z+137.+.36*x+11.*sin(x*.028))/48.,c=(x+36.)/35.,d=(z+57.)/46.,e=(x-48.)/43.;return -8.6*exp(-a*a)+17.*exp(-b*b)*(.74+.26*cos((x+14.)*.024))+8.*exp(-c*c-d*d)+5.*exp(-e*e-d*d)-.018*z+.7*sin(x*.043+z*.019);}
float crossing(vec2 p){return (p.y+145.+.009*p.x*p.x+8.*sin(p.x*.047))/42.;}
float passage(vec2 p){return uAge-crossing(p);}
float woke(vec2 p){return smoothstep(-.30,.45,passage(p))*uHeld;}
float wave(vec2 p){float a=passage(p);return exp(-a*a*4.3)*smoothstep(-.95,-.20,a)*uHeld;}
vec3 dusk(vec3 c,vec3 p){float d=length(cameraPosition-p), mist=exp(-abs(p.y+6.)*.28)*smoothstep(14.,52.,d);
return mix(mix(c,vec3(.127,.133,.105),mist*.26),vec3(.115,.141,.153),1.-exp(-d*.0037));}
`
export function create({THREE,seed,width,height,quality={}}){
  const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(47,width/Math.max(1,height),.075,480),made=new Set()
  let st=(finite(seed)*7919+13)|0;const rnd=()=>{st=st+0x6D2B79F5|0;let v=Math.imul(st^st>>>15,1|st);v=v+Math.imul(v^v>>>7,61|v)^v;return ((v^v>>>14)>>>0)/4294967296}
  const u={uT:{value:0},uAge:{value:-100},uHeld:{value:0},uGather:{value:0},uSeed:{value:rnd()*TAU},uAspect:{value:width/Math.max(1,height)}}
  const keep=x=>{made.add(x);return x}
  const add=(g,vs,fs,opts={})=>{const m=new THREE.Mesh(keep(g),keep(new THREE.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,...opts})));m.frustumCulled=false;scene.add(m);return m}
  const sky=add(new THREE.PlaneGeometry(2,2),`varying vec2 q;void main(){q=position.xy;gl_Position=vec4(q,.99999,1.);}`,
    `uniform float uAspect,uT,uSeed;varying vec2 q;
    void main(){vec2 p=q*vec2(uAspect,1.);float y=q.y;
      vec3 pale=vec3(.38,.28,.17), pink=vec3(.215,.15,.155), upper=vec3(.069,.112,.168);
      vec3 c=mix(pale,pink,smoothstep(-.36,.33,y));c=mix(c,upper,smoothstep(.20,1.,y));
      vec2 sun=vec2(.63*uAspect,.29);float r=length(p-sun);
      c+=vec3(.36,.17,.048)*exp(-4.0*r)+vec3(3.1,1.92,.85)*(1.-smoothstep(.026,.034,r));
      // Three long cloud shelves; their underside catches the last light, not a white texture.
      float warp=.023*sin(p.x*9.+uSeed)+.016*sin(p.x*21.+uSeed*.7);
      float lane1=exp(-abs(y-.48-warp)*24.)*(.47+.53*pow(.5+.5*sin(p.x*3.+uSeed),2.));
      float lane2=exp(-abs(y-.73+.8*warp)*29.)*(.50+.50*sin(p.x*7.+uSeed));
      float lane3=exp(-abs(y-.09-warp*.45)*32.)*(.45+.55*pow(.5+.5*sin(p.x*4.-uSeed),3.));
      float clouds=clamp(lane1*.72+lane2*.47+lane3*.40,0.,.75);
      c=mix(c,vec3(.145,.12,.128)+vec3(.22,.088,.023)*exp(-r*2.8),clouds);
      c-=vec3(.041,.035,.028)*clouds;c+=vec3(.14,.062,.015)*exp(-abs(y-.455-warp)*46.)*lane1+vec3(.055,.024,.009)*exp(-abs(y-.710+.8*warp)*60.)*lane2;gl_FragColor=vec4(c,1.);
    }`,{depthTest:false,depthWrite:false})
  sky.renderOrder=-10
  const worldV=`varying vec3 vP,vN;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
  const terrain=new THREE.PlaneGeometry(380,310,112,104);terrain.rotateX(-Math.PI/2);terrain.translate(0,0,-135)
  const verts=terrain.attributes.position;for(let i=0;i<verts.count;i++)verts.setY(i,ground(verts.getX(i),verts.getZ(i)));terrain.computeVertexNormals()
  add(terrain,worldV,common+`varying vec3 vN;
    float hashField(vec2 p){return fract(sin(dot(p,vec2(37.1,91.7)))*14381.231);}
    float meadow(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hashField(i),hashField(i+vec2(1.,0.)),f.x),mix(hashField(i+vec2(0.,1.)),hashField(i+vec2(1.,1.)),f.x),f.y);}
    void main(){vec2 p=vP.xz;float weather=clamp(.45+.22*meadow(p*.065)+.16*meadow(p*.21+vec2(4.,9.))+.09*sin(p.x*.071+p.y*.064),0.,1.);
      // The field's distant texture describes groups, not individual bright dots.
      float patches=meadow(p*.48+vec2(8.,2.)),d=length(cameraPosition-vP);float coarse=meadow(p*.105);float density=smoothstep(.22,.78,patches*.63+coarse*.37);float rough=.78+.22*density;float tuft=smoothstep(.25,.71,meadow(p*.76))*smoothstep(7.,28.,d)*(1.-smoothstep(120.,165.,d));
      float lit=max(0.,dot(normalize(vN),normalize(vec3(.44,.24,-1.))));
      vec3 shade=mix(vec3(.022,.037,.022),vec3(.16,.195,.087),weather)*rough*(1.-.29*tuft);
      vec3 gold=mix(vec3(.08,.062,.022),vec3(.34,.265,.105),weather)*rough*(1.-.24*tuft);
      float f=woke(p),front=wave(p);float ahead=passage(p)+.58;float shadow=1.-.38*exp(-ahead*ahead*11.)*uHeld;vec3 c=(mix(shade,gold,f*.96)+vec3(.25,.16,.045)*front*(.67+.33*density))*shadow;
      c*=.60+.83*lit;gl_FragColor=vec4(dusk(c,vP),1.);
    }`)
  // Vast low silhouettes beyond the far hill, layered into the evening air.
  function ridge(layer){
    const P=[],I=[],N=120;for(let i=0;i<=N;i++){const x=(i/N-.5)*430,z=-210-layer*56;
      const h=ground(x,z)+13+layer*5+10*Math.pow(.5+.5*Math.sin(x*.017+layer*1.1+finite(seed)*.01),2)+4*Math.cos(x*.058+layer)+9*Math.exp(-((x-36)*(x-36))/3500);
      P.push(x,h,z,x,-40,z);if(i<N){const j=i*2;I.push(j,j+1,j+2,j+1,j+3,j+2)}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals()
    add(g,worldV,common+`void main(){gl_FragColor=vec4(dusk(vec3(.066,.077,.078),vP),1.);}`,{side:THREE.DoubleSide})
  }
  ridge(0);ridge(1);ridge(2)
  // A very thin hollow of mist, occluded by the slope rather than pasted across the horizon.
  const haze=new THREE.PlaneGeometry(138,82);haze.rotateX(-Math.PI/2);haze.translate(0,-3.8,-47)
  add(haze,worldV,common+`void main(){vec2 p=vP.xz;float x=p.x/54.,z=(p.y+47.)/29.;
    float a=exp(-3.2*x*x-3.4*z*z)*smoothstep(0.,.35,1.-abs(x))*smoothstep(0.,.35,1.-abs(z))*(.085+.025*sin(p.x*.09+p.y*.12+uT*.045));gl_FragColor=vec4(vec3(.145,.148,.129),a);}`,{side:THREE.DoubleSide,transparent:true,depthWrite:false})
  // Tufts have seven to nine curved blades rooted on precisely the same analytical terrain.
  const detail=Math.max(.35,Math.min(1,finite(quality.detail)||.68)), seg=7, count=Math.round(6100+4800*detail)
  function grassGeo(n,edgeClump=false){
    const g=new THREE.InstancedBufferGeometry(),P=[],I=[],roots=new Float32Array(n*4),blades=new Float32Array(n*4)
    for(let j=0;j<=seg;j++)P.push(-1,j/seg,0,1,j/seg,0)
    for(let j=0;j<seg;j++){const a=j*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}
    let cx=0,cz=0,base=0,size=0
    for(let i=0;i<n;i++){
      if(i%8===0){
        if(edgeClump){cx=i<n/2?-.57:.80;cz=2.35;size=.12}
        else {const depth=Math.pow(rnd(),i<n*.25?2.40:.99);cz=1.5-178*depth;const band=rnd();cx=(rnd()-.5)*(8+69*depth)+Math.sin(depth*15+band*4)*2.8*depth;size=.17+.28*rnd()}
        base=.50+.86*rnd()+Math.min(.35,Math.max(0,-cz*.0024))
      }
      const j=i*4,a=rnd()*TAU,r=size*Math.sqrt(rnd()),x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;
      roots[j]=x;roots[j+1]=z;roots[j+2]=base*(.65+.65*rnd());roots[j+3]=a
      blades[j]=edgeClump?.025+.010*rnd():.006+.014*rnd()+Math.min(.009,Math.max(0,-cz*.000065));blades[j+1]=rnd();blades[j+2]=rnd();blades[j+3]=rnd()
    }
    g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.setAttribute('aRoot',new THREE.InstancedBufferAttribute(roots,4));g.setAttribute('aBlade',new THREE.InstancedBufferAttribute(blades,4));g.instanceCount=n;return g
  }
  const grassV=common+`attribute vec4 aRoot,aBlade;varying vec4 vB;varying float vW,vF;
    void main(){float h=position.y,x=aRoot.x,z=aRoot.y;vec2 base=vec2(x,z);
      float f=woke(base),w=wave(base);vW=f;vF=w;
      float breath=.045*sin(x*.26-z*.13+uT*.92)+.025*sin(aRoot.w+uT*1.51);
      float bend=.14+breath-.075*uGather+1.02*f+.31*w;
      vec2 radial=vec2(cos(aRoot.w),sin(aRoot.w)),wind=normalize(vec2(.72,.63));
      vec2 delta=aRoot.z*(wind*bend*h*h+radial*(.22+.08*aBlade.z)*h*h);
      float taper=pow(max(0.,1.-h),1.15)*smoothstep(0.,.17,h)+.035*(1.-h);
      float span=aBlade.x*taper;vec2 tangent=vec2(-radial.y,radial.x);
      vec2 at=base+delta+tangent*position.x*span;
      float laid=clamp(f*.84+w*.16,0.,.9),y=hill(at.x,at.y)+aRoot.z*(h*(1.-laid)+.12*laid*sin(h*3.14159));
      vP=vec3(at.x,y,at.y);vB=vec4(h,position.x,aBlade.y,aBlade.z);
      gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
    }`
  const grassF=common+`varying vec4 vB;varying float vW,vF;void main(){
    float h=vB.x,r=vB.z,g=vB.w;float edge=abs(vB.y), lit=smoothstep(.16,.99,h);
    vec3 shade=mix(vec3(.042,.043,.019),vec3(.13,.16,.081),r);
    vec3 silver=mix(vec3(.13,.15,.072),vec3(.34,.35,.16),g);
    vec3 straw=mix(vec3(.22,.13,.035),vec3(.51,.35,.108),g);
    vec3 c=mix(shade,mix(silver,straw,vW),lit*.86+.10*h);
    c+=vec3(.23,.115,.018)*vF*lit*(.35+.65*r);
    c*=.80+.20*r;gl_FragColor=vec4(dusk(c,vP),1.);
  }`
  add(grassGeo(count),grassV,grassF,{side:THREE.DoubleSide})
  const softGrassF=grassF.replace('gl_FragColor=vec4(dusk(c,vP),1.);','float alpha=.46*(1.-smoothstep(.05,1.,edge))*smoothstep(0.,.25,h);gl_FragColor=vec4(dusk(c,vP)*.65,alpha);')
  add(grassGeo(48,true),grassV,softGrassF,{side:THREE.DoubleSide,transparent:true,depthWrite:false})
  // A distant lone tree: joined tapered limbs and an asymmetric scalloped crown, no billboard.
  const treeX=-12,treeZ=-133,treeY=ground(treeX,treeZ), treeMat=common+`varying vec3 vN;void main(){
    float rim=max(0.,dot(normalize(vN),normalize(vec3(.35,.3,-1.))));float f=woke(vP.xz);
    vec3 c=vec3(.022,.026,.016)+vec3(.065,.043,.014)*rim*(.5+.5*f);gl_FragColor=vec4(dusk(c,vP),1.);}`
  const branch=(x1,y1,z1,x2,y2,z2,r1,r2)=>{
    const a=new THREE.Vector3(x1,y1,z1),b=new THREE.Vector3(x2,y2,z2),d=new THREE.Vector3().subVectors(b,a)
    const obj=add(new THREE.CylinderGeometry(r2,r1,d.length(),7,1),worldV,treeMat);obj.position.copy(a).addScaledVector(d,.5);obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())
  }
  branch(treeX,treeY,treeZ,treeX+.25,treeY+5.4,treeZ,.37,.15)
  for(let i=0;i<7;i++){
    const a=i/7*TAU+.25*rnd(),r=2.0+2.0*rnd(),x=treeX+Math.cos(a)*r,z=treeZ+Math.sin(a)*r,y=treeY+4.4+2.4*rnd()
    branch(treeX+.1,treeY+2.7+i*.23,treeZ,x,y,z,.14,.055)
    const crown=new THREE.IcosahedronGeometry(1,2),p=crown.attributes.position;
    for(let k=0;k<p.count;k++){const X=p.getX(k),Y=p.getY(k),Z=p.getZ(k),warp=1+.15*Math.sin(X*9+Y*6+Z*8+a);p.setXYZ(k,X*warp,Y*warp,Z*warp)}
    crown.computeVertexNormals();const cl=add(crown,worldV,treeMat);cl.position.set(x,y+.48,z);cl.scale.set(1.75+.6*rnd(),1.05+.42*rnd(),1.50+.5*rnd())
  }
  // A small person on the hill, lit on one side. They are the familiar size against the valley.
  const fx=6.5,fz=-132,fy=ground(fx,fz),figure=common+`varying vec3 vN;void main(){
    float r=max(0.,dot(normalize(vN),normalize(vec3(.25,.25,-1.))));gl_FragColor=vec4(dusk(vec3(.070,.047,.026)+vec3(.45,.26,.080)*r,vP),1.);}`
  const torso=add(new THREE.CylinderGeometry(.20,.12,.68,8),worldV,figure);torso.position.set(fx,fy+1.06,fz)
  const head=add(new THREE.SphereGeometry(.13,12,8),worldV,figure);head.position.set(fx,fy+1.53,fz);head.scale.y=1.13
  for(let i=-1;i<=1;i+=2){const leg=add(new THREE.CylinderGeometry(.064,.055,.69,7),worldV,figure);leg.position.set(fx+i*.09,fy+.39,fz);const arm=add(new THREE.CylinderGeometry(.053,.044,.61,7),worldV,figure);arm.position.set(fx+i*.23,fy+1.02,fz);arm.rotation.z=i*.14}
  // Seeds leave the moving front in irregular windblown pockets, visible only as muted warm fuzz.
  const seedsN=420,SP=new Float32Array(seedsN*3),SA=new Float32Array(seedsN*3)
  for(let i=0;i<seedsN;i++){const z=-2-rnd()*137,x=(rnd()-.5)*(7+(-z)*.72);SP[i*3]=x;SP[i*3+1]=ground(x,z);SP[i*3+2]=z;SA[i*3]=rnd();SA[i*3+1]=rnd()*TAU;SA[i*3+2]=rnd()}
  const seeds=keep(new THREE.BufferGeometry());seeds.setAttribute('position',new THREE.Float32BufferAttribute(SP,3));seeds.setAttribute('aSeed',new THREE.Float32BufferAttribute(SA,3))
  const seedMaterial=keep(new THREE.ShaderMaterial({uniforms:u,vertexShader:common+`attribute vec3 aSeed;varying float vA;
    void main(){float age=passage(position.xz)-aSeed.x*.8;float t=max(0.,age);
      vec3 p=position+vec3((.7+aSeed.z)*t+.13*sin(t*3.+aSeed.y),.45+(.65+aSeed.x)*t+.25*sin(t*2.+aSeed.y),(.45+aSeed.z)*t);
      vec4 mv=viewMatrix*vec4(p,1.);vP=p;vA=smoothstep(0.,.7,age)*(1.-smoothstep(2.6,5.8,age))*uHeld*.28;
      gl_PointSize=clamp(42./max(1.,-mv.z),1.2,3.1);gl_Position=projectionMatrix*mv;
    }`,fragmentShader:`varying float vA;void main(){vec2 p=(gl_PointCoord-.5)*2.;float a=exp(-dot(p,p)*4.)*vA;gl_FragColor=vec4(vec3(.65,.43,.18),a);}`,transparent:true,depthWrite:false}))
  const motes=new THREE.Points(seeds,seedMaterial);motes.frustumCulled=false;scene.add(motes)
  let age=-100,latch=false,held=0
  function resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();u.uAspect.value=eye.aspect}
  function step({t,dt,music}){
    t=finite(t);dt=Math.max(0,Math.min(.1,finite(dt)));const m=music||{},on=finite(m.release)>.12||finite(m.after)>.12
    if(on&&!latch){age=0;held=1}
    latch=on;age=Math.min(100,age+dt);held=damp(held,on?1:0,dt,on?1.1:.26)
    u.uAge.value=age;u.uHeld.value=held;u.uT.value=t;u.uGather.value=damp(u.uGather.value,clamp(Math.max(finite(m.gather),finite(m.build))),dt,1.3)
    const x=.16*Math.sin(t*.12),z=5.4+.09*Math.sin(t*.17),y=ground(x,z)+3.85+.055*Math.sin(t*.23)
    eye.position.set(x,y,z);eye.lookAt(.4,7.4,-120)
  }
  resize(width,height);step({t:0,dt:0,music:{}})
  return {scene,eye,step,resize,dispose(){for(const x of made)x.dispose()}}
}
