// The body of the nebula: opaque dust, eroded like a cliff, hundreds of metres high, with a split that runs into its burning inside.
//
// It is far too fine to be worked out for every picture. But the lens of that world is slow, so each of a few states of the opening is worked out
// once, a few lines at a time, as true depth with its own shade (bake), and what is shown is laid together from those (night-nebula.js).
// A state holds no colours, only what light reaches the eye from where, so the song still moves the lights freely:
//   first   r light of the side lamp, g light of the inside, b how much of the sky behind comes through, a the dim light of the sky
//   second  r how far it is, g the glowing air of the inside alone, b what the fire throws on the forms round it
// One unit is 100 metres. The lens stands at FROM, looks along -z, and sees a little more above than below: a low horizon.
export const HEART = [.10, .62, -6.2], FROM = [0, -.25, 2.0], RISE = .15, NEAREST = 4, FARTHEST = 14

export const NOISE = `precision highp float; precision highp int; uniform float uZ; uniform float uSeed; layout(location=0) out highp vec4 o;
vec3 h3(ivec3 c,int k){ c=ivec3(mod(vec3(c),8.)); uvec3 v=uvec3(c)*uvec3(1597334673u,3812015801u,2798796415u); uint n=(v.x^v.y^v.z^uint(k*7919+int(uSeed)*31+17))*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; uvec3 r=n*uvec3(1u,16807u,48271u); r^=r>>16; return vec3(r&0xffffu)/32767.5-1.; }
float g(vec3 p,int k){ vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.); ivec3 c=ivec3(i); float r=0.; for(int a=0;a<8;a++){ ivec3 d=ivec3(a&1,(a>>1)&1,a>>2); vec3 w=mix(1.-u,u,vec3(d)); r+=w.x*w.y*w.z*dot(h3(c+d,k),f-vec3(d)); } return r; }
void main(){ vec3 p=vec3(gl_FragCoord.xy,uZ+.5)/8.; o=clamp(vec4(g(p,0),g(p,1),g(p,2),g(p,3))*.625+.5,0.,1.); }`

