// WHAT A MATCH IN THE RIVER IS DRAWN WITH: two meshes that never change, the bright current and two dozen ribbons. A few uniforms bend them, so a
// match sends nothing to the card but these numbers and needs no shader that was not there before it.
//
// Everything lies in one plane before the lens, in the places of the rules: 400 wide, y downwards, 398 in the middle of the picture (river.js).
import * as THREE from "/vendor/three-160.module.js"
export const RIBBONS = 24, LINE = 0, TRAIL = 1, HEART = 2, SIGN = 4, GLOW = 5, NIGHT = 6, PETAL = 7, SHADE = 8
const SEG = 18, PLACE = "uniform vec3 uO,uRt,uUp,uF; vec3 at3(vec2 g,float lift){return uO+uRt*(g.x-200.)+uUp*(398.-g.y)-uF*lift;}"
// The same winding as current() of the rules (play/heart/river/rules.mjs). uWind: its two beginnings, how far it swings, how fast.
const MID = "uniform vec4 uWind; float mid(float y){float t=(uT-(y-300.)/150.)*uWind.w; return 200.+uWind.z*.8*sin(t+uWind.x)+uWind.z*.35*sin(t*2.3+uWind.y);}"

export function createLines({water}) {
  const V3 = () => new THREE.Vector3(), own = {uO: {value: V3()}, uRt: {value: V3()}, uUp: {value: V3()}, uF: {value: V3()}, uT: {value: 0}, uShow: {value: 0}, uWind: {value: new THREE.Vector4()}, uHeart: {value: new THREE.Vector4(0, 0, 0, 1)}, uStain: {value: new THREE.Vector4()}, uFrom: {value: V3()}, uBand: {value: 0},
    uL: {value: Array.from({length: RIBBONS * 4}, () => new THREE.Vector4())}}, L = own.uL.value
  const over = {transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: {...water.uniforms, ...own}}
  const band = new THREE.Mesh(new THREE.PlaneGeometry(2, 1, 8, 44), new THREE.ShaderMaterial({...over,
    vertexShader: water.glsl + PLACE + "uniform float uT; varying vec2 vD,vG; varying vec3 vAir;" + MID + `void main(){float y=(.5-position.y)*1000.-110.,s=(mid(y+4.)-mid(y-4.))/8.; vD=vec2(position.x*96.,y-uT*250.); vG=vec2(mid(y)+vD.x*sqrt(1.+s*s),y);
      vec3 w=at3(vG,-1.6); vAir=seaScatter(normalize(w-cameraPosition)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: water.glsl + `varying vec2 vD,vG; varying vec3 vAir; uniform vec4 uHeart,uStain; uniform vec3 uFrom; uniform float uT,uBand;
void main(){ float d=vD.x,run=vD.y,bend=9.*sin(run*.013+d*.03)+4.*sin(run*.031);
  float a=texture2D(uCaustic,vec2((d+bend)*.0062,run*.00085)).r; float b=texture2D(uCaustic,vec2((d-bend*.6)*.0113+.3,run*.0016+uT*.02)).r; float threads=smoothstep(.35,2.2,a*(.4+.6*b)),e=abs(d);
  float edge=62.+5.*sin(run*.021)+3.*sin(run*.055+1.),in_=1.-smoothstep(edge-16.,edge+4.,e),l=(e-edge+5.)/4.5,lip=exp(-l*l),halo=exp(-max(e-edge,0.)/14.)*(1.-in_)*(1.-smoothstep(80.,96.,e));
  vec3 cool=mix(vec3(.05,.42,.62),vec3(.10,.60,.62),.5+.5*sin(run*.006)); cool=mix(cool,uStain.rgb,uStain.a*(1.-smoothstep(uFrom.z-120.,uFrom.z,length(vG-uFrom.xy)))); vec3 c=cool*(.20+.80*threads)*in_+cool*(.6*lip*(.5+.9*threads)+.12*halo);
  vec2 h=vG-uHeart.xy; c+=vec3(1.1,.45,.18)*uHeart.z*exp(-dot(h,h)/(uHeart.w*uHeart.w))*(in_*(.25+.6*threads)+.2*halo);
  float cover=(.84*in_+.35*halo)*uBand; gl_FragColor=vec4(vAir*mix(.42,.16,uPale)*cover+c*uBand,cover); }`}))
  const at = [], idx = []; for (let k = 0; k < RIBBONS; k++) for (let i = 0; i <= SEG; i++) { at.push(i / SEG, -1, k, i / SEG, 1, k); if (i < SEG) { const b = (k * (SEG + 1) + i) * 2; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3) } }
  const strips = new THREE.BufferGeometry(); strips.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); strips.setIndex(idx)
  // One ribbon is four of uL: A = its first and last point; B = the point it is drawn towards, and both widths; C = colour and strength;
  // D = its kind, two numbers of that kind (a line: place and strength of the white, and last how much of a longer line is missing here, so that the white is the same on two halves; a sign: how far its arrowheads are and how many), and how far a sign has come.
  const ribbons = new THREE.Mesh(strips, new THREE.ShaderMaterial({...over, depthTest: false,
    vertexShader: PLACE + `uniform vec4 uL[${RIBBONS * 4}]; varying vec2 vS; varying vec4 vC,vK; void main(){int k=int(position.z+.5)*4; vec4 A=uL[k],B=uL[k+1],D=uL[k+3]; vC=uL[k+2]; vK=D; float t=position.x,v=1.-t; vS=position.xy;
      vec2 p=A.xy*v*v+B.xy*2.*v*t+A.zw*t*t,d=normalize((B.xy-A.xy)*v+(A.zw-B.xy)*t+vec2(1e-4,0.)); float w=mix(B.z,B.w,t); if(D.x<.5){float part=1.-D.w,off=(t-D.y)*part; w+=w*2.2*D.z*part*exp(-off*off/.0256);}
      gl_Position=vC.a>0.?projectionMatrix*viewMatrix*vec4(at3(p+vec2(-d.y,d.x)*w*position.y,0.),1.):vec4(2.,2.,2.,1.);}`,
    fragmentShader: `uniform float uShow; varying vec2 vS; varying vec4 vC,vK; void main(){ float x=abs(vS.y),t=vS.x,r=length(vec2(vS.y,1.-2.*t)),cover=.95; vec3 c=vC.rgb; float a=vC.a;
      if(vK.x<.5){ float body=1.-smoothstep(.70,.95,x),run=1.-smoothstep(vK.z*1.05-.12,vK.z*1.05,abs(t-vK.y)); c=mix(c*(1.+.7*exp(-x*x*8.)),vec3(3.2,3.,2.6),run*step(.001,vK.z)); a*=body; }
      else if(vK.x<1.5){ a*=exp(-x*x*4.)*(1.-smoothstep(.8,1.,x))*t*t; c*=.8+.8*exp(-x*x*14.); cover=.3; }
      else if(vK.x<2.5){ // the heart: two soft lobes, white-hot within
        vec2 p=vec2(vS.y,1.-2.*t)*1.32; p.y+=.12; float q=length(vec2(p.x,p.y-.52*sqrt(abs(p.x)+.05)+.10)),in_=1.-smoothstep(.80,.90,q),hot=1.-smoothstep(.0,.92,q);
        c=mix(vec3(1.5,.16,.10),vec3(2.9,1.75,.95),smoothstep(.05,.75,hot))*in_; float glow=exp(-max(q-.85,0.)*5.)*(1.-in_)*(1.-smoothstep(1.0,1.32,max(abs(p.x),abs(p.y-.12)))); a*=in_+glow*.55; c=mix(vec3(1.6,.42,.14),c,in_); c*=mix(vec3(1.),vec3(.30,.26,.42),vK.y); a*=mix(1.,in_,vK.y); } // hot: how far it has gone out
      else if(vK.x<4.5){ // the thief's sign: the whole way stands there from the first moment, dark at its rim for bright water; the colour fills it, and arrowheads run along it
        float edge=1.-smoothstep(.90,1.,x),rim=smoothstep(.62,.74,x),full=1.-smoothstep(vK.w-.03,vK.w+.03,t),head=smoothstep(.30,.42,abs(fract(t*vK.z+x*.35-vK.y)-.5));
        c=mix(c*.55,mix(c*1.15,vec3(3.,2.8,2.4),head*(1.-x*.5)),full); c=mix(c,vec3(.03,.005,.05),rim); a*=edge*smoothstep(0.,.08,t)*mix(.72,1.,full); }
      else if(vK.x<5.5){ a*=exp(-r*r*3.)*.30+.8*exp(-(r-vK.y)*(r-vK.y)/.004); a*=1.-smoothstep(.85,1.,r); cover=.1; }
      else if(vK.x<6.5){ // before the first touch: dark everywhere but round the one who is you
        vec2 p=vec2(200.+vS.y*600.,-150.+1100.*t)-vec2(vK.y,vK.z); a*=smoothstep(46.,120.,length(p)); }
      else if(vK.x<7.5){ float wide=pow(max(sin(3.14159*min(1.,t*.93+.05)),0.),.8); a*=1.-smoothstep(.80,1.,x/max(wide,.01)); c*=.55+.9*t+.8*exp(-x*x*60.); } // a petal of the clock
      else a*=1.-smoothstep(.35,1.,r); // out of the light: over one who has missed
      a*=uShow; gl_FragColor=vec4(c*a,a*cover); }`}))
  band.renderOrder = -60; ribbons.renderOrder = 900
  for (const m of [band, ribbons]) { m.frustumCulled = m.visible = false; m.userData.shadow = false }
  let n = 0, dim = 1; ribbons.userData.lead = true // drawn sharp and after the water, as the lead is
  return {band, ribbons, own,
    /** How strong the ribbons are that are drawn from now on. */
    set dim(k) { dim = k },
    begin() { n = 0 },
    /** From a over the pull of b to c. One more than there is room for is left out. */
    line(kind, ax, ay, bx, by, cx, cy, w0, w1, colour, light, alpha, hot = 0, much = 0, come = 0) {
      if (n >= RIBBONS || alpha * dim <= 0) return
      const o = n++ * 4; L[o].set(ax, ay, cx, cy); L[o + 1].set(bx, by, w0, w1); L[o + 2].set(colour[0] * light, colour[1] * light, colour[2] * light, alpha * dim); L[o + 3].set(kind, hot, much, come)
    },
    /** The same, round a place. */
    round(kind, x, y, r, colour, light, alpha, hot = 0) { this.line(kind, x, y - r, x, y, x, y + r, r, r, colour, light, alpha, hot) },
    end() { for (let i = n; i < RIBBONS; i++) L[i * 4 + 2].w = 0; return n },
    dispose() { for (const m of [band, ribbons]) { m.geometry.dispose(); m.material.dispose() } },
  }
}
