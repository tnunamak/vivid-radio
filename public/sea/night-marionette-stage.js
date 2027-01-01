// What the hands play with: the round stage that is the moon, the dancer in the long red dress, the threads, and the dark blue air round them. The stage lies in the origin.
import {SUMS} from "./night-marionette-hands.js"
export const RADIUS = 1.75, LINES = 20

/** A net of nx by ny cells, several copies in one drawing: position is (0..1 along, 0..1 across, which copy). */
export function net(THREE, nx, ny, copies = 1, Kind = THREE.BufferGeometry) {
  const at = [], index = []
  for (let c = 0; c < copies; c++) { const first = at.length / 3; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) at.push(i / nx, j / ny, c)
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = first + i * (ny + 1) + j, b = a + ny + 1; index.push(a, b, a + 1, b, b + 1, a + 1) } }
  const g = new Kind(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(at), 3)); g.setIndex(index); return g
}

// The air is asked for by a direction, so that it stays where it is while the eye goes up and looks down.
export const SKY_VERT = /* glsl */`varying vec2 v; varying vec3 vRay;
void main(){ v=position.xy*.5+.5; vRay=transpose(mat3(viewMatrix))*vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.); gl_Position=vec4(position.xy,.9999,1.); }`
export const SKY_FRAG = SUMS + /* glsl */`uniform float uTime,uMoon,uWarm,uRose; uniform vec3 uRoseAt; varying vec2 v; varying vec3 vRay;
void main(){ vec3 d=normalize(vRay),w=vec3(0.,uTime*.006,uTime*.004);
  float big=n3(d*2.7+w+3.),m=.56*big+.29*n3(d*6.1-w*2.+9.)+.15*n3(d*13.3+w*3.);
  float bank=ss(.36,.70,m);
  vec3 c=mix(vec3(.0070,.0100,.0300),vec3(.0230,.0360,.0960),ss(-.80,.02,d.y))*(.58+.95*bank);
  // behind the dancer the lamp hangs in the haze
  vec3 a=normalize(vec3(0.,1.35,0.)-cameraPosition); c+=vec3(.060,.037,.034)*exp(-sq(distance(d,a)/.24))*uWarm*(.65+.7*m);
  // round the moon the air is blue, and high up, where the hands come from, the evening is rose
  vec3 o=normalize(-cameraPosition); float r=distance(d,o); c+=vec3(.022,.042,.110)*(exp(-sq(r/.30))*.75+.25*exp(-r*2.6))*uMoon*(.35+1.25*bank);
  c+=vec3(.130,.044,.062)*exp(-sq(distance(d,uRoseAt)/.30))*uRose*(.25+1.35*bank);
  c*=mix(.48,1.,ss(.04,.56,v.y));
  gl_FragColor=vec4(c+(h3(vec3(gl_FragCoord.xy,1.))-.5)*.0014,1.); }`

export const HALO_VERT = /* glsl */`uniform float uHaloSize; varying vec2 v; void main(){ v=position.xy; vec4 q=viewMatrix*vec4(0.,0.,0.,1.); q.xy+=position.xy*uHaloSize; gl_Position=projectionMatrix*q; }`
export const HALO_FRAG = SUMS + /* glsl */`uniform float uMoon; varying vec2 v; void main(){ float r=length(v),o=max(r-.20,0.); gl_FragColor=vec4(vec3(.50,.66,1.)*uMoon*(.20*exp(-o*26.)+.075*exp(-o*6.))*(1.-ss(.6,1.,r)),0.); }`

// The stage: pale stone with the seas of the moon on it from the first second. Under the lamp one sees a floor; from high above it is the full moon.
export const STAGE_VERT = /* glsl */`uniform float uStretch; varying vec3 vP,vQ;
void main(){ float a=position.y*6.2831853,r=min(position.x/.9,1.),low=step(.95,position.x); vec2 q=vec2(cos(a),sin(a))*r; vQ=vec3(q,low);
  vP=vec3(q.x*${RADIUS.toFixed(2)},-.11*low,q.y*${RADIUS.toFixed(2)}*uStretch); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const STAGE_FRAG = SUMS + /* glsl */`uniform vec3 uAt; uniform float uMoon,uWarm,uFlare; varying vec3 vP,vQ;
