// What is drawn of the tea world in every picture. All of it stands on one flat picture, two units high, as on a scroll:
// depth is how fast a thing glides when the eye rises (uRise), and steam is the same sheet, pressed together and turning.
export const PAPERTONE = "const vec3 PAPER=vec3(.440,.372,.262), MIST=vec3(.560,.495,.380), INK=vec3(.016,.015,.013);\n"

// closed: the sheet is a narrow column over the bowl. open: it lies where it was painted. It opens from above, like a fan
export const PLACE = `uniform vec2 uView,uBowl; uniform float uRise,uPar,uZoom,uOpen,uFlow,uWide;
vec2 place(vec2 P){float z=1.+uZoom*uRise; vec2 q=(P-vec2(0.,.3))*z+vec2(0.,.3); q.y-=uPar*uRise; float h=clamp((q.y-uBowl.y)/1.1,0.,1.), o=smoothstep(0.,1.,uOpen*1.7-.7*(1.-h)), shut=1.-o;
float turn=(sin(h*5.2-uFlow*1.1+P.x*2.)*.075+sin(h*9.7-uFlow*1.7)*.025)*h*shut; float s=mix(uWide*(.25+1.3*h),1.,o*o); q.x=mix(uBowl.x,0.,o)+q.x*s+turn; q.y=mix(max(q.y,uBowl.y),q.y,o); return q;}
`
export const SHEET_V = PLACE + "uniform vec4 uBox; varying vec2 vU,vP,vS; void main(){vec2 P=mix(uBox.xy,uBox.zw,uv); P.x*=max(1.,(uView.x+.1)/uBox.z); vP=P; vU=vec2((P.x-uBox.x)/(uBox.z-uBox.x),uv.y); vec2 q=place(P); vS=q; gl_Position=vec4(q/uView,.9,1.);}"
export const SHEET_F = PAPERTONE + `varying vec2 vU,vP,vS; uniform sampler2D tInk,tCloud; uniform float uOpen,uForce,uFlow,uHaze,uSeed,uShow,uSnare,uDark;
void main(){float shut=1.-smoothstep(.1,1.,uOpen), come=1.; vec2 bend=vec2(0.); if(uOpen<.999){vec4 w=texture2D(tCloud,vP*vec2(.34,.55)+uSeed+vec2(uFlow*.011,-uFlow*.006)); bend=(w.rg-.5)*vec2(.34,.20)*shut; come=smoothstep(.0,.75,uOpen*1.5-.5*w.r);}
vec4 k=texture2D(tInk,vU+bend); if(k.g<.006) discard; k.r/=max(k.g,.6); k.a/=max(k.g,.08); float mist=texture2D(tCloud,vP*vec2(.21,.62)+vec2(uSeed*1.7-uFlow*.019,uFlow*.004)).r;
float clear=smoothstep(.10,.95,k.a+(mist-.5)*.9*(1.-k.a)); float ink=k.r; if(k.b>.01) ink+=k.b*.22*smoothstep(.45,.75,texture2D(tCloud,vec2(vP.x*9.,vP.y*.8+uFlow*.16)).g);
float veil=smoothstep(.44,.72,mist)*uHaze*1.25; vec3 far=mix(MIST,INK,uForce), rock=mix(vec3(.400,.345,.252),vec3(.265,.232,.178),uForce); rock=mix(rock,INK*1.6,uDark*.86); vec3 col=mix(rock,far,ink); col=mix(col,MIST,(1.-clear*(1.-veil*.75))*(1.-uDark)); if(uDark>.5) col=mix(mix(MIST,col,smoothstep(.1,1.,uShow)),INK*.8+vec3(.040,.034,.025)*smoothstep(.46,.72,mist),(1.-smoothstep(-.34-.40*(1.-uShow),-.06-.10*(1.-uShow),vS.y))); col*=.97+.06*texture2D(tCloud,vS*.9).b;
float a=k.g*smoothstep(.02,.45,k.a+(mist-.5)*.25)*come*mix(uShow,smoothstep(0.,.35,uShow),uDark); a*=mix(1.,.55+.45*ink,shut)*mix(.80,1.,smoothstep(.3,.5,uForce))*mix(1.,smoothstep(0.,.14,vU.y),uDark); gl_FragColor=vec4(col,a);}`

