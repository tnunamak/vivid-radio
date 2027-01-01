// Shaders for night-keys: a road of piano keys across a dawn lake.
// One low sun, pearl and rose air, silver water. All light is linear.
export const COMMON = `
uniform float uT,uLow,uAir,uPres,uLevel,uGather,uRise,uFull,uKick,uSnare,uStream,uStep,uSeed;
uniform vec3 uSun;
float sq(float x){return x*x;}
float hash1(float n){return fract(sin(n*127.1+uSeed*17.0)*43758.5453);}
float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed*13.0)*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
 return mix(mix(hash2(i),hash2(i+vec2(1.0,0.0)),f.x),mix(hash2(i+vec2(0.0,1.0)),hash2(i+vec2(1.0,1.0)),f.x),f.y);}
vec3 fogCol(vec3 c,float dist,float amt){
 vec3 pearl=vec3(0.30,0.26,0.27);
 float f=1.0-exp(-dist*amt);
 return mix(c,pearl,clamp(f,0.0,0.92));}
`
export const SKY_FRAG = COMMON + `
varying vec3 vDir;
void main(){
 vec3 d=normalize(vDir);
 float h=clamp(d.y,-0.08,1.0);
 vec3 zen=vec3(0.10,0.16,0.30);
 vec3 mid=vec3(0.34,0.30,0.36);
 vec3 hor=vec3(0.62,0.36,0.26);
 vec3 col=mix(hor,mid,smoothstep(0.0,0.16,h));
 col=mix(col,zen,smoothstep(0.12,0.62,h));
 col=mix(vec3(0.20,0.20,0.24),col,smoothstep(-0.08,0.005,d.y));
 float sd=max(dot(d,uSun),0.0);
 col+=vec3(0.85,0.42,0.22)*pow(sd,6.0)*0.35;
 col+=vec3(1.0,0.55,0.30)*pow(sd,40.0)*0.8;
 float disc=smoothstep(0.9993,0.99965,sd);
 col+=vec3(4.2,2.2,1.1)*disc;
 // thin morning cloud bands, stretched flat, lit rose from below
 float az=atan(d.x,-d.z);
 for(int i=0;i<3;i++){
  float fi=float(i);
  float cy=0.055+fi*0.075;
  float band=exp(-sq((d.y-cy-0.012*sin(az*3.0+fi*2.1+uT*0.008))/0.016));
  float tex=0.55+0.45*vnoise(vec2(az*14.0+fi*7.0-uT*0.01,fi*3.0));
  vec3 cc=mix(vec3(0.42,0.30,0.32),vec3(0.75,0.48,0.38),pow(sd,3.0));
  col=mix(col,cc,band*tex*0.38*smoothstep(0.0,0.03,d.y));
 }
 gl_FragColor=vec4(col,1.0);
}`
export const KEY_VERT = COMMON + `
attribute vec4 aInfo;
attribute vec2 aSize;
varying vec3 vWorld; varying vec3 vNorm; varying vec3 vLocal;
varying float vKind; varying float vRise; varying float vPress; varying float vHash; varying float vIdx;
void main(){
 float idx=aInfo.x; float kind=aInfo.y; float hs=aInfo.z; float z=aInfo.w;
 float band=mix(uLow,uPres,smoothstep(0.25,0.45,idx));
 band=mix(band,uAir,smoothstep(0.6,0.85,idx));
 float wave=pow(0.5+0.5*sin(uT*(1.05+idx*2.3)-idx*24.0+hs*3.0),3.0);
 float r=clamp((uRise*1.35-idx*0.55)/0.5,0.0,1.0);
 float rise=r*r*(3.0-2.0*r);
 float press=wave*band*0.85*(1.0-uGather)*(1.0-rise);
 press+=uStep*exp(-sq((z+66.0)/5.0))*(1.0-rise);
 press+=uKick*exp(-idx*7.0)*0.45*(1.0-rise)*(1.0-uGather);
 float nearScale=0.45+0.55*smoothstep(0.02,0.16,idx);
 float tower=mix(58.0+92.0*hs,84.0+128.0*hs,kind)*nearScale;
 float chord=1.0+0.055*sin(uT*0.32+floor(idx*64.0/7.0)*1.71)*uFull*rise;
 float h0=mix(1.55,2.35,kind);
 float h=mix(h0,tower,rise)*mix(1.0,chord,rise);
 h*=1.0+0.10*sin(3.14159*r)*rise*(1.0-rise)*4.0*0.25;
 float depth=mix(aSize.y,mix(2.7,2.0,kind),rise);
 float cx=mix(0.0,mix(-8.8,8.8,kind),rise);
 cx+=0.35*sin(uT*0.21+idx*9.0)*uFull*rise;
 float base=-1.2-press*0.5;
 vec3 p=vec3(position.x*aSize.x,(position.y+0.5)*h,position.z*depth);
 float tilt=press*0.05*(1.0-rise);
 float cs=cos(tilt),sn=sin(tilt);
 p.yz=mat2(cs,-sn,sn,cs)*p.yz;
 float sway=0.006*sin(uT*0.18+idx*14.0)*rise*uFull;
 float cw=cos(sway),sw=sin(sway);
 p.xy=mat2(cw,-sw,sw,cw)*p.xy;
 vec3 world=p+vec3(cx,base,z);
 vWorld=world; vNorm=normal; vLocal=position;
 vKind=kind; vRise=rise; vPress=press; vHash=hs; vIdx=idx;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.0);
}`
export const KEY_FRAG = COMMON + `
varying vec3 vWorld; varying vec3 vNorm; varying vec3 vLocal;
varying float vKind; varying float vRise; varying float vPress; varying float vHash; varying float vIdx;
void main(){
 vec3 n=normalize(vNorm);
 vec3 view=normalize(cameraPosition-vWorld);
 float dist=length(cameraPosition-vWorld);
 float top=step(0.5,n.y);
 float side=1.0-top;
 vec3 ivory=vec3(0.60,0.53,0.43);
 vec3 ebony=vec3(0.016,0.015,0.019);
 vec3 base=mix(ivory,ebony,vKind);
 // fine grain along the key, only where it can be seen
 float grain=vnoise(vec2(vLocal.x*90.0+vHash*40.0,vLocal.y*6.0));
 base*=mix(1.0,0.92+0.14*grain,1.0-vKind);
 // soft worn edge: a darker line just inside the rim, a lit bevel above it
 float rim=max(abs(vLocal.x),abs(vLocal.z))*2.0;
 float edgeLine=smoothstep(0.86,0.97,rim)*(1.0-smoothstep(0.97,1.0,rim));
 base*=1.0-0.25*edgeLine*top*(1.0-vKind);
 float ndl=max(dot(n,uSun),0.0);
 vec3 skyAmb=mix(vec3(0.10,0.11,0.16),vec3(0.30,0.27,0.30),0.5+0.5*n.y);
 vec3 col=base*(skyAmb+vec3(1.05,0.58,0.34)*ndl*1.15+vec3(0.20,0.17,0.16)*side);
 // long sun reflection on ebony, soft sheen on ivory
 vec3 hv=normalize(view+uSun);
 float spec=pow(max(dot(n,hv),0.0),mix(26.0,90.0,vKind));
 col+=vec3(1.0,0.55,0.32)*spec*mix(0.10,0.85,vKind)*(0.6+0.7*uKick*(1.0-vIdx));
 // water streaming down the sides while the road rises or sinks
 float streak=vnoise(vec2(vLocal.x*46.0+vHash*60.0,vLocal.y*3.0+uT*0.55));
 streak=smoothstep(0.62,0.92,streak);
 float wet=side*uStream*(0.35+0.65*vRise);
 col+=vec3(0.55,0.48,0.44)*streak*wet*0.8;
 col=mix(col,col*0.55,side*wet*0.35*(1.0-streak));
 // a pressed key warms at its top edge, where the ring is born
 col+=vec3(0.55,0.26,0.16)*vPress*top*0.35;
 // calm and darker close behind her
 float nearDim=mix(0.5,1.0,smoothstep(6.0,42.0,dist));
 col*=nearDim;
 col=fogCol(col,dist,0.0028+0.0016*uGather);
 gl_FragColor=vec4(col,1.0);
}`
export const WATER_VERT = `
varying vec3 vWorld;
void main(){
 vec4 w=modelMatrix*vec4(position,1.0);
 vWorld=w.xyz;
 gl_Position=projectionMatrix*viewMatrix*w;
}`
export const WATER_FRAG = COMMON + `
varying vec3 vWorld;
void main(){
 vec3 view=normalize(cameraPosition-vWorld);
 float dist=length(cameraPosition-vWorld);
 vec2 p=vWorld.xz;
 // gentle ripple normal by rule
 float e=0.35;
 float h0=vnoise(p*0.55+vec2(uT*0.05,uT*0.03))+0.5*vnoise(p*1.7-vec2(uT*0.04,0.0));
 float hx=vnoise((p+vec2(e,0.0))*0.55+vec2(uT*0.05,uT*0.03))+0.5*vnoise((p+vec2(e,0.0))*1.7-vec2(uT*0.04,0.0));
 float hz=vnoise((p+vec2(0.0,e))*0.55+vec2(uT*0.05,uT*0.03))+0.5*vnoise((p+vec2(0.0,e))*1.7-vec2(uT*0.04,0.0));
 vec3 n=normalize(vec3(-(hx-h0)*0.55,1.0,-(hz-h0)*0.55));
 float fres=pow(1.0-max(view.y,0.0),2.0);
 vec3 deep=vec3(0.030,0.045,0.070);
 vec3 silver=vec3(0.30,0.30,0.34);
 vec3 col=mix(deep,silver,0.25+0.65*fres);
 // pearl sky toward the horizon, rose where the sun stands
 col=mix(col,vec3(0.48,0.34,0.30),pow(fres,3.0)*0.7);
 vec3 hv=normalize(view+uSun);
 float glit=pow(max(dot(n,hv),0.0),240.0);
 col+=vec3(1.1,0.55,0.30)*glit*2.4;
 col+=vec3(0.9,0.45,0.26)*pow(max(dot(n,hv),0.0),36.0)*0.35;
 // reflections of the two tower rows: shimmering bands beside the road
 float wob=1.6*sin(p.y*0.35+uT*0.4)+1.1*vnoise(vec2(p.y*0.22,uT*0.05));
 float bandL=exp(-sq((p.x+8.8-wob*0.4)/5.2));
 float bandR=exp(-sq((p.x-8.8-wob*0.4)/4.2));
 float along=1.0-smoothstep(-30.0,18.0,p.y);
 float refl=uRise*along*(0.5+0.5*vnoise(vec2(p.x*1.4,p.y*0.5-uT*0.12)));
 col+=vec3(0.42,0.36,0.30)*bandL*refl*0.75;
 col*=1.0-0.45*bandR*refl;
 col+=vec3(0.30,0.20,0.16)*bandR*refl*0.35;
 // rings from pressed keys, near low and slow, far high and small
 float ringSum=0.0;
 for(int i=0;i<14;i++){
  float fi=float(i);
  float zi=8.0-fi*17.0;
  float band=mix(uLow,uAir,fi/13.0);
  float ph=fract(uT*(0.10+fi*0.012)+fi*0.37);
  float rad=1.5+ph*(16.0-fi*0.55);
  float d=length(p-vec2(sin(fi*2.3)*2.5,zi));
  float ring=exp(-sq((d-rad)*1.4))*(1.0-ph);
  ringSum+=ring*band;
 }
 ringSum*=0.55*(1.0-uGather)*(0.35+0.65*uLevel)*(1.0-uRise*0.75);
 col+=vec3(0.55,0.48,0.46)*ringSum;
 // the walker's own step ring
 float wd=length(p-vec2(-1.5,-66.0));
 float wph=fract(uT*0.42);
 col+=vec3(0.5,0.44,0.42)*exp(-sq((wd-(0.6+wph*5.0))*1.8))*(1.0-wph)*uStep*0.8;
 // foam where the road meets the water, stronger while it moves
 float edgeX=mix(clamp(7.8+p.y*0.008,4.2,7.8),12.5,uRise);
 float roadEdge=exp(-sq((abs(p.x)-edgeX)/1.7))*(1.0-smoothstep(-20.0,20.0,p.y));
 float foam=vnoise(p*vec2(1.3,0.7)+vec2(0.0,-uT*0.25));
 col+=vec3(0.5,0.47,0.46)*roadEdge*smoothstep(0.45,0.85,foam)*(0.10+0.75*uStream+0.25*uRise);
 // calm dark foreground behind her
 col*=mix(0.45,1.0,smoothstep(4.0,46.0,dist));
 col=fogCol(col,dist,0.0030+0.0016*uGather);
 gl_FragColor=vec4(col,1.0);
}`
export const MIST_FRAG = COMMON + `
varying vec2 vUv; varying float vSeed;
void main(){
 float n=vnoise(vec2(vUv.x*9.0+vSeed*20.0-uT*0.012,vUv.y*2.2+vSeed*9.0));
 float a=smoothstep(0.0,0.35,vUv.y)*(1.0-smoothstep(0.55,1.0,vUv.y));
 a*=smoothstep(0.0,0.18,vUv.x)*(1.0-smoothstep(0.82,1.0,vUv.x));
 a*=0.10+0.20*n+0.10*uGather;
 vec3 col=mix(vec3(0.42,0.34,0.36),vec3(0.66,0.44,0.36),vUv.y*0.5);
 gl_FragColor=vec4(col,a);
}`
export const WALKER_FRAG = COMMON + `
varying vec2 vUv;
float seg(vec2 p,vec2 a,vec2 b,float w){
 vec2 pa=p-a,ba=b-a;
 float t=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);
 return length(pa-ba*t)-w;
}
void main(){
 vec2 p=vec2((vUv.x-0.5)*1.7,vUv.y*3.4);
 float swing=sin(uT*2.6)*0.34*(1.0-uGather)*(1.0-uRise);
 float d=1e5;
 d=min(d,length(p-vec2(0.02,3.02))-0.17);
 d=min(d,seg(p,vec2(0.0,2.86),vec2(-0.05,1.55),0.30));
 d=min(d,seg(p,vec2(-0.05,1.62),vec2(-0.42,0.92),0.20));
 d=min(d,seg(p,vec2(0.0,1.55),vec2(swing,0.06),0.11));
 d=min(d,seg(p,vec2(0.0,1.55),vec2(-swing,0.06),0.11));
 d=min(d,seg(p,vec2(0.05,2.55),vec2(0.34+swing*0.5,1.85),0.09));
 float body=1.0-smoothstep(-0.02,0.03,d);
 float rim=exp(-abs(d-0.05)*14.0);
 vec3 col=vec3(0.012,0.014,0.022)+vec3(0.65,0.32,0.18)*rim*0.7;
 gl_FragColor=vec4(col,body*0.96);
}`
export const MIST_VERT = `
attribute float aSeed;
varying vec2 vUv; varying float vSeed;
void main(){vUv=uv;vSeed=aSeed;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`
export const PLAIN_VERT = `
varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`
export const DOME_VERT = `
varying vec3 vDir;
void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`
