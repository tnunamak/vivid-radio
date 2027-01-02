// The mirrors of the open box: rows of golden arches that rise behind the dancer, each row farther and higher, and in every arch her image, and in every image the next smaller arch with the next smaller image.
import {Numbers} from "./night-pieces.js"
export const TALL = 30, CELL = 22, HIGH = 41, EYE_Y = 12, EYE_Z = 62, ROWS = 9
export function* hallGeometry(THREE) {
  const one = new THREE.PlaneGeometry(1, 1, 2, 1), g = new THREE.InstancedBufferGeometry(), a = new Numbers(); let rise = -.06 - HIGH / (120 / 1.72 + EYE_Z)
  const rows = []; for (let k = 0; k < ROWS; k++) { const R = 120 * Math.pow(1.72, k - 1), far = R + EYE_Z; rows.push({k, R, far, y: EYE_Y + rise * far}); rise += HIGH / far }
  for (const r of rows.reverse()) { const M = Math.ceil(Math.min(.95 * r.far, 1.25 * r.R) / CELL) + 2; for (let i = -M; i <= M; i++) a.push(r.k, i, r.R, r.y); yield "hall" }
  g.index = one.index; g.setAttribute("position", one.attributes.position); g.setAttribute("aCell", new THREE.InstancedBufferAttribute(yield* a.array(), 4)); g.instanceCount = a.length / 4; return g
}
export const HALL_V = `attribute vec4 aCell; uniform float uScroll; varying vec2 vP; varying vec3 vId; varying float vSide;
void main(){ float k=aCell.x, R=aCell.z, go=uScroll*(mod(k,2.)<.5?-1.:1.)*(.75+.25*k), i=aCell.y+fract(go), id=aCell.y-floor(go), a=(i+position.x)*${CELL.toFixed(1)}/R, far=R+${EYE_Z.toFixed(1)}, x=sin(a)*R;
  float s=x/far; vec3 w=vec3(x,aCell.w+(position.y+.5)*${HIGH.toFixed(1)}+.95*s*s/(1.+5.*s*s)*far,-cos(a)*R); vP=vec2(position.x*${CELL.toFixed(1)},(position.y+.5)*${HIGH.toFixed(1)}); vId=vec3(k,id,a); vSide=s; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`
export const HALL_F = `precision highp float; varying vec2 vP; varying vec3 vId; varying float vSide; uniform sampler2D uShe; uniform float uTime,uWake,uLow,uPulse,uSeaOpen;
float arch(vec2 p){ return p.y<24.?max(abs(p.x)-9.2,1.2-p.y):length(vec2(p.x,(p.y-24.)*.82))-9.2; }
void main(){ float k=floor(vId.x+.5), id=floor(vId.y+.5), flip=mod(id,2.)<.5?1.:-1., view=mod(id*1.+k*2.,4.); vec3 col=vec3(0.); float rem=1., dim=1.; vec2 c=vec2(0.,13.5), sh=vec2(vId.z*7.+.9*sin(id*2.4+k),.8); float px=fwidth(vP.y)*.7+.02;
  for(int j=0;j<2;j++){ float f=float(j), s=pow(.56,f); vec2 q=(vP-c-sh*f*.9)/s+c; float w=px/s, d=arch(q), o=smoothstep(-w,w,d);
    float rim=exp(-pow(abs((d-.75)/.62),2.))+.45*exp(-pow(abs((d-2.15)/.22),2.)), up=clamp(q.y/34.,0.,1.); vec3 wall=mix(vec3(.030,.010,.026),vec3(.003,.062,.086),up)+vec3(.95,.46,.14)*rim*(.05+.40*up*up+.05*exp(-q.y*.2)); 
    // a row of small warm lamps around every arch
    float t=q.y<24.?q.y:24.+atan(q.y-24.,abs(q.x))*9.2, b=fract(t/3.6)-.5; vec2 bp=vec2(b*3.6,d-.8); float lamp=exp(-dot(bp,bp)*3.4)*step(4.,q.y); wall+=vec3(1.9,.98,.40)*lamp*(.13+.12*uLow+.30*uPulse+.34*pow(max(.5+.5*sin(vSide*9.+k*1.3-uTime*.9+t*.05),0.),4.))*(1.-.22*f);
    col+=rem*o*wall*dim; rem*=1.-o;
    vec2 u=vec2(q.x*flip*(j==1?-1.:1.)/${TALL.toFixed(1)}, (q.y-1.4)/${TALL.toFixed(1)}); vec2 in_=step(abs(u-vec2(0.,.5)),vec2(.379,.519)); float vw=mod(view+f*1.,4.); vec4 she=texture2D(uShe,vec2((vw+.5+clamp(u.x,-.379,.379)/.76)*.25,clamp((u.y+.02)/1.04,0.,1.)))*in_.x*in_.y;
    vec3 tint=mix(vec3(1.),vec3(.42,.74,.80),.12+.30*f); col+=rem*she.rgb*tint*dim*1.15; rem*=1.-she.a; dim*=.80; }
  vec2 g=(vP-vec2(0.,11.))/vec2(8.,14.); col+=rem*mix(vec3(.002,.070,.095),vec3(.42,.085,.13),exp(-dot(g,g)*1.5))*dim;
  float far=clamp((k-1.)/6.,0.,1.); col=mix(col,vec3(.56,.19,.165),pow(max(far,0.),1.3)*.22); col*=mix(.36,.58,far)*(1.-.86*exp(-vSide*vSide*12.)*(1.-.5*far)); // quieter behind her
  gl_FragColor=vec4(col*uWake*uSeaOpen,uSeaOpen); }`
