// What the hands play with: the round stage that is the moon, the dancer in the long red dress, the threads, and the dark blue air round them. The stage lies in the origin.
import {SUMS as FEW} from "./night-marionette-hands.js"
const SUMS = FEW + /* glsl */`float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  float a=mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y);
  float b=mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.,1.,1.)),f.x),f.y);return mix(a,b,f.z);}
`
export const RADIUS = 1.75, LINES = 40

/** A net of nx by ny cells, several copies in one drawing, made in pieces: position is (0..1 along, 0..1 across, which copy). */
export function* net(THREE, nx, ny, copies = 1, Kind = THREE.BufferGeometry) {
  const each = (nx + 1) * (ny + 1), at = new Float32Array(each * copies * 3), index = new Uint16Array(nx * ny * 6 * copies); let p = 0, q = 0
  for (let c = 0; c < copies; c++) for (let i = 0; i <= nx; i++) { for (let j = 0; j <= ny; j++) { at[p++] = i / nx; at[p++] = j / ny; at[p++] = c; if (i < nx && j < ny) { const a = c * each + i * (ny + 1) + j, b = a + ny + 1; index[q++] = a; index[q++] = b; index[q++] = a + 1; index[q++] = b; index[q++] = b + 1; index[q++] = a + 1 } } if (i % 8 === 7) yield "a net" }
  const g = new Kind(); g.setAttribute("position", new THREE.BufferAttribute(at, 3)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g
}

// The air is asked for by a direction, so that it stays where it is while the eye goes up and looks down. s: the great picture's own flat measure, as its eye sees it.
export const SKY_VERT = /* glsl */`varying vec2 v; varying vec3 vRay;
void main(){ v=position.xy*.5+.5; vRay=transpose(mat3(viewMatrix))*vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.); gl_Position=vec4(position.xy,.9999,1.); }`
export const SKY_FRAG = SUMS + /* glsl */`uniform sampler2D uPuff; uniform float uTime,uMoon,uWarm,uRose; varying vec2 v; varying vec3 vRay;
void main(){ vec3 d=normalize(vRay); vec2 s=vec2(d.x,d.y*.4695-d.z*.8829)/(.35+abs(d.y*.8829+d.z*.4695)*.65);
  vec2 w=vec2(uTime*.0016,uTime*.0007); vec4 a=texture2D(uPuff,s*.55+w),b=texture2D(uPuff,s*1.55-w*1.6+.3+a.a*.06),e=texture2D(uPuff,s*3.9+w*2.+.7);
  float m=.42*a.a+.24*a.r+.22*b.r+.12*e.r,bank=ss(.36,.74,m);
  vec3 c=vec3(.0030,.0046,.0125)+vec3(.0060,.0092,.0235)*bank;
  // behind the dancer the lamp hangs in the haze, hardly seen
  vec3 o=normalize(vec3(0.,1.25,0.)-cameraPosition); c+=vec3(.036,.018,.013)*exp(-sq(distance(d,o)/.26))*uWarm*(.35+1.0*bank)*(1.-uMoon);
  c+=vec3(.007,.010,.026)*exp(-sq(distance(d,o)/.50))*(.5+bank)*(1.-uMoon);
  // round the moon the air is calm and blue; high up the evening is left in the undersides of the clouds
  float r=length(s*vec2(1.,.92)); c+=vec3(.012,.021,.048)*(.62*exp(-sq(r/.20))+.30*exp(-r*5.5))*uMoon*(.45+.9*bank);
  float high=ss(.10,.38,s.y),under=sat(.5+(a.r-texture2D(uPuff,s*.55+w+vec2(0.,-.035)).r)*2.6);
  c+=(vec3(.100,.030,.040)*under*under+vec3(.012,.014,.040))*ss(.44,.80,m)*high*uRose*.9;
  vec2 g=s*46.,cell=floor(g),f=fract(g)-.5; float h=h3(vec3(cell,3.)); vec2 at=vec2(h3(vec3(cell,7.)),h3(vec3(cell,11.)))*.6-.3; // a few stars
  c+=vec3(.72,.80,1.)*ss(.90,1.,h)*exp(-dot(f-at,f-at)*mix(260.,90.,h3(vec3(cell,5.))))*(.45+.25*sin(uTime*(.5+h3(vec3(cell,9.)))+h*40.))*(1.-.9*bank)*ss(-.10,.25,s.y)*(.35+.65*uMoon);
  c*=mix(.50,1.,ss(.04,.56,v.y)); gl_FragColor=vec4(c+(h3(vec3(gl_FragCoord.xy,1.))-.5)*.0012,1.); }`

// The light round the moon lies in the moon's own plane, so it is a ring for whoever looks down and a low shine for whoever stands before the stage.
export const HALO_VERT = /* glsl */`uniform float uStretch; varying vec2 v; void main(){ v=position.xy*3.4; gl_Position=projectionMatrix*viewMatrix*vec4(v.x*${RADIUS.toFixed(2)},-.14,v.y*${RADIUS.toFixed(2)}*uStretch,1.); }`
export const HALO_FRAG = SUMS + /* glsl */`uniform float uMoon; varying vec2 v; void main(){ float r=length(v),o=max(r-.985,0.); gl_FragColor=vec4((vec3(1.,.86,.66)*.20*exp(-o*17.)+vec3(.46,.50,.72)*.060*exp(-o*3.0))*uMoon*(1.-ss(2.2,3.35,r)),0.); }`

// The stage: pale stone with the seas of the moon on it from the first second. Under the lamp one sees a floor; from high above it is the full moon.
export const STAGE_VERT = /* glsl */`uniform float uStretch,uMoon; varying vec3 vP,vQ;
void main(){ float a=position.y*6.2831853,r=min(position.x/.9,1.),low=step(.95,position.x); vec2 q=vec2(cos(a),sin(a))*r; vQ=vec3(q,low);
  vP=vec3(q.x*${RADIUS.toFixed(2)},-.11*low*(1.-uMoon),q.y*${RADIUS.toFixed(2)}*uStretch); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const STAGE_FRAG = SUMS + /* glsl */`uniform sampler2D uPuff; uniform vec3 uAt; uniform float uMoon,uWarm,uFlare; varying vec3 vP,vQ;
void main(){ vec2 q=vQ.xy; float r=length(q),z=sqrt(max(1.-r*r,0.)); vec2 b=q*(1.+.22*r*r*r); // the land is drawn together towards the edge, as on a ball
  vec4 t=texture2D(uPuff,b*.55+.13),f=texture2D(uPuff,b*1.9+.4); float m1=n3(vec3(b*1.7+3.1,.5)),m2=n3(vec3(b*4.1+t.a*.8+7.,2.5)),m3=n3(vec3(b*15.+1.,5.5));
  float sea=ss(.38,.68,m1*.66+m2*.34),stone=mix(1.,.56,sea)*(.80+.20*m3+.16*(f.r-.5)*(1.-.6*sea));
  for(int i=0;i<7;i++){ float k=float(i); vec2 at=vec2(h3(vec3(k,1.,4.)),h3(vec3(k,8.,2.)))*1.7-.85; float R=.030+.045*h3(vec3(k,3.,9.)),l=length(b-at)/R; stone*=1.+.10*exp(-sq((l-1.)*2.6))-.10*(1.-ss(.2,1.1,l)); stone+=.09*exp(-l*.5)*(1.-sea); } // round old wounds, and the pale dust about them
  vec2 d=vP.xz-uAt.xz; float under=exp(-dot(d,d)/(uFlare*uFlare*.80)),pool=exp(-r*r*2.1),lip=exp(-max(1.-r,0.)*46.);
  vec3 lamp1=vec3(1.,.62,.33)*.50*pool*(1.-.80*under)*uWarm+vec3(.012,.022,.062);
  vec3 floor1=vec3(.92,.85,.82)*stone*lamp1+vec3(.34,.20,.13)*lip*.22*uWarm;
  vec3 white=mix(vec3(1.,.85,.62),vec3(.70,.72,.90),.45*sea+.30*(1.-z))*stone*.58*(.30+.70*sqrt(z))*(1.-.60*under)*(.84+.16*dot(q,vec2(-.5,.8)));
  vec3 c=mix(floor1,white,uMoon); c*=1.-.80*vQ.z*(1.-uMoon); gl_FragColor=vec4(c,1.); }`

// Light on the dancer: the lamp from above, a little blue from the night, and later the white ground that shines up and the rose of the hands
const LIGHT = /* glsl */`uniform float uMoon,uWarm;
vec3 lit(vec3 n){ float w=sat(dot(n,vec3(-.330,.840,.430))*.74+.26); vec3 c=vec3(1.,.72,.44)*1.25*w*w*uWarm+vec3(.06,.10,.26)*(.20+.16*n.y);
  return c+uMoon*(vec3(1.,.84,.74)*.80*sq(sat(dot(n,vec3(-.38,.72,.58))*.66+.34))+vec3(1.,.88,.72)*.22*sat(.35-.65*n.y)); }
`
// The skirt hangs from the waist in folds and swings with its own weight. position.x from waist to hem, .y round
export const SKIRT_VERT = SUMS + /* glsl */`uniform vec3 uAt,uTwist,uSwing; uniform float uFlare,uFly,uTime,uLift; varying vec3 vP,vN; varying float vS,vFold;
float fold(float s,float a){ float w=a+.35*sin(a*2.+.7)+.16*s*sin(a*3.+uTime*.5); return .46*cos(w*11.)+.30*cos(w*17.+1.3+s*1.6)+.24*cos(w*6.-.8*s+2.); }
vec3 skirt(float s,float t){ float a=t*6.2831853,pleat=fold(s,a),r=mix(.100,uFlare,pow(max(s,0.),mix(1.55,1.06,uFly)))*(1.+.17*pleat*s*(.6+.4*s));
  float turn=mix(mix(uTwist.x,uTwist.y,ss(0.,.5,s)),uTwist.z,ss(.35,1.,s))+a,hem=mix(.030,.36,uFly);
  float y=mix(1.0,hem,pow(max(s,0.),mix(1.,1.3,uFly)))+uLift*(1.-s)+(.014+.085*uFly)*s*s*sin(a*3.+uTime*1.1)+.05*uFly*s*s*s*sin(a*5.-uTime*1.5);
  return vec3(cos(turn)*r,y,-sin(turn)*r)+uAt*vec3(1.,0.,1.)+uSwing*s*s; }
void main(){ float s=position.x,t=position.y; vec3 o[3]; for(int i=0;i<3;i++) o[i]=skirt(s+(i==2?.015:0.),t+(i==1?.003:0.));
  vec3 p=o[0],n=cross(o[2]-p,o[1]-p); vN=n/max(length(n),1e-9); vP=p; vS=s; vFold=.5+.5*fold(s,t*6.2831853); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const SKIRT_FRAG = SUMS + LIGHT + /* glsl */`varying vec3 vP,vN; varying float vS,vFold;
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vP); float back=dot(N,V)<0.?1.:0.; if(back>.5)N=-N; float f=sat(dot(N,V)),deep=mix(1.,.10+.90*sq(ss(.05,.92,vFold)),ss(.03,.35,vS));
  vec3 l=lit(N),H=normalize(V+vec3(-.33,.84,.43)); float shine=pow(sat(dot(N,H)),14.),on=uWarm+uMoon;
  vec3 c=vec3(.400,.0060,.0160)*l*deep;                                              // silk, dark in its folds
  c+=vec3(.80,.050,.026)*(.04+.13*ss(.25,1.,vS))*sq(vFold)*on*(.35+.65*l.r);          // the light goes through where it is one fold thin
  c+=vec3(1.,.34,.20)*shine*.20*deep*on+vec3(1.,.24,.10)*.13*sq(1.-f)*on*(.3+.7*deep); // a shine along the folds, and a warm edge
  c+=vec3(1.,.40,.18)*.20*ss(.965,1.,vS)*on*(.3+.7*vFold); c*=1.-.72*back; gl_FragColor=vec4(c,1.); }`

// The body: five soft tubes, each along four points: trunk, neck and head, knot of hair, two arms. position: along, round, which tube
export const BODY_VERT = SUMS + /* glsl */`uniform vec3 uBone[20]; uniform vec3 uFront; varying vec3 vP,vN; varying vec3 vS;
float thick(float k,float s){
  if(k<.5)return mix(mix(.102,.074,ss(0.,.42,s)),mix(.108,.042,ss(.74,1.,s)),ss(.40,.74,s));
  if(k<1.5){float e=(s-.66)/.34;return max(sqrt(max(1.-e*e,0.))*mix(.046,.077,ss(.38,.80,s)),mix(.040,.026,ss(0.,.30,s))*(1.-ss(.45,.72,s)));}
  if(k<2.5)return sqrt(max(1.-sq(2.*s-1.),0.))*.060;
  return (mix(.046,.033,ss(0.,.55,s))-.016*ss(.55,.84,s)+.009*ss(.84,.91,s)*(1.-ss(.91,1.,s)))*sqrt(max(1.-sq(max(s-.90,0.)/.10),0.)); }
void main(){ float s=position.x,m=1.-s,a=position.y*6.2831853,k=position.z; int i=int(k+.5)*4; vec3 A=uBone[i],B=uBone[i+1],C=uBone[i+2],D=uBone[i+3];
  vec3 p=A*m*m*m+B*3.*m*m*s+C*3.*m*s*s+D*s*s*s,T=(B-A)*m*m+(C-B)*2.*m*s+(D-C)*s*s; T/=max(length(T),1e-4);
  vec3 S=cross(T,uFront); S/=max(length(S),1e-3); vec3 F=cross(S,T),out1=S*cos(a)+F*sin(a)*(k<.5?.74:1.);
  p+=out1*thick(k,s); vN=normalize(S*cos(a)+F*sin(a)+T*1e-3); vP=p; vS=vec3(s,k,sin(a)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const BODY_FRAG = SUMS + LIGHT + /* glsl */`varying vec3 vP,vN; varying vec3 vS;
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vP); float s=vS.x,k=vS.y,thin=sq(1.-sat(dot(N,V)));
  vec3 skin=vec3(.62,.36,.27),hair=vec3(.022,.012,.020),red=vec3(.40,.006,.016),tone=skin;
  if(k<.5)tone=mix(red,skin,ss(.76,.79,s)); else if(k<1.5)tone=mix(skin,hair,max(ss(.78,.84,s),ss(.44,.52,s)*(1.-ss(.20,.45,vS.z)))); else if(k<2.5)tone=hair;
  vec3 c=tone*lit(N)*.80+vec3(.70,.28,.14)*.16*thin*(uWarm+uMoon*.7); gl_FragColor=vec4(c,1.); }`

// The threads. what: where on the dancer, which fingertip, a number of its own, 0 to 3 of the strands. uFall: seconds since the hands let go: then each comes loose in its time, and sinks as one long shining line
export const LINE_VERT = SUMS + /* glsl */`attribute vec4 what; uniform vec3 uAnchor[5],uTip[10]; uniform float uTime,uFall,uPixel; varying float vA,vX,vOwn,vLate,vFat,vY,vMore;
vec3 way(float s){ vec3 A=uAnchor[int(what.x+.5)],B=uTip[int(what.y+.5)],p=mix(A,B,s); float h=what.z,g=h*6.2831853+what.w*1.7,bow=s*(1.-s);
  p.x+=.10*bow*sin(s*4.+uTime*.55+h*20.); p.z+=.10*bow*sin(s*3.-uTime*.45+h*30.); p+=vec3(cos(g),0.,sin(g))*.30*bow*step(.5,what.w);
  float t=max(uFall-h*1.3,0.),loose=ss(0.,4.6,t),own=fract(h*17.37+what.w*.31),side=(own-.5)*7.0; // from the fan into a slow rain: upright in the picture, each in its own place
  vec3 down=vec3(0.,-.4695,.8829),hang=vec3(side,2.0,.6)+vec3(0.,.4695,-.8829)*(s-.35)*(4.2+2.4*fract(h*9.1)); 
  p=mix(p,hang,loose); p+=down*(.95*(t-(1.-exp(-t*.9))/.9)*(.75+.6*fract(h*5.3))); float y=dot(p,-down); // all of them in one slow wind
  p.x+=(.34*sin(y*.75+p.x*.35+uTime*.42)+.13*sin(y*1.7-p.x*.5-uTime*.55))*ss(0.,2.4,t); return p; }
