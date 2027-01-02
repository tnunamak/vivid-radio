// The people and their umbrellas: one cloth on eight ribs that can open into a flower, somebody in a coat who walks or hangs from the handle, and a dog on a lead.
import {AIR} from "./night-umbrellas-city.js"
import {HER} from "./night-her.js"
// The air between us and somebody near: never the haze of the far city
const NEAR = AIR + HER + `vec3 airy(vec3 c,vec3 w){ return mix(uHaze,c,exp(-distance(w,cameraPosition)*.0075)); }\n`
const POSE = /* glsl */`attribute vec4 aHand,aUp,aBody,aMood,aLook; // hand and size; the stick's direction and turn; the body's; lit, open, hanging, seed; colour and pattern
mat3 stand(vec3 u,float yaw){ u=normalize(u); vec3 f=vec3(sin(yaw),0.,cos(yaw)); vec3 x=normalize(cross(u,f)); return mat3(x,u,cross(x,u)); }
`
export function canopyGeometry(THREE, around, rings) {
  const pos = [], ix = [], row = around + 1
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= around; j++) pos.push(i / rings, j / around, 0)
  for (let i = 0; i < rings; i++) for (let j = 0; j < around; j++) { const a = i * row + j; if (i) ix.push(a, a + 1, a + row); ix.push(a + 1, a + row + 1, a + row) }
  const n = pos.length / 3; for (const y of [0, 1]) for (let j = 0; j < 4; j++) pos.push(y, j / 4, 1)
  for (let j = 0; j < 4; j++) { const a = n + j, b = n + (j + 1) % 4; ix.push(a, b, a + 4, b, b + 4, a + 4) }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); return g
}
export const CANOPY_V = POSE + /* glsl */`uniform float uTime; varying vec3 vN,vW,vL; varying vec2 vQ; varying vec4 vMood,vLook; varying float vPart,vOut;
vec3 cloth(float r,float t,float o,float s){ float th=t*6.28318,sag=.5-.5*cos(th*8.),r2=r*r,R=mix(.80,1.10,o); float rim=r2*r2; float q=r*(1.-sag*rim*mix(.07,.17,o));
 float y=mix(.40,.34,o)*(1.-r2)-.05*sag*r*(1.-.4*o)+o*.20*rim*r2+.03*o*sin(uTime*3.1+th*2.+s*40.)*rim; return vec3(cos(th)*q*R,y,sin(th)*q*R); }
void main(){ float o=aMood.y,s=aMood.w; mat3 m=stand(aUp.xyz,aUp.w); vec3 p,n; vPart=position.z; vOut=step(2.9,s); // seed over 2.9: the great umbrella and its small companions, seen only from outside
 if(position.z>.5){ float th=position.y*6.28318; p=vec3(cos(th)*.018,position.x*1.05-1.,sin(th)*.018); n=vec3(cos(th),0.,sin(th)); }
 else { float r=max(position.x,.001); p=cloth(r,position.y,o,s); vec3 a=cloth(r+.02,position.y,o,s)-p,b=cloth(r,position.y+.004,o,s)-p; n=normalize(cross(b,a)); }
 vL=p; vQ=position.xy; vMood=aMood; vLook=aLook; vec3 w=aHand.xyz+m*(p+vec3(0.,.98,0.))*aHand.w; vN=m*n; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`
