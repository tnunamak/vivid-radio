// The school stays in camera-scale coordinates. Sector IDs are absolute so
// turning back brings the same formations into view, even across a boundary.
window.createVoyage = function (THREE, scene) {
  const V = THREE.Vector3;
  const origin = new V(), velocity = new V(0,0,-2.65), forward = new V();
  const music = {bass:0,mid:0,air:0,energy:0,pulse:0};
  const field = {
    origin:{value:origin}, clock:{value:0}, low:{value:0}, voice:{value:0},
    air:{value:0}, pulse:{value:0}, front:{value:-10}, source:{value:new V()},
  };
  const smooth = (value,goal,rate,dt) => value+(goal-value)*(1-Math.exp(-rate*dt));
  const wrap = (x,length) => x-length*Math.floor(x/length+.5);
  const seed = n => { const k=Math.sin(n*35.13+7.01)*46131.72; return k-Math.floor(k); };
  const local = new V();
  const landmarks = [
    [window.makeOrrery, 3.6, 10.4, -27],
    [window.makePalace, -2.7, 1, -67],
    [window.makePollinator, 1, 6.2, -108],
    [window.makeArbor, -3.9, 8.3, -149],
    [window.makeCetacean, 0, 8, -191],
  ].map(([build,x,y,z],i)=>{
    const node = new THREE.Group();
    scene.add(node);
    const update=build(THREE,node,13+i*17);
    // The eye can enter any solid during free flight. Dissolve only the
    // nearest surfaces, keeping depth testing on the rest of the landmark.
    node.traverse(mesh=>{
      const mat=mesh.material;
      if(!mat?.isShaderMaterial || mat.transparent || mat.userData.nearFade)return;
      mat.userData.nearFade=true;
      mat.fragmentShader=mat.fragmentShader.replace(/void main\s*\(\s*\)\s*\{/, `void main(){
        float nearCover=smoothstep(1.3,6.0,1./gl_FragCoord.w);
        if(nearCover<1. && nearCover<=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
      `);
    });
    return {node,x,y,z,update};
  });

  // Each landmark has one representative in the nearest periodic cell.
  // The outer shell contracts before a hand-off, entirely outside the near field.
  function stage(t,camera) {
    for(const [i,body] of landmarks.entries()){
      const {node,x,y,z,update}=body;
      const sx=Math.round((origin.x-x)/112), sy=Math.round((origin.y-y)/112);
      const sz=Math.round((origin.z-z)/208);
      const id=sx*1723+sy*677+sz*59;
      const roll=i===0 ? .31 : i===2 || i===4 ? .9 : 5.8;
      const turn=id ? (seed(id+i)-.5)*roll : 0;
      const px=wrap(x-origin.x,112),py=wrap(y-origin.y,112),pz=wrap(z-origin.z,208);
      const border=Math.min(56-Math.abs(px),56-Math.abs(py),86-Math.abs(pz));
      node.visible=border>.01;
      if(!node.visible)continue;
      const scale=THREE.MathUtils.smoothstep(border,0,13)*(id ? .72+seed(id+5)*.55 : 1);
      node.scale.setScalar(scale);
      node.position.set(px,py,pz);
      // Subsequent sectors can trade neighboring encounters. The first
      // passage stays authored, with a clear flight through the city.
      if(id){
        if(i>0 && seed(id+Math.ceil(i/2)*21)>.52)
          node.position.z+=(i%2 ? -40 : 40);
        node.position.x+=(seed(id+18)-.5)*12;
        node.position.y+=i===0 ? seed(id+34)*1.4 : (seed(id+34)-.5)*7;
        node.position.z+=(seed(id+56)-.5)*14;
      }
      if(i===3)node.rotation.y=.28+.22*Math.cos(t*.17);
      if(i===4){
        node.position.x+=Math.sin(t*.22)*7.;
        node.position.y+=Math.sin(t*.35)*2.;
        node.rotation.y=.54*Math.cos(t*.22);
      }
      node.rotation.z=turn+.10*Math.sin(t*.19+i);
      if(i===2) {
        node.position.x+=Math.sin(t*.39)*4.2;
        node.position.y+=Math.sin(t*.47)*1.8;
        node.rotation.y=.48*Math.sin(t*.42);
      }
      node.updateMatrixWorld();
      node.worldToLocal(local.copy(camera.position));
      update(t,music,local);
    }
  }

  const common=`
    uniform sampler2D score;
    uniform float clock, low, voice, air, pulse, front;
    uniform vec3 origin,source;
    float hash(float f){return fract(sin(f*17.13+4.31)*438.435);}
    float impact(vec3 p){float d=length(p-source)-front;return exp(-d*d*.17);}
    mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  `;
  function batch(grid,count,vertex,fragment,additive=true){
    const g=new THREE.InstancedBufferGeometry();
    g.attributes=grid.attributes; g.index=grid.index; g.instanceCount=count;
    g.setAttribute("serial",new THREE.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>i),1));
    const mat=new THREE.ShaderMaterial({
      uniforms:field,side:THREE.DoubleSide,transparent:true,depthWrite:false,
      blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,
      vertexShader:common+`
        attribute float serial;
        varying vec2 st;
        varying float fade, glow, key;
        void main(){
          float i=serial,t=clock,u=uv.x,v=uv.y;
          st=uv; key=0.; glow=0.; vec3 p;
          ${vertex}
          vec4 eye=modelViewMatrix*vec4(p,1.);
          fade=smoothstep(.65,4.,-eye.z)*(1.-smoothstep(40.,83.,length(eye.xyz)));
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:common+`
        varying vec2 st;
        varying float fade,glow,key;
        void main(){
          float u=st.x,v=st.y,t=clock;
          vec3 col;float alpha;
          ${fragment}
          gl_FragColor=vec4(col,fade*alpha);
        }`
    });
    mat.forceSinglePass=true;
    const mesh=new THREE.Mesh(g,mat);
    mesh.frustumCulled=false;mesh.renderOrder=additive?1:-2;
    scene.add(mesh);
    return mesh;
  }

  // A frame of drifting mineral cathedrals and knotted magnetic fields.
  // Project the nearest 5³ cells into two instanced surfaces. Each cell
  // chooses a different axis, growth pattern, color and orbital period.
  const cells=`
    vec3 cell=vec3(mod(n,5.),mod(floor(n/5.),5.),floor(n/25.))-2.+floor(origin/31.+.5);
    float id=dot(cell,vec3(43.,173.,331.));
    vec3 center=cell*31.-origin+vec3(hash(id),hash(id+1.),hash(id+2.))*16.-8.;
    float size=.55+hash(id+6.)*1.12;
    key=hash(id+15.);
    float vanish=1.-smoothstep(49.,66.,length(center));
    if(dot(cell.xy,cell.xy)<.1)center.x+=center.x>0.?13.:-13.;
  `;
  batch(new THREE.CylinderGeometry(.04,1,1,6,2,true),125*13,`
    float n=floor(i/13.);
    ${cells}
    float j=mod(i,13.),a=j*2.4, r=sqrt(j)*.84;
    float height=(.7+hash(id+j)*1.5)*(5.-r)*size;
    p=position*vec3(.82*size,height,.82*size);
    p.x+=r*(1.+position.y*.84);
    p.y+=height*.34-.65*r;
    p.xz=spin(a)*p.xz;
    p.xy=spin(key*6.28+t*.023)*p.xy;
    p.yz=spin(id*.35)*p.yz;
    p=center+p*vanish;
    glow=(.21+.79*hash(id+j+floor(uv.x*6.)))*vanish+impact(p)*.75;
  `,`
    float facet=.5+.5*cos(floor(u*6.)*3.+key*31.);
    float edge=pow(abs(fract(u*6.)*2.-1.),10.);
    float fissure=pow(.5+.5*cos(v*94.+sin(u*19.)*1.2-t*.5),12.);
    vec3 opal=mix(vec3(.17,.55,.88),vec3(.96,.39,.28),key);
    col=vec3(.024,.029,.091)+opal*(.12*facet+.13*v+.3*edge+.18*fissure+pow(v,5.)*.85)*glow;
    alpha=.83*smoothstep(.0,.19,v);
  `,false);

  batch(new THREE.PlaneGeometry(1,1,96,1),125*4,`
    float n=floor(i/4.);
    ${cells}
    float j=mod(i,4.),a=u*6.283185;
    float r=(4.4+1.75*cos(a*3.+t*.24+j*.17)+.22*j)*size;
    p=vec3(cos(2.*a)*r,sin(2.*a)*r,2.6*sin(3.*a+j*.2+t*.24)*size);
    p.xy=spin(key*6.28+t*.023)*p.xy;
    p.yz=spin(id*.35)*p.yz;
    p=p+normalize(p)*(v-.5)*(.13+low*.22);
    p=center+p*vanish;
    glow=vanish*(.15+.23*voice+impact(p)+pow(.5+.5*cos(a*5.-t*1.8+j*.24),9.));
  `,`
    col=mix(vec3(.18,.57,1.),vec3(1.,.48,.17),key);
    alpha=glow*(.3+.65*pow(.5+.5*cos(u*810.),4.));
  `);

  // A corrugated density boundary. Both sides are lit. Its crests shed
  // long lines of light that emerge from obscurity as the listener dives.
  batch(new THREE.PlaneGeometry(1,1,88,68),3,`
    vec2 plane=(uv-.5)*125.;
    vec2 q=plane+origin.xz;
    float level=mod(9.+i*36.-origin.y+54.,108.)-54.;
    float h=sin(q.x*.19+q.y*.096+t*.26)*1.45+cos(q.y*.24-t*.3)*.92;
    h+=sin(length(q)*.66-t*.61)*.21;
    p=vec3(plane.x,level+h-9.+sin(q.y*.067+.5)*7.,plane.y);
    st=q*.065;
    key=abs(level);
    glow=impact(p);
  `,`
    float f=v+.12*sin(u*4.+t*.28)+.07*cos(v*9.-t*.38+u*6.);
    float wave=.5+.5*cos(37.*f+sin(u*8.+f*19.));
    float vein=pow(wave,12.);
    float ripple=pow(.5+.5*cos(135.*f+u*3.-t*.6),6.);
    float envelope=pow(.5+.5*sin(f*3.8+t*.2),2.);
    col=mix(vec3(.055,.24,.48),vec3(.16,.94,.87),vein*.6+ripple*.29);
    col+=vec3(.45,.15,.44)*envelope;
    alpha=(.023+envelope*(.066+vein*.28+ripple*.09)+glow*.36)*(1.-smoothstep(34.,43.,key))*(.79+voice);
  `);

  // Resonance spreads out from the school in world space, so you can
  // overtake a disturbance and look back through it.
  batch(new THREE.SphereGeometry(1,52,32),1,`
    p=source+position*max(.01,front)*(1.+.025*sin(uv.y*30.+t));
    vec3 normalView=normalize(normalMatrix*position);
    glow=1.-abs(dot(normalView,normalize((modelViewMatrix*vec4(p,1.)).xyz)));
  `,`
    float shell=pow(glow,5.);
    col=mix(vec3(.26,.41,1.),vec3(1.,.61,.3),shell);
    alpha=smoothstep(.2,2.,front)*(1.-smoothstep(9.,28.,front))*(shell*.31+.012);
  `);

  // Three great flocks behave like ribbons of iron filings. Each pair of
  // wings inherits the tangent of its own streamline. The passing pressure
  // front scatters the individuals, then draws them back together.
  const flock=batch(new THREE.PlaneGeometry(1,1,4,2),2160,`
    float clan=floor(i/720.), bird=mod(i,720.);
    float r=hash(bird+7.),s=hash(i+81.),w=hash(i+120.);
    float size=.045+.155*r*r;
    float path=bird/720.*1.8+t*(.16+low*.05)+clan*2.094;
    float a=path+.035*sin(t*1.6+w*13.);
    float b=path*2.+clan+t*.13;
    float wing=sin(t*7.+i*53.);
    vec3 center=vec3(13.*cos(a),4.1*sin(b)+3.,-10.+9.*sin(a));
    float d=impact(center);
    float spread=.58+.39*cos(path*5.)+voice*.61+2.65*d;
    center+=vec3(s-.5,w-.5,r-.5)*spread*3.2;
    vec3 dir=normalize(vec3(-13.*sin(a),8.2*cos(b),9.*cos(a)));
    vec3 right=normalize(cross(dir,vec3(0.,1.,0.)));
    float x=u*2.-1.;
    p=center+size*(right*x+dir*((v-.5)*(.64-.52*abs(x))-.48*abs(x))
      +vec3(0.,(.67*wing+.25)*abs(x),0.));
    glow=.44+.31*wing+.38*s+air*.49+d;
    key=clan;
  `,`
    vec3 metal=mix(vec3(.27,.8,1.),vec3(1.,.58,.22),step(.5,key));
    col=metal*glow;
    alpha=.76;
  `);

  // A short spectral memory. Low, vocal and air energy are written at the
  // same rate on slow and fast displays. The newest sample is nearest the
  // school. Each musical phrase leaves a different trail in these currents.
  const history=new Uint8Array(128*4);
  const score=new THREE.DataTexture(history,128,1,THREE.RGBAFormat);
  score.minFilter=score.magFilter=THREE.LinearFilter;
  score.needsUpdate=true;
  field.score={value:score};
  let sampleAge=0;
  function remember(dt) {
    sampleAge+=dt;
    const steps=Math.floor(sampleAge*24);
    if(!steps)return;
    sampleAge-=steps/24;
    history.copyWithin(4*steps,0,history.length-4*steps);
    history[0]=255*music.bass;history[1]=255*music.mid;
    history[2]=255*music.air;history[3]=255*music.pulse;
    for(let i=1;i<steps;i++)history.copyWithin(i*4,0,4);
    score.needsUpdate=true;
  }
  batch(new THREE.PlaneGeometry(1,1,148,2),36,`
    float lane=floor(i/12.),strand=mod(i,12.);
    vec4 signal=texture2D(score,vec2(u,.5));
    float level=lane<1.?signal.r:lane<2.?signal.g:signal.b;
    float spread=pow(u,.68);
    float a=lane*2.094+strand*.024+spread*5.9+.3*sin(t*.43)+t*.085;
    a+=.34*sin(u*8.-t*.36+lane)+level*.45;
    float r=3.8+7.1*spread+level*1.7+strand*.079+.6*sin(u*16.+t*.6);
    vec3 dir=vec3(cos(a),sin(a),0.);
    p=dir*(r+(v-.5)*(.036+.12*level+.32*step(10.5,strand)));
    p.z=4.-u*43.+.65*sin(a*3.);
    glow=(.09+level*.54+.27*signal.a+impact(p)*.4)*(.3+.7*sin(u*3.14159));
    key=lane;
  `,`
    vec3 hot=vec3(1.,.49,.16), cold=vec3(.16,.76,1.);
    col=key<1.?hot:key<2.?cold:vec3(.68,.36,1.);
    float motes=pow(.5+.5*sin(u*271.-t*2.7),12.);
    alpha=glow*(1.-abs(2.*v-1.))*(.43+motes*.72)*smoothstep(0.,.13,u)*(1.-smoothstep(.77,1.,u));
  `);

  // Near field: pinprick stars pulled into a loose spiral by each pulse.
  const count=5600, dustGeo=new THREE.BufferGeometry();
  dustGeo.setAttribute('position',new THREE.BufferAttribute(Float32Array.from({length:count*3},(_,i)=>seed(i)*62-31),3));
  const dust=new THREE.Points(dustGeo,new THREE.ShaderMaterial({
    uniforms:field, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:common+`
      varying float strength, hue;
      void main(){
        vec3 p=mod(position-origin+31.,62.)-31.;
        hue=hash(position.x+position.y);
        float wave=impact(p);
        p+=.39*vec3(sin(clock*.7+p.y),cos(clock*.47+p.z),cos(clock*.6+p.x));
        p.xy=spin(.08*wave)*p.xy;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        strength=(1.-smoothstep(21.,30.,length(p)))*smoothstep(.6,3.,-eye.z)*(.28+.4*hue+air*.64+wave);
        gl_PointSize=clamp((7.+hue*37.+wave*26.)/max(1.,-eye.z),1.3,24.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float strength,hue;
      void main(){float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(mix(vec3(.31,.73,1.),vec3(1.,.72,.33),hue),
          strength*(exp(-r*r*38.)+.18*exp(-r*r*9.)));}
    `
  }));
  dust.frustumCulled=false;
  scene.add(dust);

  // When the record changes, seeds converge briefly into the swept outline
  // of a bell. The old constellation then flies apart in the new key color.
  const seeds=new THREE.BufferGeometry();
  seeds.setAttribute('position',new THREE.BufferAttribute(
    Float32Array.from({length:4200*3},(_,i)=>seed(i+532)),3));
  const launch={value:0}, tone={value:0};
  const release=new THREE.Points(seeds,new THREE.ShaderMaterial({
    uniforms:{launch,tone},depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float launch,tone;
      varying float intensity,key;
      void main(){
        float u=position.x, v=position.y, r=position.z;
        float phi=6.283185*u;
        float phase=clamp((launch-.09*r)*1.1,0.,1.);
        float arc=v*1.98;
        float spread=smoothstep(.19,1.,phase);
        float radius=1.8*sin(arc)*(1.+.058*sin(phi*12.));
        float y=1.48*cos(arc);
        if(r<.34){
          radius=1.58-.3*v+.26*sin(6.*v+phi*9.);y=-.52-v*4.7;
        }
        float a=phi+spread*2.8+.11*sin(v*9.+launch*7.);
        vec3 pos=vec3(radius*cos(a),y,radius*sin(a));
        pos+=normalize(pos+vec3(.15,.62,0.))*spread*(4.+15.*r);
        pos.y+=spread*spread*4.*sin(a*3.+tone);
        vec4 eye=modelViewMatrix*vec4(pos,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((14.+r*37.)/max(1.,-eye.z),1.,11.);
        intensity=smoothstep(0.,.16,phase)*(1.-smoothstep(.47,1.,phase))*smoothstep(1.,6.,-eye.z);
        key=sin(4.*phi+tone+v*2.)*.5+.5;
      }`,
    fragmentShader:`
      varying float intensity,key;
      void main(){
        vec2 q=gl_PointCoord-.5;
        vec3 tint=mix(vec3(.32,.8,1.),vec3(1.,.57,.18),key);
        gl_FragColor=vec4(tint,intensity*exp(-dot(q,q)*19.));
      }`
  }));
  release.frustumCulled=false;release.visible=false;release.renderOrder=5;scene.add(release);
  function transition(center,progress,hue){
    release.visible=progress>0 && progress<1;
    if(!release.visible)return;
    release.position.copy(center);
    launch.value=progress;
    tone.value=hue*3.;
  }

  let waveAt=-1, boost=0, distance=0;
  const rippleOrigin=new V();
  function update(t,dt,camera,bands,energy,onset,wave,steering,tier) {
    for(const [name,value] of [['bass',bands.kick],['mid',bands.pres],['air',bands.air],['energy',energy],['pulse',onset]]) {
      music[name]=smooth(music[name],Math.min(1,value),value>music[name]?5:1.65,dt);
    }
    remember(dt);
    boost=smooth(boost,steering?1:0,3.4,dt);
    const speed=2.77+music.bass*1.91+boost*7.4;
    forward.set(.23*Math.cos(distance*.064),.23*Math.sin(distance*.099),-1).normalize();
    if(steering)camera.getWorldDirection(forward);
    velocity.lerp(forward.multiplyScalar(speed),1-Math.exp(-dt*3.1));
    origin.addScaledVector(velocity,dt);
    distance+=dt*velocity.length();
    if(wave>waveAt){waveAt=wave;rippleOrigin.copy(origin);}
    field.source.value.subVectors(rippleOrigin,origin);
    field.front.value=waveAt<0?-10:(t-waveAt)*8.4;
    field.clock.value=t;field.low.value=music.bass;field.voice.value=music.mid;
    field.air.value=music.air;field.pulse.value=music.pulse;
    flock.geometry.instanceCount=tier===0?1440:2160;
    dustGeo.setDrawRange(0,tier===0?2600:count);
    stage(t,camera);
  }
  // Signed optical depth at the eye. This is the same surface used by
  // the corrugated sheets above, including the 36-unit repeat in Y.
  function depthAt(eye,t){
    const x=origin.x+eye.x,z=origin.z+eye.z;
    const h=Math.sin(x*.19+z*.096+t*.26)*1.45+Math.cos(z*.24-t*.3)*.92
      +Math.sin(Math.hypot(x,z)*.66-t*.61)*.21+Math.sin(z*.067+.5)*7;
    return wrap(origin.y+eye.y-h,36);
  }
  return {update,transition,depthAt,origin,velocity,music, get distance(){return distance;}};
};