void main(){ vec2 q=vQ.xy; float r=length(q);
  float m1=n3(vec3(q*1.75+3.1,.5)),m2=n3(vec3(q*4.3+7.,2.5)),m3=n3(vec3(q*12.+1.,5.5));
  float sea=ss(.42,.64,m1*.70+m2*.30),stone=mix(1.,.50,sea)*(.88+.20*m3);
  vec2 d=vP.xz-uAt.xz; float under=exp(-dot(d,d)/(uFlare*uFlare*.80)),pool=exp(-r*r*1.7),lip=exp(-max(1.-r,0.)*42.);
  vec3 lamp1=vec3(1.,.68,.40)*.62*pool*(1.-.74*under)*uWarm+vec3(.020,.034,.088);
  vec3 floor1=vec3(.92,.85,.82)*stone*lamp1+vec3(.30,.20,.15)*lip*.30*uWarm;
  vec3 white=vec3(.86,.91,1.)*stone*.60*(1.-.52*under)*(.80+.20*sqrt(max(1.-r*r,0.)));
  vec3 c=mix(floor1,white,uMoon); c*=1.-.80*vQ.z; gl_FragColor=vec4(c,1.); }`

// The light that falls from above: a soft narrow cone, widest on the floor
export const CONE_VERT = /* glsl */`varying vec2 v; void main(){ v=vec2(position.x,position.y*.5+.5); gl_Position=projectionMatrix*viewMatrix*vec4(v.x*2.1,v.y*9.,0.,1.); }`
export const CONE_FRAG = SUMS + /* glsl */`uniform float uCone,uTime; varying vec2 v; void main(){ float w=mix(1.50,.20,v.y),e=v.x*2.1/w,m=n3(vec3(v.x*3.,v.y*7.-uTime*.05,uTime*.06)); gl_FragColor=vec4(vec3(1.,.70,.44)*uCone*exp(-e*e*2.1)*(.045+.045*v.y)*(.7+.6*m)*ss(0.,.05,v.y)*(1.-ss(.45,1.,v.y))*(1.-ss(.82,1.,abs(v.x))),0.); }`

// Light on the dancer: the lamp from above, a little blue from the night, and later the white ground that shines up
const LIGHT = /* glsl */`uniform float uMoon,uWarm;
vec3 lit(vec3 n){ float w=sat(dot(n,vec3(-.270,.885,.379))*.66+.34); vec3 c=vec3(1.,.77,.52)*1.20*w*w*uWarm+vec3(.10,.16,.36)*(.16+.16*n.y);
  return c+uMoon*(vec3(.92,.90,1.)*.78*sat(dot(n,vec3(-.348,.796,.495))*.62+.38)+vec3(.74,.84,1.)*.26*sat(.4-.6*n.y)); }
`
// The skirt hangs from the waist in folds and swings with its own weight. position.x from waist to hem, .y round
export const SKIRT_VERT = SUMS + /* glsl */`uniform vec3 uAt,uTwist,uSwing; uniform float uFlare,uFly,uTime,uLift; varying vec3 vP,vN; varying float vS,vFold;
float fold(float s,float a){ return (.58*cos(a*8.+.6*sin(a*3.))+.42*cos(a*13.+1.3+s*2.2)); }
vec3 skirt(float s,float t){ float a=t*6.2831853,pleat=fold(s,a),r=mix(.114,uFlare,pow(max(s,0.),mix(1.35,1.02,uFly)))*(1.+.15*pleat*s);
  float turn=mix(mix(uTwist.x,uTwist.y,ss(0.,.5,s)),uTwist.z,ss(.35,1.,s))+a,hem=mix(.035,.34,uFly);
  float y=mix(1.0,hem,pow(max(s,0.),mix(1.,1.25,uFly)))+uLift*(1.-s)+(.018+.060*uFly)*s*s*sin(a*3.+uTime*1.2);
  return vec3(cos(turn)*r,y,-sin(turn)*r)+uAt*vec3(1.,0.,1.)+uSwing*s*s; }
