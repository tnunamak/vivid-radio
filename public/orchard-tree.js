// A crown has one pendant sun and a second, dormant calyx. The same
// attachment points drive wood, light, gliders and the pilot's contact hull.
window.orchardTree = function(T, random, form) {
  const V=T.Vector3, tau=2*Math.PI;
  const pos=[],norm=[],ink=[],indices=[],tips=[],hull=[];
  const up=new V(0,1,0), side=new V(0,0,1);
  function vertex(p,n,kind,u,v,s){
    pos.push(p.x,p.y,p.z); norm.push(n.x,n.y,n.z); ink.push(kind,u,v,s);
  }
  function quad(a,b,c,d){indices.push(a,b,c,a,c,d);}
  const radial=(a,r,y)=>new V(Math.cos(a)*r,y,Math.sin(a)*r);
  // Parallel transport keeps the gold grain continuous around bends.
  function wood(points,radius,end,kind=0,sides=6,steps=9){
    const path=new T.CatmullRomCurve3(points), root=random();
    let x=side.clone();
    for(let i=0;i<=steps;i++){
      const f=i/steps,p=path.getPoint(f),t=path.getTangent(f);
      if(Math.abs(x.dot(t))>.98)x.copy(up);
      x.addScaledVector(t,-x.dot(t)).normalize();
      const y=new V().crossVectors(t,x);
      const r=end+(radius-end)*Math.pow(1-f,1.45);
      if(kind===0 && r>.4)hull.push([p,r]);
      const j=pos.length/3;
      for(let k=0;k<sides;k++){
        const a=k*tau/sides+.6*f;
        const n=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a));
        vertex(p.clone().addScaledVector(n,r*(1+.13*Math.sin(5*a+3*f))),n,kind,k/sides,f,root);
        if(i){const b=j+k,c=j+(k+1)%sides;quad(b-sides,c-sides,c,b);}
      }
    }
  }
  const foot=new V(-2,-14,0),fork=new V(.2,3,0);
  const bend=form===1?-4:form===2?3:-2;
  wood([foot,new V(1,-9,1),new V(bend,-2,0),fork,new V(2,7,0)],2.9,.4,0,13,22);
  for(let i=0;i<12;i++){
    const a=i*2.4;
    wood([new V(bend,-2,0),radial(a,2,-8),radial(a,4+random()*3,-13),radial(a+.5,2+random()*3,-16-random()*9)],.9,.015,0,5,10);
  }
  const sun=new V(10,.3,0), bud=new V(3.1,-2,4.3);
  const top=new V(10,6.3,0);
  wood([new V(bend,-2,0),new V(3,1,0),new V(6,5.2,-.5),top,new V(12,7.8,0)],1.4,.06,0,10,15);
  wood([new V(bend,-2,0),new V(.8,-4,3),bud],.72,.1);
  for(let i=0;i<9;i++){
    const a=tau*i/9;
    wood([top,sun.clone().add(radial(a-.6,.4,3.8)),sun.clone().add(radial(a,2.15,1.65)),sun.clone().add(radial(a+.55,2.4,-.5-random()))],.115,.012,1,4,9);
    wood([bud,bud.clone().add(radial(a,1.12,.53)),bud.clone().add(radial(a+.2,.94,1.6))],.135,.01,1,4,5);
  }
  for(let i=0;i<10;i++){
    const a=i*2.4, r=6+random()*7, h=5+random()*4+(form===1?i*.95:form===2?-2:0);
    const tip=radial(a,r,h), mid=radial(a-.38,r*.57,h-2.1);
    wood([new V(bend*.42,i*.64-1,0),radial(a-.7,3,3+i*.31),mid,tip],1-i*.045,.065,0,7,10);
    for(let k=0;k<4;k++){
      const end=tip.clone().add(radial(a+(k-1.5)*.96,2+random()*3,1+random()*2.7));
      wood([mid,tip.clone().lerp(mid,.25),end],.29,.014,0,4,5);
      tips.push(end);
    }
    if(i%2===0)wood([tip,tip.clone().add(new V(.4,-3,0)),tip.clone().add(new V(-.4,-5-random()*9,.5))],.061,.008,1,3,6);
  }
  // The most distant trees retain their silhouette and the main fruit.
  function orb(c,r,kind,seg){
    const geo=new T.SphereGeometry(r,seg,Math.ceil(seg*.65)),base=pos.length/3;
    for(let i=0;i<geo.attributes.position.count;i++){
      const p=new V().fromBufferAttribute(geo.attributes.position,i);
      vertex(p.clone().add(c),p.normalize(),kind,0,0,0);
    }
    for(const idx of geo.index.array)indices.push(base+idx);
    geo.dispose();
  }
  orb(sun,1.86,3,28);orb(bud.clone().add(new V(0,.92,0)),.71,4,12);
  // Each spray is a sheaf of folded, pointed lacquer leaves.
  function leaf(c,a,len,w,h,tone){
    const base=pos.length/3, n=radial(a,-h/len,1).normalize();
    const dir=radial(a,len,h),cross=radial(a+1.57,w,0);
    vertex(c,n,2,0,0,tone);
    vertex(c.clone().addScaledVector(dir,.52).add(cross),n,2,1,.52,tone);
    vertex(c.clone().add(dir),n,2,0,1,tone);
    vertex(c.clone().addScaledVector(dir,.52).sub(cross),n,2,-1,.52,tone);
    vertex(c.clone().addScaledVector(dir,.46).addScaledVector(up,.26*w),n,2,0,.46,tone);
    for(let j=0;j<4;j++)indices.push(base+j,base+(j+1)%4,base+4);
  }
  const cuts=[];
  for(let layer=0;layer<3;layer++){
    for(const tip of tips){
      for(let j=0;j<[6,10,16][layer];j++){
        const a=j*2.4+random(),c=tip.clone().add(radial(a,random()*1.2,random()-.6));
        leaf(c,a,(1.2+random()*2.8)*(layer===0?1.2:.85),.15+random()*.54,random()*2.6-.62,random());
      }
      if(layer>0){
        const d=2+random()*8;
        for(let j=0;j<7;j++){
          const c=tip.clone().add(new V(.32*Math.sin(j*.72),-j*d/7,0));
          leaf(c,random()*tau,.46,.105,-d*.19,random());
        }
      }
    }
    cuts.push(indices.length);
  }
  const geometry=new T.BufferGeometry();
  for(const [key,array,size] of [['position',pos,3],['normal',norm,3],['ink',ink,4]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(array,size));
  geometry.setIndex(indices);
  const levels=cuts.map(count=>{
    const g=new T.BufferGeometry();
    for(const [k,a] of Object.entries(geometry.attributes))g.setAttribute(k,a);
    g.setIndex(geometry.index);g.setDrawRange(0,count);g.computeBoundingSphere();return g;
  });
  return {levels,sun,bud:bud.add(new V(0,.92,0)),hull};
};

