// Pearl fog, a country hidden in plain sight. No imported image, texture, or audio.
export const about = {name: "fog", says: "a pale country appears inside a single opening in the mist"}
const unit = x => Number.isFinite(x) ? Math.max(0,Math.min(1,x)) : 0
const empty = Object.freeze({})
const FRAG = /* glsl */`
varying vec2 v;
uniform float uAspect,uT,uSeed,uVerse,uClose,uOpen,uWalk,uTravel,uLeaf;
float hash(float k){return fract(sin(k*17.123+uSeed*3.751)*43758.5453);}
float mist(vec2 p,float z) {
  // Broad smooth billows with a slow crosswind, rather than crawling high-frequency noise.
  float a=sin(p.x*.012+z*.004+uT*.12+1.2*sin(p.y*.019-z*.005));
  float b=sin(p.x*.027-p.y*.017+z*.009-uT*.09+uSeed);
  return .5+.33*a+.17*b;
}
float ellipse(vec2 p,vec2 center,vec2 radii){return (length((p-center)/radii)-1.)*min(radii.x,radii.y);}
float capsule(vec2 p,vec2 a,vec2 b,float radius){
  vec2 d=b-a;float h=clamp(dot(p-a,d)/max(dot(d,d),.001),0.,1.);return length(p-a-d*h)-radius;
}
float trunk(vec2 p,float x,float radius,float high,float lean,float rough){
  // Buttress at the feet, tapered pillar above, modest bends and a division far above the eye.
  float y=max(p.y,0.);float mid=x+lean*sin(y*.022)+rough*sin(y*.077)*2.;
  float w=radius*(.35+.65*exp(-y*(.012+.014*rough))+.61*exp(-y*.16));
  float d=max(abs(p.x-mid)-w,-p.y);
  // Uneven surface roots flare out and taper into the ground, without a straight pedestal.
  d=min(d,capsule(p,vec2(x-radius*.4,3.6+rough*2.),vec2(x-radius*(1.6+rough*.6),.0),radius*.19));
  d=min(d,capsule(p,vec2(x+radius*.3,5.),vec2(x+radius*(1.5+(1.-rough)*.9),.0),radius*.15));
  float crownX=x+lean*.85;
  float fork=.35+.25*rough,reach=1.5+3.*rough;
  d=min(d,capsule(p,vec2(crownX,high*fork),vec2(crownX-radius*reach,high*(.73+.2*rough)),radius*(.18+.07*rough)));
  d=min(d,capsule(p,vec2(crownX,high*(.43+.22*rough)),vec2(crownX+radius*(4.9-reach*.52),high*.90),radius*(.30-.12*rough)));
  d=min(d,capsule(p,vec2(crownX+lean*.23,high*.66),vec2(crownX-radius*(.8+rough*2.),high*.99),radius*.16));
  float leafRadius=radius*(3.1+rough*1.7);
  float crown=ellipse(p,vec2(crownX,high),vec2(leafRadius,leafRadius*.55));
  crown=min(crown,ellipse(p,vec2(crownX-leafRadius*.68,high-radius*1.25),vec2(leafRadius*.69,leafRadius*.46)));
  crown=min(crown,ellipse(p,vec2(crownX+leafRadius*.67,high-radius*.6),vec2(leafRadius*.77,leafRadius*.42)));
  crown+=radius*.13*sin(p.x*.28+rough*3.)*sin(p.y*.22);
  return min(max(d,p.y-high),crown);
}
float lane(vec2 q,float z){
  // The clear lane is an irregular valley in fog density; its width grows with depth.
  float x=.045*z+13.*sin(z*.007)+uOpen*3.;
  float span=9.+.12*z;
  return 1.-smoothstep(span*.48,span*1.22,abs(q.x-x)+5.*mist(q,z));
}
void main(){
  vec2 p=v*vec2(uAspect,1.);
  // Low camera, deliberately slow drift; the nearest giants remain over 100 metres away.
  float eyeX=-3.5+7.*sin(uTravel*.043);
  vec3 ro=vec3(eyeX,8.4,uTravel);
  vec3 rd=normalize(vec3(p*.466+vec2(.022,.016),1.));
  float skyHeight=smoothstep(-.42,.9,v.y);
  vec3 pearl=mix(vec3(.47,.40,.33),vec3(.30,.39,.49),skyHeight);
  float beam=exp(-abs(p.x-.12+.10*sin(p.y*2.))*4.)*(.6+.4*smoothstep(-.8,.3,p.y));
  vec3 col=pearl+vec3(.17,.12,.05)*beam*uOpen;
  // A dim pool below the jellyfish's resting place. This stays calm during the reveal.
  float center=exp(-dot(p-vec2(0.,-.07),p-vec2(0.,-.07))*5.);
  col*=1.-center*.17;
  // Actual perspective ground. It is pearl-lit soil, with broad drifting patches of low mist.
  float groundMask=0.,groundShade=0.;vec3 foot=ro;
  vec3 floorTint=vec3(.40,.37,.32);
  if(rd.y<-.001){
    foot=ro+rd*(-ro.y/rd.y);
    groundMask=smoothstep(.016,.10,-rd.y)*exp(-length(foot-ro)*.0024);
    float fold=.5+.25*sin(foot.x*.059+sin(foot.z*.019)*2.)+.25*sin(foot.z*.048-foot.x*.024);
    floorTint=mix(vec3(.26,.29,.33),vec3(.59,.50,.37),fold);
    col=mix(col,floorTint,groundMask*(.12+.63*uOpen));
  }
  // Receding silhouettes and their shadows, with an analytic sheet of drifting fog
  // between each pair of layers. Far to near, no volume textures, no readback.
  for(int j=13;j>=0;j--){
    float k=float(j);
    float z=116.*pow(1.285,k);
    float dist=max(1.,z-ro.z);
    vec2 q=ro.xy+rd.xy*(dist/rd.z);
    float avenue=4.+.025*z+6.*sin(z*.008);
    float width=18.+.045*z;
    float side=q.x<avenue?-1.:1.;
    float cell=floor(abs(q.x-avenue)/width);
    float row=side*(cell+1.);
    float x=avenue+side*(width*.75+cell*width)+(hash(row*31.+k*19.)-.5)*width*.24;
    float r=5.8+5.8*hash(row*7.+k*83.+3.);
    // Two immense pillars on either side of the opening, already visible in the mist.
    if(j==0){x=side<0.?-23.:24.;r=side<0.?10.5:7.2;}
    float height=66.+55.*hash(row*11.+k);
    float lean=(hash(row*23.+k*13.)-.5)*13.;
    if(j==0){height=125.;lean=side*4.;}
    float d=trunk(q,x,r,height,lean,hash(k+cell*41.));
    float fogNoise=mist(q,z);
    float openHere=uOpen*lane(q,z);
    float edge=.25+dist*.005*(1.-.60*openHere);
    float surface=(1.-smoothstep(-edge,edge,d))*smoothstep(-.7,1.15,q.y);
    float face=clamp((q.x-x)/max(r,.1)*.5+.5,0.,1.);
    float grain=sin((q.x-x)*(.85+.25*hash(row*6.+k)) + sin(q.y*.08+k)*1.4 + .4*sin(q.y*.31))*.5+.5;
    float swell=.72+.28*sin(q.y*.045+hash(row*43.+k)*6.28);
    vec3 bark=mix(vec3(.014,.030,.047),vec3(.22,.21,.18),face);
    bark*=(.67+.33*grain)*swell;
    // Reflected warm light on the sun-facing edge, only in the open country.
    bark+=vec3(.34,.21,.095)*uOpen*face*exp(-abs(d)/max(r*.33,.5));
    // Cast each row's shadow diagonally down the ground, widening away from its root.
    // The perspective ground intersection means the far bands meet at the vanishing point.
    if(groundMask>0.){
      float run=z-foot.z;
      float pen=r*.55+max(run,0.)*.075;
      float sh=exp(-abs(foot.x-x+run*.38)/max(pen,.5));
      sh*=smoothstep(0.,8.,run)*(1.-smoothstep(65.+k*20.,135.+k*30.,run));
      float contact=exp(-length(vec2((foot.x-x)/(r*1.4),run/(r*.65)))*1.9);
      groundShade=max(groundShade,max(sh*.75,contact));
      col=mix(col,vec3(.085,.13,.18),max(sh,contact)*uOpen*.46);
    }
    col=mix(col,bark,surface*.98);
    if(j==2){
      // The white thing is not a sphere or a card: its back, shoulders and four planted
      // feet read as a soft distant hill. It moves away continuously, with a slow gait.
      float zz=181.+uWalk*8.;
      vec2 a=ro.xy+rd.xy*((zz-ro.z)/rd.z);
      a.x-=13.+uWalk*.31;
      float pace=sin(uWalk*.74);
      float breath=sin(uT*.53)*.6;
      vec2 torso=a;torso.x-=.16*(a.y-30.);
      float rib=ellipse(torso,vec2(-3.,39.+breath),vec2(10.,17.+breath*.25));
      float rump=ellipse(torso,vec2(5.,33.),vec2(12.,12.));
      float body=min(rib,rump);
      // Leaning shoulders taper into long legs with staggered knees, visible against the valley.
      body=min(body,capsule(a,vec2(-8.,34.),vec2(-9.+pace*2.,19.),3.5));
      body=min(body,capsule(a,vec2(-9.+pace*2.,19.),vec2(-12.+pace*3.,3.),2.6));
      body=min(body,capsule(a,vec2(9.,29.),vec2(10.-pace*2.,16.),3.9));
      body=min(body,capsule(a,vec2(10.-pace*2.,16.),vec2(8.-pace*3.,2.),2.8));
      body=min(body,capsule(a,vec2(-1.,31.),vec2(-1.-pace*1.4,7.),2.15));
      float feather=.72+(zz-ro.z)*.004;
      float cover=1.-smoothstep(-feather,feather,body);
      float curve=clamp(.5+a.x*.036,0.,1.);
      float bodyLight=smoothstep(8.,50.,a.y)*(.62+.38*curve);
      float fold=exp(-abs(a.x-4.+.08*(a.y-35.))*.35)*smoothstep(18.,43.,a.y);
      vec3 white=mix(vec3(.20,.29,.37),vec3(.83,.78,.64),bodyLight);
      white*=1.-.21*fold;white+=vec3(.15,.11,.065)*curve*exp(-max(0.,-body)*.23);
      col=mix(col,white,cover*(.44+.52*uVerse));
    }
    // Uneven opacity opens slowly on release. At rest, near layers dominate; inside
    // the lane their optical depth is low and the eye can see the full forest.
    float closed=mix(.55,.23,uVerse);
    closed=mix(closed,.95,uClose);
    float cleared=uOpen*(.55+.45*openHere);
    float lowMist=exp(-abs(q.y-2.)*.042);
    float opacity=clamp(mix(closed,.025+fogNoise*.025,cleared)+fogNoise*.055+lowMist*.035,0.,.97);
    vec3 fog=mix(vec3(.27,.32,.39),vec3(.64,.55,.43),fogNoise);
    fog=mix(fog,vec3(.29,.40,.52),skyHeight*.46);
    fog+=vec3(.13,.10,.052)*openHere*beam;
    fog*=1.-center*.16;
    col=mix(col,fog,opacity);
  }
  // Bring the floor's warm/cool patches and root contact through a thinning mist.
  col=mix(col,floorTint,groundMask*uOpen*.16);
  col*=1.-groundMask*uOpen*groundShade*.27;
  // A very near out-of-focus seed husk passes the lens, a tiny scale clue.
  float leafX=-.31+.17*sin(uT*.15)+uLeaf*.035;
  vec2 leaf=p-vec2(leafX,-.12+.11*sin(uT*.12+1.));
  float thread=abs(leaf.x-.11*sin(leaf.y*6.))+.2*abs(leaf.y);
  float hush=(1.-uOpen)*(1.-uClose*.75);
  float veil=(1.-smoothstep(.013,.068,thread))*exp(-abs(leaf.y)*8.)*hush;
  col=mix(col,vec3(.19,.22,.27),veil*.44);
  gl_FragColor=vec4(max(col,vec3(0.)),1.);
}`
export function create({THREE,seed,width,height,quality}) {
  const scene=new THREE.Scene(), eye=new THREE.PerspectiveCamera(50,width/Math.max(1,height),.05,400)
  const u={uAspect:{value:eye.aspect},uT:{value:0},uSeed:{value:(Number.isFinite(seed)?seed%101:0)},uVerse:{value:0},uClose:{value:0},uOpen:{value:0},uWalk:{value:0},uTravel:{value:0},uLeaf:{value:0}}
  // A single full-screen analytic pass: 14 depth sheets, zero texture lookups.
  // On narrower budgets, keep fewer far sheets; the spacing and nearest tree are unchanged.
  const layers=Math.max(8,Math.min(14,Math.round(8+6*unit(quality?.detail??1))))
  const geometry=new THREE.PlaneGeometry(2,2), material=new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader:"varying vec2 v; void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}",fragmentShader:FRAG.replace("j=13", "j="+(layers-1))})
  const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;scene.add(mesh)
  return {scene,eye,step({t,dt,music}){
    const m=music??empty,d=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0
    u.uT.value=Number.isFinite(t)?t:0
    u.uVerse.value+=(unit(m.level)-u.uVerse.value)*Math.min(1,d*.80)
    u.uClose.value+=(unit(m.gather)-u.uClose.value)*Math.min(1,d*1.45)
    const opening=Math.max(unit(m.release),unit(m.after))
    u.uOpen.value+=(opening-u.uOpen.value)*Math.min(1,d*.57)
    u.uWalk.value+=d*u.uOpen.value
    u.uTravel.value=Math.min(13,u.uTravel.value+d*.35)
    u.uLeaf.value+=(unit(m.hitKick)-u.uLeaf.value)*Math.min(1,d*3.)
  },resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();u.uAspect.value=eye.aspect},dispose(){geometry.dispose();material.dispose()}}
}
