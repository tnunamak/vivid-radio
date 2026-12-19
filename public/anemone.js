// Petals and long feeding filaments share a single folded surface. Copy one
// pose per colony, then use the instance number to grow the individual parts.
window.makeAnemones=function(THREE,scene,schoolFocus={value:0}){
  const parts=24, capacity=12
  const grid=new THREE.PlaneGeometry(1,1,10,16)
  const geo=new THREE.InstancedBufferGeometry()
  geo.index=grid.index;geo.attributes=grid.attributes
  const location=new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4,false,parts)
  const state=new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4,false,parts)
  location.setUsage(THREE.DynamicDrawUsage);state.setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute("place",location);geo.setAttribute("state",state)
  geo.setAttribute("part",new THREE.InstancedBufferAttribute(Float32Array.from({length:capacity*parts},(_,i)=>i%parts),1))
  const uniforms={clock:{value:0},voice:{value:0},schoolFocus}
  const shared=`
    varying vec3 local,eye;
    varying vec2 surface;
    varying vec4 life;
    varying float branch,layer,tip;
    uniform float clock,voice,schoolFocus;
    const float tau=6.2831853;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  `
  const material=new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
    vertexShader:shared+`
      attribute vec4 place,state;
      attribute float part;
      void main(){
        float gene=state.x, bloom=state.y, reply=state.z;
        float u=uv.x*2.-1., v=uv.y;
        branch=step(16.,part);
        layer=step(8.,part)*(1.-branch);
        float a=mod(part,8.)*tau/8.+layer*.393+gene*tau;
        float curl=.5+.5*sin(3.*a+clock*.44+gene*8.);
        float reach=(.67+.34*curl)*mix(1.,.72,layer);
        float tipFold=sin(v*3.14159);
        float angle=.24+bloom*(1.47+.35*gene)-layer*.48+.18*curl;
        float bend=v*(angle+.52*tipFold)+reply*.27*v;
        float width=(.21+.27*gene)*pow(max(0.,tipFold),.72)*(.58+.42*bloom);
        float r=.06+reach*v*sin(bend)+width*u*u*.29;
        float z=reach*v*cos(bend)+.22*tipFold-.11*u*u*width;
        vec3 p=vec3(r,width*u,z);
        if(branch>.5){
          // A staggered plume trails from the reverse face of each flower.
          float phase=clock*.84+gene*12.+part*.53;
          p.x=.04+v*(.51+.31*gene)+.21*sin(phase-v*5.)*v;
          p.y=.19*sin(phase*.84+v*7.)*v+u*(.014+.033*pow(v,8.));
          p.z=-v*(1.06+.91*curl)-.12*sin(phase+v*8.)*v;
        }
        p.xy=rot(a+v*(gene-.37)*1.47+clock*.057)*p.xy;
        p.xz=rot(gene*4.1-1.19+.1*sin(clock*.2))*p.xz;
        p.yz=rot(.47+.56*sin(gene*tau)+voice*.11)*p.yz;
        local=p;surface=vec2(u,v);life=state;tip=curl;
        vec3 point=place.xyz+place.w*p;
        eye=cameraPosition-point;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:shared+`
      void main(){
        float u=abs(surface.x),v=surface.y,seed=life.x;
        vec3 N=normalize(cross(dFdx(local),dFdy(local)));
        vec3 V=normalize(eye);
        float rim=pow(1.-clamp(abs(dot(N,V)),0.,1.),2.);
        float lambert=abs(dot(N,normalize(vec3(-.42,.7,.5))));
        vec3 pearl=vec3(1.46,1.17,.73);
        vec3 fire=mix(vec3(1.25,.27,.09),vec3(1.2,.78,.32),seed);
        vec3 glass=mix(vec3(.94,.094,.16),vec3(.12,.69,.56),smoothstep(.18,.79,seed));
        float thread=pow(.5+.5*cos(28.*u+7.*v+1.6*sin(v*8.)),11.);
        float seam=exp(-u*31.)+.84*exp(-abs(u-.95)*42.);
        float runner=exp(-abs(v-.91*life.z)*10.)*life.z;
        float droplets=pow(.5+.5*cos(v*89.+clock*1.4+tip*5.),14.);
        float heart=exp(-v*7.)*(1.+life.w);
        vec3 color=vec3(.013,.015,.067)+glass*(.07+.27*lambert+.15*tip+.53*rim);
        color+=glass*(thread*.45+layer*.16)+fire*(.46+life.z)*seam;
        color+=pearl*(heart+.95*runner*(thread+.23)+droplets*.4*seam);
        float grain=pow(.5+.5*sin(76.*u+v*22.+2.*sin(v*16.)),7.);
        float edge=exp(-abs(v-.78)*14.)*thread;
        color+=fire*(grain*.13+.75*edge+life.z*thread*.57);
        color*=.72+.35*lambert+.16*tip;
        float opacity=.78+.18*rim+.19*seam+.13*thread;
        if(branch>.5){
          float bead=pow(.5+.5*cos(42.*v+tip*12.-clock*1.7),10.);
          color=glass*.85+fire*(.23+.4*life.w)+pearl*(bead+runner+pow(v,13.));
          opacity=(1.-smoothstep(.18,1.,u))*(.49+.51*bead);
        }
        gl_FragColor=vec4(color,clamp(opacity,0.,1.)*smoothstep(.55,2.6,length(eye))*(1.-.65*schoolFocus));
      }`
  })
  const mesh=new THREE.Mesh(geo,material)
  mesh.name="windflowers";mesh.renderOrder=2;mesh.frustumCulled=false
  scene.add(mesh)
  return (t,music,tier,sites)=>{
    let n=0
    for(const s of sites){
      if(!s.visible || s.size<.035)continue
      location.setXYZW(n,s.position.x,s.position.y,s.position.z,s.size)
      state.setXYZW(n,s.gene,s.open,s.answer,s.nectar)
      n++
    }
    uniforms.clock.value=t;uniforms.voice.value=(music.drives?.['anemone.voice']?.value??0)
    location.needsUpdate=state.needsUpdate=true
    geo.instanceCount=n*parts;mesh.visible=n>0
  }
}
