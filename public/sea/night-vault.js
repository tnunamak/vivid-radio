// A vault grown from small hollow cells, and another, much larger vault beyond it.
// Every cell is real recessed geometry. The aperture opens in successive rings rather
// than dissolving a surface or switching on lights. The layers have existed from frame one.
export const about = {name:"vault", says:"a stone ceiling unflowers overhead, showing that the sky has another ceiling"}
const clamp = x => Math.max(0,Math.min(1,x))
const smooth = (a,b,x) => {const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}

export function create({THREE,seed,width,height,quality={detail:.55}}) {
  const detail=clamp(quality.detail??.55), scene=new THREE.Scene()
  const eye=new THREE.PerspectiveCamera(61,width/height,.1,1500)
  eye.up.set(0,0,-1)
  const PI=Math.PI, TAU=2*PI, owned=[]
  const keep=x=>(owned.push(x),x)
  const common={uOpen:{value:0},uGather:{value:0},uBuild:{value:0},uLow:{value:0},
    uLamp:{value:new THREE.Vector3(0,184,0)},uAim:{value:new THREE.Vector3(0,1,0)},uAspect:{value:width/height}}
  const sky=keep(new THREE.ShaderMaterial({uniforms:common,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v; void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;uniform float uOpen,uAspect;
void main(){vec2 p=v*vec2(uAspect,1.),q=p-vec2(.13,.42);
  float r=length(q), veil=exp(-dot(q*vec2(1.8,1.15),q*vec2(1.8,1.15))*1.8);
  vec3 ink=vec3(.003,.008,.024),c=ink+vec3(.021,.036,.076)*veil*(.30+.70*uOpen);
  float corona=exp(-r*r*46.), sun=1.-smoothstep(.037,.048,r);
  float bloom=exp(-r*r*195.); c+=vec3(.32,.17,.065)*corona*(.12+.65*uOpen)+vec3(.64,.32,.105)*bloom*.45+vec3(4.2,2.7,1.32)*sun;
  gl_FragColor=vec4(c,1.);}`}))
  const backdrop=new THREE.Mesh(keep(new THREE.PlaneGeometry(2,2)),sky)
  backdrop.frustumCulled=false;backdrop.renderOrder=-1000;scene.add(backdrop)

  // Cup profiles: a deep bowl; a steep scalloped throat; a rounded narrow lip. An angular
  // modulation becomes smoother towards the deep centre. There are no cards or empty holes.
  const P=[], I=[], around=18, rings=[
    [0,.91],[.29,.83],[.66,.53],[.88,.13],[1,-.05],[1.074,.024]]
  for(let j=0;j<rings.length;j++){
    const [r,y]=rings[j]
    for(let i=0;i<=around;i++){
      const a=i*TAU/around, scallop=1+(.20*Math.cos(a*6)+.025*Math.cos(a*3))*smooth(.25,1,r)
      P.push(r*scallop*Math.cos(a),y,r*scallop*Math.sin(a))
    }
  }
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<around;i++){
    const a=j*(around+1)+i,b=a+around+1;I.push(a,a+1,b,a+1,b+1,b)
  }
  const cup=keep(new THREE.BufferGeometry());cup.setAttribute("position",new THREE.Float32BufferAttribute(P,3));cup.setIndex(I);cup.computeVertexNormals()
  // Average seam normals, including the duplicated crown vertex. The geometry stays curved
  // even in a near view of one cell; the dark throat comes from its depth, not a hard line.
  const pn=cup.attributes.normal
  for(let j=0;j<rings.length;j++){
    const a=j*(around+1), b=a+around
    let nx=pn.getX(a)+pn.getX(b),ny=pn.getY(a)+pn.getY(b),nz=pn.getZ(a)+pn.getZ(b),l=Math.hypot(nx,ny,nz)||1
    pn.setXYZ(a,nx/l,ny/l,nz/l);pn.setXYZ(b,nx/l,ny/l,nz/l)
  }
  for(let i=0;i<=around;i++)pn.setXYZ(i,0,1,0)
  pn.needsUpdate=true

  const vert=`varying vec3 vP,vN,vQ;varying float vCell,vOrder;
uniform float uSlide,uLift;
void main(){
  vec4 q=instanceMatrix*vec4(position,1.);vQ=position;
  vec3 at=instanceMatrix[3].xyz;vec2 radial=at.xz/max(length(at.xz),.001);
  q.xz+=radial*uSlide;q.y+=uLift;
  vec3 a=instanceMatrix[0].xyz,b=instanceMatrix[1].xyz,c=instanceMatrix[2].xyz;
  vec3 nn=a*normal.x/max(dot(a,a),.0001)+b*normal.y/max(dot(b,b),.0001)+c*normal.z/max(dot(c,c),.0001);
  vN=normalize(mat3(modelMatrix)*nn);vP=(modelMatrix*q).xyz;
  vCell=fract(sin(dot(at.xz,vec2(.1127,.1931)))*189.31);vOrder=.5+.5*cos(atan(at.x,at.z)*12.);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
  const frag=`varying vec3 vP,vN,vQ;varying float vCell,vOrder;
uniform vec3 uLamp,uAim;uniform float uOpen,uGather,uBuild,uLow,uLayer,uBand;
void main(){
  vec3 V=normalize(cameraPosition-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;
  float r=length(vQ.xz), depth=clamp(vQ.y/.91,0.,1.);
  vec3 ray=vP-uLamp;float d=length(ray);vec3 direction=ray/max(d,.001);
  float cone=mix(.048,.006,uGather),angle=1.-dot(direction,uAim);
  float spot=1.-smoothstep(cone*.06,cone,angle);
  float fall=1./(1.+d*d*.000038);
  // Light is strongest on the shallow, curved wall facing the one source. Deep concavity
  // has a soft, continuous contact shadow, even when the broad skylight has reached it.
  float hit=.35+.65*max(dot(N,-direction),0.);
  float contact=mix(1.,.19,depth)*(.62+.38*smoothstep(.12,.82,r));
  float lip=smoothstep(.83,.96,r)*(1.-smoothstep(1.04,1.13,r));
  float pearl=smoothstep(.16,.72,r)*(1.-smoothstep(.79,1.02,r));
  float glancing=pow(clamp(1.-abs(dot(N,V)),0.,1.),2.);
  vec3 slate=mix(vec3(.017,.022,.037),vec3(.025,.038,.060),uLayer), ivory=mix(vec3(.72,.62,.46),vec3(.42,.53,.67),uLayer), gold=vec3(.64,.34,.105);
  vec3 stone=mix(ivory,vec3(.52,.57,.62),pearl*.34);
  float ordered=smoothstep(.83,.99,vOrder)*.55+uBand*.45;
  float line=smoothstep(.89,.92,r)*(1.-smoothstep(.96,.99,r));
  stone=mix(stone,gold,clamp(lip*.42+line*ordered*.67,0.,1.));stone*=.92+.08*vCell;
  float layerLight=mix(1.,.30+.34*uOpen,uLayer);
  float key=max(dot(N,normalize(vec3(.47,-.79,-.37))),0.);
  float broad=(.083+.055*uBuild+.25*uOpen)*(.18+.82*key*key);
  vec3 col=slate*contact+stone*contact*(broad+spot*fall*hit*(1.24+.16*uLow))*layerLight;
  col+=vec3(.18,.095,.027)*lip*(spot*fall*.70+.035*uOpen)*contact;
  col+=vec3(.045,.063,.10)*glancing*pearl*(.012+.08*uOpen)*layerLight;
  float fog=1.-exp(-length(cameraPosition-vP)*.00070);
  col=mix(col,vec3(.011,.018,.039)+vec3(.021,.020,.029)*uOpen,fog*.43);
  gl_FragColor=vec4(col,1.);
}`
  const polar=new THREE.Vector3(),tangent=new THREE.Vector3(),cross=new THREE.Vector3(),basis=new THREE.Matrix4()
  const obj=new THREE.Object3D(), all=[]
  let seedPhase=((seed>>>0)%311)*TAU/311
  // Rings are individual instanced batches. uSlide displaces the centre only, not
  // the cup: the opening is real negative space. The outer vault has never been absent.
  function dome(R,number,layer){
    const begin=layer?.035:.105,end=layer?.79:1.39,step=(end-begin)/number
    for(let j=0;j<number;j++){
      const theta=begin+(j+.5)*step, radial=R*Math.sin(theta), y=R*Math.cos(theta)
      const count=Math.max(7,Math.round(TAU*Math.sin(theta)/(step*1.02)))
      const side=R*step*.54, sizeX=radial*Math.sin(PI/count)*1.12
      const uniforms={...common,uLayer:{value:layer},uBand:{value:j%4===1?1:0},uSlide:{value:0},uLift:{value:0}}
      const mat=keep(new THREE.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:frag,side:THREE.DoubleSide}))
      const mesh=new THREE.InstancedMesh(cup,mat,count)
      for(let k=0;k<count;k++){
        const phi=(k+(j%2)*.5)*TAU/count+seedPhase+layer*.2
        polar.set(Math.sin(theta)*Math.sin(phi),Math.cos(theta),Math.sin(theta)*Math.cos(phi))
        tangent.set(Math.cos(phi),0,-Math.sin(phi));cross.crossVectors(tangent,polar).normalize()
        basis.makeBasis(tangent,polar,cross);obj.quaternion.setFromRotationMatrix(basis)
        obj.position.set(radial*Math.sin(phi),y,radial*Math.cos(phi));obj.scale.set(sizeX,side*1.17,side);obj.updateMatrix();mesh.setMatrixAt(k,obj.matrix)
      }
      mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;scene.add(mesh);owned.push(mesh)
      all.push({mesh,uniforms,radial,j,number,layer})
    }
  }
  dome(208,12+Math.floor(detail*4),0)
  dome(432,12+Math.floor(detail*1.9),1)

  // One faint tapered shaft connects the crown source to its travelling patch. The transparent
  // surface is softly edged, so it reads as a passage of light, not a solid cone.
  const shaftMaterial=keep(new THREE.ShaderMaterial({uniforms:common,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
    vertexShader:`varying float vAlong;varying vec3 vN,vV;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vAlong=position.y+.5;vN=normalize(normalMatrix*normal);vV=-p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying float vAlong;varying vec3 vN,vV;uniform float uGather;
void main(){float edge=abs(dot(normalize(vN),normalize(vV)));float fade=smoothstep(.02,.21,vAlong)*(1.-smoothstep(.78,1.,vAlong));
  gl_FragColor=vec4(.45,.28,.12,fade*edge*(.058+.035*uGather));}`}))
  const shaft=new THREE.Mesh(keep(new THREE.CylinderGeometry(1,.055,1,14,1,true)),shaftMaterial)
  shaft.frustumCulled=false;scene.add(shaft)
  const beamAxis=new THREE.Vector3(0,1,0),beamRay=new THREE.Vector3()
  let open=0, farther=0, retained=0, breath=0, build=0, low=0,phase=seedPhase, drift=0
  const aimPoint=new THREE.Vector3(),look=()=>{
    eye.position.set(Math.sin(drift*.11)*6,-154+open*46+build*8,3+Math.cos(drift*.085)*3)
    // Look a little beyond the opening so it stands above and to one side of the companion.
    eye.lookAt(-11+Math.sin(drift*.08)*3,225,27-open*6)
  }
  const illuminate=()=>{
    const theta=.29+.065*Math.sin(phase*.61)+.055*open, phi=PI+.28*Math.sin(phase*.79)
    aimPoint.set(208*Math.sin(theta)*Math.sin(phi),208*Math.cos(theta),208*Math.sin(theta)*Math.cos(phi))
    beamRay.copy(aimPoint).sub(common.uLamp.value);const length=beamRay.length();beamRay.multiplyScalar(1/Math.max(length,.001));common.uAim.value.copy(beamRay)
    shaft.position.copy(aimPoint).add(common.uLamp.value).multiplyScalar(.5);shaft.quaternion.setFromUnitVectors(beamAxis,beamRay)
    const width=length*(.115-.077*breath);shaft.scale.set(width,length,width)
  }
  look();illuminate()
  return {scene,eye,
    step({dt,music}){
      const after=clamp(music.after??0),gather=clamp(music.gather??0),prepare=clamp(music.build??0),bass=clamp(music.low??0)
      retained=Math.max(retained,after*.52)
      open+=(Math.max(after,retained)-open)*(1-Math.exp(-dt*.68))
      farther+=(smooth(.48,.94,open)-farther)*(1-Math.exp(-dt*.82))
      breath+=(gather-breath)*(1-Math.exp(-dt*1.7));build+=(prepare-build)*(1-Math.exp(-dt*.9))
      low+=(bass-low)*(1-Math.exp(-dt*2));phase+=dt*(.18+.45*clamp(music.air??0))*(1-.68*breath);drift+=dt*(.2+.28*open)
      common.uOpen.value=open;common.uGather.value=breath;common.uBuild.value=build;common.uLow.value=low
      for(let i=0;i<all.length;i++){
        const r=all[i],f=r.j/(r.number-1),force=r.layer?farther:open
        // A wave of force takes longer to get to the outer rings. Every cup maintains its size.
        // The ring groups slide apart like a mechanical iris on separate tracks. The
        // common translation makes a genuinely wide opening; the extra track spacing
        // leaves gaps of many cell widths, exposing the distant vault rather than more lip detail.
        const petal=smooth((1-f)*.10,.78+(1-f)*.16,force)
        const block=Math.floor(r.j/(r.layer?4:3))
        const track=smooth(.12,.90,force)
        r.uniforms.uSlide.value=petal*(r.layer?106+r.radial*.20:95+r.radial*.20)+track*block*(r.layer?28:25)
        r.uniforms.uLift.value=-petal*(r.layer?9:17)-track*block*(r.layer?8:15)
        r.mesh.rotation.y=petal*(.08+.26*f)*(block%2?1:-1)
      }
      look();illuminate()
    },
    resize(w,h){eye.aspect=w/h;eye.updateProjectionMatrix();common.uAspect.value=w/h},
    dispose(){for(let i=owned.length-1;i>=0;i--)owned[i].dispose()}
  }
}
