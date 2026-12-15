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
    const scale=.87+r()*.57;
    const z=42*k-24+(r()-.5)*11;
    return {id:i+'/'+j+'/'+k,x:52*i+sign*(10*scale+5.6+r()*3),
      y:59*j+1+(r()-.5)*8,z,scale,angle:(sign===1?Math.PI:0)+(r()-.5)*.82,
      tilt:(r()-.5)*.47,form:Math.floor(3*r()),phase:r(),gold:r()};
  }
  const clamp=x=>Math.max(0,Math.min(1,x));
  function ease(u){const x=clamp(u);return x*x*(3-2*x);}
  function fruit(age){
    // A released star outlives the analysis window. The next bud needs time
    // to mature. Never snap the source back when the musical cue expires.
    const lift=age<0?0:Math.min(1,age/10);
    return {height:32*lift*lift*(2-lift),power:(1-ease((age-6)/4))+ease((age-15)/8)};
  }
  window.orchardPlan={site,fruit};
  window.createSunOrchard=function(T,scene,seed){
    const V=T.Vector3,Q=T.Quaternion;
    const pilot={mount:null,axis:new V(),sprint:false,thrust:1,center:new V(),aim:new Q(),following:false,radius:1,contact:0};
    const clock={value:new T.Vector4()},life=window.orchardLife(T,scene,clock);
    const forms=[0,1,2].map(i=>window.orchardTree(T,random(seed+i*3571),i));
    const active=new Map(),spare=[],history=new Map();
    const axis=new V(),near=new V(),delta=new V();
    const terrain={
      guide(p,out){
        const d=-p.z+10;
        out.set(52*Math.round(p.x/52)+3.6*Math.sin((d-3)*.0748),
          59*Math.round(p.y/59)+2.4*Math.sin(d*.057),p.z-10);
      },
      contact(p,v,r){
        let hit=0;
        for(const b of active.values()){
          if(b.distance>32*b.site.scale)continue;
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
      const mesh=new T.Mesh(forms[0].levels[0],window.orchardBark(T,clock,sap));
      mesh.name='sun bough';scene.add(mesh);
      return {mesh,sap:sap.value,source:new V(),bud:new V(),base:new V(),offset:new V()};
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
        b.mesh.rotation.set(0,s.angle,s.tilt,'YXZ');b.mesh.scale.setScalar(s.scale);
        const world=p=>p.clone().multiplyScalar(s.scale).applyQuaternion(b.mesh.quaternion).add(b.base);
        b.solids=f.hull.map(([p,r])=>[world(p),r*s.scale]);
        b.attachment=world(f.sun);b.receiver=world(f.bud);
        b.offset.set(.32,1,.18).applyQuaternion(b.mesh.quaternion).multiplyScalar(s.scale);
      }
    }
    const lamps=Array.from({length:4},()=>new T.Vector4());
    const hues=lamps.map(()=>new V(1,.47,.13));
    const encounter={point:new V(),weight:0},visible=[];
    let music={},previous='',cheer=0,travel=0,release=0;
    // A finite queue of light deposits survives leaving the grove.
    function memory(s){
      if(!history.has(s.id)){
        history.set(s.id,{lift:-1e4,arrived:0,delivered:0});
        if(history.size>384)history.delete(history.keys().next().value);
      }
      return history.get(s.id);
    }
    const halo=makeLight(T,scene,clock,random(seed));
    function update(t,dt,camera,frame,wave,steering,tier,intent,arc){
      music=frame;stream();
      flight.step(t,dt,music.bass,pilot,steering);pilot.contact=flight.impact;
      const m=intent?.migration;
      cheer*=Math.exp(-dt*.96);
      release=m?.release||0;
      travel+=dt*(1+.28*music.bass+.24*(arc?.build||0));
      clock.value.set(t,music.bass,release+cheer*.55,music.air);
      visible.length=0;
      for(const b of active.values()){
        const {mesh,base,site:s}=b;
        mesh.position.subVectors(base,origin);
        b.distance=mesh.position.distanceTo(camera.position);
        mesh.visible=b.distance<110+26*s.scale;
        if(!mesh.visible)continue;
        mesh.geometry=b.form.levels[b.distance<30&&tier>=2?2:b.distance<50&&tier>0?1:0];
        b.bud.subVectors(b.receiver,origin);
        b.source.subVectors(b.attachment,origin);
        visible.push(b);
      }
      visible.sort((a,b)=>a.distance-b.distance);
      if(m && m.age>=0 && m.age<.65 && m.id!==previous){
        previous=m.id;
        let best=-Infinity,winner;
        camera.getWorldDirection(axis);
        for(const b of visible){
          const to=near.subVectors(b.source,camera.position),d=to.length();
          if(d<8||d>66||t-memory(b.site).lift<23)continue;
          const score=to.normalize().dot(axis)-.002*Math.abs(d-30);
          if(score>best){winner=b;best=score;}
        }
        if(winner && best>.57)memory(winner.site).lift=t-m.age;
      }
      let lights=0;
      for(const b of visible){
        const s=b.site,h=memory(s),age=t-h.lift;
        const star=fruit(age);
        b.source.addScaledVector(b.offset,star.height);
        const trip=travel/8.5+s.phase;
        const arrival=Math.floor(trip+.46);
        if(arrival>h.arrived){
          h.arrived=arrival;
          if(star.power>.65)h.delivered=t;
        }
        const growth=h.delivered?ease((t-h.delivered)/1.4)*(1-ease((t-h.delivered-4.5)/3.5)):0;
        b.sap.set(age<10?star.height:0,growth,star.power,s.gold);
        if(age>=10)b.source.subVectors(b.attachment,origin);
        if(b.distance<60){
          const count=tier===0?3:6;
          for(let i=0;i<count;i++)life.visit(b.source,b.bud,trip+i*.026,i===0?2.6:1.45-i*.09,s.phase*17+i);
        }
        if(lights<lamps.length){
          lamps[lights++].set(b.source.x,b.source.y,b.source.z,star.power);
        }
        halo.add(b.source,s.scale*13,star.power,false);
        if(growth>.01)halo.add(b.bud,s.scale*4,growth,true);
      }
      for(;lights<lamps.length;lights++)lamps[lights].w=0;
      halo.finish(origin,tier);life.finish();
      const first=visible.find(b=>b.source.z<-6&&b.source.z>-45&&Math.abs(b.source.x)<16&&Math.abs(b.source.y)<18);
      if(first)encounter.point.lerp(first.source,1-Math.exp(-dt*2));
      encounter.weight+=((first ? .72 : 0)-encounter.weight)*(1-Math.exp(-dt*1.5));
    }
    function incident(p,dir,tint){
      dir.set(0,0,0);tint.set(0,0,0);
      for(let i=0;i<lamps.length;i++){
        const l=lamps[i];delta.set(l.x-p.x,l.y-p.y,l.z-p.z);
        const a=l.w/(1+.027*delta.lengthSq());
        dir.addScaledVector(delta.normalize(),a);tint.addScaledVector(hues[i],a);
      }
      dir.normalize();
    }
    const zero=()=>0;
    return {pilot,origin,velocity,brake,resumeTour,toggleHover,aimCourse:()=>flight.aimCourse(pilot.aim),
      sky(mat){window.orchardSky?.(T,mat,clock,seed);},
      update,incident,encounter,lamps,hues,shadow:{uniforms:{},glsl:'float cityShadow(vec3 d){return 0.;}'},framing:{value:new T.Vector4()},
      tide:new T.Vector4(0,0,0,-100),timbre:new T.Vector4(),audienceLight:1,
      respond(kind,group){cheer=group?1:.37;},depthAt:()=>4,pressureAt:zero,
      guideEye:zero,compose:zero,transition:zero,mounts:[],pickAnimal:()=>null,mountAnimal:zero,
      get music(){return music;},get free(){return flight.free;},get hovering(){return flight.hovering;},
      get glide(){return flight.glide;},get distance(){return flight.distance;}};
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
