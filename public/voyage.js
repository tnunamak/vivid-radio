// The prepared front is already this far from its birthplace at this tick.
// A live edge is born at the tick, then advances as it did before the table.
function pressureFrontBirth(event,dt){
  if(!event?.fresh || !(dt>0))return -1;
  return event.source==="live.beat"?dt*18:Math.max(0,event.eventAge??event.since)/1000*18;
}
// The school stays in camera-scale coordinates. Sector IDs are absolute so
// turning back brings the same formations into view, even across a boundary.
window.createVoyage = function (THREE, scene, worldSeed=17) {
  const V = THREE.Vector3;
  const flight=window.createPilot(THREE);
  const {origin,velocity,brake,resumeTour,toggleHover}=flight;
  let music = Object.freeze({drives:null});
  const schoolFocus={value:0};
  const crossing=window.createCrossing?.(THREE,scene,schoolFocus);
  const field = {
    tide:{value:crossing?.wave??new THREE.Vector4(0,0,0,-100)},
    timbre:{value:crossing?.color??new THREE.Vector4(0,0,0,0)},
    origin:{value:origin}, clock:{value:0}, voice:{value:0},
    air:{value:0}, front:{value:-10}, source:{value:new V()},
  };
  field.arc={value:new THREE.Vector4()};
  // Read-only staging after the chase pose is final. No winner switch,
  // hysteresis or camera feedback. A second subject shares the available light.
  const framing={value:new THREE.Vector4(0,0,-1,0)};
  field.framing=framing;
  field.schoolFocus=schoolFocus;
  const schoolDepth={value:0};
  // The same local emitters colour the haze and the animals passing through it.
  const forward=new V(),offset=new V();
  function incident(point,direction,tint){
    direction.set(0,0,0);
    tint.set(0,0,0);
    for(let i=0;i<lamps.length;i++){
      const lamp=lamps[i];
      if(!lamp.w)continue;
      offset.set(lamp.x,lamp.y,lamp.z).sub(point);
      const d=offset.length();
      const power=lamp.w/(1+d*d*.006);
      direction.addScaledVector(offset,power/Math.max(1,d));
      tint.addScaledVector(hues[i],power);
    }
    direction.normalize();
  }
  function compose(camera,target,flow,fill=1,schoolFocus=0){
    field.schoolFocus.value=schoolFocus;
    // The whole school must fit inside the clear water during a pass.
    // Use the same eye-depth fade as a close fly-by. A doorway in front
    // of a receiver cannot keep its depth after the doorway has faded.
    schoolDepth.value=schoolFocus*(camera.position.distanceTo(target.position)+4);
    forward.set(0,0,-1).applyQuaternion(camera.quaternion);
    let sum=0;
    for(const body of landmarks){
      const node=body.node;
      offset.subVectors(node.position,camera.position);
      const distance=Math.max(.01,offset.length());
      const extent=body.radius*node.scale.x/distance;
      const facing=offset.dot(forward)/distance;
      const central=THREE.MathUtils.smoothstep(facing+.16*Math.min(1,extent),.54,1);
      body.weight=body.active ? central*THREE.MathUtils.smoothstep(extent,.08,.57) : 0;
      if(node===target)body.weight=1;
      sum+=body.weight;
    }
    const opening=flow?.presence??0;
    // A frame the song does not fill, or a visitor arriving, quiets everything but the subject.
    const quiet=Math.min(1,(1-fill)*(1-fill)+.8*opening);
    for(const body of landmarks){
      const compete=sum-body.weight;
      const yieldToOthers=compete/(1+compete);
      const subject=body.node===target ? 1 : flow?.visitor && body===mounts[1].body ? opening : 0;
      const share=(1-.64*yieldToOthers)*(.61+.39*body.weight)*(1-.32*quiet)*(.38+.62*fill);
      body.exposure.value=(share+(1-share)*subject)*(1-.65*schoolFocus);
    }
    offset.subVectors(target.position,camera.position).normalize();
    framing.value.set(offset.x,offset.y,offset.z,Math.min(1,.6*sum+.7*quiet));
  }
  const current={wave:field.tide.value,power:0,gather:0,gathering:false};
  const smooth = (value,goal,rate,dt) => value+(goal-value)*(1-Math.exp(-rate*dt));
  const wrap = (x,length) => x-length*Math.floor(x/length+.5);
  const seed = n => { const k=Math.sin(n*35.13+7.01)*46131.72; return k-Math.floor(k); };
  // A soft shadow shared by the distant sky and the surface between the
  // camera and the city. Two lobes cover the mouths from either approach.
  // Ray tests keep the rest of the world lit when the listener turns away.
  const shadow={
    uniforms:{mouthA:{value:new V()},mouthB:{value:new V()},shadeRadius:{value:0},shadeDepth:{value:0}},
    glsl:`
      uniform vec3 mouthA,mouthB;
      uniform float shadeRadius,shadeDepth;
      float aperture(vec3 ray,vec3 mouth){
        vec3 p=(mouth-cameraPosition)/shadeRadius;
        float along=dot(p,ray);
        vec3 side=p-along*ray;
        return smoothstep(-.5,.35,along)*(1.-smoothstep(.38,1.,dot(side,side)));
      }
      float cityShadow(vec3 ray){
        if(shadeDepth<=0.)return 0.;
        return shadeDepth*max(aperture(ray,mouthA),aperture(ray,mouthB));
      }
    `
  };
  Object.assign(field,shadow.uniforms);
  const local = new V();
  const landmarks = [
    [window.makeOrrery,15,new V(1,.42,.12),"eclipse"],
    [window.makePalace,19,new V(.15,.68,1),"passage"],
    [window.makePollinator,13,new V(.43,.32,1)],
    [window.makeArbor,17,new V(1,.24,.43)],
    [window.makeCetacean,19,new V(.09,.55,1)]
  ].map(([build,radius,hue,cue],i)=>{
    const node = new THREE.Group();
    node.name=cue || "resident-"+i;
    scene.add(node);
    const update=build(THREE,node,13+i*17);
    const eclipseLight={value:0},exposure={value:1};
    // The eye can enter any solid during free flight. Dissolve only the
    // nearest surfaces, keeping depth testing on the rest of the landmark.
    node.traverse(mesh=>{
      const mat=mesh.material;
      if(!mat?.isShaderMaterial || mat.userData.nearFade)return;
      mat.userData.nearFade=true;
      mat.uniforms.uEclipseLight=eclipseLight;
      mat.uniforms.uExposure=exposure;
      mat.uniforms.uSchoolDepth=schoolDepth;
      const coverage=mat.transparent?
        "gl_FragColor.a*=smoothstep(2.,9.,1./gl_FragCoord.w-uSchoolDepth);" :
        `float nearCover=smoothstep(1.3,6.0,1./gl_FragCoord.w-uSchoolDepth);
         if(nearCover<1. && nearCover<=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;`;
      mat.fragmentShader=mat.fragmentShader.replace(/void main\s*\(\s*\)/,'void shadeLandmark()')+`
        uniform float uEclipseLight,uExposure,uSchoolDepth;
        void main(){
          shadeLandmark();
          ${coverage}
          gl_FragColor.rgb*=uExposure*mix(vec3(1.),vec3(.19,.27,.42),uEclipseLight);
        }
      `;
    });
    return {node,update,cue,radius,hue,eclipseLight,exposure,weight:0,active:false};
  });
  const lamps=landmarks.map(()=>new THREE.Vector4(0,0,0,0));
  const hues=landmarks.map(body=>body.hue);
  const lights={lamps,hues}, contact=window.createContactLight?.(THREE,scene);
  function contactLight(camera,focus,swimmers,dt,reduced){
    contact?.update({camera,focus,landmarks,lights,swimmers,dt,reduced,schoolFocus:schoolFocus.value});
  }

  // Animals detach from their home sector during a ride. Their original
  // rig keeps animating, including on the approach and on departure.
  const mounts=[{id:"moth",body:landmarks[2],label:"silk moth",span:15},{id:"whale",body:landmarks[4],label:"star whale",span:22}];
  const pilot={mount:null,axis:new V(),sprint:false,thrust:1,center:new V(),aim:new THREE.Quaternion(),following:false,radius:1,contact:0,
    velocity,current:null,contactId:null,exploring:false,catch:false};
  const heading=new V(0,0,-1),turnTo=new THREE.Quaternion(),bank=new THREE.Quaternion();
  const up=new V(0,1,0),rollAxis=new V(0,0,1);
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
    flight.ride(next?.id ?? null,next?.j.group.position ?? zero);
    if(next)next.departure=0;
  }
  function swim(animal,t,dt){
    const node=animal.j.group;
    if(animal===pilot.mount){
      node.position.copy(flight.approach);
      node.position.y+=.52*Math.sin(flight.glide*1.26);
      node.scale.setScalar(smooth(node.scale.x,1,2,dt));
      if(flight.incoming.lengthSq()>.06)heading.copy(flight.incoming).normalize();
      if(flight.hovering)heading.set(0,0,-1).applyQuaternion(pilot.aim);
      turnTo.setFromRotationMatrix(facing.lookAt(zero,heading,up));
      bank.setFromAxisAngle(rollAxis,.13*Math.sin(flight.glide*.91));
      turnTo.multiply(bank).multiply(animal.rest);
      node.quaternion.slerp(turnTo,1-Math.exp(-dt*6.5));
    }else{
      // Arc away from the school before rejoining the spatial generator.
      node.position.addScaledVector(flight.incoming,-dt);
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
  function stage(t,camera,dt,intent,tier) {
    let attention=window.vividWeather.attention(null,null,dt===0,crossing?intent?.migration:null);
    encounter.weight=0;
    shadow.uniforms.shadeDepth.value=0;
    for(const [i,body] of landmarks.entries()){
      const {node,update}=body;
      body.eclipseLight.value=0;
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
      const site=flight.sites[i];
      const flow=intent?.migration;
      const arrival=i===4 && flow?.visitor && crossing ?
        THREE.MathUtils.smoothstep(flow.age,-2.4,-.22)*(1-THREE.MathUtils.smoothstep(flow.age,2.45,4.8)) : 0;
      body.active=node.visible=site.active || arrival>0;
      if(!body.active)continue;
      if(body.rider)body.rider.arrival=Math.min(1,body.rider.arrival+dt*.65);
      node.scale.setScalar(site.scale*(body.rider?THREE.MathUtils.smoothstep(body.rider.arrival,0,1):1));
      node.position.copy(site.position);
      node.rotation.set(0,site.yaw,site.roll);
      // Frame the same underlying route in all playback variants.
      const ahead=-node.position.z;
      const weight=THREE.MathUtils.smoothstep(ahead,2,14)*
        (1-THREE.MathUtils.smoothstep(ahead,26,40))*
        (1-THREE.MathUtils.smoothstep(Math.abs(node.position.x),14,31));
      if(site.active && weight>encounter.weight){
        encounter.weight=weight;
        encounter.point.copy(node.position);
      }
      if(arrival>0){
        // One real, selectable whale. A ride takes precedence above.
        const w=crossing.wave,side=flow.variation<.5?-1:1;
        const x=side*(flow.age-.65)*2.8;
        // Retire the resident silhouette before changing its origin, and
        // shrink the traveller into the distance before bringing it back.
        const emerge=THREE.MathUtils.smoothstep(arrival,.24,1);
        if(!emerge)node.scale.multiplyScalar(site.active?1-arrival/.24:0);
        else {
          const far=1-emerge;
          node.position.set(w.x+x,w.y+2.6+flow.age*.72,w.z+1-1.5*flow.age-25*far);
          node.rotation.set(0,side>0?-.3:Math.PI+.3,side*.18);
          node.scale.setScalar(emerge*(.49+.14*flow.weight));
        }
      }
      if(flow && crossing && !body.rider){
        const w=crossing.wave, p=node.position;
        const range=Math.hypot(p.x-w.x,p.y-w.y,p.z-w.z);
        body.eclipseLight.value=(1-THREE.MathUtils.smoothstep(range,16,48))*
          Math.max(flow.sails,flow.vault)*flow.presence*(flow.visitor ? .9 : .51+.43*flow.gather);
      }
      node.updateMatrixWorld();
      node.worldToLocal(local.copy(camera.position));
      if(body.cue && intent?.[body.cue]){
        const nearby=1-THREE.MathUtils.smoothstep(local.length(),40,68);
        const amount=window.vividWeather.attention(intent.passage,intent.eclipse,dt===0);
        attention=Math.max(attention,nearby*amount);
      }
      const shade=intent?.passage?.shade;
      if(body.cue==="passage" && shade>0){
        const u=shadow.uniforms;
        node.localToWorld(u.mouthA.value.set(0,0,12));
        node.localToWorld(u.mouthB.value.set(0,0,-12));
        u.shadeRadius.value=14*site.scale;
        u.shadeDepth.value=shade*(1-THREE.MathUtils.smoothstep(local.length(),40,68));
      }
      if(body.cue)update(t,music,local,intent?.[body.cue] ?? null,tier,site.variation);
      else update(t,music,local,arrival);
    }
    chorus.w=1-.6*attention;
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
  const accents=new THREE.Vector3();
  field.accents={value:accents};
  field.fronts={value:fronts};
  field.rhythm={value:new THREE.Vector2()};
  let slot=0;
  function soundtrack(dt){
    if(music.reset || dt<=0 || !music.playing){
      for(const front of fronts)front.w=-100;
      waveAt=-10;
    }
    if(music.reset){
      history.fill(0);
      score.needsUpdate=true;
      sampleAge=0;
    }
    const drive=music.drives?.front, birth=pressureFrontBirth(drive,dt);
    if(birth>=0){
      slot=(slot+1)%3;
      births[slot].copy(origin).add(pilot.center);
      fronts[slot].w=birth;
      accents.setComponent(slot,drive.strength);
    }
    for(let i=0;i<3;i++){
      const f=fronts[i];
      if(f.w<0)continue;
      if(i!==slot || birth<0)f.w+=dt*18;
      if(f.w>28)f.w=-100;
      f.set(births[i].x-origin.x,births[i].y-origin.y,births[i].z-origin.z,f.w);
    }
    field.rhythm.value.set(Math.max((music.drives?.['voyage.wakeKick']?.value??0),pilot.contact),(music.drives?.['voyage.wakeSwell']?.value??0));
  }
  function pressureAt(p,incomingOnly=false){
    if(incomingOnly)return crossing?.pressure(p)??0;
    let pressure=0;
    for(let i=0;i<fronts.length;i++){
      const f=fronts[i];
      if(f.w<0)continue;
      const age=f.w-Math.hypot(p.x-f.x,p.y-f.y,p.z-f.z);
      if(age>=0)pressure=Math.max(pressure,accents.getComponent(i)*Math.exp(-age*.38)*(1-f.w/32));
    }
    return Math.max(pressure,crossing?.pressure(p)??0);
  }
  const common=`
    uniform vec4 arc, framing;
    uniform float schoolFocus;
    // The eye follows the swimmer through a pocket of still water.
    // Keep colour at the edges, quiet surfaces behind and in front.
    float atmosphere(vec3 p){
      vec3 ray=p-cameraPosition;
      float dist=max(.01,length(ray));
      float clear=smoothstep(.93,.998,dot(ray,framing.xyz)/dist);
      float farBank=smoothstep(12.,78.,dist);
      return (1.-.78*clear)*(1.-.68*farBank)*(1.-.52*framing.w);
    }
    uniform vec3 accents;
    uniform vec4 fronts[3],chorus,tide,timbre;uniform vec2 rhythm;
    float tideAt(vec3 p){
      float d=distance(p,tide.xyz)-tide.w;
      return timbre.x*exp(-.089*d*d);
    }
    uniform float fan;
    uniform sampler2D score;
    uniform float wakeSize, clock, voice, air, front, glide;
    uniform vec3 origin,source,swimmer,visitor,driftSpeed,sunlight;
    float hash(float f){return fract(sin(f*17.13+4.31)*438.435);}
    float impact(vec3 p){float d=length(p-source)-front;float result=max(tideAt(p),exp(-d*d*.17));
      for(int k=0;k<3;k++){
        float radius=fronts[k].w;
        float x=abs(length(p-fronts[k].xyz)-radius);
        result+=accents[k]*max(0.,1.-x*.78)*(1.-smoothstep(4.,28.,radius));
      }
      return result;
    }
    mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  `;
  function batch(grid,count,vertex,fragment,additive=true,far=false,attributes=""){
    const g=new THREE.InstancedBufferGeometry();
    g.attributes=grid.attributes; g.index=grid.index; g.instanceCount=count;
    g.setAttribute("serial",new THREE.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>i),1));
    const mat=new THREE.ShaderMaterial({
      uniforms:field,side:THREE.DoubleSide,transparent:true,depthWrite:false,
      blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,
      vertexShader:common+`
        ${attributes}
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
          gl_FragColor=vec4(col*mix(vec3(1.),vec3(.29,.42,.57),shade),fade*alpha*(1.-.76*schoolFocus));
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
    glow=chorus.w*(.42+.58*pow(1.-u,3.))*smoothstep(0.,.26,trail)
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
    glow=smoothstep(0.,.23,u)*(1.-smoothstep(.25,1.,u))*(.075+.12*voice);
  `,`
    col=mix(vec3(.15,.75,1.),vec3(1.,.56,.29),key*key);
    alpha=glow*sin(3.14159*v);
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
    key=(1.-smoothstep(34.,43.,abs(level)))*
      (1.-.88*cityShadow(normalize(p-cameraPosition)));
    glow=impact(p);
    key*=.56*atmosphere(p);
  `,`
    float f=v+.12*sin(u*4.+t*.28)+.07*cos(v*9.-t*.38+u*6.);
    float wave=.5+.5*cos(37.*f+sin(u*8.+f*19.));
    float vein=pow(wave,12.);
    float ripple=pow(.5+.5*cos(135.*f+u*3.-t*.6),6.);
    float envelope=pow(.5+.5*sin(f*3.8+t*.2),2.);
    col=mix(vec3(.055,.24,.48),vec3(.16,.94,.87),vein*.6+ripple*.29);
    col+=vec3(.45,.15,.44)*envelope;
    alpha=(.023+envelope*(.066+vein*.28+ripple*.09)+glow*.36)*key*(.79+voice);
  `,true,false,shadow.glsl);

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

  const flowers=window.createBloomField?.(THREE,worldSeed);
  const bloom=window.makeAnemones?.(THREE,scene,schoolFocus);
  const updateTides=window.createTides?.(THREE,batch,field);
  const updateMigration=window.createMigration(THREE,batch,field);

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
    history[0]=255*(music.drives?.['voyage.wakeLow']?.value??0);history[1]=255*(music.drives?.['voyage.wakeVoice']?.value??0);
    history[2]=255*(music.drives?.['voyage.wakeAir']?.value??0);history[3]=255*(music.drives?.['voyage.wakeAccent']?.value??0);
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
    glow*=.66*atmosphere(p)*(1.-smoothstep(16.,29.,length(streamAxis)));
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
    col=vec3(.014,.018,.062)+sky*(.07+.11*band+.15*rhythm.y+.43*max(0.,day))*smoothstep(-.04,.28,day);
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
  function stream(camera,dt,tier) {
    refreshSites();
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const body of landmarks){
      bounds.center.copy(body.node.position);
      bounds.radius=body.radius*body.node.scale.x;
      body.node.visible=body.active && (body.rider===pilot.mount || view.intersectsSphere(bounds));
    }

    bounds.radius=24;
    field.range.value=smooth(field.range.value,tier===0?62:tier===1?76:89,2,dt);
    let count=0;
    const charge=(music.drives?.['voyage.outpostCharge']?.value??0);
    for(let j=0;j<siteCount;j++){
      const site=neighbours[j];
      bounds.center.subVectors(site.center,origin);
      const d2=bounds.center.lengthSq();
      if(d2>field.range.value**2)continue;
      let life=gardens.get(site.id)||0;
      if(d2<32**2 && dt>0 && charge>.025 && life<1){
        life=Math.min(1,life+dt*charge*.6*(1-d2/1024));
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
      // Adjacent places share a silhouette family and palette. Keep each
    // district's local seed for the proportions and fine ornament.
      vec3 basin=floor((site.xyz+66.)/132.);
      float family=mod(basin.x+2.*basin.y-basin.z,4.);
      float form=family;
      float fire=impact(center);
      key=(family+.17+.66*gene)*.25;
      ${shape}
      // Neighbouring sites share a regional up axis, even across cell boundaries.
      vec3 region=basin;
      float tilt=dot(region,vec3(.72,1.15,-.51));
      p.xy=spin(tilt+gene*.28)*p.xy;
      p.yz=spin(.3*sin(tilt)+.14*gene)*p.yz;
      float arrival=tideAt(center+p);
      float pull=timbre.w*(1.-smoothstep(10.,75.,distance(center,tide.xyz)));
      p.xz=spin(.28*pull-.24*arrival)*p.xz;
      p=center+p*falloff*(1.+.11*arrival-.085*pull);
      glow=(glow*(1.-.42*pull)+arrival*1.55)*(.24+.76*atmosphere(p));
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
    glow=(.2+.32*life+pow(max(0.,runner),56.)*1.5+fire*1.6)*falloff;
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
    glow=(.25+.9*accent+fire)*falloff;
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
    // The cell owns the anatomy. Every rib samples the same five
    // seconds of sound at a different depth, including on a reverse pass.
    vec2 cell=floor(origin.xy/72.+.5);
    vec2 axis=cell*72.+vec2(1.4*sin(.064*z),2.);
    float place=dot(vec3(cell,room),vec3(53.,113.,79.));
    float twist=hash(place+13.);
    float reach=hash(place+29.);
    float keel=hash(place+71.);
    float wind=hash(place+41.)>.5?1.:-1.;
    // Correlated bays can become a closed nave, a stair or a suspended
    // comb, with different profiles even at the same depth off-route.
    float stair=smoothstep(.26,.86,twist);
    float reed=smoothstep(.36,.95,reach)*(1.-stair);
    float theme=stair+2.*reed;
    vec4 phrase=texture2D(score,vec2((rib+9.)*.05,.5));
    float phase=phrase.g;
    float openness=1.-smoothstep(.06,.53,phase);
    float radius=7.7+openness*2.8+rib*rib*.073;
    radius+=stair*(3.5+3.5*sin(rib*(.26+.18*keel)));
    radius+=reed*(5.5+5.5*cos(rib*.44));
    radius+=1.7*arc.y-1.15*arc.x+.63*arc.z*sin(rib*.45)+1.55*phrase.r*(.5+.5*cos(rib*.61+side*keel));
    float a=(u-.5)*3.58*(1.-.62*stair-.28*reed);
    float roll=mix(.85*sin(place*2.7)+wind*rib*(.04+.14*keel+.24*stair)
                    +side*.52*stair,.18*sin(rib*.25+glide*.18),reed);
    roll+=side*(.32*phrase.b+.13*phase)*sin(rib*.37+keel*6.28);
    float h=sin(a);
    float shell=6.283185*v;
    float barrel=.36+.32*pow(abs(h),3.)+.24*(.5+.5*cos(rib*2.1));
    float radiusX=radius*(1.-.44*pow(abs(h),3.));
    vec2 crossSection=vec2(side*(radiusX*cos(a)+barrel*cos(shell)*cos(a)),(radius*1.34+barrel*cos(shell))*h+2.*h*h*h);
    crossSection=spin(roll)*crossSection;
    p=vec3(axis+crossSection,z+barrel*sin(shell)+3.8*cos(a*2.5+rib*.16))-origin;
    float edge=1.-smoothstep(21.,35.,length(axis-origin.xy));
    key=theme;
    float running=pow(.5+.5*cos(8.*a+rib*.36-glide*1.4),12.);
    glow=edge*(.13+phase*.73+impact(p)*1.3+phrase.a*.76+running*(.21+phrase.b));
    // One illuminated span travels through each bay. Leave the other
    // ribs as silhouettes so the foreground can frame the next opening.
    float span=cos(.39*rib+6.283*twist-glide*.48+side*1.15);
    float light=smoothstep(.25,.98,span+.27*phrase.a);
    float airspace=atmosphere(p);
    glow*= (.08+.92*light)*(.14+.86*airspace);
    st=vec2(u,v);
    if(edge<1.)p.xy=mix(axis-origin.xy,p.xy,edge);
  `,`
    float rim=pow(.5+.5*cos(v*6.283+3.14),14.);
    float facet=.5+.5*cos(v*6.283-2.);
    float braid=pow(.5+.5*cos(v*37.7+sin(u*39.)*2.),9.);
    float rune=pow(.5+.5*cos(u*409.),9.);
    vec3 gold=mix(vec3(1.,.49,.11),vec3(.16,1.,.75),smoothstep(.12,.93,key));
    gold=mix(gold,vec3(.91,.28,.58),smoothstep(1.,1.82,key));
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
    glow=atmosphere(p)*(.55+air*.71+hit)*(smoothstep(-53.,-41.,z)*(1.-smoothstep(22.,29.,z)));
    key=hash(bud);
  `,`
    float vein=exp(-abs(u-.5)*17.)+.35*pow(abs(u*2.-1.),5.);
    col=mix(vec3(1.,.09,.22),vec3(1.,.61,.13),key)*(.36+vein+1.4*pow(1.-v,4.));
    alpha=glow*(1.-v*.46);
  `);

  // Near field: pinprick stars pulled into a loose spiral by each pulse.
  const count=5600, dustGeo=new THREE.BufferGeometry();
  dustGeo.setAttribute('position',new THREE.BufferAttribute(Float32Array.from({length:count*3},(_,i)=>seed(i)*62-31),3));
  field.moteStir={value:0};
  const dust=new THREE.Points(dustGeo,new THREE.ShaderMaterial({
    uniforms:field, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:common+`
      uniform float moteStir;
      varying float strength, hue;
      void main(){
        vec3 p=mod(position-origin+31.,62.)-31.;
        hue=hash(position.x+position.y);
        float distanceToBell=length(p-swimmer);
        float wave=impact(p)*smoothstep(2.,8.,distanceToBell);
        vec3 away=(p-swimmer)/max(.1,distanceToBell);
        p+=away*(1.-smoothstep(.7,5.,distanceToBell))*(rhythm.x*.61-.16-.34*arc.y);
        p+=.39*vec3(sin(clock*.7+p.y),cos(clock*.47+p.z),cos(clock*.6+p.x));
        if(moteStir>0.)p+=moteStir*.23*vec3(sin(clock*1.07+p.z),cos(clock*.93+p.x),sin(clock*.81+p.y));
        p.xy=spin(.055*wave)*p.xy;
        p+=normalize(p+vec3(.001))*wave*.48;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        strength=(.25+.75*atmosphere(p))*(1.-smoothstep(21.,30.,length(p)))*smoothstep(.6,3.,-eye.z)*(.28+.4*hue+air*.64+wave*.95);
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

  field.glide={value:0};
  function aimCourse(){flight.aimCourse(pilot.aim);}
  let waveAt=-1;
  const rippleOrigin=new V();

  function update(t,dt,camera,frame,wave,steering,tier,intent,arc,vocal=0) {
    field.arc.value.set(arc?.build??0,arc?.after??0,arc?.harmonic??0,vocal);
    music=frame;
    field.fan.value=intent?.flock ?? 0;
    chorus.x+=dt;
    petals.visible=dt>0 && chorus.x<(chorus.y?3.6:1.6);
    soundtrack(dt);
    if(pilot.sun)field.sunlight.value.copy(pilot.sun);
    remember(dt);
    const manual=flight.step(t,dt,(music.drives?.['pilot.contactBass']?.value??0),pilot,steering,music.drives?.pace,music.drives?.["lead.height"],music.drives?.["company.drive"]);
    pilot.contact=flight.impact;
    field.glide.value=flight.glide;
    for(const animal of mounts)if(pilot.mount===animal || animal.departure>0)swim(animal,t,dt);
    if(dt>0 && wave>waveAt){waveAt=wave;rippleOrigin.copy(flight.stagedOrigin);}
    field.source.value.subVectors(rippleOrigin,flight.stagedOrigin);
    field.front.value=waveAt<0?-10:(t-waveAt)*8.4;
    field.clock.value=t;field.voice.value=(music.drives?.['voyage.waterVoice']?.value??0);
    field.air.value=(music.drives?.['voyage.waterAir']?.value??0);
    orchard.geometry.instanceCount=tier===0?6*96:tier===1?6*144:6*216;
    horizon.visible=tier>0;
    field.moteStir.value=music.drives?.["motes.stir"]?.value??0;
    dustGeo.setDrawRange(0,tier===0?2600:count);
    streamers.visible=dt>0 && velocity.lengthSq()>.4 && (pilot.following || manual || steering);
    field.wakeSize.value=pilot.mount?pilot.mount.span*.36:1.35;
    const migration=intent?.migration;
    crossing?.update(t,music,tier,migration,origin,velocity,chorus.y*Math.max(0,1-chorus.x/3.6));
    current.gathering=field.fan.value<0;
    current.power=field.timbre.value.x;current.gather=field.timbre.value.w;
    stage(t,camera,dt,intent,tier);
    for(const [i,body] of landmarks.entries()){
      const p=body.node.position;
      const light=body.active ? THREE.MathUtils.smoothstep(body.node.scale.x,0,.6)*(1-body.eclipseLight.value) : 0;
      lamps[i].set(p.x,p.y,p.z,light*(.78+.22*(arc?.level??0)));
    }
    if(migration)chorus.w*=1-.48*migration.release;
    const visitor=pilot.mount?.body || landmarks[4];
    if(visitor.active)field.visitor.value.copy(visitor.node.position);
    else field.visitor.value.set(0,0,100);
    if(flowers){
      flowers.update(origin,pilot.center,field.visitor.value,music,dt,pressureAt,pilot);
      bloom?.(t,music,tier,flowers.sites);
    }
    updateMigration(t,flight.glide,dt,tier,origin,pilot.center,velocity,field.visitor.value,(music.drives?.['flock.flow']?.value??0),flowers?.sites,
      music.drives?.['migration.finBend']?.value??0,music.drives?.['migration.glowAccent']?.value??0,
      music.drives?.['migration.spacing']?.value??0,music.reset);
    updateTides?.(music,dt,tier,velocity,flight.distance);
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
  function dispose(){contact?.dispose();updateMigration.dispose?.();}
  return {compose,contactLight,dispose,framing,lamps,hues,incident,illuminate:flowers?.illuminate,current,tide:field.tide.value,timbre:field.timbre.value,get audienceLight(){return chorus.w;},shadow,pilot,mounts,respond,pressureAt,pickAnimal,mountAnimal,brake,aimCourse,update,guideEye,transition,depthAt,origin,velocity,get music(){return music;},encounter,resumeTour,toggleHover,get hovering(){return flight.hovering;},get free(){return flight.free;},get glide(){return flight.glide;}, get distance(){return flight.distance;}};
};
