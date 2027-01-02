// The old tree seen whole from the sea. Its trunk is split from the roots up, and the split is the gate: in it is the evening, and the warm light of it lies on the bark round it.
// Trunk, roots and the first great limbs are one body: a field of round limbs that grow together, folded as old wood is, from which a skin is taken. The branches and a few thousand twigs are thin tubes.
import {HER} from "./night-her.js"
export const GATE = [0,.8,29], BOX = [-23,-18,3,23,39,46]
const K = 700 // places, anchors and grain are whole numbers of 1/K: half the bytes for the card, and finer than a dot of the picture
export const TREE_V = /* glsl */`attribute vec4 spot,grain; /* the anchor and the kind; the grain of the bark and how thick it is */ uniform float uTime,uOut,uReturn,uSettle; varying vec3 vP,vN; varying float vKind; varying vec4 vBark;
// the band in which the flock comes home: it winds round the crown, and its first birds sit already while the last are still far out
vec3 band(float w,float n){ float a=2.2-w*6.,R=min(w,1.2); return vec3((8.+10.*R)*cos(a),29.-9.*w+4.*sin(w*7.+1.),24.+(8.+8.*R)*sin(a))+vec3(sin(n*9100.),1.4*sin(n*5700.),sin(n*3300.))*(.45+.7*R); }
void main(){ vec3 at=position/${K}.,anchor=spot.xyz/${K}.,p=at; vec4 bark=grain/${K}.; float kind=spot.w,d=distance(anchor,cameraPosition);
 if(kind<-.5){ vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); p=anchor+R*at.x+U*at.y+normalize(anchor-cameraPosition)*bark.z; }
 else if(kind>.5){ vec3 o=p-anchor; if(kind<1.5){ float n=bark.x/32.,w=max(n*1.15+.25-uSettle*1.45,0.),f=smoothstep(0.,.34,w); o.y+=abs(o.x)*.9*sin(uTime*11.+n*600.)*smoothstep(0.,.12,w); p=mix(anchor,band(w,n),f)+o*(1.+.5*f); } else { float s=.10*sin(uTime*.8+anchor.x*.72+anchor.z*.4); p.y+=abs(o.x)*s*(.4+.6*uReturn); } }
 else { float r=bark.w; p+=normal*max(0.,d*.00075-r)*step(r,.16); p+=vec3(.05,.02,.04)*sin(uTime*.7+p.x*.3+p.z*.2)*smoothstep(.3,.02,r)*2.; } // no twig is thinner than a dot of the picture
 vP=p; vN=normal; vKind=kind; vBark=bark; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const TREE_F = HER+/* glsl */`uniform float uOut,uOpen,uReturn,uTime; varying vec3 vP,vN; varying float vKind; varying vec4 vBark;
