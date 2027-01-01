// One petal, some seventy times. It is a strip of cloth that is bent by one number: 0 it stands wrapped round the bud, 1 it lies open. The light in the heart goes through it.
export const NOISE = /* glsl */`
float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){return smoothstep(a,b,x);} float sq(float x){return x*x;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
`
/** How wide a petal is along its length (0..1): narrow where it grows, widest past the middle, and a fine point. */
const WIDTH = /* glsl */`float wide(float s){float e=clamp((s-.42)/.58,0.,1.);return (.26+.74*smoothstep(0.,.58,s))*pow(max(1.-pow(e,2.1),0.),.72);}`

// where: angle, length, half width, 0 white .. 1 outer blade.  bend: how far it opens at the root and at the tip, its turn in the opening 0..1, a number of its own.  root: radius, height, angles to the two petals that lie over it
export const PETAL_VERT = NOISE + WIDTH + /* glsl */`
attribute vec4 where,bend,root;
uniform float uLate,uOpen,uTime,uBreath,uGap,uSway,uShelf;
varying vec3 vP,vN,vT; varying vec2 vUV; varying vec4 vLie; varying vec3 vKind; varying float vK,vHigh;
float turn(float u,float k){ float shelf=step(1.5,where.w),outer=min(where.w,1.);
  float closed=mix(mix(1.25,.10,smoothstep(0.,.20,u)),-.30,smoothstep(.2,1.,u))-.085*(1.-outer)+uBreath*.035*sin(u*5.+where.x*2.);
  float far=u*u; float open=mix(bend.x,bend.y,smoothstep(0.,1.,u))+(.25+.75*outer*(1.-shelf))*.55*far*far;
  float kk=smoothstep(0.,1.,clamp(k*1.55-.55*u,0.,1.));
  open+=uLate*(.10*u+.05)*(1.-where.w)+uSway*(.055*sin(uTime*.55+bend.w*6.28-u*2.6)+.035*sin(uTime*.91+bend.w*17.-u*4.))*u;
  return mix(closed,open,kk)-.55*far*kk*(1.-kk);
}
void main(){
  float s=position.y,w=position.x,shelf=step(1.5,where.w),outer=min(where.w,1.);
  float k=clamp(uOpen*1.75-bend.z*.75,0.,1.); if(shelf>.5)k=1.;
  float L=where.y*(shelf>.5?uShelf:1.),r=root.x-.42*outer*(1.-shelf)*smoothstep(0.,1.,k),y=root.y,th=0.,du=s/12.;
  for(int i=0;i<12;i++){th=turn((float(i)+.5)*du,k);r+=sin(th)*du*L;y+=cos(th)*du*L;}
  th=turn(s,k);
  float kk=smoothstep(0.,1.,k),W=max(where.z*mix(mix(wide(s),.72*pow(max(1.-pow(s,5.),0.),.6),outer*(1.-shelf)),wide(s),kk),.004)*(shelf>.5?uShelf:1.),x=w*W;
  // across: a shallow channel, a lazy wave along the edge, and while it is closed one edge lies over the neighbour
  float wave=sin(s*9.+bend.w*40.+uTime*.35*uSway)*.5+sin(s*17.-bend.w*23.-uTime*.27*uSway)*.28,edge=w*w*w;
  float cup=mix(mix(-.42,.34,kk)*mix(1.,.6,outer),.05,shelf),lean=mix(.24,0.,kk)*(1.-shelf),plea=.075*(1.-kk)*outer*(1.-shelf)*(.6+.4*sin(s*6.+bend.w*9.))+.022*kk;
  float h=cup*w*w*W+.24*W*edge*wave*kk*smoothstep(.1,.5,s)+lean*x+plea*W*sin(w*7.5+bend.w*30.)-.05*W*kk*exp(-w*w*60.);
  float slope=2.*cup*w+.72*w*w*wave*kk*smoothstep(.1,.5,s)+lean+plea*7.5*cos(w*7.5+bend.w*30.)+6.*w*kk*.05*exp(-w*w*60.);
  vec2 n2=vec2(-cos(th),sin(th));
  float a=where.x; a+=(1.-kk)*(1.-shelf)*(sign(a)*uGap*outer*exp(-abs(a)/.30)*(.35+.65*smoothstep(.95,.35,s)) + .16*(s-.45));
  float wrap=(1.-kk)*(1.-shelf),ph=a+wrap*x/max(r,.7);
  vec3 A=vec3(sin(ph),0.,cos(ph)),S=vec3(cos(ph),0.,-sin(ph)),Y=vec3(0.,1.,0.);
  vec3 P=A*(r+h*n2.x)+Y*(y+h*n2.y)+S*x*(1.-wrap);
  vec3 N=A*n2.x+Y*n2.y; vN=normalize(N-S*slope); vT=normalize(A*sin(th)+Y*cos(th));
  vP=P; vUV=vec2(w,s); vLie=vec4(x-r*root.z,x-r*root.w,W,r); vKind=vec3(outer,bend.w,shelf); vK=kk;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); vHigh=gl_Position.y/gl_Position.w*.5+.5;
}`