// The dark inside of the box: the line of light under the lid, which opens into a wedge. o: how far
export const COVER_V = `varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,.99999,1.); }`
export const COVER_F = `precision highp float; varying vec2 v; uniform float uOpen,uLine,uTime,uAspect,uGlow,uWake,uSlit,uSeaOwn;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.)),f.x),f.y); }
void main(){ float x=v.x, o=uOpen, up=uLine+.018*x+.0035*uSlit+o*(1.05+.55*x)+o*o*1.1, lo=uLine+.018*x-.0035*uSlit-o*(1.25-.45*x)-o*o*1.6, w=.0022+.02*o; float y=v.y, hole=smoothstep(lo-w,lo+w,y)*(1.-smoothstep(up-w,up+w,y));
  float mid=exp(-x*x*1.3), below=max(0.,lo-y), above=max(0.,y-up); vec3 warm=vec3(1.,.55,.20);
  vec3 wall=vec3(.012,.0070,.0050)+warm*(.085*exp(-below*5.)+.20*exp(-below*34.))*(.35+.65*mid)*uGlow*(.75+.5*n(vec2(x*9.,y*2.+3.)))*step(y,lo+w);
  vec3 lid=vec3(.010,.0060,.0050)+warm*(.20*exp(-above*60.)+.05*exp(-above*9.))*mid*uGlow; lid+=vec3(.9,.52,.20)*.30*(exp(-pow(abs((above-.030)/.006),2.))+.6*exp(-pow(abs((above-.052)/.003),2.)))*(.12*uGlow+1.3*min(1.,o*3.))*(.3+.7*mid);
  vec3 c=y>(up+lo)*.5?lid:wall; // the line itself: at its own edge it stays bright when the lid lifts, and what is behind it comes out of the light
  float line=hole*(1.-smoothstep(.015,.17,o)), deep=exp(-max(0.,up-y)*7.); vec3 glow=mix(warm*vec3(1.,1.15,1.6)*1.7,vec3(.95,.34,.20),smoothstep(.02,.22,o)); line*=mix(1.,.30+.70*deep,smoothstep(.004,.05,o));
  gl_FragColor=vec4(mix(c*(1.-hole)+glow*(.25+.75*mid)*uGlow*hole,c,0.),max(1.-hole,line)*smoothstep(.55,.98,uSeaOwn)); }`
// The light that falls in, in front of everything dark: a soft wedge with threads in it
export const BEAM_F = `precision highp float; varying vec2 v; uniform float uOpen,uLine,uTime,uAspect,uFall,uSeaOwn;
float h(float p){ return fract(sin(p*127.1)*43758.5453); } float n(float p){ float i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(h(i),h(i+1.),f); }
void main(){ vec2 p=vec2((v.x+.10)*uAspect,v.y-1.75); float a=p.x/-p.y, r=-p.y; float t=n(a*26.+uTime*.10)*.5+.15+n(a*9.+3.)*.5; float cone=exp(-a*a*26.)*(1.-smoothstep(1.2,2.9,r)); gl_FragColor=vec4(vec3(1.,.56,.38)*cone*t*t*uFall*.8*smoothstep(.6,.97,uSeaOwn),1.); }`