export const CANOPY_F = NEAR + /* glsl */`uniform float uPix,uOut; varying vec3 vN,vW,vL; varying vec2 vQ; varying vec4 vMood,vLook; varying float vPart,vOut;
float line(float d,float w,float aa){ return 1.-smoothstep(w,w+aa,abs(d)); }
void main(){ float lit=vMood.x,s=vMood.w,r=vQ.x; vec3 col=vLook.rgb,V=normalize(cameraPosition-vW),n=normalize(vN); if(dot(n,V)<0.) n=-n; bool over=dot(normalize(vN),V)>0.;
 if(vPart>.5){ float a=mix(1.,uOut,vOut); gl_FragColor=vec4(airy(vec3(.03,.025,.035)+vec3(.5,.28,.1)*.3*lit+her(vW,n)*vec3(.6,.4,.3),vW)*a,a); return; }
 float aa=distance(vW,cameraPosition)*uPix*1.2,pan=vQ.y*8.,pf=abs(fract(pan)-.5)*2.,rib=(1.-pf)*r*.40; float ribs=line(rib,.007,aa*.8+.008)*clamp(.03/aa,0.,1.); // pf: 1 at a rib, 0 in the middle of a panel
 pf=1.-pf; // now 0 at a rib
 float k=vLook.w,x=(1.-pf)*r,pat=0.,fine=clamp(.05/aa,0.,1.);
 if(k<1.) pat=line(fract(r*9.)-.5,.10,aa*9.)*smoothstep(.45,.55,r);
 else if(k<2.){ vec2 g=vec2(vQ.y*40.,r*9.),i=floor(g); g=g-i-.5; g.x*=r*.8; pat=1.-smoothstep(.16,.16+aa*9.,length(g)); pat*=step(.25,r); }
 else if(k<3.){ float e=r-.52-.36*pow(clamp(1.-x*1.15,0.,1.),1.6); pat=line(e,.022,aa)+line(e+.13,.012,aa)+line(e+.24,.008,aa); }
 else if(k<4.){ float e=abs(r-.72)*2.6+x*1.05; pat=line(e-.34,.03,aa*2.)+(1.-smoothstep(.10,.10+aa*2.,e)); }
 else pat=line(fract(x*5.)-.5,.14,aa*5.)*smoothstep(.2,.4,r);
 pat=clamp(pat,0.,1.)*fine;
 // by night, wet: the sky lies cold on it, the lamps warm along the panels' edges
 float up=clamp(n.y,0.,1.),sheen=pow(clamp(dot(reflect(-V,n),normalize(vec3(.35,.75,-.5))),0.,1.),18.),gold=pow(clamp(dot(reflect(-V,n),normalize(vec3(-.6,.45,.3))),0.,1.),10.);
 vec3 dark=mix(vec3(.010,.012,.022),col*.05+vec3(.008,.010,.02),.7)*(.6+.7*up); dark+=vec3(.05,.07,.13)*sheen*.9+vec3(.42,.20,.055)*gold*.38+vec3(.03,.04,.075)*smoothstep(.86,1.,r)*.8; dark*=1.-.45*ribs;
 if(s>1.5) { dark=col*(.20+.42*up)*(1.-.55*ribs)*(.78+.3*pf)*(1.+.7*vMood.z*(.4+.6*r))+vec3(.5,.22,.16)*sheen*.5; dark+=col*.22*smoothstep(.82,1.,r); }
 // lit through from below: the silk glows, more toward the rim, and the panels are deeper in colour beside the ribs
 float thin=(.46+.54*smoothstep(0.,.9,r))*(.62+.50*smoothstep(0.,.75,pf)); vec3 silk=mix(col,col*col*1.25,.45*(1.-pf)); vec3 side=normalize(vec3(0.,0.,0.)-vW*vec3(1.,0.,1.)+vec3(.01)); float toward=.5+.5*dot(normalize(n*vec3(1.,.25,1.)+vec3(.001)),side); thin*=mix(.55,1.35,toward)*(.80+.35*r); vec3 glow=silk*thin*(over?.60:.95);
 vec3 thread=mix(col*1.5+vec3(.10,.06,.03),vec3(.95,.62,.32),.35); glow=mix(glow,mix(glow*.34,thread*thin*.72,step(.5,fract(s*7.3))),pat*.48); glow*=1.-.58*ribs; glow*=1.-.5*(1.-smoothstep(.03,.10,r));
 glow+=vec3(1.,.55,.25)*pow(max(1.-clamp(dot(n,V),0.,1.),0.),3.)*.16;
 vec3 c=mix(dark,glow,lit); float bead=smoothstep(.93,.97,r)*pow(max(0.,.5+.5*cos(vQ.y*6.28318*40.)),8.)*clamp(.03/aa,0.,1.); c+=mix(vec3(.10,.13,.20),vec3(1.1,.85,.62),lit)*bead*.8;
 c+=her(vW,n)*mix(col,vec3(1.,.72,.58),.45)*.85; // her light on the silk she passes, and on the great canopy over the gate
 float alpha=mix(1.,uOut,vOut); gl_FragColor=vec4(airy(c,vW)*alpha,alpha); }`

