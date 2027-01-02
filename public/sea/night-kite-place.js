// A lantern of vermilion silk stretched over split bamboo; old gilding, stitched ribs, a quiet dragon with a real throat.
import {skin} from "./night-kite-head.js"
import {HER} from "./night-her.js"
export const GATE = [0,4.8,19], BOX = [-20,-13,-48,20,41,26]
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
  // Same carved face as the kite inside, with the opening expanded vertically, at a slight angle.
  const turn=rot(0,.13,0), pivot=new THREE.Vector3(0,0,19), trans=a=>new THREE.Vector3(...a).sub(pivot).applyQuaternion(turn).add(pivot).toArray()
  const height=y=>y<-.62?-0.2+(y+.62)*7:y<-.24?4.8+(y+.43)*26.315789:9.8+(y+.24)*9.1
  const local=(x,y,z)=>trans([x*7.25,height(y),z*8.6+8.8])
  const carved=yield* skin(true), off=P.length/3
  for(let i=0;i<carved.P.length;i+=3){const x=carved.P[i],y=carved.P[i+1],z=carved.P[i+2],j=i/3
    P.push(...local(x,y,z));n.set(carved.N[i]/7.25,carved.N[i+1]/(y<-.62?7:y<-.24?26.315789:9.1),carved.N[i+2]/8.6).applyQuaternion(turn).normalize();N.push(...n.toArray());C.push(x,y,z);U.push(z*.34+.36,y*.29+.45);K.push(5);L.push(carved.A[j]);H.push(0);if(j%250===249)yield "carved face"}
  for(let i=0;i<carved.I.length;i++){I.push(off+carved.I[i]);if(i%4000===3999)yield "face indices"}
  // The original antlers, leaf flames, mane, beard and whiskers, redrawn as bamboo and folded silk at the gate's scale.
  for(const s of [-1,1]){
    tube([[s*.36,.82,.02],[s*.52,1.30,-.22],[s*.78,1.72,-.62],[s*.92,2.30,-.86],[s*.74,2.86,-.84]].map(a=>local(...a)),.95,.13,ochre,1,.2);yield "forked horn"
    tube([[s*.66,1.52,-.42],[s*1.02,1.72,-.44],[s*1.34,2.20,-.46]].map(a=>local(...a)),.50,.10,bronze,1,.16);yield "horn fork"
    tube([[s*.84,.34,-.20],[s*1.28,.50,-.42],[s*1.72,.44,-.74]].map(a=>local(...a)),1.1,.12,scarlet,3,.45);yield "flame ear"
    tube([[s*.42,.10,1.44],[s*.78,.24,1.7],[s*1.45,.43,1.24],[s*2.25,.61,.45]].map(a=>local(...a)),.115,.032,ochre,1,.10);yield "whisker"
  }
  const ribbon=(at,dir,long,wide,dye,key)=>{const ps=[],uv=[],ix=[],M=12
    for(let i=0;i<=M;i++){const t=i/M,w=wide*(1-.88*t);for(const edge of [-1,0,1]){ps.push(...trans([at[0]+dir[0]*long*t+edge*w*.45,at[1]+dir[1]*long*t-2.0*t*t+edge*w,at[2]+dir[2]*long*t+.3*Math.sin(t*7+key)-edge*w*.25]));uv.push(t,(edge+1)/2)}}
    for(let i=0;i<M;i++)for(let j=0;j<2;j++){const a=i*3+j,b=a+3;ix.push(a,b,a+1,b,b+1,a+1)}
    const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(ps,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();append(g,[0,0,0],[1,1,1],plain,dye,3,.38,key)}
  for(let j=0;j<36;j++){const t=-.6+4.35*(j+.5)/36,x=Math.cos(t),y=Math.sin(t);ribbon([x*5.6,height(.14+y*.72),5],[x*.73,y*.36,-.93],6+2*Math.sin(j*1.4),.35+.2*Math.cos(j),j%9===6?jade:j%4===0?ochre:scarlet,j);yield "mane strip"}
  for(let j=0;j<11;j++){let x=(j/10-.5)*5;ribbon([x,-1.1,18],[x*.08,-.88,-.10],5.7-2*Math.abs(x)/2.5,.28,j%3===0?ochre:scarlet,j+50);yield "beard"}
  // A folded lower lip runs into both cheeks. Its gold piping curls back to the whiskers.
  loft([[0,-.3,10,4.6,1.65],[0,-.6,15,4.2,1.4],[0,-.86,19,3.6,1.05],[0,-.86,21.4,2.6,.82],[0,-.82,22.1,.05,.05]],red,0,.8,turn,trans([0,0,0]),1,3,24)
  yield "folded chin"
  for(const s of [-1,1]){
    const edge=[[0,-.47,22],[s*2.8,-.4,21.4],[s*4,-.1,18.1],[s*4.8,1.6,15.4],[s*5.3,5,14.1],[s*5.45,9.9,14.8],[s*4,11.1,18.5]].map(trans)
    tube(edge,.50,.76,scarlet,0,.85,1,24,9);yield "corner of the smile"
    tube(edge.map(([x,y,z])=>[x,y+.18,z+.45]),.10,.14,ochre,1,.2,0,24,6);yield "gold lip"
  }
  // Tapered ivory points grow from the curved upper gum. Leave the flight path clear.
  const ivory=[.90,.58,.21]
  for(const s of [-1,1]){
    tube([[0,10.6,22.5],[s*1.8,10.45,21.8],[s*3.45,10.45,19.7],[s*4.2,11,17.8]].map(trans),.46,.52,wine,0,.65)
    yield "upper gum"
    for(let j=0;j<4;j++){
      const x=s*(.48+.91*j),z=22.42-.24*x*x,tip=j===3?1.92:.80+.12*j
      tube([[x,10.7,z],[x,10.18,z+.04],[x*.98,10.34-tip*.65,z-.06],[x*.91,10.34-tip,z-.32]].map(trans),j===3?.52:.41,.025,ivory,1,.2,0,8,8)
      yield "ivory point"
    }
  }
  // The tongue is a thin folded length of silk, lying on the floor and tapering into the throat.
  loft([[0,-.90,4,.35,.07],[0,-.64,9,2.2,.22],[0,-.52,16,3.4,.20],[0,-.50,20,2.8,.18],[0,-.65,22,.4,.10]],scarlet,0,.38,turn,trans([0,0,0]),.8,2,20);yield "tongue carpet"
  // Four concentric bamboo reeds with taut silk between them. The lit scene is at the very back, beyond the reeds.
  // The face is turned a little and the throat is not: so its rim goes over with the face, and ends inside the skin all the way round.
  const throat=[[0,4.8,-19.12,4.91,5.77],[0,4.8,-15,5.45,6.65],[0,4.8,-10,5.45,6.65],[0,4.8,0,5.50,6.7],[0,4.8,5,5.50,6.7],[-.8,4.95,10.5,5.47,6.5]]
  loft(throat,wine,0,.49,plain,[0,0,0],3,2,32);yield "deep throat"
  for(let j=0;j<4;j++){const z=6-j*5;ring([0,4.8,z],[5.35,6.5,2.5],bronze,1,.25,plain,.025);yield "bamboo throat frame"
    for(const s of [-1,1]){const x=s*3.8,y=8.65+.40*Math.sin(j*1.8);lamp([x,y,z-.75],[.36,.52,.36],j+s*.4);yield "throat lantern"}}
  // Curved miniature sky overlaps the dark lacquered throat at the far ring; no bare sea between.
  const ps=[],uv=[],ix=[],R=20,A=40
  for(let j=0;j<=R;j++){const r=j/R;for(let i=0;i<=A;i++){const a=i/A*Math.PI*2,x=r*Math.cos(a),y=r*Math.sin(a);ps.push(x*5.15,4.8+y*6.05,-24+5*r*r);uv.push(x*.5+.5,y*.5+.5)}}
  for(let j=0;j<R;j++)for(let i=0;i<A;i++){const a=j*(A+1)+i,b=a+A+1;if(j)ix.push(a,b,a+1);ix.push(b,b+1,a+1)}
  const vista=new THREE.BufferGeometry();vista.setAttribute("position",new THREE.Float32BufferAttribute(ps,3));vista.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));vista.setIndex(ix);vista.computeVertexNormals();append(vista,[0,0,0],[1,1,1],plain,wine,6,.4);yield "distant evening"
  // A single rising S, the same kind of silk discs and three cords as the dragon in the sky.
  const path=new THREE.CatmullRomCurve3([[0,15,2],[1,21,-2],[5,26,-7],[11,29,-13],[13,27,-20],[5,24,-27],[-8,20,-32],[-13,16,-38],[-9,14,-45]].map(a=>new THREE.Vector3(...a))),last=new THREE.Vector3(),a=new THREE.Vector3(),zAxis=new THREE.Vector3(0,0,1)
  for(let j=0;j<28;j++){const t=j/27,at=path.getPointAt(t,new THREE.Vector3()),r=mix(3.05,.40,t),turn=new THREE.Quaternion().setFromUnitVectors(zAxis,path.getTangentAt(t,new THREE.Vector3()).normalize()),len=mix(1.3,.38,t)
    loft([[0,0,-len,.12,.12],[0,0,-len*.6,r*.84,r*.84],[0,0,0,r,r*.92],[0,0,len*.6,r*.84,r*.84],[0,0,len,.12,.12]],j%6===2?ochre:j%5===3?wine:scarlet,0,.78,turn,at.toArray(),4+t,1,12);yield "silk body ring"
    if(j){a.copy(last).lerp(at,.5);tube([last.toArray(),a.toArray(),at.toArray()],.075,.055,bronze,1,.10,4+t,6,4);yield "bamboo cord"}last.copy(at)
  }
  const g=keep(new THREE.BufferGeometry());g.setAttribute("position",new THREE.Float32BufferAttribute(P,3));yield "lantern arrays";g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3));g.setAttribute("aDye",new THREE.Float32BufferAttribute(C,3));yield "lantern arrays";g.setAttribute("aUV",new THREE.Float32BufferAttribute(U,2));g.setAttribute("aKind",new THREE.Float32BufferAttribute(K,1));g.setAttribute("aLight",new THREE.Float32BufferAttribute(L,1));g.setAttribute("aKey",new THREE.Float32BufferAttribute(H,1));g.setIndex(I);yield "lantern arrays"
  const u={...her.u,uAwake:{value:0},uAlpha:{value:1},uTime:{value:0},uThrough:{value:0}}
  const material=keep(new THREE.ShaderMaterial({uniforms:u,toneMapped:false,transparent:true,premultipliedAlpha:true,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:true,
    vertexShader:`attribute vec3 aDye; attribute vec2 aUV; attribute float aKind,aLight,aKey; uniform float uTime; varying vec3 vW,vN,vDye; varying vec2 vUV; varying float vKind,vLight,vKey; void main(){vec3 p=position; if(aKind>2.5&&aKind<3.5){float w=aUV.x*aUV.x; p+=vec3(.24*sin(uTime*.66+aKey+aUV.x*3.),.42*sin(uTime*.47+aKey*1.35-aUV.x*4.),.25*cos(uTime*.58+aKey*.75+aUV.x*4.))*w;} if(aKey>3.8&&aKind<1.5){float t=clamp((-p.z-7.)/38.,0.,1.);p.x+=1.6*t*sin(uTime*.42-t*5.);p.y+=.50*t*cos(uTime*.42-t*5.);} vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vDye=aDye;vUV=aUV;vKind=aKind;vLight=aLight;vKey=aKey;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:HER+`varying vec3 vW,vN,vDye; varying vec2 vUV; varying float vKind,vLight,vKey; uniform float uAwake,uAlpha,uTime,uThrough;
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
 if(vKind>2.5&&vKind<3.5){float edge=line(min(p.y,1.-p.y),.018);col=dye*(.22+.85*side+.30*rim)*(.55+.45*sin(p.y*3.14159))*(.8+.2*sin(p.x*9.+p.y*12.))+vec3(.66,.29,.07)*edge*.24;}
 if(vKind>3.5&&vKind<4.5){float bulb=pow(max(.0,sin(p.y*3.14159)),.65);col=vec3(.89,.33,.049)*(.55+.82*bulb)*mix(.78,1.03,uAwake)*(1.-.24*ribs);}
 if(vKind>4.5&&vKind<5.5){
  vec3 f=vec3(abs(vDye.x),vDye.yz);float eye=length(f-vec3(.46,.46,.70)),muzzle=smoothstep(.70,1.20,f.z)*smoothstep(-.35,-.05,f.y);
  vec3 red=vec3(.57,.060,.016),gold=vec3(.75,.32,.047),ink=vec3(.036,.007,.010),base=mix(red,vec3(.19,.011,.024),(1.-smoothstep(-.60,.15,f.z))*.82);base=mix(base,vec3(.85,.24,.027),muzzle*.85);
  float sweep=f.y*1.55-.62*f.z+.34*sin(f.z*2.6+f.x*1.5),mark=line(fract(sweep*2.3)-.5,.042)*smoothstep(.55,.8,eye)*(1.-smoothstep(1.05,1.35,f.z))*smoothstep(-.5,-.37,f.y);
  base=mix(base,gold,mark*.85);float ridge=(1.-smoothstep(.10,.15,f.x))*smoothstep(.55,.75,f.z)*smoothstep(.17,.30,f.y);
  base=mix(base,gold,ridge*.75);float browAt=f.y-.99+.38*smoothstep(.45,1.,f.x),brow=(1.-smoothstep(.10,.15,abs(browAt-.02)))*smoothstep(.10,.30,f.z+.25*f.x)*step(.6,f.y);
  base=mix(base,gold,brow);base=mix(base,ink,(1.-smoothstep(.37,.44,eye))*.72);base=mix(base,gold,line(eye-.335,.018));base=mix(base,ink,(1.-smoothstep(.8,1.2,length((f-vec3(.20,.02,1.70))/vec3(.08,.034,.14))))*.95);
  // A crescent of lamplight under each sweeping, lacquered eyelid.
  vec2 e=(f.xy-vec2(.46,.46))/vec2(.32,.27);
  float arc=e.y-.16*e.x+.31*e.x*e.x, lid=abs(arc+.06)-.23*(1.-e.x*e.x);
  float mask=1.-smoothstep(.31,.39,eye);
  base=mix(base,mix(red,gold,.48+.33*e.y),mask);
  base=mix(base,ink,mask*(1.-smoothstep(.08,.15,lid)));
  base=mix(base,vec3(1.65,.72,.12),mask*(1.-smoothstep(-.07,.0,lid)));
  base=mix(base,gold*1.7,mask*line(arc-.39,.055));
  float bamboo=line(fract((f.x+.22*sin(f.y*3.4))*5.)-.5,.035);col=base*(.30+.48*side+.57*lift)*(.7+.3*vLight)*(1.-.39*bamboo*(1.-mask))*grain+vec3(.04,.055,.08)*rim+her(vW,n)*base*.45;
 }else if(vKind>5.5){
  vec2 q=p*2.-1.;float h=q.y+.13+.013*sin(q.x*13.);float band=exp(-max(h,0.)*10.);col=mix(vec3(.014,.025,.060),vec3(.54,.29,.09),band);
  float ground=step(h,0.);col=mix(col,vec3(.023,.025,.032)+vec3(.11,.065,.026)*exp(h*16.),ground);
  float blades=step(abs(fract(q.x*93.+sin(q.x*27.))-.5),.07)*step(h,-.01)*step(-.09-.06*sin(q.x*71.),h);
  col=mix(col,vec3(.012,.016,.020),blades);vec2 b=q-vec2(-.19,-.13);
  float head=1.-smoothstep(.030,.036,length(b-vec2(0.,.14))),coat=step(abs(b.x),.025+.016*clamp((.10-b.y)*10.,0.,1.))*step(0.,b.y)*step(b.y,.105);
  float legs=step(min(abs(b.x-.015),abs(b.x+.016)),.009)*step(-.07,b.y)*step(b.y,0.);float arm=line(b.y-.067-b.x*.8,.009)*step(0.,b.x)*step(b.x,.085);
  float string=line(b.y-.135-b.x*1.75,.003)*step(.082,b.x)*step(b.x,.40);
  float painted=1.-smoothstep(0.,.45,uThrough);col=mix(col,vec3(.008,.011,.018),painted*max(max(head,coat),max(legs,arm)));col+=vec3(.23,.12,.035)*string*.62*painted;
 }else col+=her(vW,n)*mix(vDye,vec3(.8,.46,.17),.32)*.73;
 if(vKind<.5&&abs(vKey-3.)<.01)col*=mix(.28,1.,smoothstep(0.,.45,p.x));
 float a=abs(uAlpha);if(a<.003)discard;if(vKind>5.5)a*=1.-smoothstep(.40,1.,uThrough); // the painted evening at the end of the throat makes way for the true one: first its child, then the sky
if(uAlpha<0.){if(a<1.){vec2 f=fract(floor(gl_FragCoord.xy)*vec2(123.34,456.21));f+=dot(f,f+45.32);if(fract(f.x*f.y)>=a)discard;}a=1.;}gl_FragColor=vec4(col*a,a);
}`}))
  const mesh=new THREE.Mesh(g,material);mesh.frustumCulled=false;mesh.renderOrder=9;scene.add(mesh);return {mesh,u}
}
