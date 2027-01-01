// Shaders for night-hourglass.js: gold and violet only, linear light.
// The sand falls down the line x = 0, z = 0. H is the height of the neck, TOP the height of the second desert.
// SEEN is our distance from the fall when the walls appear: the outline is made for the eye at this place.
export const H = 94, TOP = 190, SEEN = 205
export const HEAD = `
#define H ${H}.
#define TOP ${TOP}.
uniform float uTime,uFlow,uRiver,uFront,uClimb,uRest,uUp,uLow,uKick,uPhase,uSlide,uSeed,uHill,uWave,uSwell,uBurst,uHush,uAround,uTurn,uAway,uGlide,uBroad;
const vec3 PALE=vec3(.66,.56,1.);
const vec3 GOLD=vec3(1.,.50,.15);
float hash(vec2 p){p=fract(p*vec2(.1031,.1030)+uSeed*.013);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.31+p.y*3.17);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.13+7.7)*.29+noise(p*4.5+3.1)*.16;}
// How near a look passes the falling sand, and whether it lies before us.
float besideFall(vec3 d){vec2 h=normalize(d.xz+vec2(1e-6));vec2 e=-cameraPosition.xz;float on=dot(e,h);return on>0.?abs(e.x*h.y-e.y*h.x):length(e);}
vec3 evening(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(vec3(.064,.031,.094),vec3(.0080,.0062,.027),1.-exp(-h*4.0));
  c+=vec3(.050,.019,.030)*exp(-h*15.);
  float s=besideFall(d);
  c+=GOLD*(.16*exp(-s*.10)+.085*exp(-s*.028))*(.10+.55*uFlow+.35*uRiver)*(.35+.65*exp(-h*2.2));
  return c;
}
`
// The land: long dunes with a soft and a steep side, the cone of fallen sand, and the rise where the tent stands.
const LAND = `
const vec2 CAMP=vec2(25.,33.);
float ridge(float q){float f=fract(q);return f<.70?smoothstep(0.,.70,f):1.-smoothstep(.70,1.,f);}
float cone(vec2 p){float r=length(p);vec2 k=p/(r+.1);r*=1.+.06*k.x*k.y+.05*k.x*(k.y-k.x*k.x);return uHill-.62*sqrt(r*r+2.4);}
float land(vec2 p){
  float r=length(p),wide=smoothstep(28.,90.,r);
  float q=p.x*.021+p.y*.0075+.46*sin(p.y*.021+uSeed)+.13*sin(p.y*.053+uSeed*2.);
  float d=wide*(.5+.5*sin(p.x*.013+p.y*.021+uSeed))*6.0*ridge(q)+.8*wide*ridge(q*2.3+p.y*.019);
  vec2 c=p-CAMP;d+=6.6*exp(-dot(c,c*vec2(.0042,.0075)));
  float k=cone(p),h=.5*(d+k+sqrt((d-k)*(d-k)+1.2));
  float w=r*.17-uWave;h+=uSwell*pow(max(.5+.5*sin(w),0.),3.)*1.5*smoothstep(18.,46.,r)*exp(-max(0.,r-40.)*.012);
  return h;
}
`
export const VERT = `varying vec3 vW,vN;varying vec2 vUv;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`
export const SKY_FRAG = HEAD + `varying vec3 vW;void main(){gl_FragColor=vec4(evening(normalize(vW-cameraPosition)),1.);}`
export const GROUND_VERT = HEAD + LAND + `varying vec3 vW;void main(){vec3 p=position;p.y=land(p.xz);vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
export const GROUND_FRAG = HEAD + LAND + `varying vec3 vW;
void main(){
  vec2 p=vW.xz;float r=length(p),far=length(vW-cameraPosition),e=.22+far*.0016;
  float h0=land(p);vec3 n=normalize(vec3(h0-land(p+vec2(e,0.)),e,h0-land(p+vec2(0.,e))));
  float onCone=smoothstep(-1.5,1.5,cone(p)-.8);
  // Fine ripples of wind, gone before they could shimmer.
  float rq=p.y*2.3+p.x*.55+2.6*noise(p*.11)+1.2*noise(p*.31),near=1.-smoothstep(.5,1.6,fwidth(rq));
  n=normalize(n+vec3(.10,0.,.34)*cos(rq)*.34*near*(1.-onCone));
  // The thread is the only lamp: it lights from the side, a little above the cone.
  vec3 lamp=vec3(-p.x*mix(1.5,1.15,onCone),uHill+mix(3.+r*.13,15.,onCone)-h0,-p.y*mix(.5,1.,onCone));float ll=length(lamp);lamp/=ll;
  float shade=1.;vec2 to=-p/max(r,.01);
  if(r<125.&&onCone<1.)for(int i=1;i<4;i++){float s=float(i*i)*3.2;if(s<r-8.)shade=min(shade,smoothstep(-.9,.5,h0+lamp.y/max(length(lamp.xz),.05)*s-land(p+to*s)+.1));}
  shade=mix(mix(shade,.6,smoothstep(95.,125.,r)),1.,onCone);float lit=max(dot(n,lamp),0.)*shade;
  vec3 v=normalize(cameraPosition-vW);
  float reach=(1./(1.+r*r*.0008))*(.75+.25*uLow)+.10*uRiver*exp(-r*.022);reach*=.25+.75*(1.-smoothstep(70.,185.,r));reach*=1.-.38*uGlide;
  float grain=.86+.28*noise(p*3.1)*near;
  vec3 c=vec3(.0165,.0105,.033)*(.45+.75*max(n.y-.55,0.)*2.)*grain;
  c+=vec3(.034,.018,.052)*pow(max(1.-max(dot(n,v),0.),0.),4.)*.55; // the evening lies on every crest
  c+=GOLD*vec3(1.,.82,.72)*lit*reach*(.20+1.05*uFlow+.65*uRiver)*grain;
  // Small avalanches: tongues that let go under the tip and run down with the low notes.
  if(onCone>0.){float a=atan(p.x,p.y),down=r/max(uHill*1.5,1.);
  float tongue=noise(vec2(a*15.+.4*sin(r*.3),r*.085-uSlide*.8))*(.45+.55*noise(vec2(a*41.,r*.30-uSlide*2.2)));
  float run=smoothstep(.42,.78,tongue)*onCone*(1.-smoothstep(.45,1.,down))*smoothstep(.02,.2,down);
  c+=GOLD*run*(.05+.42*uFlow+.35*uKick+.5*uRiver)*(.35+.65*shade);
  c+=vec3(1.,.60,.24)*(exp(-r*r*.10)*(.10+1.1*uFlow)+.16*exp(-r*.22)*uFlow)*onCone;} // where it lands
  // Waves of sand carry the light outward, each only on its crest.
  float w=pow(max(.5+.5*sin(r*.17-uWave+.5),0.),9.)*uSwell*smoothstep(8.,24.,r)*exp(-r*.020);
  c+=GOLD*w*.26;
  // Where the wall meets the sand: from both feet of the outline the line runs on toward us and past us.
  vec3 rim=vec3(0.);
  if(uAround>0.){
    float s=sin(uTurn),k=cos(uTurn),u=uAway-(p.x*s+p.y*k),x=abs(p.x*k-p.y*s),all=uAway+135.6,foot=58.5/all,d=x-u*(foot+(uBroad*(.965+1.5*uGlide*uGlide)-foot)*pow(clamp(1.-u/all,0.,1.),.62)),px=max(fwidth(d),.01);
    float drawn=smoothstep(0.,40.,u-all*(1.-uAround)+20.)*step(0.,u)*(1.-smoothstep(all-16.,all,u))*(1.-.8*uRest);
    float w=max(u*.0011,px*.62),gleam=(.25+.75*noise(vec2(u*.05-uPhase*.25,step(0.,p.x)*7.)))*(.30+.70*smoothstep(15.,190.,u));
    rim=(PALE*.42+GOLD*.95*uRiver)*exp(-d*d/(w*w))*gleam;
    rim+=GOLD*exp(-abs(d+w*3.)/(w*3.))*.06*gleam*uRiver;
    c*=1.-.35*smoothstep(-px,px+u*.03,d)*drawn;rim*=drawn;
  }
  float haze=1.-exp(-max(0.,far-60.)*.0042);vec3 d=-v;d.y=.012;
  c=mix(c,evening(normalize(d))*.62,haze*.80)+rim;
  gl_FragColor=vec4(c,1.);
}`
// The lower bulb from within. aTurn is the angle at which, seen from our place, the wall turns away: there the glass draws its own outline.
export const GLASS_VERT = `attribute float aTurn;varying vec3 vL,vW;varying float vTurn;void main(){vL=position;vTurn=aTurn;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
export const GLASS_FRAG = HEAD + `varying vec3 vL,vW;varying float vTurn;
void main(){
  float a=atan(vL.x,-vL.z),aa=abs(a),R=length(vL.xz),y=vL.y,up=y/H,d=(aa-vTurn)*R,px=max(fwidth(d),.02);
  float known=smoothstep(0.,.22,uClimb-up),front=smoothstep(.02,.14,uClimb)*exp(-pow(abs((up-uClimb+.06)/.10),2.))*(1.-smoothstep(1.,1.3,uClimb));
  float side=a>0.?1.:0.,awake=mix(1.,(1.-side)*.75+.10*side,uRest);
  float fat=min(7.,vTurn*R*.24);
  float w1=max(1.0,px*.85),edge=exp(-d*d/(w1*w1));
  float in2=d+fat,w2=max(.7,px*.7),inner=exp(-in2*in2/(w2*w2));
  float sheen=d<0.?exp(d/(fat*1.9)):exp(-d/1.6);
  vec3 pale=PALE,c=vec3(0.);
  if(abs(d)<90.){ // all lines lie near the edge; the rest of the wall costs nothing
  float long1=.55+.45*noise(vec2(side*9.+2.,y*.045)),long2=smoothstep(.30,.75,noise(vec2(side*5.+40.,y*.06)));
  c=pale*(edge*.95*long1+inner*.34*long2+sheen*.050)*awake;
  c+=pale*front*(edge*1.6+sheen*.07);
  // The falling gold once more, bent by the curve of the wall.
  float dm=(aa-vTurn*(.80+.035*sin(y*.11+side*2.+uTime*.35)))*R,wm=max(.8,px*.8),run=noise(vec2(3.,y*.16+uPhase*2.2));
  c+=vec3(1.,.50,.14)*(exp(-dm*dm/(wm*wm))*smoothstep(.15,.9,run)*.8+.07*exp(-abs(dm)/6.))*(.06*uFlow+.50*uRiver)*smoothstep(0.,.10,up)*(1.-.6*uRest);}
  // The rim of the neck, an eye of light when we look up into it.
  float ring=exp(-pow(abs((y-H+.9)/max(.45,fwidth(y)*.8)),2.))+.45*exp(-pow(abs((y-H+4.2)/max(.5,fwidth(y)*.8)),2.));
  c+=mix(pale,vec3(1.,.55,.20),.45+.4*uRiver)*ring*(.30+.55*uUp)*(1.-.55*uRest);
  // The wall goes on over our heads: fainter long lights run up the vault to the neck.
  float more=pow(max(.5+.5*cos(aa*7.+.6),0.),60.)*smoothstep(.25,.6,aa-vTurn)*smoothstep(.3,1.,up);
  c+=pale*more*.035*uUp*(1.-uRest);
  // A room, far out and dark: one tall window of the same dusk, bent near the edge.
  if(d<0.){vec3 v=normalize(vW-cameraPosition);float az=atan(v.x,-v.z)+.05*exp(-abs(d)/9.),el=v.y/length(v.xz);
  vec2 q=vec2((az+.095)/.055,(el-.20)/.115);float pane=(1.-smoothstep(.70,1.06,abs(q.x)))*(1.-smoothstep(.74,1.05,abs(q.y)+max(0.,abs(q.x)-.2)*.12*step(0.,q.y)));
  pane*=smoothstep(.0,.20,abs(q.x))*smoothstep(.0,.14,abs(fract(q.y*1.5+.5)-.5));
  c+=vec3(.040,.027,.072)*pane*(.62+.38*q.y)*.55;}
  float out_=smoothstep(-1.,5.,d);
  c+=vec3(.0045,.0032,.0115)*out_;float dark=(.66*out_+.08*(1.-out_))*known;
  gl_FragColor=vec4(c*max(known,front),dark);
}`
// The foot of the upper bulb seen from beneath; through it, far above, the second desert hangs like a ceiling.
export const UPPER_FRAG = HEAD + `varying vec3 vW,vN;
void main(){
  vec3 v=normalize(vW-cameraPosition),n=normalize(vN);float t=(TOP-cameraPosition.y)/max(v.y,.02);vec2 p=cameraPosition.xz+v.xz*t;float r=length(p);
  vec2 e=normalize(cameraPosition.xz);float back=dot(vW.xz,e);float known=smoothstep(0.,.5,uClimb-1.-(vW.y-H)/90.)*max(smoothstep(-.25,0.,back/length(vW.xz)+mix(.60,.10,smoothstep(50.,220.,length(vW.xz)))),(1.-smoothstep(26.,44.,length(vW.xz))));if(known<.004)discard;
  float q=p.y*.026+.55*sin(p.x*.019+1.)+.22*sin(p.x*.047+p.y*.02)+.5*noise(p*.02),f=fract(q),dune=smoothstep(0.,.7,f)*(1.-smoothstep(.7,.86,f));
  float soft=1.-smoothstep(.25,.9,fwidth(q));dune=mix(.4,dune,soft);
  vec3 c=vec3(.017,.0108,.034)*(.35+1.7*dune)*(.7+.6*noise(p*.03));
  c+=GOLD*(.05+.9*dune)*exp(-r*.020)*(.04+.10*uFlow+.20*uRiver);
  vec2 g=p*.030,id=floor(g),k=vec2(hash(id+3.),hash(id+17.));float s=length(fract(g)-mix(vec2(.25),vec2(.75),k))/.030,w=max(1.1,t/760.);
  c+=vec3(1.5,.72,.22)*(exp(-s*s/(w*w))*1.5+.10*exp(-s/5.))*step(.72,hash(id+41.))*(.85+.15*sin(uTime*.7+k.x*30.));
  c=mix(c,vec3(.015,.010,.032),1.-exp(-max(0.,t-120.)*.0034));
  float turn=1.-abs(dot(n,v)),lineW=smoothstep(.72,1.,turn);
  c+=PALE*(pow(max(lineW,0.),3.)*.60+.03*turn)*(1.-.55*uRest)*exp(-(vW.y-H)*.012);
  gl_FragColor=vec4(c*known,.94*known);
}`
// The sand itself, on one strip that always faces us. x is measured in the units of the land.
export const FALL_VERT = `uniform float uRiver;varying vec2 vP;void main(){vec2 e=normalize(cameraPosition.xz);float low=1.-position.y/${TOP}.,w=position.x*(3.+uRiver*(3.5+13.*low*low));vP=vec2(w,position.y);gl_Position=projectionMatrix*viewMatrix*vec4(e.y*w,position.y,-e.x*w,1.);}`
export const FALL_FRAG = HEAD + `varying vec2 vP;
void main(){
  float x=vP.x,y=vP.y,px=fwidth(x),t=sqrt(max(TOP+6.-y,0.))*.9,down=clamp((TOP-y)/TOP,0.,1.); // t: how long a grain has been falling
  float river=uRiver*smoothstep(uFront-4.,uFront+16.,y);
  float beat=uPhase,clump=noise(vec2(1.7,t*2.6-beat)),gap=smoothstep(.16,.52,noise(vec2(8.3,t*4.1-beat*1.6)));
  float wide=mix(.22+.40*down*(1.-.95*uUp),1.5+4.0*down*down,river);
  x+=(noise(vec2(21.,t*1.5-beat*.6))-.5)*wide*.7*down;
  float u=x/wide,au=abs(u);
  float w=max(wide*mix(.36,.25,river),px*.62),core=exp(-x*x/(w*w))*min(1.,wide*.9/px+.35);
  float strands=noise(vec2(u*5.5+1.3*noise(vec2(u*2.,t*.9-beat*.4)),t*1.1-beat*.55)),fine=noise(vec2(u*15.,t*2.4-beat*1.25));
  float veil=exp(-au*au*.55)*smoothstep(.30,.85,strands)*(.45+.9*fine);
  float outer=exp(-au*.95)*smoothstep(.52,.95,noise(vec2(u*3.1+9.,t*1.7-beat*.8)));
  vec2 cell=vec2(x/max(.62,px*2.2),t*17.-beat*6.);vec2 dot2=fract(cell)-.5;float h=hash(floor(cell)+5.),spark=step(1.-.16*exp(-au*.8)*river-.03*(1.-uRest),h)*(1.-smoothstep(.02,.20,dot(dot2,dot2)))*(.3+1.1*fract(h*57.))*smoothstep(.5,1.1,au)*(1.-smoothstep(2.6,3.4,au));
  float thread=(1.-river)*core*(.55+1.0*clump)*mix(1.,.40+.60*gap,.35+.65*uLow)*(.55+2.3*uFlow);
  vec3 c=vec3(1.,.57,.20)*thread*1.5+vec3(1.,.5,.15)*(1.-river)*(outer*.9+exp(-au*.9)*.16)*(.4+.8*clump)*uFlow;
  c+=river*(vec3(1.,.66,.30)*core*(.35+1.7*smoothstep(.15,.8,noise(vec2(u*19.+2.,t*1.3-beat*.8)))+1.5*fine*clump)+vec3(1.,.47,.12)*(veil*1.05+outer*.22))*(.35+.65*gap);
  c+=vec3(1.,.60,.24)*spark*(.25*uFlow+1.5*river);
  // The head of the river.
  c+=vec3(1.,.62,.26)*uRiver*smoothstep(uFront-3.,uFront+3.,y)*exp(-max(0.,y-uFront)/22.)*exp(-vP.x*vP.x*.35)*1.3*smoothstep(0.,30.,uFront);
  c*=smoothstep(uHill-3.,uHill-.5,y)*(1.-smoothstep(TOP-20.,TOP,y))*(1.-uHush);
  gl_FragColor=vec4(c,clamp(dot(c,vec3(.5)),0.,.85));
}`
export const CLOUD_VERT = `varying vec2 vP;uniform float uHill,uBurst;void main(){vec2 e=normalize(cameraPosition.xz);float s=1.+.6*uBurst;vec2 p=position.xy*s;vP=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(e.y*p.x+e.x*2.,uHill-3.+p.y,-e.x*p.x+e.y*2.,1.);}`
export const CLOUD_FRAG = HEAD + `varying vec2 vP;
void main(){
  vec2 p=vP/vec2(24.,13.);p.y+=.22;float r=length(p*vec2(1.,1.25+.4*p.y));
  float n=fbm(vec2(abs(vP.x)*.16-uPhase*.10,vP.y*.20-uPhase*.06+step(0.,vP.x)*9.));
  float a=exp(-r*r*4.2)*smoothstep(.20,.80,n+.35*exp(-r*4.))*(1.-smoothstep(.75,1.,r))*smoothstep(-.20,.10,p.y+abs(p.x)*.55);
  gl_FragColor=vec4(vec3(1.,.52,.17)*a*(.02+.16*uFlow+.62*uRiver)*(1.-uHush),a*.25*uRiver);
}`
// A tent with a lamp in it and one walker with another, drawn flat: they are never more than some points high.
export const CAMP_FRAG = HEAD + `varying vec2 vUv;uniform float uOn,uWalk;uniform vec3 uBack;
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
void main(){
  vec2 p=(vUv-vec2(.5,.12))*vec2(20.,10.);float px=fwidth(p.x)*.7+.001;
  vec2 q=p-vec2(1.6,0.);float side=abs(q.x)/3.5+q.y/(4.5+.5*exp(-abs(q.x)*2.));
  float tent=(1.-smoothstep(-px*.35,px*.35,side-1.))*step(-.6,q.y);
  float door=(1.-smoothstep(-px,px,abs(q.x+.3)/1.15+q.y/3.5-1.))*step(-.6,q.y);
  vec3 c=uBack*.25+vec3(1.,.42,.10)*.42*exp(-dot(q-vec2(-.3,1.),q-vec2(-.3,1.))*.16);c=mix(c,vec3(2.3,1.25,.42),door*.9);c*=tent;float a=tent;
  float wx=-5.2+uWalk,st=sin(uWalk*5.)*.38;vec2 m=p-vec2(wx,0.);
  float man=min(min(seg(m,vec2(0.,1.15),vec2(st,0.)),seg(m,vec2(0.,1.15),vec2(-st,0.)))-.16,min(seg(m,vec2(0.,1.2),vec2(.05,2.0))-.36,length(m-vec2(.08,2.75))-.31));
  float body=(1.-smoothstep(-px*.6,px*.6,man));c=mix(c,vec3(.010,.005,.014)+vec3(.50,.22,.06)*smoothstep(-.1,.45,m.x-.02),body);a=max(a,body);
  vec2 l=m-vec2(.95,1.45);float lamp=exp(-dot(l,l)/max(.10,px*px*.8));c+=vec3(2.6,1.4,.5)*lamp;
  c+=vec3(1.,.45,.12)*(.10*exp(-dot(l,l)*.35)+.10*exp(-dot(q,q)*.05)*(1.-tent));
  float rim=(1.-smoothstep(.0,1.,length((vUv-.5)*2.)));
  gl_FragColor=vec4(c,a)*uOn*smoothstep(0.,.3,rim);
}`
export const GRAIN_VERT = `uniform float uSize;varying float vFade;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(uSize*240./max(-m.z,1.),1.,40.);vFade=1.;gl_Position=projectionMatrix*m;}`
// Loose grains: born in the fall, they drift off it slowly and catch its light.
export const DUST_VERT = `uniform float uPhase,uTime,uSize,uRiver;attribute float aSeed;varying float vFade;
void main(){
  float f=fract(aSeed*7.13+uPhase*.016*(.5+aSeed)),a=aSeed*251.+uTime*.05*(aSeed-.5);vec3 p=position;
  float r=p.x*(.35+1.1*f)*(.30+.70*uRiver);p=vec3(cos(a)*r,mix(128.,10.,f*f*.6+f*.4),sin(a)*r);
  vFade=sin(f*3.14159)*(.35+.65*fract(aSeed*91.7));vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(uSize*(.6+aSeed)*240./max(-m.z,1.),1.,5.);gl_Position=projectionMatrix*m;
}`
export const POINT_FRAG = `uniform float uAlpha;uniform vec3 uTint;varying float vFade;void main(){vec2 q=gl_PointCoord-.5;float a=exp(-dot(q,q)*14.)*uAlpha*vFade;gl_FragColor=vec4(uTint*a,0.);}`
// The near glass, right before the lens: one broad, very faint sheen that passes once.
export const SHEEN_VERT = `uniform float uPass;varying vec2 vP;void main(){vP=position.xy;gl_Position=vec4(mix(-1.7,1.7,uPass)+position.x*.42+.22*position.y*position.y,position.y,0.,1.);}`
export const SHEEN_FRAG = `uniform float uPass;varying vec2 vP;void main(){float x=abs(vP.x),a=pow(abs(1.-x),2.)+.5*exp(-pow(abs((vP.x-.42)/.05),2.));gl_FragColor=vec4(vec3(.66,.56,1.)*a*.016*smoothstep(-1.,.3,vP.y)*sin(3.14159*uPass),0.);}`
