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
      if(!mat?.isShaderMaterial || mat.userData.nearFade)return;
      mat.userData.nearFade=true;
      if(mat.transparent){
        mat.fragmentShader=mat.fragmentShader.replace(/void main\s*\(\s*\)/,'void shadeLandmark()')+`
          void main(){ shadeLandmark(); gl_FragColor.a*=smoothstep(2.,9.,1./gl_FragCoord.w); }
        `;
        return;
      }
      mat.fragmentShader=mat.fragmentShader.replace(/void main\s*\(\s*\)\s*\{/, `void main(){
        float nearCover=smoothstep(1.3,6.0,1./gl_FragCoord.w);
        if(nearCover<1. && nearCover<=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
      `);
    });
    return {node,x,y,z,update,active:false};
  });

  // Animals detach from their home sector during a ride. Their original
  // rig keeps animating, including on the approach and on departure.
  const mounts=[{body:landmarks[2],label:"silk moth",span:15},{body:landmarks[4],label:"star whale",span:22}];
  const pilot={mount:null,axis:new V(),sprint:false,thrust:1,center:new V(),aim:null,following:false,radius:1,contact:0};
  const heading=new V(0,0,-1),turnTo=new THREE.Quaternion(),bank=new THREE.Quaternion();
  const up=new V(0,1,0),rollAxis=new V(0,0,1),transfer=new V();
  for(const mount of mounts){
    mount.j={group:mount.body.node};
    mount.body.rider=mount;
    mount.front=mount.span===15?new V(0,1,0):new V(1,0,0);
    mount.rest=new THREE.Quaternion().setFromUnitVectors(mount.front,heading);
    mount.departure=0;
    mount.arrival=1;
  }
  function mountAnimal(next){
    if(pilot.mount===next)return;
    if(pilot.mount)pilot.mount.departure=1;
    pilot.mount=next;
    if(next){
      next.departure=0;
      next.approach=next.j.group.position.clone();
    }
  }
  function swim(animal,t,dt){
    const node=animal.j.group;
    if(animal===pilot.mount){
      // Move the origin toward the picked body while the eye catches up.
      transfer.copy(animal.approach).multiplyScalar(1-Math.exp(-dt*2.25));
      animal.approach.sub(transfer);
      origin.add(transfer);
      node.position.copy(animal.approach);
      node.position.y+=.52*Math.sin(glide*1.26);
      node.scale.setScalar(smooth(node.scale.x,1,2,dt));
      if(velocity.lengthSq()>.06)heading.copy(velocity).normalize();
      if(hovering && pilot.aim)heading.set(0,0,-1).applyQuaternion(pilot.aim);
      turnTo.setFromRotationMatrix(facing.lookAt(zero,heading,up));
      bank.setFromAxisAngle(rollAxis,.13*Math.sin(glide*.91));
      turnTo.multiply(bank).multiply(animal.rest);
      node.quaternion.slerp(turnTo,1-Math.exp(-dt*6.5));
    }else{
      // Arc away from the school before rejoining the spatial generator.
      node.position.addScaledVector(velocity,-dt);
      node.position.x+=dt*8;
      node.position.y+=dt*4;
      node.position.z-=dt*6;
      animal.arrival=0;
      animal.departure=Math.max(0,animal.departure-dt*.21);
      node.scale.setScalar(THREE.MathUtils.smoothstep(animal.departure,0,.64));
    }
  }
  const facing=new THREE.Matrix4(),zero=new V();
  function pickAnimal(raycaster,limit){
    let best=null;
    for(const animal of mounts){
      const node=animal.j.group;
      if(!node.visible || node.scale.x<.32)continue;
      // Only the animal itself accepts hits. The moth halo and whale
      // stardust cover far more of the screen than their silhouettes.
      const rig=node.children[0];
      const hits=raycaster.intersectObjects(rig.children.filter(o=>o.isMesh).slice(0,3),false);
      if(hits.length && hits[0].distance<limit){
        best=animal;
        limit=hits[0].distance;
      }
    }
    return best;
  }

  // Each landmark has one representative in the nearest periodic cell.
  // The outer shell contracts before a hand-off, entirely outside the near field.
  // Ease the gaze toward an approaching animal, then let it swim overhead.
  // Weight falls to zero before a cell changes or a target passes the eye.
  const encounter={point:new V(),weight:0};
  function stage(t,camera,dt) {
    encounter.weight=0;
    for(const [i,body] of landmarks.entries()){
      const {node,x,y,z,update}=body;
      if(body.rider && (pilot.mount===body.rider || body.rider.departure>0)){
        body.active=node.visible=true;
        node.updateMatrixWorld();
        update(t,music,node.worldToLocal(local.copy(camera.position)));
        // The free animal may turn to inspect a passing viewer. During a
        // ride the route owns its heading, while the fins keep their stroke.
        if(pilot.mount===body.rider){
          const rig=node.children[0];
          rig.rotation.y=0;
          rig.position.set(0,0,0);
          rig.updateMatrix();
        }
        continue;
      }
      node.rotation.x=0;
      const sx=Math.round((origin.x-x)/112), sy=Math.round((origin.y-y)/112);
      const sz=Math.round((origin.z-z)/208);
      const id=sx*1723+sy*677+sz*59;
      const roll=i===0 ? .31 : i===2 || i===4 ? .9 : 5.8;
      const turn=id ? (seed(id+i)-.5)*roll : 0;
      const px=wrap(x-origin.x,112),py=wrap(y-origin.y,112),pz=wrap(z-origin.z,208);
      const border=Math.min(56-Math.abs(px),56-Math.abs(py),86-Math.abs(pz));
      body.active=node.visible=border>.01;
      if(!node.visible)continue;
      const scale=THREE.MathUtils.smoothstep(border,0,13)*(id ? .72+seed(id+5)*.55 : 1);
      if(body.rider)body.rider.arrival=Math.min(1,body.rider.arrival+dt*.65);
      node.scale.setScalar(scale*(body.rider?THREE.MathUtils.smoothstep(body.rider.arrival,0,1):1));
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
      const ahead=-node.position.z;
      const weight=THREE.MathUtils.smoothstep(ahead,2,14)*
        (1-THREE.MathUtils.smoothstep(ahead,26,40))*
        (1-THREE.MathUtils.smoothstep(Math.abs(node.position.x),14,31));
      if(weight>encounter.weight){
        encounter.weight=weight;
        encounter.point.copy(node.position);
      }
      node.updateMatrixWorld();
      node.worldToLocal(local.copy(camera.position));
      update(t,music,local);
    }
  }

  // Keep the lens inside the opening until it too has crossed the wall.
  // Manual orbit and free flight always take precedence.
  function guideEye(eye,weight){
    if(weight<=0)return;
    for(const i of [0,1,3]){
      const {node}=landmarks[i];
      if(!landmarks[i].active || node.position.z<0)continue;
      const p=node.position;
      const blend=weight*(1-THREE.MathUtils.smoothstep(Math.abs(p.z-eye.z),5,18))
        *(1-THREE.MathUtils.smoothstep(Math.hypot(p.x,p.y),15,28));
      if(i===1){
        eye.x+=(p.x-eye.x)*blend;
        eye.y+=(p.y-eye.y)*blend;
      }else{
        eye.y-=Math.max(0,eye.y-p.y+11*node.scale.x)*blend;
      }
    }
  }

  field.swimmer={value:pilot.center};
  field.visitor={value:new V(0,0,100)};
  field.driftSpeed={value:velocity};
  field.wakeSize={value:0};
  field.sunlight={value:new V(.3,.7,-.6).normalize()};
  // Three short-lived wavefronts stay at their birthplaces as the swimmer
  // moves. The point cloud and nearby surfaces catch the same travelling light.
  const fronts=Array.from({length:3},()=>new THREE.Vector4(0,0,0,-100));
  const births=fronts.map(()=>new V());
  field.fronts={value:fronts};
  field.rhythm={value:new THREE.Vector4()};
  let slot=0;
  function soundtrack(dt,events){
    const hit=events?.beat && dt>0;
    if(hit){
      slot=(slot+1)%3;
      births[slot].copy(origin).add(pilot.center);
      fronts[slot].w=0;
    }
    for(let i=0;i<3;i++){
      const f=fronts[i];
      if(f.w<0)continue;
      f.w+=dt*18;
      if(f.w>28)f.w=-100;
      f.set(births[i].x-origin.x,births[i].y-origin.y,births[i].z-origin.z,f.w);
    }
    for(const key of ["kick","snare","shimmer","swell"])music[key]=dt>0?events?.[key]||0:0;
    field.rhythm.value.set(Math.max(music.kick,pilot.contact),music.snare,music.shimmer,music.swell);
  }
  function pressureAt(p){
    let pressure=0;
    for(const f of fronts){
      if(f.w<0)continue;
      const age=f.w-Math.hypot(p.x-f.x,p.y-f.y,p.z-f.z);
      if(age>=0)pressure=Math.max(pressure,Math.exp(-age*.38)*(1-f.w/32));
    }
    return pressure;
  }
  const common=`
    uniform vec4 fronts[3],rhythm,chorus;
    uniform float fan;
    uniform sampler2D score;
    uniform float wakeSize, clock, low, voice, air, pulse, front, glide;
    uniform vec3 origin,source,swimmer,visitor,driftSpeed,sunlight;
    float hash(float f){return fract(sin(f*17.13+4.31)*438.435);}
    float impact(vec3 p){float d=length(p-source)-front;float result=exp(-d*d*.17);
      for(int k=0;k<3;k++){
        float radius=fronts[k].w;
        float x=abs(length(p-fronts[k].xyz)-radius);
        result+=max(0.,1.-x*.78)*(1.-smoothstep(4.,28.,radius));
      }
      return result;
    }
    mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  `;
  function batch(grid,count,vertex,fragment,additive=true,far=false){
    const g=new THREE.InstancedBufferGeometry();
    g.attributes=grid.attributes; g.index=grid.index; g.instanceCount=count;
    g.setAttribute("serial",new THREE.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>i),1));
    const mat=new THREE.ShaderMaterial({
      uniforms:field,side:THREE.DoubleSide,transparent:true,depthWrite:false,
      blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,
      vertexShader:common+`
        attribute float serial;
        varying vec2 st;
        varying float fade, glow, key, shade;
        void main(){
          float i=serial,t=clock,u=uv.x,v=uv.y;
          st=uv; key=0.; glow=0.; vec3 p;
          ${vertex}
          // Project a soft, widening shadow behind the passing whale.
          vec3 shadowOffset=p-visitor;
          vec3 lightDir=-sunlight;
          float along=dot(shadowOffset,lightDir);
          vec3 shadowPlane=shadowOffset-lightDir*along;
          shadowPlane.x*=.42;
          shade=smoothstep(0.,2.,along)*(1.-smoothstep(4.,22.,along))
            *(1.-smoothstep(1.,3.+max(0.,along)*.24,length(shadowPlane)));
          vec4 eye=modelViewMatrix*vec4(p,1.);
          fade=smoothstep(.65,4.,-eye.z)*(1.-smoothstep(${far?"183.,212.":"57.,96."},length(eye.xyz)));
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:common+`
        varying vec2 st;
        varying float fade,glow,key,shade;
        void main(){
          float u=st.x,v=st.y,t=clock;
          vec3 col;float alpha;
          ${fragment}
          gl_FragColor=vec4(col*mix(vec3(1.),vec3(.29,.42,.57),shade),fade*alpha);
        }`
    });
    mat.forceSinglePass=true;
    const mesh=new THREE.Mesh(g,mat);
    mesh.frustumCulled=false;mesh.renderOrder=additive?1:-2;
    scene.add(mesh);
    return mesh;
  }

  // A pair of eddies sheds fine filaments behind the swimmer. One instanced
  // ribbon draw, culled entirely at rest and when nobody is in control.
  // One draw for all spectators. A reaction sends a luminous thread from
  // behind the pilot. A second listener opens the threads into a rose.
  field.fan={value:0};
  field.chorus={value:new THREE.Vector4(10,0,0,0)};
  const chorus=field.chorus.value;
  function respond(kind,group){
    if(chorus.y && chorus.x<3 && !group)return;
    chorus.set(0,group?1:0,({heart:0,fire:1,tears:2,wow:3})[kind]??0,1);
  }
  const petals=batch(new THREE.PlaneGeometry(1,1,72,2),24,`
    float age=chorus.x;
    float bloom=chorus.y;
    float a=6.283185*i/24.+.46*age;
    float trail=age-u*.48;
    float opening=smoothstep(.0,1.35,trail);
    float radius=mix(1.1+1.25*trail,1.2+opening*(4.9+1.9*cos(a*6.-age*3.)),bloom);
    radius+=(v-.5)*(.04+.13*bloom)+.13*sin(8.*u+i+clock);
    a+=1.6*u+trail*(.8+.36*bloom);
    vec2 shell=radius*vec2(cos(a),sin(a));
    vec3 local=vec3(shell,1.-trail*3.+sin(i*2.+trail*2.)*1.25);
    p=swimmer+local*mat3(viewMatrix);
    key=chorus.z;
    glow=(.42+.58*pow(1.-u,3.))*smoothstep(0.,.26,trail)
      *(1.-smoothstep(.7+1.4*bloom,1.6+2.*bloom,age))*step(i,4.+19.*bloom);
  `,`
    vec3 tone=key<.5?vec3(1.,.19,.35):key<1.5?vec3(1.,.52,.09):key<2.5?vec3(.28,.88,1.):vec3(.74,.38,1.);
    col=mix(tone,vec3(1.,.92,.73),pow(1.-u,7.))*1.7;
    alpha=glow*(1.-abs(v*2.-1.));
  `);
  petals.visible=false;
  const streamers=batch(new THREE.PlaneGeometry(1,1,36,1),12,`
    vec3 tail=-driftSpeed/max(.01,length(driftSpeed));
    vec3 side=normalize(cross(tail,abs(tail.y)>.98?vec3(1.,0.,0.):vec3(0.,1.,0.)));
    vec3 dorsal=cross(side,tail);
    float signX=mod(i,2.)*2.-1.;
    key=hash(i+31.);
    float a=u*6.-glide*2.6+key*6.28;
    float radius=wakeSize*(.36+.48*u);
    p=swimmer+tail*(wakeSize*(.55+u*2.2)+u*4.);
    p+=side*signX*(radius*(1.+.23*sin(a))+(v-.5)*.034*wakeSize);
    p+=dorsal*radius*(cos(a)*.38-.33);
    glow=smoothstep(0.,.23,u)*(1.-smoothstep(.25,1.,u))*(.26+.24*voice+.12*sin(a*2.));
  `,`
    col=mix(vec3(.15,.75,1.),vec3(1.,.56,.29),key*key);
    alpha=glow*sin(3.14159*v);
  `);
  const ribbons=batch(new THREE.PlaneGeometry(1,1,112,2),9,`
    int n=int(floor(i/3.));
    vec4 f=fronts[n];
    float age=max(0.,f.w);
    float lane=mod(i,3.)-1.;
    float a=u*6.283185;
    float r=age*(.91+lane*.064)+.48+(v-.5)*(.11+.012*age);
    p=vec3(r*cos(a),r*sin(a),r*.106*sin(3.*a+age*.32+lane));
    p.yz=spin(.62+lane*.42)*p.yz;
    p.xy=spin(float(n)*2.09+age*.026)*p.xy;
    p+=f.xyz;
    key=.5+.5*lane;
    glow=step(0.,f.w)*smoothstep(.0,.95,age)*(1.-smoothstep(2.,14.,age));
  `,`
    float stria=pow(.5+.5*cos(31.*u*6.283+2.*clock),6.);
    vec3 pearl=mix(vec3(.15,.85,1.2),vec3(1.4,.56,.23),key);
    col=pearl*(.33+stria+.19*rhythm.z);
    alpha=glow*(1.-abs(v*2.-1.))*(.48+.35*cos(3.*u*6.283+clock));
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

  // Rays surf the pressure field in loose family groups. A travelling fold
  // runs down the fin from the leading edge. Each group crosses into view
  // in world space, using a staggered repeat so they never recycle together.
  const migration=batch(new THREE.PlaneGeometry(1,1,16,9),36,`
    float pod=floor(i/6.), member=mod(i,6.);
    float seed=hash(pod*39.+17.);
    float phi=seed*6.283+glide*(.11+.04*seed)-member*.085;
    float side=mod(member,2.)*2.-1.;
    float radius=14.+5.*seed+member*side*.73;
    float rise=2.*phi+pod;
    vec3 center=vec3(radius*cos(phi),5.3*sin(rise),radius*sin(phi));
    center+=vec3(11.*pod,9.*pod,-13.*pod)+vec3(-13.,1.,-14.);
    center=mod(center-origin+28.,56.)-28.;
    float fadeOut=1.-smoothstep(21.,27.,max(max(abs(center.x),abs(center.y)),abs(center.z)));
    float x=u*2.-1., tip=abs(x);
    vec3 ahead=normalize(vec3(-radius*sin(phi),10.6*cos(rise),radius*cos(phi)));
    vec3 right=normalize(cross(ahead,vec3(0.,1.,0.)));
    vec3 top=cross(right,ahead);
    vec3 evade=center-swimmer-driftSpeed*.24;
    float danger=1.-smoothstep(1.,6.,length(evade));
    center+=normalize(evade+vec3(.001))*danger*3.5;
    float flap=sin(glide*2.8+pod-member*.29-tip*1.98+v*.83);
    float bend=tip*tip*(.48*flap+.22*rhythm.w)+x*.18*sin(phi*2.);
    float chord=(v-.5)*(.96-.88*tip)+.14-.48*tip*tip-.92*exp(-tip*26.)*pow(1.-v,3.);
    p=center+(right*x+ahead*chord+top*(bend+.13*sin(v*3.14)))*fadeOut*(1.64-.12*member);
    st=vec2(tip,v);
    key=seed;
    glow=.4+.26*flap+.48*danger+impact(center)*.7+rhythm.y*.62;
  `,`
    float edge=pow(v,10.)+pow(1.-v,14.)+.54*pow(u,5.);
    float pores=pow(.5+.5*cos(u*82.+v*4.),9.)*smoothstep(.21,.86,v);
    vec3 tint=mix(vec3(.15,1.,.85),vec3(1.,.43,.15),key);
    col=vec3(.018,.03,.104)+tint*(.24*pores+edge*.96+.22*exp(-u*9.))*(.44+glow);
    alpha=.94;
  `,false);
  // Three great flocks behave like ribbons of iron filings. Each pair of
  // wings inherits the tangent of its own streamline. The passing pressure
  // front scatters the individuals, then draws them back together.
  const flock=batch(new THREE.PlaneGeometry(1,1,4,2),2160,`
    float clan=floor(i/720.), bird=mod(i,720.);
    float r=hash(bird+7.),s=hash(i+81.),w=hash(i+120.);
    float size=.045+.155*r*r;
    float path=bird/720.*1.8+glide*.16+clan*2.094;
    float a=path+.035*sin(t*1.6+w*13.);
    float b=path*2.+clan+t*.13;
    float wing=sin(t*7.+i*53.);
    vec3 center=vec3(13.*cos(a),4.1*sin(b)+3.,-10.+9.*sin(a));
    // The school migrates through a periodic volume, never in camera space.
    center=mod(center-origin+27.,54.)-27.;
    float passage=1.-smoothstep(19.,26.,max(abs(center.x),max(abs(center.y),abs(center.z))));
    float d=impact(center);
    float spread=.58+.39*cos(path*5.)+voice*.61+2.65*d;
    center+=vec3(s-.5,w-.5,r-.5)*spread*3.2*(1.+fan*.85);
    // Split the stream around a swimmer's bow and close it in the wake.
    vec3 offset=center-swimmer-driftSpeed*.42;
    vec3 avoid=center-visitor;
    float wake=1.-smoothstep(.4,4.8,length(offset));
    float split=1.-smoothstep(1.,8.,length(avoid));
    center+=offset/max(.35,length(offset))*wake*3.3+avoid/max(.4,length(avoid))*split*5.4;
    vec3 dir=normalize(vec3(-13.*sin(a),8.2*cos(b),9.*cos(a)));
    vec3 right=normalize(cross(dir,vec3(0.,1.,0.)));
    float x=u*2.-1.;
    p=center+size*(right*x+dir*((v-.5)*(.64-.52*abs(x))-.48*abs(x))
      +vec3(0.,(.67*wing+.25)*abs(x),0.));
    glow=passage*(.44+.56*rhythm.y+.31*wing+.38*s+air*.49+d+.58*wake+.41*split);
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
    vec2 streamAxis=mod(30.-origin.xy,60.)-30.;
    p.xy+=streamAxis;
    glow=(.025+level*.28+.58*signal.a+impact(p)*.58)*(.3+.7*sin(u*3.14159));
    glow*=1.-smoothstep(16.,29.,length(streamAxis));
    key=lane;
  `,`
    vec3 hot=vec3(1.,.49,.16), cold=vec3(.16,.76,1.);
    col=key<1.?hot:key<2.?cold:vec3(.68,.36,1.);
    float motes=pow(.5+.5*sin(u*271.-t*2.7),12.);
    alpha=glow*(1.-abs(2.*v-1.))*(.43+motes*.72)*smoothstep(0.,.13,u)*(1.-smoothstep(.77,1.,u));
  `);

  // A distant procession of eclipses. One instanced draw, using the same
  // world cells from either side of a crossing. No nearby detail is repeated.
  const horizon=batch(new THREE.PlaneGeometry(2,2),125,`
    vec3 cell=vec3(mod(i,5.),mod(floor(i/5.),5.),floor(i/25.))-2.+floor(origin/88.+.5);
    float id=dot(cell,vec3(53.,113.,79.));
    vec3 center=cell*88.-origin+(vec3(hash(id),hash(id+5.),hash(id+14.))-.5)*40.;
    float d=length(center);
    float extent=smoothstep(62.,94.,d)*(1.-smoothstep(149.,187.,d));
    key=hash(id+3.);
    p=center+(position*mat3(viewMatrix))*extent*(5.+18.*key*key)*step(.57,hash(id+2.));
    glow=extent;
  `,`
    vec2 disc=st*2.-1.;
    float dist=dot(disc,disc);
    if(dist>1.)discard;
    vec3 n=vec3(disc,sqrt(max(0.,1.-dist)))*mat3(viewMatrix);
    vec3 sky=mix(vec3(.09,.42,.71),vec3(1.,.33,.13),key);
    float day=dot(n,sunlight);
    float band=sin(52.*n.y+3.*sin(6.*n.x+clock*.09)+sin(n.z*17.-clock*.12));
    col=vec3(.014,.018,.062)+sky*(.07+.11*band+.15*rhythm.w+.43*max(0.,day))*smoothstep(-.04,.28,day);
    col+=sky*pow(max(0.,1.-abs(day)),13.)*.39;
    alpha=.86*glow*(1.-smoothstep(.978,1.,dist));
  `,false,true);
  horizon.material.side=THREE.FrontSide;
  horizon.renderOrder=-4;

  // A neighbourhood contains a deterministic set of large suspended habitats.
  // Rebuild only on a cell crossing. Every possible entrant is beyond the
  // view fade at handoff. The same buffers serve every neighbourhood.
  const districtSize=44, capacity=125;
  const sites=new Float32Array(capacity*4), growth=new Float32Array(capacity);
  const neighbours=Array.from({length:capacity},()=>({center:new V(),id:0,gene:0}));
  const view=new THREE.Frustum(), projection=new THREE.Matrix4(), bounds=new THREE.Sphere(new V(),24);
  const gardens=new Map();
  let siteCount=0;
  field.range={value:89};
  const district=new V(Infinity,Infinity,Infinity), nextDistrict=new V();
  const habitats=[];
  function refreshSites(){
    nextDistrict.copy(origin).divideScalar(districtSize).round();
    if(nextDistrict.equals(district))return;
    district.copy(nextDistrict);
    let count=0;
    for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)for(let z=-2;z<=2;z++){
      const a=district.x+x,b=district.y+y,c=district.z+z;
      const id=Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(c,83492791);
      // Leave space for the larger landmarks down the initial channel.
      if(!a && !b)continue;
      const px=a*districtSize+(seed(id+12)-.5)*22;
      const py=b*districtSize+(seed(id+33)-.5)*22;
      const pz=c*districtSize+(seed(id+48)-.5)*22;
      const site=neighbours[count++];
      site.center.set(px,py,pz);
      site.gene=seed(id+99);
      site.id=id;
    }
    siteCount=count;
  }
  // Let a place keep a short memory of music heard nearby, even after
  // leaving its district. The distant silhouette is independent of LOD.
  const radii=[15,19,13,17,19];
  function stream(camera,dt,tier) {
    refreshSites();
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const [i,body] of landmarks.entries()){
      bounds.center.copy(body.node.position);
      bounds.radius=radii[i]*body.node.scale.x;
      body.node.visible=body.active && (body.rider===pilot.mount || view.intersectsSphere(bounds));
    }

    bounds.radius=24;
    field.range.value=smooth(field.range.value,tier===0?62:tier===1?76:89,2,dt);
    let count=0;
    for(let j=0;j<siteCount;j++){
      const site=neighbours[j];
      bounds.center.subVectors(site.center,origin);
      const d2=bounds.center.lengthSq();
      if(d2>field.range.value**2)continue;
      let life=gardens.get(site.id)||0;
      if(d2<32**2 && dt>0 && music.energy>.025 && life<1){
        life=Math.min(1,life+dt*music.energy*.6*(1-d2/1024));
        gardens.set(site.id,life);
        if(gardens.size>128)gardens.delete(gardens.keys().next().value);
      }
      if(!view.intersectsSphere(bounds))continue;
      site.center.toArray(sites,count*4);
      sites[count*4+3]=site.gene;
      growth[count++]=life;
    }
    for(const [mesh,parts] of habitats){
      mesh.geometry.attributes.site.needsUpdate=true;
      mesh.geometry.attributes.life.needsUpdate=true;
      mesh.geometry.instanceCount=count*parts;
    }
  }
  function habitat(geometry,parts,shape,surface,additive){
    const mesh=batch(geometry,capacity*parts,`
      float part=mod(i,${parts}.);
      vec3 center=site.xyz-origin;
      float gene=site.w;
      float size=6.+7.*hash(gene*275.);
      float falloff=1.-smoothstep(range-18.,range,length(center));
      float form=floor(gene*4.);
      float fire=impact(center);
      key=gene;
      ${shape}
      // Neighbouring sites share a regional up axis, even across cell boundaries.
      vec3 region=floor((site.xyz+66.)/132.);
      float tilt=dot(region,vec3(.72,1.15,-.51));
      p.xy=spin(tilt+gene*.28)*p.xy;
      p.yz=spin(.3*sin(tilt)+.14*gene)*p.yz;
      p=center+p*falloff;
    `,surface,additive);
    // Each draw repeats one site for all its constituent parts.
    const attrib=new THREE.InstancedBufferAttribute(sites,4,false,parts);
    mesh.geometry.setAttribute('site',attrib);
    mesh.geometry.setAttribute('life',new THREE.InstancedBufferAttribute(growth,1,false,parts));
    mesh.material.vertexShader='attribute vec4 site; attribute float life; uniform float range;\n'+mesh.material.vertexShader;
    habitats.push([mesh,parts]);
  }

  // Four related skylines. Cities turn inside-out along a ring, climb
  // helical stairs, hang like basalt, or point away from a spherical core.
  habitat(new THREE.BoxGeometry(1,1,1),84,`
    float k=part/84.,rand=hash(part+gene*87.);
    float a=part*2.39996;
    float h=(.12+(.34+.46*life)*rand*rand+.11*voice)*size;
    float w=size*(.047+.087*hash(part+gene*214.));
    p=position*vec3(w,h,w);
    if(form<.5){
      p.y+=size-h*.48;
      p.z+=size*.13*(rand-.5);
      p.xy=spin(k*6.283+.05*glide)*p.xy;
    }else if(form<1.5){
      p.y+=(k-.5)*size*1.85;
      p.x+=size*(.57+.26*cos(k*6.283));
      p.xz=spin(k*12.566+glide*.044)*p.xz;
    }else if(form<2.5){
      p.x+=sqrt(k)*size*.67;
      p.y+=size*(k-.5)*.53-h*.34;
      p.xz=spin(a)*p.xz;
    }else{
      p.y+=size*.55+h*.42;
      p.xy=spin(acos(1.-2.*k))*p.xy;
      p.xz=spin(a+glide*.035)*p.xz;
    }
    float day=smoothstep(-.7,.65,dot(normalize(p),sunlight));
    glow=.18+.48*life+.38*rand+.7*fire+.17*air+.46*day;
    st=vec2(u,v*max(1.,h/w));
  `,`
    vec3 light=.55+.45*cos(key*21.+vec3(.3,2.4,4.5));
    float edge=exp(-min(u,1.-u)*36.);
    vec2 pane=st*vec2(3.,5.);
    float windows=step(.47,fract(pane.x))*step(.65,fract(pane.y))*(1.-smoothstep(.35,1.,length(fwidth(pane))));
    col=vec3(.015,.016,.05)+light*(.095+.19*edge+.68*windows)*glow;
    alpha=.96;
  `,false);

  // Flowing sails thread the towers. A ripple travels up each rib and
  // splits into warm capillaries along the hem.
  habitat(new THREE.PlaneGeometry(1,1,32,3),7,`
    float a=u*6.283185,corner=part*.897598;
    float b=corner+.27*sin(glide*.49+corner);
    float r=size*(1.+.04*part);
    if(form<.5){
      p=vec3(cos(a)*r,sin(a)*r,size*(.13*sin(3.*a+b)+.12*(v-.5)));
      p.xy=spin(.05*glide)*p.xy;
    }else if(form<1.5){
      p=vec3(size*(.57+.26*cos(a)+.04*(v-.5)),(u-.5)*size*1.85,size*(part-3.)*.045);
      p.xz=spin(a*2.+glide*.044)*p.xz;
    }else if(form<2.5){
      float s=.42+v*.16;
      p=size*vec3(s*sin(u*3.+b)*(.3+u),.09-u*1.3,s*cos(u*3.+b)*(.3+u));
    }else{
      p=size*vec3(cos(a),sin(a),.21*sin(3.*a+glide*.3))*(.82+.15*v+.08*voice);
      p.yz=spin(b)*p.yz;
    }
    glow=.32+.42*life+.24*voice+.48*fire+pow(.5+.5*sin(a*2.+b-glide*2.),8.);
  `,`
    vec3 silk=.57+.43*cos(key*21.+vec3(.3,2.4,4.5));
    float edge=pow(abs(v*2.-1.),7.);
    col=mix(silk,vec3(1.,.71,.4),edge*.54);
    alpha=(.11+.45*edge+.13*pow(.5+.5*cos(u*255.),7.))*glow;
  `,true);
  // Astrolabes mark the outer edge of each settlement. Their counterweights
  // and shuttles share the same tilted orbital plane as the adjacent city.
  // Beyond the detailed buildings, keep just the silhouette and signal lights.
  const rail=new THREE.PlaneGeometry(1,1,80,3);
  habitat(rail,4,`
    float a=u*6.283185;
    float track=part-1.5;
    float turn=glide*(.14+.035*form)*sign(track);
    float radius=size*(1.32+.075*track+.048*(v-.5));
    float sail=cos(a*(3.+form)+turn);
    p=vec3(cos(a)*radius,sin(a)*radius,size*(track*.092+.105*sail));
    p.yz=spin(.28*sin(turn+track*.22))*p.yz;
    float runner=cos(a-turn*1.7+part*1.57);
    glow=(.2+.32*life+pow(max(0.,runner),56.)*(1.5+rhythm.y)+fire*1.6)*falloff;
    st=vec2(u+turn*.014,v);
  `,`
    float edge=pow(abs(2.*v-1.),5.);
    float engraving=pow(.5+.5*cos(u*904.78),8.);
    vec3 brass=mix(vec3(.96,.49,.18),vec3(.19,.86,1.),smoothstep(.28,.78,key));
    col=vec3(.012,.012,.036)+brass*(edge*.42+engraving*.15+glow*(.22+edge));
    alpha=.94;
  `,false);
  habitat(new THREE.BoxGeometry(1,1,1),36,`
    float a=part*.174533+glide*.052;
    float accent=step(2.5,mod(part,3.));
    float h=.065+.135*accent+.06*sin(a*5.+glide)+.12*rhythm.x;
    p=position*vec3(.036,h,.051)*size;
    p.y+=size*(1.22+h*.5);
    p.xy=spin(a)*p.xy;
    glow=(.25+.9*accent+fire+rhythm.z*.7)*falloff;
  `,`
    col=mix(vec3(.08,.13,.25),vec3(1.,.68,.26),smoothstep(.64,.95,v))*glow;
    alpha=.97;
  `,false);
  refreshSites();

  // Rib vaults. Each bay reads a different moment of the last phrase. The
  // apertures relax on a rest and catch a wave of fire as the sound returns.
  // Build in world coordinates so a sideways approach sees the same nave.
  batch(new THREE.PlaneGeometry(1,1,40,6),3*19*2,`
    float room=floor(i/38.)+floor((-origin.z-43.)/104.+.5)-1.;
    float rib=mod(floor(i/2.),19.)-9.;
    float side=mod(i,2.)*2.-1.;
    float z=-43.-104.*room+rib*1.63;
    vec2 axis=floor(origin.xy/72.+.5)*72.+vec2(1.4*sin(.064*z),2.);
    float theme=mod(room,3.);
    float phase=texture2D(score,vec2((rib+9.)*.05,.5)).g;
    float openness=1.-smoothstep(.06,.53,phase);
    float radius=7.7+openness*2.8+rib*rib*.073;
    float a=(u-.5)*3.58;
    float roll=.85*sin(room*2.7)+rib*(.055+.064*theme);
    if(theme>.5 && theme<1.5){
      // The green passage peels apart into two spiral staircases.
      radius+=4.*sin(rib*.34)+2.;
      a*=.38;
      roll+=rib*.24+side*.52;
    }
    if(theme>1.5){
      // In the last passage the ribs stretch apart into hanging reeds.
      radius+=6.*cos(rib*.44)+6.;
      roll=.18*sin(rib*.25+glide*.18);
      a*=.72;
    }
    float h=sin(a);
    float shell=6.283185*v;
    float barrel=.36+.32*pow(abs(h),3.)+.24*(.5+.5*cos(rib*2.1));
    float radiusX=radius*(1.-.44*pow(abs(h),3.));
    vec2 crossSection=vec2(side*(radiusX*cos(a)+barrel*cos(shell)*cos(a)),(radius*1.34+barrel*cos(shell))*h+2.*h*h*h);
    crossSection=spin(roll)*crossSection;
    p=vec3(axis+crossSection,z+barrel*sin(shell)+3.8*cos(a*2.5+rib*.16))-origin;
    float edge=1.-smoothstep(21.,35.,length(axis-origin.xy));
    key=theme;
    glow=edge*(.16+phase*.95+impact(p)*1.9+pow(.5+.5*cos(8.*a+rib*.36-glide*1.4),12.)*.62);
    st=vec2(u,v);
    if(edge<1.)p.xy=mix(axis-origin.xy,p.xy,edge);
  `,`
    float rim=pow(.5+.5*cos(v*6.283+3.14),14.);
    float facet=.5+.5*cos(v*6.283-2.);
    float braid=pow(.5+.5*cos(v*37.7+sin(u*39.)*2.),9.);
    float rune=pow(.5+.5*cos(u*409.),9.);
    vec3 gold=key<.5?vec3(1.,.49,.11):key<1.5?vec3(.16,1.,.75):vec3(.91,.28,.58);
    col=vec3(.012,.009,.032)+gold*(.055*facet+.11*braid+glow*(rim*(1.35+.6*rune)+.12*rune+.06*facet));
    alpha=.97*smoothstep(.0,.07,u)*(1.-smoothstep(.93,1.,u));
  `,false);

  // A wild orchard adrift between the vaults. The six petals of each
  // lantern curl outward independently and scatter from passing wavefronts.
  const orchard=batch(new THREE.PlaneGeometry(1,1,2,5),6*216,`
    float bud=floor(i/6.),petal=mod(i,6.);
    float a=bud*2.39996+.14*glide;
    float span=hash(bud+13.);
    float z=mod(bud*3.719-origin.z+54.,84.)-54.;
    float season=.5+.5*cos((z+origin.z+114.)*.060415);
    float r=4.+span*14.+(1.-season)*15.+2.*sin(t*.4+bud);
    vec3 center=vec3(r*cos(a),r*sin(a)+2.,z+sin(t*.4+bud*2.));
    center.xy=mod(center.xy-origin.xy+36.,72.)-36.;
    season*=1.-smoothstep(28.,35.,max(abs(center.x),abs(center.y)));
    float hit=impact(center);
    center+=normalize(center)*hit*1.7;
    float open=.18+.68*(.5+.5*sin(glide*1.3+bud))+.38*voice+.67*hit;
    float angle=petal*1.0472+t*.5+bud;
    float tip=v*open;
    float width=(u-.5)*(.06+.72*sin(v*3.14159));
    vec3 pet=vec3(.055+tip*v,width,v-tip*tip*.55+.22*abs(width));
    pet.xy=spin(angle)*pet.xy;
    pet.yz=spin(bud*31.+.5*sin(t+bud))*pet.yz;
    p=center+pet*(.22+.74*hash(bud+8.))*season;
    glow=(.55+air*.71+hit)*(smoothstep(-53.,-41.,z)*(1.-smoothstep(22.,29.,z)));
    key=hash(bud);
  `,`
    float vein=exp(-abs(u-.5)*17.)+.35*pow(abs(u*2.-1.),5.);
    col=mix(vec3(1.,.09,.22),vec3(1.,.61,.13),key)*(.36+vein+1.4*pow(1.-v,4.));
    alpha=glow*(1.-v*.46);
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
        p.xy=spin(.055*wave)*p.xy;
        p+=normalize(p+vec3(.001))*wave*.48;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        strength=(1.-smoothstep(21.,30.,length(p)))*smoothstep(.6,3.,-eye.z)*(.28+.4*hue+air*.64+wave*1.8+rhythm.z*hue);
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

  // Sustained sound changes the pace of a stroke. Integrating phase avoids
  // teleporting entire flocks when bass enters late in a long listening session.
  const course=new V(), destination=new V();
  let free=false, hovering=false, glide=0;
  field.glide={value:0};
  function resumeTour(){ free=false; hovering=false; }
  function brake(){free=true;hovering=true;}
  function aimCourse(){if(pilot.aim)course.set(0,0,-1).applyQuaternion(pilot.aim);}
  function toggleHover(){ if(free)hovering=!hovering; }
  let waveAt=-1, boost=0, distance=0;
  const rippleOrigin=new V();
  // Resolve only the solid portion of each landmark. The rotating city is
  // a circular bore through a cylinder, so the entire tunnel stays usable.
  const contact=new V(), normal=new V(), inverse=new THREE.Quaternion();
  function deflect(body,kind){
    if(!body.active)return;
    const node=body.node, scale=node.scale.x;
    if(scale<.4 || node.position.lengthSq()>1600)return;
    inverse.copy(node.quaternion).invert();
    contact.copy(node.position).negate().applyQuaternion(inverse).divideScalar(scale);
    const radius=(pilot.mount?1.9:pilot.radius)/scale;
    let depth;
    if(kind===1){
      const a=.22*Math.sin(contact.z*.07+field.clock.value*.06)+music.bass*.22*Math.sin(contact.z*.11-field.clock.value*.3);
      const x=contact.x-4*Math.cos(a), y=contact.y-4*Math.sin(a);
      const outer=14+radius-Math.hypot(contact.x,contact.y);
      const inner=Math.hypot(x,y)-9.94+radius;
      const end=22+radius-Math.abs(contact.z);
      depth=Math.min(outer,inner,end);
      if(depth===inner)normal.set(-x,-y,0);
      else if(depth===outer)normal.set(contact.x,contact.y,0);
      else normal.set(0,0,Math.sign(contact.z));
    }else{
      if(kind===3)contact.y+=8.65;
      const r=(kind===3?5:4)+radius, h=kind===3?1.25+radius:r;
      normal.set(contact.x/r,contact.y/h,contact.z/r);
      const len=normal.length();
      if(len>=1)return;
      normal.set(normal.x/r,normal.y/h,normal.z/r);
      depth=(1-len)*h;
    }
    if(depth<=0)return;
    if(normal.lengthSq()<1e-6)normal.set(0,1,0);
    normal.normalize().applyQuaternion(node.quaternion);
    origin.addScaledVector(normal,depth*scale);
    const inward=velocity.dot(normal);
    if(inward<0){
      velocity.addScaledVector(normal,-inward*1.18);
      pilot.contact=Math.max(pilot.contact,Math.min(1,-inward*.16));
    }
  }

  function update(t,dt,camera,bands,energy,onset,wave,steering,tier,events,intent) {
    field.fan.value=intent?.flock ?? 0;
    chorus.x+=dt;
    petals.visible=dt>0 && chorus.x<(chorus.y?3.6:1.6);
    soundtrack(dt,events);
    ribbons.visible=fronts.some(f=>f.w>=0 && f.w<14);
    if(pilot.sun)field.sunlight.value.copy(pilot.sun);
    for(const [name,value] of [['bass',bands.kick],['mid',bands.pres],['air',bands.air],['energy',energy],['pulse',onset]]) {
      music[name]=smooth(music[name],Math.min(1,value),value>music[name]?5:1.65,dt);
    }
    if(events)music.pulse=dt>0?Math.max(events.beat?1:0,music.kick*.8):0;
    remember(dt);
    pilot.contact*=Math.exp(-dt*4);
    const manual=pilot.axis.lengthSq()>.001;
    boost=smooth(boost,manual?(pilot.sprint?1.85:.86):steering?1:0,3.4,dt);
    const speed=2.77+music.bass*1.91+boost*7.4;
    glide+=dt*(1+music.bass*.36);
    field.glide.value=glide;
    if(manual && dt>0){
      course.copy(pilot.axis).clampLength(0,1).applyQuaternion(pilot.aim || camera.quaternion);
      free=true; hovering=false;
    }else if(steering && dt>0){
      if(pilot.aim)aimCourse();
      else camera.getWorldDirection(course);
      free=true; hovering=false;
    }
    if(free) forward.copy(course);
    else {
      // Approach the landmarks on a curve. Aim through the open heart of
      // each palace, including when a later sector trades it with the moth.
      const city=landmarks[1].node;
      const d=-origin.z;
      const x=112*Math.round(origin.x/112), y=112*Math.round(origin.y/112);
      destination.set(x+4.6*Math.sin(d*.064),y+2.5-2.5*Math.cos(d*.099),origin.z-9);
      if(landmarks[1].active && city.position.z<26 && city.position.z>-34){
        const pull=(1-THREE.MathUtils.smoothstep(-city.position.z,6,34))*(1-THREE.MathUtils.smoothstep(city.position.z,12,26));
        destination.x+=(origin.x+city.position.x-destination.x)*pull;
        destination.y+=(origin.y+city.position.y-destination.y)*pull;
        destination.z=origin.z-Math.max(2.4,Math.min(9,-city.position.z*.54));
      }
      forward.subVectors(destination,origin);
      forward.z=Math.min(forward.z,-1.65*Math.hypot(forward.x,forward.y));
      forward.normalize();
    }
    const thrust=pilot.mount ? 1+.12*Math.sin(glide*1.9) : pilot.thrust;
    velocity.lerp(forward.multiplyScalar(hovering?0:speed*thrust),1-Math.exp(-dt*(manual?5.4:3.1)));
    for(const animal of mounts)if(pilot.mount===animal || animal.departure>0)swim(animal,t,dt);
    origin.addScaledVector(velocity,dt);
    distance+=dt*velocity.length();
    if(wave>waveAt){waveAt=wave;rippleOrigin.copy(origin);}
    field.source.value.subVectors(rippleOrigin,origin);
    field.front.value=waveAt<0?-10:(t-waveAt)*8.4;
    field.clock.value=t;field.low.value=music.bass;field.voice.value=music.mid;
    field.air.value=music.air;field.pulse.value=music.pulse;
    orchard.geometry.instanceCount=tier===0?6*96:tier===1?6*144:6*216;
    migration.geometry.instanceCount=tier===0?18:36;
    horizon.visible=tier>0;
    flock.geometry.instanceCount=tier===0?1440:2160;
    dustGeo.setDrawRange(0,tier===0?2600:count);
    streamers.visible=dt>0 && velocity.lengthSq()>.4 && (pilot.following || manual || steering);
    field.wakeSize.value=pilot.mount?pilot.mount.span*.36:1.35;
    stage(t,camera,dt);
    if(free && dt>0){
      deflect(landmarks[0],0);
      deflect(landmarks[1],1);
      deflect(landmarks[3],3);
    }
    const visitor=pilot.mount?.body || landmarks[4];
    if(visitor.active)field.visitor.value.copy(visitor.node.position);
    else field.visitor.value.set(0,0,100);
    stream(camera,dt,tier);
  }
  // Signed optical depth at the eye. This is the same surface used by
  // the corrugated sheets above, including the 36-unit repeat in Y.
  function depthAt(eye,t){
    const x=origin.x+eye.x,z=origin.z+eye.z;
    const h=Math.sin(x*.19+z*.096+t*.26)*1.45+Math.cos(z*.24-t*.3)*.92
      +Math.sin(Math.hypot(x,z)*.66-t*.61)*.21+Math.sin(z*.067+.5)*7;
    return wrap(origin.y+eye.y-h,36);
  }
  return {pilot,mounts,respond,pressureAt,pickAnimal,mountAnimal,brake,aimCourse,update,guideEye,transition,depthAt,origin,velocity,music,encounter,resumeTour,toggleHover,get hovering(){return hovering;},get free(){return free;},get glide(){return glide;}, get distance(){return distance;}};
};
