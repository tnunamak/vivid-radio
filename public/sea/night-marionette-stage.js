// What the hands play with: the round stage that is the moon, the dancer in the long red dress, the threads, and the dark blue air round them. The stage lies in the origin.
import {SUMS as FEW} from "./night-marionette-hands.js"
import {HER} from "./night-her.js"
export const S = 2.2 // metres to one of the scene's own measures: the dancer is a little under four metres tall, her theatre some thirty-five across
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
export const SKY_FRAG = SUMS + /* glsl */`uniform sampler2D uPuff; uniform float uTime,uMoon,uWarm,uRose,uStretch,uOpen; varying vec2 v; varying vec3 vRay;
void main(){ vec3 d=normalize(vRay); vec3 cam=cameraPosition/2.2; vec2 s=vec2(d.x,d.y*.4695-d.z*.8829)/(.35+abs(d.y*.8829+d.z*.4695)*.65);
  vec2 w=vec2(uTime*.0016,uTime*.0007); vec4 a=texture2D(uPuff,s*.55+w),b=texture2D(uPuff,s*1.55-w*1.6+.3+a.a*.06),e=texture2D(uPuff,s*3.9+w*2.+.7);
  float m=.42*a.a+.24*a.r+.22*b.r+.12*e.r,bank=ss(.36,.74,m);
  vec3 c=vec3(.0022,.0045,.0115)+vec3(.0040,.0100,.0225)*bank;
  // behind the dancer the lamp hangs in the haze, hardly seen
  vec3 o=normalize(vec3(0.,1.25,0.)-cam); vec2 by=d.xy-o.xy; float beam=exp(-sq(by.x/(.050+.20*(1.-ss(-.26,.34,by.y)))));
  c+=(vec3(.026,.0175,.0105)*beam*ss(-.24,-.10,by.y)*(.70+.35*a.a)+vec3(.020,.0115,.0060)*exp(-sq(length(by)/.17)))*uWarm*(1.-uMoon);
  c+=vec3(.0020,.0085,.0200)*exp(-sq(distance(d,o)/.46))*(.15+1.5*bank)*(1.-uMoon);
  // round the moon the air is calm and blue; high up the evening is left in the undersides of the clouds
  float r=length(s*vec2(1.,.92)); c+=vec3(.012,.021,.048)*(.62*exp(-sq(r/.20))+.30*exp(-r*5.5))*uMoon*(.45+.9*bank);
  float high=ss(.10,.38,s.y),under=sat(.5+(a.r-texture2D(uPuff,s*.55+w+vec2(0.,-.035)).r)*2.6);
  c+=(vec3(.100,.030,.040)*under*under+vec3(.012,.014,.040))*ss(.44,.80,m)*high*uRose*.9;
  vec2 g=s*46.,cell=floor(g),f=fract(g)-.5; float h=h3(vec3(cell,3.)); vec2 at=vec2(h3(vec3(cell,7.)),h3(vec3(cell,11.)))*.6-.3; // a few stars
  c+=vec3(.72,.80,1.)*ss(.90,1.,h)*exp(-dot(f-at,f-at)*mix(260.,90.,h3(vec3(cell,5.))))*(.45+.25*sin(uTime*(.5+h3(vec3(cell,9.)))+h*40.))*(1.-.9*bank)*ss(-.10,.25,s.y)*(.35+.65*uMoon);
  // the light round the moon lies in the moon's own plane: a ring for whoever looks down, a low shine for whoever stands before the stage
  vec3 P=cam+d*cam.y/max(-d.y,.002); float ring=max(length(P.xz/vec2(1.,uStretch))/${RADIUS.toFixed(2)}-.985,0.); c+=(vec3(1.,.86,.66)*.20*exp(-ring*17.)+vec3(.46,.50,.72)*.060*exp(-ring*3.))*uMoon;
  c*=mix(.50,1.,ss(.04,.56,v.y)); gl_FragColor=vec4((c+(h3(vec3(gl_FragCoord.xy,1.))-.5)*.0012)*uOpen,uOpen); }`

