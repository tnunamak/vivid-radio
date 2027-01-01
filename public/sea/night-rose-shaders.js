// How the nave, its great window, the light in the air and the person with the broom are painted.
import {CELLS} from "./night-rose-glass.js"
const F = x => x.toFixed(4), cells = k => CELLS.map(c => F(c[k])).join()
const BASE = /* glsl */`float sat(float x){return clamp(x,0.,1.);} float sq(float x){return x*x;} float ss(float a,float b,float x){x=sat((x-a)/(b-a));return x*x*(3.-2.*x);}
uniform sampler2D uPanes,uWheel,uUneven; uniform float uTime,uLit,uMoon; uniform vec3 uEye,uSun;
`
// Where a place of a pane is. a: turn, kind, chance, size; b: foot, tilt, depth, way outwards. uOpens: how far each kind has come loose
const POSE = /* glsl */`uniform vec4 uOpens; uniform float uTurn,uR; uniform vec3 uMid,uFall; attribute vec4 a,b;
float loose(){ return dot(uOpens,vec4(equal(vec4(a.y),vec4(0.,1.,2.,3.)))); }
vec3 pose(vec2 p,float z,float o){ float big=1.+o*step(.9,a.w)*(a.y<.5?.1:a.y<1.5?.50:a.y<2.5?.34:.25),up=(p.y-b.x)*big,t=b.y*o*(.35+1.2*up),s=sin(t),c=cos(t); vec3 q=vec3(p.x*big,b.x+up*c-z*s+b.w*o,up*s+z*c+b.z*o+p.x*p.x*o*2.2); float g=a.x+uTurn,S=sin(g),C=cos(g); return uMid+uR*vec3(q.x*C+q.y*S,q.y*C-q.x*S,q.z); }
vec3 down(vec3 P){ return vec3(P.x+uFall.x*P.y,0.,P.z+uFall.z*P.y); }
const vec4 MID=vec4(${cells(0)}),WIDE=vec4(${cells(1)}),HIGH=vec4(${cells(2)}); vec3 cell(){ vec4 k=vec4(equal(vec4(a.y),vec4(0.,1.,2.,3.))); return vec3(dot(MID,k),dot(WIDE,k),dot(HIGH,k)); }
`
const GLASS = /* glsl */`// a piece's tone: the border keeps its own and is dark; the pieces of the field change from pane to pane
float own(float t,float h,float ring){ float u=abs(fract((t-.4)*.83+h*2.3)*2.-1.); return mix(t,mix(t,.22+.78*sq(u),ss(.32,.37,t)),step(.5,ring)); }
vec3 dye(float tone,float kind,float thin){ vec3 blue=mix(vec3(.004,.010,.085),vec3(.010,.085,.60),ss(.05,.75,tone))+vec3(.10,.34,.62)*sq(sq(tone))*(.3+thin),ruby=mix(vec3(.07,.000,.005),vec3(.56,.006,.014),ss(.05,.8,tone))+vec3(.45,.09,.015)*sq(sq(tone))*thin,gold=vec3(.62,.27,.045)*(.12+tone);
 return mix(mix(blue,ruby,ss(.2,.4,kind)),gold,ss(.65,.85,kind))*(.20+1.3*thin); }
`
export const WALL_VERT = /* glsl */`varying vec3 vP; void main(){ vP=vec3(position.x*90.,position.y*45.+45.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const WALL_FRAG = BASE + /* glsl */`uniform vec3 uMid; uniform float uR,uTurn; varying vec3 vP;
void main(){ vec2 p=(vP.xy-uMid.xy)/uR; float r=length(p),g=atan(p.x,p.y)-uTurn,f=abs(fract(g/.5235988+.5)-.5)*2.; float d=(texture2D(uWheel,vec2(f,r/1.2)).r-.5)*.1; vec4 n=texture2D(uUneven,vP.xy*.045);
 vec2 s=(vP.xy-uSun.xy)/uR; float sun=dot(s,s); vec3 sky=vec3(.006,.020,.085)*(.3+.7*uLit)+uLit*(vec3(.02,.07,.26)*exp(-sun*2.5)+vec3(.9,.55,.25)*exp(-sun*60.)*.8);
 float e=max(fwidth(d),.0008),hole=(1.-ss(-e,e,d))*(1.-ss(1.0,1.02,r));
 // stone: a hollow moulding round each opening catches the light
 vec2 to=vec2(dFdx(d),dFdy(d)); float inner=1.-ss(1.,1.03,r),side=dot(to/max(length(to),1e-6),normalize(p+vec2(1e-4))),edge=(ss(.0,.004,d)-ss(.010,.016,d))*(.30-.70*side)+.18*exp(-max(d,0.)/.02); vec3 wall=vec3(.010,.015,.030)*(.4+.9*n.r)*(uMoon*.6+uLit);
 wall+=vec3(.085,.115,.20)*max(edge,0.)*inner*(.10*uMoon+uLit*(.18+1.1*exp(-sun*2.)))*(.3+1.3*n.r); wall+=vec3(.006,.016,.050)*uLit*exp(-sun*.9);
 float ring=(ss(1.02,1.055,r)-ss(1.06,1.075,r))+.7*(ss(1.09,1.125,r)-ss(1.13,1.14,r)); wall+=vec3(.012,.022,.056)*ring*(.3+uLit)*(.3+1.2*n.r)*(.6+.5*p.y);
 // blind arches at its foot
 float x=(fract(vP.x/3.2+.5)-.5)*3.2,y=vP.y-4.2,arch=(y>0.?length(vec2(abs(x)+.75,y))-2.0:abs(x)-1.25),low=1.-ss(6.6,6.8,vP.y); wall*=mix(1.,.35+.65*ss(-.1,.1,arch),low); float jamb=sat(.5+.5*x/1.25); wall+=vec3(.012,.021,.046)*(.45*uMoon+uLit)*low*((1.-ss(.0,.5,-arch))*step(arch,0.)*jamb*1.3+exp(-sq((arch-.16)/.13))*.45)*(.4+1.1*n.r); wall+=vec3(.012,.02,.045)*(.35*uMoon+uLit)*(ss(6.7,7.1,vP.y)-ss(7.1,7.16,vP.y));
 wall*=exp(-sq(p.x*.55)); gl_FragColor=vec4(mix(wall,sky,hole),1.); }`

export const FLOOR_VERT = /* glsl */`varying vec3 vP; void main(){ vP=vec3(position.x*90.,0.,position.y*45.+45.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const FLOOR_FRAG = BASE + /* glsl */`uniform vec3 uWho,uMid; uniform float uR; varying vec3 vP;
void main(){ vec2 p=vP.xz; float row=floor(p.y/1.7),h=fract(sin(row*17.3)*43.7),col=floor(p.x/2.3+h*3.),q=fract(sin(col*91.7+row*37.1)*437.5); vec2 f=vec2(fract(p.x/2.3+h*3.)-.5,fract(p.y/1.7)-.5)*vec2(2.3,1.7),e=vec2(1.15,.85)-abs(f)+.05*(texture2D(uUneven,p*.06).r-.5); float w=fwidth(p.y)+.015,gap=ss(-.01,w+.035,min(e.x,e.y)),far=ss(.05,.5,w); vec4 n=texture2D(uUneven,p*.11),m=texture2D(uUneven,p*.021);
 float stone=mix((.55+.45*q)*(.55+.9*n.r)*(.9+.3*n.a),.85,far)*mix(gap*.6+.4,.97,far)*(.6+.8*m.r);
 vec2 o=p-uWho.xz; float pool=exp(-dot(o*vec2(.16,.10),o*vec2(.16,.10))); vec3 c=vec3(.0055,.0085,.018)*stone*(.35+.5*uLit)+vec3(.016,.025,.050)*stone*pool*uMoon*1.5;
 // the window in the worn stone, as in dark water
 float z=vP.z/max(uEye.y,.1); vec2 g=vec2(p.x-mix(uMid.x,uEye.x,vP.z/max(uEye.z,1.)),0.); c+=vec3(.010,.030,.095)*uLit*exp(-sq(g.x/(9.)))*(.3+.7*n.g)*stone*exp(-vP.z/40.)*1.2;
 // somebody's shadow falls towards us
 float sh=exp(-sq(o.x/.33)-sq((o.y-.10)/.25))+.6*exp(-sq((o.x+.15*o.y)/(.26+.05*max(o.y,0.))))*ss(-.1,.2,o.y)*(1.-ss(.6,2.6,o.y)); gl_FragColor=vec4(c*(1.-.75*sat(sh)),1.); }`

export const PATCH_VERT = BASE + POSE + /* glsl */`varying vec2 vUv; varying vec4 vA; varying vec2 vF; void main(){ vec3 c=cell(); vec2 l=position.xy; vec3 P=down(pose(vec2(l.x*c.y*a.w,mix(c.x,b.x,step(a.w,.9))+l.y*c.z*a.w),0.,loose()*.2)); vUv=(vec2(mod(a.y,2.),floor(a.y*.5))+l*.495+.5)*.5; vA=a; vF=P.xz; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`
export const PATCH_FRAG = BASE + GLASS + /* glsl */`uniform float uPatch,uWarm; varying vec2 vUv,vF; varying vec4 vA;
void main(){ vec4 t=texture2D(uPanes,vUv,vA.y<.5?4.:3.); float in1=ss(.22,.92,t.r),n=texture2D(uUneven,vF*.05+uTime*.004).r; vec3 c=dye(.66+.15*sin(vA.z*40.),vA.y<.5?.5+.5*ss(.66,1.,t.r):max(t.a,step(vA.w,.9)*.5),.35+.5*n)*(.75+.25*t.g)*(1.+.35*step(vA.y,.5)+.5*step(.5,vA.y)*step(vA.y,1.5)); gl_FragColor=vec4(c*in1*uPatch*(.6+.8*n),0.); }`

export const PANE_VERT = BASE + POSE + /* glsl */`varying vec3 vL; varying vec4 vA; varying vec3 vP; varying vec2 vQ; void main(){ vQ=position.xy; vec3 c=cell(); float mid=mix(c.x,b.x,step(a.w,.9)); vec2 l=position.xy; vec3 P; 
 if(position.z>1.5){ vec2 q=vec2(l.x,l.y-c.x)*a.w; P=pose(vec2(q.x,mid+q.y),-(position.z-2.)*.045*min(loose()*3.,1.),loose()); vL=vec3(l,position.z-1.); } else { P=pose(vec2(l.x*c.y*a.w,mid+l.y*c.z*a.w),0.,loose()); vL=vec3((vec2(mod(a.y,2.),floor(a.y*.5))+l*.495+.5)*.5,0.); }
 vA=a; vP=P; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`
export const PANE_FRAG = BASE + GLASS + /* glsl */`uniform float uR,uRun; uniform vec4 uOpens; varying vec3 vL,vP; varying vec4 vA; varying vec2 vQ;
void main(){ vec2 s=(vP.xy-uSun.xy)/uR; float sun=dot(s,s),glow=.24+.85*exp(-sun*2.)+1.5*exp(-sun*14.)*step(.5,vA.y),seen=uLit; 
 if(vL.z>.5){ float k=vL.z-1.; float run=exp(-sq(fract(atan(vL.x,vL.y-.6)*.159+vA.z-uRun)-.5)*40.); vec3 c=vec3(.10,.34,.95)*(.35+1.1*run)*glow; c=mix(c,vec3(.5,.03,.02)*(.3+run)*glow,step(.5,vA.y)*step(vA.y,1.5)*.8); gl_FragColor=vec4(c*(1.-k)*(1.-k)*seen*1.3,(1.-k*.9)*.9*sat(uOpens.z*6.)); return; }
 vec4 t=texture2D(uPanes,vL.xy); vec4 n=texture2D(uUneven,vL.xy*1.7+vA.z*vec2(3.1,5.3)),m=texture2D(uUneven,vL.xy*5.+vA.z*vec2(7.1,1.3)); float d=(t.r-.5)*.1,e=max(fwidth(d),.0006),a=ss(-e*.3,e*1.4,d); 
 float kind=max(t.a,step(vA.w,.9)*.5),tone=own(t.b,vA.z,vA.y),l=t.g*.03;
 float lead=ss(.0016,.0018+max(e*1.3,.0018),l)*ss(.002,.005+e,d),thin=sat(.5+1.5*(n.g-.5)+1.0*(n.r-.5)+.7*(m.g-.5)+.22*exp(-l/.005)); 
 vec3 c=dye(tone,kind,thin)*(.75+.5*m.r)+vec3(.10,.25,.55)*m.b*.35*tone; c+=dye(1.,kind,1.)*m.b*.5*tone; c*=lead*mix(1.,mix(.55,.50,ss(.65,.85,kind)),ss(.2,.4,kind)); c+=vec3(1.5,1.05,.55)*exp(-dot(vQ,vQ)*16.)*step(vA.y,.5)*lead; c=c*glow*seen*1.25+mix(vec3(.25,.55,1.),vec3(1.,.30,.10),ss(.2,.4,kind))*exp(-sq((d-.0035)/.0022))*seen*glow*(.04+.45*sat(uOpens.z)*(.25+exp(-sq(fract(atan(vQ.x,vQ.y)*.159+vA.z-uRun)-.5)*30.)));
 vec2 nd=vec2(dFdx(d),dFdy(d)); nd/=max(length(nd),1e-6); float bevel=(1.-ss(.008,.026,d))*ss(.0,.004,d),face=dot(nd,normalize(vec2(.5,-.85))); c*=1.+bevel*face*.8; c+=mix(vec3(.05,.15,.42),vec3(.35,.03,.02),ss(.2,.4,kind))*bevel*sq(sat(face))*seen*(.2+glow)*.55*lead;
 float open=sat(uOpens.z*1.4),under=step(vA.w,1.02)*step(.95,vA.w)*step(.5,vA.y)*step(vA.y,2.5); c*=1.-.62*open*under*ss(.35,.8,abs(vQ.x)); c+=(vec3(.02,.06,.16)+c*1.6)*open*seen*(.25+glow)*exp(-sq((vQ.x*.8+vQ.y*.45+.25-.5*sin(uRun*2.+vA.z*6.))/.16))*.8*lead;
 c+=vec3(.0015,.004,.014)*lead*uMoon; gl_FragColor=vec4(c*a,a*.95); }`

// Light in the air: a broad soft band from each great petal to its patch on the floor
export const BEAM_VERT = BASE + POSE + /* glsl */`uniform float uWide; varying vec2 v; varying vec4 vA; varying vec2 vF; void main(){ vec3 c=cell(),A=pose(vec2(0.,c.x+.03),0.,loose()*.2),B=down(A); float k=position.y*.5+.5; vec3 P=mix(A,B,k*1.04),x=normalize(cross(B-A,uEye-P)); P+=x*position.x*uWide*uR*a.w; v=vec2(position.x,k); vA=a; vF=vec2(length(B-A),0.); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`
export const BEAM_FRAG = BASE + GLASS + /* glsl */`uniform float uBeam; varying vec2 v; varying vec4 vA;
void main(){ float x=1.-v.x*v.x,body=exp(-v.x*v.x*3.4)*x,n=texture2D(uUneven,vec2(v.x*.11+vA.z*3.7,v.y*.10-uTime*.003)).r,s=texture2D(uUneven,vec2(v.x*.16+vA.z*5.1,v.y*.02+uTime*.002)).g,dust=texture2D(uUneven,vec2(v.x*.5+vA.z,v.y*1.9-uTime*.01)).a;
 float along=ss(.25,.62,v.y)*(1.-ss(.91,1.,v.y)),core=exp(-sq(v.x/.30)); vec3 c=vA.y<.5?mix(vec3(.56,.60,.78),vec3(.84,.70,.60),sat(uLit))*core+vec3(.16,.012,.022)*(1.-core):mix(vec3(.022,.09,.38),vec3(.055,.17,.46),fract(vA.z*7.)); gl_FragColor=vec4(c*body*along*uBeam*(.25+.5*n+.8*s)*(.93+.14*dust),0.); }`

// The sun behind the heart: what it does to the air before the glass
export const SUN_VERT = /* glsl */`uniform vec3 uSun; uniform float uR; varying vec2 v; void main(){ v=position.xy; vec4 q=viewMatrix*vec4(uSun.xy,3.,1.); q.xy+=v*uR*1.5; gl_Position=projectionMatrix*q; }`
export const SUN_FRAG = BASE + /* glsl */`uniform float uTurn,uGlare; varying vec2 v; void main(){ float r=length(v),g=atan(v.x,v.y+1e-5); float ray=.5+.5*texture2D(uUneven,vec2(g*.1591549*2.,uTime*.006)).g; vec3 c=vec3(1.,.66,.30)*(exp(-r*r*150.)*.28+exp(-r*9.)*.24*ray)+vec3(.04,.14,.42)*exp(-r*3.2)*.28*ray; gl_FragColor=vec4(c*(1.-ss(.55,1.,r))*uGlare,0.); }`

export const DUST_VERT = BASE + POSE + /* glsl */`uniform float uWide,uTall,uDust; attribute vec4 c; varying vec2 v; varying vec3 vC; void main(){ vec3 m=cell(),A=pose(vec2(0.,m.x+.03),0.,loose()*.2),B=down(A); float k=fract(c.x+uTime*.006*(1.+c.w)); vec3 P=mix(A,B,.12+.86*k); P+=uR*.13*vec3(c.y+.1*sin(uTime*.21+c.w*40.),.3*c.z+.06*sin(uTime*.3+c.x*50.),c.z); v=position.xy; 
 float s=.055*(.5+c.w); vec4 q=viewMatrix*vec4(P,1.); float pix=-q.z*projectionMatrix[1][1]; s=max(s,1.1*-q.z/(projectionMatrix[1][1]*uTall)*1.); vC=(a.y<.5?vec3(1.,.72,.38):vec3(.35,.62,1.))*uDust*(.5+.5*sin(uTime*(.7+c.w)+c.x*90.))*ss(0.,.1,k)*(1.-ss(.9,1.,k)); q.xy+=position.xy*s; gl_Position=projectionMatrix*q; }`
export const DUST_FRAG = /* glsl */`varying vec2 v; varying vec3 vC; void main(){ float r=max(1.-dot(v,v),0.); gl_FragColor=vec4(vC*r*r,0.); }`

// Somebody in a long apron, in metres. uUp 0: sweeps, 1: stands still and looks up
export const WHO_VERT = /* glsl */`uniform vec3 uWho; uniform float uFace; varying vec2 v; void main(){ v=vec2(position.x*1.25,position.y*1.05+.98); vec4 q=viewMatrix*vec4(uWho,1.); q.xy+=vec2(v.x*uFace,v.y); gl_Position=projectionMatrix*q; }`
export const WHO_FRAG = BASE + /* glsl */`uniform float uSweep,uUp,uStride; uniform vec3 uTint; varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b,float r,float R){vec2 d=b-a;float h=sat(dot(p-a,d)/dot(d,d));return length(p-a-d*h)-mix(r,R,h);}
void main(){ float e=max(fwidth(v.y),.002)*1.1; vec2 p=v; float w=uSweep*(1.-uUp),lean=mix(.20+.05*w,.0,uUp); vec2 hip=vec2(0.,.86),neck=hip+vec2(lean,.52),t=neck+vec2(-.01,-.07);
 float skirt=seg(p,hip,vec2(-.03+.02*w,.16),.135,.27); skirt=max(skirt,.07-p.y+.012*sin(p.x*30.)); float body=min(skirt,seg(p,hip+vec2(0.,.03),t,.13,.135));
 float shoe=min(seg(p,vec2(-.12+.03*uStride,.05),vec2(.02+.03*uStride,.04),.045,.035),seg(p,vec2(.08-.03*uStride,.05),vec2(.22-.03*uStride,.04),.045,.035));
 vec2 h1=mix(vec2(.50+.15*w,1.02),vec2(.34,1.10),uUp),h2=mix(vec2(.40+.06*w,.80),vec2(.36,.92),uUp),tip=mix(vec2(.86+.24*w,.13),vec2(.40,.13),uUp),top=h1+(h1-tip)*mix(.42,.35,uUp);
 float stick=seg(p,tip,top,.014,.014); vec2 ax=normalize(tip-h1),o=p-tip; float along=dot(o,ax),side=dot(o,vec2(-ax.y,ax.x)); float brush=max(abs(side+along*w*.25)-(.035+.45*max(along+.06,0.)),max(-along-.08,min(along-.20,-(p.y-.01)+.0)));  brush=max(brush,-p.y+.015);
 float arm=min(min(seg(p,t+vec2(.0,-.02),mix(t,h1,.5)+vec2(-.05,-.13),.075,.065),seg(p,mix(t,h1,.5)+vec2(-.05,-.13),h1,.065,.042)),1.),hand=min(length(p-h1)-.042,length(p-h2)-.040);
 vec2 hc=neck+mix(vec2(.06,.10),vec2(-.02,.12),uUp); float head=length(p-hc)-.105; float scarf=min(max(length(p-hc+mix(vec2(.02,-.012),vec2(.025,.01),uUp))-.125,dot(p-hc,normalize(mix(vec2(1.,-.35),vec2(.75,.66),uUp)))-.035),seg(p,hc+vec2(-.10,-.06),hc+vec2(-.17,-.17),.045,.02));
 // the apron hangs before the skirt
 float apron=max(seg(p,hip+vec2(.07,-.02),vec2(.13+.02*w,.24),.085,.155),skirt+.012); apron=min(apron,max(seg(p,hip+vec2(.06,.0),t+vec2(.07,-.05),.07,.06),body+.01));
 float d=min(min(min(body,shoe),min(stick,brush)),min(min(arm,hand),min(head,scarf))),a=1.-ss(-e,e,d),q,part=body; vec3 c=vec3(.060,.075,.13);
 #define ON(D,C) q=1.-ss(-e,e,D); c=mix(c,C,q); part=mix(part,D,q);
 ON(shoe,vec3(.03,.025,.03)) ON(apron,vec3(.46,.50,.60)) ON(stick,vec3(.24,.16,.10)) ON(brush,vec3(.46,.33,.18)*(.7+.5*sin(side*260.))) ON(head,vec3(.62,.40,.32)) ON(scarf,vec3(.34,.38,.50)) ON(arm,vec3(.60,.030,.04)) ON(hand,vec3(.62,.40,.32))
 vec2 g=vec2(dFdx(part),dFdy(part))/max(fwidth(v.y),1e-4); float rim=sat(1.+part/.05),up=sat(.25+.75*g.y*sign(dFdy(v.y))),fold=.88+.12*sin(p.x*42.+p.y*4.);
 vec3 light=vec3(.14,.20,.36)*(.40+1.1*up*rim)+(uTint*.62+.28*dot(uTint,vec3(.4,.4,.2)))*(.35+1.1*up*(.3+.7*rim)); gl_FragColor=vec4(c*fold*light*a,a); }`

// The pillars on both sides of the nave; an upright picture is too narrow for them
export const PILLAR_VERT = /* glsl */`attribute vec4 a; varying vec3 vP,vN; void main(){ float base=1.+.2*(1.-smoothstep(.0,.03,position.y)); vec2 s=position.xz*(1.+.10*cos(atan(position.z,position.x+1e-4)*8.))*base; vP=vec3(a.x+s.x*1.9,position.y*46.,a.y+s.y*1.9); vN=vec3(position.x,0.,position.z); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const PILLAR_FRAG = BASE + /* glsl */`varying vec3 vP,vN; void main(){ vec3 L=vec3(0.,24.,2.)-vP; float d=length(L.xz),n=texture2D(uUneven,vec2(vP.x+vP.z,vP.y)*.07).r,f=sat(dot(vN.xz,L.xz)/max(d,1e-3)),flute=.7+.3*cos(atan(vN.z,vN.x+1e-4)*8.); vec3 c=vec3(.0035,.0055,.013)*(.4+uMoon)+vec3(.030,.060,.155)*uLit*sq(f)*flute*exp(-d/34.)*exp(-sq((vP.y-20.)/22.))*1.4; c+=vec3(.010,.016,.034)*uMoon*f*flute*exp(-vP.y*.12); gl_FragColor=vec4(c*(.45+1.1*n),1.); }`
