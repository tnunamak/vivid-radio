// A pass uses the same swimmers, locomotion and light as free swimming.
// The host owns the session. Only the score model decides what a press did.
function createRelaySchool(THREE,scene,animals,model,host) {
  const school=new Map(animals.map((member,index)=>[member.id,{...member,index}]));
  const up=new THREE.Vector3(), right=new THREE.Vector3(), back=new THREE.Vector3();
  const places=new Map(), left=new THREE.Vector3(), rightward=new THREE.Vector3(), spare=new THREE.Vector3();
  const flow=new THREE.Vector3(), lean=new THREE.Vector2();
  const faces=Array.from({length:4},()=>new THREE.Vector3());
  // The surfacing whale sorts as one transparent group above the distant
  // school. Keep the occupied bells (including the lanterns inside them)
  // and their stream together in front of it. Opaque depth still applies.
  const foreground=11, thread=makeCurrent(THREE,scene,foreground);
  for(const member of school.values()){
    member.groups=[];
    member.j.group.traverse(node=>{
      if(node.isGroup)member.groups.push({node,order:node.renderOrder});
    });
  }
  function present(carrier){
    for(const member of school.values()){
      const active=member.id===carrier||places.has(member.index);
      for(const {node,order} of member.groups)node.renderOrder=active?foreground:order;
    }
  }
  let score=null, plan=null, state=null, mode="off", ms=0, running=false;
  let pose=null, home=null, origin=null, star=null, marked=null, previous=null, epoch=null, layout;
  let pending=null, litAt=-Infinity;
  let shown=null, shownAt=0, committedSpare=null, tide=false;
  function reset(){
    state=plan?.initial??null;
    // The host replays the matching take to just before a practice fork.
    // A seek can also arrive before a song change has cleared that take.
    if(plan&&mode==="practice"){
      const start=host.start?.(), prior=start?.last?.cue;
      if(prior?.recording===score.recording&&plan.times.includes(prior.atMs)&&
        plan.ring.includes(start.carrier)&&Math.abs(start.heading)===1)state=start;
    }
    pose=origin=star=marked=pending=previous=shown=committedSpare=null;
    litAt=-Infinity;
    places.clear();
    running=false;
    present();
    thread.hide();
  }
  function active(){
    return running&&mode===host.mode()&&epoch===host.epoch?.()&&layout===host.layout?.()&&tide===(host.tide?.()===true);
  }
  function visible(){return active()&&shown&&matches(plan.cue(state,ms))?shown:null;}
  function choice(){return plan.trim(state,host.extend?.()!==false);}
  function matches(cue){
    return shown&&cue?.id===shown.id&&cue.left.to===shown.left.to&&cue.right.to===shown.right.to;
  }
  function press(side,input,heardMs,lagMs,rate){
    const atMs=model.pressTimeMs(heardMs,lagMs,rate);
    if(atMs===null||!active()||!shown||atMs<shownAt)return false;
    const before=choice();
    if(!matches(plan.cue(before,atMs)))return false;
    const next=plan.press(before,atMs,side,input,mode);
    if(next===before)return false;
    origin=host.home?.()??null;
    marked=host.star?.()??null;
    committedSpare=pose.alternate;
    state=next;
    shown=null;
    // A display can arrive before the next fixed step. Acknowledge the
    // chosen path now, leaving contact and motion on the simulation clock.
    pose=plan.stage(state,atMs);
    pending=pose.landing;
    host.attempt(state.last);
    return true;
  }
  function enabled(){
    const next=host.mode();
    return next==="play"||next==="practice";
  }
  // Steer across the water in camera space. Pitch and roll frame the
  // picture, but forward thrust alone must never send the bell diving.
  function steer(camera,reduced){
    const hand=running&&!reduced&&host.current?.(ms);
    if(!hand||!Number.isFinite(hand.x)||!Number.isFinite(hand.y)||!Number.isFinite(hand.drive))return null;
    lean.set(hand.x,hand.y).clampLength(0,1);
    const drive=Math.max(0,Math.min(1,hand.drive));
    if(!lean.lengthSq()&&!drive)return null;
    right.set(1,0,0).applyQuaternion(camera.quaternion);
    right.y=0;
    if(right.lengthSq()<.0001)right.set(1,0,0);
    right.normalize();
    return flow.set(6.8*right.x*lean.x+5.4*right.z*drive,6.2*lean.y,
      6.8*right.z*lean.x-5.4*right.x*drive);
  }
  function update(sheet,time,playing,reduced,camera){
    const selected=host.mode();
    const generation=host.epoch?.();
    const arrangement=host.layout?.();
    const courseTide=host.tide?.()===true;
    if(sheet?.recording!==score?.recording||selected!==mode||layout!==arrangement||tide!==courseTide){
      mode=selected;
      score=sheet;
      layout=arrangement;
      tide=courseTide;
      plan=sheet&&enabled()?model.relay(sheet,layout,tide):null;
      if(tide&&plan?.rules!==3)plan=null;
      reset();
    }else if(generation!==epoch)reset();
    epoch=generation;
    if(!plan?.times.length)return null;
    if(previous!==null&&time<previous-50)reset();
    const joining=previous===null;
    ms=previous=time;
    running=playing;
    state=choice();
    pose=plan.stage(state,ms);
    if(!running)shown=null;
    const {action,carrier,landing}=pose;
    const take=landing!==null&&ms>=landing;
    // A trusted press can be delivered just before a slow frame skips
    // the end of the old fork. Let the new carrier answer once without
    // replaying the offer, or inventing a contact on a practice reset.
    const landed=pending!==null&&ms>=pending;
    const contact=landed&&ms-pending<=model.RECOVERY_MS&&carrier===state.carrier;
    if(landed)pending=null;
    if(contact)litAt=ms;
    home=action?origin:host.home?.()??null;
    star=action?marked:host.star?.()??null;
    const member=school.get(carrier);
    places.clear();
    const distance=14.5*Math.max(1,.62/camera.aspect);
    const cue=pose.cue&&!take?pose.cue:pose.gather;
    if(cue){
      // Mark two places in the water, with a different depth, height and
      // silhouette for the long side. The animals have to swim there.
      right.set(1,0,0).applyQuaternion(camera.quaternion);
      up.set(0,1,0).applyQuaternion(camera.quaternion);
      back.set(0,0,1).applyQuaternion(camera.quaternion);
      const halfH=distance*Math.tan(camera.fov*Math.PI/360);
      const halfW=halfH*Math.min(camera.aspect,1.42);
      const near=cue.left.reach==="near"?-1:1;
      const beat=1-Math.min(1,Math.abs(cue.atMs-ms)/model.PREVIEW_MS);
      const reach=reduced?0:beat*beat;
      // A precise pass leaves two swimmers at different depths on the long
      // side. Trimming redirects the current, never swaps their positions.
      const held=action&&!take;
      const alternate=host.extend&&(held?committedSpare:pose.alternate);
      const extended=held?action.extend:state.extend;
      // Read the actual offered arc, including a skipped sender or an
      // extension. A committed crossing has already reversed state.heading.
      const ring=plan.ring, from=ring.indexOf(cue.from);
      const forward=ring[(from+1)%ring.length]===(near<0?cue.left:cue.right).to?1:-1;
      function place(id,sign,slot,inside){
        const other=school.get(id), far=sign!==near;
        const steps=((ring.indexOf(id)-from)*forward+ring.length)%ring.length;
        const spread=tide&&far?Math.min(1.5,steps-3):0;
        const tilt=(tide&&far?.025:.08)*Math.sin(other.index*2.4+member.index);
        // A large home swimming in front of a juvenile looked like the
        // pilot. Hold it farther up the column with room for both tails.
        const larger=THREE.MathUtils.smoothstep(other.j.group.scale.x-member.j.group.scale.x,.25,1);
        const depth=(inside?-.35:far?-2.3+.65*reach:1+.36*reach)-larger*4.8-1.85*spread;
        // Space the paths in the receiver's plane. The same angle covers
        // more water farther from the eye. Leave room for the rim to turn.
        const plane=1-depth/distance;
        const room=halfH*camera.aspect*plane*.81-1.20*other.j.group.scale.x;
        const span=Math.min(room,halfW*plane*(inside?.44+.025*spread:far?.60+.036*spread:.45+.11*larger));
        // The highest long reach still leaves a band of open water above
        // the school for the course preview on a narrow phone.
        const ceiling=halfH*plane*(.535+.25*THREE.MathUtils.smoothstep(camera.aspect,.6,1))-1.18*other.j.group.scale.x;
        const angle=inside?.16+tilt*.28+.02*spread:far?.45+tilt*.38+.047*spread:.22+tilt*.55+.06*larger;
        const rise=Math.min(ceiling,halfH*plane*angle);
        slot.copy(right).multiplyScalar(sign*span*(1-.062*reach))
          .addScaledVector(up,rise+1.17+.24*reach)
          .addScaledVector(back,depth);
        // A late join or seek skips the preparatory swim. Start in the
        // formation already due on this score, even if only one display
        // frame remains. Subsequent forks gather under their own power.
        slot.still=reduced||(joining&&!!pose.cue&&!action);
        places.set(other.index,slot);
      }
      place(cue.left.to,-1,left,near===1&&alternate&&!extended);
      place(cue.right.to,1,rightward,near===-1&&alternate&&!extended);
      if(alternate)place(alternate,-near,spare,extended);
    }
    const returned=contact&&origin===carrier;
    const current=steer(camera,reduced);
    return {member,places,contact,returned,distance,current,lean:current?lean:null};
  }
  function light(j){
    if(!pose)return 0;
    const {cue,carrier,action}=pose;
    if(j===school.get(carrier).j){
      const caught=Math.exp(-Math.max(0,ms-litAt)/300);
      return .72+caught*(state.last?.outcome==="precise"?1.2:.74);
    }
    if(!cue)return 0;
    const side=school.get(cue.left.to).j===j?"left":school.get(cue.right.to).j===j?"right":null;
    if(!side)return 0;
    if(action?.outcome==="miss")return .08;
    return .08+.32*Math.exp(-Math.abs(ms-cue.atMs)/210)+(action?.side===side?.36:0);
  }
  function opacity(j){
    const {cue,carrier,landing}=pose;
    if(j===school.get(carrier).j)return 1;
    if(!cue)return .26;
    if(landing!==null&&ms>=landing)return .26+.74*Math.exp(-(ms-landing)/195);
    if(j===school.get(cue.left.to).j||j===school.get(cue.right.to).j)
      return 1-.21*THREE.MathUtils.smoothstep(j.group.scale.x-school.get(carrier).j.group.scale.x,.25,1);
    return .26;
  }
  // Only a rendered choice can accept input. A fixed step may describe a
  // fork the listener never saw. Check actual bells after the last chase
  // step, including the extra receiver exposed by a precise pass.
  function inView(camera,id,index,side){
    const j=school.get(id).j, group=j.group;
    if(!group.visible||j.pickable===false)return false;
    const p=faces[index].copy(group.position).applyMatrix4(camera.matrixWorldInverse);
    const depth=-p.z, size=group.scale.x;
    if(!(depth>camera.near+size&&depth+size<camera.far))return false;
    p.applyMatrix4(camera.projectionMatrix);
    const radius=size*camera.projectionMatrix.elements[5]/depth;
    if(!(radius>0&&Math.abs(p.y)+radius<1&&Math.abs(p.x)+radius/camera.aspect<1))return false;
    p.x*=camera.aspect;
    p.z=radius;
    if(side&&(side*p.x<=0||side*(p.x-faces[0].x)<=0))return false;
    for(let i=0;i<index;i++){
      const other=faces[i];
      if(Math.hypot(p.x-other.x,p.y-other.y)<=radius+other.z)return false;
    }
    return true;
  }
  function draw(camera,reduced){
    if(!pose)return thread.hide();
    const {cue,action,landing,carrier}=pose;
    present(carrier);
    const pulse=reduced?0:Math.exp(-Math.max(0,ms-litAt)*.007);
    let clear=true;
    if(cue&&!action&&running&&plan.cue(state,ms)){
      const alternate=host.extend&&pose.alternate;
      clear=inView(camera,carrier,0,0)&&inView(camera,cue.left.to,1,-1)&&inView(camera,cue.right.to,2,1)&&
        (!alternate||inView(camera,alternate,3,cue.left.reach==="far"?-1:1));
      if(!clear)shown=null;
      else if(!matches(cue)){shown=cue;shownAt=ms;}
    }
    if(!cue||!clear){
      const bell=school.get(carrier).j.group;
      return thread.draw(camera,bell,bell,bell,0,0,0,false,2,0,-1,0,null,reduced,pulse);
    }
    const from=school.get(cue.from).j.group;
    const a=school.get(cue.left.to).j.group,b=school.get(cue.right.to).j.group;
    const side=action?.side==="left"?-1:action?.side==="right"?1:0;
    const returning=cue.left.to===home?-1:cue.right.to===home?1:0;
    const sought=cue.left.to===star?-1:cue.right.to===star?1:0;
    thread.draw(camera,from,a,b,cue.left.reach==="far"?-1:1,returning,sought,!home||home===cue.from,
      (ms-cue.atMs)/model.PREVIEW_MS,action?Math.max(0,ms-action.atMs)/1000:0,
      landing===null?-1:(ms-landing)/1000,side,action?.outcome,reduced,pulse);
  }
  return {visible,press,enabled,reset,update,light,opacity,draw,time:()=>ms,recording:()=>score?.recording};
}