// The stage: pale stone with the seas of the moon on it from the first second. Under the lamp one sees a floor; from high above it is the full moon.
export const STAGE_VERT = /* glsl */`uniform float uStretch,uMoon; varying vec3 vP,vQ;
void main(){ float a=position.y*6.2831853,r=min(position.x/.9,1.),low=step(.95,position.x); vec2 q=vec2(cos(a),sin(a))*r; vQ=vec3(q,low);
  vP=vec3(q.x*${RADIUS.toFixed(2)},-.11*low*(1.-uMoon),q.y*${RADIUS.toFixed(2)}*uStretch); gl_Position=projectionMatrix*viewMatrix*vec4(vP*2.2,1.); }`
export const STAGE_FRAG = SUMS + HER + /* glsl */`uniform sampler2D uPuff; uniform vec3 uAt; uniform float uMoon,uWarm,uFlare; varying vec3 vP,vQ;
void main(){ vec2 q=vQ.xy; float r=length(q),z=sqrt(max(1.-r*r,0.)); vec2 b=q*(1.+.22*r*r*r); // the land is drawn together towards the edge, as on a ball
  vec4 t=texture2D(uPuff,b*.55+.13),f=texture2D(uPuff,b*1.9+.4); float m1=n3(vec3(b*1.7+3.1,.5)),m2=n3(vec3(b*4.1+t.a*.8+7.,2.5)),m3=n3(vec3(b*15.+1.,5.5));
  float sea=ss(.38,.68,m1*.66+m2*.34),stone=mix(1.,.56,sea)*(.80+.20*m3+.16*(f.r-.5)*(1.-.6*sea));
  for(int i=0;i<7;i++){ float k=float(i); vec2 at=vec2(h3(vec3(k,1.,4.)),h3(vec3(k,8.,2.)))*1.7-.85; float R=.030+.045*h3(vec3(k,3.,9.)),l=length(b-at)/R; stone*=1.+.10*exp(-sq((l-1.)*2.6))-.10*(1.-ss(.2,1.1,l)); stone+=.09*exp(-l*.5)*(1.-sea); } // round old wounds, and the pale dust about them
  vec2 d=vP.xz-uAt.xz; float under=exp(-dot(d,d)/(uFlare*uFlare*.80)),pool=exp(-r*r*2.1),lip=exp(-max(1.-r,0.)*46.);
  vec3 lamp1=vec3(1.,.62,.33)*.50*pool*(1.-.80*under)*uWarm+vec3(.012,.022,.062);
  vec3 floor1=vec3(.92,.85,.82)*stone*lamp1+vec3(.34,.20,.13)*lip*.22*uWarm;
  vec3 white=mix(vec3(1.,.85,.62),vec3(.70,.72,.90),.45*sea+.30*(1.-z))*stone*.58*(.30+.70*sqrt(z))*(1.-.60*under)*(.84+.16*dot(q,vec2(-.5,.8)));
  vec3 c=mix(floor1,white,uMoon); c*=1.-.80*vQ.z*(1.-uMoon); c+=her(vP*2.2,vec3(0.,1.,0.))*.30*stone; gl_FragColor=vec4(c,1.); }`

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
  vec3 p=o[0],n=cross(o[2]-p,o[1]-p); vN=n/max(length(n),1e-9); vP=p; vS=s; vFold=.5+.5*fold(s,t*6.2831853); gl_Position=projectionMatrix*viewMatrix*vec4(p*2.2,1.); }`
export const SKIRT_FRAG = SUMS + HER + LIGHT + /* glsl */`varying vec3 vP,vN; varying float vS,vFold;
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition/2.2-vP); float back=dot(N,V)<0.?1.:0.; if(back>.5)N=-N; float f=sat(dot(N,V)),deep=mix(1.,.10+.90*sq(ss(.05,.92,vFold)),ss(.03,.35,vS));
  vec3 l=lit(N),H=normalize(V+vec3(-.33,.84,.43)); float shine=pow(sat(dot(N,H)),14.),on=uWarm+uMoon;
  vec3 c=vec3(.400,.0060,.0160)*l*deep;                                              // silk, dark in its folds
  c+=vec3(.80,.050,.026)*(.04+.13*ss(.25,1.,vS))*sq(vFold)*on*(.35+.65*l.r);          // the light goes through where it is one fold thin
  c+=vec3(1.,.34,.20)*shine*.20*deep*on+vec3(1.,.24,.10)*.13*sq(1.-f)*on*(.3+.7*deep); // a shine along the folds, and a warm edge
  c+=vec3(1.,.40,.18)*.20*ss(.965,1.,vS)*on*(.3+.7*vFold); c*=1.-.72*back; c+=her(vP*2.2,N)*vec3(.30,.02,.03); gl_FragColor=vec4(c,1.); }`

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
  p+=out1*thick(k,s); vN=normalize(S*cos(a)+F*sin(a)+T*1e-3); vP=p; vS=vec3(s,k,sin(a)); gl_Position=projectionMatrix*viewMatrix*vec4(p*2.2,1.); }`
