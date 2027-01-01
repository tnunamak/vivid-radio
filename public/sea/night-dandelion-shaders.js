// Shaders for the dandelion part: a bright honey morning, one low sun behind
// the globe, silver parasols lit through from behind. Linear light out.
export const SKY_FRAG = `
varying vec3 vDir; uniform float uT,uAfter,uSeed; uniform vec3 uSun;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
void main(){
 vec3 d=normalize(vDir);
 float h=clamp(d.y,-.2,1.);
 vec3 horizon=vec3(.62,.50,.24);
 vec3 mid=vec3(.42,.46,.26);
 vec3 top=vec3(.20,.34,.30);
 vec3 col=mix(horizon,mid,smoothstep(-.02,.22,h));
 col=mix(col,top,smoothstep(.18,.75,h));
 float sd=max(dot(d,uSun),0.);
 col+=vec3(1.15,.72,.30)*pow(sd,7.)*.55;
 col+=vec3(1.5,.95,.42)*pow(sd,42.)*.85;
 col+=vec3(4.2,2.7,1.15)*smoothstep(.99935,.99975,sd);
 // thin high cloud streaks, warm on their sunward edges
 float az=atan(d.x,-d.z);
 float cl=noise(vec2(az*7.+uT*.008,h*26.))*.6+noise(vec2(az*19.-uT*.012,h*58.))*.4;
 float band=smoothstep(.52,.82,cl)*(1.-smoothstep(.16,.55,h))*smoothstep(.015,.10,h);
 col=mix(col,vec3(.66,.55,.34),band*.34);
 col+=vec3(.55,.30,.10)*band*pow(sd,3.)*.7;
 // haze thickens toward the horizon line
 col=mix(col,vec3(.70,.56,.28),exp(-abs(d.y-.015)*26.)*.55);
 gl_FragColor=vec4(col,1.);
}`;
export const SKY_VERT = `varying vec3 vDir; void main(){vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

export const GROUND_FRAG = `
varying vec3 vW; uniform float uT,uAfter,uSeed; uniform vec3 uCam,uSun;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
void main(){
 vec2 p=vW.xz;
 float dist=length(vW-uCam);
 float n=noise(p*.045)*.55+noise(p*.16)*.30+noise(p*.7)*.15;
 vec3 nearC=vec3(.012,.035,.014);
 vec3 midC=vec3(.10,.20,.065);
 vec3 farC=vec3(.46,.40,.18);
 vec3 col=mix(nearC,midC,smoothstep(6.,70.,dist));
 col=mix(col,farC,smoothstep(90.,420.,dist));
 col*=0.72+0.55*n;
 // meadow patches of paler grass and a few warm flower drifts, far only
 float patchN=noise(p*.012+7.3);
 col=mix(col,vec3(.34,.34,.12),smoothstep(.58,.85,patchN)*smoothstep(60.,180.,dist)*.45);
 // rivers of mist winding through the country
 float river=sin(p.x*.020+sin(p.y*.013)*4.2+noise(p*.006)*5.);
 float mist=exp(-river*river*7.)*smoothstep(35.,150.,dist);
 float river2=sin(p.x*.008-2.1+sin(p.y*.009)*3.);
 float mist2=exp(-river2*river2*5.)*smoothstep(90.,260.,dist);
 col=mix(col,vec3(.72,.60,.34),clamp(mist*.75+mist2*.6,0.,.85));
 // the tower stem's long shadow running toward us
 float shX=(vW.z+128.)*.055;
 float shD=(vW.x-shX)/2.6;
 float shadow=exp(-shD*shD)*step(-128.,vW.z)*(1.-smoothstep(40.,190.,dist));
 col*=1.-shadow*.42;
 // dew: sparse glints, only where the sun can strike toward the eye
 vec2 cell=floor(p*2.6);
 float g=hash(cell);
 vec2 f=fract(p*2.6)-.5;
 float dew=step(.986,g)*exp(-dot(f,f)*38.);
 vec3 viewDir=normalize(vW-uCam);
 float glint=pow(max(dot(viewDir,uSun),0.),3.);
 col+=vec3(1.2,.85,.4)*dew*glint*(1.-smoothstep(25.,120.,dist))*.8;
 // warm haze eats the far country
 col=mix(col,vec3(.66,.52,.26),smoothstep(180.,650.,dist)*.8);
 gl_FragColor=vec4(col,1.);
}`;
export const GROUND_VERT = `varying vec3 vW; void main(){vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}`;

export const SEED_VERT = `
attribute float aPart; attribute float aEdge; attribute float aAlong; attribute vec3 aWide;
attribute vec3 aDir; attribute vec4 aRand; attribute vec3 aEnd; attribute vec3 aCtrl;
uniform float uT,uFly,uLow,uKick,uWind,uSink,uFocus,uAfter;
uniform vec3 uGlobe,uCam,uSun;
varying float vPart,vEdge,vAlong,vSoft,vBack,vPhase,vQ,vDist,vSpark;
vec3 bez(vec3 a,vec3 b,vec3 c,vec3 d,float t){
 float s=1.-t;
 return s*s*s*a+3.*s*s*t*b+3.*s*t*t*c+t*t*t*d;
}
void main(){
 float phase=aRand.x, order=aRand.y, spin=aRand.z, size=aRand.w;
 float delay=order*4.6;
 float q=clamp((uFly-delay)/8.5,0.,1.);
 float e=q*q*(3.-2.*q);
 // the globe trembles with the low notes before anything lifts
 float tremble=sin(uT*1.7+phase*37.)*.07+uLow*.30*sin(uT*6.3+phase*71.);
 vec3 hub=uGlobe+aDir*(11.6+tremble*(1.-e));
 vec3 lift=hub+aDir*7.+vec3(2.5,5.5,7.);
 vec3 pos=bez(hub,lift,aCtrl,aEnd,e);
 // a long breath of wind carries them toward and past us, turning slowly
 pos.x+=sin(uT*.35+phase*19.+e*5.)*2.2*e*uWind;
 pos.y+=sin(uT*.5+phase*23.)*1.1*e;
 pos.y-=uSink*(7.+15.*fract(phase*7.31))*e;
 if(q>.85) pos.y=max(pos.y,1.4);
 // axis: outward on the globe, upright under the parasol once flying
 vec3 sway=vec3(sin(uT*.6+phase*29.)*.20,0.,cos(uT*.53+phase*17.)*.20)*e;
 vec3 axis=normalize(mix(aDir,vec3(0.,1.,0.)+sway,e));
 vec3 tang=normalize(cross(axis,vec3(0.,0.,1.))+vec3(.001,0.,0.));
 vec3 bitan=cross(axis,tang);
 vec3 p=position;
 float ang=phase*6.2831+uFly*spin*e;
 float ca=cos(ang),sa=sin(ang);
 p=vec3(p.x*ca-p.z*sa,p.y,p.x*sa+p.z*ca);
 vec3 wide=vec3(aWide.x*ca-aWide.z*sa,aWide.y,aWide.x*sa+aWide.z*ca);
 float dist=length(pos-uCam);
 float soft=clamp(abs(dist-uFocus)/max(uFocus,1.),0.,1.);
 // depth of field by softness: near and far rays widen and thin out
 p+=wide*soft*.30;
 vec3 world=pos+(tang*p.x+axis*p.y+bitan*p.z)*size;
 vPart=aPart; vEdge=aEdge; vAlong=aAlong; vSoft=soft; vPhase=phase; vQ=q; vDist=dist;
 vec3 viewDir=normalize(pos-uCam);
 vBack=pow(max(dot(viewDir,uSun),0.),2.);
 vSpark=pow(.5+.5*sin(phase*91.+uT*2.6),24.)*(uLow*.8+uKick*.5);
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
export const SEED_FRAG = `
varying float vPart,vEdge,vAlong,vSoft,vBack,vPhase,vQ,vDist,vSpark;
uniform float uAfter,uT;
void main(){
 vec3 col; float alpha;
 float edgeFade=pow(max(1.-abs(vEdge),0.),1.4);
 if(vPart<.5){            // parasol rays: silver, lit through from behind
   col=vec3(.78,.80,.74)*(.30+1.55*vBack)+vec3(1.1,.8,.42)*vSpark*.9;
   alpha=edgeFade*(.62-.38*vSoft)*(.45+.55*vBack)*(1.-vAlong*.35);
 } else if(vPart<1.5){    // stalk
   col=vec3(.55,.52,.38)*(.35+1.1*vBack);
   alpha=edgeFade*.75;
 } else if(vPart<2.5){    // dark seed
   col=vec3(.045,.032,.018)+vec3(.25,.16,.07)*vBack;
   alpha=1.;
 } else if(vPart<3.5){    // woven basket, lit from within once flying
   float weave=.75+.25*sin(vAlong*44.+vPhase*20.);
   col=vec3(.30,.16,.06)*weave+vec3(1.05,.55,.16)*(.25+.75*vQ)*(.5+.5*uAfter);
   alpha=smoothstep(.015,.22,vQ);
 } else if(vPart<4.5){    // somebody in the basket
   col=vec3(.05,.035,.03)+vec3(.5,.28,.12)*vBack;
   alpha=smoothstep(.015,.22,vQ);
 } else {                 // threads
   col=vec3(.6,.58,.46)*(.35+1.0*vBack);
   alpha=edgeFade*.55*smoothstep(.01,.18,vQ);
 }
 // warm haze on the far ones, sparks in the gold
 float haze=smoothstep(90.,340.,vDist);
 col=mix(col,vec3(.72,.58,.30),haze*.75);
 alpha*=1.-haze*.45;
 if(alpha<.004) discard;
 gl_FragColor=vec4(col,alpha);
}`;

export const GRASS_VERT = `
attribute float aEdge; attribute float aAlong;
attribute vec3 aPos; attribute vec4 aRand;
uniform float uT,uWind,uLow,uKick; uniform vec3 uCam;
varying float vEdge,vAlong,vSoft,vTone,vDist;
void main(){
 float h=aRand.x, tone=aRand.y, ph=aRand.z;
 vec3 p=position;
 float sway=(sin(uT*.9+ph*31.+aPos.x*.05)*.5+sin(uT*2.3+ph*47.)*.22)*(0.25+uWind*1.5+uLow*.35);
 p.x+=sway*aAlong*aAlong*h*.16;
 p.z+=cos(uT*.7+ph*23.)*.3*aAlong*aAlong*h*.08;
 p.y*=h;
 float dist=length(aPos-uCam);
 float soft=clamp(1.-dist/46.,0.,1.);
 p.x+=aEdge*soft*.22;
 vec3 world=aPos+p;
 vEdge=aEdge; vAlong=aAlong; vSoft=soft; vTone=tone; vDist=dist;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
export const GRASS_FRAG = `
varying float vEdge,vAlong,vSoft,vTone,vDist;
void main(){
 float edgeFade=pow(max(1.-abs(vEdge),0.),1.3);
 vec3 deep=vec3(.008,.028,.010);
 vec3 lit=vec3(.10,.20,.055);
 vec3 col=mix(deep,lit,vAlong*vAlong*(.5+.7*vTone));
 col+=vec3(.45,.30,.10)*pow(vAlong,6.)*.55;      // sunlit tips
 float haze=smoothstep(70.,300.,vDist);
 col=mix(col,vec3(.55,.46,.22),haze*.8);
 float alpha=edgeFade*(.96-.45*vSoft);
 if(alpha<.01) discard;
 gl_FragColor=vec4(col,alpha);
}`;

export const FORM_VERT = `
attribute vec3 aCol; attribute vec3 aNor;
varying vec3 vC; varying vec3 vN; varying vec3 vW;
void main(){vC=aCol; vN=aNor; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz;
 gl_Position=projectionMatrix*viewMatrix*w;}`;
export const FORM_FRAG = `
varying vec3 vC; varying vec3 vN; varying vec3 vW;
uniform vec3 uCam,uSun;
void main(){
 vec3 n=normalize(vN);
 vec3 viewDir=normalize(uCam-vW);
 float dif=max(dot(n,uSun),0.);
 float rim=pow(max(1.-abs(dot(n,viewDir)),0.),3.);
 float back=pow(max(dot(normalize(vW-uCam),uSun),0.),2.);
 vec3 col=vC*(.22+.85*dif)+vec3(1.0,.68,.30)*rim*(.25+.9*back);
 float dist=length(vW-uCam);
 col=mix(col,vec3(.66,.52,.26),smoothstep(120.,520.,dist)*.75);
 gl_FragColor=vec4(col,1.);
}`;

export const CLOCK_FRAG = `
varying vec3 vN; varying vec3 vW; uniform vec3 uCam,uSun;
void main(){
 vec3 n=normalize(vN);
 vec3 viewDir=normalize(uCam-vW);
 float fres=pow(max(1.-abs(dot(n,viewDir)),0.),2.2);
 float back=pow(max(dot(normalize(vW-uCam),uSun),0.),2.);
 vec3 col=vec3(.62,.60,.48)*(.25+1.2*back)+vec3(.9,.7,.4)*fres*back;
 float alpha=.10+.55*fres;
 float dist=length(vW-uCam);
 col=mix(col,vec3(.70,.56,.28),smoothstep(120.,520.,dist)*.8);
 gl_FragColor=vec4(col,alpha);
}`;
export const CLOCK_VERT = `
varying vec3 vN; varying vec3 vW;
void main(){vN=mat3(modelMatrix)*normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz;
 gl_Position=projectionMatrix*viewMatrix*w;}`;

export const MIST_FRAG = `
varying vec2 vUv; uniform float uT,uSeed,uStrength;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
void main(){
 vec2 p=vUv*vec2(9.,3.2);
 float n=noise(p+vec2(uT*.016,0.))*.6+noise(p*2.7-vec2(uT*.01,0.))*.4;
 float body=smoothstep(.38,.78,n);
 float edge=smoothstep(0.,.22,vUv.x)*(1.-smoothstep(.78,1.,vUv.x))*smoothstep(0.,.3,vUv.y)*(1.-smoothstep(.7,1.,vUv.y));
 float alpha=body*edge*uStrength;
 if(alpha<.004) discard;
 gl_FragColor=vec4(vec3(.78,.65,.38),alpha);
}`;
export const MIST_VERT = `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
