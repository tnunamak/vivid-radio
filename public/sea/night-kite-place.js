// A whole lantern dragon of silk, gilded ribs and rounded clay colours. The mouth is a hole between sculpted lips, not a mask.
import {HER} from "./night-her.js"
export const GATE = [0, 4.8, 19], BOX = [-20,-3,-34,20,30,24]
export function* makeLantern({THREE, scene, keep, her}) {
  const p=[], n=[], c=[], part=[], index=[], v=new THREE.Vector3(), w=new THREE.Vector3(), O=new THREE.Vector3(), S=new THREE.Vector3(), e=new THREE.Euler(), q=new THREE.Quaternion()
  const add=(g,at,scale,rot,col,k=0)=>{ const P=g.attributes.position, N=g.attributes.normal, off=p.length/3; q.setFromEuler(e.set(...rot)); O.set(...at); S.set(...scale); for(let i=0;i<P.count;i++){ v.fromBufferAttribute(P,i); v.multiply(S).applyQuaternion(q).add(O); p.push(v.x,v.y,v.z); w.fromBufferAttribute(N,i).divide(S).applyQuaternion(q).normalize(); n.push(w.x,w.y,w.z); c.push(...col); part.push(k) } for(const i of g.index.array)index.push(off+i); g.dispose() }
  const red=[.73,.040,.014], dark=[.29,.015,.026], orange=[1,.25,.026], gold=[1,.60,.12], jade=[.075,.34,.21], cream=[1,.74,.28], black=[.025,.012,.025]
  const oval=(at,s,col,k=0,rot=[0,0,0])=>add(new THREE.SphereGeometry(1,12,8),at,s,rot,col,k)
  const ring=(at,s,col,k=0,rot=[0,0,0],tube=.08)=>add(new THREE.TorusGeometry(1,tube,6,28),at,s,rot,col,k)
  const tube=(pts,r,col,k=0)=>{ const curve=new THREE.CatmullRomCurve3(pts.map(a=>new THREE.Vector3(...a))); add(new THREE.TubeGeometry(curve,12,r,5,false),[0,0,0],[1,1,1],[0,0,0],col,k) }
  // Muzzle crowns the actual opening. Its cheeks wrap around it from front and sideways.
  oval([0,13.7,12],[11,7.1,8.3],red); yield "lantern crown"
  oval([0,11.4,18],[7.8,2.25,4.6],orange,.2); yield "upper lip"
  oval([0,-.6,15.6],[7.8,1.6,6.7],red); yield "lower lip"
  ring([0,4.8,18.2],[4.75,5.45,4.2],gold,.5,[0,0,0],.115); yield "mouth rim"
  ring([0,4.8,13.9],[4.35,5.05,3.5],dark,.15,[0,0,0],.11); yield "deep rim"
  for(const s of [-1,1]){
    oval([s*8.8,5.9,12.4],[4.45,7.15,7.5],red); yield "cheek"
    oval([s*9.9,13.45,13.5],[4.9,4.35,5.9],dark); yield "round brow"
    oval([s*8.4,14.9,17.6],[3.25,2.6,1.4],gold,.35); yield "eye rim"
    oval([s*8.4,14.95,18.72],[2.6,2.0,.65],cream,.65); yield "friendly eye"
    oval([s*8.0,14.7,19.1],[1.05,1.2,.55],black); yield "pupil"
    oval([s*7.65,15.28,19.45],[.31,.35,.25],[1,.91,.69],1); yield "glint"
    oval([s*3.1,11.75,21.7],[1.25,.72,.55],dark); yield "nostril"
    tube([[s*6,18,10],[s*7.6,22,7],[s*10.1,26,4],[s*9.9,27.8,2]],.68,gold); yield "antler"
    tube([[s*8,22,7],[s*11.7,23.4,7],[s*13.15,25,5]],.40,gold); yield "antler fork"
    for(let j=0;j<6;j++){ const a=-.17+j*.36, x=s*(10.5+3.4*Math.sin(a)), y=6.1+j*2.4; tube([[x,y,10],[s*(15.2+j*.32),y+1,4],[s*(16.7+j*.18),y-2,-1],[s*(15.9+j*.20),y-3.4,-5]],.36,j%3===0?jade:orange,.11); yield "silk mane" }
    tube([[s*5.1,9,19],[s*9,10.5,21],[s*16.5,10.75,18],[s*18.5,8.2,13]],.23,gold,.15); yield "whisker"
    for(let j=0;j<3;j++){ const y=3.6+j*2.15, z=11.4-j*2.8; oval([s*(2.65+j*.24),y,z],[.75,1.0,.77],orange,.72); ring([s*(2.65+j*.24),y,z],[.78,.80,.80],gold,.30,[Math.PI/2,0,0],.065); yield "throat lantern" }
  }
  // A sinuous lantern body returns behind the head, not a plane which ends in the air.
  for(let j=0;j<24;j++){const a=j/23, x=12*Math.sin(a*6.5)*Math.sin(Math.PI*a), y=12+8*Math.sin(a*4.5)+3*a, z=5-36*a, r=(2.8-1.9*a)*(1-.40*a*a);
    oval([x,y,z],[r*1.18,r,r*.90],j%4===1?orange:red,.85+a); yield "body silk"
    ring([x,y,z],[r*1.21,r*1.02,r],gold,.45+a,[0,0,0],.046); yield "body hoop"
  }
  let g=keep(new THREE.BufferGeometry()); g.setAttribute("position",new THREE.Float32BufferAttribute(p,3)); yield "lantern list"; g.setAttribute("normal",new THREE.Float32BufferAttribute(n,3)); g.setAttribute("aDye",new THREE.Float32BufferAttribute(c,3)); g.setAttribute("aPart",new THREE.Float32BufferAttribute(part,1)); g.setIndex(index); yield "lantern list"
  const u={...her.u,uAwake:{value:0},uAlpha:{value:1},uTime:{value:0}}
  const material=keep(new THREE.ShaderMaterial({uniforms:u,toneMapped:false,transparent:true,depthWrite:true,
    vertexShader:`attribute vec3 aDye; attribute float aPart; varying vec3 vW,vN,vDye; varying float vPart; void main(){vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vDye=aDye; vPart=aPart; gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:HER+`varying vec3 vW,vN,vDye; varying float vPart; uniform float uAwake,uAlpha,uTime; void main(){ vec3 n=normalize(vN); float lam=.32+.68*max(0.,dot(n,normalize(vec3(.25,.45,1.)))); float rim=pow(max(0.,1.-abs(dot(n,normalize(cameraPosition-vW)))),2.); float ribs=.78+.22*smoothstep(.22,.72,abs(sin(vW.x*1.3+vW.z*.32+vW.y*.20))); float wake=mix(.30+.25*(1.-smoothstep(.9,1.8,vPart)),1.12,uAwake); float inner=mix(.20,.85,smoothstep(.05,.95,vPart))*wake; vec3 col=vDye*(lam*ribs*1.12+inner+.11*sin(vW.z*.36+uTime*.7)*inner)+vec3(.035,.06,.10)*rim+her(vW,n)*vDye*.64; if(uAlpha<.003)discard; gl_FragColor=vec4(col,uAlpha);}`}))
  const mesh=new THREE.Mesh(g,material); mesh.frustumCulled=false; mesh.renderOrder=9; scene.add(mesh); return {mesh,u}
}
