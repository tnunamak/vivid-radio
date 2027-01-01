// One bend for everything: a strip of town lies along a way through the air (a small table of places and directions, remade for each picture) and is
// curled across that way by k, turns per metre. Tube, peel, ribbon and the far bands are the same lines with other numbers.
import {GIRTH, LANES, R} from "./night-rollcity-kit.js"
const f = x => x.toFixed(5)
export const SEGS = 128, BACK = -100, STEP = 12.5, BANDS = 7
const AIR = `
uniform vec3 uFar; uniform float uOpen,uT,uGlow;
vec3 air(vec3 d){ float g=dot(d,uFar), up=d.y;
 vec3 shut=mix(vec3(.026,.020,.066),vec3(.105,.058,.150),smoothstep(.55,.95,g)); shut=mix(shut,vec3(.19,.100,.165),smoothstep(.92,.985,g)); shut=mix(shut,vec3(.60,.335,.235),smoothstep(.972,.996,g));
 vec3 wide=mix(vec3(.018,.015,.055),vec3(.062,.044,.140),smoothstep(-.55,.05,up)); wide=mix(wide,vec3(.155,.085,.185),smoothstep(.72,.99,g)); wide+=vec3(.50,.25,.14)*pow(max(0.,g),90.); wide=mix(wide,vec3(.030,.026,.095),smoothstep(.22,.8,up)*.85);
 return mix(shut,wide,uOpen)*(1.+.25*uGlow); }
vec3 mist(vec3 c,vec3 p){ float d=length(p); float h=1.-exp(-pow(max(d/mix(335.,1150.,uOpen),0.),mix(2.25,1.5,uOpen))); return mix(c,air(p/max(d,1e-3)),h); }
vec4 veil(vec3 p){ float d=length(p), h=1.-exp(-pow(max(d/mix(335.,1150.,uOpen),0.),mix(2.25,1.5,uOpen))); return vec4(air(p/max(d,1e-3))*h,1.-h); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),w=fract(p); w=w*w*(3.-2.*w); return mix(mix(hash(i),hash(i+vec2(1,0)),w.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),w.x),w.y); }
// behind the one who comes with us it stays dark and quiet
float calm(vec2 s){ return (1.-smoothstep(-.34,.10,s.y))*(1.-.45*smoothstep(.45,1.1,abs(s.x))); }`
const WAY = `
uniform highp sampler2D tWay; uniform float uS;
void way(float s,out vec3 C,out vec3 T,out vec3 N,out float k,out float W){ float x=clamp((s-(${f(BACK)}))/${f(STEP)},0.,${f(SEGS - 1.001)}); int i=int(x); float w=fract(x);
 vec4 a=mix(texelFetch(tWay,ivec2(i,0),0),texelFetch(tWay,ivec2(i+1,0),0),w), b=mix(texelFetch(tWay,ivec2(i,1),0),texelFetch(tWay,ivec2(i+1,1),0),w), c=mix(texelFetch(tWay,ivec2(i,2),0),texelFetch(tWay,ivec2(i+1,2),0),w);
 C=a.xyz; k=max(a.w,1e-5); W=b.w; T=normalize(b.xyz); N=normalize(c.xyz-T*dot(c.xyz,T)); }
// where a metres across the strip and h over it come to lie; X and U are the directions along and up there
vec3 curl(float a,float h,vec3 C,vec3 T,vec3 N,float k,float W,out vec3 X,out vec3 U){ a*=W; h*=W; vec3 B=cross(T,N); float p=k*a, s=sin(p), c=cos(p); X=B*c+N*s; U=N*c-B*s; return C-N*${f(R)}+B*(s/k)+N*((1.-c)/k)+U*h; }`
// The same for what lies near (uAfar 0) and for the far towns (1): those hang on ways that are made once, in a table of their own, and each way hangs in the air by a matrix of its own, number row.
// One shader for both: a phone stops for each that it builds, and it would build these lines again for every kind.
const ROAD = `
uniform highp sampler2D tWay,tBand; uniform mat4 uBand[${BANDS}]; uniform float uS,uAfar;
vec4 row_(int i,int r){ return uAfar>.5?texelFetch(tBand,ivec2(i,r),0):texelFetch(tWay,ivec2(i,r),0); }
void way(float s,float row,out vec3 C,out vec3 T,out vec3 N,out float k,out float W){ bool far=uAfar>.5; float x=far?clamp(s,0.,1.)*${f(SEGS - 1.001)}:clamp((s-(${f(BACK)}))/${f(STEP)},0.,${f(SEGS - 1.001)}); int i=int(x), r=far?int(row+.5)*3:0; float w=fract(x);
 vec4 a=mix(row_(i,r),row_(i+1,r),w), b=mix(row_(i,r+1),row_(i+1,r+1),w), c=mix(row_(i,r+2),row_(i+1,r+2),w);
 C=a.xyz; T=normalize(b.xyz); N=normalize(c.xyz-T*dot(c.xyz,T)); if(far){ k=b.w; if(abs(k)<1e-5) k=1e-5; W=1.; } else { k=max(a.w,1e-5); W=b.w; } }
vec3 curl(float a,float h,vec3 C,vec3 T,vec3 N,float k,float W,out vec3 X,out vec3 U){ a*=W; h*=W; vec3 B=cross(T,N); float p=k*a, s=sin(p), c=cos(p); X=B*c+N*s; U=N*c-B*s; return (uAfar>.5?C:C-N*${f(R)})+B*(s/k)+N*((1.-c)/k)+U*h; }`
// uPlain: the houses further off are boxes with a roof, and have the size of it in iC
const HOUSE = `
attribute float aKind; attribute vec4 iA,iB; attribute vec3 iC; uniform float uPlain;
varying vec3 vP; varying vec2 vUv,vS; varying vec4 vLit; varying vec3 vWho; varying float vKind; varying vec4 vVeil;
void shape(out vec3 p,out vec3 n){ p=position; n=normal;
 if(uPlain>.5){ if(p.y>1.5) p.z*=iC.z; if(iC.y>.5){ p=vec3(p.z,p.y,-p.x); n=vec3(n.z,n.y,-n.x); } n=normalize(aKind>.5?n/vec3(iA.z,iC.x,iB.x):n); p=vec3(p.x*iA.z,p.y>1.?iA.w+(p.y-1.)*iC.x:p.y*iA.w,p.z*iB.x); }
 else p*=vec3(iA.z,iA.w,iB.x);
}
void light(vec3 n,float h){ vLit=vec4(max(0.,dot(n,vec3(.62,.44,-.65))),.5+.5*n.y,clamp(h/11.,0.,1.),step(.5,n.z)); }`
// iB.w: near, whether the house is stiff and does not bend with the ground; far, the number of its way
export const TOWN = [ROAD + AIR + HOUSE + `
void main(){ vec3 p,n,C,T,N,X,U; float k,W; bool stiff=uAfar<.5&&iB.w>.5; shape(p,n); way(uAfar>.5?iA.y:iA.y-uS,iB.w,C,T,N,k,W);
 vec3 o=curl(stiff?iA.x:iA.x+p.x,stiff?0.:p.y,C,T,N,k,W,X,U); if(stiff) o+=(X*p.x+U*p.y)*W; vP=o-T*p.z*W; if(uAfar>.5) vP=(uBand[int(iB.w+.5)]*vec4(vP,1.)).xyz;
 vKind=aKind; vUv=uv; vWho=vec3(iB.yz,iA.x); light(n,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); vS=gl_Position.xy/max(.01,gl_Position.w); vP-=cameraPosition; vVeil=veil(vP); }`, AIR + `
varying vec3 vP; varying vec2 vUv,vS; varying vec4 vLit; varying vec3 vWho; varying float vKind; varying vec4 vVeil; uniform float uLit,uLow,uAfar;
void main(){ float kind=floor(vKind+.5), dist=length(vP), quiet=calm(vS); float who=vWho.x; vec2 w=max(fwidth(vUv),1e-4);
 vec3 key=vec3(1.05,.60,.52), sky=vec3(.155,.115,.29), body, glow=vec3(0.);
 vec3 tile=mix(vec3(.37,.090,.100),vec3(.105,.082,.190),smoothstep(.38,.62,vWho.y)); tile*=.78+.5*who; tile=mix(tile,vec3(.07,.055,.13),quiet*.8);
 vec3 wall=mix(vec3(.62,.49,.41),mix(vec3(.60,.33,.30),vec3(.42,.35,.50),step(.5,vWho.y)),step(.55,fract(who*7.3))*.75);
 if(kind==1.){ float row=fract(vUv.y*1.15); body=tile*(1.-.22*smoothstep(.75,1.,row)*(1.-smoothstep(.12,.45,w.y*1.15))); }
 else if(kind==2.) body=wall*1.12; else if(kind==4.) body=mix(vec3(.060,.085,.085),vec3(.16,.075,.11),who); else if(kind==7.) body=vec3(.055,.035,.060); else body=wall;
 float seen=1.-smoothstep(.22,.75,max(w.x,w.y));
 if(kind==0.||kind==3.||kind==5.||kind==10.){ vec2 q=fract(vUv), id=floor(vUv); float a; if(kind==5.){ q=vUv; id=vec2(9.); }
  if(kind==3.){ vec2 z=vec2(q.x-.5,q.y); float top=.52; a=z.y<top?(1.-smoothstep(.36-w.x,.36+w.x,abs(z.x))):(1.-smoothstep(.36-w.x,.36+w.x,length(vec2(z.x,(z.y-top)*1.05)))); }
  else { vec2 z=abs(q-vec2(.5,.52)); vec2 half_=kind==5.?vec2(.42,.42):vec2(.20,.29); a=(1.-smoothstep(half_.x-w.x,half_.x+w.x,z.x))*(1.-smoothstep(half_.y-w.y,half_.y+w.y,z.y)); }
  a=mix(kind==3.?.5:.22,a,seen); if(kind==10.) a*=step(abs(id.x-1.),.2)*step(id.y,.5); float h=hash(id+floor(who*913.)*vec2(1.,7.)+vLit.w*3.), part=uLit*(1.-.72*quiet)*mix(1.,.55,smoothstep(120.,420.,dist)); float on=mix(part,smoothstep(h-.04,h+.04,part),seen);
  body=mix(body,vec3(.035,.026,.060),a*.85); glow=mix(vec3(1.9,.72,.19),vec3(2.5,1.25,.48),fract(h*5.7))*a*on*(kind==3.?.62:1.)*(.75+.35*uLow)*(1.-.35*quiet)*mix(1.,.55,smoothstep(150.,600.,dist)*(1.-.6*uOpen)); }
 if(uAfar>.5) glow*=1.9;
 if(kind==6.) glow=vec3(3.2,1.7,.62);
 float near=mix(.42,1.,smoothstep(60.,330.,dist));
 vec3 lit=key*vLit.x*near*(1.-.55*quiet)+sky*(.25+.95*vLit.y)*mix(.55,1.,vLit.z)*(1.-.42*quiet);
 vec3 c=body*lit*1.25+body*vec3(.50,.20,.07)*exp(-vLit.z*5.)*(1.-.6*quiet)+glow; gl_FragColor=vec4(c*vVeil.a+vVeil.rgb,1.); }`]
