// The loom seen from the sea: a frame as high as a house, and in it the night. From its upper and its lower beam two tents of lit threads run together, far back, to the lamp of the weaver.
// Between them the way is free. When she comes out again the land hangs in the frame, woven, and moves in the water, and a few of its birds fly round outside.
// All of it is one piece and one program. kind: 0 wood, 1 thread, 2 the cloth, 3 the lamp's glow, 4 the weaver, 5 a bird, 6 the night in the frame.
import {HER} from "./night-her.js"
export const LAMP = [.95, .8, -14.5]
const V = /* glsl */`
attribute float kind; attribute vec2 grain; uniform float uFinish,uT,uSky;
varying vec3 vP,vN; varying vec2 vUV; varying float vKind,vThin;
void main(){ vec3 p=position,n=normal; vUV=grain; vKind=kind; vThin=1.;
  if(kind>.5&&kind<1.5){ // a thread always shows its broad side; n is the way it runs, grain.x the side and its number, and it is never thinner than a dot
    float d=distance(p,cameraPosition),id=abs(grain.x),w=.026+.050*fract(id*.3713),least=d*.00072,s=sign(grain.x); vUV.x=fract(id*.618034); p.y+=.10*sin(uT*.7+id*3.+grain.y*5.)*grain.y*(1.-grain.y)*4.; n=normalize(cross(n,p-cameraPosition)); p+=n*s*max(w,least); vThin=min(1.,w/least*1.5); }
  else if(kind>1.5&&kind<2.5){ // it hangs from the upper beam alone: folds run through it, wider and deeper further down, and its foot swings out of the frame
    float h=1.-grain.y,A=.55+2.7*h,w1=grain.x*10.+h*2.2-uT*.9,w2=grain.x*21.-uT*1.3+h*4.;p.x*=1.-.055*h*h-.025*h*sin(uT*.6+h*4.);p.x+=h*h*sin(uT*.5);p.y+=h*(.7*sin(grain.x*5.+uT*.5)+.25*cos(w1)*A);
    p.z+=A*sin(w1)+.35*A*sin(w2)+h*h*(2.6+1.6*sin(uT*.5+.8)); n=normalize(vec3(-A*(.30*cos(w1)+.22*cos(w2)),.25*h,1.)); }
  else if(kind>2.5&&kind<4.5){ vec3 R=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]*(kind>3.5?.35:0.))); /* never turned so far that it goes through the night behind it */ float s=kind>3.5?mix(1.,.46,uSky):1.; p=vec3(${LAMP.join(",")})+vec3(kind>3.5?-2.4*s:0.,kind>3.5?-.8*s:0.,kind>3.5?.9:-.6)+R*grain.x*(kind>3.5?5.6:10.)*s+vec3(0.,1.,0.)*grain.y*(kind>3.5?5.6:10.)*s; }
  else if(kind>4.5&&kind<5.5){ float g=grain.x,a=g*2.4+uT*(.10+.03*sin(g)),flap=sin(uT*3.1+g*7.)*.55; vec3 c=vec3((17.8+1.8*sin(g*3.))*cos(a),11.+11.*sin(g*1.7)+1.5*sin(uT*.4+g),5.+8.*sin(a)); vec3 o=position*1.28; o.y+=abs(o.x)*flap; float t=a+1.5708; p=c+vec3(o.x*cos(t)-o.z*sin(t),o.y,o.x*sin(t)+o.z*cos(t)); }
  vP=(modelMatrix*vec4(p,1.)).xyz;vN=n;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const F = /* glsl */`
