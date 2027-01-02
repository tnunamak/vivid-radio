import {HER, createHer} from "./night-her.js"
const sat=x=>Math.max(0,Math.min(1,x)), ease=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)}, soft=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*k*(10+k*(-15+6*k))}
const VERT=`attribute vec3 aTint; attribute float aKind; uniform float uTurn,uExit; varying vec3 vW,vN,vTint; varying float vKind;
void main(){vec3 p=position,n=normal; float k=uExit; if(aKind<.5){p.xz=(p.xz-vec2(0.,12.))*(1.+.15*k)+vec2(0.,12.);p.y*=1.-.26*k;}else if(aKind<1.5){p.y-=5.8*k; p.z+=(max(0.,p.y-22.)*.18*k);} float sway=.045*sin(uTurn*.6+p.y*.45);p.x+=sway;vW=p;vN=n;vTint=aTint;vKind=aKind;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const FRAG=HER+`varying vec3 vW,vN,vTint; varying float vKind; uniform float uOutside,uTurn;
void main(){if(uOutside<.002)discard;vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.), L=normalize(vec3(-.75,-.28,.55));float key=max(0.,dot(n,L)), fill=.22+.38*max(0.,dot(n,normalize(vec3(.6,.7,-.5))));
float r=length(vW.xz-vec2(0.,12.)), seam=atan(vW.x,vW.z-12.)*54.+vW.y*.42;float fibre=1.+.055*sin(seam)*(1.-smoothstep(.2,2.,fwidth(seam)));vec3 c=vTint*(.22+fill+.86*key)*fibre;
if(vKind<.5){float inner=exp(-abs(vW.x)*.11)*exp(-abs(vW.z-23.)*.08)*(1.-smoothstep(2.,12.,vW.y));c+=vec3(.65,.27,.07)*inner*.55; c+=vec3(.12,.09,.06)*pow(max(0.,dot(n,normalize(vec3(.1,-.3,1.)))),4.);}
if(vKind>1.5)c+=vec3(.75,.30,.07)*.65;
c+=vTint*her(vW,n);gl_FragColor=vec4(c*uOutside,uOutside);}`
export function* exterior(THREE,scene,kept){const pos=[],nor=[],tint=[],kind=[],ix=[], C=new THREE.Color(), center=new THREE.Vector3(), aim=new THREE.Vector3(), oldQ=new THREE.Quaternion(), temp=new THREE.PerspectiveCamera(), her=createHer(THREE,{tall:2.2}); const u={...her.u,uOutside:{value:1},uTurn:{value:0},uExit:{value:0}}
  const put=(p,n,c,k)=>{pos.push(p.x,p.y,p.z);nor.push(n.x,n.y,n.z);tint.push(c.r,c.g,c.b);kind.push(k)}
  // A deep fluted skirt, its doorway cut between two cloth folds: no plane across the opening.
  const r0=20, rows=24, seg=112, p=new THREE.Vector3(), n=new THREE.Vector3(); C.setRGB(.58,.53,.43)
  for(let j=0;j<=rows;j++){const f=j/rows,y=23*f,r=mix(r0,2.7,Math.pow(f,.76)),gap=.30*(1-ease(.50,.90,f))
    for(let i=0;i<=seg;i++){const q=gap+(Math.PI*2-2*gap)*i/seg, fold=Math.cos(q*19+f*3.2)+.38*Math.cos(q*37-f*2), R=r+(1.20*(1-f)+.11)*fold, h=y+.45*Math.sin(q*9+f)*Math.sin(Math.PI*f)
      p.set(Math.sin(q)*R,h,12+Math.cos(q)*R);n.set(Math.sin(q),.56,Math.cos(q)).normalize();const c=C.clone().multiplyScalar(.82+.15*Math.cos(q*19+f*3.2)+.12*Math.sin(q*7));put(p,n,c,0);if(j&&i){const a=j*(seg+1)+i,b=a-seg-1;ix.push(b-1,a-1,b,b,a-1,a)}}
    if(j%3===2)yield "cloth"}
  // Recompute normals from the deep folds before adding the objects.
  const clothCount=pos.length/3,g0=new THREE.BufferGeometry();g0.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g0.setIndex(ix);g0.computeVertexNormals();nor.splice(0,nor.length,...g0.attributes.normal.array);g0.dispose();yield "cloth"
  const append=(g,x,y,z,sx,sy,sz,c,k=1,rot=0)=>{g.scale(sx,sy,sz);if(rot)g.rotateZ(rot);g.translate(x,y,z);const p=g.attributes.position,n=g.attributes.normal,i=g.index,base=pos.length/3;C.setRGB(...c);for(let j=0;j<p.count;j++)put(center.fromBufferAttribute(p,j),aim.fromBufferAttribute(n,j),C,k);if(i)for(let j=0;j<i.count;j++)ix.push(base+i.getX(j));else for(let j=0;j<p.count;j++)ix.push(base+j);g.dispose()}
  const ell=(x,y,z,a,b,c,col,k=1,turn=0)=>append(new THREE.SphereGeometry(1,16,12),x,y,z,a,b,c,col,k,turn)
  const limb=(a,b,r1,r2,col)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),g=new THREE.CylinderGeometry(r2,r1,d.length(),10,3);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));const M=A.add(B).multiplyScalar(.5);append(g,M.x,M.y,M.z,1,1,1,col)}
  const dress=[.39,.35,.28], skin=[.38,.19,.11], hair=[.06,.033,.025]
  ell(0,26.4,12,2.6,4.6,1.55,dress);yield "figure";ell(0,31,12,3.3,2.6,1.55,dress);limb([0,31.5,12],[0,35.2,12],.86,.61,skin);ell(0,37,12,.99,1.44,1.04,skin);ell(0,37.5,11.63,1.05,1.12,1.12,hair);ell(0,38.6,11.3,.66,.65,.7,hair);yield "figure"
  for(const s of [-1,1]){limb([s*2.4,31,12],[s*5.0,34.5,12.2],.74,.58,dress);limb([s*5,34.5,12.2],[s*5.3,39.2,12.8],.57,.36,skin);ell(s*5.2,40.2,12.9,.44,1.2,.39,skin,1,s*.20);yield "arms"}
  // The inner folds are close to the gate, but the middle stays open. Low amber folds / petals recede inside.
  for(const s of [-1,1])for(let i=0;i<3;i++){ell(s*(5.1+i*.9),6.2+i*.4,26-i*4,1.05+i*.15,6.1,2.5,[.44-i*.06,.29-i*.04,.17-i*.02],2,s*.10);yield "inner folds"}
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));g.setAttribute("aTint",new THREE.Float32BufferAttribute(tint,3));g.setAttribute("aKind",new THREE.Float32BufferAttribute(kind,1));g.setIndex(ix);g.computeBoundingBox();const mat=new THREE.ShaderMaterial({uniforms:u,vertexShader:VERT,fragmentShader:FRAG,side:THREE.DoubleSide,transparent:true,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});const mesh=new THREE.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=0;scene.add(mesh);kept.push(g,mat);yield "outside"
  const SHUT=[-24,-1,-13,24,44,35],WIDE=[-26,-1,-15,26,44,37],site={gate:[0,4,32],box:SHUT.slice(),stay:false,glow:.22,see};let gone=-1,seenOwn=0,released=false
  function see(e,own,open,she){const mine=own<.9999;if(mine&&gone<0){if(released&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own}
    if(mine&&gone>=0){const fly=soft(0,5.6,gone),hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone)),dx=-e.position.x*hold,dy=5*fly,dz=150*fly;const previous=e.position.clone(),q=e.quaternion.clone();e.position.x+=dx;e.position.y+=dy;e.position.z+=dz;temp.position.copy(e.position);temp.lookAt(0,19,12);e.quaternion.slerp(temp.quaternion,ease(.5,3.5,gone)*(1-ease(9,12,gone)));e.updateMatrixWorld(); // express all exterior points in original camera frame for the stage scissor
      const inv=e.quaternion.clone().invert(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<8;i++){const vv=new THREE.Vector3(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).sub(e.position).applyQuaternion(inv).applyQuaternion(q).add(previous);for(let j=0;j<3;j++){const v=vv.getComponent(j);lo[j]=Math.min(lo[j],v);hi[j]=Math.max(hi[j],v)}}for(let i=0;i<3;i++){site.box[i]=lo[i];site.box[i+3]=hi[i]}if(she)she.sub(previous).applyQuaternion(q.clone().invert()).applyQuaternion(e.quaternion).add(e.position)}
    u.uOutside.value=mine?(gone>=0?Math.max(1-own,ease(0,3.8,gone)):1-ease(.25,1,own)):0;u.uExit.value=gone<0?0:ease(.3,3.8,gone);mesh.visible=u.uOutside.value>.002;if(she){her.u.uHerAt.value.set(she.x,she.y,she.z,her.radius);her.u.uHerLight.value.w=1/Math.max(.01,her.radius*her.reach)**2}}
  return {site,mesh,u,step(dt,m,h,eye){u.uTurn.value+=dt;if(m.release>.15||m.after>.8)released=true;if(gone>=0)gone+=dt;her.step(h,eye,dt);see(eye,1,1)}, get gone(){return gone}}
}
const mix=(a,b,k)=>a+(b-a)*k
