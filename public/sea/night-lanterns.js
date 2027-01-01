// A valley which first holds a single light, then reveals a whole river of lights behind the ridge.
export const about = {name:'lanterns', says:'one paper lantern becomes a golden river rising over the dark mountains'}
const TAU = Math.PI*2, clamp = x => Math.max(0,Math.min(1,x))
const ease = x => { x=clamp(x); return x*x*(3-2*x) }
const damp = (x,y,dt,k) => x+(y-x)*(1-Math.exp(-dt*k))
export function create({THREE,quality={},seed,width,height}) {
  const scene=new THREE.Scene(), eye=new THREE.PerspectiveCamera(46,width/height,.15,550), resources=new Set()
  scene.background=new THREE.Color(.0025,.005,.012)
  let state=seed|0; const rnd=()=>{state=state+0x6D2B79F5|0; let v=Math.imul(state^state>>>15,1|state); v=v+Math.imul(v^v>>>7,61|v)^v; return ((v^v>>>14)>>>0)/4294967296}
  const detail=Number.isFinite(quality.detail)?clamp(quality.detail):.5, count=13, farN=2400+Math.round(detail*1200)
  const keep=x=>{resources.add(x);return x}, uniforms={uTime:{value:0},uReveal:{value:0},uFade:{value:0},uLeave:{value:0},uHero:{value:new THREE.Vector3(-4,5,0)},uHeroPower:{value:.65},uCamera:{value:0}}
  const mat=(vertexShader,fragmentShader,extra={})=>keep(new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,...extra}))
  const worldVert=`varying vec3 vP,vN; void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
  const fog=`vec3 distanceTint(vec3 c,vec3 p){float f=1.-exp(-distance(cameraPosition,p)*.007);return mix(c,vec3(.012,.021,.041),f*.72);}`
  const hillsMat=mat(worldVert,`varying vec3 vP,vN; uniform vec3 uHero; uniform float uHeroPower; `+fog+`
    void main(){vec3 d=uHero-vP;float h=max(0.,dot(normalize(vN),normalize(d)))*uHeroPower/(1.+dot(d,d)*.055);
    float strata=.88+.12*sin(vP.y*.42+.35*sin(vP.x*.31+vP.z*.12));float layers=smoothstep(30.,260.,-vP.z);vec3 c=mix(vec3(.0025,.0055,.014),vec3(.012,.024,.043),layers)*strata+vec3(.09,.032,.009)*h;
    gl_FragColor=vec4(distanceTint(c,vP),1.);}`)
  // Continuous ridges, not flat silhouettes; two long slopes and a gate across the distant valley.
  function ridge(side,far,layer=0) {
    const P=[],I=[], seg=128, across=18, off=rnd()*TAU
    for(let i=0;i<=seg;i++){
      const s=i/seg,z=far?-54-32*s-layer*68:48-370*s, ctr=far?(-66+132*s):side*(34+9*Math.sin(s*9+off)+3*Math.sin(s*22+off))
      const high=far?(4+14*Math.pow(Math.abs(s-.5)*2,1.3)+3*Math.sin(s*12+off)**2+layer*2.5):(10+9*Math.sin(s*9+off)**2+5*Math.cos(s*17+off)**2)
      for(let j=0;j<=across;j++){
        const u=j/across, rise=Math.pow(Math.max(0,Math.sin(u*Math.PI)),1.15), h=rise*high*(.96+.04*Math.sin(u*8+s*14+off))
        P.push(far?ctr:ctr+side*(u-.5)*43, h-.6, far?z+(u-.5)*26:z)
      }
    }
    for(let i=0;i<seg;i++)for(let j=0;j<across;j++){const a=i*(across+1)+j,b=a+across+1;I.push(a,b,a+1,a+1,b,b+1)}
    const g=keep(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals()
    const m=new THREE.Mesh(g,hillsMat);m.material.side=THREE.DoubleSide;scene.add(m)
  }
  ridge(-1,false);ridge(1,false);ridge(0,true);ridge(0,true,1);ridge(0,true,2)
  const waterMat=mat(worldVert,`varying vec3 vP,vN;uniform float uTime,uHeroPower;uniform vec3 uHero; `+fog+`
    void main(){vec3 d=uHero-vP;float r2=dot(d,d);float nearL=uHeroPower/(1.+r2*.065);
    float waves=.5+.5*sin(vP.z*4.8+sin(vP.x*.45)+uTime*.43);vec3 c=vec3(.002,.0045,.010)+vec3(.033,.012,.004)*nearL*(.45+.55*waves);
    float depth=clamp(distance(cameraPosition,vP)/180.,0.,1.); c=mix(c,vec3(.006,.013,.026),depth*.45);
    gl_FragColor=vec4(c,1.);}`)
  const water=new THREE.Mesh(keep(new THREE.PlaneGeometry(600,600)),waterMat);water.rotation.x=-Math.PI/2;water.position.set(0,0,-140);scene.add(water)
  // Thin curved paper surrounding a true aperture and elongated small flame. The shader integrates a
  // simple path through the paper; the hot patch follows the flickering inner wick, not the camera.
  const P=[], U=[], I=[], R=36, H=24
  for(let j=0;j<=H;j++){const s=j/H, rad=.37+.28*Math.pow(Math.max(0,Math.sin(Math.PI*s)),.90)+.035*Math.sin(s*TAU)
    for(let i=0;i<=R;i++){const a=i/R*TAU,r=rad*(1+.023*Math.cos(a*8+.23*Math.sin(s*9+a))+.016*Math.sin(a*3+s*7))
      P.push(r*Math.cos(a)+.02*s*Math.sin(a*2),(s-.5)*1.48+.018*Math.sin(a*3+s*6),r*Math.sin(a));U.push(i/R,s)
    }
  }
  for(let j=0;j<H;j++)for(let i=0;i<R;i++){const p=j*(R+1)+i,q=p+R+1;I.push(p,p+1,q,p+1,q+1,q)}
  const paperGeo=keep(new THREE.BufferGeometry());paperGeo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));paperGeo.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));paperGeo.setIndex(I);paperGeo.computeVertexNormals()
  const wickGeo=keep(new THREE.LatheGeometry([new THREE.Vector2(0,-.12),new THREE.Vector2(.08,-.08),new THREE.Vector2(.11,.04),new THREE.Vector2(.065,.19),new THREE.Vector2(.018,.31),new THREE.Vector2(0,.36)],16))
  const amp=new Float32Array(count), pPhase=new Float32Array(count)
  const attrs=geo=>{geo.setAttribute('aGlow',new THREE.InstancedBufferAttribute(amp,1).setUsage(THREE.DynamicDrawUsage));geo.setAttribute('aPhase',new THREE.InstancedBufferAttribute(pPhase,1))}
  attrs(paperGeo);attrs(wickGeo)
  const nearVert=`attribute float aGlow,aPhase;varying vec3 vP,vN,vQ;varying vec2 vUV;varying float vG,vA;
    void main(){vec4 p=instanceMatrix*vec4(position,1.);vP=(modelMatrix*p).xyz;vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
    vQ=position;vUV=uv;vG=aGlow;vA=aPhase;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
  const paperMat=mat(nearVert,`varying vec3 vP,vN,vQ;varying vec2 vUV;varying float vG,vA;uniform float uTime;`+fog+`
    void main(){vec3 V=normalize(cameraPosition-vP);float a=vUV.x*6.2831853,s=vUV.y;float flick=.88+.12*sin(uTime*5.3+vA+.7*sin(uTime*8.1+vA));
    vec3 wick=vec3(.065*sin(uTime*4.1+vA),-.42,.065*cos(uTime*3.7+vA));vec3 d=vQ-wick;
    float lateral=dot(d.xz,d.xz), hotBand=exp(-abs(d.y)*3.4);float light=vG*flick*(.045+.955*hotBand)/(.20+1.2*lateral);float edge=pow(max(0.,1.-abs(dot(normalize(vN),V))),1.6);
    float fold=pow(.5+.5*cos(a*8.+.24*sin(s*8.+a)+.2*sin(a*3.+vA)),12.);float rim=max(pow(1.-s,19.),pow(s,16.));
    float fiber=.63*sin(a*93.+s*12.+1.5*sin(s*61.))+.37*sin(s*173.+2.*sin(a*17.));
    float fiberAA=1.-smoothstep(.001,.022,length(fwidth(vUV)));fiber*=fiberAA;
    float stain=pow(.5+.5*sin(a*3.+s*8.+vA+sin(a*2.-s*17.)),3.)*.29;
    vec3 paper=mix(vec3(.22,.039,.005),vec3(1.66,.76,.19),clamp(hotBand*.79+edge*.13,0.,1.));vec3 c=vec3(.022,.006,.002)*(1.-.66*rim)+paper*light*.67;
    c*= (1.-.28*fold)*(1.-.77*rim)*(1.-stain+.10*fiber); c+=vec3(.12,.028,.004)*rim*vG*hotBand*.16;
    gl_FragColor=vec4(distanceTint(c,vP),1.);}`,{side:THREE.DoubleSide})
  const wickMat=mat(nearVert,`varying vec3 vP,vN,vQ;varying float vG,vA;uniform float uTime;
    void main(){float pulse=.86+.14*sin(uTime*6.1+vA+sin(uTime*3.3));float tip=clamp((vQ.y+.12)*2.1,0.,1.);
      gl_FragColor=vec4(mix(vec3(4.2,2.1,.65),vec3(2.0,.38,.045),tip)*vG*pulse,1.);}`)
  const near=new THREE.InstancedMesh(paperGeo,paperMat,count), flame=new THREE.InstancedMesh(wickGeo,wickMat,count)
  near.frustumCulled=flame.frustumCulled=false;scene.add(near,flame)
  const reflectionGeo=keep(new THREE.PlaneGeometry(2,2));attrs(reflectionGeo)
  const reflV=`attribute float aGlow,aPhase;varying vec2 vUV;varying float vG,vA;void main(){vUV=uv;vG=aGlow;vA=aPhase;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`
  const reflF=`varying vec2 vUV;varying float vG,vA;uniform float uTime;
    void main(){vec2 p=vUV*2.-1.;float w=.13+.20*vUV.y+.045*sin(p.y*9.+vA), drift=.15*sin(p.y*15.+vA+uTime*.38);
    float sideDist=(p.x-drift)/w;float line=exp(-sideDist*sideDist);float cut=pow(.5+.5*sin(p.y*22.+vA+uTime*.55+3.1*sin(p.y*8.+vA)),2.2);
    float fade=pow(max(0.,1.-abs(p.y)),.85)*(.75+.25*cos(p.y*7.+vA));gl_FragColor=vec4(vec3(.82,.24,.045)*line*cut*fade*vG*.88,1.);}`
  const additive={transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}
  const reflect=new THREE.InstancedMesh(reflectionGeo,mat(reflV,reflF,additive),count);reflect.frustumCulled=false;scene.add(reflect)
  const params=new Float32Array(farN*4), points=new Float32Array(farN*3)
  for(let i=0;i<farN;i++){
    const band=i%6, z=-49-Math.pow(rnd(),1.30)*310, spread=13+(-z-49)*.14, center=(band-2.5)*spread*.69+8*Math.sin(z*.041+band*.65+seed*.002);const x=center+(rnd()-.5)*spread*(.64+.45*Math.sin(z*.083+band)**2), order=Math.min(.95,.04+.53*rnd()+.12*(band/5)+.18*(-z-49)/310), phase=rnd()*TAU
    points[i*3]=x;points[i*3+1]=.2+rnd()*4;points[i*3+2]=z;params[i*4]=order;params[i*4+1]=phase;params[i*4+2]=5+((band+1)%3)*7+rnd()*24;params[i*4+3]=.26+Math.pow(rnd(),1.5)*.72
  }
  const farGeo=keep(new THREE.BufferGeometry());farGeo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));farGeo.setAttribute('aLantern',new THREE.Float32BufferAttribute(params,4))
  const flight=`uniform float uTime,uReveal,uFade,uLeave;
    float emerge(vec4 a){return smoothstep(a.x-.14,a.x+.20,uReveal);}
    vec3 fly(vec3 p,vec4 a){float e=emerge(a);p.x+=1.2*sin(uTime*.23+a.y)*e;p.y+=e*(a.z+1.8*sin(uTime*.19+a.y)+.85*sin(uTime*.31+a.y*2.))+uLeave*(18.+a.z*.4);return p;}
    float glow(vec4 a){return emerge(a)*uFade*a.w*(.84+.16*sin(uTime*3.5+a.y+sin(uTime*2.+a.y)));}`
  const pointMat=mat(`attribute vec4 aLantern;uniform float uCamera;varying float vG; `+flight+`
    void main(){vec3 p=fly(position,aLantern);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(235.*aLantern.w/max(1.,-mv.z),1.2,6.1);vG=glow(aLantern)*exp(-max(0.,-mv.z)*.0019);}`,
    `varying float vG;void main(){float r=length(gl_PointCoord-.5)*2.;float s=exp(-r*r*6.)*max(0.,1.-r);gl_FragColor=vec4(vec3(3.8,1.48,.27)*s*vG,1.);}`,additive)
  const river=new THREE.Points(farGeo,pointMat);river.frustumCulled=false;scene.add(river)
  // Distant reflections are narrow horizontal ribbons, grouped into a single instanced draw.
  const strips=keep(new THREE.InstancedBufferGeometry());strips.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));strips.setIndex([0,1,2,1,3,2]);strips.setAttribute('aBase',new THREE.InstancedBufferAttribute(points,3));strips.setAttribute('aLantern',new THREE.InstancedBufferAttribute(params,4));strips.instanceCount=farN
  const stripsMat=mat(`attribute vec3 aBase;attribute vec4 aLantern;varying vec2 vUV;varying float vG,vA;`+flight+`
    void main(){vec3 p=fly(aBase,aLantern);p.y=.026;vUV=position.xy*.5+.5;vA=aLantern.y;vG=glow(aLantern)*.39;
    p.x+=position.x*(.18+aLantern.w*.22);p.z+=position.y*(2.8+aLantern.w*5.8);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,reflF,{...additive,side:THREE.DoubleSide})
  const distantReflections=new THREE.Mesh(strips,stripsMat);distantReflections.frustumCulled=false;scene.add(distantReflections)
  // Thin, soft mist over a dark basin. Just two horizontal planes, no raymarch, no unrelated glow.
  const mistMat=mat(worldVert,`varying vec3 vP,vN;uniform vec3 uHero;uniform float uHeroPower,uFade,uTime;
    void main(){float x=vP.x,z=vP.z;float mistShape=(.55+.25*sin(x*.035+z*.04)+.1*sin(z*.14-x*.1+uTime*.035));
    float mz=(z+90.)/140.,mx=x/55.;float fall=exp(-mz*mz-mx*mx);float glow=uHeroPower*exp(-dot(vP-uHero,vP-uHero)*.009);
    vec3 col=vec3(.012,.026,.049)+vec3(.100,.034,.007)*glow;gl_FragColor=vec4(col,clamp(mistShape*fall*.34,0.,.45));}`,{transparent:true,depthWrite:false,side:THREE.DoubleSide})
  const mistGeo=keep(new THREE.PlaneGeometry(180,390));for(let i=0;i<2;i++){const mist=new THREE.Mesh(mistGeo,mistMat);mist.rotation.x=-Math.PI/2;mist.position.set(0,2.1+i*2.2,-95);scene.add(mist)}
  const homes=new Float32Array(count*4)
  for(let i=0;i<count;i++){pPhase[i]=rnd()*TAU;homes[i*4]=(i===0?-2.45:(i%2?-1:1)*(4.2+rnd()*9));homes[i*4+1]=i===0?5.05:1.7+rnd()*3.5;homes[i*4+2]=i===0?0:-3-rnd()*32;homes[i*4+3]=i===0?2.5:.60+rnd()*.37}
  const dummy=new THREE.Object3D(); let verse=0,gather=0,reveal=0,fade=0,leave=0,approach=0,cameraLift=0,hadFull=0,floatTime=0
  function resize(w,h){eye.aspect=Math.max(.1,w/h);eye.updateProjectionMatrix()}
  function step(frame){
    const dt=Math.max(0,Math.min(.2,frame.dt||0)), m=frame.music||{}, full=clamp(m.after||0), rest=clamp(m.hush||0)
    approach=damp(approach,1,dt,.43); verse=damp(verse,clamp(((m.level||0)-.12)/.31),dt,.71)
    gather=damp(gather,Math.max(m.gather||0,m.build||0),dt,.76)
    hadFull=damp(hadFull,full,dt,full>hadFull?1.2:.19)
    const rising=full>.16||hadFull>.38
    reveal=damp(reveal,full>.08?1:(rest>.25?0:reveal),dt,full>.08?.47:.32)
    fade=damp(fade,full>.08?1:(rest>.25?0:fade),dt,full>.08?.82:.25)
    leave=damp(leave,!rising&&rest>.30&&approach>.95?1:0,dt,.25)
    cameraLift=damp(cameraLift,full>.1?1:(rest>.25?0:cameraLift),dt,full>.1?.39:.18)
    floatTime+=dt*(1-.82*gather)
    uniforms.uTime.value=floatTime;uniforms.uReveal.value=reveal;uniforms.uFade.value=fade;uniforms.uLeave.value=leave
    for(let i=0;i<count;i++){
      const k=i*4,s=homes[k+3],phase=pPhase[i],show=i===0?1: ease((verse-i*.046)/.34),restFade=1-.94*leave
      const x=homes[k]+.28*Math.sin(floatTime*.39+phase),y=homes[k+1]+show*(i===0?0:1.2)+reveal*(6+i*.22)+leave*22+.25*Math.sin(floatTime*.67+phase),z=homes[k+2]+.45*Math.sin(floatTime*.27+phase)
      amp[i]=show*restFade*(.82+.18*Math.sin(floatTime*3.0+phase))
      // An unlit lantern is below the water rather than a visible black object abruptly appearing.
      const ypos=y-(1-show)*8
      dummy.position.set(x,ypos,z);dummy.rotation.set(.075*Math.sin(floatTime*.59+phase),.12*Math.sin(floatTime*.14+phase),.10*Math.sin(floatTime*.43+phase));dummy.scale.setScalar(s);dummy.updateMatrix();near.setMatrixAt(i,dummy.matrix)
      dummy.position.y-=.40*s;dummy.updateMatrix();flame.setMatrixAt(i,dummy.matrix)
      dummy.position.set(x,.018,z+3.8+y*.36);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(.39*s,4.2+Math.max(0,y)*.92,1);dummy.updateMatrix();reflect.setMatrixAt(i,dummy.matrix)
      if(i===0){uniforms.uHero.value.set(x,ypos,z);uniforms.uHeroPower.value=amp[0]}
    }
    near.instanceMatrix.needsUpdate=flame.instanceMatrix.needsUpdate=reflect.instanceMatrix.needsUpdate=true
    paperGeo.attributes.aGlow.needsUpdate=wickGeo.attributes.aGlow.needsUpdate=reflectionGeo.attributes.aGlow.needsUpdate=true
    const portrait=Math.max(1,.50/eye.aspect), d=(125-104*approach+28*cameraLift)*portrait
    eye.position.set(1.2+1.4*Math.sin(frame.t*.065),5.2+36*cameraLift,d)
    eye.lookAt(-.45,5.2+6*cameraLift,-91*cameraLift)
  }
  resize(width,height);step({t:0,dt:0,music:{}})
  return {scene,eye,step,resize,dispose(){for(const r of resources)r.dispose()}}
}