// The guide is water drawn from bell to bell. A pair of smaller streams
// describes the long way round. Two open gold wakes cradle home. All
// paths, their moving crests and the catch share a single transparent mesh.
function makeCurrent(THREE,scene,foreground){
  const sheet=new THREE.PlaneGeometry(1,1,64,1);
  const geo=new THREE.InstancedBufferGeometry();
  geo.index=sheet.index;
  geo.setAttribute("position",sheet.attributes.position);
  geo.setAttribute("uv",sheet.attributes.uv);
  geo.setAttribute("strand",new THREE.InstancedBufferAttribute(new Float32Array([0,1,2,3,4,5,6,7,8,9,10]),1));
  geo.instanceCount=11;
  const uniform=value=>({value});
  const u={
    first:uniform(new THREE.Vector4()),port:uniform(new THREE.Vector4()),starboard:uniform(new THREE.Vector4()),
    channel:uniform(new THREE.Vector4()),motion:uniform(new THREE.Vector4()),sought:uniform(0),homeAtSource:uniform(0),
    north:uniform(new THREE.Vector3()),east:uniform(new THREE.Vector3()),core:uniform(new THREE.Vector2())
  };
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:u,
    vertexShader:`
      attribute float strand;
      uniform vec4 first,port,starboard,channel,motion;
      uniform float sought,homeAtSource;
      uniform vec3 north,east;
      uniform vec2 core;
      varying vec4 shade;
      varying vec2 fibre;
      void main(){
        float s=uv.x, edge=uv.y*2.-1.;
        float side=mod(strand,2.)*2.-1., rank=floor(strand*.5);
        if(rank>4.5){s=core.x;side=channel.z<0.?-1.:1.;}
        vec4 end=side<0.?port:starboard;
        float distant=step(.5,side*channel.x);
        float home=step(.5,side*channel.y);
        float chosen=step(.5,side*channel.z);
        float miss=step(channel.w,-.5), precise=step(1.5,channel.w);
        float age=motion.x, pressAge=motion.y, landAge=motion.z;
        float still=motion.w;
        float progress=clamp(1.+age,0.,1.);
        float take=step(.5,abs(channel.z));
        float strike=exp(-abs(age)*18.);
        float arrive=smoothstep(-1.,-.77,age);
        float release=1.-smoothstep(.015,.35,age);
        if(take>.5)release=mix(1.-smoothstep(0.,.18,pressAge),miss>.5?
          1.-smoothstep(.22,.62,pressAge):1.-smoothstep(.06,.36,landAge),chosen);
        float slide=mix(progress,step(-.12,age),still);
        if(miss>.5)slide*=1.-smoothstep(.02,.49,pressAge);
        float crest=exp(-pow(abs(s-slide)*15.,2.));
        float gate=arrive*release;
        float len=length(end.xyz-first.xyz);
        vec3 p=mix(first.xyz,end.xyz,s);
        vec3 normal=north*side*.45-east*.65;
        float arch=sin(s*3.141593), wave=sin(6.283185*(s*2.-progress*.68)+side);
        p+=north*arch*(.12+.17*distant)*len;
        p+=normal*arch*(.12*wave+.23*side);
        float width=.17+.28*crest;
        if(rank<1.5){
          if(rank>.5){
            p+=normal*arch*(.72+.2*wave);
            gate*=distant*.89;
            width*=.71;
          }
          p+=normal*edge*width;
          gate*=smoothstep(.01,.16,s)*(1.-smoothstep(.9,1.,s));
          if(miss>.5&&chosen>.5)gate*=1.-smoothstep(slide,slide+.18,s);
        }else if(rank<3.5){
          if(homeAtSource>.5){end=first;home=step(side,-.5);}
          // The timing cue closes. Home never does. Its two short, open
          // wakes stay a fixed distance apart, even at the accent.
          float x=s*2.-1., lower=rank-2., arc=x*x;
          float span=end.w*(1.11-.21*lower)+.17-.045*lower;
          float drop=end.w*(.79+.25*lower-.38*arc)+.074+.12*lower;
          float lip=(.052+.045*end.w)*(1.-.52*arc);
          p=end.xyz+east*x*span+north*(lip*edge-drop)
            +cross(east,north)*end.w*(.88-.37*arc);
          shade=vec4(1.3,.68,.13,gate*home*.94*(1.-smoothstep(.82,1.,abs(x))));
          fibre=vec2(edge,s);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
          return;
        }else if(rank<4.5){
          // A four-lobed pearl stays on the crown of the sought bell.
          gate*=step(.5,sought*side);
          float angle=s*6.283185;
          float ray=.26+.78*pow(.5+.5*cos(angle*4.),5.);
          float r=(end.w+.26)*ray*uv.y;
          p=end.xyz+east*cos(angle)*r+north*(sin(angle)*r+.57*end.w)
            +cross(east,north)*(.83*end.w+.1);
          crest=1.;
          edge=uv.y*.8;
        }else{
          // A single light nested in the bell. Follow the same bend as
          // the chosen stream and swell at the instant of actual contact.
          float a=uv.x*6.283185, size=mix(first.w,end.w,s);
          float radius=(.12+.19*size)*(1.+.25*core.y+.09*sin(3.*a));
          p+=north*(.14*size)+uv.y*radius*(east*.88*cos(a)+north*1.14*sin(a));
          shade=vec4(.84+core.y,1.,.96,1.);
          fibre=vec2(2.+uv.y,0.);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
          return;
        }
        vec3 ice=vec3(.12,.95,1.),gold=vec3(1.,.61,.14), pearl=vec3(1.,.96,.72);
        vec3 col=mix(ice,gold,max(home,chosen));
        if(miss>.5&&rank<1.5)col=mix(col,vec3(.52,.32,.78),chosen);
        col=mix(col,pearl,.65*crest+.14*strike);
        float heart=1.+.8*chosen+precise*chosen*.55;
        shade=vec4(col*(.78+.8*crest+.32*chosen),gate*heart*(.90+crest*2.+.38*strike));
        fibre=vec2(edge,s);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:`
      varying vec4 shade;
      varying vec2 fibre;
      void main(){
        if(fibre.x>1.5){
          float r=fibre.x-2.;
          vec3 edge=vec3(.015,.18,.24);
          vec3 fire=mix(shade.rgb*2.4,edge,smoothstep(.16,.68,r));
          gl_FragColor=vec4(fire,1.-smoothstep(.37,1.,r));
          return;
        }
        float weight=1.-abs(fibre.x);
        vec3 silk=mix(vec3(.003,.013,.044),shade.rgb,smoothstep(.24,.75,weight));
        gl_FragColor=vec4(silk,min(.99,shade.a)*smoothstep(.01,.48,weight));
      }
    `
  });
  const mesh=new THREE.Mesh(geo,material);
  material.forceSinglePass=true;
  mesh.renderOrder=5;
  mesh.frustumCulled=false;
  mesh.visible=false;
  mesh.name="living current";
  const layer=new THREE.Group();
  layer.renderOrder=foreground;
  layer.add(mesh);
  scene.add(layer);
  function place(v,group){v.copy(group.position);v.w=group.scale.x;}
  function draw(camera,from,a,b,far,home,star,homeAtSource,age,pressed,landed,side,outcome,reduced,pulse){
    mesh.visible=true;
    place(u.first.value,from);place(u.port.value,a);place(u.starboard.value,b);
    u.north.value.set(0,1,0).applyQuaternion(camera.quaternion);
    u.east.value.set(1,0,0).applyQuaternion(camera.quaternion);
    u.channel.value.set(far,home,side,outcome==="miss"?-1:outcome==="precise"?2:outcome==="catch"?1:0);
    u.sought.value=star;
    u.homeAtSource.value=homeAtSource?1:0;
    u.motion.value.set(age,pressed,landed,reduced?1:0);
    const missed=outcome==="miss";
    const progress=missed?(pressed>=.32?0:.34*Math.sin(Math.PI*pressed/.32)):
      !outcome?0:landed>=0?1:pressed/Math.max(.09,pressed-landed);
    u.core.value.set(reduced?Math.floor(progress):progress,pulse);
  }
  return {draw,hide(){mesh.visible=false;}};
}