export const PETAL_FRAG = NOISE + /* glsl */`
uniform vec3 uEye,uLampAt; uniform float uHeart,uInside,uLamp,uMoon,uPulse,uPulseGlow,uTime,uBloom,uHeartY;
varying vec3 vP,vN,vT; varying vec2 vUV; varying vec4 vLie; varying vec3 vKind; varying float vK,vHigh;
void main(){
  float w=vUV.x,s=vUV.y,aw=abs(w),outer=vKind.x,own=vKind.y;
  vec3 N=normalize(vN),T=normalize(vT),V=normalize(uEye-vP); float face=dot(N,V),inner=step(0.,face);
  // threads of the cloth: long fine lines, each fading out where it would be finer than a point of the picture
  float fw=max(fwidth(w),1e-4),c1=w*34.+own*90.,c2=w*90.+own*50.;
  float l1=vn(vec2(c1,s*5.+own*7.))-.5,l2=vn(vec2(c2,s*9.))-.5; l1*=1.-ss(.25,.9,fw*34.);l2*=1.-ss(.25,.9,fw*90.);
  float fold=sin(w*(7.+5.*own)+own*30.+1.4*vn(vec2(s*3.,own*9.)))*.5+sin(w*15.+own*11.+s*2.)*.25;
  float ribs=cos(w*18.85)*.5+.5; ribs*=ribs;
  vec3 side=normalize(cross(N,T)); vec3 n=normalize(N+side*(cos(w*(7.+5.*own)+own*30.)*.16*(1.-outer*.4)+(l1*.5+l2*.35)+outer*.42*sin(w*18.85)*(1.-ss(.5,1.3,fw*18.))));
  float rib=exp(-sq(w/.045))*(1.-ss(.75,1.,s)),thin=ss(.30,1.,aw),hem=ss(.80,1.,aw+.10*l1)*(.35+.65*vn(vec2(s*7.+own*30.,w*2.)));

  // the light in the heart
  vec3 to=vec3(0.,uHeartY,0.)-vP; float d=length(to); to/=d; float fall=1./(1.+sq(d/2.9)*(.6+.4*d/2.9)),ndl=dot(n,to);
  // soft shadows of the two petals that lie over this one
  float soft=.08+.42*s*vLie.z,sh1=ss(-soft,soft*.6,vLie.z*.95-abs(vLie.x)),sh2=ss(-soft,soft*.6,vLie.z*.95-abs(vLie.y));
  float reach=1.-ss(.70,1.02,s),shade=1.-(1.-(1.-.76*sh1)*(1.-.76*sh2))*reach*vK*mix(1.,.8,outer);
  float deep=ss(.0,.16,s);

  vec3 pearl=mix(vec3(.66,.86,.46),vec3(.92,.90,.86),ss(.05,.50,s)); pearl=mix(pearl,vec3(.98,.50,.66),ss(.45,1.,s)*(.30+.6*own));
  vec3 rose=mix(vec3(.50,.20,.20),vec3(.56,.24,.30),ss(.2,.8,s)); rose=mix(rose,vec3(.52,.34,.16),.55*ss(.35,.8,vn(vec2(w*2.+own*20.,s*4.))));
  vec3 skin=mix(pearl,rose,outer);
  vec3 near=vec3(1.,.80,.50),mid=vec3(1.,.90,.84),cold=vec3(.30,.40,1.); vec3 glow=mix(mix(near,mid,ss(1.,4.,d)),cold,ss(3.6,9.,d)*.85); glow=mix(glow,vec3(1.,.50,.46),outer*.70*(1.-ss(5.,11.,d)*.5));

  float on=.10+.90*sat(ndl*.75+.25),through=(.30+.70*thin)*(1.-.55*rib)*(1.+.9*l1+.6*l2);
  float lines=(1.+.80*l1+.75*l2)*(1.-.22*rib+.18*exp(-sq((aw-.09)/.05)));
  vec3 c=vec3(0.); vec3 ember=mix(vec3(1.),vec3(1.35,.62,.50),outer);
  c+=skin*ember*glow*uHeart*fall*mix(through*mix(.95,.55,outer),on*lines,inner)*shade*deep;
  c+=mix(vec3(.045,.05,.26),vec3(.10,.012,.05),outer)*uBloom*(1.-shade*.6)*(.5+.5*(1.-ss(3.,12.,d)))*lines*.30;                       // lit, or lit through
  c+=mix(vec3(1.,.90,.80),vec3(1.,.40,.34),outer)*glow*uHeart*fall*(.05+.22*hem)*thin*(.3+.7*shade);  // the thin edge drinks the light
  // silk: a long soft gleam across the threads
  vec3 H=normalize(to+V); float th=dot(T+n*l1*.25,H); c+=glow*uHeart*fall*pow(sat(1.-th*th),22.)*.20*inner*shade*mix(1.,.5,outer);
  // the night outside: blue from above, and the small lamp
  vec3 m=normalize(vec3(-.55,.75,.45)),no=inner>.5?n:-n; float moon=sat(dot(no,m)*.7+.3);
  c+=skin*vec3(.20,.34,.95)*uMoon*(moon*moon*(.6+.8*ribs*outer)*lines+.05);
  c+=vec3(.25,.40,1.)*uMoon*.22*pow(sat(1.-abs(face)),3.);
  vec3 la=uLampAt-vP; float ld=dot(la,la); c+=skin*vec3(1.,.56,.24)*uLamp*sat(dot(no,la/sqrt(ld))*.6+.4)/(1.+ld*3.);
  float front=ss(0.,1.5,vP.z);
  c+=mix(vec3(1.,.62,.48)*(.3+skin),vec3(1.,.62,.52)*.34,vKind.z)*uInside*(1.-vK*(1.-vKind.z))*outer*front*(.085*exp(-abs(vP.x)*1.1)+.24*exp(-abs(vP.x)*5.))*(.55+.45*ribs)*(1.-ss(4.5,8.5,vP.y)*.8);
  // before it opens: somebody is awake inside
  float shut=1.-vK; c+=mix(mix(vec3(1.,.66,.50),vec3(1.,.91,.72),exp(-sq((vP.y-5.)/2.4)))*uInside*(.75+.45*l1)*(.55+.45*ss(-.9,.6,w))*exp(-sq((vP.y-5.)/3.2))*1.5*mix(mix(.02,1.,front*exp(-sq(vP.x/.95))),1.,uBloom),vec3(.95,.25,.16)*uInside*.10*(pow(thin,3.)+.12*ss(-.2,.5,l1+l2))*(1.-ss(.55,.95,s)),outer)*shut;
  // while it is closed each blade sinks away under the next
  float by=front*exp(-abs(vP.x)*1.6); c*=mix(1.,mix(mix(.16,.85,by),1.,ss(-.95,-.1,w))*mix(.55,1.,1.-ss(.8,1.,w)),shut*outer);
  // a low note runs outward through the cloth
  c+=skin*glow*uPulseGlow*exp(-sq((d-uPulse)/1.1))*(.16+.5*sat(l1+.2))*shade*uHeart*fall*2.;
  // it is darker where our jellyfish swims
  c*=mix(1.,mix(.30,1.,ss(.10,.62,vHigh)),uBloom);
  gl_FragColor=vec4(c,1.);
}`

/** Strips of cloth as one drawing: those from `from` up to `to` of the list: {a, L, W, kind, from, to, turn, own, r, y}. */
export function petals(THREE, list, from, to, along = 34, across = 10) {
  const g = new THREE.InstancedBufferGeometry(), at = [], index = [], n = across + 1
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) at.push(i / across * 2 - 1, j / along, 0)
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) { const p = j * n + i; index.push(p, p + 1, p + n, p + 1, p + n + 1, p + n) }
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index)
  const round = x => Math.atan2(Math.sin(x), Math.cos(x)), where = [], bend = [], root = []
  list.forEach((p, i) => { if (i < from || i >= to) return; // the nearest petal further in, on either side: its shadow falls on this one
    let left = -9, right = 9; for (let j = i - 1; j >= Math.max(0, i - 14); j--) { const d = round(list[j].a - p.a); if (d < 0 && d > left) left = d; if (d >= 0 && d < right) right = d }
    where.push(round(p.a), p.L, p.W, p.kind); bend.push(p.from, p.to, p.turn, p.own); root.push(p.r, p.y, left, right) })
  for (const [name, a] of [["where", where], ["bend", bend], ["root", root]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(a), 4))
  g.instanceCount = to - from; return g
}