export const BODY_FRAG = SUMS + HER + LIGHT + /* glsl */`varying vec3 vP,vN; varying vec3 vS;
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition/2.2-vP); float s=vS.x,k=vS.y,thin=sq(1.-sat(dot(N,V)));
  vec3 skin=vec3(.62,.36,.27),hair=vec3(.022,.012,.020),red=vec3(.40,.006,.016),tone=skin;
  if(k<.5)tone=mix(red,skin,ss(.76,.79,s)); else if(k<1.5)tone=mix(skin,hair,max(ss(.78,.84,s),ss(.44,.52,s)*(1.-ss(.20,.45,vS.z)))); else if(k<2.5)tone=hair;
  vec3 c=tone*lit(N)*.80+vec3(.70,.28,.14)*.16*thin*(uWarm+uMoon*.7)+her(vP*2.2,N)*tone*.7; gl_FragColor=vec4(c,1.); }`

// The threads. what: where on the dancer, which fingertip, a number of its own, 0 to 3 of the strands. uFall: seconds since the hands let go: then each comes loose in its time, and sinks as one long shining line
export const LINE_VERT = SUMS + /* glsl */`attribute vec4 what; uniform vec3 uAnchor[5],uTip[10]; uniform float uTime,uFall,uPixel; varying float vA,vX,vOwn,vLate,vFat,vY,vMore,vYw;
float after(){ return mod(what.y,5.)*.26+floor(what.y/5.)*.14+what.z*.25; } // one finger after the other
vec3 way(float s){ vec3 A=uAnchor[int(what.x+.5)],B=uTip[int(what.y+.5)],p=mix(A,B,s); float h=what.z,g=h*6.2831853+what.w*1.7,bow=s*(1.-s);
  p.x+=.22*bow*sin(s*4.+uTime*.55+h*20.); p.z+=.22*bow*sin(s*3.-uTime*.45+h*30.); p+=vec3(cos(g),0.,sin(g))*.66*bow*step(.5,what.w);
  float t=max(uFall-after(),0.),loose=ss(0.,4.6,t),own=fract(h*17.37+what.w*.31),side=(own-.5)*7.0; // from the fan into a slow rain: upright in the picture, each in its own place
  vec3 down=vec3(0.,-.4695,.8829),hang=vec3(side*2.2,4.4,1.32)+vec3(0.,.4695,-.8829)*(s-.35)*(9.24+5.28*fract(h*9.1)); 
  p=mix(p,hang,loose); p+=down*(2.09*(t-(1.-exp(-t*.9))/.9)*(.75+.6*fract(h*5.3))); float y=dot(p,-down)/2.2; // all of them in one slow wind
  p.x+=(.75*sin(y*.75+p.x*.16+uTime*.42)+.29*sin(y*1.7-p.x*.23-uTime*.55))*ss(0.,2.4,t); return p; }
void main(){ float s=position.x; vec3 o[2]; for(int i=0;i<2;i++) o[i]=way(s+float(i)*.01); vec3 p=o[0]*2.2,e=cameraPosition-p; float d=max(length(e),.01); vec3 S=cross(o[1]-o[0],e); S/=max(length(S),1e-6);
  float real=.0143,w=max(real,uPixel*d*.75); vFat=mix(.16,1.,real/w); vA=s; vX=position.y*2.-1.; vOwn=what.z; vLate=max(uFall-after(),0.); vY=dot(p,vec3(0.,.4695,-.8829))/2.2; vMore=step(1.5,what.w);
  vYw=p.y; gl_Position=projectionMatrix*viewMatrix*vec4(p+S*vX*w,1.); }`
