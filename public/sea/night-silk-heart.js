// What stands in the middle of the flower: golden threads with glowing heads, the white star over them, the dust that goes up; and the small person with the lamp.
import {NOISE} from "./night-silk-petals.js"

// what: angle, lean from the middle, length, a number of its own.  position.x: side, .y: along
export const THREAD_VERT = NOISE + /* glsl */`
attribute vec4 what; uniform float uRise,uTime,uSway,uPixel; uniform vec3 uEye; varying float vS,vOwn,vX,vFat; varying vec3 vP;
vec3 way(float s){ float lean=what.y*mix(.12,1.,uRise),L=what.z*(.35+.65*uRise),a=what.x+.25*s*(what.w-.5)+uSway*.05*sin(uTime*.7+what.w*30.)*s;
  float th=lean*(1.35-.75*s)+uSway*.05*sin(uTime*.6+what.w*12.-s*2.)*s; float r=.28+.55*fract(what.w*7.3)+L*s*sin(th),y=.9+L*s*cos(th); return vec3(sin(a)*r,y,cos(a)*r); }
void main(){ float s=position.y; vec3 p=way(s),q=way(s+.03),v=normalize(uEye-p),side=normalize(cross(q-p,v)); float far=length(uEye-p),thin=mix(.022,.013,s),w=max(thin,uPixel*far*.55); vFat=thin/w;
  vS=s;vOwn=what.w;vX=position.x;vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p+side*position.x*w,1.); }`
export const THREAD_FRAG = NOISE + /* glsl */`uniform float uGold,uHeart; varying float vS,vOwn,vX,vFat; varying vec3 vP;
void main(){ float round1=sqrt(max(1.-vX*vX,0.)); vec3 c=mix(vec3(.80,.86,.42),vec3(1.,.66,.20),ss(.0,.6,vS))*(.16+.55*vS*vS)*(.35+.65*round1)*(.6+.8*vOwn); gl_FragColor=vec4(c*uGold*mix(.55,1.,vFat),1.); }`

export const HEAD_VERT = NOISE + /* glsl */`attribute vec4 what; uniform float uRise,uTime,uSway,uPixel; uniform vec3 uEye; varying vec2 v; varying float vOwn;
${/vec3 way[\s\S]*?return vec3\(sin\(a\)\*r,y,cos\(a\)\*r\); }/.exec(THREAD_VERT)[0]}
void main(){ vec3 p=way(1.); vec4 q=viewMatrix*vec4(p,1.); float t=what.w*40.; vec2 d=position.xy*vec2(.040,.088); d=mat2(cos(t),sin(t),-sin(t),cos(t))*d; q.xy+=d*mix(.5,1.15,fract(what.w*13.)); v=position.xy; vOwn=what.w; gl_Position=projectionMatrix*q; }`
export const HEAD_FRAG = NOISE + /* glsl */`uniform float uGold,uTwinkle,uTime; varying vec2 v; varying float vOwn;
void main(){ float r=dot(v,v); if(r>1.)discard; float z=sqrt(1.-r); vec3 c=mix(vec3(.95,.42,.07),vec3(1.,.80,.38),z*sat(.6+.5*v.y))*(.75+1.15*z*z); c*=.7+.6*vOwn+uTwinkle*step(.72,fract(vOwn*9.))*.8; gl_FragColor=vec4(c*uGold,1.); }`

// The star: a stem and fifteen thin rays. position.x side, .y along, .z which (0 the stem)
export const STAR_VERT = NOISE + /* glsl */`uniform float uRise,uTime,uSway,uPixel; uniform vec3 uEye; varying float vS,vX,vRay;
vec3 stem(float s){ float b=.10*sin(uTime*.4)*uSway; return vec3((.10+b)*s*s*2.,.9+5.0*s*(.3+.7*uRise),.55*s*s); }
vec3 way(float s){ if(position.z<.5)return stem(s); float a=position.z*6.2831853/15.,o=uRise; vec3 d=vec3(sin(a),0.,cos(a)); float l=.98*s*o; return stem(1.)+d*l*(1.-.15*s)+vec3(0.,.95*s*(1.-.8*s)+.30*(1.-o)*s,0.)+d*.05*sin(uTime*.8+a*3.)*s*uSway; }
void main(){ float s=position.y; vec3 p=way(s),q=way(s+.02),v=normalize(uEye-p),side=normalize(cross(q-p,v)); float w=position.z<.5?.055:mix(.040,.020,s); w=max(w,uPixel*length(uEye-p)*.6); vS=s;vX=position.x;vRay=position.z; gl_Position=projectionMatrix*viewMatrix*vec4(p+side*position.x*w,1.); }`
export const STAR_FRAG = NOISE + /* glsl */`uniform float uStar; varying float vS,vX,vRay; void main(){ float z=sqrt(max(1.-vX*vX,0.)); vec3 c=vRay<.5?mix(vec3(.42,.60,.30),vec3(.9,.95,.8),vS)*.55:mix(vec3(1.,.97,.84),vec3(.92,.97,1.),vS)*1.5; gl_FragColor=vec4(c*(.35+.65*z)*uStar,1.); }`