export const GROUND = [ROAD + `attribute vec2 iRow; varying vec3 vP; varying vec2 vQ,vS;
void main(){ vec3 C,T,N,X,U; float k,W; bool far=uAfar>.5; float a=far?position.x*iRow.y:position.x; way(position.y,iRow.x,C,T,N,k,W); vP=curl(a,0.,C,T,N,k,W,X,U); if(far) vP=(uBand[int(iRow.x+.5)]*vec4(vP,1.)).xyz; vP-=cameraPosition; vQ=vec2(a,far?position.y*1400.:position.y+uS); gl_Position=projectionMatrix*viewMatrix*vec4(vP+cameraPosition,1.); vS=gl_Position.xy/max(.01,gl_Position.w); }`, AIR + `
varying vec3 vP; varying vec2 vQ,vS; uniform float uLow;
void main(){ float block=${f(GIRTH / LANES)}, l=abs(fract(vQ.x/block+.5)-.5)*block, q=calm(vS); vec3 c; if(gl_FrontFacing){ float lane=(1.-smoothstep(1.6,2.9,l)), pool=exp(-pow(abs((fract(vQ.y/27.)-.5)*27./6.),2.)); c=vec3(.030,.021,.046)+lane*vec3(.030,.018,.030)+vec3(.40,.145,.045)*lane*(.10+.90*pool)*(.5+.4*uLow)*(1.-.65*q)*(1.-.75*smoothstep(90.,380.,length(vP))); }
 else { float rib=smoothstep(.44,.5,abs(fract(vQ.y/27.)-.5)); c=mix(vec3(.050,.034,.072),vec3(.10,.055,.085),rib); }
 gl_FragColor=vec4(mist(c,vP),1.); }`]