export const LINE_FRAG = SUMS + /* glsl */`uniform float uClimb,uOn,uRun,uRunGlow,uMoon,uOwn,uShow; varying float vA,vX,vOwn,vLate,vFat,vY,vMore,vYw;
void main(){ float round1=sat(1.-vX*vX),on=1.-ss(uClimb-.14,uClimb+.01,vA),late=ss(.2,1.6,vLate);
  vec3 c=vec3(1.,.74,.48)*(.42*exp(-max(vY-.6,0.)*.60)+.012)*(.55+.6*vOwn);
  c=mix(c,mix(vec3(1.,.90,.74),vec3(1.,.66,.46),vA)*(.46+.34*vOwn),on);
  c+=vec3(1.,.80,.56)*(exp(-sq((vA-uClimb)/.05))*1.9+exp(-sq((vA-uRun)/.055))*uRunGlow);
  float ends=mix(1.,ss(0.,.22,vA)*(1.-ss(.70,1.,vA)),late),low=mix(1.,ss(-4.6,-1.4,vY),late); c=mix(c,vec3(1.,.76,.50)*(.16+.80*sq(fract(vOwn*7.7)))*(.60+.40*sin(vA*7.-vLate*1.8+vOwn*40.)),late);
  gl_FragColor=vec4(c*round1*ends*low*uOn*vFat*mix(1.,uMoon,vMore)*mix(1.,ss(21.,17.,vYw),(1.-uOwn)*(1.-uShow)),0.); } // before the moment the threads end in the dark over the roof, unseen from outside`