precision highp float;
varying vec3 vP,vN; varying vec2 vUV; varying float vKind,vThin;
uniform float uFinish,uT,uOutside,uBack,uLow,uLevel;
${HER}
float hill(float x,float y,float h,float a,float f,float s){ return smoothstep(-.004,.004,h+a*sin(x*f+s)+a*.4*sin(x*f*2.7+s*2.)-y); }
void main(){
  vec3 P=vP,c=vec3(0.);float a=1.;
  if(vKind>1.5&&vKind<2.5||vKind>4.5&&vKind<5.5){ a=smoothstep(.15,.75,uFinish)*smoothstep(3.,15.,cameraPosition.z-P.z); if(a<.01)discard; } // the land is there when it is woven, and never right before the lens
  vec3 to=normalize(cameraPosition-P),n=normalize(vN),d=vec3(${LAMP.join(",")})-P; n*=dot(n,to)<0.?-1.:1.;float r2=dot(d,d),near=1./(1.+r2*.02);vec3 light=her(P,n);
  if(vKind<.5){ // old dark wood, turned and carved, warm on the side of the lamp, with the blue of the night on its edges
    float g=.80+.13*sin(vUV.x*57.+.5*sin(vUV.y*.45)+.3*sin(vUV.y*1.3))+.07*sin(vUV.x*145.+vUV.y*.6),warm=max(dot(n,normalize(d)),0.)*near,rim=pow(max(1.-max(dot(n,to),0.),0.),3.),up=.5+.5*dot(n,normalize(vec3(-.4,.7,.6)));
    c=vec3(.085,.040,.030)*g*(.30+1.0*up*up)*(1.+.42*uFinish)+vec3(.075,.06,.19)*rim*(1.-.48*uFinish)+vec3(1.5,.60,.22)*g*warm*(2.2-uFinish)+vec3(.75,.42,.26)*g*light;
  }else if(vKind<1.5){ // the threads of the inside, in their colours; lights run along them to the lamp, and there all turn to gold
    float t=vUV.x,q=vUV.y,gold=1./(1.+r2*.035); vec3 b=t<.55?mix(vec3(.10,.13,.62),vec3(.34,.10,.78),t/.55):mix(vec3(.34,.10,.78),vec3(.12,.34,.95),(t-.55)/.45); b=mix(b,vec3(.95,.24,.60),step(.88,fract(t*17.3)));
    float run=pow(max(.5+.5*sin(q*9.-uT*1.2+t*40.),0.),7.);
    c=b*(.42+.25*uLow+1.2*run)*(.30+.95*fract(t*41.7)); c=mix(c,vec3(.95,.24,.34)*(.35+.65*fract(t*41.7)),smoothstep(.06,.30,gold)*.75); c=mix(c,vec3(1.35,.60,.18)*(.35+.65*fract(t*41.7)),smoothstep(.22,.75,gold)); c+=(b+.12)*light*.9; c*=vThin; a=1.-smoothstep(.90,1.,q);
  }else if(vKind<2.5){ // the land: its sky and great moon, four hills, the river; thread by thread
    vec2 p=vUV; float fold=dot(n,normalize(vec3(-.55,.25,.8))),m=length((p-vec2(.63,.66))*vec2(1.,.92)),moon=1.-smoothstep(.128,.134,m);
    c=mix(vec3(.34,.10,.17),vec3(.13,.045,.24),smoothstep(.40,.62,p.y)); c=mix(c,vec3(.030,.026,.15),smoothstep(.60,.98,p.y)); c+=vec3(.55,.24,.13)*exp(-max(m-.13,0.)*9.)*(.7+.3*sin(m*60.));
    c+=vec3(.20,.07,.13)*smoothstep(.55,.95,sin(p.y*46.+sin(p.x*7.+uT*.05)*1.6)*sin(p.y*17.+p.x*3.))*smoothstep(.45,.6,p.y);
    c=mix(c,vec3(1.45,1.02,.56)*(.80+.20*sin(p.x*41.+2.*sin(p.y*29.))),moon);
    c=mix(c,vec3(.20,.070,.25),hill(p.x,p.y,.47,.022,9.,1.)); c=mix(c,vec3(.085,.065,.27),hill(p.x,p.y,.40,.026,8.,3.9)); c=mix(c,vec3(.022,.10,.21),hill(p.x,p.y,.31,.024,7.,.3));
    float w=.33-p.y,rx=p.x-.60-.085*sin(w*17.+.4)*smoothstep(0.,.1,w)+w*.25,wide=.010+.14*w; c=mix(c,mix(vec3(.16,.24,.48),vec3(1.25,.80,.45),pow(max(.5+.5*sin(w*90.+uT*1.6+floor(rx/wide*3.)*2.),0.),2.)),(1.-smoothstep(.8,1.1,abs(rx)/max(wide,.004)))*smoothstep(0.,.02,w));
    c=mix(c,vec3(.006,.045,.075),hill(p.x,p.y,.10,.022,8.,4.6)*(1.-step(abs(rx),wide)));
    float f2=fold*fold,f8=f2*f2*f2*f2; vec2 q=p*vec2(560.,520.),kept=vec2(1.)-smoothstep(vec2(1.2),vec2(3.),fwidth(q)); c*=(1.+.16*dot(sin(q),kept))*max(.26+1.0*f2+.85*f8*max(fold,0.),.75*moon)+vec3(.115,.060,.215)*max(1.-moon-1.4*f2,0.)+light*.5; // a fold is violet, not black, and never lies over the moon
    float fringe=.050+.035*fract(sin(floor(p.x*210.)*12.9898)*43758.5)+.010*sin(p.x*19.),line=abs(fract(p.x*210.)-.5),foot=step(p.y,.12); a*=1.-foot+foot*step(.12-fringe,p.y)*smoothstep(.36,.24,line); c=mix(c,vec3(.80,.46,.30)*(.3+.9*fold),foot*.8); // it ends in its own warp
    if(a<.02)discard;
  }else if(vKind<3.5){ float r=dot(vUV,vUV); if(r>1.)discard; float s=sqrt(r),e=(1.-r)*(1.-r); c=(vec3(1.5,.62,.20)*(exp(-s*13.)*1.1+exp(-s*4.6)*.50)+vec3(2.5,1.9,1.2)*smoothstep(.055,.035,s))*e*(.9+.2*uLevel); a=0.; }
  else if(vKind<4.5){ // somebody in a long coat, arms lifted to the threads, on a narrow bridge
    vec2 p=vUV*2.1; float arm=.55+.12*sin(uT*.9),b=min(length(p-vec2(0.,1.16))-.20,length(p-vec2(0.,1.24))-.19); float y=clamp((p.y+1.15)/2.05,0.,1.); b=min(b,max(abs(p.x+.05*sin(p.y*3.+uT*.8)*(1.-y))-mix(.62,.20,pow(max(y,0.),.62)),abs(p.y+.12)-1.05)); b=min(b,length(vec2(p.x*.62,p.y-.80))-.155);
    for(int i=0;i<2;i++){ float s=float(i)*2.-1.; vec2 A=vec2(s*.20,.78),B=vec2(s*.99,.82+s*.18+arm*.55)-A; float h=clamp(dot(p-A,B)/dot(B,B),0.,1.); b=min(b,length(p-A-B*h)-mix(.12,.055,h)); }
    b=min(b,max(abs(p.y+1.20)-.045,abs(p.x)-2.0)); float f=fwidth(b)+.004; a=1.-smoothstep(-f,f,b); if(a<.02)discard; c=vec3(.016,.010,.030)+vec3(1.15,.45,.14)*smoothstep(-.10,0.,b)*smoothstep(-1.6,1.2,p.x+p.y*.4)*1.25;
  }else if(vKind<5.5){ float s=.55+.45*abs(n.y); c=mix(vec3(1.0,.62,.34),vec3(.95,.36,.46),step(.5,fract(vUV.x*.37)))*1.25*s*(.85+.25*sin(vUV.y*40.)); }
  else { vec2 p=vUV; float s=length((p-vec2(.03,-.12))*vec2(1.,1.15)),e=1.-smoothstep(.97,1.,max(abs(p.x),abs(p.y))); c=mix(vec3(.060,.020,.095),vec3(.010,.009,.040),smoothstep(0.,.8,s))*e; float stay=1.-smoothstep(0.,1.,uBack); a=e*stay; c*=stay; }
  a*=uOutside; gl_FragColor=vec4(c*(vKind>2.5&&vKind<3.5?uOutside:vKind>5.5?uOutside:a),a);
}`

export function* loomBody(THREE,u,random) {
  const pos=[], normal=[], uv=[], kind=[], ids=[];
  const point=(p,n,x,y,k)=>{pos.push(...p);normal.push(...n);uv.push(x,y);kind.push(k);return pos.length/3-1};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d)}, sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const sheet=(at,k)=>{const i=pos.length/3;for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])point(at(x,y),[0,0,1],x,y,k);ids.push(i,i+1,i+2,i,i+2,i+3)};
  sheet((x,y)=>[x*18.6,6+y*20,-15.6],6); sheet(()=>LAMP,3);
  // turned wood: a row of rings along a line, each [how far, how thick]
  const turned=(a,b,rings,N=12)=>{const along=unit(sub(b,a)),n=unit(cross(along,Math.abs(along[1])>.9?[1,0,0]:[0,1,0])),w=cross(along,n),L=Math.hypot(...sub(b,a)),o=pos.length/3;
    rings.forEach(([t,r],i)=>{const q=rings[Math.min(i+1,rings.length-1)],p=rings[Math.max(i-1,0)],lean=-(q[1]-p[1])/Math.max(.001,(q[0]-p[0])*L);for(let j=0;j<=N;j++){const h=j/N*Math.PI*2,c=Math.cos(h),s=Math.sin(h);point(a.map((x,k)=>x+along[k]*t*L+r*(n[k]*c+w[k]*s)),unit(a.map((_,k)=>n[k]*c+w[k]*s+along[k]*lean)),j/N,t*L,0)}});
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<N;j++){const g=o+i*(N+1)+j;ids.push(g,g+1,g+N+2,g,g+N+2,g+N+1)}};
  const beam=r=>[[0,0],[0,r*1.35],[.03,r*1.42],[.036,r],[.10,r*.96],[.105,r*1.16],[.125,r*1.16],[.13,r*.94],[.5,r],[.87,r*.94],[.875,r*1.16],[.895,r*1.16],[.90,r*.96],[.964,r],[.97,r*1.42],[1,r*1.35],[1,0]];
  const post=r=>[[0,0],[0,r*1.5],[.03,r*1.55],[.045,r*1.05],[.16,r*.92],[.165,r*1.25],[.185,r*1.3],[.20,r*.86],[.40,r],[.62,r*.84],[.635,r*1.2],[.655,r*1.2],[.67,r*.82],[.86,r*.9],[.87,r*1.25],[.90,r*1.3],[.915,r*.8],[.94,r*.62],[.955,r*.95],[.975,r*.9],[1,0]];
  for(const x of [-19.2,19.2]){turned([x,-16,9],[x,33,9],post(1.35),14);turned([x*.98,-15,-14],[x*.98,28,-14],post(1.0),10);yield "posts";turned([x,24.2,11],[x*.98,22.5,-16],beam(.72),10);turned([x,-12.8,13],[x*.98,-11,-16],beam(.85),10);yield "side beams"}
  turned([-22,25.4,9],[22,25.4,9],beam(1.25),14);turned([-21.5,-13.2,9],[21.5,-13.2,9],beam(1.25),14);yield "the beams";

  // ---- the threads: from the beams, and a few from the posts, to one place. They sag a little, and wind round each other before they reach the lamp
  let number=0;const thread=(a,sag)=>{const id=1+number+random()*.5,M=14,up=a[1]>LAMP[1]?1:-1,to=[LAMP[0]+a[0]*(.17+.05*random()),LAMP[1]+up*(3.1+1.3*random()),LAMP[2]-.4+1.6*random()],o=pos.length/3,turn=random()*6.3,at=t=>{const e=1-Math.pow(1-t,1.35),s=Math.sin(Math.PI*e),k=.5*(1-e);return [a[0]+(to[0]-a[0])*e+k*Math.cos(turn+e*5)*s,a[1]+(to[1]-a[1])*e-sag*s,a[2]+(to[2]-a[2])*e+k*Math.sin(turn+e*5)*s]};number+=1;
    for(let i=0;i<=M;i++){const t=i/M,p=at(t),q=unit(sub(at(Math.min(1,t+.03)),at(t-.03)));point(p,q,-id,t,1);point(p,q,id,t,1);if(i<M){const g=o+i*2;ids.push(g,g+1,g+2,g+1,g+3,g+2)}}};
  for(let i=0;i<170;i++){const x=(i+random())/170*2-1;thread([x*17.6,24.3,8.6+(i%3)*.7],1.6+1.6*random());if(i%24===23)yield "the upper tent"}
  for(let i=0;i<140;i++){const x=(i+random())/140*2-1;thread([x*17.6,-12.2,8.6+(i%3)*.7],-.4+1.5*random());if(i%24===23)yield "the lower tent"}
  for(const s of [-1,1])for(let i=0;i<24;i++){const y=i/23;thread([s*18.2,y<.5?-11.5+9*y:23.5-14*(1-y),8.5],.8+random());if(i%12===11)yield "its sides"}
  sheet(()=>LAMP,4);

  // ---- the land that is woven, before the tents, from the upper beam down to its fringe
  {const X=44,Y=30,o=pos.length/3;for(let j=0;j<=Y;j++){for(let i=0;i<=X;i++)point([-19.2+38.4*i/X,-6.8+31.1*j/Y,8],[0,0,1],i/X,j/Y,2);if(j%8===7)yield "the land"}for(let j=0;j<Y;j++)for(let i=0;i<X;i++){const g=o+j*(X+1)+i;ids.push(g,g+1,g+X+2,g,g+X+2,g+X+1)}}
  for(let i=0;i<9;i++){const o=pos.length/3,s=1+.35*random();for(const [x,y,z] of [[0,.1,1.25],[.16,0,.1],[0,.05,-1.3],[-.16,0,.1],[1.0,.05,.25],[2.0,.1,-.55],[.9,0,-.35],[-1.0,.05,.25],[-2.0,.1,-.55],[-.9,0,-.35]])point([x*s,y*s,z*s],[.2,.9,.35],i+.5,x*.1,5);ids.push(o,o+1,o+2,o,o+2,o+3,o+1,o+4,o+6,o+4,o+5,o+6,o+3,o+7,o+9,o+7,o+8,o+9)}
  yield "birds";
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));yield;g.setAttribute("normal",new THREE.Float32BufferAttribute(normal,3));yield;g.setAttribute("grain",new THREE.Float32BufferAttribute(uv,2));g.setAttribute("kind",new THREE.Float32BufferAttribute(kind,1));yield;g.setIndex(ids);yield;
  const material=new THREE.ShaderMaterial({vertexShader:V,fragmentShader:F,uniforms:u,side:THREE.DoubleSide,toneMapped:false,transparent:true,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
  const mesh=new THREE.Mesh(g,material);mesh.frustumCulled=false;mesh.renderOrder=12;return mesh;
}