window.orchardBark = function(T,clock,sap){
  return new T.ShaderMaterial({
    side:T.DoubleSide, uniforms:{clock,sap},
    vertexShader:`
    attribute vec4 ink;
    uniform vec4 clock,sap;
    varying vec4 mark;
    varying vec3 p,n,eye;
    void main(){
      mark=ink;p=position;n=normal;
      if(ink.x==2.){
        float wave=sin(position.x*.42+position.z*.27+clock.x*1.23);
        p.xz+=vec2(.38,.21)*ink.z*wave*(.52+clock.y);
        p.y+=ink.z*(.17*wave+.12*sin(clock.x*2.8+ink.w*18.)+.44*clock.z);
      }
      if(ink.x==3.)p+=vec3(sap.x*.32,sap.x,sap.x*.18);
      if(ink.x==4.)p-=normal*.46*(1.-sap.y);
      eye=(modelViewMatrix*vec4(p,1.)).xyz;
      gl_Position=projectionMatrix*vec4(eye,1.);
    }`,
    fragmentShader:`
    uniform mat3 normalMatrix;
    uniform vec4 clock,sap;
    varying vec4 mark;
    varying vec3 p,n,eye;
    float vein(vec3 v){
      return sin(v.x*4.+sin(v.z*6.+v.y*2.))+sin(v.z*8.+sin(v.x*3.-v.y*6.));
    }
    void main(){
      float d=length(eye);
      float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      if(min(smoothstep(1.7,5.,d),1.-smoothstep(83.,110.,d))<noise)discard;
      vec3 N=normalize(n),L=vec3(10.,.3,0.)+sap.x*vec3(.32,1.,.18)-p;
      vec3 V=normalize(-eye);
      float rim=pow(1.-abs(dot(normalize(normalMatrix*N),V)),3.);
      float beam=max(.0,dot(N,normalize(L)));
      float warm=(.2+beam)*sap.z/(1.+.055*dot(L,L));
      vec3 amber=vec3(1.,.41,.08), ice=vec3(.085,.52,.51);
      float sky=clamp(dot(N,vec3(-.45,.8,-.3))*.5+.5,0.,1.);
      float wave=sin(.65*p.y+.28*p.z-clock.x*.85);
      vec3 c;
      if(mark.x<1.5){
        float grain=mark.y*58.+sin(p.y*.9+mark.w*12.)*.76+sin(2.1*p.y)*.1;
        float fil=pow(.5+.5*cos(grain),15.);
        c=vec3(.012,.013,.042)+vec3(.071,.098,.135)*sky*sky*(.75+.25*sin(grain*3.));
        c+=ice*(rim*.22+fil*.07)*sky;
        c+=amber*(warm*(.72+fil)+fil*pow(max(0.,wave),6.)*(.11+.3*clock.y));
        if(mark.x>.5)c+=amber*(.19+sky*.35+rim*.44);
      }else if(mark.x<2.5){
        float rib=1.-smoothstep(.0,.072,abs(mark.y));
        float edge=smoothstep(.62,.96,abs(mark.y)+abs(mark.z-.5)*1.8);
        float hue=smoothstep(.25,.93,mark.w+.17*wave);
        vec3 leaf=mix(vec3(.015,.155,.20),vec3(.19,.78,.67),hue);
        leaf=mix(leaf,vec3(.95,.41,.115),smoothstep(.62,.97,mark.w+sap.w*.47));
        float veinlets=.86+.14*cos(mark.z*83.-abs(mark.y)*9.);
        c=leaf*(.2+.84*mark.z)*(.5+.52*sky)*veinlets;
        c+=amber*(warm+rib*.15+edge*.16)+leaf*rim*.32;
        c+=vec3(1.,.75,.28)*pow(mark.z,8.)*(.33+.5*clock.w+.4*clock.z);
      }else{
        float strength=mark.x>3.5?sap.y:sap.z;
        float f=vein(N*1.8+clock.x*.14);
        float curl=vein(N*4.1+vec3(.23*f,clock.x*.14,.15*f));
        vec3 core=mix(vec3(1.,.22,.025),vec3(1.34,1.06,.47),.54+.21*f+.105*curl);
        c=mix(vec3(.09,.055,.09)+ice*rim*.47,core+rim*vec3(.9,.93,.67),strength);
      }
      vec3 haze=mix(vec3(.045,.059,.145),vec3(.18,.355,.395),smoothstep(-.55,.55,eye.y/d));
      gl_FragColor=vec4(mix(c,haze,.88*smoothstep(8.,101.,d)),1.);
    }`
  });
};
