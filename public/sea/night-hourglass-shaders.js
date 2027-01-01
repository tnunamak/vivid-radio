// Shaders for night-hourglass.js: gold and violet only, linear light.
// The sand falls down the line x = 0, z = 0 from TOP, the neck of the glass (night-hourglass-room.js).
// As a place in the sea the whole glass stands at SCALE of its own measure, lifted so its gate is 3.5 m up: shaders still reckon in its own metres (uEye is the lens there), and only gl_Position is scaled.
import {HER} from "./night-her.js"
export const TOP = 352, SCALE = .04, LIFT = 57.5
export const PLACE = `vec3 place(vec3 p){return vec3(p.x,p.y+${LIFT},p.z)*${SCALE};}`
export const HEAD = `
#define TOP ${TOP}.
uniform float uTime,uFlow,uRiver,uFront,uLow,uKick,uPhase,uSlide,uSeed,uHill,uWave,uSwell,uBurst,uHush,uOwn,uOpen;uniform vec3 uEye;

const vec3 GOLD=vec3(1.,.50,.15);
float hash(vec2 p){p=fract(p*vec2(.1031,.1030)+uSeed*.013);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.31+p.y*3.17);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.13+7.7)*.29+noise(p*4.5+3.1)*.16;}
// How near a look passes the falling sand, and whether it lies before us.
float besideFall(vec3 d){vec2 h=normalize(d.xz+vec2(1e-6));vec2 e=-uEye.xz;float on=dot(e,h);return on>0.?abs(e.x*h.y-e.y*h.x):length(e);}
vec3 evening(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(vec3(.064,.031,.094),vec3(.0080,.0062,.027),1.-exp(-h*4.0));
  c+=vec3(.050,.019,.030)*exp(-h*15.);
  float s=besideFall(d);
  c+=GOLD*(.16*exp(-s*.10)+.085*exp(-s*.028))*(.10+.55*uFlow+.35*uRiver)*(.35+.65*exp(-h*2.2));
  return c;
}
` + HER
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
export const VERT = PLACE + `varying vec3 vW,vN;varying vec2 vUv;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*vec4(place(w.xyz),1.);}`
export const SKY_FRAG = HEAD + `varying vec3 vW;void main(){gl_FragColor=vec4(evening(normalize(vW-uEye)),1.)*uOwn;}`
export const GROUND_VERT = HEAD + PLACE + LAND + `varying vec3 vW;void main(){vec3 p=position;p.y=land(p.xz);vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(place(p),1.);}`
export const GROUND_FRAG = HEAD + LAND + `varying vec3 vW;
void main(){
  vec2 p=vW.xz;float r=length(p),far=length(vW-uEye),e=.22+far*.0016;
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
  vec3 v=normalize(uEye-vW);
  float reach=(1./(1.+r*r*.0008))*(.75+.25*uLow)+.10*uRiver*exp(-r*.022);reach*=.25+.75*(1.-smoothstep(70.,185.,r));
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
  c+=her(vW,n)*vec3(1.,.84,.68)*grain*.8;
  float haze=1.-exp(-max(0.,far-60.)*.0042);vec3 d=-v;d.y=.012;
  c=mix(c,evening(normalize(d))*.62,haze*.80);
  if(uOwn<.004)discard;gl_FragColor=vec4(c,1.)*uOwn;
}`
// The sand itself, on one strip that always faces us. x is measured in the units of the land.
export const FALL_VERT = PLACE + `uniform float uRiver;uniform vec3 uEye;varying vec2 vP;void main(){vec2 e=normalize(uEye.xz);float low=1.-position.y/${TOP}.,w=position.x*(3.+uRiver*(3.5+13.*low*low));vP=vec2(w,position.y);gl_Position=projectionMatrix*viewMatrix*vec4(place(vec3(e.y*w,position.y,-e.x*w)),1.);}`
export const FALL_FRAG = HEAD + `varying vec2 vP;
void main(){
  float x=vP.x,y=vP.y,px=fwidth(x),t=sqrt(max(TOP+6.-y,0.))*.9,down=clamp((TOP-y)/TOP,0.,1.); // t: how long a grain has been falling
  float river=uRiver*smoothstep(uFront-4.,uFront+16.,y);
  float beat=uPhase,clump=noise(vec2(1.7,t*2.6-beat)),gap=smoothstep(.16,.52,noise(vec2(8.3,t*4.1-beat*1.6)));
  float wide=mix(.22+.40*down,1.5+4.0*down*down,river);
  x+=(noise(vec2(21.,t*1.5-beat*.6))-.5)*wide*.7*down;
  float u=x/wide,au=abs(u);
  float w=max(wide*mix(.36,.25,river),px*.62),core=exp(-x*x/(w*w))*min(1.,wide*.9/px+.35);
  float strands=noise(vec2(u*5.5+1.3*noise(vec2(u*2.,t*.9-beat*.4)),t*1.1-beat*.55)),fine=noise(vec2(u*15.,t*2.4-beat*1.25));
  float veil=exp(-au*au*.55)*smoothstep(.30,.85,strands)*(.45+.9*fine);
  float outer=exp(-au*.95)*smoothstep(.52,.95,noise(vec2(u*3.1+9.,t*1.7-beat*.8)));
  vec2 cell=vec2(x/max(.62,px*2.2),t*17.-beat*6.);vec2 dot2=fract(cell)-.5;float h=hash(floor(cell)+5.),spark=step(1.-.16*exp(-au*.8)*river-.03,h)*(1.-smoothstep(.02,.20,dot(dot2,dot2)))*(.3+1.1*fract(h*57.))*smoothstep(.5,1.1,au)*(1.-smoothstep(2.6,3.4,au));
  float thread=(1.-river)*core*(.55+1.0*clump)*mix(1.,.40+.60*gap,.35+.65*uLow)*(.55+2.3*uFlow);
  vec3 c=vec3(1.,.57,.20)*thread*1.5+vec3(1.,.5,.15)*(1.-river)*(outer*.9+exp(-au*.9)*.16)*(.4+.8*clump)*uFlow;
  c+=river*(vec3(1.,.66,.30)*core*(.35+1.7*smoothstep(.15,.8,noise(vec2(u*19.+2.,t*1.3-beat*.8)))+1.5*fine*clump)+vec3(1.,.47,.12)*(veil*1.05+outer*.22))*(.35+.65*gap);
  c+=vec3(1.,.60,.24)*spark*(.25*uFlow+1.5*river);
  // The head of the river.
  c+=vec3(1.,.62,.26)*uRiver*smoothstep(uFront-3.,uFront+3.,y)*exp(-max(0.,y-uFront)/22.)*exp(-vP.x*vP.x*.35)*1.3*smoothstep(0.,30.,uFront);
  c*=smoothstep(uHill-3.,uHill-.5,y)*(1.-smoothstep(TOP-20.,TOP,y))*(1.-uHush);
  gl_FragColor=vec4(c,clamp(dot(c,vec3(.5)),0.,.85))*uOwn;
}`
export const CLOUD_VERT = PLACE + `varying vec2 vP;uniform float uHill,uBurst;uniform vec3 uEye;void main(){vec2 e=normalize(uEye.xz);float s=1.+.6*uBurst;vec2 p=position.xy*s;vP=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(place(vec3(e.y*p.x+e.x*2.,uHill-3.+p.y,-e.x*p.x+e.y*2.)),1.);}`
export const CLOUD_FRAG = HEAD + `varying vec2 vP;
void main(){
  vec2 p=vP/vec2(24.,13.);p.y+=.22;float r=length(p*vec2(1.,1.25+.4*p.y));
  float n=fbm(vec2(abs(vP.x)*.16-uPhase*.10,vP.y*.20-uPhase*.06+step(0.,vP.x)*9.));
  float a=exp(-r*r*4.2)*smoothstep(.20,.80,n+.35*exp(-r*4.))*(1.-smoothstep(.75,1.,r))*smoothstep(-.20,.10,p.y+abs(p.x)*.55);
  gl_FragColor=vec4(vec3(1.,.52,.17)*a*(.02+.16*uFlow+.62*uRiver)*(1.-uHush),a*.25*uRiver)*uOwn;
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
  gl_FragColor=vec4(c,a)*uOn*smoothstep(0.,.3,rim)*uOwn;
}`
export const GRAIN_VERT = PLACE + `uniform float uSize;varying float vFade;void main(){vec4 m=viewMatrix*vec4(place((modelMatrix*vec4(position,1.)).xyz),1.);gl_PointSize=clamp(uSize*9.6/max(-m.z,.04),1.,40.);vFade=1.;gl_Position=projectionMatrix*m;}`
// Loose grains: born in the fall, they drift off it slowly and catch its light.
export const DUST_VERT = PLACE + `uniform float uPhase,uTime,uSize,uRiver;attribute float aSeed;varying float vFade;
void main(){
  float f=fract(aSeed*7.13+uPhase*.016*(.5+aSeed)),a=aSeed*251.+uTime*.05*(aSeed-.5);vec3 p=position;
  float r=p.x*(.35+1.1*f)*(.30+.70*uRiver);p=vec3(cos(a)*r,mix(128.,10.,f*f*.6+f*.4),sin(a)*r);
  vFade=sin(f*3.14159)*(.35+.65*fract(aSeed*91.7));vec4 m=viewMatrix*vec4(place(p),1.);gl_PointSize=clamp(uSize*(.6+aSeed)*9.6/max(-m.z,.04),1.,5.);gl_Position=projectionMatrix*m;
}`
export const POINT_FRAG = `uniform float uAlpha,uOwn;uniform vec3 uTint;varying float vFade;void main(){vec2 q=gl_PointCoord-.5;float a=exp(-dot(q,q)*14.)*uAlpha*vFade*uOwn;gl_FragColor=vec4(uTint*a,0.);}`
