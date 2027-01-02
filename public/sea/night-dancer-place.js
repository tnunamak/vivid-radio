import {HER, createHer} from "./night-her.js"
const sat=x=>Math.max(0,Math.min(1,x)), ease=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)}, soft=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*k*(10+k*(-15+6*k))}
const VERT=`attribute vec3 aTint;attribute float aKind;uniform float uTurn,uExit;varying vec3 vW,vN,vTint;varying float vKind;
void main(){vec3 p=position,n=normal;float k=uExit;
 if(aKind<2.5){
   float h=p.y,r=length(p.xz-vec2(0.,12.)),lower=1.-smoothstep(17.,24.,h);
   p.xz=(p.xz-vec2(0.,12.))*(1.+.12*k*lower)+vec2(0.,12.);p.y-=min(max(h,0.)*.26,6.)*k;
   p.y+=.38*k*sin(r*.93-uTurn*.45)*smoothstep(5.,19.,r)*lower;
   float bow=smoothstep(22.,40.,h);p.z+=2.6*k*bow*bow;p.y-=1.3*k*bow*bow;
   float lag=.45*smoothstep(23.,39.,h)+(aKind>1.5?.42*smoothstep(31.,41.,h):0.);
   float a=.34*sin(uTurn*.32-lag)*smoothstep(12.,25.,h),c=cos(a),s=sin(a);mat2 R=mat2(c,-s,s,c);p.xz=R*(p.xz-vec2(0.,12.))+vec2(0.,12.);n.xz=R*n.xz;
 }else if(aKind<3.5){p.x+=.075*sin(uTurn*.42+p.y*.36)*(1.-smoothstep(8.,12.,p.y));}
 vW=p;vN=n;vTint=aTint;vKind=aKind;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const FRAG=HER+`varying vec3 vW,vN,vTint;varying float vKind;uniform float uOutside,uTurn;