export const DUST_VERT = NOISE + /* glsl */`attribute vec4 what; uniform float uTime,uDust,uTall; uniform vec3 uEye; varying float vA;
void main(){ float l=fract(what.w+uTime*(.035+.03*what.z)),a=what.x*6.2831853+l*1.5+.4*sin(uTime*.3+what.w*20.),r=.5+2.6*what.y+l*3.2*what.z; vec3 p=vec3(sin(a)*r,3.2+l*7.5*(.5+what.y),cos(a)*r+l*l*4.); p+=.25*sin(vec3(uTime*.5)+what.xyz*30.);
  vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; float size=(.035+.05*what.y*what.y)*projectionMatrix[1][1]*.5*uTall/max(-q.z,.5); gl_PointSize=clamp(size*2.2,1.6,uTall*.02); vA=uDust*ss(0.,.12,l)*(1.-ss(.6,1.,l))*ss(1.5,4.,-q.z)*(.5+.5*sin(uTime*1.3+what.w*50.)); }`
export const DUST_FRAG = NOISE + /* glsl */`varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.,g=exp(-r*r*4.)*(1.-ss(.7,1.,r)); gl_FragColor=vec4(vec3(1.,.66,.26)*g*vA*.9,0.); }`

export const HALO_VERT = /* glsl */`uniform vec3 uHaloAt; uniform float uHaloSize; varying vec2 v; void main(){ v=position.xy; vec4 q=viewMatrix*vec4(uHaloAt,1.); q.xy+=position.xy*uHaloSize; gl_Position=projectionMatrix*q; }`
export const HALO_FRAG = NOISE + /* glsl */`uniform float uHalo; varying vec2 v; void main(){ float r=length(v); gl_FragColor=vec4(vec3(1.,.74,.42)*uHalo*(exp(-r*r*9.)*.5+exp(-r*3.5)*.25)*(1.-ss(.6,1.,r)),0.); }`

export const AIR_VERT = "varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,.9999,1.); }"
export const AIR_FRAG = NOISE + /* glsl */`uniform float uBloom,uTime,uAspect; varying vec2 v; void main(){ vec2 p=(v-vec2(.5,.66))*vec2(uAspect,1.); float r=length(p); float m=vn(p*3.+vec2(0.,-uTime*.02))*.6+vn(p*7.+uTime*.015)*.4; vec3 c=mix(vec3(.002,.003,.012),vec3(.004,.006,.026),m); c+=vec3(.030,.022,.070)*exp(-r*r*4.)*uBloom*(.3+m); c*=mix(1.,.12+.88*ss(.25,.75,v.y),uBloom); gl_FragColor=vec4(c,1.); }`

// A small person in a long coat who holds up a lamp. uGone 0..1: how small
export const MAN_VERT = /* glsl */`uniform vec3 uManAt; uniform float uManSize; varying vec2 v; void main(){ v=position.xy; vec4 q=viewMatrix*vec4(uManAt,1.); q.xy+=vec2(position.x*.9,position.y+1.)*uManSize*.5; gl_Position=projectionMatrix*q; }`
export const MAN_FRAG = NOISE + /* glsl */`uniform float uLamp,uBloom,uTime; varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b,float r,float R){vec2 d=b-a;float h=sat(dot(p-a,d)/dot(d,d));return length(p-a-d*h)-mix(r,R,h);}
void main(){ vec2 p=v; float step1=sin(uTime*1.7)*.03;
  float d=seg(p,vec2(0.,.38),vec2(step1*.4,-.78),.13,.27); d=max(d,-.97-p.y); d=min(d,length((p-vec2(.01,.66))*vec2(1.,.9))-.135); d=min(d,seg(p,vec2(.05,.34),vec2(.40,.26),.06,.045)); d=min(d,seg(p,vec2(-.09,-.7),vec2(-.10,-.95),.06,.07)); d=min(d,seg(p,vec2(.10,-.7),vec2(.12,-.95),.06,.07));
  float e=max(fwidth(p.y),.01),body=1.-ss(-e,e,d); vec2 l=p-vec2(.46,.06); float lamp=exp(-dot(l,l)*90.)*2.4+exp(-dot(l,l)*7.)*.20; lamp*=1.-ss(.8,1.,max(abs(p.x),abs(p.y)));
  float warm=exp(-dot(l,l)*3.5)*ss(-.16,0.,d); vec3 c=(vec3(.006,.006,.016)+vec3(.9,.42,.14)*warm*.5)*body+vec3(1.,.62,.26)*lamp*uLamp; gl_FragColor=vec4(c,body); }`