const SHAPE = `
uniform highp sampler3D uNoise; uniform float uOpen; uniform vec3 uKey;
const vec3 HEART=vec3(${HEART.map(x => x.toFixed(3)).join(",")}),FROM=vec3(${FROM.map(x => x.toFixed(3)).join(",")});
vec4 n4(vec3 p){ return textureLod(uNoise,p/8.,0.)*2.-1.; }
// The sheets along which it comes apart: they wind, slantwise, and meet, so that what stays between them stands as pillars before the fire
float rift(vec3 q){ vec3 u=vec3(q.x*.9+q.y*.35,q.y*.62-q.x*.30,q.z*.8)+n4(q*.9+5.).xyz*vec3(.5,.3,.3); float a=abs(n4(u*1.15+vec3(.3,1.1,0.)).w)*.62,b=abs(n4(u*1.9+vec3(2.7,0.,1.3)).y)*.44; return min(a,b+.05); }
float join(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
// A spire: foot, lean, radius below and above, height, depth
float spire(vec3 c,float x,float lean,float r0,float r1,float top,float z){ float y=c.y+2.4,h=clamp(y/(top+2.4),0.,1.2); vec2 o=vec2(c.x-x-lean*h*h,(c.z-z)*.85); return max(length(o)-mix(r0,r1,h*(1.6-.6*h)),(c.y-top)*.8); }
// Below 0 is dust. fine: how many of the small forms are counted
float reach_(vec2 off){ return length(off*vec2(.56,off.y<0.?.66:.52)); } // 1 is the edge of what the opening changes, as the lens sees it
float body(vec3 p,int fine){
 vec3 q=p-HEART,o_=q*vec3(.72,.72,.5); float w=uOpen>0.?exp(-dot(o_.xy,o_.xy)*2.9)*smoothstep(.90,.62,reach_(FROM.xy+(p-FROM).xy/max(FROM.z-p.z,.1)*(FROM.z-HEART.z)-HEART.xy)):0.,front=smoothstep(-.75,.15,q.z),part=uOpen*.102*w*front;
 vec3 m=p-q*.13*uOpen*w*front; // all of it moves a little away from the heart
 vec3 bend=n4(m*.42+vec3(0.,1.7,0.)).xyz; vec3 c=m+bend*vec3(.42,.40,.5);
 float a=spire(c,-1.05,1.05,1.75,.34,2.50,-6.6); a=join(a,spire(c,-1.15,.25,1.1,.16,1.55,-6.1),.3); a=join(a,spire(c,1.15,-.25,1.15,.20,.75,-6.5),.35);
 vec3 k_=(c-HEART-vec3(.05,-.45,-.05))/vec3(1.30,1.30,1.); k_.x+=k_.y*.45; a=join(a,length(k_)-1.,.4);
 // It stands in a sea of mist that runs smooth to its horizon: small slow swells, and nothing else
 float mist_=p.y+1.02+.10*bend.x+.05*n4(vec3(p.x*1.6,1.3,p.z*.9)).y; a=join(a,mist_*.9,.30); float calm=1.-smoothstep(.02,.42,mist_);
 if(a>.95) return a-.55;
 // Worn by the lamp: round heads towards it, long threads away from it
 vec3 u=c-uKey*dot(c,uKey)*.14; float d=0.,g=.30,f=1.15; vec3 v=u+bend.zxy*.5;
 for(int i=0;i<fine;i++){ vec4 n=n4(v*f+float(i)*1.37); float k=abs(n.x)*2.1; d+=g*(i<4?.50-k:k-.50); v+=n.yzw*.15/f; g*=.54; f*=2.05; }
 d*=1.-.93*calm; d=max(d,-.20); /* nothing is thrown so far out that it floats alone */ float whole=a+d*.6; a+=d;
 // The room inside, with thick walls, and the rift into it. Both lie within reach of the heart, and only where there is dust to take away
 if(uOpen>.0&&a<.12&&dot(q,q)<3.6){
  float room=length((q+vec3(0.,0.,.28)+bend*.4)*vec3(.74,.76,.95))-(.56+.24*uOpen)-.55*d; a=max(a,min(-room,-whole-.14));
  if(part>.019){ float cut=part-.018-rift(m-HEART)-.25*max(d,-.10)+.05*n4(c*4.3).x+.022*n4(c*9.1).y; a=max(a,cut*1.2); } }
 return a; }
`
export const bake = steps => `precision highp float; precision highp int; precision highp sampler3D;
layout(location=0) out highp vec4 o0; layout(location=1) out highp vec4 o1;
uniform vec2 uPx,uTan; uniform float uCoarse; uniform highp sampler2D uWas0,uWas1; ${SHAPE}
float hash(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 e=gl_FragCoord.xy*uPx*2.-1.; vec3 rd=vec3(e*uTan+vec2(0.,${RISE.toFixed(3)}),-1.);
 // Far from the heart nothing changes when it opens: what the closed state found there still holds
 vec2 off=FROM.xy+rd.xy*(FROM.z-HEART.z)-HEART.xy; float here=uOpen>0.?smoothstep(1.,.80,reach_(off)):0.; if(uOpen>0.&&here<=0.){ o0=texelFetch(uWas0,ivec2(gl_FragCoord.xy),0); o1=texelFetch(uWas1,ivec2(gl_FragCoord.xy),0); return; }
 float L=length(rd); rd/=L;
 float t=${NEAREST.toFixed(1)}+.03*hash(gl_FragCoord.xy),T=1.,key=0.,inner=0.,sky=0.,air=0.,far=0.,seen=0.,glow=0.,lamp=0.,fire=0.,up=0.,thrown=0.,lit=-9.,hazy=0.,ahead=0.; 
 for(int i=0;i<${steps};i++){ if(t>${FARTHEST.toFixed(1)}||T<.02)break; vec3 p=FROM+rd*t; float f=body(p,6),step_=clamp(f*.50,(.011+.0012*t)*uCoarse,.30); vec3 q=p-HEART; float r2=dot(q,q);
  float dens=smoothstep(.02,-.045,f)*48.+smoothstep(.11,0.,f)*.7,mist=uOpen>0.?.11*exp(-r2*.45)+.5*exp(-r2*14.):0.; // air that holds the light of the inside
  vec3 to=-q; float dist=length(to); to/=max(dist,1e-3); float j=hash(gl_FragCoord.yx+float(i)*7.3);
  if(mist>.012&&t>ahead){ float step2=max(step_,.10); ahead=t+step2; float reach=max(dist-.16,0.),block=0.; for(int k=0;k<4;k++) block+=smoothstep(.03,-.06,body(p+to*reach*(float(k)+j)*.25,2))*reach*.25; hazy=exp(-block*13.)/(.035+r2*1.9); air+=T*(1.-exp(-mist*step2))*hazy; }
  if(dens>.004){ float op=1.-exp(-dens*step_);
   if(t>lit&&T*op>.012){ lit=t+.030; // light changes more slowly than dust does
    // from the lamp at the side
    float through=0.,s_=.035; vec3 x=p; for(int k=0;k<6;k++){ x+=uKey*s_; through+=smoothstep(.04,-.08,body(x,k<2?5:k<4?3:1))*s_; if(through>.25)break; s_*=1.8; } lamp=exp(-through*15.)*(.16+.84*smoothstep(-1.1,1.0,p.y))*mix(1.,smoothstep(-.05,.45,length(q*vec3(.78,.74,.9))-.55),min(1.,uOpen*3.));
    // from the heart
    fire=0.; if(uOpen>0.&&r2<7.){ float block=0.,reach=max(dist-.16,0.),a0=0.; for(int k=0;k<6;k++){ float a1=(float(k)+1.)/6.; a1*=a1; block+=smoothstep(.03,-.06,body(p+to*mix(a0,a1,.3+.5*j)*reach,k<2?5:k<4?3:2))*(a1-a0)*reach; a0=a1; if(block>.4)break; }
     fire=block>.4?0.:exp(-block*13.)/(.035+r2*1.9)*clamp(.16+(body(p+to*.055,6)-f)*15.,.30,1.2); }
    up=clamp(.10+(body(p+vec3(-.030,.055,.040),6)-f)*9.,0.,1.)*(.35+.65*smoothstep(0.,.35,body(p+vec3(-.10,.30,.16),2)));
    // What the fire throws on all that turns to it, as if the lanes let it out on every side: only near forms stand in its way
    thrown=clamp((body(p+to*.06,5)-f)*13.,0.,1.); if(thrown>0.){ float near_=smoothstep(.03,-.06,body(p+to*.14,2))+smoothstep(.03,-.06,body(p+to*.36,2)); thrown*=exp(-near_*1.5)/(.30+r2*1.6)*smoothstep(-.80,-.35,p.y)*exp(-r2*.35); } }
   key+=T*op*lamp; inner+=T*op*fire*.55; sky+=T*op*up; glow+=T*op*thrown; far+=T*op*t; seen+=T*op; T*=1.-op; }
  t+=step_; }
 inner*=here; air*=here;
 float d=seen>.02?far/seen:${FARTHEST.toFixed(1)}; 
 o0=vec4(sqrt(clamp(vec3(key,inner*.08,T),0.,1.)),sqrt(sky)); o1=vec4((mix(${FARTHEST.toFixed(1)},d,smoothstep(0.,.3,seen))-${NEAREST.toFixed(1)})/${(FARTHEST - NEAREST).toFixed(1)},sqrt(clamp(air*.5,0.,1.)),sqrt(clamp(glow,0.,1.)),1.); }`
