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

// Grow all the large animals in one draw. Each instance joins two elliptical
// sections. Adjacent strips share the exact same ring, including in a bend.
// A thick shoulder, a thin flipper and a tapering tail use the same skin.
function migrationSkin(THREE,batch){
  const sides=8, stride=24;
  // Six escorts plus four parents with up to two young. Eight oars use
  // more joints than a single pair of longer sails.
  const adult=22+8*8+2*14, young=12+8*5+2*9;
  const capacity=10*adult+8*young;
  const strips=new THREE.InstancedInterleavedBuffer(new Float32Array(capacity*stride),stride);
  strips.setUsage(THREE.DynamicDrawUsage);
  const upload={start:0,count:0};
  const grid=new THREE.PlaneGeometry(1,1,sides,1);
  const {position,uv}=grid.attributes;
  for(let i=0;i<position.count;i++){
    const theta=uv.getX(i)*Math.PI*2;
    position.setXYZ(i,Math.cos(theta),Math.sin(theta),uv.getY(i));
  }
  const mesh=batch(grid,capacity,`
    vec4 joint=mix(startRing,endRing,v);
    vec4 width=mix(startWidth,endWidth,v);
    vec4 depth=mix(startDepth,endDepth,v);
    float part=floor(joint.w*.5), alongBody=joint.w-2.*part;
    float bend=part==1.? .22*migrationFinBend : 0.;
    p=joint.xyz+width.xyz*position.x+depth.xyz*(position.y+bend*sin(alongBody*3.14159));
    // The inverse radii give even the narrow edge of a fin a curved normal.
    vec3 n=width.xyz*(position.x/max(.0000001,dot(width.xyz,width.xyz)))
          +depth.xyz*(position.y/max(.0000001,dot(depth.xyz,depth.xyz)));
    vec3 axis=normalize(endRing.xyz-startRing.xyz);
    n=normalize(n/max(.00001,length(n))+axis*(part==0.?1.6: .5)*(alongBody-.37));
    vec3 eyeRay=p-cameraPosition;
    float dist=max(.01,length(eyeRay));
    float facing=dot(n,-eyeRay/dist);
    float pearl=pow(1.-clamp(facing,0.,1.),2.);
    float keyLight=max(0.,dot(n,sunlight));
    float wash=atmosphere(p);
    float wake=tideAt(p);
    glow=(.61+.53*keyLight+.54*pearl+.56*wake+migrationGlowAccent*.62)*(.68+.32*wash);
    // Suppress the far face of a closed shell rather than painting it
    // over the eye. Leave the pilot and the pass corridor clear.
    float sight=smoothstep(.82,.96,dot(eyeRay,framing.xyz)/dist);
    key=depth.w*smoothstep(-.16,.12,facing)*smoothstep(3.5,5.6,distance(p,swimmer))
      *(.56+.44*wash)*(1.-schoolFocus*sight);
    // Separate UV islands for each strain and organ. The angular seam
    // always closes at a whole turn on both sides of the strip.
    st=vec2(2.*width.w+u,joint.w)+.25;
  `,`
    float pigment=floor(u*.5), part=floor(v*.5);
    float angle=(u-2.*pigment-.25)*6.2831853;
    float q=clamp(v-2.*part-.25,0.,1.), flank=cos(angle), dorsal=sin(angle);
    vec3 glass=mix(vec3(.073,.74,.93),vec3(.59,.38,.98),smoothstep(0.,5.,pigment));
    glass=mix(glass,vec3(.17,.93,.63),smoothstep(5.,9.,pigment));
    vec3 gold=vec3(1.42,.74,.28), milk=vec3(.93,1.21,1.17);
    float ridge=abs(flank);
    vec3 ink=vec3(.018,.031,.107);
    if(part<.5){
      // Paired dark eyes with a bright iris and catchlight. The gold
      // lateral line breaks into small gill marks behind each eye.
      float socket=length(vec2((q-.172)*6.4,dorsal-.16));
      float stripe=exp(-10.*abs(dorsal+.08+.17*sin(q*5.)));
      float ribs=pow(.5+.5*cos(q*62.+3.*dorsal),5.)*smoothstep(.21,.30,q);
      float gills=ribs*exp(-3.*abs(dorsal))*(1.-smoothstep(.35,.84,q));
      col=ink+glass*(.24+.23*(1.-dorsal)+.24*ridge+.38*gills);
      col+=mix(milk,gold,q)*(.75*stripe+.62*gills+.26*pow(1.-q,8.));
      col+=milk*.6*exp(-14.*abs(flank))*smoothstep(.24,.39,q)*(1.-q);
      col=mix(col,ink*.36,1.-smoothstep(.19,.25,socket));
      col+=gold*exp(-34.*abs(socket-.234))+milk*exp(-18.*length(vec2((q-.159)*6.4,dorsal-.24)));
    }else if(part<1.5){
      // Branching rays flow with the fold. Let the weave subside before
      // it aliases into stripes at distance.
      float vein=(11.+.83*pigment)*flank-5.*q+1.7*sin(q*4.+flank)+pigment;
      float thread=pow(.5+.5*cos(vein*2.),7.)*(1.-smoothstep(.25,1.8,fwidth(vein)));
      float edge=pow(ridge,8.)+.75*pow(q,9.);
      float spot=length(vec2((q-.74)*4.,flank-.12));
      col=ink+glass*(.17+.47*q+.31*thread+.16*flank);
      col+=mix(glass,milk,.55)*(.61*edge+.38*thread*q);
      col+=gold*(.76*exp(-22.*abs(spot-.37))+.24*pow(ridge,5.)+.35*pow(q,5.));
    }else{
      float bead=pow(.5+.5*cos(31.*q),6.);
      col=mix(glass,milk,.25)*(.51+.35*ridge)+gold*(.31*bead+.94*pow(q,7.));
    }
    col*=glow;
    alpha=key*(part==1.?.73+.16*ridge:.96);
  `,false,false,`
    attribute vec4 startRing,endRing,startWidth,endWidth,startDepth,endDepth;
    uniform float migrationFinBend,migrationGlowAccent;
  `);
  for(const [i,name] of ["startRing","startWidth","startDepth","endRing","endWidth","endDepth"].entries())
    mesh.geometry.setAttribute(name,new THREE.InterleavedBufferAttribute(strips,4,i*4));
  mesh.name="migration families";

  const ring=new Float32Array(12);
  const right=new THREE.Vector3(), up=new THREE.Vector3(), back=new THREE.Vector3();
  const center=new THREE.Vector3();
  let count=0, scale=1, pigment=0, opacity=1;
  function write(k,x,y,z){
    ring[k  ]=scale*(x*right.x+y*up.x+z*back.x);
    ring[k+1]=scale*(x*right.y+y*up.y+z*back.y);
    ring[k+2]=scale*(x*right.z+y*up.z+z*back.z);
  }
  function section(part,q,x,y,z,wx,wy,wz,hx,hy,hz){
    const k=count*stride;
    if(q>0)strips.array.set(ring,k);
    write(0,x,y,z);
    ring[0]+=center.x;ring[1]+=center.y;ring[2]+=center.z;
    ring[3]=2*part+q;
    write(4,wx,wy,wz);
    ring[7]=pigment;
    write(8,hx,hy,hz);
    ring[11]=opacity;
    if(q>0){strips.array.set(ring,k+12);count++;}
  }

  // All appendages grow from the same bending backbone. A seed apportions
  // growth to one pair of sails, successive oars, or a radial swimming hood.
  const SAIL=0, OAR=1, HOOD=2;
  let length, girth, wave, kick, pitch, phase;
  const sin=Math.sin, cos=Math.cos;
  function xAt(q){return kick*q*q*sin(phase-wave*q);}
  function yAt(q){return pitch*q*sin(phase*.83-4*q);}
  function zAt(q){return length*(q-.35);}
  function dx(q){return kick*q*(2*sin(phase-wave*q)-q*wave*cos(phase-wave*q))/length;}
  function dy(q){return pitch*(sin(phase*.83-4*q)-4*q*cos(phase*.83-4*q))/length;}
  // A section normal to (sx,sy,1) keeps its thickness even in a tight turn.
  function spine(part,q,x,y,z,w,h,sx,sy){
    const d=1+sx*sx, a=w/Math.sqrt(d), b=h/Math.sqrt(d*(d+sy*sy));
    section(part,q,x,y,z,a,0,-sx*a,-sx*sy*b,d*b,-sy*b);
  }
  function grow(seed,kind,size,beat,open,gather,low,buds=0){
    const reach=(seed&255)/255, spread=((seed>>>8)&255)/255;
    const curl=((seed>>>16)&255)/255;
    const hood=kind===HOOD, oar=kind===OAR;
    scale=size;
    pigment=kind*3+Math.floor(seed%5*.5);
    phase=beat;
    const pump=hood?.5+.5*cos(phase):0;
    length=hood?.78+.34*pump:oar?1.25+reach:.8+.39*reach;
    girth=(hood?.273-.054*pump:oar?.102:.155)*(.82+.36*spread);
    // The last buds become new oar pairs or hood lobes. While they are
    // growing, the head is rounder and the long rudder is still short.
    length*=1-(oar?.14:.09)*buds;
    girth*=1+.14*buds;
    wave=oar?7+2.6*curl:4;
    kick=(oar?.21+.12*reach:.07)*(1+.4*open);
    pitch=hood?.041:oar?.063:.105;
    const rings=low?12:oar?22:18, fins=kind===SAIL?(low?8:12):(low?5:8), tails=low?9:14;
    for(let i=0;i<=rings;i++){
      const q=(1-cos(Math.PI*i/rings))*.5;
      const r=girth*Math.sqrt(4*q*(1-q))*(1.6-1.24*q);
      spine(0,q,xAt(q),yAt(q),zAt(q),r,r*(hood?1.08:oar?1.24:.8),dx(q),dy(q));
    }

    const lobes=hood?Math.max(4,5+seed%4-buds):
      oar?Math.max(4,6+2*(seed%2-buds)):reach<.38&&!buds?4:2;
    for(let j=0;j<lobes;j++){
      const row=j>>1, side=j%2?1:-1;
      const root=hood?.23:oar?.21+(.155+.034*curl)*row:.38+.37*row;
      const width=hood?.78+curl*.68:oar?.31+.49*spread:.87+spread*.81;
      // Young paddlers carry their weight on fewer, broader blades.
      const fin=width*(oar?(1-row*.14)*(1+.23*buds):kind===SAIL&&row?.53:1);
      const startX=xAt(root), startY=yAt(root), startZ=zAt(root);
      for(let i=0;i<=fins;i++){
        const q=.5*(i/fins+sin(i/fins*Math.PI*.5)), tip=q*q, arch=Math.sqrt(1-tip);
        const stroke=phase-(hood?j*.13:row*1.27)-q*(1.1+curl);
        if(hood){
          // The fluted skirt cups water behind the head, then opens like
          // an iris. The slower tips finish the stroke after the shoulders.
          const a=j*2*Math.PI/lobes+(.44+.42*curl)*q+.18*sin(stroke);
          const flare=Math.max(.08,.25+.47*spread+.15*cos(stroke)+.62*open-.14*gather);
          const radius=.51*girth+fin*q*flare+.065*sin(q*Math.PI);
          const w=radius*(3.1/lobes)*arch*(.91+.86*q);
          const h=.033*arch;
          const x=cos(a), y=sin(a);
          section(1,q,startX+radius*x,startY+radius*y,startZ+q*fin*(1.04-.36*flare),
            -y*w,x*w,0,x*h,y*h,0);
        }else{
          // A broad undulating leading edge or several smaller paddles.
          // The aft sweep increases on the return stroke.
          const angle=(oar?.52:.49)*sin(stroke)+.16+.26*gather-.38*open+.2*tip;
          const span=fin*q*(1-.23*gather+.16*open);
          const sweep=fin*(tip*(.24+.39*curl)+q*(oar?.36:.09)-.14*q*cos(stroke));
          const chord=(oar?.138:row?.135:.35)*arch*(.76-.31*q+.38*sin(q*5.7))*(.83+.31*reach);
          const h=(oar?.029:.052)*arch*(1-.48*q);
          const x=side*cos(angle), y=sin(angle);
          section(1,q,startX+x*span,startY+y*span,startZ+sweep,
            0,chord*.32*cos(stroke),chord,-side*y*h,side*x*h,0);
        }
      }
    }
    // Continue the backbone's tangent into the two streamers. The fork
    // widens after the attachment, then swells into a pair of light organs.
    const root=.91, threads=hood||(kind===SAIL&&buds)?1:2;
    const tail=(.48+.81*curl+.42*(1-spread))*(1-.22*buds);
    const rate=3.25+1.34*curl;
    // Shorter bodies fan out into paired rudders. Their plane rotates
    // from a horizontal scull to a nearly vertical, opposing stroke.
    const tilt=((seed>>>21)&7)*Math.PI/14;
    const extension=.16+.63*(1-reach)+.23*open;
    const x=xAt(root), y=yAt(root), sx=dx(root), sy=dy(root);
    for(let j=0;j<threads;j++){
      const side=threads===1?0:j?1:-1;
      const fan=side*extension*cos(tilt), lift=side*extension*sin(tilt);
      for(let i=0;i<=tails;i++){
        const q=i/tails, a=q*rate;
        const bead=(.023+.072*(1-curl))*Math.exp(-80*(q-.82)**2);
        const w=(.024*(1-q)+.009+bead)*(oar?1.46:1)*(1-q**12);
        const along=sin(a)*tail/rate, arc=sin(q*Math.PI*.5);
        const slope=.5*Math.PI*sin(q*Math.PI)/tail;
        spine(2,q,x*cos(a)+sx*along+fan*arc*arc,
          y*cos(a)+sy*along+lift*arc*arc,zAt(root)+q*tail,
          w,w*.64,sx*cos(a)-x*sin(a)*rate/tail+fan*slope,
          sy*cos(a)-y*sin(a)*rate/tail+lift*slope);
      }
    }
  }

  const horizon=new THREE.Vector3(0,1,0), pole=new THREE.Vector3(0,0,1);
  function orient(roll){
    if(back.lengthSq()<.0001)back.set(0,0,1);
    back.normalize();
    right.crossVectors(Math.abs(back.y)>.995?pole:horizon,back).normalize();
    up.crossVectors(back,right);
    right.multiplyScalar(cos(roll)).addScaledVector(up,sin(roll));
    up.crossVectors(back,right);
  }
  const smooth=THREE.MathUtils.smoothstep;
  function arrival(wave,color,delay){
    if(!wave||!color?.x)return 0;
    const passed=wave.w-center.distanceTo(wave)-delay;
    return color.x*smooth(passed,-4,2)*(1-smooth(passed,4,27));
  }
  const parent=new THREE.Vector3(), across=new THREE.Vector3(), vertical=new THREE.Vector3(), aft=new THREE.Vector3();
  function draw(flight,guides,escorts,bearings,motion,field,low){
    count=0;
    const wave=field.tide?.value, color=field.timbre?.value;
    const gather=color?.w??0;
    for(let i=0;i<guides.length;i++){
      const k=guides[i], guide=escorts[i], course=bearings[i];
      const seed=flight.homes[k], kind=seed%3, side=i%2?1:-1;
      const beat=motion.ripple*(kind===OAR?3.18:kind===HOOD?2.6:1.91)+(seed>>>24)*.025;
      const loaded=flight.pollen[k], alarm=guide.w;
      const edge=Math.max(Math.abs(guide.x),Math.abs(guide.y),Math.abs(guide.z));
      opacity=1-smooth(edge,19,26);
      center.copy(guide);
      back.copy(course).negate();
      orient(side*(.24+.73*course.w)+.28*sin(beat*.42));
      const open=arrival(wave,color,0);
      // Feeding escorts dive into the ribbon. When the pressure front
      // catches them, they turn their shoulders out and part the shoal.
      const reach=motion.spacing*(1-.53*loaded)+open+alarm*.5;
      center.addScaledVector(right,side*reach*(.67+.28*sin(beat*.46)))
        .addScaledVector(up,-reach*(.76+.31*cos(beat*.56)));
      grow(seed,kind,1.47+.51*((seed>>>16)&255)/255,beat,open,gather,low);
    }

    for(const f of flight.families){
      const {seed,kind}=f;
      center.set(f.px,f.py,f.pz);
      back.set(-f.dx,-f.dy,-f.dz);
      orient(f.bank);
      opacity=f.fade;
      const size=(kind===HOOD?.82:1)*(3.65+1.26*((seed>>>16)&255)/255);
      const beat=kind===HOOD?f.stroke:motion.ripple*(kind===OAR?2.35:1.31)+(seed>>>24)*.025;
      const open=arrival(wave,color,0), peel=arrival(wave,color,5);
      grow(seed,kind,size,beat,open,gather,low);

      // The young ride the lee of the parent. On the same crossing they
      // roll out from under its wings, later than the parent's opening.
      parent.copy(center);across.copy(right);vertical.copy(up);aft.copy(back);
      const brood=low?1:1+(seed&1);
      // Dense music tightens the shelter. The release still spreads the
      // young to the same full reach, even in the busiest passage.
      const reach=size*(motion.spacing+(1-motion.spacing)*Math.min(1,peel));
      for(let j=0;j<brood;j++){
        const side=j?1:-1;
        const angle=beat*.63+j+peel*1.68;
        center.copy(parent)
          .addScaledVector(across,side*reach*((kind===HOOD?.49:.32)+.09*sin(angle)+1.06*peel-.12*gather))
          .addScaledVector(vertical,reach*(-.25+.11*cos(angle)+.82*peel))
          .addScaledVector(aft,reach*(.16+.11*cos(angle*.8)-.46*peel));
        back.copy(aft).addScaledVector(across,-side*(.2*cos(angle)+.6*peel));
        orient(f.bank+side*(.32*sin(angle)+.92*peel));
        grow(seed,kind,size*(j?.24:.31),beat*(1.46+.18*j)+j,peel,gather,true,j+1);
      }
    }
    mesh.geometry.instanceCount=count;
    // WebGL clears the ranges after drawing. A catch-up tick replaces the
    // same prefix in place, even when a tier change shortened the draw.
    upload.count=count*stride;
    strips.updateRanges[0]=upload;
    strips.needsUpdate=true;
  }
  return {mesh,draw};
}

