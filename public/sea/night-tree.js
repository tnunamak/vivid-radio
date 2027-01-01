// An old tree, and a much larger pattern that can only be seen after the light reaches its leaves.
export const about={name:'tree',says:'sap climbs an immense tree until its leaves rise and become a second crown in the sky'}
const TAU=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x)),damp=(x,y,dt,k)=>x+(y-x)*(1-Math.exp(-dt*k))
const land=(x,z)=>-0.00046*(x*x+z*z)+1.9*Math.sin(x*.035)*Math.sin(z*.028)+2.8*Math.exp(-((x+43)*(x+43)+(z+29)*(z+29))/2400)+1.7*Math.exp(-((x-55)*(x-55)+(z+67)*(z+67))/3300)-1.6
export function create({THREE,seed,width,height,quality={}}){
  const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(49,width/height,.12,700),made=new Set()
  let state=seed|0;const rnd=()=>{state=state+0x6D2B79F5|0;let x=Math.imul(state^state>>>15,1|state);x=x+Math.imul(x^x>>>7,61|x)^x;return ((x^x>>>14)>>>0)/4294967296}
  const detail=Number.isFinite(quality.detail)?clamp(quality.detail):.6
  const u={uTime:{value:0},uSap:{value:0},uFull:{value:0},uLoose:{value:0},uPulse:{value:0},uGather:{value:0},uAspect:{value:width/height}}
  const keep=x=>{made.add(x);return x},mat=(vertexShader,fragmentShader,opts={})=>keep(new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms:u,...opts}))
  const mesh=(g,m)=>{let x=new THREE.Mesh(keep(g),m);x.frustumCulled=false;scene.add(x);return x}
  const v=(x,y,z)=>new THREE.Vector3(x,y,z)
  const fog=`vec3 night(vec3 c,vec3 p){float d=length(p-cameraPosition);return mix(c,vec3(.010,.016,.030),1.-exp(-d*.0023));}`
  const sky=mesh(new THREE.PlaneGeometry(2,2),mat(`varying vec2 q;void main(){q=position.xy;gl_Position=vec4(q,.99999,1.);}`,
    `varying vec2 q;uniform float uAspect;void main(){float h=exp(-pow(max(0.,abs(q.y+.24)*3.5),2.));float cloud=.5+.5*sin(q.x*2.2+.3*sin(q.y*8.));
    vec2 air=q-vec2(-.36,.64);float upperAir=exp(-dot(air*vec2(.86,1.9),air*vec2(.86,1.9)));vec3 c=mix(vec3(.003,.007,.018),vec3(.014,.022,.039),h*(.7+.3*cloud))+vec3(.003,.0055,.012)*upperAir;gl_FragColor=vec4(c,1.);}`,{depthTest:false,depthWrite:false}))
  sky.renderOrder=-10
  const W=[],B=[],I=[],ends=[],paths=[]
  // A closed tapered bent cylinder, walked along a quadratic centreline. The child starts slightly
  // inside its parent's wood. Each split loses cross-section; terminals never end in blunt planks.
  const curve=(a,b,c,s)=>a.clone().multiplyScalar((1-s)*(1-s)).addScaledVector(b,2*s*(1-s)).addScaledVector(c,s*s)
  function tube(a,b,c,r0,r1,p0,p1,level,verts=W,bark=B,index=I){
    const sides=level===0?26:level===1?14:8,rings=level===0?20:level===1?10:7,base=verts.length/3,phase=rnd()*TAU
    for(let j=0;j<=rings;j++){
      const s=j/rings,center=curve(a,b,c,s),tangent=b.clone().sub(a).multiplyScalar(1-s).addScaledVector(c.clone().sub(b),s).normalize()
      const normal=v(Math.abs(tangent.y)>.87?1:0,Math.abs(tangent.y)>.87?0:1,0).cross(tangent).normalize(),binormal=tangent.clone().cross(normal).normalize()
      const radius=r0+(r1-r0)*s
      for(let k=0;k<=sides;k++){
        const ang=k/sides*TAU,r=radius*(1+.085*Math.sin(ang*5+phase+s*4)+.038*Math.sin(ang*11+s*9))
        const pt=center.clone().addScaledVector(normal,Math.cos(ang)*r).addScaledVector(binormal,Math.sin(ang)*r)
        verts.push(pt.x,pt.y,pt.z);bark.push(s,k/sides,p0+(p1-p0)*s,phase)
      }
    }
    for(let j=0;j<rings;j++)for(let k=0;k<sides;k++){const q=base+j*(sides+1)+k,n=q+sides+1;index.push(q,q+1,n,q+1,n+1,n)}
    for(let k=1;k<sides-1;k++){index.push(base,base+k+1,base+k);const q=base+rings*(sides+1);index.push(q,q+k,q+k+1)}
  }
  const trunkA=v(0,-.4,0),trunkB=v(-1.9,16,.6),trunkC=v(1.6,29,-.5)
  tube(trunkA,trunkB,trunkC,3.6,.44,0,.48,0);paths.push({a:trunkA,b:trunkB,c:trunkC,p0:0,p1:.48})
  // Four root buttresses emerge from the same trunk and disappear under the hill.
  for(let i=0;i<5;i++){
    const a=i/5*TAU+rnd()*.30, root=v(Math.cos(a)*9,-.6,Math.sin(a)*8)
    tube(root,v(Math.cos(a)*4,1.2,Math.sin(a)*4),v(0,2.7,0),.09,1.55,0,.075,1)
  }
  function fork(a,ang,len,r,level,p0,tilt){
    const rise=(.35+.18*rnd())*len,turn=ang+(.4*rnd()-.2),side=v(Math.cos(ang),0,Math.sin(ang))
    const b=a.clone().addScaledVector(side,len*.57).add(v(0,rise*.10,0))
    const c=a.clone().add(v(Math.cos(turn)*len,rise+tilt,Math.sin(turn)*len))
    const p1=Math.min(.99,p0+(level===1?.18:level===2?.15:level===3?.14:.10))
    tube(a,b,c,r,r*(level===4?.085:.46),p0,p1,level)
    paths.push({a,b,c,p0,p1})
    if(level>=4){ends.push({a,b,c,p:p1,angle:turn});return}
    const copies=level<3?3:2
    for(let j=0;j<copies;j++){
      const s=.54+.19*j+rnd()*.08,from=curve(a,b,c,Math.min(.98,s))
      const aa=turn+(j-(copies-1)/2)*(.78+.27*rnd())+.25*(rnd()-.5)
      fork(from,aa,len*(.52+.16*rnd()),r*(copies===3?.47:.55),level+1,p0+(p1-p0)*s,tilt*.18+.25*rnd())
    }
  }
  for(let i=0;i<9;i++){
    const s=.24+.069*i+rnd()*.045,a=curve(trunkA,trunkB,trunkC,s),ang=i*2.399963+rnd()*.45
    const len=(9.8+4.4*Math.sin(s*Math.PI)+rnd()*2.2)*(.87+.24*Math.sin(ang+.42))
    fork(a,ang,len,1.27*(1-.42*s),1,.48*s,1.6+2.5*s)
  }
  fork(curve(trunkA,trunkB,trunkC,.89),.65+rnd()*.5,8.0,.44,1,.43,4)
  const wood= new THREE.BufferGeometry();wood.setAttribute('position',new THREE.Float32BufferAttribute(W,3));wood.setAttribute('aBark',new THREE.Float32BufferAttribute(B,4));wood.setIndex(I);wood.computeVertexNormals()
  const woodV=`attribute vec4 aBark;varying vec3 vP,vN;varying vec4 vB;void main(){vP=position;vN=normal;vB=aBark;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
  mesh(wood,mat(woodV,`varying vec3 vP,vN;varying vec4 vB;uniform float uTime,uSap,uPulse,uFull;`+fog+`
    void main(){float ang=vB.y*6.2831853,path=vB.z,s=vB.x;
      float twist=ang*9.0+1.05*sin(s*18.+vB.w)+.45*sin(ang*3.7+s*31.);
      float slit=pow(.5+.5*sin(twist),10.);float furrow=pow(.5+.5*sin(ang*6.+.65*sin(s*14.+vB.w)),6.);
      float grain=.57+.43*sin(s*112.+ang*21.+sin(ang*11.));float n=max(0.,dot(normalize(vN),normalize(vec3(-.46,.5,.72))));
      float edge=pow(max(0.,1.-abs(dot(normalize(vN),normalize(cameraPosition-vP)))),2.);
      vec3 c=(vec3(.018,.019,.023)+vec3(.044,.031,.013)*n)*(.78+.22*grain)*(1.-.47*furrow)+vec3(.032,.044,.056)*edge;
      float sap=smoothstep(path-.055,path+.055,uSap), atFront=exp(-abs(path-uSap)*18.)*smoothstep(.025,.11,uSap);
      float kickBand=exp(-abs(path-.12-uPulse*.19)*16.)*uPulse*(1.-smoothstep(.35,.64,path));
      vec3 hot=vec3(.65,.21,.038)*slit*(sap*.64+atFront*.46*step(path-.04,uSap)+kickBand*.17);
      c+=hot*(.82+.18*grain)+vec3(.052,.024,.007)*edge*sap*(1.-smoothstep(.19,.50,path));gl_FragColor=vec4(night(c,vP),1.);}
    `,{side:THREE.DoubleSide}))
  const ground=new THREE.PlaneGeometry(490,640,50,62);ground.rotateX(-Math.PI/2);ground.translate(0,0,-160)
  const gp=ground.attributes.position;for(let i=0;i<gp.count;i++)gp.setY(i,land(gp.getX(i),gp.getZ(i)));ground.computeVertexNormals()
  const landV=`varying vec3 vP,vN;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
  mesh(ground,mat(landV,`varying vec3 vP,vN;uniform float uSap,uFull;`+fog+`
    void main(){float d=length(vP.xz),relief=.73+.12*sin(vP.x*.13+sin(vP.z*.09))+.15*sin(vP.z*.16+2.*sin(vP.x*.11))*sin(vP.x*.21);float root=exp(-d*.12)*uSap;
      float side=smoothstep(8.,42.,abs(vP.x))*smoothstep(0.,78.,-vP.z);vec3 c=mix(vec3(.012,.016,.020),vec3(.020,.027,.033),side)*relief+vec3(.075,.028,.006)*root;gl_FragColor=vec4(night(c,vP),1.);}`))
  // Real creased almond leaves. Each instance is attached to a terminal twig at a sampled
  // position, with its own orientation and tiny petiole, not a cloud of disconnected square cards.
  const leafEnds=[];for(const end of ends){const weight=1+Math.floor(3*Math.pow(.5+.5*Math.sin(end.c.x*.13+end.c.z*.11+end.c.y*.08),1.3));for(let k=0;k<weight;k++)leafEnds.push(end)}
  const leafN=Math.round(9200+5000*detail),LP=new Float32Array(leafN*4),LD=new Float32Array(leafN*4),LG=new Float32Array(leafN*4)
  for(let i=0;i<leafN;i++){
    const end=leafEnds[i%leafEnds.length],t=.20+.78*rnd(),root=curve(end.a,end.b,end.c,t),a=end.angle+(rnd()-.5)*2.5
    const j=i*4,scale=.39+.43*Math.pow(rnd(),.65),delay=.77+.20*rnd(); const tuft=.10+.38*Math.pow(rnd(),.8);root.add(v(Math.cos(a)*tuft,(rnd()-.5)*tuft,Math.sin(a)*tuft))
    LP[j]=root.x;LP[j+1]=root.y;LP[j+2]=root.z;LP[j+3]=delay
    LD[j]=a;LD[j+1]=rnd()*TAU;LD[j+2]=scale;LD[j+3]=rnd()
    const theta=.4*Math.sin(root.z*.17)+.25*Math.sin(root.x*.12)
    LG[j]=root.x*2.05+2.8*Math.sin(theta);LG[j+1]=25+root.y*1.77;LG[j+2]=root.z*2.05-12;LG[j+3]=rnd()
  }
  const leafGeo=new THREE.InstancedBufferGeometry()
  leafGeo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.39,.38,0,0,.42,.11,.39,.38,0,-.29,.78,0,0,.79,.075,.29,.78,0,0,1,0],3))
  leafGeo.setIndex([0,1,2,0,2,3,1,4,5,1,5,2,2,5,6,2,6,3,4,7,5,5,7,6])
  leafGeo.setAttribute('aHome',new THREE.InstancedBufferAttribute(LP,4));leafGeo.setAttribute('aLeaf',new THREE.InstancedBufferAttribute(LD,4));leafGeo.setAttribute('aGoal',new THREE.InstancedBufferAttribute(LG,4));leafGeo.instanceCount=leafN
  const flight=`uniform float uTime,uSap,uLoose,uFull,uGather;
    float journey(vec4 h,vec4 a){return smoothstep((h.w-.77)*1.7,(h.w-.77)*1.7+.71,uLoose);}
    vec3 leafHome(vec4 h,vec4 a){return h.xyz+vec3(sin(uTime*.39+h.y*.16+a.y),.3*cos(uTime*.47+a.y),cos(uTime*.35+h.x*.1+a.y))*.075*(1.-.65*uGather);}
    vec3 fly(vec4 h,vec4 a,vec4 g){float e=journey(h,a);vec3 p=mix(leafHome(h,a),g.xyz,e);p.x+=2.1*sin(e*3.14159)*sin(a.y+e*4.);p.z+=1.7*sin(e*3.14159)*cos(a.y+e*3.);return p;}
    float lit(vec4 h){return smoothstep(h.w-.08,h.w+.04,uSap)*uFull;}
  `
  mesh(leafGeo,mat(`attribute vec4 aHome,aLeaf,aGoal;varying vec3 vP;varying float vSide,vLight,vFall,vVar; `+flight+`
    void main(){float e=journey(aHome,aLeaf);vec3 p=fly(aHome,aLeaf,aGoal);float a=aLeaf.x+.35*sin(uTime*.7+aLeaf.y)+e*3.;
      vec3 along=normalize(vec3(cos(a),.32+.48*sin(aLeaf.y+e*4.),sin(a))),crosswise=normalize(cross(along,vec3(0.,1.,.02)));
      vec3 n=normalize(cross(crosswise,along));float swing=.17*sin(uTime*.51+aHome.y*.23+aLeaf.y)*(1.-.5*uGather);
      p+=aLeaf.z*(crosswise*position.x+along*position.y+n*(position.z+swing*position.y*position.y));vP=p;vSide=position.x;
      vLight=lit(aHome);vFall=1.-smoothstep(.14,.62,e);vVar=aLeaf.w;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
    `,`varying vec3 vP;varying float vSide,vLight,vFall,vVar;`+fog+`
    void main(){vec3 dark=mix(vec3(.015,.024,.023),vec3(.051,.076,.044),vVar);
      vec3 gold=mix(vec3(.22,.073,.013),vec3(.92,.39,.075),vVar);float vein=exp(-abs(vSide)*13.);
      vec3 c=dark+gold*vLight*(.32+.68*vein);gl_FragColor=vec4(night(c,vP),vFall);}
    `,{side:THREE.DoubleSide,transparent:true,depthWrite:false}))
  // A good far representation of the same leaves: individual soft lights travel to the enormous
  // crown. The overlap transition is continuous; none are born at the final positions.
  const points=new Float32Array(leafN*3);for(let i=0;i<leafN;i++){points[i*3]=LP[i*4];points[i*3+1]=LP[i*4+1];points[i*3+2]=LP[i*4+2]}
  const farGeo=keep(new THREE.BufferGeometry());farGeo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));farGeo.setAttribute('aHome',new THREE.Float32BufferAttribute(LP,4));farGeo.setAttribute('aLeaf',new THREE.Float32BufferAttribute(LD,4));farGeo.setAttribute('aGoal',new THREE.Float32BufferAttribute(LG,4))
  const farMat=mat(`attribute vec4 aHome,aLeaf,aGoal;varying float vGlow,vVar,vWarm;`+flight+`
    void main(){float e=journey(aHome,aLeaf);vec3 p=fly(aHome,aLeaf,aGoal);vec4 mv=viewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;gl_PointSize=clamp(290.*aLeaf.z/max(1.,-mv.z),1.1,4.2);
      vGlow=lit(aHome)*smoothstep(.12,.45,e)*(.18+.72*pow(aLeaf.w,3.))*(.64+.36*sin(aHome.x*.12+aHome.y*.23+aHome.z*.11)*sin(aHome.z*.14+aHome.y*.12));vVar=aLeaf.w;vWarm=.5+.5*sin(aHome.x*.13+aHome.z*.17);}
    `,`varying float vGlow,vVar,vWarm;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);
      float g=exp(-r*3.8)*max(0.,1.-r);gl_FragColor=vec4(mix(mix(vec3(.34,.17,.068),vec3(.68,.28,.055),vWarm),vec3(1.35,.90,.32),vVar)*g*vGlow,1.);}
    `,{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})
  const rising=new THREE.Points(farGeo,farMat);rising.frustumCulled=false;scene.add(rising)
  // A quiet far silhouette of the same leaf attachments, clustered by the twig geometry.
  const canopyMat=mat(`attribute vec4 aHome,aLeaf,aGoal;varying float vFade,vVar;`+flight+`
    void main(){vec3 p=leafHome(aHome,aLeaf);vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(690.*aLeaf.z/max(1.,-mv.z),1.4,6.0);
      vFade=1.-smoothstep(.05,.32,journey(aHome,aLeaf));vVar=aLeaf.w;}`,
    `varying float vFade,vVar;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);
      float a=(1.-smoothstep(.35,1.,r))*vFade;gl_FragColor=vec4(mix(vec3(.013,.023,.023),vec3(.039,.062,.038),vVar),a*.82);}`,
    {transparent:true,depthWrite:false})
  const quietCanopy=new THREE.Points(farGeo,canopyMat);quietCanopy.frustumCulled=false;scene.add(quietCanopy)
  // A few paths in the second crown become visible only as the travelling lights reach them.
  const crownP=[],crownA=[]
  for(const path of paths)for(let i=0;i<32;i++){const s=i/31,p=curve(path.a,path.b,path.c,s);crownP.push(p.x*2.05,25+p.y*1.77,p.z*2.05-12);crownA.push(path.p0+(path.p1-path.p0)*s,rnd())}
  const crownGeo=keep(new THREE.BufferGeometry());crownGeo.setAttribute('position',new THREE.Float32BufferAttribute(crownP,3));crownGeo.setAttribute('aCrown',new THREE.Float32BufferAttribute(crownA,2))
  const crownMat=mat(`attribute vec2 aCrown;uniform float uLoose,uFull;varying float vG;
    void main(){vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=2.3;
      vG=smoothstep(.55+aCrown.x*.16,.84+aCrown.x*.12,uLoose)*uFull*(.19+.25*aCrown.y);}`,
    `varying float vG;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.675,.285,.068)*vG*max(0.,1.-r),1.);}`,{transparent:true,blending:THREE.AdditiveBlending,depthWrite:false})
  const pathsUp=new THREE.Points(crownGeo,crownMat);pathsUp.frustumCulled=false;scene.add(pathsUp)
  // At the destinations, individual travelling leaves gather into broad, overlapping, folded
  // foliage fans. These are shaded curved leaf shapes, not lights painted across a flat cloud.
  const fanP=[],fanUV=[],fanI=[],fanA=[],fanForm=[]
  for(let j=0;j<6;j++){
    const a=j*TAU/6+.21*j, pitch=[.56,.14,.78,-.32,.38,-.51][j], along=v(Math.cos(a),pitch,Math.sin(a)).normalize(), across=v(-Math.sin(a),.09*Math.cos(j),Math.cos(a)).normalize(), normal=along.clone().cross(across).normalize()
    const base=fanP.length/3
    const reach=.92+.39*Math.sin(j*1.7+1),span=.42+.13*Math.cos(j*1.9);const shape=[[0,0,0],[-span,.53*reach,.07],[0,.61*reach,.27],[span,.53*reach,.07],[0,1.38*reach,.13]]
    for(const [x,y,z] of shape){const p=across.clone().multiplyScalar(x).addScaledVector(along,y).addScaledVector(normal,z);fanP.push(p.x,p.y,p.z);fanUV.push(x,y/(1.38*reach))}
    fanI.push(base,base+1,base+2,base,base+2,base+3,base+1,base+4,base+2,base+2,base+4,base+3)
  }
  for(const e of ends)for(let j=0;j<3;j++){
    const s=.36+.27*j, p=curve(e.a,e.b,e.c,s),w=.55+.45*Math.sin(e.c.x*.15+e.c.y*.08+e.angle)
    fanA.push(p.x*2.05+.60*Math.sin(e.angle+j*2.6),25+p.y*1.77+1.5*Math.sin(e.angle*2+j*2.1),p.z*2.05-12+.72*Math.cos(e.angle+j*1.8),.73+.22*rnd())
    fanForm.push((2.05+2.15*w)*(.68+.56*rnd()),rnd()*TAU,rnd(),w)
  }
  const fans=new THREE.InstancedBufferGeometry();fans.setAttribute('position',new THREE.Float32BufferAttribute(fanP,3));fans.setAttribute('uv',new THREE.Float32BufferAttribute(fanUV,2));fans.setIndex(fanI);fans.computeVertexNormals()
  fans.setAttribute('aCluster',new THREE.InstancedBufferAttribute(new Float32Array(fanA),4));fans.setAttribute('aForm',new THREE.InstancedBufferAttribute(new Float32Array(fanForm),4));fans.instanceCount=fanA.length/4
  mesh(fans,mat(`attribute vec4 aCluster,aForm;uniform float uLoose,uFull,uTime;varying vec3 vN,vP;varying vec2 vUV;varying float vA,vShade;
    void main(){float collect=smoothstep(aCluster.w-.18,aCluster.w+.08,uLoose);float angle=aForm.y+.025*sin(uTime*.42+aForm.z*7.);
      float c=cos(angle),s=sin(angle);vec3 p=position*aForm.x*(.45+.55*collect);
      p=vec3(c*p.x-s*p.z,p.y*(.72+.59*aForm.w),s*p.x+c*p.z)+aCluster.xyz;vN=normalize(vec3(c*normal.x-s*normal.z,normal.y/(.72+.59*aForm.w),s*normal.x+c*normal.z));
      vP=p;vUV=uv;vA=collect*uFull;vShade=aForm.w*.55+aForm.z*.45;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`varying vec3 vN,vP;varying vec2 vUV;varying float vA,vShade;
    void main(){vec3 n=normalize(vN),view=normalize(cameraPosition-vP);if(!gl_FrontFacing)n=-n;float transmitted=pow(max(0.,1.-abs(dot(n,view))),1.7);
      float light=.10+.90*max(0.,dot(n,normalize(vec3(-.54,.71,.32))));float fold=.37+.63*smoothstep(.07,.48,abs(vUV.x));
      float lobe=.78+.22*sin(vUV.y*9.+vShade*4.);
      vec3 dark=mix(vec3(.018,.012,.005),vec3(.065,.036,.009),vShade);
      vec3 gilt=mix(vec3(.16,.080,.020),vec3(.53,.35,.084),vShade);
      float pocket=(1.-smoothstep(50.,80.,vP.y))*(.5+.5*sin(vP.x*.13+vP.z*.09+vShade*2.));vec3 c=(dark+gilt*light*fold*lobe+vec3(.145,.071,.016)*transmitted*(.13+.28*light))*(1.-.26*pocket);
      gl_FragColor=vec4(c,vA*(.85+.13*light));
    }`,{side:THREE.DoubleSide,transparent:true,depthWrite:false}))

  // The second crown is an extension of the same growth, rather than a disconnected floating bush.
  // A very thin, translucent, climbing branch skeleton is disclosed through the rising leaves.
  const giantP=new Float32Array(W.length);for(let i=0;i<W.length;i+=3){giantP[i]=W[i]*2.05;giantP[i+1]=25+W[i+1]*1.77;giantP[i+2]=W[i+2]*2.05-12}
  const giantG=new THREE.BufferGeometry();giantG.setAttribute('position',new THREE.Float32BufferAttribute(giantP,3));giantG.setAttribute('aBark',new THREE.Float32BufferAttribute(B,4));giantG.setIndex(I);giantG.computeVertexNormals()
  mesh(giantG,mat(woodV,`varying vec3 vP,vN;varying vec4 vB;uniform float uLoose,uFull;
    void main(){float path=vB.z,ang=vB.y*6.2831853;
      float seen=smoothstep(.24+path*.37,.60+path*.31,uLoose)*uFull;
      float crack=pow(.5+.5*sin(ang*7.+sin(vB.x*18.+vB.w)),8.);
      float rim=pow(max(0.,1.-abs(dot(normalize(vN),normalize(cameraPosition-vP)))),2.);
      vec3 c=vec3(.165,.067,.019)*crack+vec3(.025,.039,.045)*rim+vec3(.065,.028,.007)*rim*(1.-smoothstep(.12,.48,path));
      gl_FragColor=vec4(c,seen*(.20+.52*crack+.14*rim));}`,
    {side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}))

  // Far tree witnesses, merged tapered limbs and low-detail leafy points on the actual land.
  const FP=[],FB=[],FI=[],FC=[],FR=[]
  for(let i=0;i<34;i++){
    const sign=i%2?1:-1,x=sign*(17+rnd()*58),z=-15-rnd()*124,y=land(x,z),scale=.76+rnd()*.63,a=v(x,y,z),c=v(x+scale,y+13*scale,z);FR.push(x,y+.06,z,scale)
    tube(a,v(x-.6,y+6*scale,z),c,scale*.66,.06,0,.1,2,FP,FB,FI)
    for(let j=0;j<5;j++){
      const aa=j*TAU/5+rnd()*.4,tip=v(x+Math.cos(aa)*5.2*scale,y+(8.5+rnd()*3.8)*scale,z+Math.sin(aa)*5.2*scale)
      tube(v(x,y+5.4*scale,z),v(x+Math.cos(aa)*3*scale,y+8*scale,z+Math.sin(aa)*3*scale),tip,.25*scale,.025,0,.1,3,FP,FB,FI)
      for(let k=0;k<58;k++){const ang=rnd()*TAU,r=Math.sqrt(rnd())*2.6*scale;FC.push(tip.x+Math.cos(ang)*r,tip.y+(.5-rnd())*2.3*scale,tip.z+Math.sin(ang)*r)}
    }
  }
  const forest=new THREE.BufferGeometry();forest.setAttribute('position',new THREE.Float32BufferAttribute(FP,3));forest.setIndex(FI);forest.computeVertexNormals()
  mesh(forest,mat(landV,`varying vec3 vP,vN;`+fog+`void main(){float n=max(0.,dot(normalize(vN),vec3(.1,.5,.6)));gl_FragColor=vec4(night(vec3(.012,.022,.030)+vec3(.049,.038,.019)*n,vP),1.);}`))
  const forestLeaves=keep(new THREE.BufferGeometry());forestLeaves.setAttribute('position',new THREE.Float32BufferAttribute(FC,3))
  const flMat=mat(`varying vec3 vP;void main(){vP=position;vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(220./max(1.,-p.z),1.6,4.1);}`,
    `varying vec3 vP;`+fog+`void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(night(vec3(.018,.029,.034),vP),1.);}`)
  const fl=new THREE.Points(forestLeaves,flMat);fl.frustumCulled=false;scene.add(fl)
  // Weak pool at each distant trunk, revealed only when the camera sees the surrounding land.
  const rootSpots=new THREE.InstancedBufferGeometry();rootSpots.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));rootSpots.setIndex([0,1,2,1,3,2]);rootSpots.setAttribute('aRoot',new THREE.InstancedBufferAttribute(new Float32Array(FR),4));rootSpots.instanceCount=FR.length/4;
  mesh(rootSpots,mat(`attribute vec4 aRoot;varying vec2 q;void main(){q=position.xy;vec3 p=aRoot.xyz+vec3(q.x*3.9*aRoot.w,0.,q.y*3.9*aRoot.w);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    `uniform float uFull;varying vec2 q;void main(){float r=dot(q,q);float a=exp(-r*3.5)*max(0.,1.-r);gl_FragColor=vec4(vec3(.07,.032,.007)*a*uFull,1.);}`,
    {side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}))
  const stars=keep(new THREE.BufferGeometry()),SP=[],SA=[]
  for(let i=0;i<154;i++){const a=rnd(),group=i%4,x=(a<.62?(group-1.5)*110+(rnd()-.5)*100:(rnd()-.5)*540),y=29+rnd()*245;SP.push(x,y,-360-rnd()*80);SA.push(.14+.86*Math.pow(rnd(),2))}
  stars.setAttribute('position',new THREE.Float32BufferAttribute(SP,3));stars.setAttribute('aStar',new THREE.Float32BufferAttribute(SA,1))
  
  // Thin remote air bank behind the two groups of trees, not a luminous floor at the jellyfish.
  const valleyAir=new THREE.PlaneGeometry(200,105);valleyAir.rotateX(-Math.PI/2);valleyAir.translate(0,1.8,-76)
  mesh(valleyAir,mat(landV,`varying vec3 vP,vN;uniform float uFull;void main(){
    float xx=abs(vP.x)/82.,zz=(vP.z+76.)/45.;float bands=exp(-zz*zz)*exp(-pow(max(0.,xx-.28)*2.2,2.));
    float center=smoothstep(8.,37.,abs(vP.x));gl_FragColor=vec4(vec3(.045,.070,.096),bands*center*(.15+.24*uFull));}`,
    {side:THREE.DoubleSide,transparent:true,depthWrite:false}))
  
  // Side-only blue air beyond the nearest forest silhouettes. The middle lower frame stays dark.
  const distantAir=mesh(new THREE.PlaneGeometry(215,46),mat(`varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    `varying vec2 q;uniform float uFull;void main(){float side=smoothstep(.14,.39,abs(q.x))*(1.-smoothstep(.74,1.,abs(q.x)));
      float band=exp(-q.y*q.y*4.8);float a=side*band*(.10+.28*uFull);gl_FragColor=vec4(vec3(.068,.104,.145),a);}`,{transparent:true,depthWrite:false,side:THREE.DoubleSide}))
  distantAir.position.set(0,9,-135)
  const starMat=mat(`attribute float aStar;varying float vA;void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);gl_PointSize=1.05+1.05*aStar;vA=aStar;}`,
    `varying float vA;void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(vec3(.17,.22,.29)*a*(.24+.76*vA),1.);}`,{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})
  const starlight=new THREE.Points(stars,starMat);starlight.frustumCulled=false;scene.add(starlight)
  const loneG=new THREE.BufferGeometry();loneG.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.32,.42,0,0,.48,.1,.32,.42,0,0,1,0],3));loneG.setIndex([0,1,2,0,2,3,1,4,2,2,4,3]);loneG.computeVertexNormals()
  const lone=mesh(loneG,mat(landV,`varying vec3 vP,vN;uniform float uFull;`+fog+`void main(){gl_FragColor=vec4(night(vec3(.09,.063,.025)*(1.-uFull),vP),1.);}`,{side:THREE.DoubleSide}))
  let sap=0,full=0,loose=0,pulse=0,gather=0,approach=0,cameraUp=0,fall=0
  function resize(w,h){eye.aspect=Math.max(.1,w/h);eye.updateProjectionMatrix();u.uAspect.value=eye.aspect}
  function step(frame){
    const dt=Math.max(0,Math.min(.2,frame.dt||0)),m=frame.music||{},t=frame.t||0,a=clamp(m.after||0),b=clamp(Math.max(m.build||0,m.gather||0))
    approach=damp(approach,1,dt,.17);gather=damp(gather,b,dt,1.1)
    full=damp(full,a,dt,a>full?.95:.32);loose=damp(loose,a>.07?1:0,dt,a>.07?.38:.22)
    sap=damp(sap,a>.07?1.12:b*.60+(m.low||0)*.06,dt,a>.07?.82:.54)
    pulse=damp(pulse,clamp(m.hitKick||0),dt,3.7);cameraUp=damp(cameraUp,a>.07?1:0,dt,a>.07?.28:.17)
    u.uTime.value=t;u.uSap.value=sap;u.uFull.value=full;u.uLoose.value=loose;u.uPulse.value=pulse;u.uGather.value=gather
    fall+=dt*.048;if(fall>=1)fall-=1
    const fade=Math.sin(fall*Math.PI)*(1-full),fs=.66*fade
    lone.position.set(5.1+1.7*Math.sin(fall*TAU),22-24*fall,5.2+1.0*Math.sin(fall*TAU+1));lone.rotation.set(fall*TAU*2,.9*Math.sin(fall*TAU),fall*TAU);lone.scale.setScalar(fs)
    const portrait=Math.max(1,.48/eye.aspect),dist=(153-21*approach+135*cameraUp)*portrait,angle=.12*Math.sin(t*.055)+.08
    eye.position.set(Math.sin(angle)*dist,7.5+75*cameraUp,Math.cos(angle)*dist)
    eye.lookAt(.5,15+36*cameraUp,-27*cameraUp)
  }
  resize(width,height);step({t:0,dt:0,music:{}})
  return {scene,eye,step,resize,dispose(){for(const x of made)x.dispose()}}
}
