import {leaving} from "./night-leave.js"
import {HER, createHer} from "./night-her.js"
const sat=x=>Math.max(0,Math.min(1,x)), ease=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)}, soft=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*k*(10+k*(-15+6*k))}
// aKind: 0 the silk of skirt and bodice, 1 skin and hair, 2 the arms, 3 the folds further in, 4 the evening behind them, 5 the little dancer, 6 the silk on the ground.
// aTint is a colour, but for silk (0, 3) it says: how high on its fold, how near to the door, how far turned in to the light behind
const VERT=`attribute vec3 aTint;attribute float aKind;uniform float uTurn,uExit,uIn;varying vec3 vW,vN,vTint;varying float vKind;
void main(){vec3 p=position,n=normal;float k=uExit,h=p.y,r=length(p.xz-vec2(0.,12.)),lower=1.-smoothstep(17.,24.,h);
 p.xz=(p.xz-vec2(0.,12.))*(1.+.12*k*lower)+vec2(0.,12.);p.y-=min(max(h,0.)*.26,6.)*k;
 p.y+=.38*k*sin(r*.93-uTurn*.45)*smoothstep(5.,19.,r)*lower;
 float bow=smoothstep(22.,40.,h);p.z+=2.6*k*bow*bow;p.y-=1.3*k*bow*bow;
 if(aKind<2.5){
   float lag=.45*smoothstep(23.,39.,h)+(aKind>1.5?.42*smoothstep(31.,41.,h):0.);
   float a=.34*sin(uTurn*.32-lag)*smoothstep(12.,25.,h)+(aKind<.5?.022*sin(uTurn*.55+h*.24)*smoothstep(4.,9.,abs(p.x))*lower:0.),c=cos(a),s=sin(a);mat2 R=mat2(c,-s,s,c);p.xz=R*(p.xz-vec2(0.,12.))+vec2(0.,12.);n.xz=R*n.xz;
 }else if(aKind<3.5)p.x+=.10*sin(uTurn*.42+p.y*.36+p.z)*(1.-smoothstep(7.,11.,p.y));
 else if(aKind>5.5)p.y+=(p.y+1.08)*.85*uIn;else if(aKind>4.5)p=mix(p,vec3(0.,1.1,13.)+(p-vec3(0.,.05,13.))*.44,uIn); // on the way in the little dancer goes over into the one who dances there
 vW=p;vN=n;vTint=aTint;vKind=aKind;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const FRAG=HER+`varying vec3 vW,vN,vTint;varying float vKind;uniform float uOutside,uTurn,uIn;
