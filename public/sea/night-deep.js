// A city grown sideways from the walls of a bottomless place.
// Warm rooms, wet stone, gardens and moving lamps are the ruler of the gulf.
export const about = {name:"deep", says:"at the end of an old stone rail, a city wakes out of kilometres of night"}

const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
export function create({THREE,seed,width,height,quality={detail:.55}}){
  const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(55,width/height,.065,6800)
  const detail=clamp(quality.detail??.55)
  let s=(seed|0)^0x2bb8c5b7
  const random=()=>{s=s+0x6D2B79F5|0;let k=Math.imul(s^s>>>15,s|1);k=k+Math.imul(k^k>>>7,k|61)^k;return((k^k>>>14)>>>0)/4294967296}
  const between=(a,b)=>a+(b-a)*random(),PI=Math.PI
  const own={uTide:{value:0},uLow:{value:0},uAspect:{value:width/height}}
  const owned=[],keep=o=>(owned.push(o),o)
  const skyMat=keep(new THREE.ShaderMaterial({uniforms:own,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;uniform float uAspect;
void main(){
  vec2 p=v*vec2(uAspect,1.);
  float well=exp(-dot(p*vec2(1.8,1.35),p*vec2(1.8,1.35)));
  vec3 c=vec3(.003,.007,.017)+vec3(.012,.022,.041)*well;
  float shaft=exp(-abs(p.x+.30)*3.1)*smoothstep(-.8,.9,p.y);
  c+=vec3(.010,.018,.028)*shaft;
  gl_FragColor=vec4(c,1.);
}`}))
  const sky=new THREE.Mesh(keep(new THREE.PlaneGeometry(2,2)),skyMat)
  sky.frustumCulled=false;sky.renderOrder=-1000;scene.add(sky)
  const vert=`varying vec3 vP,vQ,vN,vDims;varying float vTone;
void main(){
  vec4 q=instanceMatrix*vec4(position,1.);vQ=position;
  vec3 a=instanceMatrix[0].xyz,b=instanceMatrix[1].xyz,c=instanceMatrix[2].xyz;
  vDims=vec3(length(a),length(b),length(c));
  vec3 nn=a*normal.x/max(dot(a,a),.0001)+b*normal.y/max(dot(b,b),.0001)+c*normal.z/max(dot(c,c),.0001);
  vP=(modelMatrix*q).xyz;vN=normalize(mat3(modelMatrix)*nn);
  vTone=fract(sin(dot(instanceMatrix[3].xyz,vec3(.137,.069,.179)))*173.37);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
  const material=frag=>keep(new THREE.ShaderMaterial({uniforms:own,vertexShader:vert,fragmentShader:frag,toneMapped:false}))
  const common=`varying vec3 vP,vQ,vN,vDims;varying float vTone;
uniform float uTide,uLow;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 air(vec3 col){
  float d=length(vP-cameraPosition);
  float f=1.-exp(-d*.00108);
  vec3 mist=mix(vec3(.012,.018,.029),vec3(.034,.051,.085),smoothstep(240.,2850.,d));
  mist+=vec3(.006,.001,.004)*exp(-abs(d-650.)*.004);
  return mix(col,mist,f*.95);
}
float topLight(){
  vec3 n=normalize(vN),l=normalize(vec3(-.37,.88,.23));
  return .31+.69*max(dot(n,l),0.);
}
float lip(){
  vec3 n=normalize(vN);
  float grazing=1.-abs(dot(n,normalize(cameraPosition-vP)));
  return pow(max(grazing,0.),2.6);
}
float wake(){
  // A tide rises in world height, not camera distance. It starts well
  // below the balcony and continues past eye level.
  float h=clamp((vP.y+810.)/980.,0.,1.);
  return smoothstep(h-.065,h+.075,uTide);
}
float lantern(){
  vec3 q=vP-vec3(.65,1.12,.53);
  float d=dot(q,q);
  return exp(-d*2.2)/(1.+d*3.8);
}
vec3 stone(){
  // A few broad strata, then the fine veins. Darker than the distant air.
  float bands=.93+.07*sin(vP.y*.12+sin(vP.x*.08+vTone*4.)*1.4+sin(vP.z*.05));
  float cracks=pow(max(0.,sin(vP.y*.31+vP.z*.17+sin(vP.x*.22+vTone*9.))),22.)*.38;
  vec3 base=mix(vec3(.023,.028,.039),vec3(.068,.066,.078),vTone);
  return base*topLight()*bands*(1.-cracks*.17)+vec3(.068,.035,.012)*lantern()+vec3(.017,.029,.046)*lip()*(.42+.58*topLight());
}
`
  const faceMat=material(common+`
void main(){
  float az=atan(vQ.z,vQ.x)/6.2831853+.5;
  float floors=clamp(floor(vDims.y/6.1),3.,190.);
  float columns=clamp(floor(vDims.x*1.10),3.,200.);
  vec2 tile=vec2(az*columns,(vQ.y+.5)*floors);
  vec2 id=floor(tile),f=fract(tile);
  vec2 block=floor(id/vec2(4.,3.));
  float district=hash(block+vTone*53.);
  float neighbourhood=hash(block+vec2(15.,8.)+vTone*17.);
  float dwelling=hash(id+vTone*89.);
  float kind=hash(id+vec2(7.,13.));
  float lit=wake();
  // Most rooms remain dark, even as the tide passes. Cluster at district
  // scale, then vary width, height and offset independently within it.
  float cluster=smoothstep(.64,.81,district);
  float windowLit=cluster*smoothstep(.80-.16*lit-neighbourhood*.055,.91-.12*lit,dwelling);
  windowLit*=.26+.74*lit;
  float windowScale=hash(id+vec2(8.,33.));
  float halfW=mix(.045,.25,windowScale*windowScale);
  float halfH=mix(.065,.31,hash(id+vec2(24.,9.)));
  halfH*=.7+.30*neighbourhood;
  vec2 center=vec2(.42+.14*hash(id+vec2(11.,4.)),.37+.15*kind);
  vec2 d=abs(f-center);
  float aa=max(.008,max(fwidth(tile.x),fwidth(tile.y))*.40);
  float window=(1.-smoothstep(halfW-aa,halfW+aa,d.x))*(1.-smoothstep(halfH-aa,halfH+aa,d.y));
  float fine=1.-smoothstep(.20,.9,aa);
  // A subpixel window is faint dust, not a glowing band over the building.
  float small=4.*halfW*halfH;
  float dust=small*(.085+.17*smoothstep(.94,.99,neighbourhood));
  window=mix(dust,window,fine)*windowLit;
  float strength=.27+.73*pow(hash(id+vec2(2.,37.)),1.7);
  window*=strength*(.58+.42*neighbourhood);
  window*=1.-smoothstep(.52,.76,abs(vN.y));
  vec3 amber=mix(vec3(.36,.13,.041),vec3(2.1,.76,.21),lit);
  vec3 cool=mix(vec3(.12,.19,.28),vec3(.53,.77,1.26),lit);
  vec3 lamp=mix(amber,cool,smoothstep(.84,.95,kind));
  vec3 col=stone()+lamp*window;
  gl_FragColor=vec4(air(col),1.);
}`)
  const stoneMat=material(common+`
void main(){
  vec3 col=stone();
  float reach=lantern();
  // Wet ridges have a narrow view-dependent gloss under the single lamp.
  vec3 n=normalize(vN),eyeDir=normalize(cameraPosition-vP);
  vec3 L=normalize(vec3(.65,1.12,.53)-vP+vec3(.001));
  float wet=pow(max(dot(n,normalize(L+eyeDir)),0.),34.);
  col+=vec3(.13,.066,.022)*reach*(.16+.84*wet);
  gl_FragColor=vec4(air(col),1.);
}`)
  const terraceMat=material(common+`
void main(){
  vec3 col=stone();
  vec3 n=normalize(vN);
  float facet=smoothstep(.34,.86,n.y);
  float selected=smoothstep(.28,.78,vTone);
  // Cool overhead light catches only projecting stone, not wall fields.
  float relief=facet*selected*(.66+.34*wake());
  col+=vec3(.021,.035,.052)*relief;
  col+=vec3(.009,.014,.024)*lip()*selected*.35;
  gl_FragColor=vec4(air(col),1.);
}`)
  const railMat=material(common+`
float grain(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
void main(){
  vec3 n=normalize(vN),toEye=normalize(cameraPosition-vP);
  vec3 toLamp=vec3(.65,1.12,.53)-vP;
  vec3 L=normalize(toLamp+vec3(.0001));
  float mineral=grain(vP.xz*6.+vP.y*vec2(4.,2.))*.72+grain(vP.xz*33.+vP.y*13.)*.28;
  float streak=grain(vec2(vP.x*.9,vP.y*12.+vP.z*2.));
  vec3 rock=mix(vec3(.012,.018,.025),vec3(.075,.069,.060),mineral)*(.72+.28*streak);
  float warm=lantern()*max(0.,dot(n,L)*.75+.25);
  float damp=pow(max(dot(n,normalize(L+toEye)),0.),23.)*mineral;
  float mossField=grain(vec2(vP.x*5.3,vP.z*13.+vP.y*2.4))* .74+grain(vP.xz*21.+vP.y*7.)*.26;
  float moss=smoothstep(.54,.78,mossField)*smoothstep(.15,.78,n.y);
  rock=mix(rock,vec3(.020,.047,.031)*(.55+.45*mineral),moss*.76);
  vec3 col=rock*topLight()+rock*warm*.50+vec3(.17,.081,.026)*warm*(.60+.40*damp);
  col+=vec3(.008,.017,.010)*moss*damp;
  col+=vec3(.007,.015,.024)*lip();
  gl_FragColor=vec4(air(col),1.);
}`)
  const plantMat=material(common+`
void main(){
  vec3 col=mix(vec3(.009,.018,.016),vec3(.016,.031,.027),vTone)*topLight();
  col+=vec3(.015,.026,.017)*lantern()+vec3(.003,.008,.010)*lip();
  gl_FragColor=vec4(air(col),1.);
}`)
  const lampMat=material(common+`
void main(){
  float nearLamp=1.-smoothstep(2.,4.,length(vP-vec3(.65,1.12,.53)));
  float on=max(nearLamp,.18+.82*wake());
  vec3 col=mix(vec3(.38,.16,.039),vec3(1.85,.77,.24),on);
  gl_FragColor=vec4(air(col),1.);
}`)
  const trafficMat=material(common+`
void main(){
  float d=length(vP-cameraPosition);
  float on=.20+.80*wake();
  vec3 col=vec3(2.7,.98,.24)*on;
  col*=1.+smoothstep(140.,850.,d)*.30;
  gl_FragColor=vec4(air(col),1.);
}`)
  // A cut stone cross section. Uneven facets, an offset crown, ledges and
  // shoulders. This is architecture, not a column decorated with texture.
  function rockGeometry(){
    const P=[],I=[],sides=8,rr=[.97,1.06,.94,1.03,.96,1.08,.98,1.02]
    const rings=[[-.50,1.0,-.05],[-.29,.96,-.03],[.08,.91,.01],[.31,.85,-.01],[.50,.78,-.04]]
    for(const [y,r,shift] of rings)for(let j=0;j<sides;j++){
      const a=(j+.5)*2*PI/sides
      P.push(Math.cos(a)*r*rr[j]+shift,y,Math.sin(a)*r*rr[j])
    }
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<sides;j++){
      const a=i*sides+j,b=i*sides+(j+1)%sides,c=a+sides,d=b+sides
      I.push(a,c,b,b,c,d)
    }
    // End caps are rarely visible but are real opaque surfaces.
    for(let j=1;j<sides-1;j++){
      I.push(0,j,j+1)
      const k=(rings.length-1)*sides
      I.push(k,k+j+1,k+j)
    }
    const g=new THREE.BufferGeometry()
    g.setAttribute("position",new THREE.Float32BufferAttribute(P,3));g.setIndex(I)
    g.computeVertexNormals()
    return keep(g)
  }
  const body=rockGeometry(),box=keep(new THREE.BoxGeometry(1,1,1)),
    shelf=keep(new THREE.CylinderGeometry(.92,1,1,8,1)),
    arch=keep(new THREE.TorusGeometry(1,.10,5,10,PI)),
    rod=keep(new THREE.CylinderGeometry(.55,1,1,7,1)),
    leaf=keep(new THREE.IcosahedronGeometry(1,0)),
    bead=keep(new THREE.IcosahedronGeometry(1,0))
  // A bevelled, rounded stone section, with a real lip that catches light.
  const railShape=new THREE.Shape()
  railShape.moveTo(-.40,-.40);railShape.lineTo(.40,-.40);railShape.lineTo(.40,.40)
  railShape.lineTo(-.40,.40);railShape.closePath()
  const railSection=keep(new THREE.ExtrudeGeometry(railShape,{depth:.80,bevelEnabled:true,bevelThickness:.10,bevelSize:.10,bevelSegments:3,steps:1}))
  railSection.center();railSection.rotateY(Math.PI*.5);railSection.computeVertexNormals()
  const bodies=[],slabs=[],ledges=[],arches=[],pillars=[],plants=[],lamps=[],moving=[],rail=[],railPosts=[],vines=[],bridgeSignals=[]
  const add=(list,x,y,z,sx,sy,sz,yaw=0,roll=0,pitch=0)=>list.push([x,y,z,sx,sy,sz,yaw,roll,pitch])
  function tower(x,z,r,h,top,full){
    const yaw=between(-PI,PI),stages=full?3:2
    for(let k=0;k<stages;k++){
      const hh=h/stages,yy=top-(k+.5)*hh,rr=r*(.72+.19*k)
      const dx=between(-.24,.24)*r,dz=between(-.19,.20)*r
      add(bodies,x+dx,yy,z+dz,rr,hh*1.045,rr*.79,yaw+k*.13)
      add(ledges,x+dx,yy+hh*.49,z+dz,rr*1.34,Math.max(.85,r*.14),rr*1.08,yaw)
      // Buttresses project far enough to catch the weak overhead light.
      for(let j=0;j<(full?3:1);j++){
        const a=yaw+j*2.25+between(-.18,.18)
        const bx=x+dx+Math.sin(a)*rr*.75,bz=z+dz+Math.cos(a)*rr*.72
        add(pillars,bx,yy+hh*.10,bz,rr*.28,hh*.71,rr*.20,a,.05)
        if(full){
          const ly=yy+hh*.30
          add(slabs,bx,ly,bz,rr*.92,rr*.11,rr*.55,a)
          add(arches,bx,ly-rr*.35,bz,rr*.42,rr*.41,rr*.28,a)
          if(random()<.68){
            add(plants,bx+.3,ly+.15,bz,rr*.22,rr*.20,rr*.23,a)
            add(pillars,bx,ly-rr*.43,bz+.2,rr*.045,rr*.87,rr*.04,a,between(-.12,.12))
          }
          // A small broken staircase, rather than every terrace being identical.
          if(j===1&&k===0)for(let stair=0;stair<5;stair++)
            add(slabs,bx+Math.sin(a)*stair*rr*.08,ly-stair*rr*.055,bz+Math.cos(a)*stair*rr*.08,rr*.24,rr*.05,rr*.35,a)
        }
      }
    }
    // Two inhabitable ledges at human-readable levels. They are offset
    // from the repeated tier geometry and shelter dark hanging root curtains.
    if(full){
      for(let f=0;f<2;f++){
        const yy=-8.-f*(r*4.4+12.)+between(-7.,5.);
        if(yy<top-h+3.||yy>top-4.)continue
        const a=yaw+between(-.6,.8),cx=x+Math.sin(a)*r*.59,cz=z+Math.cos(a)*r*.64
        add(slabs,cx,yy,cz,r*1.65,r*.10,r*.72,a)
        add(ledges,cx,yy-.22,cz,r*.83,r*.075,r*.42,a)
        for(let j=0;j<3;j++){
          const px=cx+(j-1)*r*.32,pz=cz+r*.10
          add(plants,px,yy+.15,pz,r*.12,r*.10,r*.13,a)
          add(pillars,px,yy-r*.27,pz,r*.026,r*(.52+j*.11),r*.024,a,between(-.22,.22))
        }
        add(arches,cx,yy-r*.28,cz,r*.59,r*.48,r*.28,a)
      }
    }
  }
  // Edge of the near gallery: most of the old floor is already behind us.
  add(slabs,0,-.72,4.4,12,1.2,7.2)
  add(ledges,0,-.65,.56,6.0,.48,.66)
  add(rail,0,.68,.58,12.5,.25,.43);add(rail,0,.04,.60,12.5,.18,.36)
  add(rail,0,.55,.61,12.5,.085,.48);add(rail,0,.79,.58,12.5,.080,.34)
  for(let j=-8;j<=8;j++){
    const x=j*.72
    add(railPosts,x,.29,.62,.13,.75,.14,0,between(-.05,.05))
    if(j<8)add(arches,x+.36,.07,.61,.34,.48,.29,0)
    if(j%3===0)add(railPosts,x,.81,.60,.19,.11,.22,0)
    if(random()<.36){
      for(let k=0;k<3;k++){
        const yy=.67-k*.14
        const xx=x+.10+.035*Math.sin(k*1.7+j)
        add(vines,xx,yy,.82,.010,.15,.009,0,.24*Math.sin(k+j))
        if((k+j)%2===0)add(vines,xx+.023,yy,.83,.025,.045,.008,0,.7)
      }
    }
  }
  // Exactly one lantern: bronze frame around a small, sheltered flame.
  add(railPosts,.65,.90,.53,.067,.20,.067)
  add(railPosts,.65,1.03,.53,.10,.06,.10)
  add(lamps,.65,1.12,.53,.055,.074,.055)
  add(railPosts,.65,1.22,.53,.115,.06,.115)
  for(const dx of [-.074,.074])add(railPosts,.65+dx,1.12,.53,.014,.19,.014)
  for(let i=0;i<5;i++){
    const x=between(-.8,1.9)
    add(vines,x,.73,.82,.010,.10,.009,0,.8)
  }

  // Explicitly separated strata: three close walls, a middle crescent,
  // two deep chambers, and a far face whose bounds exceed the lens.
  tower(-17,-42,8.2,245,80,true);tower(18,-55,9.8,280,100,true)
  tower(-39,-88,14,405,150,true);tower(42,-108,15,460,172,true)
  const strata=[[-150,7,29,12,220],[-270,8,45,20,350],[-485,9,68,32,530],[-820,10,108,54,730],[-1450,10,188,84,1050],[-2750,9,370,155,2400]]
  for(let row=0;row<strata.length;row++){
    const [z,count,spacing,r0,h0]=strata[row]
    for(let j=0;j<count;j++){
      const center=j-(count-1)*.5
      // Keep a dark central gulf through the near and middle strata.
      if(row<3&&Math.abs(center)<.91)continue
      const x=center*spacing+between(-spacing*.17,spacing*.17)
      const top=((-z)*between(.82,1.03))+between(-18,35)
      const h=top+h0*between(.92,1.60)
      tower(x,z+between(-spacing*.29,spacing*.29),r0*between(.74,1.28),h,top,row<2)
    }
  }
  // Bridge spans carry a few real moving lights, tiny enough to supply
  // the viewer with a ruler at several depths. Each has piers and arches.
  for(let i=0;i<7;i++){
    const z=-107-i*i*27,y=-43-i*48,w=34+i*26
    add(slabs,0,y,z,w,1.0+i*.30,2.7+i*.34)
    const spans=3+(i%2)
    for(let j=0;j<spans;j++){
      const x=(j+.5-spans*.5)*w/spans
      add(arches,x,y-3.1-i*.9,z,w/spans*.49,6.5+i*2.1,2.1+i*.15,0)
      if(j<spans-1)add(pillars,x+w/spans*.5,y-16-i*3,z,1.2+i*.15,28+i*7,1.3+i*.14)
    }
    if(i===2){
      for(let j=0;j<3;j++)add(bridgeSignals,-w*.22+j*.85,y+1.05,z+.3,.31+j*.035,.27,.26)
    }
    moving.push({z,y:y+.8+i*.12,w,offset:random(),speed:.017+i*.001,size:.28+i*.135})
    if(i%2===0)moving.push({z:z+.55,y:y+1,w,offset:random(),speed:-.020,size:.23+i*.12})
  }

  const transform=new THREE.Object3D()
  function instanced(g,mat,entries){
    if(!entries.length)return null
    const mesh=new THREE.InstancedMesh(g,mat,entries.length)
    for(let i=0;i<entries.length;i++){
      const p=entries[i]
      transform.position.set(p[0],p[1],p[2]);transform.scale.set(p[3],p[4],p[5])
      transform.rotation.set(p[8],p[6],p[7]);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere()
    scene.add(mesh);owned.push(mesh);return mesh
  }
  instanced(body,faceMat,bodies);instanced(box,stoneMat,slabs)
  instanced(shelf,terraceMat,ledges);instanced(arch,terraceMat,arches)
  instanced(rod,stoneMat,pillars);instanced(leaf,plantMat,plants);instanced(bead,lampMat,lamps)
  instanced(railSection,railMat,rail);instanced(railSection,railMat,railPosts);instanced(rod,plantMat,vines);instanced(bead,trafficMat,bridgeSignals)
  const traffic=new THREE.InstancedMesh(bead,trafficMat,moving.length)
  traffic.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  traffic.frustumCulled=false;scene.add(traffic);owned.push(traffic)
  let tide=0,travel=0,drift=0,low=0,settling=0
  const updateTraffic=()=>{
    for(let i=0;i<moving.length;i++){
      const b=moving[i],t=drift*b.speed+b.offset
      // Continuous shuttle: no wrap/teleport at bridge ends.
      const q=.5-.5*Math.cos(t*2*PI)
      transform.position.set((q-.5)*b.w,b.y,b.z)
      transform.scale.set(b.size,b.size,b.size*1.2)
      transform.rotation.set(0,0,0);transform.updateMatrix();traffic.setMatrixAt(i,transform.matrix)
    }
    traffic.instanceMatrix.needsUpdate=true
  }
  const updateEye=()=>{
    const glide=smooth(travel),lean=Math.sin(glide*PI)
    // At first the rail is only a sliver at the bottom. Then we clear it
    // and look down before rising toward the impossible far upper wall.
    eye.position.set(.13*Math.sin(drift*.13),2.15+glide*3.4,3.2-glide*23.)
    eye.lookAt(.15*Math.sin(drift*.09),-11.-lean*132.+glide*44.,-148.-glide*12.)
    eye.updateMatrixWorld()
  }
  updateEye();updateTraffic()
  return{scene,eye,
    step({dt,music:m}){
      dt=Number.isFinite(dt)?Math.max(0,Math.min(.05,dt)):0
      const after=clamp(m.after??0),release=clamp(m.release??0)
      const on=Math.max(after,release)
      if(on>.12){tide=clamp(tide+dt/6);settling=0}
      else{settling=Math.min(10,settling+dt);if(settling>3&&tide>.67)tide=Math.max(.67,tide-dt*.035)}
      // Never spring back to the balcony. A newly learned space persists.
      if(on>.12)travel=clamp(travel+dt/6.8)
      low+=(clamp(m.low??0)-low)*(1-Math.exp(-dt*1.8))
      drift+=dt
      own.uTide.value=tide;own.uLow.value=low
      updateEye();updateTraffic()
    },
    resize(w,h){eye.aspect=w/h;eye.updateProjectionMatrix();own.uAspect.value=w/h},
    dispose(){for(let i=owned.length-1;i>=0;i--)owned[i].dispose()}
  }
}