export const PAPER_V = "uniform vec2 uView; varying vec2 vP; void main(){vP=position.xy*uView; gl_Position=vec4(position.xy,.99,1.);}"
export const PAPER_F = PAPERTONE + `varying vec2 vP; uniform sampler2D tCloud; uniform vec4 uSun; uniform vec2 uView; uniform float uRise,uFlow;
void main(){vec2 p=vP; vec4 f=texture2D(tCloud,p*.9), w=texture2D(tCloud,p*vec2(.16,.22)+vec2(uFlow*.004,uRise*.05)); vec3 col=PAPER*(.90+.20*w.r)*(.965+.07*f.b); col*=1.-.30*smoothstep(.55,1.5,length((p-vec2(0.,.38))*vec2(1./max(.7,uView.x),.8))); col=mix(col,MIST,.35*(1.-smoothstep(0.,.6,abs(p.y-.1))));
vec2 d=p-uSun.xy; float r=length(d)*(1.+.02*(w.g-.5)), disc=1.-smoothstep(uSun.z*.965,uSun.z*1.01,r), low=smoothstep(-.02,.24,p.y+.16*(w.r-.5)); col=mix(col,vec3(.62,.25,.14),.26*uSun.w*exp(-max(0.,r-uSun.z)*max(0.,r-uSun.z)*16.)*low); col=mix(col,vec3(.70,.040,.022)*(.86+.28*f.b),disc*uSun.w*.94*low); gl_FragColor=vec4(col,1.);}`

// The deep below: ink that has run together, always dark behind the one who swims here
export const DEEP_F = PAPERTONE + `varying vec2 vP; uniform sampler2D tCloud; uniform float uRise,uFlow,uDeep;
void main(){vec2 p=vP+vec2(0.,uRise*.9); vec4 a=texture2D(tCloud,p*vec2(.33,.30)+vec2(uFlow*.006,0.)), b=texture2D(tCloud,p*vec2(.8,.62)+.37); float e=vP.y+.27-.22*(a.r-.5)-.08*(b.g-.5), k=(1.-smoothstep(-.16,.12,e)); vec3 col=mix(vec3(.070,.064,.054),vec3(.0125,.0100,.0075),(1.-smoothstep(-.55,-.05,e+.25*(b.r-.5)))); col+=vec3(.040,.034,.025)*smoothstep(.46,.72,a.g)*smoothstep(-.9,-.1,vP.y); gl_FragColor=vec4(col,k*uDeep);}`

// A veil of steam: one cloth that turns and folds. Where it is seen edge on it is dense, as smoke is
export const VEIL_V = `uniform vec2 uView,uBowl; uniform float uFlow,uTall,uCurl,uFan,uPhase,uGain,uStill,uPulse; varying vec2 vU; varying float vD;
float line(float u,float h){float t=uFlow, s=u-.5, g=h*(.35+.65*h), w=.030+(.120+.10*uCurl)*pow(max(h,0.),.8)*uStill+uFan*(.15+h)*1.1; float a=h*4.4-t*.62+uPhase, b=h*7.6-t*.93+uPhase*1.7;
float mid=g*(.075*sin(h*3.3-t*.47+.5*uPhase)+.040*sin(h*7.1-t*.71+1.3))*(.45+.9*uCurl)*uStill+uPulse*.012*sin(h*16.-t*3.)*h;
return mid+w*(s*1.15*cos(a)+.40*sin(s*4.2+b)+.13*sin(s*10.5-b*1.3+a));}
void main(){float h=uv.y, u=uv.x, x=line(u,h), dx=abs(line(u+.012,h)-line(u-.012,h))/.024; float w=.030+.12*h+uFan*.5; vD=uGain*w/(dx+.16*w+.010); vU=vec2(u,h); gl_Position=vec4((uBowl+vec2(x,h*uTall))/uView,.2,1.);}`
export const VEIL_F = `varying vec2 vU; varying float vD; uniform sampler2D tCloud; uniform float uFlow,uPhase,uFan;
void main(){float h=clamp(vU.y,0.,1.), e=sin(3.14159*clamp(vU.x,0.,1.)); float n=texture2D(tCloud,vec2(vU.x*.22+uPhase*.3,h*.42-uFlow*.045)).r; float a=(vD+.22)*sqrt(max(e,0.))*e*smoothstep(0.,.05,h)*pow(max(1.-h,1e-4),1.1)*(.35+1.3*smoothstep(.28,.72,n)); a=1.-exp(-a*.95); gl_FragColor=vec4(mix(vec3(.150,.143,.128),vec3(.045,.045,.043),a),a*.86);}`

