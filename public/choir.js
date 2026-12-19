// One folded sheet topology, two independent populations. Local coordinates
// are in units of the crossing radius. No camera-facing billboards.
window.makeChoir = function(THREE,scene,schoolFocus={value:0}){
  const center=new THREE.Vector3(), axis=new THREE.Vector3()
  const shared={
    schoolFocus,root:{value:center},course:{value:axis},song:{value:new THREE.Vector4()},
    phrase:{value:new THREE.Vector4()},bands:{value:new THREE.Vector2()}
  }
  const common=`
    uniform vec3 root,course;
    uniform vec4 song,phrase;
    uniform vec2 bands;
    uniform float schoolFocus;
    varying vec3 localP,eye;
    varying vec2 surface;
    varying float light,mask,role;
    const float tau=6.283185307;
    mat2 turn(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
  `
  const animal=`
    // An asymmetric current bends the spine. Evaluate it further in the
    // past for every point down the wake, including the trailing filaments.
    float row=floor((serial+1.)*.5), side=mod(serial,2.)*2.-1.;
    float leader=1.-step(.5,serial);
    float delay=mix(.082,.026,song.w)*row+randoms.y*.16*(1.-leader);
    float span=mix(.065+.064*randoms.x,.38+seed*.094,leader);
    float x=uv.x*2.-1., tip=abs(x);
    float chord=uv.y;
    float tail=smoothstep(.74,1.,chord);
    float fin=sin(min(chord/.78,1.)*3.14159);
    float width=mix(.16,1.,pow(max(0.,fin),.56))*(1.-tail)+tail*.009;
    float lengthwise=.42-chord*.98-.54*tip*tip*width-tail*1.48;
    float moment=age-delay-.32*chord-.78*tail;
    float beat=moment*(3.6+bands.x*.7)+randoms.z*.46;
    float stroke=sin(beat-tip*1.35)+.27*sin(beat*2.-tip*.91);
    float sweep=smoothstep(-1.75,3.9,moment);
    float path=(mix(sweep,smoothstep(-.88,2.65,moment),song.w)-.42)*2.06;
    float arch=sin(path*2.9+seed*tau);
    float bank=.38*arch+.61*side*(1.-leader)*sin(moment*.81+seed*tau)+.66*release;
    float lane=side*(.08+.034*row)*(.66+.57*seed)*(1.-leader);
    float braid=path*(2.5+seed*2.)+row*.26;
    vec2 offset=mix(vec2(lane,.14*sin(braid+row)),turn(braid)*vec2(lane,.045),smoothstep(.2,.87,seed));
    vec3 spine=vec3(path+.12*sin(path*3.),.14+.17*arch+.14*release,.08*cos(path*3.+seed));
    spine.yz+=offset*(1.-.42*gather);
    spine.x-=row*.029;
    vec2 wing=turn(bank)*vec2(x*width,stroke*.36*pow(tip,1.65)*width+.09*(1.-tip)*fin+.1*tail*sin(beat));
    vec3 p=spine+span*vec3(lengthwise,wing.y,wing.x+.11*sin(beat*.6)*tail);
    p.xz=turn(.58+.46*seed)*p.xz;
    p.xy=turn((seed-.5)*1.22)*p.xy;
    role=leader;
    mask=opacity*smoothstep(-2.4,-1.,moment+tail)*(.50+.50*leader);
    light=(.55+.36*bands.y+.75*exp(-abs(moment-.25)*2.7)+.32*release);
  `
  const spire=`
    // A double corolla. Each rib has its own hinge delay and striation,
    // but the space through the middle stays navigable.
    float k=serial/count, pair=mod(serial,2.);
    float r=uv.y, x=uv.x*2.-1.;
    // Hard attacks fan open in opposing ranks. A sustained lift
    // forms a continuous spiral with a high and a low end.
    float split=smoothstep(.24,.64,song.w);
    float phase=tau*k+seed*4.+split*.54*sin(2.*tau*k);
    float ripple=.5+.5*cos(3.*phase-2.4*age);
    float lengthwise=.68+.22*pair+.21*randoms.y+.1*cos(phase*5.);
    float hinge=smoothstep(0.,.96,age-.56*k)*release;
    float curl=.65*seed+.28*gather-.68*hinge;
    float arc=r*lengthwise;
    float petal=pow(max(.0,sin(r*3.14159)),.55);
    float radius=.63+arc*(.37-curl*.37)+.09*sin(arc*4.)+.043*pair;
    float lift=arc*(.93-.43*seed)-.52+curl*arc*arc*.75;
    lift+=mix(.39*sin(phase+seed*tau),.16*cos(phase*2.),split)*(.63+.37*gather);
    float width=(.04+.96*petal)*(.58+seed*.42)*3.55/count;
    float angle=phase+arc*(seed-.5)*1.6+(.14+.23*seed)*hinge;
    vec3 p=vec3(turn(angle)*vec2(radius+.036*abs(x)*petal,x*width),lift);
    p.z+=.028*sin(phase*6.+age)*arc+.057*petal*(1.-x*x);
    role=pair;
    light=.33+.36*bands.x+.52*gather+.38*ripple+1.14*exp(-abs(age-.52*k-.96*r)*5.);
    mask=opacity*(.67+.17*pair);
  `
  const skin=`
    float keel=exp(-abs(x)*21.);
    float fold=cos(12.*x+1.75*sin(y*7.));
    float vein=pow(.5+.5*cos(43.*abs(x)+9.*y+fold),12.);
    float scales=pow(.5+.5*cos(y*104.+sin(29.*x)*3.),5.);
    vec2 eyelet=vec2((abs(x)-.57)*1.08,(y-.38)*2.);
    float spot=length(eyelet);
    float iris=exp(-abs(spot-.115)*68.)+.45*exp(-abs(spot-.072)*130.);
    float border=exp(-15.*(1.-abs(x)))+exp(-32.*y);
    float ripple=pow(.5+.5*cos(y*15.-phrase.x*5.+x*x*4.),5.);
    vec3 pigment=mix(vec3(.014,.022,.082),opal*.42,.28+.23*fold+.36*facing);
    col=pigment+opal*(.31*vein+.16*scales+.23*ripple+.73*rim)*light;
    col+=gold*(iris+keel*(.6+.7*ripple)+border*(.48+.68*light));
    col+=vec3(.8,1.,1.)*exp(-spot*32.);
    col*=.88+.27*role;
  `
  const stone=`
    float ribs=abs(sin(x*8.-sign(x)*pow(y,2.)*3.));
    float veins=exp(-18.*ribs);
    float core=exp(-abs(x)*25.);
    float edge=exp(-26.*(1.-abs(x)));
    float lattice=smoothstep(.65,.86,sin(y*120.+abs(x)*12.))*step(.48,abs(x));
    float facet=.34+.33*sin(x*6.+y*4.)+.33*facing;
    vec3 base=mix(vec3(.008,.011,.054),opal*.24,facet);
    col=base+gold*(.32*veins+.77*core+edge+.3*lattice)*light;
    col+=opal*(.09+.41*rim+.19*role)*light;
    col+=vec3(1.,.88,.6)*pow(y,14.)*(.5+light);
  `
  function batch(name,n,shape,surface){
    const grid=new THREE.PlaneGeometry(1,1,24,26)
    const geo=new THREE.InstancedBufferGeometry()
    geo.index=grid.index
    geo.attributes=grid.attributes
    const values=new Float32Array(n*4)
    for(let i=0;i<n;i++){
      values[i*4]=i
      for(let j=1;j<4;j++){
        const s=Math.sin((i*4+j)*13.31)*6203.43
        values[i*4+j]=s-Math.floor(s)
      }
    }
    geo.setAttribute("member",new THREE.InstancedBufferAttribute(values,4))
    const uniforms={...shared,count:{value:n},opacity:{value:0}}
    const material=new THREE.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
      vertexShader:common+`
        attribute vec4 member;
        uniform float count,opacity;
        void main(){
          float serial=member.x;
          vec3 randoms=member.yzw;
          float seed=song.x, age=phrase.x, gather=phrase.y, release=phrase.z;
          vec3 right=normalize(cross(course,abs(course.y)>.93?vec3(1.,0.,0.):vec3(0.,1.,0.)));
          vec3 up=cross(right,course);
          ${shape}
          vec3 world=root+mat3(right,up,course)*p*song.y;
          localP=world;eye=cameraPosition-world;surface=uv;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }
      `,
      fragmentShader:common+`
        void main(){
          float x=surface.x*2.-1.,y=surface.y;
          vec3 normal=normalize(cross(dFdx(localP),dFdy(localP)));
          float facing=abs(dot(normal,normalize(eye)));
          float rim=pow(1.-clamp(facing,0.,1.),2.);
          vec3 opal=mix(vec3(.061,.84,.93),vec3(.76,.34,.99),smoothstep(.13,.84,.55*song.x+.45*phrase.w));
          opal=mix(opal,vec3(.19,.98,.56),.65*smoothstep(.42,.86,phrase.w));
          vec3 gold=mix(vec3(1.46,.56,.13),vec3(1.4,1.18,.78),song.z);
          vec3 col;
          ${surface}
          float fade=smoothstep(1.,6.,length(eye))*(1.-smoothstep(52.,82.,length(eye)));
          gl_FragColor=vec4(col*(1.-.42*schoolFocus),mask*fade*(1.-.62*schoolFocus));
        }
      `
    })
    const mesh=new THREE.Mesh(geo,material)
    mesh.name=name;mesh.visible=false;mesh.frustumCulled=false
    scene.add(mesh)
    return (weight,tier)=>{
      mesh.visible=weight>.001
      uniforms.opacity.value=weight
      geo.instanceCount=uniforms.count.value=tier===0?n/2:n
    }
  }
  const vault=batch("resonators",32,spire,stone)
  const sails=batch("procession",40,animal,skin)
  return (music,tier,event,sailPower,vaultPower)=>{
    if(event){
      center.copy(event.center);axis.copy(event.axis)
      shared.song.value.set(event.variation,event.radius,event.strength,event.attack)
      shared.phrase.value.set(event.age,event.gather,event.release,event.brilliance)
      shared.bands.value.set((music.drives?.['choir.low']?.value??0),(music.drives?.['choir.voice']?.value??0))
    }
    sails(sailPower,tier)
    vault(vaultPower,tier)
  }
}