float hs(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0.,1.); return mix(mix(mix(hs(i),hs(i+e.yxx),f.x),mix(hs(i+e.xyx),hs(i+e.yyx),f.x),f.y),mix(mix(hs(i+e.xxy),hs(i+e.yxy),f.x),mix(hs(i+e.xyy),hs(i+e.yyy),f.x),f.y),f.z); }
void main(){ vec3 p=vP,c;
 if(vKind<-.5){ float r=dot(vBark.xy,vBark.xy); if(r>1.)discard; vec2 b=vBark.xy,s=b-vec2(.16,-.10); float shut=1.-uOpen,g=(1.-r)*(1.-r);
  // behind the crown a last light; in the split the evening itself, small: its hill, its low sun, the rose above
  if(vKind>-1.5){ g*=(1.-r)*(.62+.76*vn3(vec3(b.x*2.6+b.y,b.y*9.,2.))); c=mix(vec3(.17,.13,.42),vec3(.74,.27,.30),smoothstep(.42,-.45,b.y))*g; } else { g=smoothstep(1.,.50,r); c=mix(vec3(1.10,.42,.13),vec3(.30,.12,.26),smoothstep(-.25,.75,b.y))+vec3(1.9,1.1,.5)*exp(-dot(s,s*vec2(1.,1.3))*150.); c=mix(vec3(.040,.018,.060),c,smoothstep(-.015,.015,b.y+.22-.26*exp(-pow(abs(b.x+.34),2.)*9.)))*g; }
  gl_FragColor=vec4(c,(vKind<-1.5?.95:.8)*g)*shut; }
 else { vec3 V=normalize(cameraPosition-p),n=normalize(vN); float r=vBark.w,thick=smoothstep(.10,.9,r);
 vec3 light=vec3(0.,1.5,23.)-p; float far2=dot(light,light); light=normalize(light);
 // old bark: long ridges that part and join again, and deep cracks between them
 float h=0.,m=.58; vec3 q=vBark.xyz; if(r>.10)for(int i=0;i<8;i++){ if(float(i)>2.5+uTime*1e-9)break; float a=1.-abs(vn3(q)*2.-1.); h+=m*a*a; q=q*vec3(2.1,1.7,2.1)+vec3(3.7,1.9,5.3); m*=.5; }
 vec3 X=dFdx(p),Y=dFdy(p),A=cross(Y,n),B=cross(n,X); float t=dot(X,A); n=normalize(abs(t)*n-sign(t)*(dFdx(h)*A+dFdy(h)*B)*.55*thick+n*1e-7);
 float crack=smoothstep(.16,.46,h),sky=.5+.5*dot(n,normalize(vec3(-.45,.75,.48))),rim=pow(max(1.-max(dot(n,V),0.),0.),3.),warm=max(dot(n,light)*.8+.2,0.)/(1.+far2*.012);
 c=mix(vec3(.030,.020,.022),vec3(.20,.135,.095),mix(.35,crack*(.55+.6*h),thick));
 c=c*(vec3(.30,.30,.50)*sky*sky+vec3(.15,.10,.16)+vec3(.34,.26,.52)*rim*thick)*mix(.35,1.5,thick)+c*vec3(3.1,1.22,.42)*warm*(.20+1.15*h)*(1.+.15*sin(uTime*.6));
 if(vKind>.5){ float k=1./(1.+far2*.02); c=vKind>1.5?vec3(1.6,.66,.20):mix(vec3(.10,.065,.075),vec3(.66,.34,.22),clamp(k*2.+.75*uReturn,0.,1.))*(.35+.75*sky); }
 c+=her(p,n)*mix(vec3(.5),c*9.+.05,thick); gl_FragColor=vec4(c*uOut,uOut); } }`

export function* exterior(THREE, random){
  const at=[],norm=[],ix=[],kind=[],anchors=[],bark=[],perches=[],V=(x,y,z)=>new THREE.Vector3(x,y,z),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,k)=>a+(b-a)*k
  const vertex=(p,n,k=0,a=p,grain=[1,0,0,0])=>{at.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);kind.push(k);anchors.push(a.x,a.y,a.z);bark.push(...grain)}
  // ---- two sheets of faint light that always face the lens: the evening behind the crown, and the glow in the split. They come first, behind all
  const glow=(a,w,h,k,back)=>{const o=at.length/3;for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])vertex(V(x*w,y*h,0),V(0,0,1),k,a,[x,y,back,1]);ix.push(o,o+1,o+2,o,o+2,o+3)}
  // The world's picture is cut at BOX: the light behind the crown has to end inside it, else it ends in a straight line in the sea.
  glow(V(0,13.5,24),23,25.5,-1,17);glow(V(0,1.8,24),9.5,13,-2,6)

  // ---- the body. limbs: [from, to, radius there, radius here, folds]
  const limbs=[],ends=[],join=(list,folds)=>{for(let i=1;i<list.length;i++)limbs.push([list[i-1],list[i],folds])}
  for(const s of [-1,1]){
    join([[s*6.9,-6.2,26.3,3.2],[s*6.4,-1,26.5,3.05],[s*5.5,6,25.5,2.9],[s*2.4,12,24.5,3.5],[s*.6,15.5,24,3.0]],5)
    join([[s*5.9,-6,21.5,2.5],[s*5.6,3,21,2.2],[s*3.2,11,22.5,2.6]],3)
    for(let i=0;i<9;i++){const a=(i+.15+.4*random())/9*Math.PI,out=Math.sin(a),far=.62+.42*random(),z=25+Math.cos(a)*14*far,x=s*(7+out*12*far),low=-10.5-3.4*random(),wind=(random()-.5)*3.2;const e=[x,low,z,.30];join([[s*6.7,-3.6,25.6+Math.cos(a)*1.7,1.9],[s*(7.6+out*2.6),-7.2-.8*random(),25+Math.cos(a)*4.6,1.25],[mix(s*7.5,x,.55)+wind*Math.cos(a),-8.6-random()*1.4,mix(25,z,.58)+wind*out,.78],[mix(s*7.5,x,.8)-wind*.5*Math.cos(a),(low-9.2)/2-.4,mix(25,z,.82)-wind*.5*out,.5],e],2);ends.push([e,[x+s*(1.5+2*random())*out,low-2.6-1.2*random(),z+Math.cos(a)*2.2]])}
  }
  const boughs=[];for(let i=0;i<8;i++){const a=i*2.39996+.4,up=i<2?1:0,R=up?4:8.5,e=[Math.cos(a)*R,(up?25:19.5)+2.5*random(),24+Math.sin(a)*R*.85,.85];join([[Math.cos(a)*1,13.5,24+Math.sin(a)*1,2.1],[Math.cos(a)*R*.5+(random()-.5)*1.6,up?19.5:16.2,24+Math.sin(a)*R*.42,1.45],e],2);boughs.push([e,a,up])}
  const C=.62,X0=-21,Y0=-14.6,Z0=9,nx=69,ny=71,nz=53,G=new Float32Array(nx*ny*nz).fill(2.5);let work=0
  for(const [[ax,ay,az,ar],[bx,by,bz,br],folds] of limbs){const dx=bx-ax,dy=by-ay,dz=bz-az,L=dx*dx+dy*dy+dz*dz,big=Math.max(ar,br)*1.25+1.6,lo=(a,b,o)=>Math.max(0,Math.floor((Math.min(a,b)-big-o)/C)),hi=(a,b,o,n)=>Math.min(n-1,Math.ceil((Math.max(a,b)+big-o)/C)),own=ax*1.3+az
    for(let k=lo(az,bz,Z0);k<=hi(az,bz,Z0,nz);k++){for(let j=lo(ay,by,Y0);j<=hi(ay,by,Y0,ny);j++)for(let i=lo(ax,bx,X0);i<=hi(ax,bx,X0,nx);i++){const x=X0+i*C,y=Y0+j*C,z=Z0+k*C,mx=x-ax,my=y-ay,mz=z-az,t=clamp((mx*dx+my*dy+mz*dz)/L,0,1),qx=mx-dx*t,qy=my-dy*t,qz=mz-dz*t,l=Math.hypot(qx,qy,qz),r=mix(ar,br,t)
        const a=Math.atan2(qz+qy*.35,qx+qy*.2),f=l-r*(1+.24*(Math.abs(Math.sin(a*(folds*.5)+.16*y+.9*Math.sin(y*.33+own)))-.62)),g=i+nx*(j+ny*k),h=clamp(.5+.5*(G[g]-f)/1.1,0,1);G[g]=mix(G[g],f,h)-1.1*h*(1-h)}
      if((work+=1)%2===0)yield "the body grows"}}
  // the split: wide between the roots, pointed high up
  for(let k=0;k<nz;k++){for(let j=0;j<ny;j++){const y=Y0+j*C,z=Z0+k*C,w=3.55*Math.pow(Math.max(0,1-Math.pow(clamp((y+8)/18.6,0,1),2.3)),.8)+.28*Math.sin(y*.9+z*.5)*clamp((10-y)/4,0,1),turn=.5*Math.sin(y*.35);if(y>11)continue;for(let i=0;i<nx;i++){const g=i+nx*(j+ny*k),cut=w-Math.abs(X0+i*C-turn);if(cut>-1.5){const a=G[g],h=clamp(.5+.5*(cut-a)/.9,0,1);G[g]=mix(a,cut,h)+.9*h*(1-h)}}}if(k%3===0)yield "the split"}
  // its skin: one point in each cell that the surface goes through
  const cell=new Int32Array(nx*ny*nz).fill(-1),E=[0,1,nx,nx+1,nx*ny,nx*ny+1,nx*ny+nx,nx*ny+nx+1],v=new Float32Array(8),N=V(0,0,0),P=V(0,0,0),pairs=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]]
  for(let k=0;k<nz-1;k++){for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const g=i+nx*(j+ny*k);let s=0;for(let e=0;e<8;e++){v[e]=G[g+E[e]];if(v[e]<0)s++}if(s===0||s===8)continue
      let x=0,y=0,z=0,n=0;for(const [a,b] of pairs)if(v[a]<0!==v[b]<0){const t=v[a]/(v[a]-v[b]);x+=mix(a&1,b&1,t);y+=mix(a>>1&1,b>>1&1,t);z+=mix(a>>2,b>>2,t);n++}
      N.set(v[1]+v[3]+v[5]+v[7]-v[0]-v[2]-v[4]-v[6],v[2]+v[3]+v[6]+v[7]-v[0]-v[1]-v[4]-v[5],v[4]+v[5]+v[6]+v[7]-v[0]-v[1]-v[2]-v[3]).normalize();P.set(X0+(i+x/n)*C,Y0+(j+y/n)*C,Z0+(k+z/n)*C)
      cell[g]=at.length/3;vertex(P,N,0,P,[P.x*.95+P.y*.12,P.y*.20,P.z*.95,1.6])} // the grain runs up the trunk
    yield "its skin"}
  const slabs=[[0,ix.length]];for(let k=1;k<nz-1;k++){if(k%11===1)slabs.push([ix.length,0]);for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const g=i+nx*(j+ny*k),s=G[g]<0;for(const [e,a,b] of [[1,nx,nx*ny],[nx,1,nx*ny],[nx*ny,1,nx]])if(s!==G[g+e]<0){const A=cell[g],B=cell[g-a],D=cell[g-b],F=cell[g-a-b];if(A>=0&&B>=0&&D>=0&&F>=0)ix.push(A,B,F,A,F,D)}if(j%24===0)yield "its skin"}yield "its skin"}slabs.push([ix.length,0])

  // ---- branches, twigs and the ends of the roots
  function tube(points,radii,sides){const off=at.length/3;let arc=random()*40
    for(let i=0;i<points.length;i++){if(i)arc+=points[i].distanceTo(points[i-1]);const p=points[i],d=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize(),a=V(0,0,1);if(Math.abs(d.z)>.90)a.set(1,0,0);a.cross(d).normalize();const b=d.clone().cross(a)
      for(let j=0;j<sides;j++){const t=j/sides*Math.PI*2,n=a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b,Math.sin(t)),r=radii[i];vertex(p.clone().addScaledVector(n,r),n,0,p,[Math.cos(t)*1.1,arc*.28,Math.sin(t)*1.1,r])}}
    for(let i=0;i<points.length-1;i++)for(let j=0;j<sides;j++){const a=off+i*sides+j,b=off+i*sides+(j+1)%sides;ix.push(a,b,a+sides,b,b+sides,a+sides)}}
  for(const [e,to] of ends){const a=V(...e),b=V(...to),m=a.clone().lerp(b,.5);m.y-=.5;tube([a,m,b],[.34,.17,.03],6);for(let j=0;j<3;j++){const q=a.clone().lerp(b,.1+.25*j),w=V(q.x+(random()-.5)*5,Math.max(-17.4,q.y-1.5-2*random()),q.z+(random()-.5)*5);tube([q,q.clone().lerp(w,.5).add(V(0,-.5,0)),w],[.13,.07,.02],4)}}yield "the ends of the roots"
  const limb=function*(start,dir,len,r,level){const end=start.clone().addScaledVector(dir,len),mid=start.clone().addScaledVector(dir,len*.5);mid.x+=(random()-.5)*len*.22;mid.z+=(random()-.5)*len*.22;mid.y-=len*.05;end.set(clamp(end.x,-21.5,21.5),Math.min(end.y,37.5),clamp(end.z,7,42))
    tube([start,mid,end],[r,r*.66,Math.max(.015,r*.34)],level===0?8:level===1?5:3);if(level<3&&level>0)perches.push(mid.clone().add(V(0,r*.66,0)),end.clone());
    if(level<3){const n=[6,5,4][level];for(let j=0;j<n;j++){const f=.28+.72*(j+1)/n,p=f<.5?start.clone().lerp(mid,f*2):mid.clone().lerp(end,f*2-1),a=j*2.4+random()*1.2,d=V(Math.cos(a),.28+.5*random(),Math.sin(a)).multiplyScalar(.85).addScaledVector(dir,.75).normalize();yield*limb(p,d,len*(.44+.16*random()),r*(1-.5*f)*[.52,.5,.5][level],level+1)}}
    if(level===1)yield "twigs"}
  for(const [e,a,up] of boughs)yield*limb(V(...e),V(Math.cos(a)*(up?.5:1),up?1:.62+.25*random(),Math.sin(a)*(up?.5:.8)).normalize(),up?10.5:12,.92,0)
  yield "crown"

  // ---- the flock asleep on the twigs, and a few lit wings in the split
  const bird=(p,s,t,k,own)=>{const f=at.length/3,cos=Math.cos(t),sin=Math.sin(t),n=V(.15,.95,.15).normalize()
    const add=(x,y,z)=>vertex(p.clone().add(V(s*(x*cos-z*sin),s*y,s*(x*sin+z*cos))),n,k,p,[own*32,0,0,1])
    add(0,.07,.53);add(-.12,0,.10);add(0,-.06,-.52);add(.12,0,.10);ix.push(f,f+1,f+2,f,f+2,f+3)
    for(const a of [-1,1]){const o=at.length/3;add(a*.04,0,.23);add(a*.05,-.04,-.15);add(a*.55,.16,.20);add(a*.90,.23,-.27);ix.push(o,o+1,o+2,o+1,o+3,o+2)}
  }
  for(let i=0;i<900;i++){bird(perches[Math.floor(random()*perches.length)].clone().add(V((random()-.5)*.5,.14,(random()-.5)*.5)),.30+random()*.26,random()*Math.PI*2,1,(i+random())/900);if(i%40===39)yield "sleeping birds"}
  for(let i=0;i<24;i++)bird(V(Math.sin(i*2.4)*(1.15+.7*random()),-.2+i*.11,21.5+(i%6)*.55),.35+random()*.12,i*.7,2,0)
  yield "the hollow's light"
  const n=at.length/3,g=new THREE.BufferGeometry(),P16=new Int16Array(n*4),N8=new Int8Array(n*4),S16=new Int16Array(n*4),G16=new Int16Array(n*4)
  for(let i=0;i<n;i++){for(let j=0;j<3;j++){P16[i*4+j]=Math.round(at[i*3+j]*K);N8[i*4+j]=Math.round(norm[i*3+j]*127);S16[i*4+j]=Math.round(anchors[i*3+j]*K)}S16[i*4+3]=kind[i];for(let j=0;j<4;j++)G16[i*4+j]=Math.round(bark[i*4+j]*K);if(i%6000===5999)yield "its points"}
  g.setAttribute("position",new THREE.BufferAttribute(P16,4));g.setAttribute("normal",new THREE.BufferAttribute(N8,4,true));g.setAttribute("spot",new THREE.BufferAttribute(S16,4));g.setAttribute("grain",new THREE.BufferAttribute(G16,4));yield "its points"
  const faces=new Uint16Array(ix.length);for(let i=0;i<faces.length;i++)faces[i]=ix[i];g.setIndex(new THREE.BufferAttribute(faces,1))
  // The same faces in two orders. As they lie, from the far side to the near one: so it comes into sight and goes. And once it stands solid, the near side of the trunk first, so that its hidden far wall is not painted only to be covered.
  slabs.forEach((s,i)=>{s[1]=(slabs[i+1]?.[0]??ix.length)-s[0]});const [light,...skin]=slabs,rest=skin.pop(),as=list=>list.filter(s=>s[1]).map(([start,count])=>({start,count,materialIndex:0}))
  g.userData={faint:as([[0,ix.length]]),solid:as([light,...skin.reverse(),rest])};g.groups=g.userData.faint;return g
}