// The theatre she stands in, in metres: a small old house alone in the dark, its curtain drawn apart for whoever comes. The gate is the curtain's opening, 5.2 m across
// between the folds and 9 m high under the valance, its middle at [0, 5.5, 29.2]. What is only seen from outside (backdrop, floor, ground, footlamps) gives way as she
// comes in (uOwn), and the whole house thins into the dark as the eye climbs to the hands (uTheatre), then stands again, curtain open, on the way back.
export const THEATRE_VERT = /* glsl */`uniform float uTime; attribute float aKind; attribute vec2 aUV; varying vec3 vP,vN; varying vec2 vUV; varying float vKind;
void main(){ vec3 p=position; if(aKind>1.5&&aKind<3.5) p.z+=sin(uTime*.7+aUV.x*9.+aUV.y*2.)*.05*aUV.y; vP=p; vN=normal; vUV=aUV; vKind=aKind; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
export const THEATRE_FRAG = SUMS + HER + /* glsl */`uniform float uTime,uMoon,uWarm,uRose,uOwn,uTheatre,uGlow; varying vec3 vP,vN; varying vec2 vUV; varying float vKind;
void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 V=normalize(cameraPosition-vP); float fr=sat(dot(N,V));
  float lampRow=exp(-sq((vP.z-5.5)/3.5))*exp(-sq(vP.x/5.)); float opening=exp(-sq(length(vP.xy-vec2(0.,5.5))/7.));
  vec3 c; float a=uTheatre;
  if(vKind<.5){ float seam=.82+.18*sin(vUV.x*3.14)*sin(vUV.y*1.57); float band=.75+.25*ss(.0,.12,abs(fract(vUV.y/2.6)-.5)); // carved front: panels and bands, lit from the opening and the lanterns
    c=vec3(.030,.052,.070)*seam*band; c+=vec3(.30,.16,.06)*opening*.55*uWarm; c+=vec3(.20,.09,.03)*exp(-sq((abs(vP.x)-6.8)/2.2))*exp(-sq((vP.y-6.5)/3.))*uWarm;
    if(!gl_FrontFacing) c=vec3(.055,.030,.038)*seam*(.5+.8*opening*uWarm); }
  else if(vKind<1.5){ float row=.78+.22*sin(vUV.y*7.85); c=vec3(.020,.032,.052)*row; c+=vec3(.10,.05,.09)*uRose*sat(N.y)*.8+vec3(.05,.07,.12)*uMoon*sat(N.y); } // slate roof under the evening hands
  else if(vKind<3.5){ float fold=.5+.5*sin(vUV.x*22.+sin(vUV.y*3.)*1.2); float deep=.18+.82*fold*fold; // red velvet in heavy folds, gold at the hem, footlamps below
    c=vec3(.34,.012,.030)*deep*(.35+.85*uWarm)+vec3(.55,.05,.03)*pow(fold,6.)*.5*uWarm; c+=vec3(.45,.26,.07)*ss(.10,.02,vUV.y)*(.4+.6*fold); c+=vec3(.30,.13,.04)*ss(.55,.0,vUV.y)*uWarm; }
  else if(vKind<4.5){ float r=length(vUV); c=mix(vec3(.035,.040,.045),vec3(.10,.06,.035),ss(1.6,.2,abs(vP.x))*ss(30.,8.,vP.z)); a*=ss(1.,.82,r)*(1.-uOwn); } // the ground it stands on, fading at its edge
  else if(vKind<5.5){ float boards=.8+.2*sin(vP.x*6.28); c=mix(vec3(.075,.045,.030)*boards,vec3(.16,.020,.030),ss(2.9,2.4,abs(vP.x))); c+=vec3(.35,.18,.06)*lampRow*uWarm; a*=1.-uOwn; } // hall floor and carpet to the stage
  else if(vKind<6.5){ float arch=exp(-sq(length((vP.xy-vec2(0.,4.5))/vec2(6.,8.)))); c=vec3(.012,.020,.055)+vec3(.16,.07,.10)*arch*uWarm+vec3(.05,.08,.16)*arch*uMoon; a*=1.-uOwn; } // backdrop, seen through the curtain
  else if(vKind<7.5){ c=vec3(1.35,.72,.30)*uGlow; a*=mix(1.,1.-uOwn,step(vP.z,10.)); } // footlamps and the two lanterns by the opening
  else { float ring=exp(-sq((length(vUV)-.62)*7.)); float spokes=.75+.25*sin(atan(vUV.y,vUV.x+.001)*12.); c=vec3(.038,.058,.078)*spokes+vec3(.55,.30,.10)*ring*uWarm+vec3(.30,.14,.16)*uRose*.5; } // round gable and its lit medallion
  c+=her(vP,N)*mix(vec3(.05,.07,.09),vec3(.30,.03,.04),step(1.5,vKind)*step(vKind,3.5));
  c*= .55+.45*fr; if(a<.004) discard; gl_FragColor=vec4(c*a,a); }`

/** The theatre's shape, made in pieces. Kinds: 0 walls, 1 roof, 2 curtains, 3 valance, 4 ground, 5 floor, 6 backdrop, 7 lamps, 8 gable. */
export function* theatre(THREE) {
  const at = [], no = [], kind = [], uv = [], ix = []
  const quad = (a, b, c, d, k, uvs) => { const o = at.length / 3, e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l)
    for (const p of [a, b, c, d]) { at.push(...p); no.push(...n); kind.push(k) } uv.push(...(uvs ?? [a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]])); ix.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  const box = (x0, y0, z0, x1, y1, z1, k = 0) => { quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], k)
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], k, [z1, y0, z0, y0, z0, y1, z1, y1]); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], k, [z0, y0, z1, y0, z1, y1, z0, y1])
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], k, [x0, z1, x1, z1, x1, z0, x0, z0]); quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], k, [x0, z0, x1, z0, x1, z1, x0, z1]) }
  const F = 29.2, B = -6, W = 17.5, EAVE = 13, RIDGE = 18.5
  box(-W, -2.2, F - .8, -4.5, EAVE, F); box(4.5, -2.2, F - .8, W, EAVE, F); box(-4.5, 11.5, F - .8, 4.5, EAVE, F); box(-4.5, -2.2, F - .8, 4.5, .5, F); yield "the front"
  box(-W - .4, -2.2, F - .8, W + .4, -.8, F + .5); box(-W - .4, 12.6, F - .8, W + .4, 13.4, F + .6) // plinth and cornice
  for (const x of [-16.8, -12, -5.6, 5.6, 12, 16.8]) box(x - .6, -2.2, F, x + .6, EAVE, F + .7) // pilasters
  box(-W, -2.2, B, -W + .8, EAVE, F - .8); box(W - .8, -2.2, B, W, EAVE, F - .8); box(-W, -2.2, B, W, EAVE, B + .8); yield "the walls"
  quad([-W, EAVE, F], [0, RIDGE, F], [0, RIDGE, B], [-W, EAVE, B], 1, [0, 0, 1, 0, 1, 6, 0, 6]); quad([0, RIDGE, F], [W, EAVE, F], [W, EAVE, B], [0, RIDGE, B], 1, [0, 0, 1, 0, 1, 6, 0, 6])
  quad([-W, EAVE, B], [0, RIDGE, B], [W, EAVE, B], [W, EAVE, B], 0) // back gable, near enough a triangle
  { const n = 28; for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI, a1 = (i + 1) / n * Math.PI, p = a => [Math.cos(a) * 11, EAVE + Math.sin(a) * 5.5, F], q = a => [Math.cos(a) * 11, EAVE + Math.sin(a) * 5.5, F - .8]
      quad([0, EAVE, F], p(a1), p(a0), [0, EAVE, F], 8, [0, 0, Math.cos(a1), Math.sin(a1), Math.cos(a0), Math.sin(a0), 0, 0]); quad(p(a0), p(a1), q(a1), q(a0), 8, [Math.cos(a0), Math.sin(a0), Math.cos(a1), Math.sin(a1), Math.cos(a1), Math.sin(a1), Math.cos(a0), Math.sin(a0)]) } }
  yield "the roof and gable"
  const cloth = (x0, x1, y0, y1, k, scallop = 0) => { const nx = 40, ny = 16; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const pt = (u, v) => { const x = x0 + (x1 - x0) * u, fold = Math.sin(u * 44 + v * 2.2)
        return [x, y0 + (y1 - y0) * v - scallop * (1 - v) * (0.5 + 0.5 * Math.sin(u * 25)), F - .55 + fold * .38 * (0.35 + 0.65 * (1 - v)) + Math.abs(u - .5) * .5] }
      quad(pt(i / nx, j / ny), pt((i + 1) / nx, j / ny), pt((i + 1) / nx, (j + 1) / ny), pt(i / nx, (j + 1) / ny), k, [i / nx, j / ny, (i + 1) / nx, j / ny, (i + 1) / nx, (j + 1) / ny, i / nx, (j + 1) / ny]) } }
  cloth(-5.4, -2.6, .4, 11.6, 2); cloth(2.6, 5.4, .4, 11.6, 2); cloth(-5.4, 5.4, 9.9, 12.1, 3, .55); yield "the curtain"
  quad([-14, -2, B + .9], [14, -2, B + .9], [14, 16, B + .9], [-14, 16, B + .9], 6) // backdrop
  quad([-W + .8, -.08, F - .8], [W - .8, -.08, F - .8], [W - .8, -.08, B + .8], [-W + .8, -.08, B + .8], 5, [-W, F, W, F, W, B, -W, B]) // hall floor
  { const n = 40; for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, p = a => [Math.cos(a) * 17.5, -2.2, 11 + Math.sin(a) * 18]
      quad([0, -2.2, 11], p(a0), p(a1), [0, -2.2, 11], 4, [0, 0, Math.cos(a0), Math.sin(a0), Math.cos(a1), Math.sin(a1), 0, 0]) } }
  yield "the ground"
  const lamp = (x, y, z, r) => { const n = 10; for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2
      quad([x, y, z], [x + Math.cos(a0) * r, y + Math.sin(a0) * r, z], [x + Math.cos(a1) * r, y + Math.sin(a1) * r, z], [x, y, z], 7, [0, 0, 1, 0, 1, 1, 0, 1]) } }
  for (let i = 0; i < 9; i++) lamp(-3.6 + i * .9, .38, 5.5, .17) // footlamps at the foot of the stage
  lamp(-6.8, 6.5, F + .75, .34); lamp(6.8, 6.5, F + .75, .34); yield "the lamps"
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(no, 3))
  g.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1)); g.setAttribute("aUV", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g
}
