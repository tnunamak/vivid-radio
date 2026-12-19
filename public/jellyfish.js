/* One swim cycle, phase in radians -> contraction 0..1. A quick power
   stroke (28% of the cycle) squeezes the bell shut; a slow recovery lets
   it re-open while the body coasts. Pure and smooth (zero slope at both
   ends); the GLSL twin below must stay in step. */
const SOLO_OPENING=.10;
function jellyStroke(phase) {
  const u = phase / 6.283185307 - Math.floor(phase / 6.283185307);
  if (u < .28) { const x = Math.sin(u / .28 * 1.5707963); return x * x; }
  return Math.pow(.5 + .5 * Math.cos((u - .28) / .72 * 3.14159265), 1.35);
}

// A rig owns all material state. The school supplies a read-only pose for
// each frame and can reset the wake when a pooled animal changes identity.
function createJellyfish(THREE, scene, sunDir, createTrail) {
  const TPTS = 36, tintVec = new THREE.Color();
  const JSTROKE_GLSL = `float jstroke(float ph){
    float u=fract(ph/6.2831853);
    if(u<.28){float x=sin(u/.28*1.5707963);return x*x;}
    return pow(.5+.5*cos((u-.28)/.72*3.14159265),1.35);
  }`;
  /* Knots hold the tail's lagged bend as fractions of its length. Smooth hats
     blend them, so the bend is continuous from the fixed root to the tip. */
  const TRAIL_GLSL = `vec3 trailAt(float f){
    float x=clamp(f,0.,1.)*4.;
    vec4 h=clamp(1.-abs(x-vec4(1.,2.,3.,4.)),0.,1.);
    h=h*h*(3.-2.*h);
    return uTrail[0]*h.x+uTrail[1]*h.y+uTrail[2]*h.z+uTrail[3]*h.w;
  }`;

  // Time since this animal received the call, in seconds. All three
  // surfaces share the same departure time at the hem. The slower decay
  // leaves a short luminous wake behind the leading edge.
  const ANSWER_GLSL = `uniform float uAnswerAge;
    float answerAt(float arrival) {
      float lag = uAnswerAge - arrival;
      return smoothstep(-.105, 0., lag) * (1. - smoothstep(0., .29, lag));
    }
    float downBell(float height) { return answerAt(.105 + .32*(1.-height)/1.4); }
    float downStrand(float distanceFromRoot) { return answerAt(.425 + .62*distanceFromRoot); }
  `;

  function makeJelly(scale, cA, cB, strands = 7, halo = false) {
    const group = new THREE.Group();
    const uAnswerAge = { value:5 };
    const visibility = { value:1 }, percussion={value:new THREE.Vector2()};
    /* swim state shared by every shader of this animal: stroke phase,
       strength, and the wake direction (local space) the trailing parts lag toward */
    const swim = { phase: { value: 0 }, amp: { value: 0 }, drag: { value: new THREE.Vector3() } };
    const bellMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { visibility, uKey:{value:new THREE.Vector3()}, uSpill:{value:new THREE.Vector3()}, uGarden:{value:new THREE.Vector4()}, uSong:{value:new THREE.Vector2()}, uAnswerAge, uSun:{value:sunDir}, uPercussion:percussion, uLevel: { value: 0 }, uTime: { value: 0 }, uTint: { value: new THREE.Vector3().fromArray(new THREE.Color(cA).toArray()) }, uWarm: { value: halo ? 1 : .08 },
        uSwim: swim.phase, uAmp: swim.amp, uDrag: swim.drag, uCarry:{value:0} },
      vertexShader: `varying vec3 vN; varying vec3 vP; varying vec3 vLocal;
        uniform float uTime;uniform float uLevel;uniform float uSwim;uniform float uAmp;
        ${JSTROKE_GLSL}
        void main(){ vN = normalMatrix * normal; vLocal = position;
        float a=atan(position.z,position.x);
        vec3 q=position;
        float hem=1.-smoothstep(-.43,.32,q.y);
        /* the squeeze travels crown -> rim, so the margin closes last and flares on recovery */
        float lag=.95*(1.-smoothstep(-.43,.95,q.y));
        float sq=jstroke(uSwim-lag)*uAmp;
        float fl=max(0.,jstroke(uSwim-lag-.55)-jstroke(uSwim-lag))*uAmp;
        q.xz *= (1.-sq*(.05+.30*hem)+fl*.17*hem)*(1.+.028*cos(a*16.)*hem+.014*sin(8.*a+position.y*6.));
        q.y += hem*(.083*cos(16.*a)+.045*sin(8.*a+uTime*2.))+uLevel*.03*sin(a*4.)+hem*(sq*.13-fl*.07);
        vec4 mv = modelViewMatrix * vec4(q,1.0); vP = mv.xyz;
        gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vP; varying vec3 vLocal;
        uniform vec3 uSun,uKey,uSpill; uniform vec4 uGarden; ${ANSWER_GLSL}
        uniform vec2 uPercussion; uniform vec2 uSong; uniform float uLevel; uniform float uTime; uniform float uWarm; uniform vec3 uTint; uniform float visibility;
        uniform float uSwim; uniform float uAmp; uniform vec3 uDrag; uniform float uCarry;
        ${JSTROKE_GLSL}
        void main(){
          vec3 n = normalize(vN); vec3 view = normalize(-vP);
          float facing = abs(dot(n, view));
          float rim = pow(1.0 - facing, 2.2);
          float ang = atan(vLocal.z, vLocal.x);
          float h = clamp(vLocal.y, -0.4, 1.0);           /* 1 crown -> skirt */
          float fold=ang*8.+.24*sin(h*6.+uTime*.6);
          float radial=pow(abs(sin(fold)),32.);
          float rib=pow(abs(sin(2.*fold+.64*sin(h*5.))),22.);
          float lace=pow(.5+.5*cos(ang*96.+sin(h*38.+ang*5.)+h*26.),3.);
          float edge=1.-smoothstep(-.44,-.365,h);
          float skirt=1.-smoothstep(-.42,.04,h);
          float veins=(.5*radial+.18*rib+.13*lace)*(1.-smoothstep(.64,1.,h));
          float lantern=exp(-abs(h-.16-.13*sin(ang*4.))*4.);
          vec3 cold=vec3(.055,.07,.22)+uTint*.29;
          vec3 warm=vec3(1.,.25,.119);
          vec3 pearl=vec3(1.,.82,.58);
          vec3 sun=mat3(viewMatrix)*uSun;
          float keyLight=smoothstep(-.55,.8,dot(n,sun));
          float surge=exp(-abs(h-(-.45+1.48*uPercussion.x))*10.)*smoothstep(.04,.24,uPercussion.x);
          float beat=exp(-abs(h-.96+uLevel*1.7)*7.);
          /* swim: the organs flare as the bell squeezes and pool toward the wake side */
          float jet=jstroke(uSwim-.45)*uAmp;
          float dd=length(uDrag); vec3 wakeDir=uDrag/max(dd,.001);
          float lee=smoothstep(-.3,1.,dot(normalize(vLocal+vec3(0.,.001,0.)),wakeDir))*smoothstep(.02,.3,dd);
          float shade=.2+.8*keyLight*keyLight;                 /* deep shadow on the lee of the key light */
          vec3 c=mix(cold,warm,uWarm*.74+keyLight*.22)*(.22+.74*shade);
          c+=mix(uTint*.84+vec3(.08,.21,.24),pearl,uWarm)*((.27*lantern+veins+.14*beat)*(1.+.55*jet+.7*lee));
          c+=mix(.78*uTint+vec3(.23,.38,.4),pearl,uWarm)*(rim*.98+skirt*(.13+.53*lace)+edge*.61);
          c+=vec3(.85,.53,.45)*pow(max(0.,dot(n,normalize(vec3(.5,.72,.49)))),23.);
          c+=vec3(1.,.9,.78)*pow(max(0.,dot(n,normalize(vec3(.5,.72,.49)))),90.)*.5;
          c+=vec3(.16,.42,.9)*pow(max(0.,dot(n,normalize(vec3(-.62,.18,.5)))),5.)*.22*(1.-keyLight*.6);
          /* thin-film iridescence: hue turns with viewing angle and height up the bell */
          vec3 film=.5+.5*cos(6.2831853*(vec3(0.,.33,.67)+facing*1.25+h*.32+ang*.03+uTime*.015));
          c+=film*(rim*.34+skirt*.1+edge*.1)*mix(.85,.42,uWarm)*(.7+.5*keyLight);
          float cell=pow(.5+.5*cos(ang*48.+3.*sin(h*13.)),10.);
          float flow=pow(.5+.5*sin(h*23.+uTime*2.+sin(ang*8.)),7.);
          c+=vec3(.54,.83,1.)*cell*flow*(.42+.38*uLevel)*(1.-smoothstep(.55,1.,h));
          c+=mix(vec3(.4,.8,1.),pearl,uWarm)*lee*(skirt*.32+rim*.4)*(.5+.5*jet)*.8;
          c+=mix(uTint,pearl,.55)*(surge*(.74+radial));
          c+=vec3(.29,.62,.81)*uPercussion.y*veins;
          // Eight paired photophores, with a pulse running through their canals.
          float node=cos(8.*ang+.32*sin(h*5.));
          float lift=.28;
          float arc=h-lift-.11*cos(4.*ang+uSwim*.33);
          float pearls=exp(-96.*arc*arc-13.*(1.-node));
          float nerve=exp(-18.*abs(arc-1.12*(uSong.x-.5)))*rib;
          vec3 hue=mix(vec3(1.,.32,.094),vec3(.08,1.,.93),.5);
          c+=hue*(pearls*(.52+1.5*uSong.x)+nerve*.98)*uSong.y;
          // The lantern lights first. Fine canals carry the colour to the hem.
          vec3 response=mix(vec3(.14,1.,.83),pearl,lantern);
          c+=response*downBell(h)*(.36+1.25*lantern+2.6*veins+rim*.72+edge*1.18);
          c+=uCarry*vec3(1.36,.67,.14)*(.27+lantern+.94*veins+1.4*rim+edge);
          vec3 incident=mat3(viewMatrix)*uGarden.xyz;
          float pool=max(0.,dot(n,incident));
          vec3 reflected=mix(vec3(1.,.19,.09),vec3(.16,.96,.68),
            smoothstep(.18,.82,uGarden.w/max(.001,length(incident))));
          c+=reflected*pool*(.41+1.5*rim+veins);
          // Light transmitted through the bell gathers at the thin lip.
          vec3 light=mat3(viewMatrix)*uKey;
          float catchLight=max(0.,dot(n,light));
          float back=max(0.,-dot(view,light));
          c*=1.-.26*back*(1.-rim);
          c+=uSpill*(catchLight*catchLight*(.18+.38*veins)+rim*(.42+back*.57));
          c=c/(1.+.28*max(0.,max(c.r,max(c.g,c.b))-.7));
          float alpha=clamp(.24+.43*rim+.32*veins+.29*skirt+.25*keyLight+.1*jet*skirt,.12,.91);
          gl_FragColor = vec4(c, alpha*visibility);
        }`,
    });
    const bell = new THREE.Mesh(new THREE.SphereGeometry(1, halo ? 128 : 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.64), bellMat);
    bell.scale.set(1, 0.78, 1);
    bell.renderOrder = 4;
    group.add(bell);
    /* organs inside the glass: four gonad lanterns + a frilled oral-arm heart */
    const core = new THREE.Group();
    const coreMat = new THREE.MeshBasicMaterial({
      color: cB, transparent: true, opacity: 0.38,
      blending: THREE.AdditiveBlending, depthWrite: false });
    const pearls = new THREE.InstancedMesh(new THREE.SphereGeometry(1,12,9),coreMat,5);
    const bead = new THREE.Object3D();
    for(let i=0;i<5;i++){
      const angle=i*1.570796+.4;
      if(i===4){
        bead.position.set(0,.02,0);bead.scale.set(.29,.34,.29);
      } else {
        bead.position.set(Math.cos(angle)*.42,.34,Math.sin(angle)*.42);
        bead.scale.set(.17,.095,.17);
      }
      bead.updateMatrix();pearls.setMatrixAt(i,bead.matrix);
    }
    core.add(pearls);
    core.renderOrder = 3;
    group.add(core);
    // The oral arms are folded, translucent sheets, separate from the
    // hair-fine fishing tentacles. Each has its own travelling wave.
    const arms = [];
    const trail = createTrail(THREE);
    if (halo || scale >= .55) {
      const geometry = new THREE.PlaneGeometry(1,1,halo ? 12 : 5,halo ? 94 : 48);
      for(let arm=0;arm<(halo?6:3);arm++){
        const mat=new THREE.ShaderMaterial({
          side:THREE.DoubleSide,transparent:true,depthWrite:false,
          uniforms:{visibility,uAnswerAge,clock:{value:0},angle:{value:arm*2.4},energy:{value:0},heat:{value:halo?1:0},
            uSwim:swim.phase,uAmp:swim.amp,uDrag:swim.drag,uTrail:{value:trail.knots}},
          vertexShader:`uniform float clock, angle, energy; uniform float uSwim,uAmp; uniform vec3 uDrag; uniform vec3 uTrail[4]; varying vec2 v; varying float s;
          ${JSTROKE_GLSL}
          ${TRAIL_GLSL}
          void main(){
            v=uv; float y=1.-uv.y; float x=uv.x*2.-1.;
            float a=angle+1.2*sin(y*4.-clock*.65+angle)+y*3.;
            float fold=sin(y*57.+angle*3.-clock*2.+x*3.);
            float width=(.092+.065*sin(y*3.14))*(1.-pow(y,3.));
            float r=(.24+.15*sin(angle+y*9.+clock)+x*width*(1.+.43*fold))*(1.-.26*uAmp*jstroke(uSwim-.5));
            s=fold;
            vec3 pt=vec3(cos(a)*r, -.06-y*(2.38+.53*cos(angle)+energy*.26)+abs(x)*fold*.062, sin(a)*r);
            pt.xz+=vec2(.30*sin(6.*y-clock*.8)+.51*y,.27*cos(y*8.-clock*.6))*y;
            /* soft sheets trail the wake and ripple back along it after each stroke */
            pt+=uDrag*pow(y,1.4)*(1.+.25*sin(y*7.-uSwim*1.0));
            /* a turn runs down the sheet: the far end still holds its old heading */
            pt+=trailAt(y)*2.5;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
          }`,
          fragmentShader:`varying vec2 v;varying float s;uniform float heat,visibility;
          ${ANSWER_GLSL}
          void main(){
            float hem=pow(abs(v.x*2.-1.),5.);
            vec3 base=mix(vec3(.24,.72,.91),vec3(1.,.29,.16),heat);
            vec3 col=mix(base,vec3(1.,.86,.65),.24+s*.2+hem*.4);
            col+=vec3(.36,1.35,1.12)*downStrand(1.-v.y)*(.62+1.2*hem+.26*s);
            gl_FragColor=vec4(col,visibility*(.21+hem*.39+.08*s)*smoothstep(.0,.4,v.y));
          }`});
        const armMesh=new THREE.Mesh(geometry,mat);
        armMesh.frustumCulled=false;
        group.add(armMesh);arms.push(mat);
      }
    }
    // One indexed line mesh per animal, with the travelling impulse evaluated
    // on the GPU. Position stores distance, angle and an individual phase.
    const filaments=new THREE.BufferGeometry(), coords=[], indices=[];
    for(let strand=0;strand<strands;strand++){
      for(let k=0;k<TPTS;k++){
        const n=strand*TPTS+k;
        coords.push(k/(TPTS-1),strand/strands*6.283185,strand*.71);
        if(k)indices.push(n-1,n);
      }
    }
    filaments.setAttribute("position",new THREE.Float32BufferAttribute(coords,3));
    filaments.setIndex(indices);
    const threads=new THREE.LineSegments(filaments,new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{visibility,uAnswerAge,uPercussion:percussion,tint:{value:new THREE.Color(cA)},clock:bellMat.uniforms.uTime,
        energy:bellMat.uniforms.uLevel,heat:bellMat.uniforms.uWarm,uSwim:swim.phase,uAmp:swim.amp,uDrag:swim.drag,uTrail:{value:trail.knots}},
      vertexShader:`uniform vec2 uPercussion;uniform float clock,energy;uniform float uSwim,uAmp;uniform vec3 uDrag;uniform vec3 uTrail[4];varying float f,spark;
        ${JSTROKE_GLSL}
        ${TRAIL_GLSL}
        void main(){
          f=position.x;float a=position.y;
          float len=2.9+.74*sin(a*7.)+.23*cos(a*3.);
          float rimS=jstroke(uSwim-.9)*uAmp;     /* roots ride the closing rim */
          float r=(.72*(1.-.38*f)+.17*sin(f*3.14))*(1.+energy*.14)*(1.-.3*rimS*(1.-f*.6));
          float bend=.14*f*sin(clock*2.3+f*5.+a*3.);
          vec3 p=vec3(cos(a)*r+.52*f*f+.31*f*sin(f*5.6-clock*.8)+bend,
            -.12-f*len*(1.+energy*.09)+sin(f*3.14)*.1,
            sin(a)*r+1.04*f*f+.22*f*cos(clock*1.6+f*5.+a*2.));
          p+=uDrag*pow(f,1.6)*(1.+.3*sin(f*6.-uSwim+a*2.));   /* hydrodynamic lag: tips trail the motion */
          p+=trailAt(f)*(len+.12);   /* the thread hangs on its old course while the bell turns */
          p.y+=rimS*.35*f;
          spark=pow(.5+.5*cos(13.*f-clock*2.9+position.z),15.)*(1.+.8*uAmp*jstroke(uSwim-.6));
          float arrival=1.-pow(uPercussion.x,.44);
          spark+=1.42*exp(-abs(arrival-f)*16.)*smoothstep(.015,.12,uPercussion.x);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:` ${ANSWER_GLSL}
        uniform float visibility,energy,heat;uniform vec3 tint;varying float f,spark;
        void main(){
          vec3 color=mix(tint,vec3(1.,.74,.49),spark*.7);
          color+=vec3(.56,2.5,2.06)*downStrand(f)*(1.+.48*spark);
          gl_FragColor=vec4(color,visibility*(.17+.17*heat+spark*(.28+energy*.45))*(1.-smoothstep(.78,1.,f)));
        }`
    }));
    threads.frustumCulled=false; group.add(threads);
    group.scale.setScalar(scale);
    scene.add(group);
    const parts = { group, bell, bellMat, threads, core, coreMat, arms, swim, trail,
      drag: new THREE.Vector3() };
    return {
      group, bell,
      get pickable() { return visibility.value > .25; },
      tint(tone, warmth) {
        setTint(parts, tone, halo);
        if (warmth !== undefined) bellMat.uniforms.uWarm.value = warmth;
      },
      resetMotion() { uAnswerAge.value = 5; trail.reset(); parts.drag.set(0,0,0); },
      hide() { trail.reset(); },
      fade(opacity) {
        visibility.value = opacity;
        coreMat.opacity *= opacity;
      },
      animate(t, dt, pose, music, light) {
        const { pressure, ripple, ready, reduced } = light;
        bellMat.uniforms.uCarry.value=light.carrying??0;
        const slowLevel=(music.drives?.['jellyfish.slowLevel']?.value??0);
        uAnswerAge.value = reduced ? 5 : pose.age;
        const key=bellMat.uniforms.uKey.value, spill=bellMat.uniforms.uSpill.value;
        if(light.incident)light.incident(group.position,key,spill);
        else {key.set(0,0,0);spill.set(0,0,0);}
        const probe=bellMat.uniforms.uGarden.value;
        if(light.illuminate)light.illuminate(group.position,probe);
        else probe.set(0,0,0,0);
        bellMat.uniforms.uSong.value.set((music.drives?.['jellyfish.bellBeat']?.value??0),reduced?0:(music.drives?.['jellyfish.songTexture']?.value??0));
        percussion.value.set(pressure,(music.drives?.['jellyfish.bellSwell']?.value??0));
        const level = ready ? .78 : .18 + slowLevel*.32 + pressure*.32 + pose.glow*.26;
        animateBell(parts, t, dt, reduced ? 0 : ripple*.038, level, reduced, pose, reduced ? 0 : (light.soloOpening??0)*SOLO_OPENING);
      }
    };
  }

  function setTint(j, tone, halo) {
    tintVec.setHex(tone);
    // Preserve the bell's internal light and use true separate hues on its strands.
    j.bellMat.uniforms.uTint.value.set(.43 + tintVec.r * .58, .43 + tintVec.g * .58, .54 + tintVec.b * .46);
    j.threads.material.uniforms.tint.value.setHex(halo ? 0xffab82 : tone);
    if (j.coreMat) j.coreMat.color.setHex(tone);
  }

  const swimQ = new THREE.Quaternion(), swimV = new THREE.Vector3();
  /* swim = { phase (radians), amp 0..1, vx, vy, vz (velocity through the water) }:
     drives the stroke in every shader of the animal and the lagging wake */
  function animateBell(j, t, dt, pulse, level, reduced, swim, opening) {
    for(const mat of j.arms){mat.uniforms.clock.value=reduced?0:t; mat.uniforms.energy.value=level;}
    j.bell.scale.set(1 + pulse + opening, .78 * (1 - pulse * .7), 1 + pulse + opening);
    const live = !!swim && !reduced;
    const stroke = live ? jellyStroke(swim.phase - .45) * swim.amp : 0;
    j.trail.step(j.group.quaternion, dt, live);
    j.swim.phase.value = live ? swim.phase : 0;
    j.swim.amp.value = live ? swim.amp : 0;
    if (live) {
      /* water-relative velocity into body space; the wake trails behind it with lag */
      swimV.set(swim.vx, swim.vy, swim.vz).applyQuaternion(swimQ.copy(j.group.quaternion).invert());
      swimV.multiplyScalar(-.42 / j.group.scale.x);
      if (swimV.lengthSq() > 1.1) swimV.setLength(1.05);
      j.drag.lerp(swimV, 1 - Math.exp(-dt * 1.9));
    } else if (j.drag.lengthSq() > 1e-6) j.drag.multiplyScalar(Math.exp(-dt * 3));
    else j.drag.set(0, 0, 0);
    j.swim.drag.value.copy(j.drag);
    if (j.core) {
      const cs = 1 + pulse * 1.6;
      j.core.scale.set(cs, 1 - pulse * .9, cs);
      j.core.position.copy(j.drag).multiplyScalar(.1);   /* organs hang back in the flow */
      j.coreMat.opacity = .055 + Math.min(.14, level * .14) + .1 * stroke;
    }
    j.bellMat.uniforms.uLevel.value = level;
    j.bellMat.uniforms.uTime.value = reduced ? 0 : t;
  }

  return makeJelly;
}
