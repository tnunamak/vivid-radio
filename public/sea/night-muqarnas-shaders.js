// Shaders of the honeycomb dome (night-muqarnas.js). Every cell is one small curved sheet, bent in the vertex shader from its place
// in the law of the dome: u runs across the cell (-1..1, sharp ridges at both ends), q from its hidden foot (0) to its pointed lip (1).
export const TIERS = 15
const TONE = `
const vec3 LAPIS=vec3(.014,.046,.165), TURQ=vec3(.020,.30,.32), GOLD=vec3(.95,.54,.16), CREAM=vec3(.66,.53,.35);
uniform vec3 uEye; uniform vec4 uPlace; uniform float uDim,uMist,uCrown,uWarm,uKey;
// air between us and a far wall: blue below, pale gold toward the crown
vec3 mist(vec3 c,vec3 p,float more){ vec3 d=p-uEye; float l=length(d)/uPlace.w, up=d.y/max(.001,length(d));
 float k=(1.-exp(-l*.055*more))*uMist; vec3 air=mix(vec3(.026,.062,.16),vec3(.090,.125,.19),smoothstep(.5,.93,up)); air=mix(air,vec3(.40,.30,.18),smoothstep(.972,1.,up)); return mix(c,air,k); }
`
export const CELL_VERT = `
attribute vec4 iA,iB,iC; attribute vec2 cell;
uniform float uTurn[${TIERS}]; uniform vec4 uFold[${TIERS}]; uniform vec4 uPlace,uLamp; 
varying vec2 vC; varying vec3 vN,vP,vH; varying vec4 vS; varying float vWarm,vHollow,vLine;
float arch(float x){ float c=.85; float a=(x+c)/(1.+c), b=c/(1.+c); return sqrt(max(0.,1.-a*a))/sqrt(1.-b*b); }
// (across, out from the axis, up), before the tier folds and turns
vec3 sheet(float u,float q,out float hollow){
 float au=min(1.,abs(u)), crown=step(2.5,iA.w), top=mix(mix(.70,1.30,arch(au)),1.,crown);
 float low=mix(-.34,0.,crown), back=low+mix(q,1.-cos(q*1.5708),.85)*(top-low), rise=low+mix(q,sin(q*1.5708),.85)*(top-low);
 vec2 p=iB.xy+iB.zw*vec2(back,rise), n=normalize(vec2(iB.w,-iB.z));
 float bowl=iA.w<.5?1.-pow(au,2.3):iA.w<1.5?1.-pow(au,1.15):iA.w<2.5?(1.-pow(au,2.))*(.90+.10*cos(au*15.7)):(1.-au)*.6;
 hollow=bowl*pow(max(0.,1.-pow(q,2.4)),.55);
 p+=n*iC.y*(hollow+1.75*(1.-smoothstep(.14,.66,q))*(1.-crown));
 float tip=pow(au,6.)*pow(q,5.)*iC.z*(1.-crown); p-=n*tip; p.y-=tip*.5;
 float a=u*iA.y; return vec3(p.x*sin(a),p.x*cos(a),p.y); }
void main(){
 float u=cell.x,q=cell.y,h0,h1; vec3 p=sheet(u,q,h0); float s=u>0.?-1.:1.,t=q>.5?-1.:1.;
 vec3 du=(sheet(u+s*.03,q,h1)-p)*s, dq=(sheet(u,q+t*.03,h1)-p)*t, n=normalize(cross(du,dq)+1e-7);
 int k=int(iA.z+.5); vec4 f=uFold[k]; 
 p.yz=vec2(f.x*p.y+f.y*p.z,-f.y*p.y+f.x*p.z)+f.zw; n.yz=vec2(f.x*n.y+f.y*n.z,-f.y*n.y+f.x*n.z);
 float az=iA.x+uTurn[k], c=cos(az), sn=sin(az);
 vec3 w=vec3(p.x*c+p.y*sn,p.z,p.y*c-p.x*sn); vN=vec3(n.x*c+n.y*sn,n.z,n.y*c-n.x*sn);
 vH=w; vP=w*uPlace.w+uPlace.xyz; vC=cell; vHollow=h0; vS=vec4(iB.x*iA.y,length(iB.zw),iA.w,iC.w);
 // the lamp wakes the hollows it passes: quickly in front, slowly behind
 float d=atan(sin(az-uLamp.x),cos(az-uLamp.x))*uLamp.y, near=d>0.?exp(-d*d*26.):exp(-d*d*1.9);
 vWarm=near*iC.x*uLamp.z; vLine=iA.z;
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
export const CELL_FRAG = `
varying vec2 vC; varying vec3 vN,vP,vH; varying vec4 vS; varying float vWarm,vHollow,vLine;
uniform float uWave,uGold; 
${TONE}
float line(float d,float w,float px){ return 1.-smoothstep(w,w+px,abs(d)); }
void main(){
 vec3 N=normalize(vN), V=normalize(uEye-vP); if(dot(N,V)<0.) N=-N;
 float au=abs(vC.x), W=vS.x, L=vS.y, type=vS.z, crown=step(2.5,type), cream=step(.5,vS.w);
 float side=(1.-au)*W, lip=(1.-vC.y)*L, px=max(fwidth(vC.x)*W,fwidth(vC.y)*L);
 if(type>1.5&&type<2.5){ vec3 T=normalize(dFdx(vP)*dFdy(vC.y)-dFdy(vP)*dFdx(vC.y)+1e-6); N=normalize(N+T*sin(vC.x*21.99)*.34*smoothstep(1.,.75,au)*smoothstep(.0,.3,vC.y)); }
 // what the sheet is glazed with
 float deep=smoothstep(.10,.80,vHollow);
 vec3 inside=mix(LAPIS*1.25,TURQ,deep*(type>.5&&type<1.5?.45:1.)); 
 vec3 glaze=mix(inside,mix(CREAM,LAPIS*1.6,deep*.45),cream*.9);
 // stars and stems, only where they are wide enough to be seen
 vec2 g=vec2(vC.x*W,vC.y*L)*3.4, c=abs(fract(g)-.5); float star8=min(max(c.x,c.y),(c.x+c.y)*.7071);
 float gp=px*3.4, lace=line(star8-.27,.014,gp)+.7*line(star8-.13,.010,gp)+.8*line(min(c.x,c.y),.010,gp)*step(.27,star8);
 lace*=(1.-smoothstep(.08,.28,gp))*smoothstep(.05,.16,min(side,lip));
 glaze=mix(glaze,mix(GOLD*.55,LAPIS*1.5,cream),min(1.,lace)*mix(.26,.42,cream));
 float band=.032+.012*crown, gold=1.-smoothstep(band,band+px*1.1,min(side,lip)); gold*=min(1.,band*2./max(px,1e-4)*.55+.35);
 float inner=line(min(side,lip)-band*2.6,.006,px)*.5*(1.-smoothstep(.03,.08,px)); gold=max(gold,inner);
 // crown: eight long kites make one star
 float star=0.; if(crown>.5){ float a=au*.3927, k=(1.-mix(vC.y,1.-cos(vC.y*1.5708),.85))*(cos(a)+sin(a)), f=fwidth(k); star=1.-smoothstep(.70,.70+f,k); gold=max(line(k-.76,.022,f),line(k-.94,.012,f)*.6); gold=max(gold,line(k-.40,.008,f)*.7); glaze=LAPIS*1.2; }
 // light: one soft key from the left, the crown's own light, and little else
 float shade=mix(1.,.34,smoothstep(.10,1.,vHollow))*mix(.30,1.,smoothstep(.10,.34,vC.y))*mix(1.,.07,smoothstep(.50,.93,vC.y)*smoothstep(1.,.72,au)*(1.-crown));
 float key=max(0.,dot(N,normalize(vec3(-.84,-.50,.22)))); key=key*key;
 vec3 toC=vec3(0.,13.,0.)-vH; float cr=max(0.,dot(N,normalize(toC)))/(1.+dot(toC,toC)*.022);
 float low=smoothstep(1.5,10.5,vH.y);
 vec3 light=vec3(.92,.98,1.16)*(key*uKey*mix(.35,1.,shade)*1.25+.15*shade)+vec3(1.45,1.02,.58)*cr*uCrown*mix(.5,1.,shade);
 vec3 col=mix(glaze,GOLD*.62,gold)*light*mix(.20,1.,low)*uDim;
 float spec=pow(max(0.,dot(reflect(-V,N),normalize(vec3(-.55,-.72,.42)))),26.); col+=vec3(.7,.85,1.)*spec*.05*uKey*shade*uDim*mix(.25,1.,low)*(1.-gold*.3);
 col+=GOLD*gold*(.035+.9*uGold*exp(-pow((vLine-uWave)*.45,2.)))*mix(.3,1.,low)*uDim;
 col+=mix(vec3(1.25,.50,.13),vec3(1.5,.86,.36),deep)*vWarm*(.10+.62*deep*(.35+.65*vC.y)+.35*gold);
 col+=vec3(.86,.60,.27)*star*(.10+.8*uCrown)*uWarm*(.30+1.1*vC.y*vC.y)*(1.-.5*gold);
 col*=mix(.30,1.,smoothstep(.6,4.6,vH.y));
 if(!gl_FrontFacing) col=mix(col*.5,col,gold);
 gl_FragColor=vec4(mist(col,vP,1.),1.);
}`
// The gallery, and the plain drum under the cells
export const RING_VERT = `uniform vec4 uPlace; varying vec3 vP,vH,vN; varying vec2 vUv; void main(){ vH=position; vN=normal; vUv=uv; vP=position*uPlace.w+uPlace.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const RING_FRAG = `varying vec3 vP,vH,vN; varying vec2 vUv; uniform vec4 uLamp; uniform float uGold;
${TONE}
void main(){ vec3 N=normalize(vN); if(dot(N,uEye-vP)<0.) N=-N; float key=max(0.,dot(N,normalize(vec3(-.80,-.42,.36)))), a=atan(vH.x,vH.z), d=atan(sin(a-uLamp.x),cos(a-uLamp.x))*uLamp.y; vec3 col;
 if(vH.y<4.){ float n=abs(fract(a*16./6.28318)-.5)*2., down=smoothstep(-7.,1.4,vH.y), px=fwidth(n); col=mix(LAPIS*.8,TURQ*.55,smoothstep(.1,.9,n)*.8)*(.05+.10*(1.-n)+.16*key)*down*uDim+GOLD*(1.-smoothstep(.0,.03+px,1.-n))*.05*down*uDim; gl_FragColor=vec4(mist(col,vP,1.)*mix(.25,1.,down),1.); return; }
 else { float b=abs(fract(a*64./6.28318)-.5)*2., rail=step(.58,vUv.y)+step(vUv.y,.07), t=vUv.y/.58, holes=(1.-rail)*(1.-smoothstep(-.06,.06,(1.-b)*.55+t*t*.62-.56));
  col=mix(mix(mix(LAPIS,TURQ,.5)*1.3,LAPIS*.35,holes),GOLD*.8,rail)*(.07+.5*key*uKey+.20*uCrown)*uDim; col+=GOLD*rail*(.05+.6*uGold)*uDim; col+=vec3(1.5,.66,.2)*exp(-d*d*9.)*(.10+.40*rail)*uLamp.z; }
 gl_FragColor=vec4(mist(col,vP,1.),1.); }`
// Behind everything: the next dome but one, only air and a few rings of arches
export const SKY_VERT = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`
export const SKY_FRAG = `varying vec3 vD; uniform float uSky,uT; 
void main(){ vec3 d=normalize(vD); float r=acos(clamp(d.y,-1.,1.)), a=atan(d.x,d.z); float k=log(max(r,.004)*40.)*2.6, row=floor(k), f=fract(k), n=abs(fract(a*16./6.28318+.5*mod(row,2.))-.5)*2.;
 float lip=f-.62*pow(n,1.6), cell=smoothstep(.0,.10,lip)*(1.-smoothstep(.2,1.1,lip)); float st=.5+.5*cos(a*8.); float glow=exp(-r*11.), core=exp(-r*mix(70.,26.,pow(st,6.)));
 vec3 c=mix(vec3(.010,.022,.070),vec3(.58,.41,.22),exp(-r*5.5))+vec3(.16,.12,.08)*cell*exp(-r*4.)+vec3(.9,.66,.36)*glow*.5+vec3(2.2,1.7,1.1)*core;
 gl_FragColor=vec4(mix(vec3(.004,.008,.026),c,uSky),1.); }`
// The great star that shines out when all ridges stand in one line, and the light that stays in the opening
export const STAR_VERT = `uniform vec3 uAt; uniform float uSize; varying vec2 v; void main(){ v=position.xy; vec4 c=viewMatrix*vec4(uAt,1.); c.xy+=position.xy*uSize; gl_Position=projectionMatrix*c; }`
export const STAR_FRAG = `varying vec2 v; uniform float uFlash,uGlow,uSpin; void main(){ float r=length(v), a=atan(v.y,v.x)+uSpin, e=max(0.,1.-r); e*=e;
 float ray=pow(abs(cos(a*4.)),mix(6.,90.,min(1.,r*1.6)))*exp(-r*4.2)+.45*pow(abs(sin(a*4.)),140.)*exp(-r*7.);
 vec3 c=vec3(1.,.74,.42)*ray*2.1*uFlash+vec3(1.,.88,.66)*exp(-r*r*260.)*2.6*uFlash+vec3(.55,.42,.25)*exp(-r*5.5)*uGlow; gl_FragColor=vec4(c*e,0.); }`
// A small person with a lamp, seen from behind and below
export const MAN_VERT = `varying vec2 v; uniform mat4 uMan; void main(){ v=position.xy; gl_Position=projectionMatrix*viewMatrix*uMan*vec4(position.xy,0.,1.); }`
export const MAN_FRAG = `varying vec2 v; uniform float uStep,uLook,uShow,uFace; 
float cap(vec2 p,vec2 a,vec2 b,float r,float s){ vec2 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*t)-mix(r,s,t); }
void main(){ vec2 p=v; p.x*=uFace; float w=sin(uStep), lift=abs(cos(uStep))*.012; vec2 q=p-vec2(0.,lift);
 float d=cap(q,vec2(0.,.70),vec2(-.015,.30),.085,.155); d=min(d,length(q-vec2(.012+.01*uLook,.88))-.068); d=min(d,cap(q,vec2(.0,.92),vec2(-.035-.02*uLook,.97),.05,.012));
 d=min(d,cap(q,vec2(-.02,.28),vec2(.10*w,.02),.055,.035)); d=min(d,cap(q,vec2(-.02,.28),vec2(-.10*w,.02),.055,.035)); d=min(d,cap(q,vec2(.03,.66),vec2(.24,.60+.10*uLook),.035,.022));
 vec2 lamp=vec2(.27,.47+.10*uLook)+vec2(.012*sin(uStep*.5),0.); d=min(d,cap(q,vec2(.245,.60+.10*uLook),lamp+vec2(0.,.07),.008,.008)); float l=length((q-lamp)*vec2(1.25,1.)), e=fwidth(v.y);
 float body=1.-smoothstep(-e,e,d), flame=1.-smoothstep(.045,.05+e,l); float rim=smoothstep(-.06,0.,d)*exp(-l*2.6);
 vec3 c=vec3(.010,.012,.030)+vec3(1.5,.62,.18)*(rim*1.1+.16*exp(-l*3.5)); float out1=max(0.,1.-length(v-vec2(0.,.5))/1.5); vec3 glow=vec3(1.6,.68,.20)*(.11/(.10+l*l*7.))*out1*out1+vec3(1.8,.8,.25)*exp(-l*l*40.);
 gl_FragColor=vec4((c*body*(1.-flame)+vec3(4.6,2.7,1.05)*flame+glow*(1.-body*.75))*uShow,max(body,flame)*uShow); }`
export const DOVE_VERT = `attribute vec4 bird; attribute vec3 wing; uniform float uT; uniform vec4 uPlace; varying float vL; 
void main(){ float a=bird.x+uT*bird.w, r=bird.y+.35*sin(uT*.21+bird.x*3.), flap=sin(uT*(5.2+bird.y)+bird.x*9.)*smoothstep(-.4,.5,sin(uT*.6+bird.x*5.)); vec3 c=vec3(sin(a)*r,bird.z+.5*sin(uT*.3+bird.x),cos(a)*r), f=vec3(cos(a),0.,-sin(a))*sign(bird.w), o=vec3(sin(a),0.,cos(a));
 vec3 p=c+(f*wing.y+o*wing.x+vec3(0.,1.,0.)*(abs(wing.x)*flap*.9+.0))*.30*wing.z; vL=.55+.45*(1.-abs(wing.x))+.25*sign(wing.x)*flap; gl_Position=projectionMatrix*viewMatrix*vec4(p*uPlace.w+uPlace.xyz,1.); }`
export const DOVE_FRAG = `varying float vL; uniform float uDim; void main(){ gl_FragColor=vec4(vec3(.50,.56,.66)*vL*uDim,1.); }`
export const DUST_VERT = `uniform float uT,uPix,uSpan; uniform vec3 uEye; attribute vec4 mote; varying float vA; void main(){ vec3 p=mote.xyz; p.y=mod(p.y-uEye.y/uSpan+uT*.004*mote.w,1.); vec3 w=vec3(uEye.x+(p.x+.02*sin(uT*.2+mote.w*9.))*uSpan,uEye.y+p.y*uSpan,uEye.z+p.z*uSpan); vec4 m=viewMatrix*vec4(w,1.); float near=-m.z/uSpan; vA=smoothstep(0.,.12,p.y)*smoothstep(1.,.7,p.y)*(.4+.6*fract(mote.w*7.)); gl_Position=projectionMatrix*m; gl_PointSize=uPix*(.9+1.3*fract(mote.w*3.))/(.25+near); }`
export const DUST_FRAG = `varying float vA; uniform float uDust; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.50,.40,.26)*vA*uDust*max(0.,1.-r)*max(0.,1.-r),0.); }`
