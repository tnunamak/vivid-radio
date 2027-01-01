// The form of the white bird, in two shapes at once: lying down it is a land of soft hills, standing up it is a bird. Every feather, the back, the footprints and the person know both places.
export const NOISE = /* glsl */`
float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){return smoothstep(a,b,x);} float sq(float x){return x*x;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
`
export const HILLS = 6, SPINE = 14
const LAND = /* glsl */`
uniform vec4 uHill[${HILLS}]; uniform float uHigh[${HILLS}],uOpen,uTime,uLift,uWide;
// height of the hills, and how it leans: (height, d/dx, d/dz)
vec3 hills(vec2 p){ vec3 r=vec3(.05*sin(p.x*.9+p.y*.5),.045*cos(p.x*.9+p.y*.5),.025*cos(p.x*.9+p.y*.5));
  for(int i=0;i<${HILLS};i++){ vec4 h=uHill[i]; vec2 d=(p-h.xy)/h.zw; float e=uHigh[i]*exp(-dot(d,d)); r+=vec3(e,-2.*e*d/h.zw); } return r; }
vec3 upOf(vec3 h){ return normalize(vec3(-h.y,1.,-h.z)); }
`
const BACK = /* glsl */`
uniform vec4 uSpine[${SPINE}]; uniform float uLandZ[${SPINE}];
vec4 cat(vec4 a,vec4 b,vec4 c,vec4 d,float f){ return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f); }
void spine(float t,out vec4 c,out float z){ float k=clamp(t,0.,1.)*${SPINE - 1}.; int n=int(min(floor(k),${SPINE - 2}.)); float f=k-float(n); int a=n>0?n-1:0,d=n<${SPINE - 2}?n+2:${SPINE - 1};
  c=cat(uSpine[a],uSpine[n],uSpine[n+1],uSpine[d],f); z=mix(uLandZ[n],uLandZ[n+1],f); }
// a place on the back: g across (-1..1, all the way round), t from the tail to the beak
void back(vec2 g,out vec3 P,out vec3 N,out float o){
  vec4 c,c2; float z,z2; spine(g.y,c,z); spine(g.y+.004,c2,z2); vec3 T=c2.xyz-c.xyz; if(g.y>.995){spine(g.y-.004,c2,z2);T=c.xyz-c2.xyz;} T/=max(length(T),1e-5);
  vec3 X=normalize(cross(T,vec3(0.,.857,.515))),U=cross(X,T); float a=g.x*3.14159;
  vec3 O=X*sin(a)+U*cos(a),B=c.xyz+O*max(c.w,.004); float x=sign(g.x)*pow(abs(g.x),1.6)*20.; vec3 h=hills(vec2(x,z));
  float neck=ss(.40,.56,g.y),soon=.20*neck+.45*(1.-ss(.0,.10,g.y)),ax=mix(abs(g.x),.5,neck); o=ss(.45-.40*ax-soon*.9,1.80-.45*ax-soon,uOpen); P=mix(vec3(x,h.x-.03,z),B,o); N=normalize(mix(upOf(h),O,o)); }
`
export const BACK_VERT = NOISE + LAND + BACK + /* glsl */`
varying vec3 vP,vN; varying vec2 vG; varying float vO,vHigh;
void main(){ vG=position.xy; back(vG,vP,vN,vO); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); vHigh=gl_Position.y/gl_Position.w*.5+.5; }`

// who: side, kind, place along the arm, a number of its own.  lie: where it lies as snow x z, half width, length.  fly: half width, length, height over the arm, when it goes
export const FEATHER_VERT = NOISE + LAND + /* glsl */`
attribute vec4 who,lie,fly;
uniform vec3 uBone[4],uChord; uniform float uFlex,uSpread;
varying vec3 vP,vN,vD; varying vec2 vUV; varying vec4 vWho; varying float vO,vHigh;
void main(){
  float u=position.x,v=position.y,side=who.x,kind=who.y,s=who.z,own=who.w;
  float o=ss(fly.w,fly.w+1.35,uOpen);
  // as snow: laid down over the hill, its end towards us and a little higher than the next one
  float e=max(v-.45,0.)/.55,round=sqrt(max(1.-e*e,0.)); vec2 q=vec2(lie.x*uWide+u*lie.z*uWide*mix(.9,1.,v)*mix(1.,round,.96),lie.y+v*lie.w-.12*lie.w*u*u*v);
  vec3 h=hills(q),up=upOf(h); float rise=(.035+.08*uLift)*lie.w*v*v+.016*u*(.3+v)+.02-(kind>4.5?.5:0.); vec3 A=vec3(q.x,h.x,q.y)+up*rise,An=normalize(up+vec3(0.,0.,.05-.35*uLift)*v+vec3(-.05+u*.06,0.,0.));
  // as a wing: it grows from the arm, and the arm is one bent line
  float i=1.-s; vec3 R=i*i*i*uBone[0]+3.*i*i*s*uBone[1]+3.*i*s*s*uBone[2]+s*s*s*uBone[3],T=normalize(i*i*(uBone[1]-uBone[0])+2.*i*s*(uBone[2]-uBone[1])+s*s*(uBone[3]-uBone[2]));
  vec3 C=normalize(uChord-T*dot(uChord,T)),M=normalize(cross(C,T)); float beta=mix(1.85,.06,pow(s,1.1))*uSpread+.05*(own-.5);
  if(kind>4.5){ R=vec3(0.,.02,2.5); T=vec3(1.,0.,0.); C=normalize(vec3(0.,-.12,1.)); M=normalize(cross(C,T)); beta=1.5708-(s-.5)*1.15; }
  if(kind>5.5){ float z=mix(-1.7,2.75,s),k=z-.2,f=k<0.?.085:.057,r=1.-f*k*k,l=-1.7*f*k,a=fly.z; vec3 O=vec3(sin(a),cos(a),0.); R=vec3(0.,.16,z)+O*r; T=vec3(cos(a),-sin(a),0.); C=normalize(vec3(O.xy*l,1.)); M=normalize(cross(C,T)); beta=1.5708; }
  vec3 D=cos(beta)*T+sin(beta)*C,X=normalize(cross(M,D)); float e2=max(v-.5,0.)/.5,w=mix(.42,1.,ss(0.,.45,v))*pow(max(1.-pow(e2,2.1),0.),.68),L=fly.y,W=fly.x;
  float bend=(-.10+uFlex*s)*v*v*L+.02*L*sin(uTime*1.7+own*6.28+s*9.)*v*v*s;
  vec3 F=R+D*(v*L)+X*(u*W*w)+M*((kind>5.5?.02+.11*v*L:fly.z)+bend+.13*u*W-.10*W*u*u),Fn=normalize(M-D*(2.*bend/L)+X*(.20*u-.13));
  if(kind>5.5)Fn=normalize(M+X*.10*u+D*.10*v);
  if(kind!=5.){F.x*=side;Fn.x*=side;D.x*=side;}
  float arc=o*(1.-o); vec3 mid=vec3(side*1.6,2.0,-1.)*arc*(.6+.8*s);
  vP=mix(A,F,o)+mid; vN=normalize(mix(An,Fn,o)); vD=D; vUV=vec2(u,v); vWho=who; vO=o;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); vHigh=gl_Position.y/gl_Position.w*.5+.5;
}`