window.createMigration = function(THREE,batch,field){
  const flight=window.createFlockMotion(), bank=window.migrationBank();
  const guides=[23,38,72,102,132,162];
  const laneSize=flight.length*flight.members;
  const escorts=guides.map(()=>new THREE.Vector4());
  const bearings=guides.map(()=>new THREE.Vector4());
  field.escorts={value:escorts};
  field.bearings={value:bearings};
  field.migrationFinBend={value:0};
  field.migrationGlowAccent={value:0};
  field.migrationBankSpacing={value:1};
  field.migrationBankRipple={value:0};
  const skin=migrationSkin(THREE,batch);

  // The small fry have a solid belly, two pectorals and a forked tail.
  // Twelve share a flow sample, including the pollen from flower visits.
  const fry=new THREE.BufferGeometry();
  fry.setAttribute("position",new THREE.Float32BufferAttribute([
    0,0,.81, -.34,-.12,.16, .34,-.12,.16, 0,.31,.07, 0,-.06,-.64,
    -1,0,-.49, 1,0,-.49, 0,.42,-1.11, 0,-.42,-1.11,
  ],3));
  fry.setIndex([0,1,3,0,3,2,0,2,1,4,3,1,4,2,3,4,1,2,
    1,5,4,2,4,6,1,4,7,2,8,4]);
  const flock=batch(fry,flight.lanes*laneSize,`
    float clan=floor(i/${laneSize}.), bird=mod(i,${laneSize}.);
    float r=hash(bird+7.),s=hash(i+81.),w=hash(i+120.);
    float alarm=spine.w, bank=course.w;
    float size=(.044+.128*r*r)*(1.+.32*alarm+.73*pollen);
    float path=bird/${laneSize}.*1.8+migrationBankRipple*.16+clan*2.094;
    vec3 center=spine.xyz;
    float passage=1.-smoothstep(19.,26.,max(abs(center.x),max(abs(center.y),abs(center.z))));
    float d=impact(center);
    float spread=.58-.33*arc.x+.27*arc.y+.39*cos(path*5.)+voice*.61+2.65*d;
    vec3 local=vec3(s-.5,w-.5,r-.5);
    local.xy=spin(bank*1.3+alarm*1.9)*local.xy;
    center+=local*spread*migrationBankSpacing*3.2*(1.+fan*.85+.45*alarm);
    vec3 dir=length(course.xyz)>.01?normalize(course.xyz):vec3(0.,0.,-1.);
    vec3 right=normalize(cross(dir,abs(dir.y)>.99?vec3(0.,0.,1.):vec3(0.,1.,0.)));
    vec3 lift=cross(right,dir);
    float wake=tideAt(center);
    center+=lift*(wake*1.9-timbre.w*.83);
    float roll=((bank+wake*.66)*1.18+alarm*.62)*sign(s-.5);
    vec3 span=right*cos(roll)+lift*sin(roll);
    vec3 top=cross(span,dir);
    float swing=sin(migrationBankRipple*(6.+1.1*clan)+i*53.+alarm*1.8);
    vec3 fish=position;
    fish.y+=step(.7,abs(fish.x))*(.53*swing+.23);
    fish.x+=smoothstep(.3,1.1,-fish.z)*.4*swing;
    fish.x*=1.-.23*clan;
    fish.z*=.71+.26*clan;
    p=center+size*(span*fish.x+dir*fish.z+top*fish.y);
    float glint=pow(max(0.,dot(top,sunlight)),6.);
    float display=.37+wake+.56*migrationGlowAccent+.14*swing+.22*s+air*.32+d+alarm*.43+bank*(.23+glint);
    float sight=dot(p-cameraPosition,framing.xyz)/max(.01,distance(p,cameraPosition));
    glow=display*passage*atmosphere(p)*smoothstep(3.5,5.,distance(p,swimmer))*(1.-schoolFocus*smoothstep(.82,.96,sight));
    key=clan+bank*.46;
    float call=exp(-abs(bird/${laneSize}.-arc.w)*8.)*arc.w;
    st=vec2(position.z,max(pollen,call*.73));
  `,`
    vec3 metal=mix(vec3(.27,.8,1.),vec3(1.,.58,.22),step(.5,key));
    col=mix(metal,vec3(1.25,1.12,.83),fract(key)*1.9)*glow;
    col=mix(col,vec3(1.8,.74,.19)*glow,v)*(.67+.44*smoothstep(-.4,.7,u));
    alpha=.56;
  `,true,false,"attribute vec4 spine,course;attribute float pollen;uniform float migrationGlowAccent;uniform float migrationBankSpacing,migrationBankRipple;");
  const cargo=new THREE.InstancedBufferAttribute(flight.pollen,1,false,flight.members);
  const spine=new THREE.InstancedBufferAttribute(flight.centers,4,false,flight.members);
  const courseData=new THREE.InstancedBufferAttribute(flight.headings,4,false,flight.members);
  flock.geometry.setAttribute("pollen",cargo.setUsage(THREE.DynamicDrawUsage));
  flock.geometry.setAttribute("spine",spine.setUsage(THREE.DynamicDrawUsage));
  flock.geometry.setAttribute("course",courseData.setUsage(THREE.DynamicDrawUsage));

  function update(t,glide,dt,tier,origin,leader,velocity,visitor,flow,flowers,finBend=0,glowAccent=0,spacing=0,reset=false){
    const motion=bank(glide,dt,spacing,reset);
    field.migrationBankSpacing.value=motion.spacing;
    field.migrationBankRipple.value=motion.ripple;
    field.migrationFinBend.value=finBend;
    field.migrationGlowAccent.value=glowAccent;
    flight.step(t,glide,dt,origin,leader,velocity,visitor,flow,flowers);
    for(let i=0;i<guides.length;i++){
      escorts[i].fromArray(flight.centers,4*guides[i]);
      bearings[i].fromArray(flight.headings,4*guides[i]);
    }
    skin.draw(flight,guides,escorts,bearings,motion,field,tier===0);
    flock.geometry.instanceCount=(tier===0?2:flight.lanes)*laneSize;
    spine.needsUpdate=courseData.needsUpdate=cargo.needsUpdate=true;
  }
  const meshes=[skin.mesh,flock];
  update.dispose=()=>{
    for(const mesh of meshes){
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    meshes.length=0;
  };
  return update;
};