// Parts of a person. Local origin is the hand on the handle. part: 0 coat, 1 head, 2 hair or hat, 3 leg, 4 the arm that holds, 5 scarf, 6 cello case, 7 the other arm
export function personGeometry(THREE, fine) {
  const pos = [], nor = [], tag = [], put = (g, part, soft) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); tag.push(part, soft ? soft(p.getX(i), p.getY(i), p.getZ(i)) : 0) } g.dispose() }
  const V = (x, y) => new THREE.Vector2(x, y), seg = fine ? 8 : 6
  const coat = new THREE.LatheGeometry([V(.30, -1.52), V(.235, -1.25), V(.165, -.98), V(.185, -.78), V(.17, -.68), V(.05, -.60)], seg); coat.scale(1, 1, .78); put(coat, 0, (x, y) => Math.max(0, (-.95 - y) / .57))
  const ball = (r, w, h) => new THREE.SphereGeometry(r, w, h); put(ball(.115, fine ? 7 : 5, fine ? 5 : 4).translate(0, -.45, .02), 1)
  const hair = ball(.135, fine ? 7 : 5, fine ? 5 : 4); hair.scale(1, 1, 1.05); hair.translate(0, -.43, -.035); put(hair, 2)
  for (const s of [-1, 1]) { const l = new THREE.CylinderGeometry(.062, .05, .62, fine ? 5 : 4, 1, true); l.translate(s * .095, -1.78, 0); put(l, 3, (x, y) => s * (-1.45 - y)) ; if (fine) { const b = new THREE.BoxGeometry(.09, .07, .22); b.translate(s * .095, -2.1, .05); put(b, 3, (x, y) => s * (-1.45 - y)) } }
  const arm = new THREE.CylinderGeometry(.045, .065, 1, fine ? 5 : 4, 1, true); arm.translate(0, -.5, 0); put(arm, 4, (x, y) => -y)
  if (fine) { const o = new THREE.CylinderGeometry(.058, .04, .55, 6); o.translate(0, -.27, 0); o.rotateZ(-.42); o.translate(-.17, -.70, 0); put(o, 7)
    const scarf = new THREE.PlaneGeometry(.13, .95, 1, 9); scarf.translate(0, -.475, 0); put(scarf, 5, (x, y) => -y / .95)
    const low = ball(.24, 7, 5); low.scale(1, 1.15, .5); low.translate(0, -1.28, -.27); put(low, 6); const high = ball(.17, 7, 4); high.scale(1, 1.25, .55); high.translate(0, -.95, -.27); put(high, 6); const neck = new THREE.CylinderGeometry(.05, .075, .5, 6); neck.translate(0, -.60, -.27); put(neck, 6) }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("aTag", new THREE.Float32BufferAttribute(tag, 2)); return g
}
export const PERSON_V = POSE + /* glsl */`attribute vec2 aTag; attribute vec2 aWho; uniform float uTime,uWalk; varying vec3 vN,vW; varying vec4 vMood,vLook; varying float vPart,vY,vWho;
void main(){ float hang=aMood.z,s=aMood.w,part=aTag.x,k=aTag.y; mat3 m=stand(aBody.xyz,aBody.w); vec3 p=position,n=normal; float lift=(1.-hang)*.80; vec3 side=vec3(.13,0.,-.02);
 if(part==4.){ vec3 from=vec3(0.,.02,0.),to=vec3(-.02,-.66+lift,0.)-side*-.0; p=vec3(p.x,0.,p.z)+mix(from,to+side*.6,k); }
 else { if(part==0.){ float th=atan(p.z,p.x),fold=sin(th*5.+s*20.); p.xz*=1.+k*(.16*fold+hang*.08); p+=vec3(sin(uTime*2.3+s*30.),.35*k*sin(th*2.+uTime*3.+s*9.),cos(uTime*1.9+s*17.))*k*k*.16*hang; }
  if(part==3.){ float sgn=sign(p.x),a=mix(sin(uWalk*6.+s*30.)*.42*aWho.y,(sin(uTime*1.7+s*30.+sgn)*.22+.12*sgn),hang)*mix(sgn,1.,hang*.6),q=-1.4-p.y; p.z+=sin(a)*q; p.y+=(1.-cos(a))*q; }
  if(part==5.){ float e=k; if(aWho.x<.5) p*=0.; else { float l=aWho.x>3.5?1.7:1.; p=vec3(p.x,-.56,.0)+vec3(-.35*e,mix(-.55*e,.10*e+.14*sin(e*6.-uTime*4.+s*20.)*e,hang),mix(.16,-.85*e+.12*cos(e*5.-uTime*3.3)*e,hang))*l; n=vec3(.3,.8,.3); } }
  if(part==6.&&(aWho.x<1.5||aWho.x>2.5)) p=vec3(0.,-.9,0.);
  if(part==2.&&s>.5){ p.y+=.0; p.xz*=1.12; }
  p+=side; p.y+=lift; }
 vec3 w=aHand.xyz+m*p*aHand.w; vN=m*n; vW=w; vMood=aMood; vLook=aLook; vPart=part; vY=position.y; vWho=aWho.x; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`
