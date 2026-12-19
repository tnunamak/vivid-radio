// The renderer owns species, formation and detail. Both populations
// consume the same steering state even when the far lane is hidden.
// Accumulate the base glide and its density-weighted speed-up. For a
// constant target during a tick this is the exact exponential average.
window.migrationBank=function(){
  const BANK_COMPRESSION=.28; // Preserve at least 72% of the original spacing.
  const BANK_EASE_SECONDS=1.25;
  const RIPPLE_SPEEDUP=.45; // Dense passages quicken the decorative ripple, not the route.
  let density=0,ripple=0,lastGlide;
  const state={spacing:1,ripple:0};
  return (glide,dt,spacing,reset=false)=>{
    const target=Number.isFinite(spacing)?Math.max(0,Math.min(1,spacing)):0;
    const step=Number.isFinite(dt)?Math.max(0,dt):0;
    const u=step/BANK_EASE_SECONDS, gain=-Math.expm1(-u);
    const meanWeight=u<1e-4?u*(.5-u/6+u*u/24):1-gain/u;
    if(lastGlide===undefined)ripple=glide;
    else if(!reset&&step>0)ripple+=(glide-lastGlide)*(1+RIPPLE_SPEEDUP*(density+(target-density)*meanWeight));
    lastGlide=glide;
    density+=(target-density)*gain;
    state.spacing=1-BANK_COMPRESSION*density;
    state.ripple=ripple;
    return state;
  };
};
window.createMigration = function(THREE,batch,field){
  // Rays surf the pressure field in loose family groups. A travelling fold
  // runs down the fin from the leading edge. Each group crosses into view
  // in world space, using a staggered repeat so they never recycle together.
  // Two rays escort each ribbon. Sample exactly the same group poses the
  // small wings use, including delayed turns after the swimmer passes.
  const flight=window.createFlockMotion();
  const guides=[23,40,72,102,132,162];
  const laneSize=flight.length*flight.members;
  const escorts=guides.map(()=>new THREE.Vector4());
  const bearings=guides.map(()=>new THREE.Vector4());
  field.escorts={value:escorts};
  field.bearings={value:bearings};
  field.migrationFinBend={value:0};
  field.migrationGlowAccent={value:0};
  field.migrationBankSpacing={value:1};
  field.migrationBankRipple={value:0};
  const bank=window.migrationBank();
  const migration=batch(new THREE.PlaneGeometry(1,1,16,9),36,`
    float pod=floor(i/6.), member=mod(i,6.);
    float seed=hash(pod*39.+17.);
    float phi=seed*6.283+glide*(.11+.04*seed)-member*.085*migrationBankSpacing;
    float side=mod(member,2.)*2.-1.;
    float radius=14.+5.*seed+member*side*.73*migrationBankSpacing;
    float rise=2.*phi+pod;
    vec3 center=vec3(radius*cos(phi),5.3*sin(rise),radius*sin(phi));
    center+=vec3(11.*pod,9.*pod,-13.*pod)+vec3(-13.,1.,-14.);
    center=mod(center-origin+28.,56.)-28.;
    vec3 ahead=normalize(vec3(-radius*sin(phi),10.6*cos(rise),radius*cos(phi)));
    float turn=0.;
    if(i<6.){
      vec4 guide=escorts[int(i)], heading=bearings[int(i)];
      center=guide.xyz;
      center.y-=.66;
      if(length(heading.xyz)>.05) ahead=normalize(heading.xyz);
      turn=heading.w*side;
      seed=.08+.84*step(0.,side);
    }
    float fadeOut=1.-smoothstep(20.,26.,max(max(abs(center.x),abs(center.y)),abs(center.z)));
    float x=u*2.-1., tip=abs(x);
    vec3 right=normalize(cross(ahead,abs(ahead.y)>.99 ? vec3(0.,0.,1.) : vec3(0.,1.,0.)));
    vec3 top=cross(right,ahead);
    float shock=tideAt(center);
    vec3 away=center-tide.xyz;
    center+=away/max(.1,length(away))*(shock*2.3-timbre.w*.88);
    turn+=side*shock*.7;
    vec3 evade=center-swimmer-driftSpeed*.24;
    float danger=1.-smoothstep(1.,i<6.?3.6:6.,length(evade));
    center+=evade/max(.08,length(evade))*danger*(i<6.?2.:3.5);
    float flap=sin(migrationBankRipple*2.8+pod-member*.29-tip*1.98+v*.83);
    float bend=tip*tip*(.48*flap+.22*migrationFinBend)+x*.18*sin(phi*2.);
    vec2 wing=spin(turn*.9)*vec2(x,bend+.13*sin(v*3.14));
    float chord=(v-.5)*(.96-.88*tip)+.14-.48*tip*tip-.92*exp(-tip*26.)*pow(1.-v,3.);
    p=center+(right*wing.x+ahead*chord+top*wing.y)*fadeOut*(i<6.?1.72:1.64-.12*member);
    st=vec2(tip,v);
    key=seed;
    glow=.4+.84*shock+.26*flap+.48*danger+impact(center)*.7+migrationGlowAccent*.62+.69*abs(turn);
  `,`
    float edge=pow(v,10.)+pow(1.-v,14.)+.54*pow(u,5.);
    float pores=pow(.5+.5*cos(u*82.+v*4.),9.)*smoothstep(.21,.86,v);
    vec3 tint=mix(vec3(.15,1.,.85),vec3(1.,.43,.15),key);
    float arch=v+.17*sin(3.14*u);
    float lace=pow(.5+.5*cos(48.*u+4.*arch),8.)*smoothstep(.12,.55,arch);
    float glint=exp(-abs(arch-.74)*22.)*(.32+.68*pores);
    vec3 silk=mix(vec3(.036,.035,.14),tint*.32,smoothstep(.15,1.,arch));
    col=silk+tint*(.24*pores+edge*.96+.22*exp(-u*9.)+.3*lace)*(.44+glow);
    col+=vec3(1.,.85,.48)*glint*(.44+glow);
    alpha=.94;
  `,false,false,"uniform vec4 escorts[6], bearings[6];uniform float migrationFinBend,migrationGlowAccent;uniform float migrationBankSpacing,migrationBankRipple;");
  // One draw, one pair of steering attributes per group. The wings
  // bank into the group's actual turn and flash their undersides in sequence.
  const flock=batch(new THREE.PlaneGeometry(1,1,4,2),flight.lanes*flight.length*flight.members,`
    float clan=floor(i/${laneSize}.), bird=mod(i,${laneSize}.);
    float r=hash(bird+7.),s=hash(i+81.),w=hash(i+120.);
    float alarm=spine.w, bank=course.w;
    float dust=pollen;
    float size=(.045+.155*r*r)*(1.+.32*alarm+.73*dust);
    float path=bird/${laneSize}.*1.8+migrationBankRipple*.16+clan*2.094;
    float wing=sin(t*7.+i*53.+alarm*1.8);
    vec3 center=spine.xyz;
    float passage=1.-smoothstep(19.,26.,max(abs(center.x),max(abs(center.y),abs(center.z))));
    float d=impact(center);
    float spread=.58-.33*arc.x+.27*arc.y+.39*cos(path*5.)+voice*.61+2.65*d;
    vec3 local=vec3(s-.5,w-.5,r-.5);
    local.xy=spin(bank*1.3+alarm*1.9)*local.xy;
    center+=local*spread*migrationBankSpacing*3.2*(1.+fan*.85+.45*alarm);
    vec3 offset=center-swimmer;
    center+=offset/max(.12,length(offset))*(1.-smoothstep(.25,2.6,length(offset)))*1.85;
    vec3 dir=length(course.xyz)>.01 ? normalize(course.xyz) : vec3(0.,0.,-1.);
    vec3 right=normalize(cross(dir,abs(dir.y)>.99 ? vec3(0.,0.,1.) : vec3(0.,1.,0.)));
    vec3 lift=cross(right,dir);
    float wake=tideAt(center);
    center+=lift*(wake*1.9-timbre.w*.83);
    bank+=wake*.66;
    float roll=(bank*1.18+alarm*.62)*sign(s-.5);
    vec3 span=right*cos(roll)+lift*sin(roll);
    float x=u*2.-1.;
    p=center+size*(span*x+dir*((v-.5)*(.64-.52*abs(x))-.48*abs(x))
      +lift*(.67*wing+.25)*abs(x));
    float glint=pow(max(0.,dot(normalize(cross(span,dir)),sunlight)),6.);
    glow=passage*(.44+wake*1.7+.56*migrationGlowAccent+.31*wing+.38*s+air*.49+d+alarm*.65+bank*(.45+glint*1.8));
    key=clan+bank*.46;
    // Pass a sung line down the school instead of flashing it in unison.
    float call=exp(-abs(bird/${laneSize}.-arc.w)*8.)*arc.w;
    st.y=max(dust,call*.73);
  `,`
    vec3 metal=mix(vec3(.27,.8,1.),vec3(1.,.58,.22),step(.5,key));
    col=mix(metal,vec3(1.25,1.12,.83),fract(key)*1.9)*glow;
    col=mix(col,vec3(1.8,.74,.19)*(.85+glow),v);
    alpha=.76;
  `,true,false,"attribute vec4 spine, course;attribute float pollen;uniform float migrationGlowAccent;uniform float migrationBankSpacing,migrationBankRipple;");
  const cargo=new THREE.InstancedBufferAttribute(flight.pollen,1,false,flight.members);
  flock.geometry.setAttribute("pollen",cargo.setUsage(THREE.DynamicDrawUsage));
  const spine=new THREE.InstancedBufferAttribute(flight.centers,4,false,flight.members);
  const courseData=new THREE.InstancedBufferAttribute(flight.headings,4,false,flight.members);
  flock.geometry.setAttribute("spine",spine.setUsage(THREE.DynamicDrawUsage));
  flock.geometry.setAttribute("course",courseData.setUsage(THREE.DynamicDrawUsage));

  return function update(t,glide,dt,tier,origin,leader,velocity,visitor,flow,flowers,finBend=0,glowAccent=0,spacing=0,reset=false){
    const motion=bank(glide,dt,spacing,reset);
    field.migrationBankSpacing.value=motion.spacing;
    field.migrationBankRipple.value=motion.ripple;
    field.migrationFinBend.value=finBend;
    field.migrationGlowAccent.value=glowAccent;
    migration.geometry.instanceCount=tier===0?18:36;
    flock.geometry.instanceCount=(tier===0?2:flight.lanes)*laneSize;
    flight.step(t,glide,dt,origin,leader,velocity,visitor,flow,flowers);
    for(let i=0;i<guides.length;i++){
      escorts[i].fromArray(flight.centers,4*guides[i]);
      bearings[i].fromArray(flight.headings,4*guides[i]);
    }
    spine.needsUpdate=courseData.needsUpdate=cargo.needsUpdate=true;
  };
};