// The table: one broad stroke of a loaded brush, and in its gloss the light of the paper
export const TABLE_F = `varying vec2 vP; uniform sampler2D tCloud; uniform vec2 uBowl; uniform float uDrop,uGlow;
void main(){vec2 p=vP; p.y+=uDrop; float top=.085+.012*(texture2D(tCloud,vec2(p.x*.35,.2)).r-.5)+.005*(texture2D(tCloud,vec2(p.x*2.2,.7)).g-.5); float d=top-p.y; if(d<-.01) discard; float a=smoothstep(-.003,.004,d); float dry=texture2D(tCloud,vec2(p.x*.28,d*3.1)).b;
float back=exp(-d*6.5), bx=abs(p.x-uBowl.x); vec3 col=vec3(.0075,.0060,.0050)+vec3(.095,.070,.044)*back*(.72+.5*dry)+vec3(.014,.0095,.006)*exp(-d*1.6);
float y=(.022-p.y)/.112, foot=.47+.10*smoothstep(0.,.15,y)+.62*smoothstep(.1,.95,y); float edge=(foot*.112-bx)/(.010+.060*max(0.,y)), in_=smoothstep(-.5,.5,edge)*smoothstep(-.12,.02,y)*(1.-smoothstep(.1,1.05,y)); col*=1.-.80*in_; col*=1.-.45*exp(-max(0.,bx-.04)*16.)*smoothstep(-.5,-.05,y)*(1.-smoothstep(0.,.6,y));
gl_FragColor=vec4(col,a);}`

// The bowl, turned on a wheel by hand: black glaze in which iron has run down in fine hairs
export const BOWL_V = `uniform vec2 uView,uFoot; uniform float uSize,uTilt; varying vec3 vN,vQ; void main(){vec3 p=position; float a=atan(p.z,p.x), up=smoothstep(.3,1.,p.y); p.y+=up*(.020*sin(a*2.+.6)+.012*sin(a*3.+2.)); p.xz*=1.+.014*sin(a*2.+1.)+.008*sin(a*5.); vQ=position; float c=sqrt(1.-uTilt*uTilt); vec3 n=normalize(normal); vN=vec3(n.x,n.y*c-n.z*uTilt,n.y*uTilt+n.z*c); vec2 s=uFoot+uSize*vec2(p.x,p.y*c-p.z*uTilt); gl_Position=vec4(s/uView,.1-.05*(p.z*c+p.y*uTilt),1.);}`
export const BOWL_F = PAPERTONE + `varying vec3 vN,vQ; uniform sampler2D tCloud; uniform float uGlow;
void main(){vec3 n=normalize(vN); if(n.z<0.) n=-n; float a=atan(vQ.z,vQ.x)/6.28318, y=vQ.y; vec2 hair=vec2(a*13.,y*.10); float f=texture2D(tCloud,hair).b, f2=texture2D(tCloud,vec2(a*34.,y*.2+.4)).b, run=smoothstep(.42,.74,.55*f+.45*f2);
float down=smoothstep(.05,1.,y); vec3 col=vec3(.0050,.0042,.0040)+vec3(.150,.074,.024)*run*pow(max(down,0.),1.6)+vec3(.055,.050,.042)*pow(max(run,0.),3.)*down; col=mix(col,vec3(.085,.040,.016),smoothstep(.93,1.,y)); col=mix(vec3(.030,.021,.015),col,smoothstep(.10,.15,y+.03*sin(a*19.)));
float edge=pow(max(1.-clamp(abs(n.z),0.,1.),0.),2.6), left=pow(clamp(dot(n,normalize(vec3(-.62,.48,.62))),0.,1.),26.); col*=.45+.9*clamp(.5+.5*dot(n,vec3(-.6,.6,.5)),0.,1.); col+=PAPER*(.20*edge*smoothstep(-.3,.5,n.y+.5)+.42*left*(.6+.8*f)); col+=vec3(1.05,.86,.58)*smoothstep(.990,1.004,y)*(.10+.75*(1.-smoothstep(-.9,.5,n.x))); gl_FragColor=vec4(col,1.);}`
export const TEA_V = "uniform vec2 uView,uFoot; uniform float uSize,uTilt; varying vec2 vQ; void main(){vQ=position.xy; float c=sqrt(1.-uTilt*uTilt); vec2 s=uFoot+uSize*vec2(position.x,.80*c+position.y*uTilt); gl_Position=vec4(s/uView,.1-.05*(-position.y*c+.80*uTilt),1.);}"
export const TEA_F = `varying vec2 vQ; uniform sampler2D tCloud; uniform float uFlow,uKick,uNeedle,uGlow;
void main(){float r=length(vQ), ring=sin(r*26.-uFlow*5.)*exp(-r*1.5)*(.15+uKick); vec3 col=mix(vec3(.030,.013,.0035),vec3(.120,.056,.013),smoothstep(-.7,.8,vQ.y+.25*vQ.x)); col+=vec3(.26,.20,.12)*smoothstep(.45,1.05,vQ.y+.10*ring+.1*(texture2D(tCloud,vQ*.3+uFlow*.01).r-.5)); col*=.9+.25*ring;
vec2 q=vQ-vec2(.22,-.18); q=mat2(.94,.34,-.34,.94)*q; float pair=min(abs(q.y-.16*(q.x+.24)),abs(q.y+.10*(q.x+.24))), nd=(1.-smoothstep(.030,.055,pair))*smoothstep(-.27,-.24,q.x)*(1.-smoothstep(.26,.30,q.x)); col=mix(col,vec3(.010,.022,.010),nd*uNeedle); gl_FragColor=vec4(col,1.);}`

