// How the nave, its great window, the light in the air and the person with the broom are painted.
import {CELLS, SLABS} from "./night-rose-glass.js"
import {HER} from "./night-her.js"
const F = x => x.toFixed(4), cells = k => CELLS.map(c => F(c[k])).join()
const BASE = /* glsl */`float sat(float x){return clamp(x,0.,1.);} float sq(float x){return x*x;} float ss(float a,float b,float x){x=sat((x-a)/(b-a));return x*x*(3.-2.*x);}
uniform sampler2D uPanes,uWheel,uUneven,uSlabs; uniform float uTime,uLit,uMoon; uniform vec3 uEye,uSun;
`
// Where a place of a pane is. a: turn, kind, chance, size; b: foot, tilt, depth, way outwards. uOpens: how far each kind has come loose
const POSE = /* glsl */`uniform vec4 uOpens; uniform float uTurn,uR; uniform vec2 uLean; uniform vec3 uMid,uFall; attribute vec4 a,b;
float loose(){ return dot(uOpens,vec4(equal(vec4(a.y),vec4(0.,1.,2.,3.)))); }
vec3 pose(vec2 p,float z,float o){ float big=1.+o*step(.9,a.w)*(a.y<.5?.28:a.y<1.5?.50:a.y<2.5?.36:.25),up=(p.y-b.x)*big,t=b.y*o*(.35+1.2*up),s=sin(t),c=cos(t); vec3 q=vec3(p.x*big,b.x+up*c-z*s+b.w*o,up*s+z*c+b.z*o+p.x*p.x*o*2.2); float g=a.x+uTurn,S=sin(g),C=cos(g); vec3 k=vec3(q.x*C+q.y*S,q.y*C-q.x*S,q.z-.30); vec2 n=uLean*clamp(o*1.4-.4,0.,1.); S=sin(n.x); C=cos(n.x); k.xz=vec2(k.x*C+k.z*S,k.z*C-k.x*S); S=sin(n.y); C=cos(n.y); k.yz=vec2(k.y*C+k.z*S,k.z*C-k.y*S); k.z+=.30; return uMid+uR*k; }
vec3 down(vec3 P){ return vec3(P.x+uFall.x*P.y,0.,P.z+uFall.z*P.y); }
const vec4 MID=vec4(${cells(0)}),WIDE=vec4(${cells(1)}),HIGH=vec4(${cells(2)}); vec3 cell(){ vec4 k=vec4(equal(vec4(a.y),vec4(0.,1.,2.,3.))); return vec3(dot(MID,k),dot(WIDE,k),dot(HIGH,k)); }
`
const GLASS = /* glsl */`// a piece's tone: the border keeps its own and is dark; the pieces of the field change from pane to pane
float own(float t,float h,float ring){ float u=abs(fract((t-.4)*.83+h*2.3)*2.-1.); return mix(t,mix(t,.22+.78*sq(u),ss(.32,.37,t)),step(.5,ring)); }
vec3 dye(float tone,float kind,float thin){ vec3 blue=mix(vec3(.004,.010,.085),vec3(.010,.085,.60),ss(.05,.75,tone))+vec3(.10,.34,.62)*sq(sq(tone))*(.3+thin),ruby=mix(vec3(.07,.000,.005),vec3(.56,.006,.014),ss(.05,.8,tone))+vec3(.45,.09,.015)*sq(sq(tone))*thin,gold=vec3(.62,.27,.045)*(.12+tone);
 return mix(mix(blue,ruby,ss(.2,.4,kind)),gold,ss(.65,.85,kind))*(.20+1.3*thin); }
`
export const WALL_VERT = /* glsl */`varying vec3 vP; void main(){ vP=vec3(position.x*90.,position.y*45.+45.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const WALL_FRAG = BASE + /* glsl */`uniform vec3 uMid; uniform float uR,uTurn,uHaze,uIn,uOpen,uBack; varying vec3 vP;
void main(){ if(uBack<0.&&uIn<.99&&(abs(vP.x)>28.||vP.y>46.))discard; vec2 p=(vP.xy-uMid.xy)/uR; float r=length(p),g=atan(p.x,p.y)-uTurn,f=abs(fract(g/.5235988+.5)-.5)*2.; float d=(texture2D(uWheel,vec2(f,r/1.2)).r-.5)*.1; vec4 n=texture2D(uUneven,vP.xy*.045),m=texture2D(uUneven,vP.xy*.17);
 vec2 s=(vP.xy-uSun.xy)/uR; float sun=dot(s,s); vec3 sky=vec3(.006,.020,.085)*(.3+.7*uLit)+uLit*(vec3(.02,.07,.26)*exp(-sun*2.5)+vec3(.9,.55,.25)*exp(-sun*60.)*.8); sky*=(1.-.85*uHaze)*mix(.12,1.,uIn);
 float e=max(fwidth(d),.0008),hole=(1.-ss(-e,e,d))*(1.-ss(1.0,1.02,r)),inner=1.-ss(1.,1.03,r);
 // the stone stands black against the light; only the slope of each opening that looks to the sun has some of it
 vec2 to=vec2(dFdx(d),dFdy(d)); float side=dot(to/max(length(to),1e-6),normalize(p+vec2(1e-4))),slope=(ss(.0,.003,d)-ss(.007,.013,d))*(.22-.78*side)+.42*ss(.0,.01,d)*(1.-ss(.008,.046,d))*sat(.25-side); float course=abs(fract(vP.y/1.3)-.5),stone=.45+.8*n.r+.35*(m.a-.5)-.25*ss(.46,.5,course);
 vec3 wall=vec3(.0030,.0040,.0070)*stone*(uMoon*.6+uLit*(1.5+.9*(1.-inner))); wall+=vec3(.12,.125,.15)*max(slope,0.)*inner*(.06*uMoon+uLit*(.55+.75*exp(-sun*2.)))*(.4+n.r); wall+=vec3(.002,.006,.020)*uLit*uHaze*exp(-sun*.9);
 float ring=(ss(1.02,1.045,r)-ss(1.052,1.075,r))+.7*(ss(1.10,1.125,r)-ss(1.13,1.15,r)); wall+=vec3(.016,.021,.034)*ring*(.3+uLit)*(.3+1.2*n.r)*(.55-.45*p.y);
 // blind arches at its foot
 float x=(fract(vP.x/3.2+.5)-.5)*3.2,y=vP.y-4.2,arch=(y>0.?length(vec2(abs(x)+.75,y))-2.0:abs(x)-1.25),low=1.-ss(6.6,6.8,vP.y); wall*=mix(1.,.35+.65*ss(-.1,.1,arch),low); float jamb=sat(.5+.5*x/1.25); wall+=vec3(.010,.014,.025)*(.45*uMoon+uLit)*low*((1.-ss(.0,.5,-arch))*step(arch,0.)*jamb*1.3+exp(-sq((arch-.16)/.13))*.45)*(.4+1.1*n.r); wall+=vec3(.012,.016,.028)*(.35*uMoon+uLit)*(ss(6.7,7.1,vP.y)-ss(7.1,7.16,vP.y));
 wall+=vec3(.030,.038,.058)*stone*uMoon*(1.-sat(uLit))*(.35+.65*inner); wall*=exp(-sq(p.x*.5)); if(uOpen<=.001)discard;gl_FragColor=vec4(mix(wall,sky,hole)*uOpen,uOpen); }`

export const FLOOR_VERT = /* glsl */`uniform float uBack; varying vec3 vPlane; void main(){ if(uBack>=0.){vPlane=(vec4((position.xy+vec2(projectionMatrix[2][0],projectionMatrix[2][1]))/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.,0.)*viewMatrix).xyz;gl_Position=vec4(position.xy,0.,1.);}else{vPlane=vec3(position.x*90.,0.,position.y*45.+45.);gl_Position=projectionMatrix*viewMatrix*vec4(vPlane,1.);} }`
export const FLOOR_FRAG = BASE + HER + /* glsl */`uniform vec3 uWho,uFall; uniform float uUp,uSweep,uIn,uOpen,uBack; varying vec3 vPlane;
float line(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*sat(dot(p-a,d)/max(dot(d,d),1e-4))); }
void main(){ vec3 vP=vPlane;float alpha=uOpen,edge=1.;if(uBack>=0.){alpha=uBack;vP=uEye-vPlane*uEye.y/min(vPlane.y,-.0001);edge=(1.-ss(80.,90.,abs(vP.x)))*ss(0.,5.,vP.z)*(1.-ss(85.,90.,vP.z))*ss(.005,.05,-vPlane.y);if(uOpen<=.001||edge<=.001){gl_FragColor=vec4(vec3(.004,.006,.012)*alpha,alpha);return;}}else if(uIn<.99&&(abs(vP.x)>28.||vP.z>74.||vP.z<-6.))discard; vec2 p=vP.xz; vec4 s=texture2D(uUneven,p*.021),t=texture2D(uSlabs,p/${F(SLABS)}),n=texture2D(uUneven,p*.13); float far=exp(-length(uEye-vP)/46.),gap=ss(.02,.34,t.r),stone=mix(.55,.28+.95*t.g,far)*(.55+.9*s.r)*(.8+.4*n.r)*mix(1.,.20+.80*gap,far);
 vec2 o=p-uWho.xz; float pool=exp(-dot(o*vec2(.15,.085),o*vec2(.15,.085)));
 vec3 c=vec3(.0068,.0078,.0100)*stone*(.5+.9*uLit)+vec3(.021,.025,.033)*stone*pool*uMoon;
 // polished by feet, and damp: it gives back the high light where it leans the right way
 vec3 h=normalize(uEye-vP)+normalize(vec3(-uFall.x,1.,-uFall.z)); vec2 lean=(t.ba-.5)*mix(.25,1.,far)-h.xz/max(h.y,.1); float damp=(.25+.75*gap)*(.35+1.1*n.g)*(.5+s.r),wet=exp(-dot(lean,lean)*38.)*damp;
 c+=mix(vec3(.060,.074,.100),vec3(.10,.11,.14),uLit)*wet*(.12+.88*exp(-dot(o*vec2(.19,.10),o*vec2(.19,.10))));
 // the shadow that the high light throws, towards us: skirt, shoulders, head; and the broom
 vec2 l=vec2(uFall.x*o.y/uFall.z-o.x,o.y/uFall.z); float wide=mix(.36,.15,sat(l.y/1.25)),sh=(1.-ss(wide-.10,wide+.14+.06*l.y,abs(l.x-mix(.26,0.,uUp)*sq(sat(l.y/1.3)))))*ss(-.16,.06,l.y)*(1.-ss(1.35,1.75,l.y)); float w=uSweep*(1.-uUp); sh=max(sh,.75*(1.-ss(.02,.13,line(l,mix(vec2(1.02+.24*w,0.),vec2(.42,0.),uUp),mix(vec2(.46,1.2),vec2(.40,1.6),uUp)))));
 // the jellyfish stands in the high light, and has one of her own: on the stone below her, and again in its polish
 c*=(1.-.86*sh)*mix(1.,herShade(vP,normalize(vec3(-uFall.x,1.,-uFall.z))),.25+.75*uLit); h=normalize(uEye-vP)+normalize(uHerAt.xyz-vP); lean=(t.ba-.5)*mix(.25,1.,far)-h.xz/max(h.y,.1);
 c+=her(vP,normalize(vec3((t.b-.5)*.5,1.,(t.a-.5)*.5)))*mix(vec3(.58,.51,.51),vec3(.085,.090,.105),uLit)*stone*(1.-.3*sh)+her(vP,normalize(uHerAt.xyz-vP))*exp(-dot(lean,lean)*22.)*damp*mix(.55,.16,uLit);
 if(alpha<=.001)discard; gl_FragColor=vec4(mix(vec3(.004,.006,.012)*alpha,c*uOpen,edge),alpha); }`

export const PATCH_VERT = BASE + POSE + /* glsl */`varying vec2 vUv; varying vec4 vA; varying vec2 vF; void main(){ vec3 c=cell(); vec2 l=position.xy; vec3 P=down(pose(vec2(l.x*c.y*a.w,mix(c.x,b.x,step(a.w,.9))+l.y*c.z*a.w),0.,loose()*.2)); vUv=(vec2(mod(a.y,2.),floor(a.y*.5))+l*.495+.5)*.5; vA=a; vF=P.xz; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`
export const PATCH_FRAG = BASE + HER + /* glsl */`uniform float uPatch,uOpen; uniform vec3 uWho,uFall; varying vec2 vUv,vF; varying vec4 vA;
void main(){ vec4 t=texture2D(uPanes,vUv,1.6),b=texture2D(uPanes,vUv,3.6); float soft=ss(.16,.96,b.r),n=texture2D(uUneven,vF*.05+uTime*.004).r,streak=texture2D(uUneven,vUv*2.3+vA.z*vec2(3.1,5.3)).g; float kind=vA.y<.5?.5+.5*ss(.66,1.,b.r):max(b.a,step(vA.w,.42)*.5);
 vec3 c=mix(mix(vec3(.050,.120,.36),vec3(.44,.040,.050),ss(.15,.45,kind)),vec3(.50,.40,.26),ss(.6,.95,kind)); float cut=mix(.55,1.,ss(.05,.75,t.g))*(.55+.75*mix(t.b,b.b,.4)); vec2 o=(vF-uWho.xz)*vec2(.13,.10);
 gl_FragColor=vec4(c*soft*cut*(.45+.6*n+.6*streak)*uPatch*mix(.22+.78*exp(-dot(o,o)),1.,uLit)*mix(1.,herShade(vec3(vF.x,0.,vF.y),normalize(vec3(-uFall.x,1.,-uFall.z))),.25+.75*uLit)*uOpen,0.); }`

export const PANE_VERT = BASE + POSE + /* glsl */`varying vec3 vL; varying vec4 vA; varying vec3 vP; varying vec2 vQ; varying float vIn,vRim; void main(){ vQ=position.xy; vRim=step(1.5,position.z); vec3 c=cell(); vIn=(c.x-position.y)/c.z; float mid=mix(c.x,b.x,step(a.w,.9)); vec2 l=position.xy; vec3 P; 
 if(position.z>1.5){ vec2 q=vec2(l.x,l.y-c.x)*a.w; P=pose(vec2(q.x,mid+q.y),-(position.z-2.)*.062*min(loose()*3.,1.),loose()); vL=vec3(l,position.z-1.); } else { P=pose(vec2(l.x*c.y*a.w,mid+l.y*c.z*a.w),0.,loose()); vL=vec3((vec2(mod(a.y,2.),floor(a.y*.5))+l*.495+.5)*.5,0.); }
 vA=a; vP=P; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`
export const PANE_FRAG = BASE + GLASS + /* glsl */`uniform float uR,uRun,uIn; uniform vec4 uOpens; varying vec3 vL,vP; varying vec4 vA; varying vec2 vQ; varying float vIn,vRim; // a thin rim seen from its edge runs far past its own ends: only vRim stays what it is there
void main(){ vec2 s=(vP.xy-uSun.xy)/uR; float sun=dot(s,s),glow=.40+.75*exp(-sun*2.)+1.5*exp(-sun*14.)*step(.5,vA.y),seen=uLit; 
 if(vRim>.5){ float k=sat(vL.z-1.); float run=exp(-sq(fract(atan(vL.x,vL.y-.6)*.159+vA.z-uRun)-.5)*40.); vec3 c=vec3(.10,.34,.95)*(.35+1.1*run)*glow; c=mix(c,vec3(.5,.03,.02)*(.3+run)*glow,step(.5,vA.y)*step(vA.y,1.5)*.8); c+=vec3(1.1,.62,.26)*sq(sat(vIn*1.3))*(.25+.8*glow)*.55; gl_FragColor=vec4(c*(1.-k)*(1.-k)*seen*1.3,(1.-k*.9)*.9*sat(uOpens.z*6.))*uIn; return; }
 vec4 t=texture2D(uPanes,vL.xy); vec4 n=texture2D(uUneven,vL.xy*1.7+vA.z*vec2(3.1,5.3)),m=texture2D(uUneven,vL.xy*5.+vA.z*vec2(7.1,1.3)); float d=(t.r-.5)*.1,e=max(fwidth(d),.0006),a=ss(-e*.3,e*1.4,d); 
 float kind=max(t.a,step(vA.w,.42)*.5),tone=own(t.b,vA.z,vA.y),l=t.g*.03;
 float lead=ss(.0016,.0018+max(e*1.3,.0018),l)*ss(.002,.005+e,d),thin=sat(.5+1.5*(n.g-.5)+1.0*(n.r-.5)+.7*(m.g-.5)+.22*exp(-l/.005)); 
 vec3 c=dye(tone,kind,thin)*(.75+.5*m.r)+vec3(.10,.25,.55)*m.b*.35*tone; c+=dye(1.,kind,1.)*m.b*.5*tone; c*=lead*mix(1.,mix(.55,.50,ss(.65,.85,kind)),ss(.2,.4,kind)); c+=vec3(1.5,1.05,.55)*exp(-dot(vQ,vQ)*16.)*step(vA.y,.5)*lead; c=c*glow*seen*1.25+mix(vec3(.25,.55,1.),vec3(1.,.30,.10),ss(.2,.4,kind))*exp(-sq((d-.0035)/.0022))*seen*glow*(.04+.45*sat(uOpens.z)*(.25+exp(-sq(fract(atan(vQ.x,vQ.y)*.159+vA.z-uRun)-.5)*30.)));
 vec2 nd=vec2(dFdx(d),dFdy(d)); nd/=max(length(nd),1e-6); float open=sat(uOpens.z*1.4),bevel=(1.-ss(.008,.026,d))*ss(.0,.004,d)*(.15+.85*open),face=dot(nd,normalize(vec2(.5,-.85))); c*=1.+bevel*face*.8; c+=mix(vec3(.05,.15,.42),vec3(.35,.03,.02),ss(.2,.4,kind))*bevel*sq(sat(face))*seen*(.2+glow)*.55*lead;
 float under=step(vA.w,1.02)*step(.95,vA.w)*step(.5,vA.y)*step(vA.y,2.5); c*=1.-.62*open*under*ss(.35,.8,abs(vQ.x)); c+=(vec3(.02,.06,.16)+c*1.6)*open*seen*(.25+glow)*exp(-sq((vQ.x*.8+vQ.y*.45+.25-.5*sin(uRun*2.+vA.z*6.))/.16))*.8*lead;
 c+=vec3(.0015,.004,.014)*lead*uMoon; gl_FragColor=vec4(c*a,a*.95)*uIn; }`

// Light in the air: a broad soft band from each great petal to its patch on the floor
export const BEAM_VERT = BASE + POSE + /* glsl */`uniform float uWide,uExtBeam; varying vec2 v; varying vec4 vA; varying float vY; void main(){ vec3 c=cell(),A=pose(vec2(0.,c.x+.03),0.,loose()*.2),B=down(A); if(uExtBeam>.5)B=vec3((sin(a.x)<0.?-1.:1.)*(17.+2.*abs(sin(a.x))),A.y-3.5,87.); float k=position.y*.5+.5; vec3 P=mix(A,B,k*1.04),x=cross(B-A,uEye-P); x/=max(length(x),1e-6); P+=x*position.x*uWide*uR*a.w; v=vec2(position.x,k); vA=a; vY=P.y; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`
export const BEAM_FRAG = BASE + GLASS + /* glsl */`uniform float uBeam,uIn,uExtBeam; varying float vY; varying vec2 v; varying vec4 vA;
void main(){ float x=1.-v.x*v.x,body=exp(-v.x*v.x*3.4)*x,n=texture2D(uUneven,vec2(v.x*.11+vA.z*3.7,v.y*.10-uTime*.003)).r,s=texture2D(uUneven,vec2(v.x*.16+vA.z*5.1,v.y*.02+uTime*.002)).g,dust=texture2D(uUneven,vec2(v.x*.5+vA.z,v.y*1.9-uTime*.01)).a;
 float along=ss(.12,.4,v.y)*mix(1.-ss(5.5,17.,vY),1.,uExtBeam)*(1.-ss(mix(.91,.76,uExtBeam),1.,v.y)),core=exp(-sq(v.x/.30)); vec3 c=vA.y<.5?mix(vec3(.56,.60,.78),vec3(.84,.70,.60),sat(uLit))*core+vec3(.16,.012,.022)*(1.-core):mix(vec3(.012,.045,.19),vec3(.030,.090,.27),fract(vA.z*7.)); gl_FragColor=vec4(c*body*along*uBeam*(.25+.5*n+.8*s)*(.93+.14*dust),0.)*uIn; }`

// The sun behind the heart: what it does to the air before the glass
export const SUN_VERT = /* glsl */`uniform vec3 uSun; uniform float uR; varying vec2 v; void main(){ v=position.xy; vec4 q=viewMatrix*vec4(uSun.xy,3.,1.); q.xy+=v*uR*1.5; gl_Position=projectionMatrix*q; }`
export const SUN_FRAG = BASE + /* glsl */`uniform float uTurn,uGlare,uHaze,uIn; varying vec2 v; void main(){ float r=length(v),g=atan(v.x,v.y+1e-5); float ray=.5+.5*texture2D(uUneven,vec2(g*.1591549*2.,uTime*.006)).g; vec3 c=vec3(1.,.66,.30)*(exp(-r*r*150.)*.28+exp(-r*9.)*.24*ray)+vec3(.04,.14,.42)*exp(-r*3.2)*.14*ray*uHaze; gl_FragColor=vec4(c*(1.-ss(.55,1.,r))*uGlare*uIn,0.); }`

export const DUST_VERT = BASE + POSE + HER + /* glsl */`uniform float uWide,uTall,uDust,uIn; attribute vec4 c; varying vec2 v; varying vec3 vC; void main(){ vec3 m=cell(),A=pose(vec2(0.,m.x+.03),0.,loose()*.2),B=down(A); float k=fract(c.x+uTime*.006*(1.+c.w)); vec3 P=mix(A,B,.12+.86*k); P+=uR*.13*vec3(c.y+.1*sin(uTime*.21+c.w*40.),.3*c.z+.06*sin(uTime*.3+c.x*50.),c.z); v=position.xy;
 float s=.055*(.5+c.w); vec4 q=viewMatrix*vec4(P,1.); float pix=-q.z*projectionMatrix[1][1]; s=max(s,1.1*-q.z/(projectionMatrix[1][1]*uTall)*1.); vC=(a.y<.5?vec3(1.,.72,.38):vec3(.35,.62,1.))*uDust*(.5+.5*sin(uTime*(.7+c.w)+c.x*90.))*ss(0.,.1,k)*(1.-ss(.9,1.,k)); vec3 to=uHerAt.xyz-P; vC=(vC+uHerLight.rgb*.9/(1.+dot(to,to)*uHerLight.w*6.))*uIn; q.xy+=position.xy*s; gl_Position=projectionMatrix*q; }`
export const DUST_FRAG = /* glsl */`varying vec2 v; varying vec3 vC; void main(){ float r=max(1.-dot(v,v),0.); gl_FragColor=vec4(vC*r*r,0.); }`

// Somebody in a long apron, in metres
export const WHO_VERT = /* glsl */`uniform vec3 uWho; varying vec2 v; void main(){ v=vec2(position.x*1.30+.34,position.y*1.05+.98); vec4 q=viewMatrix*vec4(uWho,1.); q.xy+=vec2(-v.x,v.y); gl_Position=projectionMatrix*q; }`
export const WHO_FRAG = BASE + HER + /* glsl */`uniform vec3 uWho; uniform float uSweep,uUp,uStride,uIn; uniform vec3 uTint; varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b,float r,float R){vec2 d=b-a;float h=sat(dot(p-a,d)/dot(d,d));return length(p-a-d*h)-mix(r,R,h);}
float smin(float a,float b,float k){float h=sat(.5+.5*(b-a)/k);return mix(b,a,h)-k*h*(1.-h);}
void main(){ float e=max(fwidth(v.y),.002)*1.1; vec2 p=v; float w=uSweep*(1.-uUp),lean=mix(.33+.05*w,.0,uUp); vec2 hip=vec2(-.02,.84),neck=hip+vec2(lean,mix(.48,.54,uUp)),t=neck+vec2(-.05,-.09);
 float skirt=seg(p,hip,vec2(-.03+.02*w,.24),.185,.335); skirt=max(skirt,.06-p.y+.014*sin(p.x*26.)); float back=seg(p,hip+vec2(-.01,.06),t,.175,.165),body=smin(skirt,back,.06);
 float shoe=min(seg(p,vec2(-.14+.04*uStride,.05),vec2(.03+.04*uStride,.045),.050,.040),seg(p,vec2(.10-.04*uStride,.05),vec2(.27-.04*uStride,.045),.050,.040));
 vec2 h1=mix(vec2(.60+.15*w,.98),vec2(.37,1.14),uUp),h2=mix(vec2(.52+.08*w,.78),vec2(.38,.93),uUp),tip=mix(vec2(.92+.24*w,.37),vec2(.42,.42),uUp),top=h1+(h1-tip)*mix(.55,.45,uUp);
 float stick=seg(p,tip,top,.017,.015); vec2 ax=normalize(tip-h1),o=p-tip; float along=dot(o,ax),side=dot(o,vec2(-ax.y,ax.x))+w*.16*sq(max(along,0.)*2.6); float brush=max(abs(side)-(.034+.30*sq(max(along+.03,0.))*2.2+.10*max(along,0.)),max(-along-.04,along-.43-.012*sin(side*150.))); brush=max(brush,.012-p.y); float band=max(abs(along-.03)-.016,abs(side)-.045);
 vec2 elbow=mix(t,h1,.48)+mix(vec2(-.04,-.15),vec2(-.03,-.16),uUp); float arm=min(seg(p,t+vec2(.02,-.03),elbow,.092,.078),seg(p,elbow,h1,.076,.046)); arm=min(arm,seg(p,mix(elbow,h1,.25),h2,.062,.044)); float hand=min(length(p-h1)-.047,length(p-h2)-.045);
 vec2 hc=neck+mix(vec2(.115,.035),vec2(-.035,.135),uUp),face=normalize(mix(vec2(.72,-.69),vec2(.62,.78),uUp)); float head=min(length(p-hc)-.108,length(p-hc-face*.085+vec2(face.y,-face.x)*.02)-.040); float scarf=min(max(length(p-hc+face*.022)-.132,dot(p-hc,face)-.040),seg(p,hc-face*.10+vec2(-.02,-.05),t+vec2(-.12,-.02),.055,.03)); scarf=min(scarf,seg(p,t+vec2(-.10,.02),t+vec2(.09,.03),.115,.085));
 // the apron hangs before the skirt
 float apron=max(seg(p,hip+vec2(.09,-.02),vec2(.17+.02*w,.28),.115,.19),skirt+.014); apron=min(apron,max(seg(p,hip+vec2(.09,.0),t+vec2(.10,-.10),.085,.07),back+.012));
 float d=min(min(min(body,shoe),min(stick,brush)),min(min(arm,hand),min(head,scarf))),a=1.-ss(-e,e,d),q,part=body; vec3 c=vec3(.060,.070,.105);
 #define ON(D,C) q=1.-ss(-e,e,D); c=mix(c,C,q); part=mix(part,D,q);
 ON(shoe,vec3(.03,.025,.03)) ON(apron,vec3(.50,.52,.56)) ON(stick,vec3(.26,.18,.11)) ON(brush,vec3(.50,.37,.20)*(.55+.45*sin(side*210./(1.+max(along,0.)*3.)))) ON(band,vec3(.20,.05,.04)) ON(head,vec3(.62,.41,.33)) ON(scarf,vec3(.30,.33,.42)) ON(arm,vec3(.56,.035,.045)) ON(hand,vec3(.62,.41,.33))
 vec2 g=vec2(dFdx(part),dFdy(part))/max(fwidth(v.y),1e-4); float rim=sat(1.+part/.055),up=sat(.22+.78*g.y*sign(dFdy(v.y))),fold=.84+.16*sin(p.x*36.+p.y*5.+2.*sin(p.y*4.))*(1.-ss(.9,1.1,p.y));
 vec3 light=vec3(.15,.185,.26)*(.34+1.25*up*rim)+(uTint*.62+.28*dot(uTint,vec3(.4,.4,.2)))*(.32+1.15*up*(.3+.7*rim)); vec3 to=uHerAt.xyz-uWho-vec3(0.,1.,0.); light+=her(uWho+vec3(0.,1.,0.),normalize(to))*(.35+1.3*rim*sat(.35+.65*dot(g*sign(dFdy(v.y)),normalize(vec2(-to.x,to.y))))); gl_FragColor=vec4(c*fold*light*a,a)*uIn; }`

// The pillars on both sides of the nave; an upright picture is too narrow for them
// uBig: where the church from outside stands while the room is still there, and how large (at other times 0, 0, 0, 1)
export const PILLAR_VERT = /* glsl */`uniform vec4 uBig; attribute vec4 a; varying vec3 vP,vN; varying float vS; void main(){ vS=a.w;
 if(a.w>.5){ vP=position; vN=vec3(0.,0.,1.); } else { float base=1.+.2*(1.-smoothstep(.0,.03,position.y)); vec2 s=position.xz*(1.+.10*cos(atan(position.z,position.x+1e-4)*8.))*base; vP=vec3(a.x+s.x*1.9,position.y*(a.z>0.?a.z:46.),a.y+s.y*1.9); vN=vec3(position.x,0.,position.z); }
 gl_Position=projectionMatrix*viewMatrix*vec4(vP*uBig.w+uBig.xyz,1.); }`
export const PILLAR_FRAG=BASE+HER+/*glsl*/`varying vec3 vP,vN;varying float vS; uniform float uExt,uTurn,uOpen,uBack; uniform vec4 uOpens;
// Outside: moonlit edges, candle in the door, window in embers, then burning
float arch(vec2 p,vec2 c,float w,float h){vec2 q=p-c;return max(max(abs(q.x)-w,-q.y),q.y>h-w?length(vec2(q.x,q.y-(h-w)))-w:q.y-h);}
void main(){
 if(vS>.5){
  vec3 NN=cross(dFdx(vP),dFdy(vP)),N=NN/max(length(NN),1e-6);if(dot(N,uEye-vP)<0.)N=-N;vec3 E=normalize(uEye-vP);
  vec2 q=(vP.xy-vec2(0.,24.5))/10.05;float r=length(q),g=atan(q.x,q.y)-uTurn;float lit=.86+.38*sat(uLit);
  if(vS>1.5&&vS<2.5){
   float f=abs(fract(g/.5235988+.5)-.5)*2.,d=(texture2D(uWheel,vec2(f,r/1.2)).r-.5)*.1,e=max(fwidth(d),.001),hole=(1.-ss(-e,e,d))*(1.-ss(1.,1.02,r));
   float k=r<.185?0.:(r<.455?1.:(r<.79?2.:3.)),theta=g-.5235988*floor(g/.5235988+.5);if(k>2.5)theta=g-.5235988*(floor(g/.5235988)+.5);
   vec2 p=vec2(sin(theta),cos(theta))*r;vec3 cell=k<.5?vec3(0.,.19,.19):(k<1.5?vec3(.2855,.125,.165):(k<2.5?vec3(.6265,.20,.25):vec3(.868,.135,.135)));
   vec2 uv=(vec2(mod(k,2.),floor(k*.5))+.5+.495*vec2(p.x/cell.y,(p.y-cell.x)/cell.z))*.5;vec4 t=texture2D(uPanes,uv);float fade=ss(.035,.12,fwidth(r)),lead=mix(ss(.03,.12,t.g),.74,fade),tone=mix(t.b,.64,fade);
   vec3 ruby=mix(vec3(.23,.003,.025),vec3(1.05,.05,.18),tone),blue=mix(vec3(.006,.035,.22),vec3(.13,.24,.95),tone),gold=mix(vec3(.45,.19,.025),vec3(1.35,.77,.20),tone);vec3 glass=k<.5?gold:k<1.5?ruby:k<2.5?mix(blue,ruby,.32+.26*sin(theta*19.+g*5.)):mix(gold,blue,.35+.35*sin(g*6.));
   glass*=lit*(.80+.85*exp(-r*r*2.4))*(.52+.72*lead);vec3 stone=vec3(.34,.25,.19)*(.42+.52*max(N.y,0.))+her(vP,N)*.36;
   float opens=ss(.04,.8,uOpens.z),alpha=uExt*(1.-hole*opens*.90*step(uBack,-.5));gl_FragColor=vec4(mix(stone,glass,hole)*alpha,alpha);return;}
  vec3 moon=normalize(vec3(-.66,.67,.34));float dif=sat(dot(N,moon)),rim=sq(1.-abs(dot(N,E)));vec4 rock=texture2D(uUneven,vec2(vP.x+vP.z*.41,vP.y)*.043);
  // Each course has one stagger. Move the joint only at a mortar line.
  float yy=vP.y*.91,xx=(vP.x+vP.z*.75)*.45+.5*mod(floor(yy),2.);
  vec2 cuts=abs(fract(vec2(xx,yy)+.5)-.5),aa=min(vec2(.17),fwidth(vec2((vP.x+vP.z*.75)*.45,yy)));
  vec2 mortar=(1.-smoothstep(vec2(.009),vec2(.028,.044)+aa,cuts))*max(vec2(0.),1.-aa*5.);
  float slab=texture2D(uUneven,(floor(vec2(xx,yy))+.5)*.084).r;
  float stone=(.60+.24*rock.r+.22*slab)*(1.-.36*max(mortar.x,mortar.y));
  vec2 grain=vec2(vP.x+vP.z*.7,vP.y)*.35;float footprint=max(length(dFdx(grain)),length(dFdy(grain)));stone+=.10*(texture2D(uUneven,grain).a-.5)*(1.-ss(.003,.011,footprint));
  vec3 c=vec3(.38,.35,.35)*stone*(.11+.72*dif)+vec3(.11,.15,.20)*rim*(.3+.7*dif);
  if(vS>2.5&&vS<3.5)c=vec3(.10,.15,.07)*(.26+.9*dif)*(.66+.52*rock.r)+vec3(.18,.10,.045)*rim;
  else{if(vP.y<.0)c*=mix(.12,.72,ss(-10.,0.,vP.y))*(.6+.7*rock.r);if(N.y>.3&&vP.y>24.)c*=.62;
   vec3 cd=vec3(sign(vP.x)*2.72,2.46,73.7)-vP;float flick=.94+.06*sin(uTime*3.1+sign(vP.x));c+=vec3(.64,.28,.085)/(1.+dot(cd,cd)*.16)*sat(dot(N,normalize(cd))+.34)*flick;
   vec3 window=vec3(0.,24.5,75.4)-vP;float pool=exp(-max(0.,length(window)-10.)*.53)*.49*lit;c+=mix(vec3(.10,.20,.56),vec3(.72,.075,.09),.5+.5*sin(g*4.))*pool*(.35+.65*rim);
   if(vP.z<70.&&abs(N.x)>.55&&vP.y>4.&&vP.y<22.){float opening=arch(vec2(mod(vP.z-47.,7.)-3.5,vP.y),vec2(0.,7.),.9,12.);c=mix(c,vec3(.16,.11,.26)*lit,ss(.15,-.12,opening));}
   if(abs(vP.x)>11.&&vP.z>76.&&vP.y>13.&&vP.y<31.){float opening=arch(vec2(abs(vP.x)-13.,vP.y),vec2(0.,14.),.74,12.);float rib=ss(.02,.15,abs(abs(vP.x)-13.))*ss(.015,.12,abs(fract(vP.y*.46)-.5));
    vec3 tower=vec3(.038,.048,.12)+vec3(.27,.13,.045)*exp(-sq((vP.y-17.)*.28));
    c=mix(c,tower*(.25+.75*rib)*lit,ss(.14,-.12,opening));}
   if(vP.z>75.7&&vP.z<76.12&&vP.y<11.&&vP.y>1.2&&abs(vP.x)>5.9&&abs(vP.x)<10.4){
    float dx=mod(abs(vP.x)-6.42,1.47)-.735;
    float slot=arch(vec2(dx,vP.y),vec2(0.,1.55),.48,8.48);
    c=mix(c,vec3(.018,.024,.065)+vec3(.15,.074,.022)*exp(-sq((vP.y-2.65)*.52)),ss(.11,-.03,slot));}
   if(vP.z>75.75&&vP.y>13.8){
    float band=abs(length(vP.xy-vec2(0.,24.5))-10.36);
    c+=vec3(.48,.23,.055)*(1.-ss(.065,.11,band))*(.5+.5*cos(g*48.));
    c*=.55+.45*ss(.04,.89,vP.z-75.8);}
   if(abs(abs(vP.x)-2.72)<.18&&vP.y>2.22&&vP.y<2.71&&vP.z>73.55&&vP.z<73.88)c=vec3(2.2,1.0,.28)*flick;
  }
  if(vS>3.5&&vS<4.5){
    c=vec3(.028,.032,.078)*stone*(.5+.7*dif)+vec3(.033,.057,.12)*rim;
    // Three narrow windows in the apse. The centre one burns higher.
    if(vP.z<44.3){
      float bay=clamp(floor(vP.x/2.45+.5),-1.,1.),x=vP.x-2.45*bay;
      float shape=arch(vec2(x,vP.y),vec2(0.,1.22),.88,9.8-abs(bay)*2.);
      vec2 uv=vec2(x*.58,vP.y*.47);
      float lead=abs(fract(uv.x+uv.y)-.5)*abs(fract(uv.x-uv.y)-.5);
      float jewel=ss(.06,.19,lead);
      vec3 tint=mix(vec3(.065,.16,.82),vec3(.9,.085,.11),sq(cos(vP.y*1.5+bay)))*(.45+.65*rock.g);
      tint+=vec3(.75,.35,.065)*jewel;
      c+=tint*(.14+.86*ss(.004,.027,lead))*ss(.02,-.09,shape)+vec3(.12,.12,.28)*exp(-abs(shape)*1.5);}
    else if(vP.y>.12)c+=vec3(.23,.086,.019)*exp(-abs(vP.y-2.)*.42)*(.42+.58*dif);
  }
  if(vS>4.5)c*=.64;
  if(vP.y<.12&&vP.y>-.01&&vP.z<78.2&&N.y>.7){
    // Leaded petals repeat in the paving towards the observer.
    vec2 q=vec2(vP.x*.18,(mod(vP.z-45.,10.)-5.)*.22);float rad=length(q),angle=atan(q.x,q.y);
    float bud=.5+.5*cos(angle*8.),wash=exp(-sq((rad-.32-.36*bud)*4.));
    vec4 tile=texture2D(uSlabs,vP.xz/12.);
    vec3 pool=mix(vec3(.045,.17,.78),vec3(.74,.035,.068),.5+.5*cos(angle*4.));
    c=(vec3(.04,.032,.075)+pool*(wash*.75+.09)+vec3(.86,.42,.13)*exp(-rad*6.))*(.38+.85*tile.g)*(.38+.62*ss(.01,.27,tile.r));}
  if(vP.z>77.&&vP.y<.02)c=vec3(.24,.21,.26)*stone*(.14+.64*max(0.,N.y)+.19*dif)+vec3(.16,.066,.019)*exp(-abs(vP.x)*.5);
  c+=her(vP,N)*vec3(.46,.42,.37)*stone;float alpha=uExt*(vS>2.5&&vS<3.5&&vP.y<0.?ss(-9.7,-7.5,vP.y):vP.y<0.?ss(-10.1,-8.2,vP.y):1.);
  if(alpha<=.001)discard;gl_FragColor=vec4(c*alpha,alpha);return;}
 vec3 L=vec3(0.,24.,2.)-vP;float d=length(L.xz),n=texture2D(uUneven,vec2(vP.x+vP.z,vP.y)*.07).r,f=sat(dot(vN.xz,L.xz)/max(d,1e-3)),flute=.7+.3*cos(atan(vN.z,vN.x+1e-4)*8.);vec3 c=vec3(.0032,.0042,.0075)*(.4+uMoon)+vec3(.030,.060,.155)*uLit*sq(f)*flute*exp(-d/34.)*exp(-sq((vP.y-20.)/22.))*1.4;c+=vec3(.010,.013,.020)*uMoon*f*flute*exp(-max(vP.y,0.)*.12);
 c+=vec3(.075,.095,.15)*uMoon*(1.-sat(uLit))*f*flute*(.45+.55*exp(-max(vP.y-16.,0.)*.045));
 c+=her(vP,normalize(vN+vec3(0.,0.,.001)))*vec3(.45,.42,.45);gl_FragColor=vec4(c*(.45+1.1*n)*uOpen,uOpen);}`