// snow that the wings lose, and in the quiet hour a few flakes.  what: across, height, along, a number of its own
export const SNOW_VERT = NOISE + /* glsl */`
attribute vec4 what; uniform float uFlown,uTime,uOpen,uLit,uTall,uPowder; varying float vA; varying float vWarm;
void main(){ float f=fract(what.z+uFlown*(.05+.03*what.w)),still=1.-uLit; vec3 a=vec3((what.x-.5)*9.,3.6-4.2*fract(what.y+uTime*.022*(.6+what.w)),mix(3.5,-9.,what.z)); a.x+=.25*sin(uTime*.4+what.w*40.);
  float side=what.x<.5?-1.:1.,r=fract(what.x*2.); vec3 b=vec3(side*(.9+5.6*r)+.5*sin(uTime*.5+what.w*30.)*f,-1.6+(1.+7.5*r*r)*what.y-3.2*f*f,-2.+15.*f);
  vec4 p=viewMatrix*vec4(mix(a,b,uLit),1.); gl_Position=projectionMatrix*p; float size=mix(.018,.030+.045*uPowder,uLit)*(.5+what.w); gl_PointSize=clamp(size*uTall*1.18/max(-p.z,.1),1.2,9.);
  vA=mix(.50*ss(0.,.1,fract(what.y+uTime*.022*(.6+what.w)))*step(what.w,.35),ss(0.,.12,f)*(1.-ss(.55,1.,f))*(.35+.65*uPowder),uLit)*ss(1.5,4.,-p.z); vWarm=uLit*ss(0.,5.,b.y); }`
// small birds far ahead.  what: place behind the first one, a number of its own
export const FLOCK_VERT = NOISE + /* glsl */`
attribute vec3 what; uniform float uTime,uFlock; uniform vec3 uFlockAt; varying float vA;
void main(){ float beat=sin(uTime*5.2+what.z*6.28+what.x),w=abs(position.x); vec3 P=uFlockAt+vec3(what.x*.62+.10*sin(uTime*.5+what.z*9.),-.10*what.y+.12*sin(uTime*.7+what.z*20.),.62*what.y); P+=.27*vec3(position.x*(1.-.22*abs(beat)),w*(.45*beat+.10)+position.y*.10,position.z*.5); vA=uFlock; gl_Position=projectionMatrix*viewMatrix*vec4(mix(uFlockAt,P,.2+.8*uFlock),1.); }`

// the way the person goes: across for every t
const PATH = /* glsl */`float way(float t){ float k=t*13.; return .15*sin(k*1.45-3.15)*(1.-smoothstep(2.6,5.4,k))*.8+.012; }`
export const PRINT_VERT = NOISE + LAND + BACK + PATH + /* glsl */`
attribute vec2 step2; uniform float uWalk; varying vec2 vUV; varying float vA,vO; varying vec3 vP;
void main(){ float t=step2.x,foot=step2.y; vec3 N,Q,M; float q; back(vec2(way(t+.004),t+.004),Q,M,q); back(vec2(way(t),t),vP,N,vO); vec3 F=normalize(Q-vP),X=normalize(cross(F,N)); vP+=N*.014+X*(foot*.042+position.x*.030)+F*position.y*.052; vUV=position.xy; vA=ss(0.,.002,uWalk-t); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); gl_Position.z-=.002*gl_Position.w; }`
export const MAN_VERT = NOISE + LAND + BACK + PATH + /* glsl */`
uniform float uWalk,uManSize; varying vec2 vUV; varying float vO;
void main(){ vec3 P,N; back(vec2(way(uWalk),uWalk),P,N,vO); vec4 p=viewMatrix*vec4(P+N*.01,1.); p.xy+=vec2(position.x*1.3,position.y*1.0+.96)*uManSize*.5; vUV=vec2(position.x*1.3,position.y+.96); gl_Position=projectionMatrix*p; gl_Position.z-=.004*gl_Position.w; }`