// Small things in the middle distance, exact at any size
export const SMALL_V = PLACE + "uniform vec4 uAt; varying vec2 vQ; varying float vPx; void main(){vQ=position.xy; vec2 q=place(uAt.xy+position.xy*uAt.zw); vPx=1.; gl_Position=vec4(q/uView,.9,1.);}"
const LINES = `float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
float lay(float d,float px){return 1.-smoothstep(-.6*px,.6*px,d);}`
// 1 = half the width of the quad. A pavilion with four posts and a swept roof, one lamp in it
export const PAVILION_F = PAPERTONE + LINES + `varying vec2 vQ; uniform float uOpen,uLamp,uForce; void main(){vec2 p=vQ*2.6; float px=fwidth(p.x), ax=abs(p.x), a=0.; float roof=max(p.y-(.50+.52*pow(max(0.,1.-ax/1.02),1.7)+.10*ax*ax),-(p.y-(.40+.16*ax*ax))); roof=max(roof,ax-1.06); a=max(a,lay(roof,px)); a=max(a,lay(max(ax-.13,abs(p.y-1.03)-.05),px)); a=max(a,lay(length(p-vec2(0.,1.13))-.06,px));
for(int i=0;i<2;i++){float x=i==0?.74:.30; a=max(a,lay(max(abs(ax-x)-.032,abs(p.y-.06)-.42),px));} a=max(a,lay(max(ax-.92,abs(p.y+.40)-.055),px)); a=max(a,.9*lay(max(ax-.74,abs(p.y+.20)-.018),px)); a=max(a,.8*lay(max(ax-.60,abs(p.y+.54)-.09),px));
float lamp=lay(length((p-vec2(.02,.16))*vec2(1.15,.9))-.115,px), glow=exp(-dot(p-vec2(.02,.14),p-vec2(.02,.14))*1.5)*(1.-smoothstep(.55,1.,length(vQ))); vec3 col=mix(vec3(1.05,.42,.10),INK*1.5,a*.96); float al=max(a*uForce,glow*.62*uLamp); col=mix(col,vec3(3.4,1.45,.40)*uLamp,lamp); al=max(al,lamp); gl_FragColor=vec4(col,al*smoothstep(.55,1.,uOpen));}`
// A bridge of one arch, and on it somebody with a staff and a wide hat
export const BRIDGE_F = PAPERTONE + LINES + `varying vec2 vQ; uniform float uOpen,uWalk,uFoot2,uForce; float deck(float x){return .30*(1.-x*x);}
void main(){vec2 p=vec2(vQ.x,vQ.y*.5); float px=fwidth(p.x), y=p.y+.16, d=deck(p.x), a=lay(abs(y-d)-.016,px)*step(abs(p.x),.97); a=max(a,.8*lay(abs(y-d-.075)-.006,px)*step(abs(p.x),.95)); float post=abs(fract(p.x*7.+.5)-.5)/7.; a=max(a,.8*lay(max(post-.006,abs(y-d-.04)-.04),px)*step(abs(p.x),.93));
float under=abs(y-d*.62+.07)-.011; a=max(a,.85*lay(under,px)*step(abs(p.x),.90)); float tie=abs(fract(p.x*4.)-.5)/4.; a=max(a,.6*lay(max(tie-.006,abs(y-d*.81+.035)-(.035+.19*d)),px)*step(abs(p.x),.88));
vec2 q=vec2(p.x-uWalk,y-deck(uWalk)-.016); q.x/=.95; float st=sin(uFoot2)*.030, m=lay(seg(q,vec2(.002,.085),vec2(-.006,.145))-.022,px); m=max(m,lay(seg(q,vec2(0.,.085),vec2(st,.0))-.010,px)); m=max(m,lay(seg(q,vec2(0.,.085),vec2(-st,.0))-.010,px)); m=max(m,lay(length(q-vec2(.002,.180))-.017,px)); m=max(m,lay(max(abs(q.x-.002)-(.048-1.3*(q.y-.187)),max(.187-q.y,q.y-.222)),px)); m=max(m,lay(seg(q,vec2(.058+st*.4,0.),vec2(.050,.215))-.0065,px)); m=max(m,lay(seg(q,vec2(0.,.140),vec2(.050,.120))-.008,px));
a=max(a,m); gl_FragColor=vec4(INK*1.4,a*uForce*smoothstep(.55,1.,uOpen));}`
export const CRANE_V = "attribute vec3 at; varying vec2 vQ; varying float vI; uniform vec2 uView; uniform float uRise,uFly,uBeat; void main(){vQ=position.xy; vI=at.z; float x=-.85+uFly+at.x, y=at.y-.22*uRise+.10*uFly+.008*sin(uBeat*.5+at.z); gl_Position=vec4((vec2(x,y)+position.xy*vec2(.070,.054))/uView,.5,1.);}"
export const CRANE_F = PAPERTONE + LINES + `varying vec2 vQ; varying float vI; uniform float uBeat,uShow; void main(){vec2 p=vQ; float px=fwidth(p.x), w=sin(uBeat+vI*1.9), a=0., k=0.; float body=seg(p,vec2(-.18,0.),vec2(.16,.02))-.050, neck=min(seg(p,vec2(.16,.02),vec2(.42,.10)),seg(p,vec2(.42,.10),vec2(.60,.07)))-.016, beak=seg(p,vec2(.60,.07),vec2(.74,.045))-.009, legs=seg(p,vec2(-.18,0.),vec2(-.66,-.03))-.011;
vec2 e1=vec2(-.06,.30*w+.10), t1=vec2(-.26,.72*w+.06), e2=vec2(.07,.24*w+.13), t2=vec2(-.04,.60*w+.14); float wing=min(seg(p,vec2(.02,.03),e1)-.055,seg(p,e1,t1)-.036), wing2=min(seg(p,vec2(.05,.03),e2)-.042,seg(p,e2,t2)-.026); float tip=smoothstep(.45,1.,length(p-vec2(.02,.03))/.72);
a=max(lay(min(body,min(wing,wing2)),px),max(lay(neck,px),max(lay(beak,px),.8*lay(legs,px)))); k=max(tip*lay(min(wing,wing2),px),max(lay(neck,px)*.85,max(lay(beak,px),lay(legs,px)))); k=max(k,.35*smoothstep(-.03,0.,min(body,min(wing,wing2)))); vec3 col=mix(vec3(.66,.62,.53),INK,k); col=mix(col,vec3(.70,.06,.02),lay(length(p-vec2(.58,.10))-.030,px)); gl_FragColor=vec4(col,a*uShow);}`

// Mist that flows between two depths
export const MIST_V = "uniform vec2 uView; uniform float uRise; uniform vec4 uBand; varying vec2 vQ,vP; void main(){vQ=position.xy; vP=vec2(position.x*uView.x,uBand.x-uBand.z*uRise+position.y*uBand.y); gl_Position=vec4(position.x,vP.y,.9,1.);}"
export const MIST_F = PAPERTONE + `varying vec2 vQ,vP; uniform sampler2D tCloud; uniform float uFlow,uThick; uniform vec4 uBand; void main(){float a=texture2D(tCloud,vec2(vP.x*.30-uFlow*.035*uBand.w,vQ.y*.16+uBand.w*.31)).r, b=texture2D(tCloud,vec2(vP.x*.62-uFlow*.060*uBand.w,vQ.y*.30+.6)).g; float e=1.-vQ.y*vQ.y; gl_FragColor=vec4(MIST*1.02,smoothstep(.34,.74,.62*a+.38*b+.16*(e-.6))*e*uThick);}`
