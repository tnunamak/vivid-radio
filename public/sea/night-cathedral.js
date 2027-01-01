// The nave is a dark grove of bone-white stone, not a single orange volume.
// Eight separated, tapered shafts have smooth, continuous cross-sections; the black trunks
// and travelling creature are real obstructions in front of them. The camera finds the vault.
export const about={name:"cathedral",says:"a shadow swims through a dark forest of pillars, and the roof opens into separate golden shafts"}
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}
export function create({THREE,seed,width,height,quality={detail:.55}}){
  const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(56,width/height,.08,250)
  const TAU=2*Math.PI, detail=clamp(quality.detail??.55),owned=[],keep=x=>(owned.push(x),x)
  const common={uOpen:{value:0},uBuild:{value:0},uLow:{value:0},uGather:{value:0},uBeing:{value:new THREE.Vector3(19,13,-52)}}
  const ends=[[-3.0,0,-18],[-4.7,0,-35],[3.9,0,-40],[-5.1,0,-54],[5.6,0,-64],[-2.3,0,-77],[6.6,0,-85],[-7.0,0,-100]]
  const sources=[[-1.8,52,-46],[-3.7,46,-65],[2.8,43,-76],[-4.8,43,-89],[4.7,48,-98],[-2.4,44,-106],[5.5,46,-118],[-5.6,45,-130]]
  const footprints=ends.map(p=>new THREE.Vector3(...p)), strengths=new Float32Array(8)
  common.uEnds={value:footprints};common.uStrengths={value:strengths};common.uSources={value:sources.map(p=>new THREE.Vector3(...p))}
  const skyMat=keep(new THREE.ShaderMaterial({uniforms:common,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;uniform float uOpen;void main(){float haze=exp(-dot(v*vec2(1.2,.82),v*vec2(1.2,.82))*1.4);vec3 col=vec3(.004,.009,.022)+vec3(.013,.025,.040)*haze;col+=vec3(.022,.018,.019)*haze*uOpen*.3;gl_FragColor=vec4(col,1.);}`}))
  const back=new THREE.Mesh(keep(new THREE.PlaneGeometry(2,2)),skyMat);back.frustumCulled=false;back.renderOrder=-1000;scene.add(back)
  const VERT=`varying vec3 vP,vN,vQ;varying float vTone;
void main(){vec4 q=vec4(position,1.);vec3 nn=normal;vQ=position;vTone=.5;
#ifdef USE_INSTANCING
  q=instanceMatrix*q;
  vec3 a=instanceMatrix[0].xyz,b=instanceMatrix[1].xyz,c=instanceMatrix[2].xyz;
  nn=a*normal.x/max(dot(a,a),.0001)+b*normal.y/max(dot(b,b),.0001)+c*normal.z/max(dot(c,c),.0001);
  vTone=fract(sin(dot(instanceMatrix[3].xz,vec2(.117,.219)))*183.4);
#endif
  vP=(modelMatrix*q).xyz;vN=normalize(mat3(modelMatrix)*nn);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
  const SHARED=`varying vec3 vP,vN,vQ;varying float vTone;
uniform float uOpen,uBuild,uLow,uGather;
uniform vec3 uEnds[8],uSources[8];uniform float uStrengths[8];
vec3 atmosphere(vec3 c){float d=length(cameraPosition-vP);float f=1.-exp(-d*.010);return mix(c,vec3(.013,.025,.046),f*.73);}
float floorLights(vec3 p){float lit=0.;for(int i=0;i<8;i++){vec2 q=(p.xz-uEnds[i].xz)*vec2(.75,.26);lit+=exp(-dot(q,q))*uStrengths[i];}return min(lit,.9);}
`
  const wood=keep(new THREE.ShaderMaterial({uniforms:common,vertexShader:VERT,fragmentShader:SHARED+`
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);if(dot(n,v)<0.)n=-n;
  float a=atan(vQ.z,vQ.x+.00001),s=vQ.y;float slow=sin(a*4.+s*8.+1.1*sin(s*11.));
  float fold=.5+.5*sin(a*6.+s*8.+slow*.9+.18*sin(vP.z*.23));float grain=.5+.25*sin(a*5.+s*8.+1.8*slow)+.25*sin(a*3.-s*5.+vP.z*.22+sin(vP.y*.18));
  float matte=.66+.24*fold+.10*grain;float key=pow(max(dot(n,normalize(vec3(-.22,.36,-.90))),0.),2.0);
  float grazing=pow(max(0.,1.-abs(dot(n,v))),2.);float nearLight=exp(-abs(vP.y-1.)*.15)*floorLights(vP);
  vec3 dark=mix(vec3(.010,.016,.024),vec3(.033,.032,.040),vTone)*matte;
  vec3 warm=vec3(.18,.114,.061)*key*(.22+.65*uOpen)*(.46+.54*fold);
  vec3 cool=vec3(.014,.028,.042)*grazing*(.42+.18*uBuild);
  float spill=0.;for(int i=0;i<8;i++){vec3 a=uSources[i]-uEnds[i],b=vP-uEnds[i];float k=clamp(dot(a,b)/max(dot(a,a),.001),0.,1.);vec3 q=b-a*k;spill+=exp(-dot(q,q)*.11)*uStrengths[i];}
  vec3 caught=vec3(.075,.045,.022)*min(spill,.7)*(.23+.77*fold)*(.42+.58*key);
  // Restrained cool grazing key from the near left, declining before the middle nave.
  // Broad normal contrast tells the ribs and swollen roots apart; opposite sides stay black.
  float rake=pow(max(dot(n,normalize(vec3(-.72,.40,.47))),0.),1.4), reach=exp(-length(cameraPosition-vP)*.032);
  vec3 rock=vec3(.075,.116,.16)*rake*reach*(.47+.53*fold)*(.68+.20*uOpen);
  gl_FragColor=vec4(atmosphere(dark+warm+cool+caught+rock+vec3(.11,.062,.025)*nearLight),1.);}`}))
  const floorMat=keep(new THREE.ShaderMaterial({uniforms:common,vertexShader:VERT,fragmentShader:SHARED+`
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);float f=pow(max(0.,1.-abs(dot(n,v))),3.);
  float drift=sin(vP.z*1.8+sin(vP.x*1.05)*.7), ripple=.5+.5*sin(vP.x*9.5+vP.z*1.3+drift*1.9);
  float broken=.28+.72*smoothstep(.30,.80,ripple)*(.6+.4*sin(vP.z*.63+vP.x*2.9));
  float hot=floorLights(vP+vec3(.18*drift,0.,0.16*sin(vP.x*5.)));
  vec3 ground=vec3(.009,.018,.024)*(.65+.35*broken)+vec3(.014,.025,.033)*f;
  vec3 reflected=reflect(-v,n);float spec=0.;for(int i=0;i<8;i++){vec2 q=(vP.xz-uEnds[i].xz)*vec2(.45,.115);vec3 incoming=normalize(uSources[i]-vP);spec+=pow(max(0.,dot(reflected,incoming)),18.)*exp(-dot(q,q))*uStrengths[i];}
  ground+=vec3(.16,.104,.052)*hot*broken*(.22+.46*f)+vec3(.32,.22,.11)*min(spec,.66)*broken*(.82+.18*uOpen);
  float mist=1.-exp(-length(cameraPosition-vP)*.016);ground+=vec3(.010,.021,.030)*mist*(1.-hot*.45);
  gl_FragColor=vec4(atmosphere(ground),1.);}`}))
  // Curved, irregular rock floor reaches under the pillars. Its wet reflection has no hard horizon.
  const ground=keep(new THREE.PlaneGeometry(42,185,38,detail>.8?88:56));ground.rotateX(-Math.PI/2);ground.translate(0,-.7,-52)
  const gp=ground.attributes.position
  for(let i=0;i<gp.count;i++){let x=gp.getX(i),z=gp.getZ(i);gp.setY(i,-.45+.0029*x*x+.20*Math.sin(z*.16)+.10*Math.sin(x*.8+z*.13))}
  ground.computeVertexNormals();scene.add(new THREE.Mesh(ground,floorMat))

  // Flared roots, twisted narrow waist, forked crown. Local rib geometry follows the real carved
  // silhouette, so side light picks out ridges rather than stripes painted on a cylinder.
  const trunk=keep(new THREE.CylinderGeometry(.86,1,1,detail>.8?32:24,18,false)),tp=trunk.attributes.position
  for(let i=0;i<tp.count;i++){
    let x=tp.getX(i),y=tp.getY(i),z=tp.getZ(i),a=Math.atan2(z,x),h=y+.5
    const flare=.64+.77*Math.exp(-h*11)+.89*smooth(.64,1,h)
    const ribs=1+.24*Math.cos(a*6+h*6)+.09*Math.sin(a*13-h*11)
    const bend=.30*Math.sin(h*Math.PI)+.22*Math.sin(h*TAU*1.2)
    tp.setXYZ(i,x*flare*ribs+bend,y,z*flare*ribs+.19*Math.sin(h*TAU*1.2))
  }
  trunk.computeVertexNormals()
  function tube(points,r,segments=24,around=9){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),g=keep(new THREE.TubeGeometry(curve,segments,r,around,false)),p=g.attributes.position,c=new THREE.Vector3();for(let i=0;i<=segments;i++){const t=i/segments;curve.getPointAt(t,c);const k=.78+.43*Math.sin(Math.PI*t)+.13*Math.cos(t*TAU*3);for(let j=0;j<=around;j++){const v=i*(around+1)+j;p.setXYZ(v,c.x+(p.getX(v)-c.x)*k,c.y+(p.getY(v)-c.y)*k,c.z+(p.getZ(v)-c.z)*k)}}g.computeVertexNormals();return g}
  const rib=tube([[-5.6,22,0],[-5.1,30,0],[-2.7,38,0],[0,44,0],[2.7,38,0],[5.1,30,0],[5.6,22,0 ]],.66,44,12)
  const crossrib=tube([[-5.6,26,0],[-4.8,32,-3],[-1.9,40,-6],[0,44,-7],[1.9,40,-8],[4.9,32,-12],[5.6,26,-14 ]],.39,30,9)
  const root=tube([[0,.25,0],[.7,.65,.15],[1.7,.26,.44],[3.4,.04,1.1 ]],.45,20,9)
  const sprig=tube([[0,0,0],[.14,.6,-.14],[.40,2.3,-.38],[.83,5.0,-.7 ]],.39,15,8)
  const columns=[],ribs=[],diagonals=[],roots=[],branches=[]
  const add=(list,x,y,z,sx,sy,sz,rot=0)=>list.push([x,y,z,sx,sy,sz,rot])
  const phase=((seed>>>0)%71)*TAU/71
  for(let j=0;j<10;j++){
    const z=-10-j*14+.95*Math.sin(j*1.27+phase), wide=1.18+.15*Math.sin(j*.83+phase)+.08*smooth(1,6,j), high=.99+.12*Math.sin(j*.61+phase)+.15*smooth(2,5,j)
    add(ribs,0,0,z,wide,high,1);if(j<9){add(diagonals,0,0,z,wide,high,1);add(diagonals,0,0,z,-wide,high,1)}
    for(const side of [-1,1]){
      const x=side*(5.6*wide+.21*Math.sin(j*1.9+phase)),r=1.62+.38*Math.sin(j*2.4+side+phase)
      add(columns,x,17.8*high,z,r,36*high,r*(.84+.16*Math.sin(j*.9+side)),.3*Math.sin(j+side))
      for(let k=0;k<4;k++){
        const a=k*TAU/4+phase+j*.4
        add(roots,x,.0,z,1.0+.13*k,.7,1,a)
        add(branches,x,24.2*high,z,2.1*wide,1.7*high,2.1,a)
      }
    }
  }
  const obj=new THREE.Object3D()
  function instances(g,m,entries){const mesh=new THREE.InstancedMesh(g,m,entries.length)
    for(let i=0;i<entries.length;i++){const a=entries[i];obj.position.set(a[0],a[1],a[2]);obj.scale.set(a[3],a[4],a[5]);obj.rotation.set(0,a[6],0);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix)}
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);owned.push(mesh)
  }
  // Negative scales in instancing are not reliable; the crossing arch uses an actual second curve.
  const cross2=tube([[5.6,26,0],[4.8,32,-3],[1.9,40,-6],[0,44,-7],[-1.9,40,-8],[-4.9,32,-12],[-5.6,26,-14 ]],.39,30,9)
  instances(trunk,wood,columns);instances(rib,wood,ribs);instances(crossrib,wood,diagonals.filter(a=>a[3]>0))
  instances(cross2,wood,diagonals.filter(a=>a[3]<0).map(a=>[a[0],a[1],a[2],-a[3],a[4],a[5],a[6]]))
  instances(root,wood,roots);instances(sprig,wood,branches)

  // The distant rose is carved into a high wall of interlacing ribs, never a flat background card.
  const ring=keep(new THREE.TorusGeometry(1,.09,10,36)),rosettes=[]
  const roseY=54,roseZ=-47
  add(rosettes,0,roseY,roseZ,9.6,9.6,9.6)
  for(let j=0;j<8;j++){const a=j*TAU/8;add(rosettes,Math.cos(a)*5.4,roseY+Math.sin(a)*5.4,roseZ,3.4,3.4,3.4)}
  add(rosettes,0,roseY,roseZ,2.75,2.75,2.75);
  const crownStone=keep(new THREE.ShaderMaterial({uniforms:common,vertexShader:VERT,fragmentShader:SHARED+`void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);float rim=pow(clamp(1.-abs(dot(n,v)),0.,1.),2.);float key=max(dot(n,normalize(vec3(-.35,.55,.76))),0.);vec3 c=vec3(.017,.023,.035)+vec3(.30,.19,.083)*key*(.19+.81*uOpen)+vec3(.16,.091,.040)*rim*uOpen;gl_FragColor=vec4(atmosphere(c),1.);}`}));instances(ring,crownStone,rosettes)
  // A massive stone surround makes the rose an actual aperture. Its recessed inner lip and
  // rear source sit behind the tracery; the near shaft starts at the same crown opening.
  const surround=keep(new THREE.RingGeometry(9.35,13.2,56,3));const surroundMesh=new THREE.Mesh(surround,wood);surroundMesh.position.set(0,roseY,roseZ-.7);scene.add(surroundMesh)
  const rearRing=new THREE.Mesh(ring,crownStone);rearRing.position.set(0,roseY,roseZ-1.7);rearRing.scale.setScalar(2.6);scene.add(rearRing)
  const openingMat=keep(new THREE.ShaderMaterial({uniforms:common,vertexShader:`void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform float uOpen;void main(){gl_FragColor=vec4(vec3(3.0,1.9,.87)*(.18+.82*uOpen),1.);}`}));
  const sourceDisc=new THREE.Mesh(keep(new THREE.CylinderGeometry(.85,.85,.32,32)),openingMat);sourceDisc.rotation.x=Math.PI/2;sourceDisc.position.set(-1.0,roseY-1.0,roseZ-2.1);scene.add(sourceDisc)
  for(const side of [-1,1]){const buttress=tube([[side*7.1,29,roseZ+9],[side*8.6,38,roseZ+5],[side*13.0,roseY-2,roseZ],[side*11.4,roseY+6,roseZ]],.68,32,10);scene.add(new THREE.Mesh(buttress,wood))}

  // Smooth cross sections from geometry, not sampled screen blocks. Each shaft has its own
  // start and grounded endpoint. Depth testing puts silhouettes and roots before the light.
  const cone=keep(new THREE.CylinderGeometry(.15,1,1,24,1,true)), axis=new THREE.Vector3(0,1,0), beamRay=new THREE.Vector3()
  const beams=[]
  for(let i=0;i<8;i++){
    const start=new THREE.Vector3(...sources[i]),end=new THREE.Vector3(...ends[i]),uniforms={...common,uSource:{value:start},uPower:{value:0},uSoft:{value:0},uTint:{value:new THREE.Vector3(...(i===0?[1,.72,.43]:i===2?[1,.66,.35]:i===1||i===4?[.91,.77,.47]:[.73,.75,.68]))},uDistance:{value:i===0||i===2?0:1}}
    const mat=keep(new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
      vertexShader:`varying vec3 vP,vN,vView;varying float vAlong;void main(){vAlong=position.y+.5;vP=(modelMatrix*vec4(position,1.)).xyz;vec4 p=viewMatrix*vec4(vP,1.);vView=-p.xyz;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*p;}`,
      fragmentShader:`varying vec3 vP,vN,vView;varying float vAlong;uniform vec3 uSource,uBeing,uTint;uniform float uPower,uSoft,uDistance;
void main(){vec3 view=normalize(vView);float across=abs(dot(normalize(vN),view));
  float taper=smoothstep(.04,mix(.49,.24,uDistance),vAlong)*(1.-smoothstep(.91,1.,vAlong));float d=length(vP-uSource);
  vec3 q=(uBeing-uSource)/vec3(6.,2.9,1.8),ray=(vP-uSource)/vec3(6.,2.9,1.8);
  float t=clamp(dot(q,ray)/max(dot(ray,ray),.001),0.,1.);float shade=1.-.83*(1.-smoothstep(.78,1.25,length(q-ray*t)));
  float profile=pow(across,mix(mix(2.6,2.15,uDistance),4.,uSoft));
  float interior=.79+.21*smoothstep(.13,.83,vAlong);
  float alpha=uPower*taper*profile*shade*interior*(.12+.20/(1.+d*d*.001))*mix(.53,1.02,uDistance)*mix(1.,.20,uSoft);
  gl_FragColor=vec4(uTint,alpha);}`}))
    const m=new THREE.Mesh(cone,mat);beamRay.copy(start).sub(end);const len=beamRay.length();m.position.copy(start).add(end).multiplyScalar(.5)
    m.quaternion.setFromUnitVectors(axis,beamRay.multiplyScalar(1/len));const radius=[2.15,1.05,1.90,.88,1.18,.97,.97,.87][i];m.scale.set(radius,len,radius)
    m.frustumCulled=false;scene.add(m);
    const diffuseUniforms={...uniforms,uSoft:{value:1}},halo=keep(new THREE.ShaderMaterial({uniforms:diffuseUniforms,vertexShader:mat.vertexShader,fragmentShader:mat.fragmentShader,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
    const haze=new THREE.Mesh(cone,halo);haze.position.copy(m.position);haze.quaternion.copy(m.quaternion);haze.scale.set(radius*2.05,len,radius*2.05);haze.frustumCulled=false;scene.add(haze);beams.push({m,haze,uniforms,radius})
  }
  // A long dark body, a crescent fin on each side, swept pectorals and a tapered tail.
  // The shadow is a silhouette against the shafts; its surface never competes with the companion.
  const thing=new THREE.Group(), black=keep(new THREE.MeshBasicMaterial({color:new THREE.Color(.003,.006,.012),side:THREE.DoubleSide}))
  const body=keep(new THREE.SphereGeometry(1,24,16));const hull=new THREE.Mesh(body,black);hull.scale.set(5.5,1.3,1.2);thing.add(hull)
  function fin(points){const g=keep(new THREE.BufferGeometry()),a=[];for(const p of points)a.push(...p)
    g.setAttribute("position",new THREE.Float32BufferAttribute(a,3));const ii=[];for(let i=1;i<points.length-1;i++)ii.push(0,i,i+1);g.setIndex(ii);g.computeVertexNormals();thing.add(new THREE.Mesh(g,black))}
  fin([[1,0,0],[2,.6,0],[-.7,4.1,.18],[-2.9,4.8,-.15],[-4,1,.05],[-3,0,0]])
  fin([[1,0,0],[1,-.6,0],[-1.3,-2.8,.25],[-3.8,-4.2,-.15],[-4.2,-1,.05],[-3,0,0]])
  const tail=tube([[-3.7,0,0],[-6.2,-.12,0],[-9.2,.32,.10],[-11.4,.7,0]],.37,19,10);thing.add(new THREE.Mesh(tail,black))
  fin([[-9.3,.3,0],[-11.5,2,0],[-13.7,2.8,.1],[-12.0,.5,0],[-13.9,-1.3,.1],[-11.7,-.6,0]])
  scene.add(thing);thing.position.copy(common.uBeing.value)
  let open=0,build=0,gather=0,low=0,retained=0,travel=0,drift=phase,pass=19
  const placeEye=()=>{eye.position.set(.22*Math.sin(drift*.18),2.8+open*1.25,18-travel);eye.lookAt(.4,9.0+open*27+build*4,-56);const fov=56+open*4;if(Math.abs(eye.fov-fov)>.02){eye.fov=fov;eye.updateProjectionMatrix()}}
  placeEye()
  const step=({dt,music})=>{
    const after=clamp(music.after??0),prepare=clamp(music.build??0),breath=clamp(music.gather??0)
    retained=Math.max(retained,after*.40)
    open+=(Math.max(after,retained)-open)*(1-Math.exp(-dt*.76));build+=(prepare-build)*(1-Math.exp(-dt*.65))
    gather+=(breath-gather)*(1-Math.exp(-dt*1.8));low+=(clamp(music.low??0)-low)*(1-Math.exp(-dt*2))
    common.uOpen.value=open;common.uBuild.value=build;common.uGather.value=gather;common.uLow.value=low
    travel=Math.min(17,travel+dt*(.23+.30*open));drift+=dt*(.27+.23*open)
    pass+=((-24-12*open+55*(1-build)*(1-open))-pass)*(1-Math.exp(-dt*.38))
    thing.position.set(pass,13+.8*Math.sin(drift*.31),-52);thing.rotation.z=.06*Math.sin(drift*.47);common.uBeing.value.copy(thing.position)
    for(let i=0;i<beams.length;i++){
      const district=smooth(.10+(i%4)*.12,.73+(i%4)*.061,open)
      const strength=i===0?(.53+.15*(1-open)+.12*build+.27*open)*(1-.70*gather):(.025+.98*district)*(1-.40*gather)
      const b=beams[i], radius=b.radius*(i===0?1-.50*gather:1)
      strengths[i]=strength;b.uniforms.uPower.value=strength;b.m.scale.x=radius;b.m.scale.z=radius;b.haze.scale.x=radius*2.05;b.haze.scale.z=radius*2.05
    }
    placeEye()
  }
  return {scene,eye,step,resize(w,h){eye.aspect=w/h;eye.updateProjectionMatrix()},dispose(){for(let i=owned.length-1;i>=0;i--)owned[i].dispose()}}
}
