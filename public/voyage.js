/* The current carries the school down -Z. Keep the swimmers near the origin
   and move the reef past them. Each population costs one instanced draw. */
window.createVoyage = function (THREE, scene) {
  const uniforms = { clock: {value:0}, travel: {value:0}, song: {value:0}, surge: {value:0} };
  function population(count, columns, rows, shape, paint) {
    const grid = new THREE.PlaneGeometry(1, 1, columns, rows);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = grid.index;
    geo.attributes = grid.attributes;
    geo.instanceCount = count;
    geo.setAttribute('serial', new THREE.InstancedBufferAttribute(Float32Array.from({length:count}, (_,i)=>i),1));
    const material = new THREE.ShaderMaterial({
      uniforms, side:THREE.DoubleSide, transparent:true, depthWrite:false,
      vertexShader:`
        uniform float clock,travel,song,surge;
        attribute float serial;
        varying vec2 st;
        varying float fade,key,light;
        float hash(float n){return fract(sin(n*17.21+6.1)*439.3);}
        float bend(float z){return 3.2*(sin((travel-z)*.075)-sin(travel*.075));}
        void main(){
          st=uv; key=serial; light=0.;
          float u=uv.x*2.-1., v=uv.y, t=clock, i=serial;
          vec3 p;
          ${shape}
          vec4 eye=modelViewMatrix*vec4(p,1.);
          fade=smoothstep(1.,5.,-eye.z)*(1.-smoothstep(24.,61.,-eye.z))
              *smoothstep(-57.,-43.,p.z)*(1.-smoothstep(10.,16.,p.z));
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`
        varying vec2 st;
        varying float fade,key,light;
        uniform float clock,song,surge;
        const vec3 gold=vec3(1.45,.84,.39), ice=vec3(.35,1.15,1.18), ink=vec3(.014,.034,.105);
        void main(){
          float u=st.x*2.-1., v=st.y, a=abs(u), t=clock;
          vec3 col; float opacity=1.;
          ${paint}
          gl_FragColor=vec4(col,fade*opacity);
        }`
    });
    material.forceSinglePass=true;
    const mesh=new THREE.Mesh(geo,material);
    mesh.frustumCulled=false;
    mesh.renderOrder=-2;
    scene.add(mesh);
  }

  // Paired whalebone vaults. Each rib unfurls from the seabed and curls
  // inward at its tip. A wave of light climbs it as the school approaches.
  population(48, 8, 52, `
    float vault=floor(i/12.), rib=mod(floor(i*.5),6.), side=mod(i,2.)*2.-1.;
    float z=mod(travel+46.-vault*22.,88.)-58.-rib*1.25;
    float opening=exp(-.048*z*z);
    float angle=mix(-1.14,1.68+sin(vault*4.)*.33+.13*cos(rib),v);
    float tip=1.-smoothstep(.68,1.,v);
    float r=6.1+1.15*cos(vault*3.+rib*.54)+opening*1.6+u*(.035+.48*(1.-v)+.13*sin(v*16.+rib))*tip;
    float x=r*cos(angle)+1.18*sin(5.1*v)+.57*sin(11.*v+rib*.56)+1.75*(1.-tip);
    z+=2.4*sin(angle*2.+vault)+u*.23*tip;
    p=vec3(bend(z)+side*x,1.1+r*sin(angle)*1.32+.7*sin(rib*.77),z);
    light=opening+.22*surge;
    key=rib;
  `,`
    float vein=pow(.5+.5*cos(24.*u+sin(21.*v+key)),6.);
    float shine=pow(a,10.);
    float pearl=pow(.5+.5*sin(175.*v+key),12.)*smoothstep(.64,.9,a);
    float pulse=pow(.5+.5*cos(v*8.-t*1.6+key*.38),6.);
    col=mix(ink,vec3(.18,.18,.43),.45+.45*u)+vec3(.62,.74,1.28)*(.21*vein+.39*shine+.22*pulse)
        +gold*(pearl*.7+shine*(.2+light*.52)+pulse*light*.26);
    opacity=.73*smoothstep(0.,.08,1.-v)*smoothstep(0.,.19,v);
  `);

  // The luminous filaments trace a helical path between the vaults. Broad
  // transparent skirts around each thread scatter its light into the water.
  population(35, 2, 126, `
    float band=floor(i/7.), strand=mod(i,7.);
    float z=mod(travel+46.-band*22.,110.)-58.-v*22.;
    float angle=(band+v)*3.141593+strand*.085+.15*sin(t*.52+strand*.6+v*6.28);
    float r=5.15+.65*cos(v*6.28+strand*.31)+u*.34;
    p=vec3(bend(z)+r*cos(angle),1.65+r*sin(angle),z);
    key=strand; light=exp(-.022*z*z);
  `,`
    float strand=exp(-a*37.);
    float mist=exp(-a*3.4);
    float ripple=pow(.5+.5*cos(v*18.+key*.43+t*2.),5.);
    col=mix(vec3(.34,.42,1.),gold,ripple)+strand*.52;
    opacity=(strand*.72+mist*.24)*(.53+light*.44+song*.38)*sin(3.14159*v);
  `);

  // Anemone gardens lean in the slipstream, with luminous seed pods.
  population(320, 4, 18, `
    float clump=floor(i/10.), seed=hash(i), side=mod(clump,2.)*2.-1.;
    float z=mod(travel+66.-floor(clump*.5)*5.+seed*2.,80.)-57.;
    float h=1.4+hash(clump)*5.2;
    float sway=sin(t*.72+clump+v*3.)*.44+sin(t*1.13+i)*.15;
    float width=.012+(.056+seed*.17)*sin(v*3.14159)+.10*exp(-1200.*(v-.94)*(v-.94));
    float x=3.6+hash(clump+33.)*4.+(seed-.5)*5.*v+(sway+.5*surge)*v*v;
    z+=v*v*1.8;
    p=vec3(bend(z)+side*x+width*u,-4.9+v*h*(.62+.55*hash(i+11.)),z);
    key=hash(clump); light=seed;
  `,`
    float bud=exp(-490.*(v-.94)*(v-.94))*(1.-a*a);
    float veins=pow(.5+.5*cos(v*83.-a*7.),4.);
    vec3 tint=mix(ice,vec3(1.28,.32,.44),smoothstep(.38,.74,key));
    col=ink+tint*(.055+.27*v*v+.08*veins+.23*pow(a,6.))+gold*bud*(.75+.35*sin(t+light*33.)+song);
    opacity=.91*(1.-smoothstep(.92,1.,a));
  `);

  // Lanterns hang over the current like a constellation. The outer corona
  // is part of each camera-facing quad, so it needs no blur pass.
  population(156, 1, 1, `
    float seed=hash(i), side=mod(i,2.)*2.-1.;
    float z=mod(travel+46.-floor(i*.5)*1.13,88.)-58.;
    float theta=t*.72+seed*62.;
    float x=side*(3.85+hash(i+13.)*4.+.59*sin(theta));
    float y=-2.6+hash(i+44.)*10.+.5*cos(theta);
    vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
    vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
    p=vec3(bend(z)+x,y,z)+(right*u+up*(v*2.-1.))*(.35+seed*.78);
    light=.62+.28*sin(theta)+.26*song+.24*surge;
    key=seed;
  `,`
    float r=length(st*2.-1.);
    float glow=exp(-r*4.8);
    float heart=exp(-r*r*280.);
    col=mix(vec3(1.,.38,.19),vec3(.56,.48,1.),step(.68,key))+heart;
    opacity=(glow*.58+heart)*light;
  `);

  // Pelagic kites. The fin stroke travels from spine to wingtip. A narrow
  // extension of the very same surface forms the streaming whip tail.
  population(9, 32, 24, `
    float family=floor(i/3.), child=mod(i,3.);
    float phase=t*.24+family*2.094+child*.26;
    float z=mod(travel+42.-family*27.,81.)-57.-child*2.;
    float scale=child==0.?3.3:1.46;
    float a=abs(u), tail=max(0.,(v-.75)*4.);
    float span=1.-smoothstep(.47,.76,v);
    float x=u*(.012+span*(.38+.62*sin(min(1.,v*1.5)*3.14)));
    float y=.38*abs(x)*sin(t*1.9-2.9*a+family)+.14*(1.-a);
    y+=.28*x*cos(phase)+tail*.09*sin(t*2.-tail*5.);
    x+=tail*.1*cos(t*1.5-tail*5.);
    vec3 fin=vec3(x,y,v-.42+.46*a*span+tail*1.35)*scale;
    p=vec3(bend(z)+5.7*sin(phase)+(child==2.?-2.:child*2.),4.35+1.4*cos(phase*1.7)+child*.56,z)+fin;
    key=family; light=abs(x);
  `,`
    float veins=pow(.5+.5*cos(94.*a+v*14.),9.);
    float spine=exp(-a*13.);
    float rim=pow(a,12.)+exp(-v*45.);
    float dots=pow(.5+.5*cos(a*42.),6.)*exp(-abs(v-.26-.08*sin(8.*a))*78.);
    col=ink+vec3(.11,.18,.32)*(1.-a)+ice*(veins*.13+rim*.45+spine*.27)+gold*(dots+.24*rim+.17*spine);
    opacity=.95;
  `);

  // Hundreds of little outriders weave in crossing streams. As they catch
  // the lead, the stream forks around the bell and rejoins on the far side.
  population(308, 2, 9, `
    float shoal=floor(i/44.), seed=hash(i), lane=mod(shoal,2.)*2.-1.;
    float phase=t*.53+shoal*2.3+seed*.75;
    float z=mod(travel*.62+49.-shoal*12.+hash(i+22.)*9.,84.)-54.;
    float part=exp(-.057*z*z);
    float x=sin(phase)*5.6+lane*(1.35+part*2.7)+seed*2.-1.;
    float y=1.15+2.85*sin(phase*.81+shoal)+hash(i+9.)*1.6;
    float size=.10+seed*.18;
    float f=sin(t*9.+i)*.28;
    float w=.19*sin(pow(v,.72)*3.14)+.22*smoothstep(.81,1.,v);
    p=vec3(bend(z)+x+size*(.45-v)*cos(phase)*1.7,y+size*u*w,z+size*(f*v+.22*u+sin(phase)*v));
    light=seed; key=lane;
  `,`
    col=mix(vec3(.49,.65,1.),gold,step(0.,key))*(.33+.41*light+.23*sin(t*3.+light*80.)+.22*song)*(1.-u*.48);
    opacity=.83;
  `);

  return function update(t,level,pulse) {
    uniforms.clock.value=t;
    uniforms.travel.value=t*2.35;
    uniforms.song.value=level;
    uniforms.surge.value=pulse;
  };
};
