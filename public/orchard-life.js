// One flight cycle. The abdomen fills at the pendant, empties at the bud.
// Phases are absolute so an offscreen delivery doesn't depend on frame rate.
window.orchardTrip=function(phase){
  const s=(a,b)=>{const x=Math.max(0,Math.min(1,(phase-a)/(b-a)));return x*x*(3-2*x);};
  return {along:s(.11,.48)-s(.61,.98),load:s(.01,.12)-s(.48,.6),transfer:s(.49,.63)};
};

window.orchardLife=function(T,scene,clock){
  const geo=new T.InstancedBufferGeometry(),v=[],index=[];
  for(const sign of [-1,1]){
    const base=v.length/3;
    for(let i=0;i<=14;i++){
      const x=i/14;
      for(let j=0;j<=6;j++){
        v.push(sign*x,j/6,0);
        if(i*j){const n=base+i*7+j;index.push(n-8,n-7,n,n-8,n,n-1);}
      }
    }
    const b=v.length/3;
    for(let i=0;i<=10;i++){
      v.push(sign*i/10,0,1,sign*i/10,1,1);
      if(i){const n=b+i*2;index.push(n-2,n-1,n,n,n-1,n+1);}
    }
  }
  const belly=new T.SphereGeometry(1,10,7),base=v.length/3;
  for(let i=0;i<belly.attributes.position.count;i++)v.push(belly.attributes.position.getX(i),belly.attributes.position.getY(i),3+belly.attributes.position.getZ(i));
  for(const n of belly.index.array)index.push(n+base);
  belly.dispose();
  geo.setIndex(index);geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
  function attribute(name){
    const a=new T.InstancedBufferAttribute(new Float32Array(160*4),4);
    geo.setAttribute(name,a);return a;
  }
  const pose=attribute('pose'),heading=attribute('heading');
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:{clock},side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 pose,heading;
      uniform vec4 clock;
      varying vec3 mark;
      varying float fill,depth;
      void main(){
        vec3 F=normalize(heading.xyz),R=normalize(cross(F,vec3(.001,1.,.0))),U=cross(R,F);
        float x=abs(position.x), y=position.y;
        float phase=clock.x*5.2+float(gl_InstanceID)*3.731;
        float beat=sin(phase-1.7*x);
        float wing=x*(.34+.34*beat+.08*clock.y);
        vec3 p=R*position.x*.48+U*wing+F*(.14-.28*x-y*(.045+.32*sin(pow(x,.76)*3.14159)));
        if(position.z==1.)p=R*(sign(position.x)*(.03+.065*x+.026*sin(phase-5.*x))+.025*(y-.5))+U*(.07*sin(phase-5.*x)*x)+F*(-.08-x*.64);
        if(position.z>1.)p=R*position.x*.064+U*y*.063+F*((position.z-3.)*.17+.022);
        vec4 w=viewMatrix*vec4(pose.xyz+p*pose.w,1.);
        mark=position;fill=heading.w;depth=-w.z;
        gl_Position=projectionMatrix*w;
      }`,
    fragmentShader:`
      varying vec3 mark;
      varying float fill,depth;
      void main(){
        float x=abs(mark.x),y=mark.y;
        float veins=pow(.5+.5*cos(35.*x+3.*y),10.);
        float edge=smoothstep(.3,.5,abs(y-.5));
        vec3 c=mix(vec3(.01,.10,.2),vec3(.18,1.,.86),.15+.38*veins+.7*edge);
        c=mix(c,vec3(.94,.44,.24),smoothstep(.74,1.,x));
        if(mark.z>.9)c=vec3(.42,.87,.86);
        if(mark.z>1.5)c=mix(vec3(.38,.54,.63),vec3(1.6,.84,.16),fill);
        gl_FragColor=vec4(c,.92*smoothstep(.6,2.,depth)*(1.-smoothstep(24.,51.,depth)));
      }`
  }));
  mesh.name='couriers';mesh.frustumCulled=false;scene.add(mesh);
  const p=new T.Vector3(),q=new T.Vector3();
  function sample(out,a,b,u,k){
    const d=window.orchardTrip(u).along;
    out.lerpVectors(a,b,d);
    const angle=u*Math.PI*2;
    out.x+=Math.cos(angle)*1.72;
    out.y+=Math.sin(angle*2+k)*.61-2.2*Math.sin(angle);
    out.z+=Math.sin(angle)*(2.6+.5*Math.sin(k))+Math.cos(k+angle)*.68;
  }
  let count=0;
  return {
    visit(a,b,phase,size){
      if(count>=160)return;
      const u=phase%1;
      sample(p,a,b,u,count*.78);sample(q,a,b,(u+.001)%1,count*.78);
      q.sub(p).normalize();
      pose.setXYZW(count,p.x,p.y,p.z,size);
      heading.setXYZW(count,q.x,q.y,q.z,window.orchardTrip(u).load);
      count++;
    },
    finish(){geo.instanceCount=count;pose.needsUpdate=heading.needsUpdate=true;count=0;}
  };
};
