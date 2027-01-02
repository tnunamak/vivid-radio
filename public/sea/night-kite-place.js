// A lantern of vermilion silk stretched over split bamboo; old gilding, stitched ribs, a quiet dragon with a real throat.
import {HER} from "./night-her.js"
export const GATE = [0,4.8,19], BOX = [-20,-3,-34,20,30,24]
const mix=(a,b,t)=>a+(b-a)*t
export function* makeLantern({THREE,scene,keep,her}) {
  const P=[],N=[],C=[],U=[],K=[],L=[],H=[],I=[], O=new THREE.Vector3(),S=new THREE.Vector3(),v=new THREE.Vector3(),n=new THREE.Vector3(),q=new THREE.Quaternion(),e=new THREE.Euler()
  const red=[.48,.022,.013], wine=[.24,.009,.019], scarlet=[.64,.043,.012], ochre=[.72,.36,.075], bronze=[.42,.20,.047], jade=[.052,.22,.16], amber=[.91,.36,.062], shade=[.045,.013,.018]
  const append=(g,at,scale,rotation,dye,kind,lit,key=0)=>{const a=g.attributes.position,b=g.attributes.normal,f=g.attributes.uv,off=P.length/3;O.set(...at);S.set(...scale);q.copy(rotation)
    for(let j=0;j<a.count;j++){v.fromBufferAttribute(a,j).multiply(S).applyQuaternion(q).add(O);P.push(v.x,v.y,v.z);n.fromBufferAttribute(b,j).divide(S).applyQuaternion(q).normalize();N.push(n.x,n.y,n.z);U.push(f.getX(j),f.getY(j));C.push(...dye);K.push(kind);L.push(lit);H.push(key)}for(const i of g.index.array)I.push(off+i);g.dispose()}
  const plain=new THREE.Quaternion(), rot=(x,y,z)=>new THREE.Quaternion().setFromEuler(e.set(x,y,z))
  const spline=(p,a,b,c,t)=>.5*((2*a)+(-p+b)*t+(2*p-5*a+4*b-c)*t*t+(-p+3*a-3*b+c)*t*t*t)
  // Long sections [x,y,z, horizontal radius, vertical radius]; UVs follow the fabric, so ribs and painting follow the volume.
  const loft=(rows,dye,kind=0,lit=.5,turn=plain,at=[0,0,0],key=0,div=3,around=28)=>{const ps=[],uv=[],ix=[],M=(rows.length-1)*div
    for(let i=0;i<=M;i++){const j=Math.min(rows.length-2,Math.floor(i/div)),t=i/div-j, a=rows[j],b=rows[j+1],prev=rows[Math.max(0,j-1)],next=rows[Math.min(rows.length-1,j+2)],r=a.map((x,k)=>spline(prev[k],x,b[k],next[k],t))
      for(let k=0;k<=around;k++){const w=k/around*Math.PI*2; ps.push(r[0]+Math.max(.018,r[3])*Math.cos(w),r[1]+Math.max(.018,r[4])*Math.sin(w),r[2]);uv.push(i/M,k/around)}}
    for(let i=0;i<M;i++)for(let j=0;j<around;j++){const a=i*(around+1)+j,b=a+around+1;ix.push(a,a+1,b,b,a+1,b+1)}
    const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(ps,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();append(g,at,[1,1,1],turn,dye,kind,lit,key)}
  const ring=(at,s,dye,kind=1,lit=.15,r=plain,tube=.030,around=24,radial=5)=>append(new THREE.TorusGeometry(1,tube,radial,around),at,s,r,dye,kind,lit)
  const lamp=(at,s,key)=>append(new THREE.SphereGeometry(1,10,6),at,s,plain,amber,4,.95,key)
  const tube=(pts,r0,r1,dye,kind=1,lit=.15,key=0,m=12,h=5)=>{const curve=new THREE.CatmullRomCurve3(pts.map(a=>new THREE.Vector3(...a))),fr=curve.computeFrenetFrames(m),ps=[],uv=[],ix=[],a=new THREE.Vector3()
    for(let j=0;j<=m;j++){const t=j/m;curve.getPointAt(t,a);let r=mix(r0,r1,t)*(1+.05*Math.sin(t*19));for(let i=0;i<=h;i++){const w=i/h*2*Math.PI,x=Math.cos(w)*r,y=Math.sin(w)*r,b=fr.normals[j],c=fr.binormals[j];ps.push(a.x+x*b.x+y*c.x,a.y+x*b.y+y*c.y,a.z+x*b.z+y*c.z);uv.push(t,i/h)}}for(let j=0;j<m;j++)for(let i=0;i<h;i++){const a=j*(h+1)+i,b=a+h+1;ix.push(a,b,a+1,b,b+1,a+1)}
    let g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(ps,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();append(g,[0,0,0],[1,1,1],plain,dye,kind,lit,key)}
  // A long muzzle runs out of the wide lofty skull, not a row of spheres. Its underside is above the mouth.
  loft([[0,14.9,-1,.15,.15],[0,15.2,2,6,4.9],[0,15.4,6,10,6.05],[0,15.7,10,10.6,6.2],[0,14.9,14,9.4,5.4],[0,13.2,18,7.6,3.75],[0,12.9,21,5.8,3.25],[0,12.3,23.2,3.5,1.7],[0,12.0,23.5,.10,.10]],red,0,.82,plain,[0,0,0],.17);yield "long head"
  // The lower jaw is a tapered shallow boat of silk. Two separate lips, not a horseshoe.
  loft([[0,-.6,1,.1,.1],[0,-.75,6,4.2,.85],[0,-.72,12,6.1,.95],[0,-.85,17,6.9,1.0],[0,-.78,20.8,4.7,.94],[0,-.62,22,.1,.1]],wine,0,.52,plain,[0,0,0],.8,3,24);yield "lower jaw"
  tube([[-5.4,9.65,19],[-3.2,9.53,20.2],[0,9.72,21.35],[3.2,9.53,20.2],[5.4,9.65,19]],.15,.15,wine,0,.4);yield "upper silk seam"
  tube([[-5.3,.00,18],[-3.1,.12,20.25],[0,.17,21.2],[3.1,.12,20.25],[5.3,.00,18]],.12,.12,wine,0,.38);yield "lower silk seam"
  for(const s of [-1,1]){
    loft([[s*6,6,2,.12,.12],[s*8.2,6.4,5,3.65,5.7],[s*9.4,6.6,9,4.7,6.4],[s*8.8,5.8,14,4.25,5.75],[s*6.7,4.9,19,3.0,4.75],[s*5.6,5,21,1.6,3.6],[s*5.1,5.7,22.2,.1,.1]],scarlet,0,.67,plain,[0,0,0],1+s*.2,3,24);yield "silk cheek"
    // Carved brow ridge swings back above a long almond lens, with a heavy overhanging lid.
    tube([[s*3.8,17.45,19.7],[s*6.0,18.7,19.0],[s*8.3,18.5,17.7],[s*10.8,18,15.8],[s*12.2,16.9,13.5]],.52,.17,red,0,.44);yield "brow ridge"
    const p=[],uv=[],idx=[],M=16,A=6;for(let j=0;j<=M;j++){const x=2*j/M-1,arch=Math.pow(Math.max(.005,1-x*x),.68);for(let i=0;i<=A;i++){const y=2*i/A-1; p.push(s*(7.15+2.7*x),16.55+.22*x+(y*.73-.12)*arch,19.1-1.06*x+.42*arch*(1-y*y));uv.push(j/M,i/A)}}for(let j=0;j<M;j++)for(let i=0;i<A;i++){const a=j*(A+1)+i,b=a+A+1;idx.push(a,b,a+1,b,b+1,a+1)}
    let eye=new THREE.BufferGeometry();eye.setAttribute("position",new THREE.Float32BufferAttribute(p,3));eye.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));eye.setIndex(idx);eye.computeVertexNormals();append(eye,[0,0,0],[1,1,1],plain,amber,2,.82,s);yield "amber almond"
    tube([[s*4.5,16.31,20.18],[s*5.6,17.00,20.0],[s*7.15,17.31,19.65],[s*8.8,17.15,18.85],[s*9.85,16.75,18.06]],.23,.10,wine,0,.32);yield "heavy eyelid"
    tube([[s*4.5,16.31,20.15],[s*6.0,15.85,19.95],[s*7.15,15.70,19.58],[s*9.85,16.75,18.04]],.11,.06,bronze,1,.14);yield "lower eye edge"
    tube([[s*1.85,12.55,23.08],[s*2.85,12.82,22.88],[s*3.35,13.1,22.45]],.14,.05,shade,1,.06);yield "soft painted nostril"
    tube([[s*5.8,20.35,8],[s*7.2,22.8,6],[s*9.0,25.2,3],[s*8.85,28.5,.5]],.57,.045,ochre,1,.20);yield "gilded wood antler"
    tube([[s*7.55,23.7,5],[s*10.3,24.4,5.9],[s*12.5,26.4,4.3]],.34,.035,bronze,1,.16);yield "antler fork"
    tube([[s*4.8,10.1,20.2],[s*8.3,11.5,21.5],[s*13.8,12.1,19.6],[s*17.7,10.8,14.4]],.105,.028,ochre,1,.15);yield "thin whisker"
    // Flat silk streamers from the cheeks and skull. Each hangs, folds in the middle, narrows away into shadow.
    for(let j=0;j<12;j++){const t=j/11,ps=[],uv=[],ix=[],m=12, key=s*13+j, x0=s*(9.2+1.5*Math.sin(t*Math.PI)),y0=7.9+12*t,z0=8-2*t
      for(let i=0;i<=m;i++){const a=i/m, width=(.46+.60*Math.sin(t*2.5))*(.55+.45*Math.sin(a*Math.PI))*(1-.88*a);for(const side of [-1,0,1]){ps.push(x0+s*(4.8+2.2*Math.sin(t*5))*Math.sin(a*2.25)+side*width*.38,y0+(2.6*(t-.45))*a-5.4*a*a+side*width,z0-8.8*a+side*width*.42+.25*Math.sin(a*7+t*12));uv.push(a,(side+1)/2)}}for(let i=0;i<m;i++)for(let j=0;j<2;j++){const a=i*3+j,b=a+3;ix.push(a,b,a+1,b,b+1,a+1)}
      const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(ps,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();append(g,[0,0,0],[1,1,1],plain,j%7===4?jade:j%4===0?ochre:scarlet,3,.35,key);yield "silk ribbon"}
  }
  // Five frames deep inside the mouth. None in the plane of the entrance. Their silk wall is open at both ends.
  const throat=[[0,4.8,-9,4.45,5.1],[0,4.8,-4,4.40,5.12],[0,4.8,1,4.45,5.16],[0,4.8,6,4.50,5.2],[0,4.8,11,4.50,5.2],[0,4.8,15,4.45,5.2]]
  loft(throat,wine,0,.45,plain,[0,0,0],3,2,32);yield "open throat cloth"
  for(let j=0;j<5;j++){const z=14-j*5;ring([0,4.8,z],[4.35,5.1,2.4],bronze,1,.28,plain,.032);yield "bamboo throat frame"
    for(const s of [-1,1]){const x=s*(2.7+.36*Math.sin(j*2.1)),y=7.25+.75*Math.sin(j*1.8);lamp([x,y,z-.9],[.43,.64,.43],j+s*.4);ring([x,y+.45,z-.9],[.34,.34,.34],ochre,1,.23,rot(Math.PI/2,0,0),.055,16,4);yield "individual throat flame"}}
  // Lanterns thread a long curve along the shoulder, outside the silhouette and then high behind it. Taper, do not end in a cut.
  const path=new THREE.CatmullRomCurve3([[0,16,3],[9,17,-2],[15.2,18.9,-8],[16.5,22,-14],[9,24,-21],[-4.5,22,-25],[-13.5,16.4,-29],[-12,13.5,-32]].map(a=>new THREE.Vector3(...a))),last=new THREE.Vector3(),a=new THREE.Vector3(),zAxis=new THREE.Vector3(0,0,1)
  for(let j=0;j<25;j++){const t=j/24,at=path.getPointAt(t,new THREE.Vector3()),r=mix(2.45,.50,t),turn=new THREE.Quaternion().setFromUnitVectors(zAxis,path.getTangentAt(t,new THREE.Vector3()).normalize());const len=mix(1.8,.72,t)
    loft([[0,0,-len,.12,.12],[0,0,-len*.73,r*.82,r*.82],[0,0,0,r,r*.92],[0,0,len*.73,r*.82,r*.82],[0,0,len,.12,.12]],j%6===2?ochre:j%5===3?wine:scarlet,0,.95,turn,at.toArray(),4+t,1,12);yield "one lantern"
    if(j){a.copy(last).lerp(at,.5);tube([last.toArray(),a.toArray(),at.toArray()],.075,.055,bronze,1,.10,0,6,4);yield "thread bamboo"}last.copy(at)
  }
  const g=keep(new THREE.BufferGeometry());g.setAttribute("position",new THREE.Float32BufferAttribute(P,3));yield "lantern arrays";g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3));g.setAttribute("aDye",new THREE.Float32BufferAttribute(C,3));yield "lantern arrays";g.setAttribute("aUV",new THREE.Float32BufferAttribute(U,2));g.setAttribute("aKind",new THREE.Float32BufferAttribute(K,1));g.setAttribute("aLight",new THREE.Float32BufferAttribute(L,1));g.setAttribute("aKey",new THREE.Float32BufferAttribute(H,1));g.setIndex(I);yield "lantern arrays"
  const u={...her.u,uAwake:{value:0},uAlpha:{value:1},uTime:{value:0}}
  const material=keep(new THREE.ShaderMaterial({uniforms:u,toneMapped:false,transparent:true,premultipliedAlpha:true,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:true,
    vertexShader:`attribute vec3 aDye; attribute vec2 aUV; attribute float aKind,aLight,aKey; uniform float uTime; varying vec3 vW,vN,vDye; varying vec2 vUV; varying float vKind,vLight,vKey; void main(){vec3 p=position; if(aKind>2.5&&aKind<3.5){float w=aUV.x*aUV.x; p+=vec3(.24*sin(uTime*.66+aKey+aUV.x*3.),.42*sin(uTime*.47+aKey*1.35-aUV.x*4.),.25*cos(uTime*.58+aKey*.75+aUV.x*4.))*w;} vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vDye=aDye;vUV=aUV;vKind=aKind;vLight=aLight;vKey=aKey;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:HER+`varying vec3 vW,vN,vDye; varying vec2 vUV; varying float vKind,vLight,vKey; uniform float uAwake,uAlpha,uTime;
float line(float d,float w){float a=max(fwidth(d),.004);return (1.-smoothstep(w,w+a*1.3,abs(d)))*min(1.,w/a*1.4);}
void main(){vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),view=normalize(cameraPosition-vW);vec2 p=vUV;
 float side=.17+.83*pow(max(0.,dot(n,normalize(vec3(-.55,.65,.48)))),1.25),rim=pow(max(0.,1.-abs(dot(n,view))),2.5),back=pow(max(0.,dot(-n,normalize(vec3(.17,.55,-.81)))),2.);
 float near_=1.-smoothstep(.14,.42,max(fwidth(p.x*48.),fwidth(p.y*78.))), grain=1.+near_*.085*sin(p.x*301.+p.y*37.+sin(p.y*117.)*2.)*sin(p.y*491.-p.x*19.);
 float uneven=.5+.5*sin(p.y*31.415+.64*sin(p.x*7.+vKey)+.19*sin(p.y*43.));float warp=p.y*18.+.48*sin(p.y*6.283+vKey)+.32*sin(p.y*16.+p.x*3.)+.10*sin(p.x*8.+p.y*5.+vKey);
 float ribs=line(fract(warp+.5)-.5,.034+.012*uneven),hoop=line(fract(p.x*6.+.07*sin(p.y*6.28))-.5,.022),seam=max(ribs,hoop*.85);
 // A patch of silk lies close to a lamp; the folds, seam shadows and worn scale/cloud paint stretch with its weave.
 float hot=exp(-pow(abs(p.x-.51+.12*sin(p.y*6.28+vKey))*2.0,2.))*(.42+.58*uneven);
 if(vKind<.5&&abs(vKey-3.)<.01)hot=(.30+.70*exp(-pow(abs(fract(p.x*5.+.5)-.5)*3.1,2.)))*(.38+.62*uneven)*mix(.38,1.,p.x);
 float awake=vKey>3.8?mix(.15+.19*(1.-smoothstep(4.,4.9,vKey)),1.05,uAwake):mix(.60,1.0,uAwake);
 float lift=(.1+1.20*hot*vLight)*awake;float fold=.64+.36*uneven;
 vec2 cell=vec2(fract(p.y*11.+.5*mod(floor(p.x*9.),2.))-.5,fract(p.x*9.));float scales=line(length(vec2(cell.x,(cell.y-.04)*.83))-.47,.035);
 float cloud=abs(sin(p.y*6.283*4.+1.5*sin(p.x*17.)+.65*sin(p.x*31.))-sin(p.x*11.+vKey)*.53);
 float mark=mix(scales,line(cloud-.16,.052),smoothstep(.37,.75,.5+.5*sin(p.x*10.+vKey)));
 float worn=smoothstep(.08,.80,.5+.29*sin(p.x*77.+p.y*104.)+.20*sin(p.y*211.-p.x*119.));float paint=mark*(.36+.64*worn)*(.72+.28*near_);
 vec3 dye=mix(vDye,vec3(.63,.31,.065),paint*.73),col=dye*(side*.67+lift*fold)*(1.-.74*seam)*grain+vec3(.060,.09,.13)*rim*.37+vDye*.12*back;
 if(vKind<.5&&vKey>3.8)col*=mix(.20+.47*(1.-smoothstep(4.,5.,vKey)),1.,uAwake);
 if(vKind>.5&&vKind<1.5){float streak=.66+.34*sin(p.y*38.+.45*sin(p.x*9.)+p.x*2.);col=vDye*(.21+.85*side+.22*rim)*mix(.90,streak,near_)*grain;}
 if(vKind>1.5&&vKind<2.5){vec2 q=(p-vec2(.49,.43))*vec2(1.1,1.);float r=length(q),a=atan(q.y,q.x),iris=exp(-r*r*5.7),pupil=1.-smoothstep(.055,.12,abs(q.x)+.32*abs(q.y));float stria=.5+.5*sin(a*37.+r*29.);col=mix(vec3(.33,.075,.012),vec3(1.20,.48,.064),iris*(.75+.25*stria*near_))*(.5+.5*side);col=mix(col,vec3(.014,.009,.008),pupil*.91);col+=vec3(1.,.62,.24)*.13*exp(-length(q-vec2(-.19,.2))*13.)+vec3(.1,.17,.15)*rim*.28;}
 if(vKind>2.5&&vKind<3.5){float edge=line(min(p.y,1.-p.y),.018);col=dye*(.22+.85*side+.30*rim)*(.55+.45*sin(p.y*3.14159))*(.8+.2*sin(p.x*9.+p.y*12.))+vec3(.66,.29,.07)*edge*.24;}
 if(vKind>3.5){float bulb=pow(max(.0,sin(p.y*3.14159)),.65);col=vec3(.89,.33,.049)*(.55+.82*bulb)*mix(.78,1.03,uAwake)*(1.-.24*ribs);}
 col+=her(vW,n)*mix(vDye,vec3(.8,.46,.17),.32)*.73;if(uAlpha<.003)discard;gl_FragColor=vec4(col*uAlpha,uAlpha);
}`}))
  const mesh=new THREE.Mesh(g,material);mesh.frustumCulled=false;mesh.renderOrder=9;scene.add(mesh);return {mesh,u}
}