export const PERSON_F = NEAR + /* glsl */`varying vec3 vN,vW; varying vec4 vMood,vLook; varying float vPart,vY,vWho;
void main(){ float s=vMood.w,hang=vMood.z; vec3 n=normalize(vN),V=normalize(cameraPosition-vW); if(dot(n,V)<0.) n=-n; bool red=vWho>3.5;
 float w=fract(s*5.7); vec3 b=w<.25?vec3(.040,.050,.105):w<.45?vec3(.16,.045,.055):w<.65?vec3(.20,.125,.060):w<.82?vec3(.035,.090,.095):vec3(.15,.13,.125); b*=mix(.55,1.2,hang); if(vPart==1.) b=vec3(.42,.25,.17); if(vPart==2.) b=fract(s*3.3)>.5?vec3(.03,.018,.014):vec3(.016,.018,.03); if(vPart==3.) b=vec3(.014,.014,.024); if(vPart==5.) b=mix(vLook.rgb,vec3(.5,.3,.12),.3)*.8; if(vPart==6.) b=vec3(.055,.022,.016);
 if(red){ if(vPart==0.||vPart==4.||vPart==7.) b=vec3(.30,.25,.22); if(vPart==5.) b=vec3(.75,.03,.035); if(vPart==2.) b=vec3(.05,.022,.014); }
 float below=clamp(.45-.75*n.y,0.,1.),sky=clamp(.5+.5*n.y,0.,1.),rim=pow(max(1.-clamp(dot(n,V),0.,1.),0.),2.5);
 vec3 c=b*(vec3(.20,.26,.46)*sky*.9+vec3(1.,.56,.24)*(.16+below*mix(.35,1.25,hang)))*mix(1.,.42+1.0*clamp((-.55-vY)/1.1,0.,1.),hang); c+=mix(vec3(.05,.06,.10),vec3(.62,.30,.42),hang)*rim*.42; c+=her(vW,n)*b*1.1; gl_FragColor=vec4(airy(c,vW),1.); }`

export function dogGeometry(THREE) {
  const pos = [], nor = [], tag = [], put = (g, part, k) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); tag.push(part, k ? k(p.getX(i), p.getY(i), p.getZ(i)) : 0) } g.dispose() }
  const ball = (r, sx, sy, sz, x, y, z) => { const g = new THREE.SphereGeometry(r, 8, 6); g.scale(sx, sy, sz); return g.translate(x, y, z) }
  put(ball(.15, .85, .9, 2, 0, .36, 0), 0); put(ball(.10, 1, 1, 1.15, 0, .52, .33), 0); put(ball(.05, 1, .8, 1.5, 0, .49, .45), 0); for (const s of [-1, 1]) { put(ball(.05, .5, 1.3, .8, s * .085, .55, .29), 2)
    for (const z of [-.2, .2]) { const l = new THREE.CylinderGeometry(.03, .024, .34, 5); l.translate(s * .07, .17, z); put(l, 1, (x, y) => (z > 0 ? 1 : -1) * (.34 - y)) } }
  const tail = new THREE.CylinderGeometry(.012, .03, .3, 5); tail.rotateX(-.8); tail.translate(0, .52, -.38); put(tail, 0); const lead = new THREE.PlaneGeometry(.022, 1, 1, 8); lead.translate(0, .5, 0); put(lead, 3, (x, y) => y)
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("aTag", new THREE.Float32BufferAttribute(tag, 2)); return g
}
// A dog goes beside its person, and runs on in the air when there is no ground any more
export const DOG_V = POSE + /* glsl */`attribute vec2 aTag; uniform float uTime,uWalk; varying vec3 vN,vW; varying vec4 vMood,vLook; varying float vPart,vY,vWho;
void main(){ float hang=aMood.z,s=aMood.w,k=aTag.y; mat3 m=stand(normalize(aBody.xyz+vec3(.0,0.,.25*hang)),aBody.w); vec3 p=position; vec3 at=mix(vec3(-.75,-1.25,.35),vec3(-.95,-2.15,.35+.1*sin(uTime*1.3+s*9.)),hang); vPart=0.; 
 if(aTag.x==1.){ float a=sin(mix(uWalk*9.,uTime*7.,hang)+s*9.+sign(k)*1.3+sign(p.x)*.5)*mix(.5,.85,hang)*sign(k); p.z+=sin(a)*abs(k); p.y+=(1.-cos(a))*abs(k); }
 if(aTag.x==3.){ vec3 a=vec3(-.30,mix(-.42,-1.2,hang),.0),b=at+vec3(0.,.50,.24); p=mix(b,a,k)+vec3(p.x,-.12*sin(k*3.14159),0.); vPart=6.; } else p+=at;
 vec3 w=aHand.xyz+m*p*aHand.w; vN=m*normal; vW=w; vMood=aMood; vMood.w=aTag.x==2.?.9:.53; vLook=aLook; vY=0.; vWho=0.; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`
// What an umbrella keeps dry and dark under it
export const SHADE_V = POSE + /* glsl */`varying vec2 vQ; varying float vA; void main(){ vQ=position.xy; vec3 w=vec3(aHand.x+position.x*1.0*aHand.w,0.,aHand.z+.05+position.y*1.0*aHand.w); vA=1.-smoothstep(.0,1.,aMood.z); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`
export const SHADE_F = `varying vec2 vQ; varying float vA; void main(){ float d=dot(vQ,vQ); if(d>1.) discard; float a=(1.-d*d)*.72*vA; gl_FragColor=vec4(vec3(.002,.003,.008)*a,a); }`
