// A crown has one pendant sun and a second, dormant calyx. The same
// attachment points drive wood, light, gliders and the pilot's contact hull.
// Build-time occlusion: after the crown is grown, a bounded set of occluder
// spheres (thick wood, canopy clusters) is folded into a `shade` attribute:
// xyz points at the dominant occluder with length equal to how much of the
// sky it hides, w is how deeply the point sits under the canopy. The fragment
// turns that cone into key-light shadow at any light direction, so no new
// random draw, vertex or runtime pass is added.
window.orchardTree = function(T, random, form) {
  const V=T.Vector3, tau=2*Math.PI;
  const pos=[],norm=[],ink=[],indices=[],tips=[],hull=[];
  const spheres=[],owner=[],spans=[];let woods=0,current=-2;
  const up=new V(0,1,0), side=new V(0,0,1);
  function vertex(p,n,kind,u,v,s){
    pos.push(p.x,p.y,p.z); norm.push(n.x,n.y,n.z); ink.push(kind,u,v,s); owner.push(current);
  }
  function quad(a,b,c,d){indices.push(a,b,c,a,c,d);}
  const radial=(a,r,y)=>new V(Math.cos(a)*r,y,Math.sin(a)*r);
  // Parallel transport keeps the gold grain continuous around bends.
  function wood(points,radius,end,kind=0,sides=6,steps=9){
    const path=new T.CatmullRomCurve3(points), root=random();
    current=woods++;
    let x=side.clone();
    for(let i=0;i<=steps;i++){
      const f=i/steps,p=path.getPoint(f),t=path.getTangent(f);
      if(Math.abs(x.dot(t))>.98)x.copy(up);
      x.addScaledVector(t,-x.dot(t)).normalize();
      const y=new V().crossVectors(t,x);
      const r=end+(radius-end)*Math.pow(1-f,1.45);
      if(kind===0 && r>.4)hull.push([p,r]);
      if(r>=.1 && spheres.length<420)spheres.push([p.x,p.y,p.z,r,1,current]);
      const j=pos.length/3;
      for(let k=0;k<sides;k++){
        const a=k*tau/sides+.6*f;
        const n=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a));
        // Deep longitudinal ridges with narrow fissures, sampled at the
        // tube's own resolution. Hull (p,r), tips and vertex count unchanged.
        const phase=Math.max(2,Math.floor(sides/2))*a+root*tau+1.7*Math.sin(3*f+root*9);
        const ridge=Math.pow(.5+.5*Math.sin(phase),1.6);
        const fissure=Math.pow(.5-.5*Math.sin(phase),6);
        vertex(p.clone().addScaledVector(n,r*(1+.16*ridge-.15*fissure+.04*Math.sin(5*a+3*f))),n,kind,k/sides,f,root);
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
    // Joint repair: start each canopy branch on the trunk axis (piecewise
    // along foot->fork->crown) so its stub emerges through the trunk
    // surface instead of floating beside it; root/mid/tip are unchanged.
    const rootY=i*.64-1, root=new V(bend*.42,rootY,0);
    const axisX=rootY<3?bend+(.2-bend)*(rootY+2)/5:.2+1.8*(rootY-3)/4;
    wood([new V(axisX,rootY,0),root,radial(a-.7,3,3+i*.31),mid,tip],1-i*.045,.065,0,7,10);
    for(let k=0;k<4;k++){
      const end=tip.clone().add(radial(a+(k-1.5)*.96,2+random()*3,1+random()*2.7));
      // Embed the sub-branch start inside the parent at mid and keep its
      // radius below the parent's there, so the joint reads as grown wood.
      const dir=end.clone().sub(mid).normalize();
      wood([mid.clone().addScaledVector(dir,-.5),mid,tip.clone().lerp(mid,.25),end],.19,.014,0,4,5);
      tips.push(end);
    }
    if(i%2===0)wood([tip.clone().lerp(mid,.18),tip,tip.clone().add(new V(.4,-3,0)),tip.clone().add(new V(-.4,-5-random()*9,.5))],.061,.008,1,3,6);
  }
  // The most distant trees retain their silhouette and the main fruit.
  function orb(c,r,kind,seg){
    const geo=new T.SphereGeometry(r,seg,Math.ceil(seg*.65)),base=pos.length/3;
    current=-2;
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
    // A swept central rib. Twist changes both the outline and the
    // reflection along its length, including when viewed from below.
    const axis=radial(a,1,0), lateral=radial(a+Math.PI/2,1,0);
    const steps=len<1?3:6;
    const base=pos.length/3;
    // Shade a leaf at the middle of its rib, so leaves on one twig differ.
    const heart=c.clone().addScaledVector(axis,len*.55).addScaledVector(up,h*.5+len*.3);
    current=-1;spans.push([base,(steps+1)*3,heart.x,heart.y,heart.z]);
    for(let k=0;k<=steps;k++){
      const f=k/steps, arc=Math.sin(f*Math.PI), twist=(tone-.5)*f*2.6;
      const radius=w*(.008+Math.pow(arc,.69)*(1.2-.42*f));
      const rib=c.clone().addScaledVector(axis,len*(f+.09*arc))
        .addScaledVector(lateral,arc*len*.19*(tone-.5))
        .addScaledVector(up,h*f+len*(.42*arc-.32*f*f));
      const slope=h/len+.42*Math.PI*Math.cos(Math.PI*f)-.64*f;
      for(let j=-1;j<=1;j++){
        const q=rib.clone().addScaledVector(lateral,j*radius*Math.cos(twist))
          .addScaledVector(up,radius*(j*Math.sin(twist)-.44*j*j));
        const normal=up.clone().addScaledVector(axis,-slope).addScaledVector(lateral,.55*j-Math.sin(twist)).normalize();
        vertex(q,normal,2,j,f,tone);
        const z=base+k*3+j+1;
        if(k&&j>-1)quad(z-4,z-3,z,z-1);
      }
    }
  }
  const cuts=[];
  for(let layer=0;layer<3;layer++){
    for(const tip of tips){
      for(let j=0;j<[4,6,9][layer];j++){
        const a=j*2.4+random(),c=tip.clone().add(radial(a,random()*.14,random()*.12));
        leaf(c,a,(1.35+random()*2.5)*(layer===0?1.2:.81),.24+random()*.55,random()*2.2-.42,random());
      }
      if(layer>0){
        const d=2+random()*8;
        wood([tip,tip.clone().add(new V(.24,-d*.44,0)),tip.clone().add(new V(-.28,-d,0))],.038,.009,1,3,5);
        for(let j=0;j<7;j++){
          const c=tip.clone().add(new V(.32*Math.sin(j*.72),-j*d/7,0));
          leaf(c,random()*tau,.46,.105,-d*.19,random());
        }
      }
    }
    cuts.push(indices.length);
  }
  // One soft cluster of foliage per twig tip, partly transparent.
  for(const tip of tips)if(spheres.length<520)spheres.push([tip.x,tip.y+.3,tip.z,3,.4,-3]);
  const occ=new Float64Array(spheres.length*6);
  spheres.forEach((v,i)=>occ.set(v,i*6));
  const shade=new Float32Array(pos.length/3*4);
  // Share of light hidden by the occluders around a point whose surface
  // faces (nx,ny,nz); a leaf has no side, so it passes (0,0,0).
  function occlusion(i,x,y,z,nx,ny,nz,own,leaf){
    let sum=0,sky=0,dx=0,dy=0,dz=0;
    for(let q=0;q<occ.length;q+=6){
      if(occ[q+5]===own)continue;
      const ax=occ[q]-x,ay=occ[q+1]-y,az=occ[q+2]-z,d2=ax*ax+ay*ay+az*az;
      if(d2>121)continue;
      const d=Math.sqrt(d2),r=occ[q+3],w=occ[q+4];
      let solid;
      if(occ[q+5]===-3){
        // Inside a cluster the exposed side points away from its centre.
        solid=d<r?w*(.15+.4*(1-d/r)):w*Math.min(1,r*r/d2);
      }else{
        if(d<r*1.02)continue;
        solid=Math.min(1,r*r/d2)*w;
      }
      if(!leaf)solid*=Math.max(0,Math.min(1,(ax*nx+ay*ny+az*nz)/d*.7+.3));
      const inv=d>1e-4?1/d:0;
      sum+=solid;dx+=ax*inv*solid;dy+=ay*inv*solid;dz+=az*inv*solid;
      if(ay>0)sky+=solid*ay*inv;
    }
    const amount=1-Math.exp(-.9*sum),len=Math.hypot(dx,dy,dz)||1;
    shade[i*4]=dx/len*amount;shade[i*4+1]=dy/len*amount;shade[i*4+2]=dz/len*amount;
    shade[i*4+3]=1-Math.exp(-1.6*sky);
  }
  const inLeaf=new Uint8Array(pos.length/3);
  for(const [base,count,x,y,z] of spans){
    for(let k=0;k<count;k++)inLeaf[base+k]=1;
    occlusion(base,x,y,z,0,0,0,-1,true);
    for(let k=1;k<count;k++)for(let m=0;m<4;m++)shade[(base+k)*4+m]=shade[base*4+m];
  }
  for(let i=0;i<pos.length/3;i++)
    if(!inLeaf[i]&&owner[i]>=0)
      occlusion(i,pos[i*3],pos[i*3+1],pos[i*3+2],norm[i*3],norm[i*3+1],norm[i*3+2],owner[i],false);
  const geometry=new T.BufferGeometry();
  for(const [key,array,size] of [['position',pos,3],['normal',norm,3],['ink',ink,4],['shade',shade,4]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(array,size));
  geometry.setIndex(indices);
  // A sparse index buffer for the outer shell. Thin leaf strips have
  // little apparent curvature at that distance. Skip intermediate rows.
  const far=[];
  for(let i=0;i<cuts[0];){
    const first=indices[i];
    if(ink[first*4]===2){
      const rows=6;
      for(let a=0;a<rows;a+=3)for(let side=0;side<2;side++){
        const q=first+3*a+side;
        far.push(q,q+1,q+10,q,q+10,q+9);
      }
      i+=rows*12;
    }else{far.push(first,indices[i+1],indices[i+2]);i+=3;}
  }
  const levels=cuts.map((count,i)=>{
    const g=new T.BufferGeometry();
    for(const [k,a] of Object.entries(geometry.attributes))g.setAttribute(k,a);
    g.setIndex(i===0?far:geometry.index);g.setDrawRange(0,i===0?far.length:count);g.computeBoundingSphere();return g;
  });
  return {levels,sun,bud:bud.add(new V(0,.92,0)),hull};
};

window.orchardBark = function(T,clock,sap){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    // orchardKey: LOCAL unit direction toward the cool key. orchardMood:
    // key strength, shadow contrast, softness, fruit energy, each 0..1.
    // The caller may replace either uniform per crown.
    uniforms:{clock,sap,
      orchardKey:{value:new T.Vector3(-.45,.8,-.3).normalize()},
      orchardMood:{value:new T.Vector4(.5,.55,.5,.5)}},
    vertexShader:`
    attribute vec4 ink;
    attribute vec4 shade;
    uniform vec4 clock,sap; uniform vec3 departure;
    varying vec4 mark,occ;
    varying vec3 p,n,eye;
    void main(){
      mark=ink;occ=shade;p=position;n=normal;
      if(ink.x==2.){
        float wave=sin(position.x*.42+position.z*.27+clock.x*1.23);
        p.xz+=vec2(.38,.21)*ink.z*wave*(.52+clock.y);
        p.y+=ink.z*(.17*wave+.12*sin(clock.x*2.8+ink.w*18.)+.44*clock.z);
      }
      if(ink.x==3.)p+=departure;
      if(ink.x==4.)p-=normal*.46*(1.-sap.y);
      if(ink.x==3.)p-=normal*1.84*(1.-sap.z);
      eye=(modelViewMatrix*vec4(p,1.)).xyz;
      gl_Position=projectionMatrix*vec4(eye,1.);
    }`,
    fragmentShader:`
    uniform mat3 normalMatrix;
    uniform vec4 clock,sap,orchardMood; uniform vec3 departure,orchardKey;
    varying vec4 mark,occ;
    varying vec3 p,n,eye;
    float vein(vec3 v){
      return sin(v.x*4.+sin(v.z*6.+v.y*2.))+sin(v.z*8.+sin(v.x*3.-v.y*6.));
    }
    // Screen-space relief: tilt a view-space normal by the slope of a height.
    vec3 relief(vec3 nv,float h,float k){
      vec3 dpx=dFdx(eye),dpy=dFdy(eye);
      vec3 r1=cross(dpy,nv),r2=cross(nv,dpx);
      float det=dot(dpx,r1);
      vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
      return normalize(abs(det)*nv-k*g);
    }
    void main(){
      float d=length(eye);
      float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      if(min(smoothstep(2.4,6.,d),1.-smoothstep(83.,110.,d))<noise)discard;
      vec3 N=normalize(n),L=vec3(10.,.3,0.)+departure-p;
      vec3 V=normalize(-eye);
      float rim=pow(1.-abs(dot(normalize(normalMatrix*N),V)),3.);
      float beam=max(.0,dot(N,normalize(L)));
      float warm=(.2+beam)*sap.z/(1.+.055*dot(L,L));
      vec3 amber=vec3(1.,.41,.08), ice=vec3(.085,.52,.51);
      float sky=clamp(dot(N,vec3(-.45,.8,-.3))*.5+.5,0.,1.);
      float wave=sin(.65*p.y+.28*p.z-clock.x*.85);
      // An analytic soft umbra from the trunk across the back leaves.
      float along=clamp(dot(vec3(.2,3.,0.)-p,L)/max(.01,dot(L,L)),0.,1.);
      float shadow=smoothstep(.55,2.4,length(p+L*along-vec3(.2,3.,0.)));
      warm*=mix(1.,shadow,smoothstep(.02,.18,along));
      // Cool directional key, shaded by the occlusion baked into the mesh.
      // occ.xyz points at the dominant occluder, its length is how much sky
      // that hides, occ.w how far under the canopy this point sits.
      float kStrength=orchardMood.x*1.6, contrast=orchardMood.y, soft=orchardMood.z;
      float energy=.6+.9*orchardMood.w;
      float cover=length(occ.xyz); vec3 toCover=occ.xyz/max(cover,.001);
      vec3 K=normalize(orchardKey), Kv=normalize(normalMatrix*K);
      float shut=smoothstep(.1-.4*soft,.8,dot(toCover,K));
      float keyVis=1.-clamp(contrast*1.3,0.,1.)*cover*shut;
      // Ambient shade is gentler than the directional shadow.
      float ao=1.-.7*cover*(.4+.6*contrast);
      // The same cone shades the fruit's own light.
      float fruitVis=1.-clamp(contrast*1.3,0.,1.)*cover*smoothstep(.0,.7,dot(toCover,normalize(L)));
      float lamp=sap.z/(1.+.055*dot(L,L));
      warm*=energy*fruitVis;
      float reach=1.-smoothstep(24.,62.,d);
      vec3 keyTint=vec3(.40,.60,1.), Lv=normalize(normalMatrix*L);
      vec3 c;
      if(mark.x<1.5){
        float grain=mark.y*58.+sin(p.y*.9+mark.w*12.)*.76+sin(2.1*p.y)*.1;
        // Obsidian bark: lit ridge crests, near-black fissures between.
        float ridge=.5+.5*cos(grain*.5+sin(mark.z*9.+mark.w*20.)*.35);
        float crest=pow(ridge,3.), fissure=pow(1.-ridge,4.);
        float fil=pow(.5+.5*cos(grain),15.);
        // Fine gold seams: hairlines seated in the fissures, broken and
        // rejoining along the length rather than continuous stripes.
        float seam=pow(.5+.5*cos(grain+1.9),48.)
          *smoothstep(.15,.75,.5+.5*sin(mark.z*46.+mark.w*37.+sin(grain*.23)*2.));
        vec3 obsidian=mix(vec3(.004,.005,.016),vec3(.035,.045,.085),crest);
        c=obsidian*(.35+.85*sky*sky)+vec3(.05,.07,.11)*crest*sky;
        c*=1.-.55*fissure;
        // Cool key on the ridges: raking light carves the fissures, and
        // lacquer catches a tight highlight. Bark under the canopy and
        // behind the trunk stays in shadow.
        vec3 Nb=relief(normalize(normalMatrix*N),crest-.8*fissure,.16*reach);
        float wrap=.1+.5*soft;
        float lit=clamp((dot(Nb,Kv)+wrap)/(1.+wrap),0.,1.);
        float cavity=1.-fissure*(.55+.35*contrast)*(1.-.6*lit);
        float gloss=pow(clamp(dot(Nb,normalize(Kv+V)),0.,1.),28.);
        c*=ao;
        c+=keyTint*kStrength*keyVis*cavity*(lit*(.14+.62*crest)+gloss*(.25+.6*crest));
        c+=ice*(rim*(.10+.30*crest)+fil*.05)*sky;
        c+=amber*(warm*(.35+.65*crest+fil*.6)+fil*pow(max(0.,wave),6.)*(.08+.22*clock.y));
        c+=vec3(1.,.72,.25)*seam*(.25+.75*max(warm,rim*.6)+.35*clock.y);
        if(mark.x>.5)c+=amber*(.19+sky*.35+rim*.44);
      }else if(mark.x<2.5){
        float rib=1.-smoothstep(.0,.055,abs(mark.y));
        float edge=smoothstep(.76,.98,abs(mark.y));
        float hue=smoothstep(.25,.93,mark.w+.17*wave);
        vec3 leaf=mix(vec3(.015,.155,.20),vec3(.19,.78,.67),hue);
        leaf=mix(leaf,vec3(.95,.41,.115),smoothstep(.62,.97,mark.w+sap.w*.47));
        // Etched botanical detail in leaf-local coordinates (mark.y across
        // the blade, mark.z along it): diagonal secondaries sweeping from
        // rib to margin, fine tertiaries, paired marginal lines.
        float diag=abs(fract(mark.z*13.-abs(mark.y)*1.9+mark.w*3.)-.5);
        float secondary=(1.-smoothstep(.02,.09,diag))*(1.-abs(mark.y))*(1.-mark.z*.35);
        float tert=abs(fract(mark.z*41.+abs(mark.y)*7.)-.5);
        float tertiary=(1.-smoothstep(.03,.12,tert))*.5;
        float margin=(1.-smoothstep(.015,.05,abs(abs(mark.y)-.80)))
                    +(1.-smoothstep(.01,.04,abs(abs(mark.y)-.93)));
        float etch=clamp(rib+secondary*.8+tertiary*.35+margin*.55,0.,1.);
        // Opal body: milky iridescence shifting teal/violet/pearl with
        // rim and sky, over the preserved leaf hue and tip glow.
        vec3 opal=mix(vec3(.25,.85,.78),vec3(.62,.45,.95),
                      .5+.5*sin(mark.w*17.+rim*4.+wave*1.3));
        opal=mix(opal,vec3(.95,.92,.82),pow(rim,2.)*.55);
        vec3 body=mix(leaf,opal,.28+.38*rim+.18*sky);
        c=body*(.2+.84*mark.z)*(.5+.52*sky);
        c*=1.-.28*etch;
        // The leaf is thin: a facing cool key lights the near side, light
        // arriving from behind passes through in green and gold, and a leaf
        // deep in the crown keeps less of both.
        float side=gl_FrontFacing?1.:-1.;
        vec3 Nl=relief(side*normalize(normalMatrix*N),etch*.6,.09*reach);
        float wrapL=.25+.5*soft;
        float litL=clamp((dot(Nl,Kv)+wrapL)/(1.+wrapL),0.,1.);
        float thin=(.6+.4*edge)*(1.-.35*rib);
        float shelter=1.-.5*occ.w;
        float through=pow(clamp(dot(V,-normalize(Kv+.3*Nl)),0.,1.),2.4);
        float gold=pow(clamp(dot(V,-Lv),0.,1.),2.)*lamp*fruitVis*energy;
        c*=ao*(.62+.38*keyVis)*(1.-.28*occ.w);
        c+=keyTint*body*kStrength*keyVis*litL*.9*shelter;
        c+=mix(vec3(.2,.9,.75),vec3(.65,1.,.45),hue)*through*thin*kStrength*keyVis*shelter*1.5;
        c+=mix(vec3(1.,.62,.15),vec3(1.,.88,.45),hue)*gold*thin*1.6;
        c+=vec3(.9,.97,1.)*pow(clamp(dot(Nl,normalize(Kv+V)),0.,1.),48.)*kStrength*keyVis*.35*(1.-rib);
        c+=mix(vec3(.75,.95,.9),vec3(1.,.8,.38),mark.w)
           *etch*(.10+.30*sky+.25*rim);
        c*=.59+.28*sky+.18*wave;
        c+=amber*(warm+rib*.17+edge*.14)+opal*rim*.24;
        // Only the leaf margin catches the transient. Its midrib carries
        // light from the branch to the tip as the impulse decays.
        float impulse=exp(-abs(mark.z-1.+sap.x)*12.)*sap.x;
        c+=amber*(rib+.65*edge)*impulse;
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