void main(){ float s=position.x; vec3 o[2]; for(int i=0;i<2;i++) o[i]=way(s+float(i)*.01); vec3 p=o[0],e=cameraPosition-p; float d=max(length(e),.01); vec3 S=cross(o[1]-p,e); S/=max(length(S),1e-6);
  float real=.0065,w=max(real,uPixel*d*.75); vFat=mix(.16,1.,real/w); vA=s; vX=position.y*2.-1.; vOwn=what.z; vLate=max(uFall-what.z*1.3,0.); vY=dot(p,vec3(0.,.4695,-.8829)); vMore=step(1.5,what.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(p+S*vX*w,1.); }`
export const LINE_FRAG = SUMS + /* glsl */`uniform float uClimb,uOn,uRun,uRunGlow,uMoon; varying float vA,vX,vOwn,vLate,vFat,vY,vMore;
void main(){ float round1=sat(1.-vX*vX),on=1.-ss(uClimb-.14,uClimb+.01,vA),late=ss(.2,1.6,vLate);
  vec3 c=vec3(1.,.74,.48)*(.42*exp(-max(vY-.6,0.)*.60)+.012)*(.55+.6*vOwn);
  c=mix(c,mix(vec3(1.,.90,.74),vec3(1.,.66,.46),vA)*(.46+.34*vOwn),on);
  c+=vec3(1.,.80,.56)*(exp(-sq((vA-uClimb)/.05))*1.9+exp(-sq((vA-uRun)/.055))*uRunGlow);
  float ends=mix(1.,ss(0.,.22,vA)*(1.-ss(.70,1.,vA)),late),low=mix(1.,ss(-4.6,-1.4,vY),late); c=mix(c,vec3(1.,.76,.50)*(.16+.80*sq(fract(vOwn*7.7)))*(.60+.40*sin(vA*7.-vLate*1.8+vOwn*40.)),late);
  gl_FragColor=vec4(c*round1*ends*low*uOn*vFat*mix(1.,uMoon,vMore),0.); }`