export const SKY = [`varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position.z=gl_Position.w*.99999; }`, AIR + `varying vec3 vP; void main(){ vec3 d=normalize(vP), c=air(d); float n=noise(vec2(d.x*5.+uT*.01,d.y*11.))*.6+noise(vec2(d.x*11.-uT*.013,d.y*26.))*.4; c*=1.+uOpen*.38*(n-.5); gl_FragColor=vec4(c,1.); }`]
// the bridge, each half stiff at its wall (uAt: across, along), and whoever walks free of the town (uFree)
export const IRON = [WAY + `attribute float aKind; uniform vec2 uAt; varying vec3 vP,vN; varying float vKind; 
void main(){ vec3 C,T,N,X,U; float k,W; way(uAt.y-uS,C,T,N,k,W); vec3 o=curl(uAt.x,0.,C,T,N,k,1.,X,U); vP=o+X*position.x+U*position.y-T*position.z-cameraPosition; vN=X*normal.x+U*normal.y-T*normal.z; vKind=aKind; gl_Position=projectionMatrix*viewMatrix*vec4(vP+cameraPosition,1.); }`, AIR + `
varying vec3 vP,vN; varying float vKind; void main(){ vec3 n=normalize(vN); vec3 c=vec3(.060,.034,.060)*(.5+.5*n.y)+vec3(.055,.028,.032)*max(0.,dot(n,uFar)); if(vKind>5.5&&vKind<6.5) c=vec3(3.2,1.6,.55); gl_FragColor=vec4(mix(c,mist(c,vP),.55),1.); }`]
export const BODY = [`attribute float aKind; varying vec3 vP,vN; varying float vKind,vH; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz-cameraPosition; vN=mat3(modelMatrix)*normal; vKind=aKind; vH=position.y; gl_Position=projectionMatrix*viewMatrix*w; }`, AIR + `
varying vec3 vP,vN; varying float vKind,vH; uniform float uNear;
void main(){ vec3 n=normalize(vN), v=normalize(-vP); if(!gl_FrontFacing) n=-n; vec3 base=vKind>8.5?vec3(.58,.34,.27):vKind>7.5?vec3(.62,.055,.060):vec3(.085,.045,.095); float back=max(0.,dot(n,uFar)), rim=pow(abs(1.-abs(dot(n,v))),2.5); vec3 c=base*(vec3(.16,.12,.25)*(.6+.5*n.y)+vec3(1.,.55,.42)*(back*.9+rim*.8)); if(vKind>7.5&&vKind<8.5) c+=base*vec3(.75,.42,.32)*(.35+.4*max(0.,dot(-v,uFar))); gl_FragColor=vec4(mix(c,mist(c,vP),.5),1.); }`]
// what floats across when the weight lets go: paper, hats, washing (iO: angle it starts from, way along, size, seed; iD: kind, drift)
export const LOOSE = [`attribute vec4 iO; attribute vec3 iD; uniform float uFloat,uTurn,uFlow,uT; varying vec3 vP,vN; varying vec3 vC;
mat3 spin(vec3 a){ vec3 s=sin(a),c=cos(a); return mat3(c.y*c.z,c.y*s.z,-s.y,s.x*s.y*c.z-c.x*s.z,s.x*s.y*s.z+c.x*c.z,s.x*c.y,c.x*s.y*c.z+s.x*s.z,c.x*s.y*s.z-s.x*c.z,c.x*c.y); }
void main(){ float q=iO.w, age=max(0.,uFloat-q*1.1), go=1.-exp(-age/(1.7+3.*fract(q*7.))), a=iO.x+uTurn*.0; vec2 r=vec2(sin(a),-cos(a)); vec2 at=r*(39.-go*(46.+24.*fract(q*13.)))+vec2(-r.y,r.x)*iD.y*go*16.; at+=vec2(sin(uT*.31+q*40.),cos(uT*.27+q*60.))*2.2*go; at.y+=age*.55;
 vec3 o=vec3(at,-iO.y+uFlow*(.55+.25*fract(q*5.))); float size=iO.z*smoothstep(0.,1.1,age)*smoothstep(24.,48.,-o.z); vec3 e=vec3(q*6.+uT*(.35+.4*fract(q*3.)),q*17.+uT*.3,q*11.+uT*.22*(iD.y)); if(iD.x>1.5) e=vec3(.55*sin(uT*.31+q*30.)-.15,uT*.2+q*9.,.6*sin(uT*.27+q*50.)); mat3 m=spin(e); vec3 p=position; p.y+=iD.x<1.5?.16*sin(p.x*3.+uT*1.3+q*20.):0.; vP=o+m*(p*size*vec3(1.,1.,iD.x<.5?1.35:1.))-cameraPosition; vN=m*normal; vC=iD.x<.5?vec3(.72,.62,.56):iD.x<1.5?mix(vec3(.55,.30,.24),vec3(.50,.45,.62),step(.5,fract(q*9.))):mix(vec3(.15,.10,.31),mix(vec3(.60,.33,.14),vec3(.50,.36,.38),step(.7,fract(q*9.))),step(.42,fract(q*9.))); gl_Position=projectionMatrix*viewMatrix*vec4(vP+cameraPosition,1.); }`, AIR + `
varying vec3 vP,vN,vC; void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float b=max(0.,dot(n,uFar)); vec3 c=vC*(vec3(.20,.14,.28)*(.65+.35*n.y)+vec3(.95,.52,.40)*(b+.42*(1.-b)*max(0.,dot(normalize(vP),uFar)))); gl_FragColor=vec4(mist(c,vP),1.); }`]
export const DOVE = [`attribute vec4 iO; uniform float uT,uFloat,uFlow; varying vec3 vP; varying float vW; 
void main(){ float q=iO.w, a=iO.x+uT*(.16+.05*q), r=iO.z*(1.+.35*sin(uT*.11+q*30.)), bank=.5; vec3 o=vec3(cos(a)*r,sin(a*1.+q)*r*.42+6.,-iO.y+sin(a)*r*.9), dir=normalize(vec3(-sin(a),cos(a+q)*.42,cos(a)*.9)), side=normalize(cross(dir,vec3(0.,1.,0.))), up=cross(side,dir); float glide=smoothstep(-.2,.5,sin(uT*.7+q*40.)), flap=sin(uT*8.5+q*50.)*.75*(1.-glide*.85)+.22; vec3 p=position*1.25; float w=abs(p.x); p.y+=w*flap; p.x*=cos(flap*.8); vP=o+side*p.x+up*p.y+dir*p.z-cameraPosition; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(vP+cameraPosition,1.); }`, AIR + `varying vec3 vP; varying float vW; void main(){ vec3 c=mix(vec3(.52,.42,.46),vec3(.80,.60,.56),clamp(vW,0.,1.)); gl_FragColor=vec4(mix(c,mist(c*.85,vP),.75),1.); }`]
// washing between the houses; it hangs towards whatever is down (uDown), and has a little lag at its hem
export const WASH = [WAY + `attribute vec4 iA,iB; uniform vec3 uDown; uniform float uT,uLoose; varying vec3 vP,vC; varying float vY;
void main(){ vec3 C,T,N,X,U; float k,W, s=mod(iA.y-uS+20.,${f(27 * 16)})-20.; way(s,C,T,N,k,W); vec3 o=curl(iA.x,iA.z,C,T,N,k,W,X,U), d=normalize(uDown*1.15-U*.35+T*.25*sin(uT*.9+iB.y*20.)+X*.001); float y=position.y; o+=X*position.x*iB.x; o+=(iB.z>.5?-U:d)*y*iA.w*(1.-smoothstep(330.,408.,s)); o+=(T*sin(uT*1.1+iB.y*30.+y*2.+position.x*3.)*.28+U*uLoose*.9)*y*(iB.z>.5?0.:1.); vP=o-cameraPosition; vY=y; vC=iB.z>.5?vec3(.05,.035,.05):mix(vec3(.66,.56,.55),mix(vec3(.48,.11,.12),vec3(.30,.25,.50),step(.72,iB.y)),step(.45,iB.y)); gl_Position=projectionMatrix*viewMatrix*vec4(vP+cameraPosition,1.); }`, AIR + `varying vec3 vP,vC; varying float vY; void main(){ vec3 c=vC*mix(vec3(.50,.32,.34),vec3(.34,.24,.33),vY); gl_FragColor=vec4(mist(c,vP),1.); }`]
// smoke goes from each chimney to the middle and lies there as a thread (position.x: side, y: 0..1 of its way)
export const SMOKE = [WAY + `attribute vec4 iA; uniform float uT,uOpen; varying vec2 vQ; varying vec3 vP; varying float vA;
vec3 at(float y,float s){ vec3 C,T,N,X,U; float k,W; way(s+y*y*26.,C,T,N,k,W); return curl(iA.x+sin(y*5.+uT*.35+iA.w*20.)*1.6*y,14.+(${f(R - 17)})*(1.-pow(max(1.-y,0.),1.7)),C,T,N,k,W,X,U); }
void main(){ float s=mod(iA.y-uS+10.,${f(27 * 14)})-10., y=position.y; vec3 o,d; for(int i=0;i<32;i++){ if(float(i)>2.5+uOpen*.1) break; /* three places; but a phone that could count them would write the way out three times */ vec3 q=at(i==0?y:i==1?min(1.,y+.04):max(0.,y-.04),s); if(i==0) o=q; else if(i==1) d=q; else d-=q; } vec3 v=normalize(o-cameraPosition), side=normalize(cross(d,v)+1e-4); vP=o+side*position.x*(.5+4.2*y)*iA.z-cameraPosition; vQ=vec2(position.x,y*3.-uT*.22+iA.w*9.); vA=smoothstep(0.,.12,y)*(1.-smoothstep(.55,1.,y))*smoothstep(25.,80.,s)*(1.-smoothstep(290.,365.,s)); gl_Position=projectionMatrix*viewMatrix*vec4(vP+cameraPosition,1.); }`, AIR + `varying vec2 vQ; varying vec3 vP; varying float vA; void main(){ float e=1.-vQ.x*vQ.x; float a=vA*e*e*(.45+.55*noise(vQ*vec2(2.,2.6)))*.17; vec3 c=mist(vec3(.34,.22,.33),vP); gl_FragColor=vec4(c*a,a); }`]
export const THREAD = [WAY + `uniform float uT,uOpen; varying vec2 vQ; varying vec3 vP; 
void main(){ vec3 C,T,N; float k,W; way(position.y,C,T,N,k,W); vec3 o=C+vec3(0.,2.,0.)+vec3(sin(position.y*.021+uT*.05)*3.,sin(position.y*.033-uT*.04)*2.,0.), v=normalize(o-cameraPosition), side=normalize(cross(T,v)); vP=o+side*position.x*(5.+2.*sin(position.y*.05+uT*.06))-cameraPosition; vQ=vec2(position.x,(position.y+uS)*.03); gl_Position=projectionMatrix*viewMatrix*vec4(vP+cameraPosition,1.); }`, AIR + `varying vec2 vQ; varying vec3 vP; void main(){ float e=1.-vQ.x*vQ.x, n=noise(vec2(vQ.x*1.4+uT*.03,vQ.y-uT*.02)), d=length(vP); float a=e*e*smoothstep(.15,.75,n+.25*e)*.26*smoothstep(50.,120.,d)*(1.-uOpen); vec3 c=mist(vec3(.50,.31,.38),vP)*1.12; gl_FragColor=vec4(c*a,a); }`]
export const LAMPS = [WAY + `attribute vec3 iA; uniform float uPx,uLow; varying float vA; void main(){ vec3 C,T,N,X,U; float k,W, s=iA.y*27.-mod(uS,27.)+13.5; way(s,C,T,N,k,W); vec3 o=curl(iA.x,3.6,C,T,N,k,W,X,U); gl_Position=projectionMatrix*viewMatrix*vec4(o,1.); float d=length(o-cameraPosition), px=uPx*2.6/d; vec2 q=gl_Position.xy/max(.01,gl_Position.w); gl_PointSize=clamp(px,2.,40.); vA=min(1.,px*px/4.)*(.55+.3*uLow)*exp(-d/170.)*(1.-.7*(1.-smoothstep(-.4,.05,q.y))); }`, `varying float vA; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); gl_FragColor=vec4(vec3(2.4,1.02,.30)*(exp(-r*16.)+.13*exp(-r*3.)*(1.-r))*vA*step(r,1.),0.); }`]
