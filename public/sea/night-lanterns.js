// A valley which first holds a single light, then reveals a whole river of lights behind the ridge.
export const about = {name:'lanterns', says:'one paper lantern becomes a golden river rising over the dark mountains'}
const TAU = Math.PI*2, clamp = x => Math.max(0,Math.min(1,x))
const ease = x => { x=clamp(x); return x*x*(3-2*x) }
const damp = (x,y,dt,k) => x+(y-x)*(1-Math.exp(-dt*k))
export function create({THREE,quality={},seed,width,height}) {
  const scene=new THREE.Scene(), eye=new THREE.PerspectiveCamera(46,width/height,.15,820), resources=new Set()
  scene.background=new THREE.Color(.0025,.005,.012)
  let state=seed|0; const rnd=()=>{state=state+0x6D2B79F5|0; let v=Math.imul(state^state>>>15,1|state); v=v+Math.imul(v^v>>>7,61|v)^v; return ((v^v>>>14)>>>0)/4294967296}
  const detail=Number.isFinite(quality.detail)?clamp(quality.detail):.5, count=13, farN=5200+Math.round(detail*2400), bodyN=220+Math.round(detail*100)
  const keep=x=>{resources.add(x);return x}, uniforms={uTime:{value:0},uReveal:{value:0},uFade:{value:0},uLeave:{value:0},uHero:{value:new THREE.Vector3(-4,5,0)},uHeroPower:{value:.65},uCamera:{value:0},uPixels:{value:height}}
  const mat=(vertexShader,fragmentShader,extra={})=>keep(new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,...extra}))
  const worldVert=`varying vec3 vP,vN; void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
  const fog=`vec3 distanceTint(vec3 c,vec3 p){float f=1.-exp(-distance(cameraPosition,p)*.007);return mix(c,vec3(.012,.021,.041),f*.82);}`
  const riverLight=`float riverLight(vec3 p){
    float z=-p.z,span=7.+max(0.,z)*.073;
    float c=(sin(z*.034)*.72+.24*sin(z*.016+1.1))*span,wind=3.1+max(0.,z)*.012;
    float c0=c+uReveal*wind*sin(uTime*.15+z*.028);
    float c1=c+uReveal*wind*sin(uTime*.15+.16+z*.028);
    float c2=c+uReveal*wind*sin(uTime*.15+.32+z*.028);
    float c3=c+uReveal*wind*sin(uTime*.15+.48+z*.028);
    float stretch=.82+.18*sin(z*.041+.6)*sin(z*.013-1.9);
    float a=exp(-pow(abs((p.x-c1+span*(.68-.11*sin(z*.026+1.7)))/(span*.25*stretch)),2.));
    float b=exp(-pow(abs((p.x-c2-span*(.68+.11*sin(z*.026+3.4)))/(span*.26*stretch)),2.));
    float d=exp(-pow(abs((p.x-c3-span*(1.84+.11*sin(z*.026+5.1)))/(span*.28*stretch)),2.));
    float e=exp(-pow(abs((p.x-c0+span*(1.95-.11*sin(z*.026)))/(span*.26*stretch)),2.));
    return max(max(a*.85,b*.78),max(d*.56,e*.52))*smoothstep(10.,48.,z);
  }`
  const hillsMat=mat(worldVert,`varying vec3 vP,vN; uniform vec3 uHero; uniform float uHeroPower,uFade,uReveal,uTime; `+fog+riverLight+`
    void main(){
    // The hills are sculpted silhouettes, not bright polygon faces. Colour
    // follows a continuous altitude/distance field across intersecting ridges.
    vec3 d=uHero-vP;float h=uHeroPower/(1.+dot(d,d)*.070);
    float layers=smoothstep(36.,400.,-vP.z);
    float altitude=smoothstep(-.1,7.2,vP.y);
    float air=.78+.22*smoothstep(3.,24.,vP.y+1.3*sin(vP.x*.065+vP.z*.043));
    vec3 low=vec3(.003,.006,.013);
    vec3 high=mix(vec3(.0045,.009,.022),vec3(.020,.034,.054),layers)*air;
    vec3 c=mix(low,high,altitude)+vec3(.073,.031,.010)*h*altitude;
    float spill=riverLight(vP)*uFade*smoothstep(.03,.72,uReveal);
    float slope=.38+.62*smoothstep(1.,17.,vP.y);
    c+=vec3(.028,.014,.007)*spill*slope*altitude;
    // A faint blue-grey air layer obscures the bases instead of separately
    // colouring each piece of terrain.
    float dist=distance(cameraPosition,vP),baseMist=(1.-altitude)*smoothstep(50.,240.,dist);
    c=mix(c,vec3(.009,.016,.032),baseMist*.34);
    gl_FragColor=vec4(distanceTint(c,vP),1.);}`)
  // Continuous ridges, not flat silhouettes; two long slopes and a gate across the distant valley.
  function ridge(side,far,layer=0) {
    const P=[],I=[], seg=Math.round(150+40*detail), across=Math.round(20+8*detail), off=rnd()*TAU
    for(let i=0;i<=seg;i++){
      const s=i/seg,z=far?-65-layer*80-18*Math.sin(s*4.7+off)-6*Math.sin(s*9.1+off):48-550*s
      const ctr=far?(-112+224*s):side*(36+8*Math.sin(s*6.5+off)+2.3*Math.sin(s*16.7+off))
      const profile=far?(5+11*Math.pow(Math.abs(s-.5)*2,1.55)+3.6*Math.sin(s*6.9+off)**2+layer*2.2):(10+8*Math.sin(s*5.1+off)**2+3.0*Math.cos(s*10.3+off)**2)
      const high=profile*ease(s/.12)*ease((1-s)/.12)
      for(let j=0;j<=across;j++){
        const u=j/across, rise=Math.pow(Math.max(0,Math.sin(u*Math.PI)),1.55), h=rise*high*(.97+.03*Math.sin(u*6+s*10+off))
        P.push(far?ctr:ctr+side*(u-.5)*43, h-.6, far?z+(u-.5)*26:z)
      }
    }
    for(let i=0;i<seg;i++)for(let j=0;j<across;j++){const a=i*(across+1)+j,b=a+across+1;I.push(a,b,a+1,a+1,b,b+1)}
    const g=keep(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals()
    const m=new THREE.Mesh(g,hillsMat);m.material.side=THREE.DoubleSide;scene.add(m)
  }
  ridge(-1,false);ridge(1,false);ridge(0,true);ridge(0,true,1);ridge(0,true,2);ridge(0,true,3);ridge(0,true,4)
  const waterMat=mat(worldVert,`varying vec3 vP,vN;uniform float uTime,uHeroPower,uFade,uReveal;uniform vec3 uHero; `+fog+riverLight+`
    void main(){vec3 d=uHero-vP;float r2=dot(d,d);float nearL=uHeroPower/(1.+r2*.065);
    float waves=.5+.5*sin(vP.z*2.4+.75*sin(vP.x*.31)+uTime*.20);
    float ripples=.5+.5*sin(vP.z*6.1+vP.x*.13+.8*sin(vP.x*.24)+uTime*.16);
    float dist=distance(cameraPosition,vP);
    vec3 ray=normalize(vP-cameraPosition);
    float calm=(1.-smoothstep(.045,.18,abs(ray.x)))*(1.-smoothstep(24.,120.,dist));
    vec3 c=vec3(.0018,.0038,.009)+vec3(.035,.015,.004)*nearL*(.52+.48*waves);
    float depth=clamp(dist/280.,0.,1.); c=mix(c,vec3(.006,.015,.029),depth*.58);
    float spill=riverLight(vP)*uFade*smoothstep(.03,.65,uReveal);
    float reflection=(.10+.43*waves+.15*ripples)*(1.-.61*calm);
    float breakup=.55+.45*smoothstep(.18,.82,.5+.5*sin(vP.z*.44+2.4*sin(vP.x*.20+vP.z*.07)));
    c+=vec3(.046,.023,.009)*spill*reflection*breakup;
    float thin=pow(clamp(spill,0.,1.),2.6)*(1.-.78*calm);
    c+=vec3(.085,.046,.016)*thin*breakup*(.14+.56*waves);
    // Long, tapering reflected pool tied to the actual nearby warm paper.
    vec2 back=cameraPosition.xz-uHero.xz;
    float sight=max(.01,length(back));back/=sight;
    vec2 q=vP.xz-uHero.xz;
    float along=dot(q,back),crossing=q.x*back.y-q.y*back.x;
    float path=exp(-pow(abs(crossing)/(.34+.062*max(0.,along)),2.))
      *smoothstep(.15,1.3,along)*(1.-smoothstep(6.,min(17.,sight*.91),along));
    c+=vec3(.065,.030,.010)*path*uHeroPower*(.35+.65*waves);
    c+=vec3(.005,.011,.018)*smoothstep(85.,260.,dist)*(1.-.45*spill);
    gl_FragColor=vec4(c,1.);}`)
  const water=new THREE.Mesh(keep(new THREE.PlaneGeometry(1000,1000)),waterMat);water.rotation.x=-Math.PI/2;water.position.set(0,0,-260);scene.add(water)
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
    void main(){vec3 V=normalize(cameraPosition-vP);float a=vUV.x*6.2831853,s=vUV.y;float flick=.95+.05*sin(uTime*1.1+vA+.7*sin(uTime*1.9+vA));
    vec3 wick=vec3(.065*sin(uTime*4.1+vA),-.42,.065*cos(uTime*3.7+vA));vec3 d=vQ-wick;
    float lateral=dot(d.xz,d.xz), hotBand=exp(-abs(d.y)*3.4);float light=vG*flick*(.045+.955*hotBand)/(.20+1.2*lateral);float edge=pow(max(0.,1.-abs(dot(normalize(vN),V))),1.6);
    float fold=pow(.5+.5*cos(a*8.+.24*sin(s*8.+a)+.2*sin(a*3.+vA)),12.);float rim=max(pow(1.-s,19.),pow(s,16.));
    float fiber=.63*sin(a*93.+s*12.+1.5*sin(s*61.))+.37*sin(s*173.+2.*sin(a*17.));
    float fiberAA=1.-smoothstep(.001,.022,length(fwidth(vUV)));fiber*=fiberAA;
    float stain=pow(.5+.5*sin(a*3.+s*8.+vA+sin(a*2.-s*17.)),3.)*.29;
    vec3 paper=mix(vec3(.22,.039,.005),vec3(1.66,.76,.19),clamp(hotBand*.79+edge*.13,0.,1.));vec3 c=vec3(.022,.006,.002)*(1.-.66*rim)+paper*light*.62;
    float soot=(1.-smoothstep(.0,.10,s))*(.45+.55*pow(.5+.5*sin(a*7.+vA),2.));
    c*= (1.-.28*fold)*(1.-.77*rim)*(1.-stain+.10*fiber)*(1.-.20*soot);
    c+=vec3(.12,.040,.010)*rim*vG*hotBand*.15;
    gl_FragColor=vec4(distanceTint(c,vP),1.);}`,{side:THREE.DoubleSide})
  const wickMat=mat(nearVert,`varying vec3 vP,vN,vQ;varying float vG,vA;uniform float uTime;
    void main(){float pulse=.95+.05*sin(uTime*1.3+vA+sin(uTime*.8));float tip=clamp((vQ.y+.12)*2.1,0.,1.);
      gl_FragColor=vec4(mix(vec3(3.8,1.95,.61),vec3(1.8,.38,.055),tip)*vG*pulse,1.);}`)
  const near=new THREE.InstancedMesh(paperGeo,paperMat,count), flame=new THREE.InstancedMesh(wickGeo,wickMat,count)
  near.frustumCulled=flame.frustumCulled=false;scene.add(near,flame)
  const reflectionGeo=keep(new THREE.PlaneGeometry(2,2));attrs(reflectionGeo)
  const reflV=`attribute float aGlow,aPhase;varying vec2 vUV;varying float vG,vA;void main(){vUV=uv;vG=aGlow;vA=aPhase;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`
  const reflF=`varying vec2 vUV;varying float vG,vA;uniform float uTime;
    void main(){vec2 p=vUV*2.-1.;float w=.13+.20*vUV.y+.045*sin(p.y*9.+vA), drift=.15*sin(p.y*15.+vA+uTime*.38);
    float sideDist=(p.x-drift)/w;float line=exp(-sideDist*sideDist);
    float broken=.5+.25*sin(p.y*18.+vA+uTime*.37+2.*sin(p.y*7.+vA))+.15*sin(p.y*41.-vA*.6);
    float cut=smoothstep(.22,.76,broken);
    float fade=pow(max(0.,1.-abs(p.y)),.92)*(.79+.21*cos(p.y*7.+vA));gl_FragColor=vec4(vec3(.64,.31,.105)*line*(.12+.88*cut)*fade*vG*.76,1.);}`
  const additive={transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}
  const reflect=new THREE.InstancedMesh(reflectionGeo,mat(reflV,reflF,additive),count);reflect.frustumCulled=false;scene.add(reflect)
  // Wind rivers follow the valleys. Store their seed positions once: the
  // same stream law moves both the paper bodies and the tiny distant flames.
  function streamData(amount,physical=false){
    const p=new Float32Array(amount*3),a=new Float32Array(amount*4)
    for(let i=0;i<amount;i++){
      const band=i%5,z=band===4?-230-rnd()*(physical?190:370):-35-Math.pow(rnd(),physical?.82:1.08)*(physical?347:565)
      const spanZ=-z,spread=7+spanZ*.073,centre=(Math.sin(spanZ*.034)*.72+.24*Math.sin(spanZ*.016+1.1))*spread
      const route=[-1.95,-.68,.68,1.84,0][band]+.11*Math.sin(spanZ*.026+band*1.7)
      const swelling=ease(.43+.30*Math.sin(z*.041+band)+.19*Math.sin(z*.013+band*2.1)+.12*Math.sin(z*.071+band*3.3))
      const width=spread*(.11+.27*swelling),skew=(rnd()-.5)*(rnd()>.66?1.25:.73)+.07*Math.sin(z*.067+band)
      const x=centre+route*spread+skew*width
      const order=.015+.35*rnd()+.10*(band/4)+.24*(-z-35)/565
      p[i*3]=x;p[i*3+1]=.35+rnd()*2.8;p[i*3+2]=z
      const high=[32,44,58,39,71][band]+9*Math.sin(z*.021+band*.8)+4.5*Math.sin(z*.033+band*2.1)+2.2*Math.sin(z*.057+band*1.3)+(-z-35)*.027
      a[i*4]=order;a[i*4+1]=band*TAU+rnd()*TAU;a[i*4+2]=high+(9+16*swelling)*(rnd()-.5);a[i*4+3]=.32+Math.pow(rnd(),1.4)*.68
    }
    return {p,a}
  }
  const far=streamData(farN),points=far.p,params=far.a
  const farGeo=keep(new THREE.BufferGeometry());farGeo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));farGeo.setAttribute('aLantern',new THREE.Float32BufferAttribute(params,4))
  const flight=`uniform float uTime,uReveal,uFade,uLeave;
    float emerge(vec4 a){return smoothstep(a.x-.15,a.x+.18,uReveal);}
    vec3 fly(vec3 p,vec4 a){
      float e=emerge(a),span=3.1+max(0.,-p.z)*.012,band=floor(a.y/6.2831853);
      p.x+=span*sin(uTime*.15+band*.16-p.z*.028)*e+.65*sin(uTime*.22+a.y)*e;
      p.z+=e*4.5*sin(uTime*.13+band*.21);
      p.y+=e*(a.z+1.3*sin(uTime*.21+band+p.z*.018)+.65*sin(uTime*.37+a.y))+uLeave*(18.+a.z*.35);
      return p;
    }
    float glow(vec4 a){return emerge(a)*uFade*a.w*(.95+.05*sin(uTime*.85+a.y));}`
  const pointMat=mat(`attribute vec4 aLantern;uniform float uPixels;varying float vG; `+flight+`
    void main(){vec3 p=fly(position,aLantern);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(uPixels*(.15+.34*aLantern.w)/max(1.,-mv.z),1.4,5.8);
      vG=glow(aLantern)*exp(-max(0.,-mv.z)*.00072)*(.66+.34*smoothstep(18.,65.,-mv.z));}`,
    `varying float vG;void main(){float r=length(gl_PointCoord-.5)*2.;float s=exp(-r*r*3.1)*(1.-smoothstep(.61,1.,r));gl_FragColor=vec4(vec3(4.7,2.4,.62)*s*vG,1.);}`,additive)
  const river=new THREE.Points(farGeo,pointMat);river.frustumCulled=false;scene.add(river)
  // Hundreds of genuine paper mesh bodies, not flat point sprites.
  const cloud=streamData(bodyN,true),bp=[],bu=[],bi=[],BR=16,BH=10
  for(let j=0;j<=BH;j++){
    const s=j/BH,rad=.37+.28*Math.pow(Math.max(0,Math.sin(Math.PI*s)),.90)
    for(let i=0;i<=BR;i++){
      const a=i/BR*TAU;bp.push(rad*Math.cos(a),(s-.5)*1.48,rad*Math.sin(a));bu.push(i/BR,s)
    }
  }
  for(let j=0;j<BH;j++)for(let i=0;i<BR;i++){
    const p=j*(BR+1)+i,q=p+BR+1;bi.push(p,p+1,q,p+1,q+1,q)
  }
  const bodyGeo=keep(new THREE.InstancedBufferGeometry());bodyGeo.setAttribute('position',new THREE.Float32BufferAttribute(bp,3));bodyGeo.setAttribute('uv',new THREE.Float32BufferAttribute(bu,2));bodyGeo.setIndex(bi);bodyGeo.setAttribute('aBase',new THREE.InstancedBufferAttribute(cloud.p,3));bodyGeo.setAttribute('aLantern',new THREE.InstancedBufferAttribute(cloud.a,4));bodyGeo.instanceCount=bodyN
  const bodyMat=mat(`attribute vec3 aBase;attribute vec4 aLantern;varying vec2 vUV;varying float vG,vA;varying vec3 vP;
    `+flight+`
    void main(){
      float size=.43+.94*aLantern.w+1.0*smoothstep(.84,.99,aLantern.w);
      vec3 p=position*size;float a=.20*sin(uTime*.24+aLantern.y),cs=cos(a),sn=sin(a);
      p.xy=mat2(cs,-sn,sn,cs)*p.xy;
      p+=fly(aBase,aLantern);vUV=uv;vG=glow(aLantern);vA=aLantern.y;vP=p;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    `varying vec2 vUV;varying float vG,vA;varying vec3 vP;
    void main(){
      if(vG<.015)discard;
      float s=vUV.y,fold=.66+.34*cos(vUV.x*50.265+s*1.9+vA);
      float burn=exp(-abs(s-.18)*3.3),rim=max(pow(s,10.),pow(1.-s,13.));
      float paper=.83+.17*sin(vUV.x*15.+s*8.+vA);
      float wrap=.66+.34*(.5+.5*cos(vUV.x*6.2831853+vA*.29));
      float near=distance(cameraPosition,vP),glare=.65+.35*smoothstep(18.,65.,near);
      vec3 gel=mix(vec3(.22,.064,.025),vec3(2.04,1.19,.43),burn*wrap);
      float seam=pow(.5+.5*cos(vUV.x*37.699+s*2.+vA),9.);
      vec3 c=gel*fold*paper*vG*(1.-.87*rim)*glare;
      c+=vec3(.13,.057,.020)*burn*(1.-rim)*seam*vG;
      gl_FragColor=vec4(c*exp(-near*.0007),1.);
    }`,{side:THREE.DoubleSide})
  const bodies=new THREE.Mesh(bodyGeo,bodyMat);bodies.frustumCulled=false;scene.add(bodies)
  // Quiet stars remain faint and fixed far behind the valley.
  const skyDots=new Float32Array(210*3)
  for(let i=0;i<210;i++){skyDots[i*3]=(rnd()-.5)*480;skyDots[i*3+1]=28+rnd()*230;skyDots[i*3+2]=-650-rnd()*30}
  const skyGeo=keep(new THREE.BufferGeometry());skyGeo.setAttribute('position',new THREE.BufferAttribute(skyDots,3))
  const stars=new THREE.Points(skyGeo,mat('void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=1.2;}','void main(){gl_FragColor=vec4(.10,.15,.20,1.);}'));stars.frustumCulled=false;scene.add(stars)
  // Rather than putting identical reflection stripes below every point,
  // sample a sparse subset. These thin broken bands have independent lengths,
  // irregular breakup, and drift along the same wind paths.
  const strips=keep(new THREE.InstancedBufferGeometry()),rc=Math.floor(farN/4),rp=new Float32Array(rc*3),ra=new Float32Array(rc*4)
  for(let i=0;i<rc;i++){const j=i*4;for(let k=0;k<3;k++)rp[i*3+k]=points[j*3+k];for(let k=0;k<4;k++)ra[i*4+k]=params[j*4+k]}
  strips.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));strips.setIndex([0,1,2,1,3,2]);strips.setAttribute('aBase',new THREE.InstancedBufferAttribute(rp,3));strips.setAttribute('aLantern',new THREE.InstancedBufferAttribute(ra,4));strips.instanceCount=rc
  const stripsMat=mat(`attribute vec3 aBase;attribute vec4 aLantern;varying vec2 vUV;varying float vG,vA;`+flight+`
    void main(){
      vec3 p=fly(aBase,aLantern);p.y=.026;vUV=position.xy*.5+.5;vA=aLantern.y;vG=glow(aLantern)*.27;
      float bend=.16*sin(vA*.9)+.10*cos(vA*1.3);
      p.x+=.21*sin(vA*2.7)+position.x*(.073+aLantern.w*.14)+position.y*bend+position.y*position.y*.08*sin(vA);
      p.z+=.9*sin(vA*1.6)+position.y*(1.1+aLantern.w*4.2+2.*sin(vA)*sin(vA));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,`varying vec2 vUV;varying float vG,vA;uniform float uTime;
    void main(){
      vec2 p=vUV*2.-1.;float sway=.10*sin(p.y*9.+vA)+.085*sin(p.y*19.-vA*.71+uTime*.19);
      float w=.17+.10*sin(p.y*5.+vA*.6);
      float lateral=(p.x-sway)/max(.07,w),line=exp(-lateral*lateral);
      float broken=.51+.26*sin(p.y*13.+vA)+.15*sin(p.y*29.+vA*.83)+.08*sin(p.y*51.+uTime*.21);
      float cut=smoothstep(.34,.75,broken)*(1.-smoothstep(.62,1.,abs(p.y)));
      gl_FragColor=vec4(vec3(.55,.29,.096)*line*cut*vG,1.);
    }`,{...additive,side:THREE.DoubleSide})
  const distantReflections=new THREE.Mesh(strips,stripsMat);distantReflections.frustumCulled=false;scene.add(distantReflections)
  // Thin, soft mist over a dark basin. Just two horizontal planes, no raymarch, no unrelated glow.
  const mistMat=mat(worldVert,`varying vec3 vP,vN;uniform vec3 uHero;uniform float uHeroPower,uFade,uReveal,uTime;`+riverLight+`
    void main(){float x=vP.x,z=vP.z;float mistShape=(.55+.25*sin(x*.035+z*.04)+.1*sin(z*.14-x*.1+uTime*.035));
    float mz=(z+155.)/235.,mx=x/92.;float fall=exp(-mz*mz-mx*mx);float glow=uHeroPower*exp(-dot(vP-uHero,vP-uHero)*.009);
    float spill=riverLight(vP)*uFade*smoothstep(.03,.72,uReveal);
    vec3 col=vec3(.012,.026,.049)+vec3(.10,.034,.007)*glow+vec3(.083,.041,.014)*spill;
    gl_FragColor=vec4(col,clamp(mistShape*fall*(.30+.12*spill),0.,.48));}`,{transparent:true,depthWrite:false,side:THREE.DoubleSide})
  const mistGeo=keep(new THREE.PlaneGeometry(260,620));for(let i=0;i<4;i++){const mist=new THREE.Mesh(mistGeo,mistMat);mist.rotation.x=-Math.PI/2;mist.position.set(0,2.1+i*i*2.5,-190);scene.add(mist)}
  const homes=new Float32Array(count*4)
  for(let i=0;i<count;i++){pPhase[i]=rnd()*TAU;homes[i*4]=(i===0?-3.2:(i%2?-1:1)*(4.2+rnd()*9));homes[i*4+1]=i===0?5.05:1.7+rnd()*3.5;homes[i*4+2]=i===0?0:-3-rnd()*32;homes[i*4+3]=i===0?2.05:.60+rnd()*.37}
  const dummy=new THREE.Object3D(); let verse=0,gather=0,reveal=0,fade=0,leave=0,approach=0,cameraLift=0,hadFull=0,floatTime=0,released=false
  function resize(w,h){eye.aspect=Math.max(.1,w/h);eye.updateProjectionMatrix();uniforms.uPixels.value=h}
  function step(frame){
    const dt=Math.max(0,Math.min(.2,frame.dt||0)), m=frame.music||{}, full=clamp(m.after||0), rest=clamp(m.hush||0)
    approach=damp(approach,1,dt,.43); verse=damp(verse,clamp(((m.level||0)-.12)/.31),dt,.71)
    gather=damp(gather,Math.max(m.gather||0,m.build||0),dt,.76)
    hadFull=damp(hadFull,full,dt,full>hadFull?1.2:.19)
    if(full>.1||(m.release||0)>.15)released=true
    const departing=released&&rest>.22&&full<.46
    reveal=damp(reveal,released?1:0,dt,.52)
    fade=damp(fade,released&&!departing?1:0,dt,released&&!departing?.72:1.65)
    if(departing&&fade<.007)fade=0
    leave=damp(leave,departing?1:0,dt,.77)
    cameraLift=damp(cameraLift,released?1:0,dt,.26)
    floatTime+=dt*(1-.82*gather)
    uniforms.uTime.value=floatTime;uniforms.uReveal.value=reveal;uniforms.uFade.value=fade;uniforms.uLeave.value=leave
    for(let i=0;i<count;i++){
      const k=i*4,s=homes[k+3],phase=pPhase[i],show=i===0?1: ease((verse-i*.046)/.34),restFade=i===0?1-ease((leave-.85)/.145):1-ease(leave*2.8)
      const x=homes[k]+.28*Math.sin(floatTime*.39+phase),y=homes[k+1]+show*(i===0?0:1.2)+reveal*(6+i*.22)+leave*(i===0?52:16)+.25*Math.sin(floatTime*.67+phase),z=homes[k+2]+.45*Math.sin(floatTime*.27+phase)-(i===0?cameraLift*142:cameraLift*35)
      amp[i]=show*restFade*(.95+.05*Math.sin(floatTime*.81+phase))
      // An unlit lantern is below the water rather than a visible black object abruptly appearing.
      const ypos=y-(1-show)*8
      dummy.position.set(x,ypos,z);dummy.rotation.set(.095*Math.sin(floatTime*.59+phase),.16*Math.sin(floatTime*.14+phase),i===0?.18+.08*Math.sin(floatTime*.33+phase):.10*Math.sin(floatTime*.43+phase));dummy.scale.setScalar(s);dummy.updateMatrix();near.setMatrixAt(i,dummy.matrix)
      dummy.position.y-=.40*s;dummy.updateMatrix();flame.setMatrixAt(i,dummy.matrix)
      dummy.position.set(x,.018,z+3.8+y*.36);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(.39*s,4.2+Math.max(0,y)*.92,1);dummy.updateMatrix();reflect.setMatrixAt(i,dummy.matrix)
      if(i===0){uniforms.uHero.value.set(x,ypos,z);uniforms.uHeroPower.value=amp[0]}
    }
    near.instanceMatrix.needsUpdate=flame.instanceMatrix.needsUpdate=reflect.instanceMatrix.needsUpdate=true
    paperGeo.attributes.aGlow.needsUpdate=wickGeo.attributes.aGlow.needsUpdate=reflectionGeo.attributes.aGlow.needsUpdate=true
    const portrait=Math.max(1,.50/eye.aspect), d=(125-104*approach)*portrait-122*cameraLift
    eye.position.set(1.2+1.4*Math.sin(floatTime*.065),5.2+50*cameraLift,d)
    eye.lookAt(-.45,5.2+34*cameraLift,(d-118)*cameraLift)
  }
  resize(width,height);step({t:0,dt:0,music:{}})
  return {scene,eye,step,resize,dispose(){for(const r of resources)r.dispose()}}
}