void main(){ float s=position.x,t=position.y; vec3 p=skirt(s,t),a=skirt(s,t+.003)-p,b=skirt(s+.015,t)-p,n=cross(b,a); vN=n/max(length(n),1e-9); vP=p; vS=s; vFold=.5+.5*fold(s,t*6.2831853); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const SKIRT_FRAG = SUMS + LIGHT + /* glsl */`varying vec3 vP,vN; varying float vS,vFold;
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vP); if(dot(N,V)<0.)N=-N; float f=sat(dot(N,V));
  float deep=mix(1.,.34+.66*ss(.10,.85,vFold),ss(.05,.5,vS)); vec3 red=mix(vec3(.66,.012,.026),vec3(.90,.030,.034),vFold);
  vec3 c=red*lit(N)*deep*(.80+.20*vS); c+=vec3(1.,.10,.07)*.10*sq(1.-f)*(uWarm+uMoon)*deep; c+=red*vec3(.9,.5,.4)*.10*ss(.93,1.,vS)*(uWarm+uMoon);
  gl_FragColor=vec4(c,1.); }`

// The body: five soft tubes, each along four points: trunk, neck and head, knot of hair, two arms. position: along, round, which tube
export const BODY_VERT = SUMS + /* glsl */`uniform vec3 uBone[20]; uniform vec3 uFront; varying vec3 vP,vN; varying vec3 vS;
float thick(float k,float s){
  if(k<.5)return mix(mix(.112,.080,ss(0.,.42,s)),mix(.116,.040,ss(.72,1.,s)),ss(.40,.74,s));
  if(k<1.5){float e=(s-.66)/.34;return max(sqrt(max(1.-e*e,0.))*.079,.035*(1.-ss(.45,.72,s)));}
  if(k<2.5)return sqrt(max(1.-sq(2.*s-1.),0.))*.052;
  return mix(.040,.020,s)*sqrt(max(1.-sq(max(s-.92,0.)/.08),0.)); }
void main(){ float s=position.x,m=1.-s,a=position.y*6.2831853,k=position.z; int i=int(k+.5)*4; vec3 A=uBone[i],B=uBone[i+1],C=uBone[i+2],D=uBone[i+3];
  vec3 p=A*m*m*m+B*3.*m*m*s+C*3.*m*s*s+D*s*s*s,T=(B-A)*m*m+(C-B)*2.*m*s+(D-C)*s*s; T/=max(length(T),1e-4);
  vec3 S=cross(T,uFront); S/=max(length(S),1e-3); vec3 F=cross(S,T),out1=S*cos(a)+F*sin(a)*(k<.5?.74:1.);
  p+=out1*thick(k,s); vN=normalize(S*cos(a)+F*sin(a)+T*1e-3); vP=p; vS=vec3(s,k,sin(a)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const BODY_FRAG = SUMS + LIGHT + /* glsl */`varying vec3 vP,vN; varying vec3 vS;
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vP); if(dot(N,V)<0.)N=-N; float s=vS.x,k=vS.y;
  vec3 skin=vec3(.74,.47,.37),hair=vec3(.040,.022,.030),red=vec3(.78,.018,.030),tone=skin;
  if(k<.5)tone=mix(red,skin,ss(.76,.79,s)); else if(k<1.5)tone=mix(skin,hair,max(ss(.84,.90,s),ss(.48,.54,s)*(1.-ss(.05,.30,vS.z)))); else if(k<2.5)tone=hair;
  vec3 c=tone*lit(N)*.86+vec3(.5,.24,.16)*.12*sq(1.-sat(dot(N,V)))*(uWarm+uMoon*.6); gl_FragColor=vec4(c,1.); }`

// The threads. what: where on the dancer, which fingertip, a number of its own, 0 or 1 of the two strands. uFall: seconds since the hands let go
export const LINE_VERT = SUMS + /* glsl */`attribute vec4 what; uniform vec3 uAnchor[5],uTip[10]; uniform float uTime,uFall,uPixel; varying float vA,vX,vOwn,vLate,vFat,vY;
vec3 way(float s){ vec3 A=uAnchor[int(what.x+.5)],B=uTip[int(what.y+.5)],p=mix(A,B,s); float h=what.z,g=h*6.2831853,bow=s*(1.-s);
  p.x+=.14*bow*sin(s*4.+uTime*.55+h*20.); p.z+=.10*bow*sin(s*3.-uTime*.45+h*30.); p+=vec3(cos(g),0.,sin(g))*(.012+.26*bow)*what.w;
  float t=max(uFall-h*1.5,0.),far1=ss(0.,5.5,t); p.y-=2.5*(t-(1.-exp(-t*.9))/.9);
  p.xz+=vec2(cos(g),sin(g))*(.9+2.6*fract(h*7.31))*far1; p.x+=.30*sin(s*8.+h*30.+uTime*.7)*ss(0.,2.5,t); p.z+=.24*sin(s*7.-h*40.+uTime*.6)*ss(0.,2.5,t); return p; }
void main(){ float s=position.x; vec3 p=way(s),q=way(s+.01),e=cameraPosition-p; float d=max(length(e),.01); vec3 S=cross(q-p,e); S/=max(length(S),1e-6);
  float real=.0075,w=max(real,uPixel*d*.62); vFat=mix(.42,1.,real/w); vA=s; vX=position.y*2.-1.; vOwn=what.z; vLate=max(uFall-what.z*1.5,0.); vY=p.y;
  gl_Position=projectionMatrix*viewMatrix*vec4(p+S*vX*w,1.); }`
export const LINE_FRAG = SUMS + /* glsl */`uniform float uClimb,uOn,uRun,uRunGlow; varying float vA,vX,vOwn,vLate,vFat,vY;
void main(){ float round1=sat(1.-vX*vX),on=1.-ss(uClimb-.14,uClimb+.01,vA);
  vec3 c=vec3(1.,.82,.60)*(.46*exp(-max(vY-1.2,0.)*.46)+.016)*(.7+.6*vOwn);
  c=mix(c,mix(vec3(.90,.92,1.),vec3(1.,.72,.62),vA)*(.60+.30*vOwn),on);
  c+=vec3(1.,.84,.64)*(exp(-sq((vA-uClimb)/.05))*1.5+exp(-sq((vA-uRun)/.055))*uRunGlow);
  float gap=mix(1.,ss(.25,.70,.5+.5*sin(vA*(36.+26.*vOwn)+vOwn*50.)),ss(.3,2.8,vLate)),low=mix(1.,ss(-1.2,1.0,vY),ss(0.,.6,vLate));
  gl_FragColor=vec4(c*(1.+.5*ss(.5,2.,vLate))*round1*gap*low*uOn*vFat,0.); }`