void main(){
 vec3 n=vN/max(length(vN),.0001)*(gl_FrontFacing?1.:-1.),V=normalize(cameraPosition-vW),L=vec3(-.720,.380,.580),c,white=vTint;float whole=1.;
 if(vKind>3.5&&vKind<4.5){ // the evening: the sun stands where it always stood, and the air round it has no edge
   vec3 to=vec3(-.0262,.0550,-.99814);vec2 at=mix(vec2(0.,3.7),cameraPosition.xy+to.xy*(cameraPosition.z-vW.z),uIn),q=vW.xy-at;float d=length(q)*mix(1.,1.47,uIn); // and the sun into the sun
   c=vec3(.020,.018,.060)+vec3(.30,.115,.085)*exp(-d*d*.045)+vec3(.16,.06,.07)*exp(-abs(vW.y+.5)*.45)+vec3(.98,.62,.33)*(1.-smoothstep(1.8,2.2,d))*.74;white=vec3(0.);
 }else if(vKind>.5&&vKind<2.5||vKind>4.5&&vKind<5.5){
   float key=max(0.,dot(n,L)),rim=pow(max(1.-abs(dot(n,V)),0.),2.8);
   c=vTint*(.34+.80*key)+(vKind>4.5?vec3(.20,.10,.05):vTint*vec3(.26,.20,.18)+vec3(.62,.36,.17)*(1.-smoothstep(.17,.25,vTint.r)))*rim;
 }else{
   float a=atan(vW.x,vW.z-12.),r=length(vW.xz-vec2(0.,12.)),fold,near,turned,q;
   if(vKind>5.5){ // rings of silk on the dark ground; they thin out into the dark
     q=r*1.75+1.5*sin(a*3.+r*.11)+.8*sin(a*8.-r*.3)-uTurn*.12;float slope=cos(q)*(.42+.2*sin(a*5.+r*.6));fold=.5+.5*sin(q);n=normalize(vec3(-slope*sin(a),1.,-slope*cos(a)));
     near=exp(-vW.x*vW.x/(7.+max(vW.z-28.,0.)*2.2))*exp(-max(vW.z-31.,0.)*.11);turned=near*.45;near*=.5;whole=1.-smoothstep(19.,30.,r+1.6*sin(a*7.)+fold);
   }else{ // fine creases that run with the folds
     fold=vTint.x;near=vTint.y;turned=vTint.z;q=(vKind>2.5?vW.x*3.6:a*46.)+vW.y*.20+1.8*sin(a*11.+vW.y*.33);n=normalize(n+vec3(cos(a),.12,-sin(a))*cos(q)*.20*(1.-smoothstep(16.,25.,vW.y)));
   }
   float key=max(0.,dot(n,L)),deep=.10+.90*smoothstep(.05,.95,fold),edge=pow(max(1.-abs(dot(n,V)),0.),4.);
   vec3 S=vec3(0.,5.,9.)-vW;float sun=max(dot(n,normalize(S)),0.);
   c=vec3(.016,.020,.066)*(1.+.8*n.y)*(.3+.7*deep)+(mix(vec3(.43,.44,.53),vec3(.52,.27,.17),min(near*1.15,1.))*key*key*key*deep+mix(vec3(.46,.48,.64),vec3(.80,.46,.24),near)*edge*.6)*deep; // white silk in the dark: blue where no light falls
   float seam=.5+.5*sin(q*.5+1.);c+=(vec3(.105,.026,.052)*deep*deep+vec3(.44,.175,.032)*seam*seam*(.15+.85*deep))*near*near; // the evening shines through the folds round the door
   c+=vec3(.95,.44,.14)*turned*(.05+.95*sun*sun)*(.15+.85*fold)*(.5+.5*seam);if(vKind<5.5)c*=.22+.78*smoothstep(-1.2,2.2,vW.y);white=vec3(.55);
 }
 c+=white*her(vW,n)*.75;whole*=uOutside;gl_FragColor=vec4(c*whole,whole);
}`
const mix=(a,b,k)=>a+(b-a)*k, positive=x=>x<=0?0:x>=4?x-2:x*x/8
const silk=[.80,0,0], sleeve=[.25,.28,.48], skin=[.53,.36,.29], face=[.74,.54,.44], hair=[.17,.095,.062], band=[.80,.50,.20]
const profile=[
 [-1.18,.02,.02,0],[-1.10,7.8,7.8,0],[-1.03,14.2,14.2,0],[-.84,19.1,19.1,0],[-.45,20.35,20.35,0],[.2,20.1,20.1,0],[1.1,19.7,19.7,0],[3.3,18.1,18.1,0],[6,16.1,16.1,0],[9,13.5,13.5,0],[12,11.0,11.0,0],[15,8.5,8.5,0],[18,6.2,6.2,0],[21.1,3.7,3.2,0],[23,2.35,1.65,0],[24.5,1.80,1.20,0],[26.3,2.08,1.36,.06],[28.5,2.72,1.47,.10],[30.4,3.10,1.36,.08],[31.5,2.55,1.17,.02],[32.35,1.13,.79,-.12],[33.3,.68,.64,-.25],[35.0,.64,.61,-.63],[35.65,.82,.71,-.80],[36.4,1.08,.90,-.87],[37.6,1.13,1.0,-1.0],[38.45,1.0,.93,-1.14],[39.0,.66,.70,-1.3],[39.25,.50,.52,-1.42],[39.65,.64,.62,-1.52],[40.15,.56,.55,-1.6],[40.5,.30,.30,-1.65],[40.62,.015,.015,-1.67]
]
const cat=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)
export function* exterior(THREE,scene,kept){const pos=[],tint=[],kind=[],ix=[],p=new THREE.Vector3(), C=new THREE.Color(), temp=new THREE.PerspectiveCamera(), her=createHer(THREE,{tall:2.2});const u={...her.u,uOutside:{value:1},uTurn:{value:0},uExit:{value:0},uIn:{value:0}}
 const put=(x,y,z,c,k)=>{pos.push(x,y,z);tint.push(...c);kind.push(k)},grid=(base,nx,ny)=>{for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=base+j*(nx+1)+i,b=a+nx+1;ix.push(a,b,a+1,a+1,b,b+1)}};
 // One continuous sculpted oval lathe, from the waist to the crown of her head.
 const waist=profile.findIndex(r=>r[0]===21.1),rows=[];for(let i=waist;i<profile.length-1;i++){const a=profile[i-1],b=profile[i],c=profile[i+1],d=profile[Math.min(profile.length-1,i+2)],N=Math.abs(c[0]-b[0])>1.6?3:2;for(let j=0;j<N;j++){const t=j/N;rows.push([mix(b[0],c[0],t),...([1,2,3].map(k=>cat(a[k],b[k],c[k],d[k],t)))])}}rows.push(profile.at(-1))
 // The skirt: one cloth, open in front and drawn aside there. Its columns run from the door outwards, so every fold is a clean line that goes up to the point of the door. What lies behind her nobody ever sees, and it is not there.
 // e: metres along the hem from the edge of the door (below 0 the cloth turns in, toward the light); the first fold is the rounded lip itself.
 const lip=[-3.4,-2.2,-1.2,-.5,0,.3,.7,1.2,1.7,2.2,2.55,2.8],far=42,cols=[...lip];for(let i=1;i<=58;i++)cols.push(2.8+(far-2.8)*i/58)
 const ROWS=36,point=13.4,half=y=>4.2*(1-Math.pow(sat((y+1.05)/(point+1.05)),1.75))
 const cone=v=>3.7+17.3*Math.pow(v,1.22)+.9*ease(.86,1,v) // how far the silk hangs from her, from the waist (0) to the ground (1)
 const ridge=(e,s)=>{if(e<=0)return .75;if(e<2.8)return Math.pow(Math.sin(Math.PI*e/2.8),.75);const x=e-2.8,w=x+sat(x/4)*(1.1*Math.sin(x*.43+s*1.1)+.5*Math.sin(x*.9+s));return Math.pow(.5-.5*Math.cos(w*2*Math.PI/4.7),.85)*(.74+.26*Math.sin(x*.61+s*2.))}
 for(const side of [1,-1]){const from=pos.length/3;for(let j=0;j<=ROWS;j++){const v=j/ROWS,y0=mix(21.1,-1.05,v),h=1-v;
   for(const e of cols){const f=ridge(e,side),y=y0+(e>2.8?(.95*(1-f)+.34*Math.sin(e*.5+side))*Math.pow(v,9):0),R=cone(v),A=1.75*Math.pow(v,1.15)*(e<2.8?1+.25*(1-ease(.9,1,v)):1),open=half(y),q0=Math.asin(Math.min(.9,open/R)),into=Math.max(0,-e)*mix(.25,1,sat(open/2.2))*ease(0,.35,v);
     const q=e<=0?q0:q0+(1.98-q0)*e/far,rad=R+A*f-into,x=e<=0?open-.10*into*sat(open):Math.sin(q)*rad,z=e<=0?Math.cos(q0)*(R+A*.45)-into:Math.cos(q)*rad,up=e<0?.16*e*e*ease(.8,1,v):0;
     const g=Math.exp(-Math.max(0,e)/5.2)*(1-ease(8,19,y));put(side*x,y+up,z*mix(1,.865,Math.pow(h,4))+12,[mix(.8,e<=0?.9:f,ease(0,.16,v)),g,e<0?sat(-e/.5)*(1-ease(10,14,y)):0],0)}if(j%6===5)yield "the skirt"}
   const n=cols.length;for(let j=0;j<ROWS;j++)for(let i=0;i<n-1;i++){const a=from+j*n+i,b=a+n;side>0?ix.push(a,b,a+1,a+1,b,b+1):ix.push(a,a+1,b,a+1,b+1,b)}yield "the skirt"}
 // Two more pairs of folds further in, smaller skirts under the first, each with a narrower door, each nearer to the light. Above their points they are closed.
 for(let d=1;d<3;d++)for(const side of [1,-1]){const from=pos.length/3,es=[-1.6,-.8,-.25,0,.2,.5,.9,1.3,1.7,2.1,2.5,3,3.5,4,4.6,5.2,5.9,6.8],ny=22,top=point-1.7*d;for(let j=0;j<=ny;j++){const v=mix(.24,1,j/ny),y=mix(21.1,-1.05,v),open=(4.2-.66*d)*(1-Math.pow(sat((y+1.05)/(top+1.05)),1.7)),R=cone(v)*(1-.17*d)-.5,w=.3+.7*v;
   for(const e of es){const f=e<=0?.9:Math.pow(Math.abs(Math.cos(e*1.45+d*.9*sat(e)+.3*Math.sin(y*.4+d))),.8),q=Math.asin(Math.min(.9,open/R))+Math.max(0,e)*w/R,rad=R+(e<0?e*sat(open/1.5):.8*f*w*v);
     put(side*Math.sin(q)*rad,y+(e<0?.4*e*e*ease(.85,1,v):0)+(e>.5?.3*(1-f)*ease(.9,1,v):0),12+Math.cos(q)*rad,[f,(.55+.20*d)*(1-.7*ease(top-1,top+4,y)),e<0?sat(open):.14*d*sat(open),],3)}}
   const n=es.length;for(let j=0;j<ny;j++)for(let i=0;i<n-1;i++){const a=from+j*n+i,b=a+n;side>0?ix.push(a,b,a+1,a+1,b,b+1):ix.push(a,a+1,b,a+1,b+1,b)}yield "inner folds"}
 const seg=48,base=pos.length/3;
 for(let j=0;j<rows.length;j++){const [y,rx,rz,zo]=rows[j];
   for(let i=0;i<=seg;i++){const q=2*Math.PI*(i/seg-.25),bun=Math.pow(Math.max(0,-Math.cos(q)),5)*Math.exp(-Math.pow((y-38.6)/.8,2))*.39,nose=Math.pow(Math.max(0,Math.cos(q)),9)*Math.exp(-Math.pow((y-36.7)/.30,2))*.16;
     put(Math.sin(q)*Math.max(.01,rx),y,Math.cos(q)*Math.max(.01,rz)+12+zo-bun+nose,y<32.4?silk:y>37.9&&y<38.1?band:y>37.8||y>36.1&&Math.cos(q)<-.43?hair:y>35.5?face:skin,y<32.4?0:1);
   }if(j%5===4)yield "her body";
 }grid(base,seg,rows.length-1);yield "continuous figure";
 // Curved lyre arms taper at elbows, then wrists and flattened, curved hands.
 const R=16,AR=24,up=new THREE.Vector3(0,0,1),armV=pos.length/3,armI=ix.length;
 for(const s of [-1,1]){const points=[[s*2.65,30.1,12],[s*4.25,32.9,12.2],[s*5.35,35.9,12.45],[s*4.75,38.4,12.45],[s*3.8,39.65,12.35],[s*3.22,40.15,12.25]],curve=new THREE.CatmullRomCurve3(points.map(a=>new THREE.Vector3(...a))),start=pos.length/3;
   for(let j=0;j<=AR;j++){const t=j/AR,P=curve.getPoint(t),T=curve.getTangent(t),N=up.clone().cross(T).normalize(),B=T.clone().cross(N),r=t<.32?mix(.69,.54,t/.32):t<.76?mix(.54,.29,(t-.32)/.44):t<.91?mix(.29,.35,(t-.76)/.15):mix(.35,.025,(t-.91)/.09);for(let i=0;i<=R;i++){const a=i*2*Math.PI/R,Q=P.clone().addScaledVector(N,r*Math.cos(a)).addScaledVector(B,r*Math.sin(a)*(t>.76?.58:.83));put(Q.x,Q.y,Q.z,t<.22?sleeve:skin,2)}if(j%6===5)yield "the arms"}grid(start,R,AR);yield "the arms";
 }
 const armEnd=pos.length/3,armIndexEnd=ix.length;
 // The evening at the back, so wide that no way through the door leads past it.
 const bx=12,by=8,bb=pos.length/3;for(let j=0;j<=by;j++)for(let i=0;i<=bx;i++){const y=mix(-1.3,14.5,j/by),x=mix(-.8,.8,i/bx)*cone((21.1-y)/22.15);put(x,y,7.5+.012*x*x,[0,0,0],4)}grid(bb,bx,by);yield "the low sun behind";
 const mini=pos.length/3,ms=24,levels=[-1.05,1,3.3,6,9,12,15,18,21.1,23,24.5,26.3,28.5,30.4,32.35,35.0,35.65,36.4,37.6,38.45,40.62],mr=levels.length-1,small=.052;for(const y of levels){let j=Math.max(0,profile.findIndex(r=>r[0]>=y)-1);const a=profile[j],b=profile[Math.min(j+1,profile.length-1)],f=sat((y-a[0])/(b[0]-a[0])),rx=mix(a[1],b[1],f),rz=mix(a[2],b[2],f),zo=mix(a[3],b[3],f);for(let i=0;i<=ms;i++){const a=2*Math.PI*(i/ms-.25),c=y>35.5&&y<38&&Math.cos(a)>-.43?[.077,.043,.038]:y>37.8?[.028,.016,.022]:[.036,.021,.038];put(Math.sin(a)*rx*small,.05+(y+1.05)*small,13+(Math.cos(a)*rz+zo)*small,c,5)}}grid(mini,ms,mr);const copy=pos.length/3;for(let v=armV;v<armEnd;v++)put(pos[3*v]*small,.05+(pos[3*v+1]+1.05)*small,13+(pos[3*v+2]-12)*small,[.036,.021,.038],5);for(let j=armI;j<armIndexEnd;j++)ix.push(copy+ix[j]-armV);yield "the little dancer";
 // Silk on the ground, in rings round her; under the little dancer it rises to a low hill.
 const gx=40,gy=18,gb=pos.length/3;for(let j=0;j<=gy;j++)for(let i=0;i<=gx;i++){const r=32*j/gy,q=mix(-2.5,2.5,i/gx),x=Math.sin(q)*r,z=Math.cos(q)*r;put(x,-1.08+1.15*Math.exp(-(x*x+(z-1)**2)/22),12+z,[0,0,0],6)}grid(gb,gx,gy);yield "the silk on the ground";
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));yield;g.setAttribute("aTint",new THREE.Float32BufferAttribute(tint,3));g.setAttribute("aKind",new THREE.Float32BufferAttribute(kind,1));yield;g.setIndex(ix);yield;
 // The normals as three.js makes them, but in portions: all at once they would stop the picture too long.
 const at=g.attributes.position.array,N=new Float32Array(at.length);for(let i=0;i<ix.length;i+=3){const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3,x=at[c]-at[b],y=at[c+1]-at[b+1],z=at[c+2]-at[b+2],X=at[a]-at[b],Y=at[a+1]-at[b+1],Z=at[a+2]-at[b+2],nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X;for(const v of [a,b,c]){N[v]+=nx;N[v+1]+=ny;N[v+2]+=nz}if(i%18000===17997)yield "normals"}
 yield "normals";for(let i=0;i<N.length;i+=3){const k=1/(Math.sqrt(N[i]*N[i]+N[i+1]*N[i+1]+N[i+2]*N[i+2])||1);N[i]*=k;N[i+1]*=k;N[i+2]*=k}g.setAttribute("normal",new THREE.BufferAttribute(N,3));yield "normals";g.computeBoundingBox();yield;
 const mat=new THREE.ShaderMaterial({uniforms:u,vertexShader:VERT,fragmentShader:FRAG,side:THREE.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});const mesh=new THREE.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=6;scene.add(mesh);kept.push(g,mat);yield "outside"
  const SHUT=[-36,-5,-20,36,47,49],WIDE=[-40,-6,-24,40,48,52],site={gate:[0,4,32],box:SHUT.slice(),stay:false,glow:.22,see};let gone=-1,seenOwn=0,released=false
  function see(e,own,open,she){const mine=own<.9999;if(mine&&gone<0){if(released&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own}
    if(mine){const previous=e.position.clone(),q=e.quaternion.clone();if(gone>=0){const back=1-soft(8.5,12,gone),fly=soft(0,5.6,gone) /* it stays: given back, the lens would stand in the place's own box and not get free of it */,hold=soft(0,3,gone)*(1-soft(7.2,10.4,gone)),face=soft(.5,3.5,gone)*(1-soft(8.5,12,gone));e.position.x-=e.position.x*hold;e.position.y+=5*fly;e.position.z+=150*fly;const tan=1/Math.abs(e.projectionMatrix.elements[0]),fit=WIDE[5]+(26+Math.abs(e.position.x)*.2)/(Math.max(.06,tan)*.77);e.position.z+=positive(fit-e.position.z)*soft(.3,3.8,gone)*face;temp.position.copy(e.position);temp.lookAt(0,19,12);e.quaternion.slerp(temp.quaternion,face)}
      else {const d=Math.max(0,e.position.z-32),framing=soft(32,70,d)*(1-own);e.position.z+=positive(145-e.position.z)*framing;temp.position.copy(e.position);temp.lookAt(0,19,12);e.quaternion.slerp(temp.quaternion,framing)}
      e.updateMatrixWorld();const inv=e.quaternion.clone().invert(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],box=gone>=0?WIDE:SHUT;for(let i=0;i<8;i++){const vv=new THREE.Vector3(box[i&1?3:0],box[i&2?4:1],box[i&4?5:2]).sub(e.position).applyQuaternion(inv).applyQuaternion(q).add(previous);for(let j=0;j<3;j++){const v=vv.getComponent(j);lo[j]=Math.min(lo[j],v-4);hi[j]=Math.max(hi[j],v+4)}}for(let i=0;i<3;i++){site.box[i]=lo[i];site.box[i+3]=hi[i]}if(she)she.sub(previous).applyQuaternion(q.clone().invert()).applyQuaternion(e.quaternion).add(e.position)}
    u.uOutside.value=mine?(gone>=0?leaving(gone).out:1-ease(.42,.98,own)):0;u.uIn.value=gone<0?ease(.08,.62,own):1-ease(0,1.6,gone);u.uExit.value=gone<0?0:ease(.3,3.8,gone);mesh.visible=u.uOutside.value>.002;if(she){her.u.uHerAt.value.set(she.x,she.y,she.z,her.radius);her.u.uHerLight.value.w=1/Math.max(.01,her.radius*her.reach)**2}}
  return {site,mesh,u,step(dt,m,h,eye){u.uTurn.value+=dt;if(m.release>.15||m.after>.8)released=true;if(gone>=0)gone+=dt;her.step(h,eye,dt);see(eye,1,1)}, get gone(){return gone}}
}

