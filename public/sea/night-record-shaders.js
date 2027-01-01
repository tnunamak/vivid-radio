// How the record looks: the night behind it, the grooves that are furrows, the town on the label, the arm, somebody with a lamp, and all the small lights and mist.
export const BASE = /* glsl */`
#define sat(x) clamp(x,0.,1.)
uniform float uTime,uK,uAspect,uTall,uLamp,uLit,uBend,uTurn,uGold,uTrail,uPulse,uPulseLight,uSwing,uLabel,uDawn,uFog,uBuild; uniform vec3 uEye,uMoonTo,uLampAt,uTown,uHead,uPivot; uniform vec2 uGlowAt,uTurned;
float ss(float a,float b,float x){return smoothstep(a,b,x);}
float h1(vec2 p){p=fract(p*vec2(.1031,.1130)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x);}
float h0(float n){return fract(sin(n*12.9898)*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}
// the calm night in a direction: what is far away fades into it
vec3 night(vec3 d){ float y=d.y-uGlowAt.x; vec3 c=mix(vec3(.0050,.0075,.0185),vec3(.0020,.0030,.0085),ss(.05,.75,abs(y))); c+=vec3(.030,.042,.078)*exp(-abs(y)*uGlowAt.y)*uDawn; return c; }
float wave(vec3 p){ float r=length(p.xz)*.01; return uBend*r*r*(3.4*sin(2.*atan(p.z,p.x+1e-4)+uTime*.8)+2.2*sin(r*5.-uTime*1.1)); }
`
export const SKY_VERT = "uniform mat4 uBack; varying vec3 dir; void main(){ vec4 q=uBack*vec4(position.xy,1.,1.); dir=q.xyz/q.w-cameraPosition; gl_Position=vec4(position.xy,.9999,1.); }"
export const SKY_FRAG = BASE + /* glsl */`varying vec3 dir; uniform vec3 uMoonAt;
void main(){ vec3 d=normalize(dir),c=night(d); vec3 e=d-uMoonAt; float m2=dot(e,e),r=sqrt(m2)/.038; 
 float veil=vn(vec2(d.x*7.+uTime*.006,d.y*34.)+vn(d.xy*9.))*.65+vn(vec2(d.x*19.-uTime*.008,d.y*80.))*.35; veil=ss(.32,.85,veil);
 c+=vec3(.16,.19,.27)*exp(-m2*95.)*(.35+.65*veil)+vec3(.030,.038,.062)*exp(-m2*9.)*(.5+.5*veil);
 if(r<1.1){ float sea=vn(e.xy*55.+3.)*.6+vn(e.xy*130.)*.4; c=mix(c,vec3(1.25,1.32,1.45)*(.62+.38*ss(.25,.7,sea))*(1.-.35*veil),1.-ss(.95,1.05,r)); }
 gl_FragColor=vec4(c,1.); }`

export const DISC_VERT = BASE + "varying vec3 p; void main(){ p=position; p.y+=wave(p); vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; }"
export const DISC_FRAG = BASE + /* glsl */`varying vec3 p;
float l1(float x){ float i=floor(x),f=x-i; f=f*f*(3.-2.*f); return mix(h0(i),h0(i+1.),f); }
void main(){ vec3 V=uEye-p; float far=length(V); V/=max(far,.01); float r=length(p.xz); vec2 ra=p.xz/max(r,.01); vec3 T=vec3(-ra.y,0.,ra.x);
 // what turns with the land
 vec2 q=vec2(p.x*uTurned.x-p.z*uTurned.y,p.x*uTurned.y+p.z*uTurned.x);
 // the groove bed swings near the needle
 vec2 hd=p.xz-uHead.xz; float hr=length(uHead.xz),off=r-hr,along=dot(hd,vec2(-uHead.z,uHead.x))/max(hr,1.);
 float R=r,px=max(length(vec2(dFdx(r),dFdy(r))),1e-4);
 // lines: one period as fine as the picture can carry, and the next one coming
 const float S0=.42; float lod=max(log2(px*5.2/S0)/1.585,0.),i0=floor(lod),f=ss(.0,.72,lod-i0),s=S0*pow(3.,i0),fine=l1(R/s+i0*17.)*(1.-f)+.5*f,next=l1(R/(s*3.)+i0*17.+17.),line=mix(fine,next,.35+.65*f);
 float clear=ss(0.,.5,lod); // 0: single furrows with their own earth
 // loud and quiet passages
 float band=l1(r*.31+4.)*.5+l1(r*.9+9.)*.3+l1(r*.11)*.3; band=ss(.25,.85,band); 
 vec3 H=normalize(uMoonTo+V); float a=dot(T,H),wide=mix(.13,.21,band); float fan=exp(-a*a/(wide*wide)),soft1=exp(-a*a/.16);
 float x=R/S0*6.2831853,sl=sin(x),ridge=.5+.5*cos(x); float rl=dot(vec3(ra.x,0.,ra.y),uMoonTo);
 float moon=sat(.30+1.5*sl*rl+.25*ridge); moon*=moon; float own=mix(mix(.3,1.,moon),.45,ss(.10,.5,px/S0));
 float g=mix(own,mix(.25,1.25,line*line*1.3),clear);
 vec3 silver=vec3(.62,.74,1.),c=vec3(.0028,.0036,.0068)*(.6+.8*line);
 c+=silver*(fan*.30*(.45+.75*band)+soft1*.030+.006)*g;
 // the smooth rings: run-out, and the rim
 float dead=1.-ss(37.,37.5,r); c=mix(c,vec3(.003,.004,.008)+silver*(fan*.10+soft1*.02),dead); c+=silver*.16*(soft1+.15)*exp(-pow(abs((r-37.4)/max(.35,px)),2.));
 float rim=ss(97.2,97.6,r); c=mix(c,vec3(.004,.005,.010)+silver*(fan*.22+soft1*.03),rim); c+=silver*(.10+.5*soft1)*exp(-pow(abs((r-99.7)/max(.35,px)),2.));
 // the label: ember ground lit by its town
 float lab=1.-ss(30.6,31.+px,r); if(lab>0.){ float n=vn(q*.9),glow=.25+.75*exp(-r*r*.006); vec3 e=mix(vec3(.26,.030,.012),vec3(.62,.13,.035),glow)*(.75+.35*n); e*=1.-.45*exp(-pow(abs((r-27.5)/max(.35,px)),2.)); c=mix(c,e*uLabel,lab); }
 // gold from the needle
 float back=sat(1.-along/90.);
 gl_FragColor=vec4(mix(c,night(-V),sat(1.-exp(-max(far-14.,0.)*uFog))),1.); }`
