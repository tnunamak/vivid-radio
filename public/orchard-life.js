// One flight cycle. The abdomen fills at the pendant, empties at the bud.
// Phases are absolute so an offscreen delivery doesn't depend on frame rate.
window.orchardTrip=function(phase){
  const s=(a,b)=>{const x=Math.max(0,Math.min(1,(phase-a)/(b-a)));return x*x*(3-2*x);};
  return {along:s(.11,.48)-s(.61,.98),load:s(.01,.12)-s(.48,.6),transfer:s(.49,.63)};
};

window.orchardLife=function(T,scene,clock){
  // One instanced draw. Geometry parts are tagged by position.z:
  // 0 wing grid, 1 tail ribbon, 8 antenna, ~3 jewel abdomen, ~6 head.
  const geo=new T.InstancedBufferGeometry(),v=[],index=[];
  for(const sign of [-1,1]){
    // Wing: dense grid so the vertex shader can sculpt camber, twist and
    // the scalloped trailing edge; x is span (0 root..1 tip), y is chord.
    let base=v.length/3;
    for(let i=0;i<=30;i++){
      const x=i/30;
      for(let j=0;j<=14;j++){
        v.push(sign*x,j/14,0);
        if(i*j){const n=base+i*15+j;index.push(n-16,n-15,n,n-16,n,n-1);}
      }
    }
    // Tail: long three-row ribbon (centre row gives it a raised vein).
    base=v.length/3;
    for(let i=0;i<=20;i++){
      const x=i/20;
      for(let j=0;j<=2;j++)v.push(sign*x,j/2,1);
      if(i){const n=base+i*3;index.push(n-3,n,n-2,n-2,n,n+1,n-2,n+1,n-1,n-1,n+1,n+2);}
    }
    // Antenna: thin two-row strip curling forward from the head.
    base=v.length/3;
    for(let i=0;i<=12;i++){
      const x=i/12;
      v.push(sign*x,0,8,sign*x,1,8);
      if(i){const n=base+i*2;index.push(n-2,n-1,n,n,n-1,n+1);}
    }
  }
  // Jewel abdomen (z centred on 3) and a small glossy head (z centred on 6).
  for(const [radius,centre,width,height] of [[1,3,20,14],[.5,6,14,10]]){
    const ball=new T.SphereGeometry(radius,width,height),base=v.length/3;
    for(let i=0;i<ball.attributes.position.count;i++)
      v.push(ball.attributes.position.getX(i),ball.attributes.position.getY(i),
             centre+ball.attributes.position.getZ(i));
    for(const n of ball.index.array)index.push(n+base);
    ball.dispose();
  }
  geo.setIndex(index);geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
  function attribute(name){
    const a=new T.InstancedBufferAttribute(new Float32Array(160*4),4);
    geo.setAttribute(name,a);return a;
  }
  const pose=attribute('pose'),heading=attribute('heading'),seed=attribute('seed');
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:{clock},side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 pose,heading,seed;
      uniform vec4 clock;
      varying vec3 mark;
      varying float fill,depth;
      void main(){
        vec3 F=normalize(heading.xyz),R=normalize(cross(F,vec3(.001,1.,.0))),U=cross(R,F);
        float x=abs(position.x),y=position.y,side=sign(position.x);
        float phase=clock.x*5.2+seed.x*3.731;
        vec3 p;
        if(position.z==0.){
          // Fluid flap: a beat travelling root-to-tip with a softer second
          // harmonic, span foreshortening as the wing rises, camber and a
          // trailing twist that lags the beat.
          float beat=sin(phase-2.1*x);
          float lift=pow(x,1.25)*(.44*beat+.07*sin(phase*2.-3.4*x+1.3))+.10*x*x*clock.y;
          float fold=1.-.17*x*(.5+.5*cos(phase-1.7*x));
          float chord=.07+.40*pow(sin(3.14159*pow(x,.72)),.75);
          float scallop=.05*(.5+.5*cos(x*37.7+1.2))*smoothstep(.2,1.,x)*pow(y,3.);
          float camber=sin(y*3.14159)*.055*(1.-.55*x)*(1.+.35*beat);
          float twist=y*x*.13*sin(phase-2.1*x-.9);
          p=R*side*x*.52*fold+U*(lift+camber+twist)
            +F*(.16-.30*x-y*chord+scallop+.03*sin(y*3.14159)*x);
        }else if(position.z==1.){
          // Long flowing tail: lateral and vertical waves travel down its
          // length, lagging the wingbeat, tapering to a point.
          float sway=sin(phase*.72-4.6*x+side*1.2);
          float width=(1.-.75*x)*.036;
          float ridge=(1.-abs(y-.5)*2.)*.014;
          p=R*(side*(.035+.10*x+.11*x*x*sway)+(y-.5)*2.*width)
            +U*(.02+.05*x+.17*x*x*sin(phase*.72-4.6*x-1.1)+ridge)
            +F*(-.10-.98*x-.12*x*x);
        }else if(position.z>7.5){
          p=R*(side*(.02+.17*x+.05*x*sin(phase*.9-3.*x))+(y-.5)*.009*(1.-x))
            +U*(.05+.15*x-.05*x*x+.03*x*sin(phase-4.*x))
            +F*(.22+.36*x);
        }else if(position.z>4.5){
          p=R*position.x*.09+U*y*.085+F*(.24+(position.z-6.)*.10);
        }else{
          // Abdomen swells gently as it fills with gold.
          float swell=.88+.30*heading.w;
          p=R*position.x*.070*swell+U*y*.068*swell+F*((position.z-3.)*.185+.01);
        }
        vec4 w=viewMatrix*vec4(pose.xyz+p*pose.w,1.);
        mark=position;fill=heading.w;depth=-w.z;
        gl_Position=projectionMatrix*w;
      }`,
    fragmentShader:`
      varying vec3 mark;
      varying float fill,depth;
      float spotDist(vec2 p,vec2 c,float r){return length((p-c)*vec2(1.,1.35))/r;}
      vec3 eyespot(vec3 c,vec2 p,vec2 centre,float r){
        float d=spotDist(p,centre,r);
        c=mix(c,vec3(1.05,.62,.18),(1.-smoothstep(.93,1.,d))*smoothstep(.80,.89,d));
        c=mix(c,vec3(.06,.85,.55),(1.-smoothstep(.74,.84,d)));
        c=mix(c,vec3(.55,.95,.85),(1.-smoothstep(.46,.58,d)));
        c=mix(c,vec3(.45,.30,.85),(1.-smoothstep(.34,.42,d))*.7);
        c=mix(c,vec3(.01,.05,.09),(1.-smoothstep(.22,.30,d)));
        float glint=exp(-pow(spotDist(p,centre+vec2(-.035,.05),r*.16),2.));
        return c+vec3(.9,.95,.9)*glint*(1.-smoothstep(.6,1.,d));
      }
      void main(){
        float x=abs(mark.x),y=mark.y;
        vec3 c;float alpha=.92;
        if(mark.z==0.){
          // Scalloped trailing edge and rounded tip, cut in alpha so the
          // silhouette stays silky at any flap angle.
          float edge=1.-.11*(.5+.5*cos(x*37.7+1.2))*smoothstep(.2,1.,x);
          edge*=1.-.45*smoothstep(.88,1.,x);
          alpha*=.90*smoothstep(0.,.04,edge-y)*smoothstep(0.,.025,y)
                 *smoothstep(0.,.03,x);
          // Opalescent silk: deep teal root to jade belly to violet tip,
          // with travelling sheen bands across the membrane.
          c=mix(vec3(.012,.09,.16),vec3(.02,.42,.44),smoothstep(0.,.65,x));
          c=mix(c,vec3(.10,.85,.62),.45*pow(sin(3.14159*y),2.)*(1.-.4*x));
          c=mix(c,vec3(.30,.16,.55),.38*smoothstep(.55,1.,x)*(.5+.5*sin(y*9.-x*14.)));
          c=mix(c,vec3(.95,.42,.22),.30*smoothstep(.80,1.,x)*smoothstep(.4,1.,y));
          c+=vec3(.10,.16,.14)*pow(.5+.5*sin((x*2.2-y*3.1)*12.566),6.);
          // Branching copper veins: five mains fanning from the root, four
          // finer secondaries splitting off mid-wing, faint cross-veins,
          // and a polished rim along both edges.
          float vein=0.;
          for(int k=0;k<5;k++){
            float fk=float(k)-2.;
            float yc=.5+fk*.17*pow(x,.85)+.03*sin(x*5.+fk*1.7);
            vein=max(vein,exp(-pow(abs(y-yc)/(.011+.010*x),2.))*smoothstep(.02,.12,x));
          }
          for(int k=0;k<4;k++){
            float fk=float(k)-1.5;
            float t=max(x-.35,0.)/.65;
            float yc=.5+fk*.17*pow(.35,.85)+fk*.13*pow(t,.8);
            vein=max(vein,.65*exp(-pow(abs(y-yc)/.008,2.))*smoothstep(.35,.5,x));
          }
          vein=max(vein,.32*pow(.5+.5*cos(x*90.+y*8.),24.)*smoothstep(.1,.4,x));
          vein=max(vein,exp(-pow(y/.028,2.)));
          vein=max(vein,.85*exp(-pow((edge-y)/.02,2.)));
          c=mix(c,vec3(.98,.55,.22),clamp(vein,0.,1.)*.85);
          c+=vec3(.35,.16,.03)*vein;
          // Opalescent jade eyespots with gold rims and dark pupils.
          c=eyespot(c,vec2(x,y),vec2(.70,.50),.155);
          c=eyespot(c,vec2(x,y),vec2(.44,.30),.10);
          c=eyespot(c,vec2(x,y),vec2(.87,.34),.082);
        }else if(mark.z==1.){
          float centre=1.-abs(y-.5)*2.;
          alpha*=.88*smoothstep(0.,.3,centre)*(1.-.72*x);
          c=mix(vec3(.03,.45,.46),vec3(.95,.50,.20),smoothstep(.25,1.,x));
          c+=vec3(.45,.24,.05)*pow(centre,6.);
          c+=vec3(.08,.14,.12)*pow(.5+.5*sin(x*40.-y*6.),4.);
        }else if(mark.z>7.5){
          alpha*=.9*(1.-.45*x);
          c=mix(vec3(.85,.45,.18),vec3(1.4,.85,.25),smoothstep(.85,1.,x));
        }else if(mark.z>4.5){
          c=mix(vec3(.02,.22,.20),vec3(.16,.75,.58),.5+.5*y);
          float eye=(1.-smoothstep(.07,.16,abs(abs(mark.x)-.24)))
                   *(1.-smoothstep(.08,.20,abs(y-.10)))*smoothstep(6.15,6.35,mark.z);
          c=mix(c,vec3(1.35,.78,.20),eye);
          alpha=.96;
        }else{
          // Jewel abdomen: translucent jade shell over liquid gold whose
          // level rises with fill, bright meniscus at the surface, fine
          // segmentation and sparkle in the gold.
          float level=mix(-1.15,1.15,fill);
          float liquid=1.-smoothstep(level-.06,level+.06,y);
          vec3 shell=mix(vec3(.05,.35,.30),vec3(.35,.95,.75),.5+.5*y);
          shell+=vec3(.04,.10,.08)*(.5+.5*sin(y*22.));
          float sparkle=pow(.5+.5*sin(mark.x*41.)*sin(y*37.+mark.z*13.),8.);
          vec3 gold=vec3(1.55,.80,.15)*(.82+.28*y)+vec3(.5,.32,.05)*sparkle;
          gold*= .92+.08*sin(y*26.);
          c=mix(shell,gold,liquid);
          float meniscus=exp(-pow(abs(y-level)/.05,2.))*smoothstep(0.,.08,fill)
                        *(1.-smoothstep(.92,1.,fill));
          c+=vec3(.9,.65,.25)*meniscus;
          alpha=.97;
        }
        alpha*=smoothstep(.6,2.,depth)*(1.-smoothstep(24.,51.,depth));
        if(alpha<.01)discard;
        gl_FragColor=vec4(c,alpha);
      }`
  }));
  mesh.name='couriers';mesh.frustumCulled=false;scene.add(mesh);
  const p=new T.Vector3(),q=new T.Vector3();
  function sample(out,a,b,u,k,motion){
    const d=window.orchardTrip(u).along;
    out.lerpVectors(a,b,d);
    const angle=u*Math.PI*2;
    const span=Math.sin(angle);
    // Excursions vanish at either dock. A spiral and a falling cascade
    // still collect and deliver at the same two points on the tree.
    if(motion==="orbit"){
      out.x+=span*3.3*Math.cos(2*angle+k*.2);
      out.y+=span*3.3*Math.sin(2*angle+k*.2);
    }else if(motion==="fall")out.y-=5.2*span*span;
    else if(motion==="scatter")out.x+=span*4.1*Math.cos(k);
    else if(motion==="stream")out.z+=span*3.8;
    else if(motion==="cluster")out.y+=span*1.6;
    out.x+=Math.cos(angle)*1.72;
    out.y+=Math.sin(angle*2+k)*.61-2.2*Math.sin(angle);
    out.z+=Math.sin(angle)*(2.6+.5*Math.sin(k))+Math.cos(k+angle)*.68;
  }
  let count=0;
  return {
    // key is a stable per-glider identity (any finite number): the flight
    // path and wingbeat derive from it alone, never from visit order, so a
    // glider keeps its path when the number of visitors changes.
    visit(a,b,phase,size,key=0,loaded=true,motion){
      if(count>=160)return;
      const k=(Number.isFinite(key)?key:0)*.78;
      const u=phase%1;
      sample(p,a,b,u,k,motion);sample(q,a,b,(u+.001)%1,k,motion);
      q.sub(p).normalize();
      pose.setXYZW(count,p.x,p.y,p.z,size);
      heading.setXYZW(count,q.x,q.y,q.z,loaded?window.orchardTrip(u).load:0);
      seed.setXYZW(count,k,0,0,0);
      count++;
    },
    finish(){geo.instanceCount=count;pose.needsUpdate=heading.needsUpdate=seed.needsUpdate=true;count=0;}
  };
};
