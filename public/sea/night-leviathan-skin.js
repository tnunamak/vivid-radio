// Shaders for the leviathan: one spine the whole animal is hung on, then skin,
// eye, wing-fins, pines, ferns and windows. See night-leviathan.js.
export const SPINE=`
uniform vec4 uSpine[40]; uniform float uBreath,uOpen,uGather,uT,uApproach,uGaze,uBeat,uKick,uFlight;
varying vec3 vP,vN; varying vec4 vS;
vec4 bone(float s){
 float q=clamp(s,0.,1.)*39.; int i=min(38,int(floor(q)));
 int a=max(0,i-1),b=min(39,i+2); float t=q-float(i),t2=t*t,t3=t2*t;
 vec4 p=uSpine[i],n=uSpine[i+1],d=.5*(n-uSpine[a]),e=.5*(uSpine[b]-p);
 return (2.*t3-3.*t2+1.)*p+(t3-2.*t2+t)*d+(-2.*t3+3.*t2)*n+(t3-t2)*e;
}
void basis(float s,out vec3 P,out vec3 X,out vec3 Y){
 P=bone(s).xyz;
 vec3 Z=normalize(bone(max(0.,s-.012)).xyz-bone(min(1.,s+.012)).xyz);
 X=normalize(cross(vec3(0.,1.,0.),Z));Y=normalize(cross(Z,X));
}
float widthOf(float s){
 float fore=pow(smoothstep(0.,.075,s),.48),rear=pow(max(0.,1.-s),1.32);
 float humps=.90+.13*pow(.5+.5*sin(s*8.6+1.1),2.)+.07*sin(s*21.+.6);
 return .055+7.8*fore*rear*humps*(.88+.14*exp(-pow(abs((s-.15)*6.),2.)));
}
float heightOf(float s){return widthOf(s)*(.62+.24*exp(-pow(abs((s-.18)*5.),2.)));}
float eyeD(float s,float a){return length(vec2((s-.103)*116.,min(abs(a),abs(abs(a)-3.14159265))*10.2));}
vec3 skin(float s,float a){
 vec3 P,X,Y;basis(s,P,X,Y);
 float breathe=1.+uBreath*.07*sin(3.14159265*s);
 float fold=.04*sin(a*7.+2.*sin(s*8.))*sin(a*2.+.4)+.015*sin(a*13.-s*19.)*sin(s*7.);
 float e=eyeD(s,a);
 float relief=-.40*exp(-pow(e*1.03,2.))+.06*exp(-pow(abs(e-1.18)*3.2,2.));
 float cx=cos(a),sy=sin(a);
 float dorsal=exp(-cx*cx*7.)*max(0.,sy)*1.15*(1.-s*.75);
 float bellyFlat=sy<0.?.74:1.;
 return P+X*cx*(widthOf(s)*breathe*(1.+fold)+relief)+Y*(sy*heightOf(s)*breathe*bellyFlat+relief*.3+dorsal);
}
`
export const BODY_VERT=SPINE+`
void main(){
 float s=position.x,a=position.y*6.2831853-3.14159265;vec3 P=skin(s,a);
 vec3 A=skin(min(1.,s+.001),a)-skin(max(0.,s-.001),a),B=skin(s,a+.003)-skin(s,a-.003);
 vec3 N=normalize(cross(A,B)+vec3(0.,.0001,0.));
 vec4 world=modelMatrix*vec4(P,1.);vP=world.xyz;vN=normalize(mat3(modelMatrix)*N);
 vS=vec4(s,a,max(0.,bone(s).w),0.);gl_Position=projectionMatrix*viewMatrix*world;
}`
export const BODY_FRAG=`
varying vec3 vP,vN;varying vec4 vS;uniform float uOpen,uApproach,uDawn;
float hash(vec2 p){vec3 q=fract(vec3(p,p.x)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float mottled(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
void main(){
 float s=vS.x,a=vS.y,beat=vS.z;vec3 V=normalize(cameraPosition-vP),N=normalize(vN);
 if(dot(N,V)<0.)N=-N;
 vec3 L=normalize(vec3(-.95,.13,-.21));
 float dist=distance(vP,cameraPosition),facing=abs(dot(N,V));
 float rim=pow(1.-min(1.,facing),3.),lit=max(0.,dot(N,L));
 float top=smoothstep(.05,.85,sin(a)),under=1.-smoothstep(-.85,-.05,sin(a));
 float nearSkin=1.-smoothstep(16.,42.,dist);
 float warp=mottled(vec2(s*13.,a*2.1));
 float mottles=.62*mottled(vec2(s*26.+warp*3.,a*4.1))+.38*mottled(vec2(s*71.,a*10.5+warp*2.));
 // Long pleats along the throat, running the length of the body.
 float throat=(1.-smoothstep(.30,.58,s))*under;
 float pleat=pow(.5+.5*cos(a*30.+2.4*sin(s*20.)+1.5*warp),3.)*throat;
 float pleat2=pow(.5+.5*cos(a*17.-1.8*sin(s*13.)),2.)*throat;
 // Soft long wrinkles along the flank; fine wrinkles running round the eye.
 float flankWrinkle=.5+.5*sin(a*9.+3.2*sin(s*7.)+2.*warp);
 float aa=min(abs(a),abs(abs(a)-3.14159265));
 float e=length(vec2((s-.103)*116.,aa*10.2));
 float eyeAng=atan(aa*10.2,(s-.103)*116.+.0001);
 float eyeWrinkle=sin(e*24.-2.6*mottled(vec2(eyeAng*2.2,e*1.4)))*exp(-e*1.05);
 // A few old scars, pale and slightly raised.
 float scar=exp(-pow(abs(s-.34-.016*sin(a*6.))*58.,2.))*smoothstep(.05,.75,sin(a*2.+.3));
 scar+=.8*exp(-pow(abs(s-.52+.040*sin(a*2.3))*66.,2.))*smoothstep(.05,.75,sin(a*3.-1.));
 scar+=.6*exp(-pow(abs(s-.21+.010*sin(a*9.))*80.,2.))*smoothstep(.2,.9,sin(a));
 // Patches of pale stone-like growth, clustered, never a grid.
 float stonePatch=mottled(vec2(s*15.+warp*4.,a*2.7));
 float stoneMask=smoothstep(.60,.80,stonePatch)*(1.-under*.7)*nearSkin;
 vec2 cell=vec2(s*150.+warp*14.,a*17.+warp*6.);vec2 cid=floor(cell),cf=fract(cell)-.5;
 float cseed=hash(cid);
 float stone=exp(-dot(cf,cf)*15.)*step(.42,cseed)*stoneMask;
 float stoneShade=stone*(.55+.45*hash(cid+7.));
 // Moss on the back, in soft drifts.
 float moss=smoothstep(.52,.82,mottled(vec2(s*34.+warp*5.,a*5.6)))*top*(1.-smoothstep(.72,.95,s));
 float H=(.05*flankWrinkle+.055*mottles-.075*pleat-.045*pleat2+.030*eyeWrinkle-.05*scar+.055*stone)*nearSkin;
 vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,N),r2=cross(N,dx);
 float det=dot(dx,r1);
 if(abs(det)>1e-7)N=normalize(abs(det)*N-sign(det)*(dFdx(H)*r1+dFdy(H)*r2));
 lit=max(0.,dot(N,L));
 // Deep blue-green shade below, blue-violet back; no beige anywhere.
 vec3 pigment=mix(vec3(.020,.052,.058),vec3(.013,.030,.052),top);
 pigment=mix(pigment,vec3(.030,.072,.070),under*.65);
 pigment*=.72+.55*mottles;
 pigment=mix(pigment,vec3(.16,.15,.12),clamp(stoneShade,0.,1.)*.75);
 pigment=mix(pigment,vec3(.020,.075,.034),moss*.62);
 pigment=mix(pigment,vec3(.17,.16,.13),clamp(scar,0.,1.)*.55);
 float skyAmb=clamp(.5+.5*N.y,0.,1.);
 vec3 c=vec3(.004,.009,.020)
   +pigment*(vec3(.30,.34,.62)*skyAmb*.55+vec3(.10,.22,.22)*under*.35)
   +pigment*vec3(1.25,.44,.24)*pow(lit,1.6)*(.55+.45*uDawn);
 c*=1.-.38*pleat-.22*pleat2;
 c+=vec3(.10,.16,.15)*pow(max(dot(reflect(-L,N),V),0.),22.)*(.10+.10*mottles)*nearSkin;
 // The burning rose edge along the back, from the one low dusk behind it.
 float backEdge=rim*top*(.35+.65*max(0.,dot(N,L)));
 c+=vec3(1.45,.42,.20)*backEdge*(.30+.55*uDawn+.35*uOpen);
 c+=vec3(.55,.20,.16)*rim*(1.-top)*.16;
 // One line of little lights along the flank, fewer than before, some dim.
 float lane=min(abs(a-.58),abs(a-2.56));
 float cellS=floor(s*24.);float gate=hash(vec2(cellS,3.7));
 float along=fract(s*24.+gate*.35)-.5;
 float d=length(vec2(along*3.9,lane*7.5));
 float litWin=step(.46,gate)*smoothstep(.05,.14,s)*(1.-smoothstep(.82,.96,s));
 float bright=pow(hash(vec2(cellS,9.1)),1.8);
 float core=exp(-d*d*20.)*litWin,halo=exp(-d*d*6.)*.13*litWin;
 float hazeK=exp(-dist*.0022);
 c=mix(vec3(.040,.028,.052),c,hazeK);
 c+=vec3(1.55,.78,.34)*(core*(.30+1.15*bright+.55*beat)+halo*(.5+.5*bright))*mix(.5,1.,hazeK);
 // The recessed orbit round the eye.
 float orbit=1.-smoothstep(.50,1.35,e);
 c=mix(c,vec3(.006,.014,.022),orbit*.55*hazeK);
 gl_FragColor=vec4(c,1.);
}`
export const EYE_VERT=SPINE+`
uniform float uSide;
varying vec3 vT,vY;
void main(){
 float r=position.x,az=position.y*6.2831853;
 vec2 uv=vec2(cos(az),sin(az))*r*1.42;
 uv.y*=.84-.12*sin(az);
 uv.y-=.04*(1.-r*r)*smoothstep(0.,.45,uv.y);
 uv.x+=.07*uv.y*uv.y;
 float s=.103+uv.x*.88/96.;
 vec3 P,X,Y;basis(s,P,X,Y);vec3 Z=normalize(cross(X,Y));
 float a=asin(clamp(uv.y*.62/max(.01,heightOf(s)),-.92,.92));
 if(uSide<0.)a=3.14159265-a;
 float dr=r/.79,dome=sqrt(max(0.,1.-dr*dr));
 float ridge=.06*exp(-pow(abs(r-.80+.05*sin(az)+.013*sin(az*3.))*7.,2.));
 ridge+=.085*exp(-pow(abs(uv.y-.40-.05*sin(uv.x*3.))*8.,2.))*(1.-smoothstep(.65,1.08,abs(uv.x)));
 vec3 pt=skin(s,a)+X*uSide*(.024+.60*dome+ridge);
 vec3 N=normalize(X*uSide*(dome+.24)+Y*uv.y*.56-Z*uv.x*.49);
 vec4 world=modelMatrix*vec4(pt,1.);vP=world.xyz;vN=normalize(mat3(modelMatrix)*N);
 vT=normalize(mat3(modelMatrix)*(-Z));vY=normalize(mat3(modelMatrix)*Y);
 vS=vec4(uv,r,az);gl_Position=projectionMatrix*viewMatrix*world;
}`
export const EYE_FRAG=`
varying vec3 vP,vN,vT,vY;varying vec4 vS;uniform float uOpen,uApproach,uGaze,uLid;
void main(){
 vec3 V=normalize(cameraPosition-vP),N=normalize(vN),L=normalize(vec3(-.95,.13,-.21));
 vec2 p=vS.xy/1.02-.12*uGaze*vec2(dot(V,vT),dot(V,vY))+uGaze*vec2(.05,-.03);
 float r=length(p*vec2(1.04,.94)),ang=atan(p.y,p.x+.00001);
 // Fine iris fibres, warped so they never read as spokes of a wheel.
 float fibre=.78+.13*sin(ang*61.+3.1*sin(ang*13.)+r*17.)+.09*sin(ang*97.-r*23.+1.7*sin(ang*7.));
 fibre*=.88+.12*sin(ang*23.+sin(ang*5.)*2.4);
 float iris=smoothstep(.44,.50,r)*(1.-smoothstep(.74,.84,r)),pupil=1.-smoothstep(.45,.50,r);
 vec3 colour=mix(vec3(.135,.082,.040),vec3(.018,.052,.055),smoothstep(.50,.83,r));
 colour*=.82+.18*sin(r*23.+ang*2.);
 vec3 c=vec3(.004,.010,.017)+colour*iris*fibre;
 c=mix(c,vec3(.0022,.004,.007),pupil);
 // In the dark of the pupil: the horizon, and one tiny bright companion.
 float horizon=smoothstep(-.035,.035,p.y+.10*p.x*p.x);
 vec3 pupilView=mix(vec3(.006,.010,.020),vec3(.16,.055,.045),horizon*pupil);
 pupilView+=vec3(.42,.16,.10)*exp(-pow(abs(p.y)*26.,2.))*pupil;
 vec2 comp=p-vec2(-.13,-.06);
 pupilView+=vec3(1.9,.62,.78)*exp(-dot(comp,comp)*900.)*pupil;
 pupilView+=vec3(.55,.20,.30)*exp(-dot(comp,comp)*90.)*.35*pupil;
 pupilView+=vec3(.30,.12,.18)*exp(-pow(abs(p.x+.13)*60.,2.))*exp(-max(0.,-(p.y+.06))*7.)*step(p.y,-.06)*pupil*.5;
 c+=pupilView*(.35+.65*uGaze);
 float cornea=pow(max(dot(reflect(-L,N),V),0.),26.);
 c+=vec3(.80,.88,.82)*cornea*.30;
 vec3 mirror=reflect(-V,N);float dawn=exp(-pow(abs(mirror.y-.06)*5.,2.))*(.23+.77*max(0.,dot(mirror,L)));
 vec2 d=p-vec2(-.20,.15),d2=p-vec2(.17,.21);
 float crescent=exp(-pow(abs(length(d)-.27)*16.,2.))*smoothstep(.04,.25,p.y)*exp(-pow(abs(p.x+.28)*6.,2.));
 float smallArc=exp(-pow(abs(length(d2)-.15)*22.,2.))*smoothstep(.13,.31,p.y)*exp(-pow(abs(p.x-.17)*9.,2.));
 float gleam=exp(-dot((p-vec2(-.26,.26))*vec2(1.1,1.7),(p-vec2(-.26,.26))*vec2(1.1,1.7))*90.);
 c+=vec3(.52,.28,.13)*dawn*crescent*.34+vec3(.47,.54,.54)*smallArc*.11+vec3(.56,.60,.57)*gleam*.16;
 // The lid: skin folds above, and one slow blink (uLid) that covers from above.
 float key=max(0.,dot(N,L));
 float lidEdge=mix(1.12,-.62,uLid)+.10*sin(vS.x*3.2)-.16*vS.x*vS.x;
 float lid=smoothstep(lidEdge-.07,lidEdge+.07,vS.y);
 lid=max(lid,smoothstep(.70,.98,vS.z));
 float organic=.86+.14*sin(vS.w*6.+vS.z*14.);
 vec3 skinC=vec3(.009,.026,.034)+vec3(.020,.058,.058)*(.25+.75*key)*organic;
 float fold=exp(-pow(abs(vS.z-.80+.05*sin(vS.w)+.013*sin(vS.w*3.))*10.,2.));
 float fold2=exp(-pow(abs(vS.y-.52+.05*sin(vS.x*3.4))*11.,2.))*(1.-smoothstep(.66,1.08,abs(vS.x)));
 float brow=exp(-pow(abs(vS.y-.42+.05*sin(vS.x*4.))*10.,2.))*(1.-smoothstep(.66,1.08,abs(vS.x)));
 skinC*=1.-.24*fold*(.7+.3*sin(vS.w))-.20*fold2-.22*brow;
 skinC+=vec3(.30,.12,.07)*pow(1.-min(1.,abs(dot(N,V))),3.)*smoothstep(.3,.9,vS.y)*.35;
 c=mix(c,skinC,lid);
 float dist=distance(vP,cameraPosition);
 gl_FragColor=vec4(mix(vec3(.040,.028,.052),c,exp(-dist*.0022)),1.);
}`
export const FIN_VERT=SPINE+`
uniform float uSide,uWhich;
vec3 wing(float a,float v){
 float s=mix(mix(.16,.78,uWhich),mix(.60,.985,uWhich),a);vec3 P,X,Y;basis(s,P,X,Y);
 float broad=pow(max(.0001,sin(a*3.14159265)),.52);
 float reach=mix(34.,13.,uWhich)*(.10+.90*uOpen)*(1.-.18*uGather);
 reach*=1.-.055*sin(a*27.+uWhich*4.)*v*v*v;
 float sweep=v*reach*broad;
 float beat=sin(uBeat-v*2.3+a*1.4)*v*v*(2.6+.9*uKick)*uOpen;
 float droop=mix(3.2,.8,uOpen)*v*v*broad;
 float ripple=(sin(a*8.+uT*.5-v*3.)*.7+sin(a*15.+v*5.+uWhich)*.28)*v*v*(.25+.75*uOpen);
 P+=X*uSide*(widthOf(s)*.80+sweep);
 P+=Y*(heightOf(s)*.10-droop+ripple+beat);
 P.z-=v*v*mix(13.,6.,uWhich)*broad*(.20+.80*uOpen);
 return P;
}
void main(){
 float a=position.x,v=position.y;vec3 P=wing(a,v);
 vec3 A=wing(min(1.,a+.002),v)-wing(max(0.,a-.002),v);
 vec3 B=wing(a,min(1.,v+.002))-wing(a,max(0.,v-.002));
 vec3 N=normalize(cross(A,B)+vec3(0.,.0001,0.));vec4 world=modelMatrix*vec4(P,1.);
 vP=world.xyz;vN=normalize(mat3(modelMatrix)*N);
 vS=vec4(a,v,max(0.,bone(.2+.3*uWhich).w),uWhich);
 gl_Position=projectionMatrix*viewMatrix*world;
}`
export const FIN_FRAG=`
varying vec3 vP,vN;varying vec4 vS;uniform float uOpen,uApproach,uDawn;
void main(){
 vec3 V=normalize(cameraPosition-vP),N=normalize(vN);
 vec3 L=normalize(vec3(-.95,.13,-.21));
 if(dot(N,V)<0.)N=-N;
 float dist=distance(cameraPosition,vP),rim=pow(1.-min(1.,abs(dot(V,N))),2.);
 float v=vS.y,a=vS.x;
 // Bones fan from the root and branch; the membrane between them lets the
 // dusk through, so the veins stand out dark against the light.
 float warp=a+.05*sin(a*11.+v*6.)*v+.02*sin(v*13.+a*7.);
 float boneMain=pow(.5+.5*cos(warp*30.+v*v*4.),6.);
 float boneFork=pow(.5+.5*cos(warp*61.+8.*v+sin(a*13.)*2.),8.)*smoothstep(.35,.7,v);
 float boneFine=pow(.5+.5*cos(warp*113.+14.*v),10.)*smoothstep(.55,.9,v);
 float veins=clamp(boneMain*.85+boneFork*.5+boneFine*.35,0.,1.);
 float leading=1.-smoothstep(.02,.16,a);
 float root=1.-smoothstep(.02,.85,v),edge=smoothstep(.62,1.,v);
 float key=max(0.,dot(N,L));
 float backlit=pow(clamp(dot(-V,L),0.,1.),1.7);
 float thin=smoothstep(.08,.75,v);
 vec3 c=vec3(.006,.020,.030)+vec3(.045,.11,.12)*(key*.7+.4*rim)*(.4+.6*root);
 c+=vec3(1.35,.40,.19)*backlit*thin*(1.-veins*.82)*(.16+.84*uOpen)*(.45+.55*uDawn);
 c+=vec3(.55,.18,.10)*backlit*veins*thin*uOpen*.22;
 c+=vec3(.30,.13,.07)*leading*(.25+.75*backlit)*(.3+.7*uOpen);
 c+=vec3(.42,.20,.09)*edge*(.15+.85*rim)*uOpen*.30;
 c+=vec3(.06,.14,.14)*veins*(.16+.14*vS.z)*(1.-thin*.6);
 float hazeK=exp(-dist*.0022);
 gl_FragColor=vec4(mix(vec3(.040,.028,.052),c,hazeK),1.);
}`
export const TREE_VERT=SPINE+`
attribute vec4 aSeed;
void main(){
 float s=.05+.88*aSeed.x;vec3 P,X,Y;basis(s,P,X,Y);
 float off=(aSeed.y-.5)*1.15;
 float hgt=(1.7+2.6*aSeed.z)*(1.-.35*s);
 vec3 base=P+X*off*widthOf(s)*.62+Y*(heightOf(s)*.94+1.05*(1.-s*.75)*(1.-off*off)-off*off*2.4);
 vec3 o=position;o.x*=hgt*.30;o.z*=hgt*.30;o.y=(o.y+.5)*hgt;
 o.x+=sin(uT*.6+aSeed.w*6.283)*.05*o.y*o.y/hgt;
 vec4 world=modelMatrix*vec4(base+o,1.);vP=world.xyz;vN=normalize(mat3(modelMatrix)*normal);
 vS=vec4(aSeed.w,s,0.,0.);gl_Position=projectionMatrix*viewMatrix*world;
}`
export const FERN_VERT=SPINE+`
attribute vec4 aSeed;
void main(){
 float s=.07+.66*aSeed.x;vec3 P,X,Y;basis(s,P,X,Y);
 float a=.75+.75*aSeed.y;
 vec3 base=skin(s,a)+X*cos(a)*.05+Y*sin(a)*.05;
 float sc=.55+.85*aSeed.z;
 vec3 o=position*sc;
 float ca=cos(aSeed.w*6.283),sa=sin(aSeed.w*6.283);
 o=vec3(o.x*ca-o.z*sa,o.y,o.x*sa+o.z*ca);
 o.x+=sin(uT*.8+aSeed.w*9.)*.03*o.y;
 vec4 world=modelMatrix*vec4(base+o,1.);vP=world.xyz;vN=normalize(mat3(modelMatrix)*vec3(0.,1.,0.));
 vS=vec4(aSeed.w,s,1.,0.);gl_Position=projectionMatrix*viewMatrix*world;
}`
export const GREEN_FRAG=`
varying vec3 vP,vN;varying vec4 vS;uniform float uDawn;
void main(){
 vec3 N=normalize(vN),L=normalize(vec3(-.95,.13,-.21));
 float dist=distance(vP,cameraPosition);
 vec3 base=mix(vec3(.008,.026,.020),vec3(.014,.052,.026),vS.z);
 float key=max(0.,dot(N,L));
 vec3 c=base*(.55+.8*key)+vec3(.85,.30,.16)*pow(key,2.)*(.10+.22*uDawn)*max(0.,N.y);
 c+=vec3(.05,.10,.09)*max(0.,N.y)*.35;
 gl_FragColor=vec4(mix(vec3(.040,.028,.052),c,exp(-dist*.0022)),1.);
}`
export const WINDOW_VERT=SPINE+`
attribute vec4 aSeed;
void main(){
 float s=aSeed.x;vec3 P,X,Y;basis(s,P,X,Y);
 float a=.58+(aSeed.y-.5)*.16;
 vec3 c=skin(s,a)+(X*cos(a)+Y*sin(a))*.06;
 vec3 o=vec3(0.,position.y*(.62+.3*aSeed.z),position.x*(.48+.26*aSeed.w));
 vec4 world=modelMatrix*vec4(c+o,1.);vP=world.xyz;vN=normalize(mat3(modelMatrix)*X);
 vS=vec4(aSeed.z,aSeed.w,s,0.);gl_Position=projectionMatrix*viewMatrix*world;
}`
export const WINDOW_FRAG=`
varying vec3 vP,vN;varying vec4 vS;uniform float uT;
void main(){
 float dist=distance(vP,cameraPosition);
 float flick=.92+.08*sin(uT*2.1+vS.z*40.);
 float bright=step(.30,vS.x)*(.25+1.5*vS.y*vS.y)*flick;
 vec3 c=vec3(1.65,.82,.36)*bright;
 gl_FragColor=vec4(mix(vec3(.040,.028,.052),c,exp(-dist*.0016)),1.);
}`
