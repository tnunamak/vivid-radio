// The picture of the living metal: one sky, one pool that mirrors it, one skin that stands up into spires.
// Everything that shines is the same function sky(direction), so the fire on the horizon, in the pool and along every spire is one light; the lantern is the other.
export const SKY = `
uniform float uSun,uGlow,uT,uLamp; uniform vec3 uLampAt;
vec3 sky(vec3 d,float soft,float line){ // soft: how much of the sky one pixel sees, so a thin line on a curved mirror thins out and never glitters
 float y=abs(d.y),toward=-d.z/max(length(d.xz),1e-4),face=.5+.5*toward,az=.20+.80*face*face*face;
 vec3 c=mix(vec3(.0045,.0100,.040),vec3(.020,.050,.150),exp(-y*2.8));
 c=mix(c,vec3(.120,.058,.150),exp(-y*6.5)*(.25+.75*az)*.85);
 c+=vec3(.42,.135,.075)*exp(-y*15.)*az*uGlow;
 float w=line,wide=w+soft*.8;
 c+=vec3(1.45,.52,.150)*exp(-y/wide)*(w/wide)*az*uGlow;
 if(toward>0.){
  vec2 p=vec2(d.x/max(.2,-d.z),abs(d.y)); p.y-=.035*uSun-.05*(1.-uSun); float r=length(p),e=.002+soft;
  c+=vec3(7.,3.9,1.7)*(1.-smoothstep(.033-e,.036+e,r))*min(1.,uSun*2.)*min(1.,.04/(.04+soft));
  c+=(vec3(1.5,.58,.19)*exp(-r*11.)+vec3(.24,.075,.060)*exp(-r*4.2))*uSun;
 }
 return c;
}`
export const RINGS = `
uniform vec4 uRing[5]; // radius, strength
vec2 ringSlope(vec2 p){ float r=length(p)+1e-4,s=0.; for(int i=0;i<5;i++){ float x=r-uRing[i].x; if(uRing[i].y<.0005||abs(x)>7.) continue; s+=uRing[i].y*exp(-x*x*.16)*sin(x*1.9); } return p/r*s; }`
// The skin: each spire is a tower of its own that grows out of the pool, leans with the others over the lantern, and opens again.
export const SKIN_VS = flip => `
#define FLIP ${flip ? 1 : 0}
uniform float uLean,uFlare,uT; attribute vec4 aAt; attribute vec3 aHow; attribute vec2 aGrow; // angle, way out, height, thickness; seed, side, ring; how far it stands, the low note that runs through it
varying vec3 vW,vN,vEye; varying float vS,vWave,vTall;
${RINGS}
void main(){
 vec3 P[3]; float g=aGrow.x; vTall=aAt.z*g; vec2 C[2]; float turn=0.,lean=uLean*min(1.,aAt.z/(aAt.y*1.45)),flare=uFlare*min(1.,aAt.z/(aAt.y*1.2)); // the middle line: way out and height, here and a little higher
 for(int i=0;i<2;i++){ float s=position.y+(i==1?.02:0.),q=s*min(1.,g),q2=q*q; if(i==0) turn=aAt.x+aHow.y*q2*(.08+.30*lean)+.03*sin(uT*.5+aHow.x*9.)*q2;
  C[i]=vec2(aAt.y*(1.+.24*lean*sin(3.1416*min(q,1.))-.88*lean*q2*(1.4-.4*q))+flare*q2*q*(8.+aAt.y*.75)+aGrow.y*1.5*q2,vTall*s*(1.+.07*aGrow.y)*(1.-flare*.24*q2)); }
 vec2 up=C[1]-C[0]; up/=max(length(up),1e-4); vec3 o=vec3(sin(turn),0.,cos(turn)),e=vec3(o.z,0.,-o.x),b=o*up.y-vec3(0.,up.x,0.); b=normalize(mix(o,b,min(1.,C[0].y*.25)));
 for(int i=0;i<3;i++){ float s=position.y+(i==1?.012:0.),f=position.x+(i==2?.05:0.),k=clamp(1.-s,0.,1.),y=C[0].y+(i==1?vTall*.012:0.),rad=aAt.w*(.30+.70*sqrt(clamp(g,0.,1.)))*(pow(abs(k),mix(.95,.70,min(1.,g*2.)))*(.66+.30*k)+1.0*exp(-y*.45)*min(1.,g*6.)*k)*(1.+.16*aGrow.y*sin(s*9.-uT*2.));
  P[i]=o*C[0].x+vec3(0.,C[0].y,0.)+(i==1?(o*up.x+vec3(0.,up.y,0.))*vTall*.012:vec3(0.))+(e*sin(f)*(1.18+1.15*lean*sin(3.1416*min(1.,s*1.1)))+b*cos(f)*.80)*rad; }
 vec3 n=cross(P[2]-P[0],P[1]-P[0]); if(position.y>.985) n=vec3(0.,1.,0.)*(n.y<0.?-1.:1.)+n; vec3 w=P[0]; n/=max(length(n),1e-6); vec2 mid=vec2(sin(aAt.x),cos(aAt.x))*aAt.y; vS=position.y; vWave=aGrow.y;
 vec3 out1=vec3(sin(position.x),.0,cos(position.x)); vN=n; vW=w; vEye=cameraPosition;
#if FLIP
 vEye.y=-vEye.y; // the pool shows what an eye under the surface would see
 vec3 m=vec3(w.x,-w.y,w.z); float k=cameraPosition.y/(cameraPosition.y+max(0.,w.y)+.001); vec2 at=mix(cameraPosition.xz,m.xz,k),s=ringSlope(at)*.4; float far=(1.-k)*length(m-cameraPosition);
 m.y-=2.*s.y*far; m.x+=.5*s.x*far+.10*sin(w.y*1.3+uT)*min(1.,w.y*.2); w=m;
#endif
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
export const SKIN_FS = flip => `
#define FLIP ${flip ? 1 : 0}
varying vec3 vW,vN,vEye; varying float vS,vWave,vTall; uniform float uRun;
${SKY}
void main(){
 vec3 V=normalize(vEye-vW),N=normalize(vN); if(dot(N,V)<0.) N=-N; float nv=max(dot(N,V),0.); vec3 R=reflect(-V,N);
 float soft=min(.5,fwidth(R.y))+.02,edge=1.-nv,e2=edge*edge; vec3 c=sky(R,soft,.030)*(.50+.50*e2*edge);
 c*=mix(.30,1.,smoothstep(-.10-soft,.02,R.y)); // below, it sees the dark pool
 c+=vec3(.95,.31,.14)*e2*e2*(.25+.75*uSun)*max(0.,.25-V.z*-.75)*(.35+.65*vS); // the sunset round its edge
 float run=vS-uRun; c+=vec3(1.4,.55,.24)*exp(-run*run*40.)*(.10+e2)*(.25+vWave)*uSun;
 vec3 to=uLampAt-vW; float l=length(to); to/=max(l,.01); float face=max(dot(N,to),0.),spark=max(dot(R,to),0.); spark*=spark; spark*=spark; spark*=spark;
 c+=vec3(1.,.50,.17)*uLamp*(face*.55+spark*spark*2.2+spark*.7)*9./(7.+l*l*.16);
 float d=length(vW-vEye); c=mix(c,vec3(.085,.040,.085)*(.35+.65*uSun),(1.-exp(-d*.0024))*(1.-.6*vS));
 float alpha=smoothstep(.02,.30,vW.y)*smoothstep(.0,.25,vTall); if(alpha<.03) discard; // what lies flat is the pool itself
#if FLIP
 c*=.52*exp(-vW.y*.022);
#endif
 gl_FragColor=vec4(c,alpha);
}`
export const POOL_VS = `varying vec3 vD; void main(){ vec2 q=(position.xy+projectionMatrix[2].xy)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]); vD=transpose(mat3(viewMatrix))*vec3(q,-1.); gl_Position=vec4(position.xy,1.,1.); }`
export const POOL_FS = `
varying vec3 vD; uniform float uSeed;
${SKY}
${RINGS}
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
void main(){
 vec3 d=normalize(vD),r=d; float px=fwidth(d.y),soft=px*.5,dim=1.;
 if(d.y<0.){
  float t=cameraPosition.y/max(1e-4,-d.y); vec2 p=cameraPosition.xz+d.xz*t; float near=1./(1.+t*.012);
  vec2 s=ringSlope(p)*near+vec2(0.,.0026*sin(p.y*.33+uT*.5+.8*sin(p.x*.11+uT*.17)))*near;
  r=normalize(vec3(d.x-.6*s.x,max(.0004,-d.y+2.*dot(s,normalize(d.xz+1e-5))),d.z)); soft+=.004; dim=(.34+.66*pow(max(1.-min(1.,-d.y),0.),5.))*.90;
 }
 vec3 c=sky(r,soft,.012); float a=atan(d.x,-d.z),y=abs(r.y);
 float bank=vn(vec2(a*3.+uT*.006,y*26.))*.6+vn(vec2(a*8.-uT*.01,y*60.))*.4; c*=.80+.55*smoothstep(.35,.75,bank)*exp(-y*3.); // long thin clouds
 if(d.y>.16){ vec2 g=vec2(a,asin(d.y))*46.,i=floor(g),f=fract(g),k=vec2(hash(i),hash(i+9.7)); c+=vec3(.30,.36,.46)*(1.-smoothstep(.02,.07,length(f-mix(vec2(.2),vec2(.8),k))))*step(.94,k.x)*k.y*smoothstep(.16,.5,d.y); }
 if(y<.03){ float land=.0060+.0040*sin(a*7.+1.)+.0024*sin(a*19.+uSeed)+.0010*sin(a*53.); c=mix(c*.25+vec3(.030,.014,.026),c,smoothstep(land-px,land+px,y)); } // the far shore
 gl_FragColor=vec4(c*dim,1.);
}`
// The jetty, and who stands at its end; drawn once more upside down for the pool.
export const SOLID_VS = `attribute vec2 aKind; varying vec3 vW,vN; varying vec2 vK; uniform float uT; void main(){ vec3 p=position; p.x+=aKind.y*.16*sin(uT*.9+p.y*1.4); p.z+=aKind.y*.10*sin(uT*.7); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vK=aKind; gl_Position=projectionMatrix*viewMatrix*w; }`
export const SOLID_FS = `varying vec3 vW,vN; varying vec2 vK;
${SKY}
void main(){ vec3 n=normalize(vN),V=normalize(cameraPosition-vW); bool under=vW.y<0.; if(under){ n.y=-n.y; } vec3 w=vec3(vW.x,abs(vW.y),vW.z),to=uLampAt-w; float l=length(to); to/=max(l,.01);
 vec3 base=vK.x>1.5?vec3(.30,.035,.030):vK.x>.5?vec3(.30,.16,.10):vec3(.040,.030,.034); float rim=1.-abs(dot(n,V)); rim*=rim;
 vec3 c=base*(vec3(.05,.07,.15)*(.6+.4*n.y)+vec3(2.6,1.25,.42)*uLamp*max(.15+.85*dot(n,to),0.)/(1.+l*l*.30))+vec3(.55,.19,.13)*rim*max(n.y*.5+.5,0.)*.30*exp(-l*.11);
 if(vK.x<-.5) c=vec3(4.2,2.3,.85)*uLamp; gl_FragColor=vec4(c*(under?.5:1.),1.); }`
export const LAMP_VS = `attribute float aUp; varying vec2 v; varying float vUp; uniform vec3 uLampAt; void main(){ v=position.xy; vUp=aUp; vec3 p=uLampAt; p.y*=aUp; vec4 q=viewMatrix*vec4(p,1.); float far=max(1.,-q.z/46.); q.xy+=position.xy*vec2(aUp>0.?4.2:2.2,aUp>0.?4.2:8.)*mix(1.,far,.72); gl_Position=projectionMatrix*q; }`
export const LAMP_FS = `varying vec2 v; varying float vUp; uniform float uLamp;
void main(){ float r=length(v),k=max(1.-r,0.); vec3 c=vec3(1.,.52,.18)*(k*k*k*.38+exp(-r*r*70.)*1.1); gl_FragColor=vec4(c*uLamp*(vUp>0.?1.:.20),1.); }`
