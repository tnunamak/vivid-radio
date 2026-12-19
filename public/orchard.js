// Coordinates of groves are stable in every direction. A single canopy
// leans across each bend. The gap between rows is also the guided airway.
(function(){
  function random(seed){
    let s=seed|0;
    return ()=>{
      s=s+0x6d2b79f5|0;
      let x=Math.imul(s^s>>>15,1|s);
      x^=x+Math.imul(x^x>>>7,61|x);
      return ((x^x>>>14)>>>0)/4294967296;
    };
  }
  function site(seed,i,j,k){
    const r=random(seed^Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(k,83492791));
    const sign=(k&1)?1:-1;
    // Groves share prevailing winds. Height and lean change slowly
    // within a grove, including across the origin and on reverse approaches.
    const climate=.5+.5*Math.sin(seed*2.17+i*.91+j*.77+k*.66);
    // The plane of growth turns with the local tide. Around a cold
    // bend the grove hangs upside down. Its fruit still faces the airway.
    const roll=Math.PI*ease((-Math.cos(seed*.77+i*.62+j*1.3+k*.83)-.12)/.75);
    const scale=.7+.49*climate+r()*.42;
    const z=42*k-24+(r()-.5)*11;
    return {roll,id:i+'/'+j+'/'+k,x:52*i+sign*(10*scale+5.6+r()*3),
      y:59*j+2.9+(r()-.5)*5,z,scale,angle:(sign===1?Math.PI:0)+(r()-.5)*.82,
      tilt:(r()-.5)*.32+.41*(climate-.5),form:Math.floor(3*r()),phase:r(),gold:.82*climate+.18*r()};
  }
  const clamp=x=>Math.max(0,Math.min(1,x));
  function ease(u){const x=clamp(u);return x*x*(3-2*x);}
  const STAR_SPACE=23, STAR_PROMINENCE=.54, STAR_SWELL=.16, STAR_SETTLE=.8;
  // Select one site for a cue, rather than following the camera across
  // trees. A disappearing cue or rewind before release clears the latch.
  function starLatch(){
    let id,site=null,released=false;
    const state={approaching:null,departing:null,start:false};
    return (moment,pick)=>{
      if(!moment||id!==moment.id||released&&moment.age<0){
        id=moment?.id;site=null;released=false;
      }
      if(moment&&!released&&!site)site=pick()??null;
      state.start=!!moment&&!released&&moment.age>=0;
      if(state.start)released=true;
      state.approaching=released?null:site;
      state.departing=released?site:null;
      return state;
    };
  }
  function fruit(age){
    // A released star outlives the analysis window. The next bud needs time
    // to mature. Never snap the source back when the musical cue expires.
    const lift=clamp(age/10);
    return {height:32*lift*lift*(2-lift),power:(1-ease((age-6)/4))+ease((age-15)/8)};
  }
  function hasPollen(age,phase,pace=1){
    const loadedAt=age-Math.max(0,phase%1-.08)*8.5/pace;
    return loadedAt<0 || loadedAt>=20;
  }
  // The grove owns the sky and key. Each crown owns its choreography.
  // Sample at cell entry so a shift in musical energy never respawns a flock.
  function design(seed,s,compose){
    if(!compose)return null;
    const identity=s.gold>.69?'strange-dusk':s.gold<.32?'grand-night':'hush';
    const plan=compose((seed^Math.floor(s.phase*2147483647))|0,identity,
      {energy:s.phase,grandeur:clamp(s.scale-.6),strangeness:s.gold});
    const flock=plan.elements.find(e=>e.role==='swarm');
    return {light:plan.light,kind:plan.elements.find(e=>e.role==='focus').kind,
      count:Math.min(9,1+plan.elements.filter(e=>e.role==='swarm').length+Math.floor(3*s.phase)),
      motion:flock.behavior,pace:.69+flock.speed,space:plan.negative.fraction};
  }
  window.orchardPlan={site,fruit,hasPollen,design,starLatch};
  window.createSunOrchard=function(T,scene,seed){
    const V=T.Vector3,Q=T.Quaternion;
    const pilot={mount:null,axis:new V(),sprint:false,thrust:1,center:new V(),aim:new Q(),following:false,radius:1,contact:0};
    const clock={value:new T.Vector4()},life=window.orchardLife(T,scene,clock);
    // Use the same direction as the disc on the sky dome.
    const moon=new V(-.2,.12,-1).normalize();
    const right=new V().crossVectors(new V(0,1,0),moon).normalize();
    const up=new V().crossVectors(moon,right);
    const keyLight=moon.multiplyScalar(Math.sqrt(1-.252**2))
      .addScaledVector(right,.252*.52/Math.hypot(.52,.86))
      .addScaledVector(up,.252*.86/Math.hypot(.52,.86));
    const forms=[0,1,2].map(i=>window.orchardTree(T,random(seed+i*3571),i));
    const active=new Map(),spare=[],history=new Map();
    const axis=new V(),near=new V(),local=new V(),delta=new V();
    const terrain={
      guide(p,out){
        const d=-p.z+10;
        out.set(52*Math.round(p.x/52)+3.6*Math.sin((d-3)*.0748),
          59*Math.round(p.y/59)+2.4*Math.sin(d*.057),p.z-10);
      },
      contact(p,v,r){
        let hit=0;
        for(const b of active.values()){
          if(b.base.distanceToSquared(p)>(32*b.site.scale)**2)continue;
          for(const [center,radius] of b.solids){
            axis.subVectors(p,center);
            const min=radius+Math.min(1,r)*.7;
            if(axis.lengthSq()>=min*min)continue;
            axis.normalize();p.copy(center).addScaledVector(axis,min);
            const inward=v.dot(axis);
            if(inward<0){v.addScaledVector(axis,-inward*1.05);hit=Math.max(hit,clamp(-inward*.18));}
          }
        }
        return hit;
      }
    };
    const flight=window.createPilot(T,terrain);
    const {origin,velocity,brake,resumeTour,toggleHover}=flight;
    function newCrown(){
      const sap={value:new T.Vector4()};
      const material=window.orchardBark(T,clock,sap);
      const displacement=new V();
      material.uniforms.orchardKey={value:new V()};
      material.uniforms.orchardMood={value:new T.Vector4()};
      material.uniforms.departure={value:displacement};
      const mesh=new T.Mesh(forms[0].levels[0],material);
      // A detached star moves beyond the static bounds. Frustum culling
      // resumes after it goes dark.
      mesh.name='sun bough';scene.add(mesh);
      return {mesh,displacement,sap:sap.value,source:new V(),bud:new V(),base:new V(),offset:new V()};
    }
    let lastCell='';
    function stream(){
      const x=Math.round(origin.x/52),y=Math.round(origin.y/59),z=Math.round((origin.z+24)/42);
      const cell=[x,y,z].join('/');
      if(cell===lastCell)return;
      lastCell=cell;
      const next=new Map();
      for(let i=x-3;i<=x+3;i++)for(let j=y-2;j<=y+2;j++)for(let k=z-3;k<=z+3;k++){
        const s=site(seed,i,j,k);
        if(Math.hypot(s.x-x*52,s.y-y*59,s.z-z*42+24)<151)next.set(s.id,s);
      }
      for(const [id,b] of active)if(!next.has(id)){
        b.mesh.visible=false;spare.push(b);active.delete(id);
      }
      for(const s of next.values()){
        if(active.has(s.id))continue;
        const b=spare.pop()||newCrown(),f=forms[s.form];
        active.set(s.id,b);b.site=s;b.form=f;
        b.base.set(s.x,s.y,s.z);
        b.mesh.rotation.set(s.roll,s.angle,s.tilt,'YZX');b.mesh.scale.setScalar(s.scale);
        const world=p=>p.clone().multiplyScalar(s.scale).applyQuaternion(b.mesh.quaternion).add(b.base);
        b.solids=f.hull.map(([p,r])=>[world(p),r*s.scale]);
        b.attachment=world(f.sun);b.receiver=world(f.bud);
        b.inverse=b.mesh.quaternion.clone().invert();
        b.design=design(seed,s,window.orchardComposer);
        const u=b.mesh.material.uniforms,light=b.design?.light;
        u.orchardKey.value.copy(keyLight).applyQuaternion(b.inverse);
        u.orchardMood.value.set(light?.key??.4,light?.contrast??.55,light?.softness??.6,0);
      }
    }
    const lamps=Array.from({length:4},()=>new T.Vector4());
    const hues=lamps.map(()=>new V(1,.47,.13));
    const encounter={point:new V(),weight:0},visible=[];
    let music={},cheer=0,travel=0,release=0,trailSite=null;
    const chooseStar=starLatch();
    // A finite queue of light deposits survives leaving the grove.
    function memory(s){
      if(!history.has(s.id)){
        history.set(s.id,{lift:-1e4,arrived:0,delivered:0});
        if(history.size>384)history.delete(history.keys().next().value);
      }
      return history.get(s.id);
    }
    const halo=makeLight(T,scene,clock,random(seed));
    const calyx=makeCalyx(T,scene,clock);
    const silk=makeSilk(T,scene,clock);
    function update(t,dt,camera,frame,wave,steering,tier,intent,arc){
      music=frame;stream();
      const drives=frame.drives;
      const glow=drives?.["orchard.glow"]?.value ?? 0, sap=drives?.["orchard.sap"]?.value || 0;
      flight.step(t,dt,drives?.["orchard.flight"]?.value ?? 0,pilot,steering);pilot.contact=flight.impact;
      const m=intent?.migration;
      cheer*=Math.exp(-dt*.96);
      release=(m?.release||0)*(m?.prominence||0);
      travel+=dt*(1+.28*(drives?.["orchard.travel"]?.value ?? 0)+.24*(arc?.build||0));
      clock.value.set(t,glow,release+cheer*.55,drives?.["orchard.air"]?.value ?? 0);
      visible.length=0;
      for(const b of active.values()){
        const {mesh,base,site:s}=b;
        mesh.position.subVectors(base,origin);
        b.distance=mesh.position.distanceTo(camera.position);
        mesh.visible=b.distance<110+26*s.scale;
        if(!mesh.visible)continue;
        mesh.geometry=b.form.levels[b.distance<30&&tier>=2?2:b.distance<(tier===0?25:50)?1:0];
        b.bud.subVectors(b.receiver,origin);
        b.source.subVectors(b.attachment,origin);
        visible.push(b);
      }
      visible.sort((a,b)=>a.distance-b.distance);
      // Let small phrases light the foliage. Reserve a full departure
      // for a structural rise with room to breathe.
      const moment=m&&(m.visitor||m.prominence>=STAR_PROMINENCE)?m:null;
      const choice=chooseStar(moment,()=>{
        const arrival=t-m.age;
        let best=-Infinity,winner;
        camera.getWorldDirection(axis);
        for(const b of visible){
          const to=near.subVectors(b.source,camera.position),d=to.length(), h=memory(b.site);
          if(d<8||d>66||h.cue!==m.id&&arrival-h.lift<STAR_SPACE)continue;
          const score=to.normalize().dot(axis)-.002*Math.abs(d-30);
          if(score>best){winner=b;best=score;}
        }
        return best>.57?winner.site:null;
      });
      const approaching=choice.approaching?.id,departing=choice.departing?.id;
      if(choice.start&&choice.departing){
        const h=memory(choice.departing);
        h.lift=t-m.age;
        h.cue=m.id;
        h.direction=velocity.clone().normalize();
        if(!h.direction.lengthSq())camera.getWorldDirection(h.direction);
        trailSite=departing;
      }
      silk.visible=false;
      let lights=0;
      for(const b of visible){
        const s=b.site,h=memory(s),leaving=Boolean(m && departing===s.id);
        // A seek into this cue uses the song's age, not time since the first frame we saw.
        if(leaving)h.lift=t-m.age;
        const age=leaving||approaching===s.id?m.age:t-h.lift;
        const star=fruit(age);
        const swell=STAR_SWELL*(leaving?(m.cueWeight??1)*(1-ease(age/STAR_SETTLE))
          :approaching===s.id?(m?.gather??0):0);
        star.power*=1+swell;
        // Fall through the open end, cross the swim lane, then rise.
        // Compute the path once in world coordinates for mesh, light and wake.
        b.offset.set(0,0,0);
        b.mesh.frustumCulled=age<0 || age>=10;
        if(age>=0 && age<10){
          const exit=1-Math.exp(-age*2);
          const across=ease(age/5);
          b.offset.y=star.height-1.54*exit+1.8*across;
          b.offset.x+=Math.cos(s.angle)*8*across;
          b.offset.addScaledVector(h.direction,age*4.8*exit);
          if(trailSite===s.id)silk.trace(b.source,b.offset,age,s.scale);
          b.source.add(b.offset);
        }
        b.displacement.copy(b.offset).applyQuaternion(b.inverse).multiplyScalar(1/s.scale);
        const style=b.design;
        b.mesh.material.uniforms.orchardMood.value.w=clamp(.5*glow+.5*release);
        const pace=style?.pace??1;
        const trip=travel*pace/8.5+s.phase;
        const cradle=local.subVectors(b.attachment,origin);
        // A trip loaded before the release completes even as the sun
        // departs. Later trips leave empty until a new fruit ripens.
        const arrival=Math.floor(trip+.49);
        if(arrival>h.arrived){
          h.arrived=arrival;
          if(hasPollen(age,trip,pace))h.delivered=t;
        }
        const growth=h.delivered?ease((t-h.delivered)/1.4)*(1-ease((t-h.delivered-4.5)/3.5)):0;
        b.sap.set(sap,growth,star.power,s.gold);

        if(b.distance<60){
          calyx.add(cradle,s,style,age,tier);
          const count=Math.min(tier===0?4:9,style?.count??6);
          for(let i=0;i<count;i++){
            const phase=trip+i*(style?.motion === 'stream' ? .043 : style?.motion === 'orbit' ? .13 : .024);
            life.visit(cradle,b.bud,phase,i===0?3.3:1.84-i*.1,s.phase*17+i,hasPollen(age,phase,pace),style?.motion);
          }
        }
        if(lights<lamps.length){
          lamps[lights++].set(b.source.x,b.source.y,b.source.z,star.power);
        }
        halo.add(b.source,s.scale*13,star.power,false);
        if(growth>.01)halo.add(b.bud,s.scale*4,growth,true);
      }
      for(;lights<lamps.length;lights++)lamps[lights].w=0;
      halo.finish(origin,tier);life.finish();calyx.finish();
      const released=active.get(trailSite);
      const watching=released && t-memory(released.site).lift<5 && released.source.z<-3;
      const first=watching?released:visible.find(b=>b.source.z<-6&&b.source.z>-45&&Math.abs(b.source.x)<16&&Math.abs(b.source.y)<18);
      if(first)encounter.point.lerp(first.source,1-Math.exp(-dt*2));
      encounter.weight+=((first ? (watching ? .96 : .77) : 0)-encounter.weight)*(1-Math.exp(-dt*1.5));
    }
    function incident(p,dir,tint){
      dir.set(0,0,0);tint.set(0,0,0);
      for(let i=0;i<lamps.length;i++){
        const l=lamps[i];delta.set(l.x-p.x,l.y-p.y,l.z-p.z);
        const a=l.w/(1+.027*delta.lengthSq());
        dir.addScaledVector(delta.normalize(),a);tint.addScaledVector(hues[i],a);
      }
      dir.addScaledVector(keyLight,.18).normalize();
      tint.x+=.03;tint.y+=.065;tint.z+=.12;
    }
    const zero=()=>0;
    return {pilot,origin,velocity,brake,resumeTour,toggleHover,aimCourse:()=>flight.aimCourse(pilot.aim),
      sky(mat){window.orchardSky?.(T,mat,clock,seed);},
      update,incident,encounter,lamps,hues,shadow:{uniforms:{},glsl:'float cityShadow(vec3 d){return 0.;}'},framing:{value:new T.Vector4()},
      tide:new T.Vector4(0,0,0,-100),timbre:new T.Vector4(),audienceLight:1,
      respond(kind,group){cheer=group?1:.37;},depthAt:()=>4,pressureAt:zero,
      guideEye(eye,w){
        // Hold a line of sight through the gap on the guided pass. Any
        // deliberate orbit or switch to a rider returns the unmodified pose.
        const a=w*encounter.weight;
        if(!a)return;
        eye.x+=(Math.max(-6,Math.min(6,-encounter.point.x*.65))-eye.x)*a*.87;
        eye.y+=(3.2-eye.y)*a*.86;
      },compose:zero,transition:zero,mounts:[],pickAnimal:()=>null,mountAnimal:zero,
      get music(){return music;},get free(){return flight.free;},get hovering(){return flight.hovering;},
      get glide(){return flight.glide;},get distance(){return flight.distance;}};
  }
  // A translucent calyx around the star. The bud stays on the branch when
  // its seed departs. One shared draw for every visible bloom in the grove.
  function makeCalyx(T,scene,clock){
    const sheet=new T.PlaneGeometry(1,1,10,20);
    const geo=new T.InstancedBufferGeometry();
    geo.setIndex(sheet.index);geo.setAttribute('position',sheet.attributes.position);
    const field=()=>new T.InstancedBufferAttribute(new Float32Array(4*256),4);
    const centers=field(),forms=field();
    geo.setAttribute('cradle',centers);geo.setAttribute('habit',forms);
    const mesh=new T.Mesh(geo,new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{clock},
      vertexShader:`
        attribute vec4 cradle,habit;
        uniform vec4 clock;
        varying vec4 silk;
        varying vec3 nacre;
        void main(){
          float u=position.x*2., v=position.y+.5, f=habit.y;
          float angle=habit.x+.12*sin(clock.x*.23+habit.z)+v*(.35+f*.48);
          vec3 A=normalize(vec3(.45*sin(habit.z),.32*cos(habit.z),1.));
          vec3 R=normalize(cross(vec3(0.,1.,0.),A)), U=cross(A,R);
          vec3 D=cos(angle)*R+sin(angle)*U, B=cos(angle)*U-sin(angle)*R;
          float open=habit.w;
          float pulse=sin(2.8*v-clock.x*1.1+habit.x);
          float lip=sin(3.14159*v);
          float width=(.08+pow(max(0.,lip),.74))*(1.26+.27*f);
          float lengthwise=2.+v*(2.75+f+open*2.2)+.58*lip;
          // The vault grows a ribbed lantern enclosing the star. Monoliths
          // carry unfurling blades, the smallest forms a five-point corolla.
          if(f>1.5){
            lengthwise=2.4+lip*(2.6+open*2.)+v*open*2.;
            width*=.48;
          }else if(f<.5){
            lengthwise+=v*v*(.7+1.4*sin(3.*habit.x));
            width*=1.38;
          }
          vec3 p=D*lengthwise+B*width*u;
          p+=A*(-1.55+v*(3.6-4.4*open)+.8*lip-.52*u*u+.21*pulse+.42*f*sin(v*6.));
          if(f>1.5)p+=A*(v-.5)*(6.-open*4.);
          vec3 eye=(modelViewMatrix*vec4(cradle.xyz+p*cradle.w,1.)).xyz;
          silk=vec4(u,v,habit.z,open);
          nacre=vec3(abs(dot(normalize(normalMatrix*(A+.72*u*B-.55*D)),normalize(eye))),f,length(eye));
          gl_Position=projectionMatrix*vec4(eye,1.);
        }`,
      fragmentShader:`
        varying vec4 silk;
        varying vec3 nacre;
        void main(){
          float u=silk.x,v=silk.y,f=nacre.y;
          float edge=pow(abs(u),9.)+pow(v,16.);
          float rib=abs(u)*14.+sin(v*4.2+silk.z)*.28+v*v*3.;
          float thread=pow(.5+.5*cos(6.283*rib),10.)*(1.-smoothstep(.12,.55,fwidth(rib)));
          float rim=pow(1.-nacre.x,3.);
          vec3 c=mix(vec3(.035,.21,.30),vec3(.28,.08,.39),.5+.5*sin(silk.z+v*3.));
          c=mix(c,vec3(.88,.33,.09),exp(-v*5.));
          vec3 sheen=mix(vec3(.12,.88,.95),vec3(1.,.44,.59),.5+.5*cos(3.*v+f*3.+silk.z));
          c+=sheen*(.36*thread+.76*rim+edge*(.74+.6*silk.w));
          c+=vec3(1.,.73,.38)*(.8*exp(-abs(u)*43.)+.5*pow(v,24.));
          float fade=smoothstep(2.5,7.,nacre.z)*(1.-smoothstep(40.,62.,nacre.z));
          gl_FragColor=vec4(c,fade*min(.94,.53+.36*edge+.28*rim));
        }`
    }));
    mesh.name='solar calyces';mesh.frustumCulled=false;scene.add(mesh);
    let n=0;
    return {
      add(p,s,style,age,tier){
        if(!style||style.kind==='drifter')return;
        const f=style.kind==='vault'?2:style.kind==='monolith'?1:0;
        const count=f===0?5:6+f*2+Math.floor(4*s.phase);
        const open=ease((age+.55)/1.8)*(1-ease((age-12)/9));
        for(let i=0;i<count && n<(tier===0?96:256);i++,n++){
          centers.setXYZW(n,p.x,p.y,p.z,s.scale*(1.13-style.space*.53));
          forms.setXYZW(n,i*Math.PI*2/count+s.phase*6,f,s.phase*37,open);
        }
      },
      finish(){geo.instanceCount=n;mesh.visible=n>0;centers.needsUpdate=forms.needsUpdate=true;n=0;}
    };
  }
  // Threads trail a falling sun. Their distant ends follow the previous
  // branch attachment, and their tips accelerate away as the silk unspools.
  function makeSilk(T,scene,clock){
    const root={value:new T.Vector3()},offset={value:new T.Vector3()},info={value:new T.Vector2()};
    const g=new T.BufferGeometry(),uv=[],tri=[];
    for(let i=0;i<19;i++){
      const base=uv.length/3;
      for(let j=0;j<=42;j++){
        uv.push(j/42,-1,i,j/42,1,i);
        const a=base+j*2;
        if(j)tri.push(a-2,a-1,a,a,a-1,a+1);
      }
    }
    g.setAttribute("position",new T.Float32BufferAttribute(uv,3));g.setIndex(tri);
    const mesh=new T.Mesh(g,new T.ShaderMaterial({
      uniforms:{clock,root,offset,info},side:T.DoubleSide,blending:T.AdditiveBlending,transparent:true,depthWrite:false,
      vertexShader:`
        uniform vec4 clock;
        uniform vec2 info;
        uniform vec3 root,offset;
        varying vec3 ribbon;
        void main(){
          float seed=position.z*2.4,t=position.x,age=info.x;
          float angle=seed+age*1.2-5.4*t+sin(t*7.+seed+clock.x)*.54;
          float rad=(.2+1.46*t+.49*sin(seed+t*7.))*info.y;
          rad*=smoothstep(0.,.75,age);
          vec3 p=root+offset*t;
          p+=vec3(cos(angle)*rad, sin(angle)*rad-(2.1+.6*sin(seed))*sin(t*3.14159),.3*sin(angle)*rad);
          vec4 eye=viewMatrix*vec4(p,1.);
          eye.xy+=vec2(cos(angle),sin(angle))*position.y*(.036+.022*sin(seed))*(.16+t);
          gl_Position=projectionMatrix*eye;
          ribbon=vec3(position.y,t,seed);
        }`,
      fragmentShader:`
        uniform vec2 info;
        varying vec3 ribbon;
        void main(){
          float t=ribbon.y,age=info.x;
          float flash=pow(.5+.5*cos(21.*t-age*7.+ribbon.z),9.);
          float pulse=smoothstep(0.,.45,age)*(1.-smoothstep(3.,6.,age))*smoothstep(0.,.24,t);
          vec3 c=mix(vec3(.09,.63,.8),vec3(1.,.44,.065),t);
          gl_FragColor=vec4(c*(.28+flash)*pulse*(1.-abs(ribbon.x)),1.);
        }`
    }));
    mesh.frustumCulled=false;scene.add(mesh);
    mesh.trace=(p,v,age,scale)=>{
      mesh.visible=age<6;
      root.value.copy(p).sub(v);offset.value.copy(v);info.value.set(age,scale);
    };
    return mesh;
  }

  function makeLight(T,scene,clock,r){
    const g=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry(1,1);
    g.setIndex(plane.index);g.setAttribute('position',plane.attributes.position);
    const loc=new T.InstancedBufferAttribute(new Float32Array(384*4),4);
    const color=new T.InstancedBufferAttribute(new Float32Array(384*3),3);
    g.setAttribute('loc',loc);g.setAttribute('tint',color);
    const m=new T.Mesh(g,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`
        attribute vec4 loc;attribute vec3 tint;
        varying vec3 col;varying vec2 v;
        void main(){
          vec4 p=viewMatrix*vec4(loc.xyz,1.);
          col=tint*(1.-smoothstep(36.,90.,length(p.xyz)))*smoothstep(.5,6.,-p.z);
          p.xy+=position.xy*loc.w;v=position.xy*2.;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        varying vec3 col;varying vec2 v;
        void main(){
          float r=length(v);
          float corona=.11*exp(-r*3.7)+.39*exp(-abs(r-.265)*10.)+.38*exp(-r*5.);
          gl_FragColor=vec4(col*corona*(1.-smoothstep(.64,1.,r)),1.);
        }`
    }));
    m.name='orchard haze';m.frustumCulled=false;scene.add(m);
    const motes=new T.BufferGeometry(),pts=[];
    for(let i=0;i<4600;i++)pts.push(r()*65,r()*65,r()*65);
    motes.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    const travel={value:new T.Vector3()};
    const dust=new T.Points(motes,new T.ShaderMaterial({
      uniforms:{clock,travel},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
      vertexShader:`
        uniform vec4 clock;uniform vec3 travel;
        varying vec3 c;
        void main(){
          float n=fract(position.z*3.7),t=clock.x;
          vec3 drift=vec3(sin(position.x+t*.23)*1.1,t*(.09+.19*n),cos(position.y+t*.4));
          vec3 p=mod(position+drift-travel+32.5,65.)-32.5;
          vec4 e=viewMatrix*vec4(p,1.);
          c=mix(vec3(.1,.62,.8),vec3(1.,.64,.21),step(.48,n))*(.48+.27*sin(t*2.+position.x)+clock.w*.2);
          c*=(1.-smoothstep(17.,32.,length(p)))*smoothstep(.6,3.,-e.z);
          gl_Position=projectionMatrix*e;gl_PointSize=clamp((20.+42.*n)/max(1.,-e.z),1.,11.);
        }`,
      fragmentShader:`varying vec3 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*(1.-smoothstep(0.,.5,d)),1.);}`
    }));
    dust.frustumCulled=false;scene.add(dust);
    let count=0;
    return {
      add(p,size,power,bud){
        if(count>=384 || p.lengthSq()>106*106)return;
        loc.setXYZW(count,p.x,p.y,p.z,size);
        color.setXYZ(count++,power,power*(bud ? .62 : .38),power*.069);
      },
      finish(origin,tier){
        g.instanceCount=count;count=0;loc.needsUpdate=color.needsUpdate=true;
        travel.value.copy(origin);motes.setDrawRange(0,tier===0?1400:4600);
      }
    };
  }
})();