void main(){if(uOutside<.002)discard;
 vec3 n=vN/max(length(vN),.0001)*(gl_FrontFacing?1.:-1.),V=normalize(cameraPosition-vW),L=normalize(vec3(-.72,.38,.58));
 float key=max(0.,dot(n,L)),fill=.22+.38*max(0.,dot(n,normalize(vec3(.6,.7,-.5)))),rim=pow(1.-abs(dot(n,V)),2.8);
 float a=atan(vW.x,vW.z-12.),phase=a*57.+vW.y*.52+2.*sin(a*7.+vW.y*.35),fine=1.-smoothstep(1.5,3.14159,fwidth(phase));
 float fibre=1.+.048*sin(phase)*fine,gateW=3.9*pow(max(0.,1.-pow(max(0.,vW.y)/11.5,4.)),.40);
 vec3 c=vTint*(.24+fill+.75*key)*fibre;
 if(vKind<.5||vKind>2.5&&vKind<3.5){
   float inner=exp(-abs(abs(vW.x)-gateW)*.65)*exp(-abs(vW.z-24.)*.07)*(1.-smoothstep(0.,15.,vW.y));
   float pleat=.6+.4*sin(a*19.+vW.y*.31+.7*sin(a*7.));
   c=vTint*(vec3(.32,.43,.67)*(.30+.52*fill)+vec3(.83,.89,1.)*(.38+.75*key))*(.86+.20*pleat)*fibre;
   c+=vec3(.82,.39,.16)*inner*(.48+.52*pleat)+vec3(.33,.26,.40)*rim*.26;
   if(vKind>2.5)c+=vec3(.34,.14,.06)*vTint.r*(.45+.55*pleat)*(1.-smoothstep(1.,15.,vW.y));
 }else if(vKind>3.5&&vKind<4.5){
   vec2 q=vec2(vW.x,vW.y-3.7);float d=length(q);float glow=exp(-d*d*.08),sun=1.-smoothstep(1.8,2.25,d);
   c=vec3(.025,.029,.064)+vec3(.32,.14,.075)*glow+vec3(.98,.62,.33)*sun*.72;c*=.83+.17*sin(vW.y*.63+vW.x*.9);
 }else if(vKind>4.5)c=vTint*(.38+.30*key)+vec3(.15,.08,.04)*rim;
 else c+=vTint*vec3(.20,.15,.12)*rim;
 c+=vTint*her(vW,n)*.75;gl_FragColor=vec4(c*uOutside,uOutside);
}`
const mix=(a,b,k)=>a+(b-a)*k
const dress=[.74,.76,.79], skin=[.53,.36,.29], hair=[.095,.071,.070]
const profile=[
 [-1.18,.02,.02,0],[-1.10,7.8,7.8,0],[-1.03,14.2,14.2,0],[-.84,19.1,19.1,0],[-.45,20.35,20.35,0],[.2,20.1,20.1,0],[1.1,19.7,19.7,0],[3.3,18.1,18.1,0],[6,16.1,16.1,0],[9,13.5,13.5,0],[12,11.0,11.0,0],[15,8.5,8.5,0],[18,6.2,6.2,0],[21.1,3.7,3.2,0],[23,2.35,1.65,0],[24.5,1.80,1.20,0],[26.3,2.08,1.36,.06],[28.5,2.72,1.47,.10],[30.4,3.10,1.36,.08],[31.5,2.55,1.17,.02],[32.35,1.13,.79,-.12],[33.3,.68,.64,-.25],[35.0,.64,.61,-.63],[35.65,.82,.71,-.80],[36.4,1.0,.83,-.87],[37.6,.98,.88,-1.0],[38.45,.76,.71,-1.18],[39.1,.52,.62,-1.43],[39.75,.22,.28,-1.64],[40.06,.015,.015,-1.7]
]
const cat=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)
export function* exterior(THREE,scene,kept){const pos=[],tint=[],kind=[],ix=[],p=new THREE.Vector3(), C=new THREE.Color(), temp=new THREE.PerspectiveCamera(), her=createHer(THREE,{tall:2.2});const u={...her.u,uOutside:{value:1},uTurn:{value:0},uExit:{value:0}}
 const put=(x,y,z,c,k)=>{pos.push(x,y,z);tint.push(...c);kind.push(k)},grid=(base,nx,ny)=>{for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=base+j*(nx+1)+i,b=a+nx+1;ix.push(a,b,a+1,a+1,b,b+1)}};
 // One continuous sculpted oval lathe, from the softly pooled underside to the crown of her head.
 const rows=[];for(let i=0;i<profile.length-1;i++){const a=profile[Math.max(0,i-1)],b=profile[i],c=profile[i+1],d=profile[Math.min(profile.length-1,i+2)],N=Math.abs(c[0]-b[0])>1.6?3:2;for(let j=0;j<N;j++){const t=j/N;rows.push([mix(b[0],c[0],t),...([1,2,3].map(k=>cat(a[k],b[k],c[k],d[k],t)))])}}rows.push(profile.at(-1))
 const seg=72,base=pos.length/3;
 for(let j=0;j<rows.length;j++){const [y,rx,rz,zo]=rows[j],h=sat(y/23),door=y<=-.92||y>=11.5?0:3.9*Math.pow(Math.max(0,1-Math.pow(Math.max(0,y)/11.5,4)),.4)*ease(-.92,-.4,y),gap=Math.asin(Math.min(.95,door/Math.max(.02,rx))),silk=1-ease(22,26,y);
   for(let i=0;i<=seg;i++){const q=gap+(2*Math.PI-2*gap)*i/seg,pleat=Math.cos(q*17+h*3.2+1.1*Math.sin(q*5))+.37*Math.cos(q*39-h*5+.7*Math.sin(q*7));
     const f=(.62+.15*Math.sin(q*3)+.16*Math.cos(q*7))*(1-h)*silk, pooling=.18*Math.sin(rx*1.15+q*3.)*(1-ease(0,2.8,y));
     const X= Math.sin(q)*(Math.max(.01,rx)+f*pleat),Z=Math.cos(q)*(Math.max(.01,rz)+f*pleat)+12+zo;
     const bun=Math.pow(Math.max(0,-Math.cos(q)),5)*Math.exp(-Math.pow((y-38.6)/.8,2))*.39,nose=Math.pow(Math.max(0,Math.cos(q)),9)*Math.exp(-Math.pow((y-36.7)/.30,2))*.16;
     const color=y<32.4?dress.map((v,k)=>v*(.93+.07*Math.sin(q*6+h*5))):y>37.8||y>36.1&&Math.cos(q)<-.43?hair:skin;
     put(X,y+pooling,Z-bun+nose,color,y<32.4?0:1);
   }if(j%5===4)yield "sculpted cloth";
 }grid(base,seg,rows.length-1);yield "continuous figure";
 // Curved lyre arms taper at elbows, then wrists and flattened, curved hands.
 const R=16,AR=24,up=new THREE.Vector3(0,0,1),armV=pos.length/3,armI=ix.length;
 for(const s of [-1,1]){const points=[[s*2.65,30.1,12],[s*4.25,32.9,12.2],[s*5.35,35.9,12.45],[s*4.75,38.4,12.45],[s*3.8,39.65,12.35],[s*3.22,40.15,12.25]],curve=new THREE.CatmullRomCurve3(points.map(a=>new THREE.Vector3(...a))),start=pos.length/3;
   for(let j=0;j<=AR;j++){const t=j/AR,P=curve.getPoint(t),T=curve.getTangent(t),N=up.clone().cross(T).normalize(),B=T.clone().cross(N),r=t<.32?mix(.69,.54,t/.32):t<.76?mix(.54,.29,(t-.32)/.44):t<.91?mix(.29,.35,(t-.76)/.15):mix(.35,.025,(t-.91)/.09);for(let i=0;i<=R;i++){const a=i*2*Math.PI/R,Q=P.clone().addScaledVector(N,r*Math.cos(a)).addScaledVector(B,r*Math.sin(a)*(t>.76?.58:.83));put(Q.x,Q.y,Q.z,t<.22?dress:skin,2)}if(j%6===5)yield "the arms"}grid(start,R,AR);yield "the arms";
 }
 const armEnd=pos.length/3,armIndexEnd=ix.length;
 // Two deeper folds at each of three distances. They are silk strips gathered at the point, not lamps or discs.
 for(let d=0;d<3;d++)for(const side of [-1,1]){const nx=10,ny=16,start=pos.length/3;for(let j=0;j<=ny;j++){const t=j/ny,y=-.55+12.1*t,inner=3.95*Math.pow(Math.max(0,1-Math.pow(Math.max(0,y)/11.55,4)),.4)+.28*d,wide=4.5*Math.pow(1-t,.8);for(let i=0;i<=nx;i++){const q=i/nx,x=side*(inner+wide*q),z=29-4.0*d-3.3*t-.95*Math.sin(q*8+t*2)*Math.sin(Math.PI*q)*(1-t);put(x,y,z,[.75+.03*d,.70+.02*d,.65+.015*d],3)}}grid(start,nx,ny);yield "inner folds"}
 // A folded wall at the back carries the evening light, and a small silhouette stands before it.
 const bx=18,by=12,bb=pos.length/3;for(let j=0;j<=by;j++)for(let i=0;i<=bx;i++){const x=mix(-6.2,6.2,i/bx),y=mix(-.9,11,j/by),z=7.5+.42*Math.cos(x*.7)+.20*Math.sin(y*.9+x);put(x,y,z,[.18,.16,.22],4)}grid(bb,bx,by);yield "the low sun behind";
 const mini=pos.length/3,ms=24,mr=20;for(let j=0;j<=mr;j++){const f=j/mr,y=39*f,rx=y<23?mix(16,1.8,ease(0,23,y)):y<32?mix(1.8,3,ease(23,30,y))*(1-.55*ease(30,32,y)):y<35?.62:y<38?.92:mix(.8,.02,ease(38,39,y));for(let i=0;i<=ms;i++){const a=2*Math.PI*i/ms;put(Math.sin(a)*rx*.075,.05+y*.075,13+Math.cos(a)*rx*.045,[.055,.035,.052],5)}}grid(mini,ms,mr);const copy=pos.length/3;for(let v=armV;v<armEnd;v++)put(pos[3*v]*.075,.05+pos[3*v+1]*.075,13+(pos[3*v+2]-12)*.075,[.055,.035,.052],5);for(let j=armI;j<armIndexEnd;j++)ix.push(copy+ix[j]-armV);yield "the little dancer";
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));yield;g.setAttribute("aTint",new THREE.Float32BufferAttribute(tint,3));g.setAttribute("aKind",new THREE.Float32BufferAttribute(kind,1));yield;g.setIndex(ix);yield;g.computeVertexNormals();g.computeBoundingBox();yield;
 const mat=new THREE.ShaderMaterial({uniforms:u,vertexShader:VERT,fragmentShader:FRAG,side:THREE.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});const mesh=new THREE.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=0;scene.add(mesh);kept.push(g,mat);yield "outside"
  const SHUT=[-24,-2,-13,24,44,36],WIDE=[-26,-2,-15,26,44,38],site={gate:[0,4,32],box:SHUT.slice(),stay:false,glow:.22,see};let gone=-1,seenOwn=0,released=false
  function see(e,own,open,she){const mine=own<.9999;if(mine&&gone<0){if(released&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own}
    if(mine&&gone>=0){const fly=soft(0,5.6,gone),hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone)),dx=-e.position.x*hold,dy=5*fly,dz=150*fly;const previous=e.position.clone(),q=e.quaternion.clone();e.position.x+=dx;e.position.y+=dy;e.position.z+=dz;const face=ease(.5,3.5,gone)*(1-ease(9,12,gone)),tan=1/Math.abs(e.projectionMatrix.elements[0]),fit=WIDE[5]+(WIDE[3]+Math.abs(e.position.x)*.2)/(Math.max(.06,tan)*.77);e.position.z+=Math.max(0,fit-e.position.z)*ease(.3,3.8,gone)*face;temp.position.copy(e.position);temp.lookAt(0,19,12);e.quaternion.slerp(temp.quaternion,ease(.5,3.5,gone)*(1-ease(9,12,gone)));e.updateMatrixWorld(); // express all exterior points in original camera frame for the stage scissor
      const inv=e.quaternion.clone().invert(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<8;i++){const vv=new THREE.Vector3(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).sub(e.position).applyQuaternion(inv).applyQuaternion(q).add(previous);for(let j=0;j<3;j++){const v=vv.getComponent(j);lo[j]=Math.min(lo[j],v);hi[j]=Math.max(hi[j],v)}}for(let i=0;i<3;i++){site.box[i]=lo[i];site.box[i+3]=hi[i]}if(she)she.sub(previous).applyQuaternion(q.clone().invert()).applyQuaternion(e.quaternion).add(e.position)}
    u.uOutside.value=mine?(gone>=0?Math.max(1-own,ease(0,3.8,gone)):1-ease(.25,1,own)):0;u.uExit.value=gone<0?0:ease(.3,3.8,gone);mesh.visible=u.uOutside.value>.002;mesh.material.depthWrite=u.uOutside.value>.998;if(she){her.u.uHerAt.value.set(she.x,she.y,she.z,her.radius);her.u.uHerLight.value.w=1/Math.max(.01,her.radius*her.reach)**2}}
  return {site,mesh,u,step(dt,m,h,eye){u.uTurn.value+=dt;if(m.release>.15||m.after>.8)released=true;if(gone>=0)gone+=dt;her.step(h,eye,dt);see(eye,1,1)}, get gone(){return gone}}
}

