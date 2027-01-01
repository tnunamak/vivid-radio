// Shaders for upfall: a bright basalt gorge whose falls turn round and
// gather into a lake in the sky. Light comes from above only.
export const COMMON = `
uniform float uT,uFlow,uUp,uLake,uRain,uGather,uLow,uKick,uSnare,uSwell,uSeed,uBuild;
float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed*17.0)*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
 return mix(mix(hash21(i),hash21(i+vec2(1.0,0.0)),f.x),mix(hash21(i+vec2(0.0,1.0)),hash21(i+vec2(1.0,1.0)),f.x),f.y);}
float fbm3(vec2 p){float a=0.55,s=0.0;for(int i=0;i<3;i++){s+=a*vnoise(p);p=p*2.13+vec2(7.3,3.1);a*=0.5;}return s;}
float causticNet(vec2 p,float t){
 float c=0.0;vec2 q=p;
 for(int i=0;i<3;i++){q+=vec2(sin(q.y*1.7+t*0.7),cos(q.x*1.6-t*0.6))*0.35;
  c+=pow(abs(sin(q.x*2.1+sin(q.y*1.9+t))),8.0)*0.34;}
 return clamp(c,0.0,1.0);}
`
export const SKY_FRAG = COMMON + `
varying vec3 vDir;
void main(){
 vec3 d=normalize(vDir);
 float h=clamp(d.y,-0.2,1.0);
 vec3 col=mix(vec3(0.30,0.42,0.48),vec3(0.55,0.72,0.85),smoothstep(-0.1,0.45,h));
 col=mix(col,vec3(0.85,0.92,0.98),smoothstep(0.45,0.95,h));
 vec3 sunDir=normalize(vec3(0.25,0.85,-0.45));
 float sd=max(dot(d,sunDir),0.0);
 col+=vec3(1.0,0.97,0.88)*(pow(sd,90.0)*2.6+pow(sd,8.0)*0.35)*(1.0-uLake*0.75);
 float az=atan(d.x,-d.z);
 float cloud=fbm3(vec2(az*3.0+uT*0.008,d.y*7.0));
 col=mix(col,vec3(0.92,0.96,0.99),smoothstep(0.55,0.85,cloud)*0.35*smoothstep(0.05,0.4,h));
 // a faint bow standing in the rain at rest, opposite the sun
 vec3 anti=normalize(vec3(-0.25,0.28,0.45));
 float ang=acos(clamp(dot(d,anti),-1.0,1.0));
 float bow=exp(-pow((ang-0.72)*14.0,2.0));
 vec3 bowCol=0.5+0.5*cos(6.2831*((ang-0.72)*3.0+vec3(0.0,0.33,0.67)));
 col+=bowCol*bow*uRain*0.30;
 gl_FragColor=vec4(col,1.0);
}`
export const WALL_FRAG = COMMON + `
varying vec3 vPos;varying vec3 vNor;
void main(){
 float ang=atan(vPos.x,-vPos.z);
 float hgt=clamp((vPos.y+34.0)/92.0,0.0,1.0);
 // hexagonal basalt columns: vertical prisms packed round the gorge
 float colU=ang*46.0;
 float colId=floor(colU);
 float colF=fract(colU)-0.5;
 float stagger=mod(colId,2.0)*0.5;
 float seg=floor((vPos.y+stagger*7.0)/7.0);
 float segF=fract((vPos.y+stagger*7.0)/7.0);
 float facet=0.55+0.45*cos(colF*3.14159);
 float shade=0.72+0.28*hash21(vec2(colId,seg));
 float joint=smoothstep(0.0,0.06,segF)*(1.0-smoothstep(0.94,1.0,segF));
 float edge=1.0-smoothstep(0.42,0.5,abs(colF));
 vec3 basalt=mix(vec3(0.055,0.065,0.075),vec3(0.24,0.27,0.30),facet*shade);
 basalt*=0.45+0.55*joint*edge+0.25;
 float mossN=fbm3(vec2(ang*22.0,vPos.y*0.14));
 float moss=smoothstep(0.48,0.72,mossN)*smoothstep(0.15,0.75,hgt);
 vec3 col=mix(basalt,vec3(0.10,0.28,0.10),moss*0.75);
 col=mix(col,vec3(0.22,0.42,0.16),moss*smoothstep(0.75,1.0,hgt)*0.5);
 // light from above only: rim bright, depths in blue-green shade
 col*=0.22+1.15*pow(hgt,1.6);
 col+=vec3(0.35,0.48,0.55)*pow(hgt,6.0)*0.55;
 col=mix(vec3(0.012,0.035,0.045),col,smoothstep(0.0,0.35,hgt));
 // wet sheen where falls have run, and the lake's moving nets of light
 float wet=smoothstep(0.6,0.9,fbm3(vec2(ang*60.0,2.0)))*0.35;
 col+=vec3(0.25,0.38,0.45)*wet*pow(hgt,2.0);
 float net=causticNet(vec2(ang*30.0,vPos.y*0.22),uT*0.8);
 col+=vec3(0.45,0.75,0.80)*net*uLake*(0.25+0.75*hgt)*0.55;
 float mist=1.0-smoothstep(0.0,0.30,hgt);
 col=mix(col,vec3(0.55,0.68,0.72),mist*0.55);
 gl_FragColor=vec4(col,1.0);
}`
export const POOL_FRAG = COMMON + `
varying vec3 vPos;varying vec3 vNor;
void main(){
 float r=length(vPos.xz);
 float rip=fbm3(vPos.xz*0.16+vec2(uT*0.05,-uT*0.04));
 vec3 col=mix(vec3(0.015,0.07,0.09),vec3(0.10,0.30,0.32),rip);
 col+=vec3(0.5,0.65,0.7)*pow(rip,4.0)*0.5*(1.0-uGather*0.6);
 float foam=smoothstep(58.0,72.0,r)*smoothstep(0.45,0.8,fbm3(vPos.xz*0.5+uFlow*0.4));
 col=mix(col,vec3(0.75,0.85,0.88),foam*0.7);
 float net=causticNet(vPos.xz*0.14,uT*0.9);
 col+=vec3(0.4,0.7,0.75)*net*uLake*0.5;
 float mist=smoothstep(30.0,78.0,r)*0.65+0.18;
 col=mix(col,vec3(0.60,0.72,0.76),clamp(mist,0.0,0.8));
 gl_FragColor=vec4(col,1.0);
}`
export const FALL_VERT = `
attribute vec2 aUv;attribute vec3 aInfo;
varying vec2 vUv;varying vec3 vInfo;varying vec3 vPos;
uniform float uUp;
void main(){
 vUv=aUv;vInfo=aInfo;
 vec3 p=position;
 float v=aUv.y;
 // the turn: the top bends inward and up to the lake, the foot lifts
 float bend=uUp*smoothstep(0.45,1.0,v);
 p.xz*=1.0-0.78*bend*bend;
 p.y+=bend*bend*46.0;
 p.y+=uUp*15.0*pow(1.0-v,2.0);
 p.xz*=1.0+uUp*0.10*sin(v*3.14159);
 vPos=p;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);
}`
export const FALL_FRAG = COMMON + `
varying vec2 vUv;varying vec3 vInfo;varying vec3 vPos;
void main(){
 float across=vUv.x*2.0-1.0;
 float edge=exp(-across*across*2.6);
 float threads=fbm3(vec2(vUv.x*vInfo.y*2.2+vInfo.x*37.0,vUv.y*2.6-uFlow));
 float fine=fbm3(vec2(vUv.x*vInfo.y*7.0+vInfo.x*91.0,vUv.y*7.0-uFlow*2.7));
 float body=clamp(threads*0.85+fine*0.55,0.0,1.2);
 float pulse=0.82+0.30*uLow+0.12*uKick;
 vec3 col=mix(vec3(0.35,0.55,0.62),vec3(1.05,1.12,1.15),body);
 col*=pulse*(0.55+0.65*edge);
 // frozen glass in the breath: hard bright threads and still drops
 float glass=smoothstep(0.72,0.95,fine)*uGather;
 col+=vec3(0.9,1.05,1.1)*glass*1.4;
 float drop=step(0.965,hash21(floor(vec2(vUv.x*vInfo.y*9.0,vUv.y*60.0))+vInfo.x));
 col+=vec3(1.2)*drop*uGather*edge;
 // foam where it meets the mist, soft crown where it leaves the rim
 float foam=(1.0-smoothstep(0.0,0.16,vUv.y))*smoothstep(0.4,0.85,fbm3(vec2(vUv.x*8.0+vInfo.x*20.0,uFlow*0.8)));
 col=mix(col,vec3(0.95,1.0,1.02),foam*0.8*(1.0-uUp));
 float alpha=edge*(0.34+0.58*body)*vInfo.z;
 alpha*=smoothstep(0.0,0.05,vUv.y)*(1.0-smoothstep(0.93,1.0,vUv.y))*0.9+0.1;
 // rainbow haze drifting through the verse spray
 vec3 bow=0.5+0.5*cos(6.2831*(vUv.y*0.8+uT*0.02+vec3(0.0,0.33,0.67)));
 col+=bow*0.10*(1.0-uUp)*edge*(0.4+0.6*uLow);
 col+=vec3(0.35,0.65,0.70)*uUp*0.35*body;
 gl_FragColor=vec4(col,clamp(alpha,0.0,0.94));
}`
export const LAKE_FRAG = COMMON + `
varying vec3 vPos;varying vec3 vNor;
void main(){
 vec2 p=vPos.xz;
 float r=length(p)/135.0;
 float wave=fbm3(p*0.045+vec2(uT*0.05,uT*0.035));
 float wave2=fbm3(p*0.13-vec2(uT*0.07,0.0));
 vec3 deep=vec3(0.02,0.20,0.26),lit=vec3(0.16,0.55,0.58);
 vec3 col=mix(deep,lit,wave*0.8+wave2*0.35);
 // the sun seen through the surface from beneath
 vec2 sunP=vec2(34.0,-61.0);
 float sd=length(p-sunP);
 col+=vec3(1.0,0.96,0.82)*(exp(-sd*0.045)*2.4+exp(-sd*0.16)*2.2)*(0.8+0.5*uSwell);
 float net=causticNet(p*0.09,uT*0.7);
 col+=vec3(0.55,0.85,0.85)*net*0.8;
 // something large and kind swimming slowly across, seen from below
 float swimT=uT*0.045;
 vec2 c=vec2(sin(swimT)*52.0,cos(swimT*0.83)*40.0-8.0);
 vec2 rel=p-c;
 float ca=cos(swimT+1.57),sa=sin(swimT+1.57);
 vec2 q=vec2(rel.x*ca-rel.y*sa,rel.x*sa+rel.y*ca);
 float body=exp(-(q.x*q.x/420.0+q.y*q.y/52.0));
 float tail=exp(-(pow(q.x+30.0+4.0*sin(uT*0.7),2.0)/180.0+q.y*q.y/16.0));
 float finL=exp(-(pow(q.x-2.0,2.0)/60.0+pow(abs(q.y)-13.0,2.0)/22.0));
 float shape=clamp(body+tail*0.8+finL*0.7,0.0,1.0);
 col=mix(col,vec3(0.008,0.05,0.07),shape*0.88);
 col+=vec3(0.3,0.55,0.55)*shape*(1.0-shape)*1.6;
 float rim=1.0-smoothstep(0.82,1.0,r);
 float alpha=uLake*rim*0.96;
 gl_FragColor=vec4(col,alpha);
}`
export const MIST_FRAG = COMMON + `
varying vec3 vPos;varying vec3 vNor;
void main(){
 float ang=atan(vPos.x,-vPos.z);
 float n=fbm3(vec2(ang*9.0+uT*0.03,vPos.y*0.05-uT*0.02));
 float band=smoothstep(-34.0,-12.0,vPos.y)*(1.0-smoothstep(-6.0,16.0,vPos.y));
 vec3 bow=0.5+0.5*cos(6.2831*(ang*0.35+vec3(0.0,0.33,0.67)));
 vec3 col=mix(vec3(0.62,0.74,0.78),bow*0.8+0.25,0.35*(1.0-uUp));
 float alpha=band*smoothstep(0.35,0.85,n)*(0.30+0.22*uLow)*(1.0-uGather*0.45);
 gl_FragColor=vec4(col,alpha);
}`
export const DROP_FRAG = COMMON + `
varying vec3 vNor;varying vec3 vView;varying vec3 vLocal;
void main(){
 vec3 n=normalize(vNor),v=normalize(vView);
 float fres=pow(1.0-abs(dot(n,v)),2.2);
 // the world upside down inside the drop: sky below, dark gorge above
 float inv=clamp(0.5-n.y*0.9+vLocal.y*0.25,0.0,1.0);
 vec3 inside=mix(vec3(0.03,0.10,0.11),vec3(0.75,0.88,0.95),inv);
 inside=mix(inside,vec3(0.10,0.30,0.14),exp(-pow((inv-0.42)*6.0,2.0))*0.7);
 vec3 col=inside*0.85+vec3(1.1,1.15,1.18)*fres*1.5;
 col+=vec3(1.4)*pow(max(dot(reflect(-v,n),normalize(vec3(0.25,0.85,-0.45))),0.0),60.0);
 col+=vec3(0.4,0.7,0.75)*uLake*0.3*fres;
 gl_FragColor=vec4(col,0.30+0.62*fres);
}`
export const WOOD_FRAG = COMMON + `
varying vec3 vPos;varying vec3 vNor;varying float vKind;
void main(){
 vec3 base=vKind>0.5?vec3(0.55,0.06,0.04):vec3(0.16,0.10,0.055);
 float grain=0.8+0.35*vnoise(vec2(vPos.x*2.4,vPos.y*9.0+vPos.z*2.0));
 float light=0.35+0.85*clamp(vNor.y*0.5+0.6,0.0,1.0);
 vec3 col=base*grain*light;
 float net=causticNet(vPos.xz*0.35+vPos.y*0.1,uT*0.8);
 col+=vec3(0.45,0.75,0.80)*net*uLake*0.45;
 col+=vec3(0.25,0.35,0.40)*0.18;
 gl_FragColor=vec4(col,1.0);
}`
export const RAIN_VERT = `
attribute float aSeed;
varying float vA;
uniform float uT,uRain;
void main(){
 vec3 p=position;
 p.y=mod(p.y-uT*26.0*(0.7+aSeed*0.6),120.0)-34.0;
 p.x+=sin(aSeed*40.0)*2.0;
 vA=uRain*(0.25+0.75*aSeed);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);
 gl_PointSize=2.0+aSeed*2.0;
}`
export const RAIN_FRAG = `
varying float vA;
void main(){
 vec2 q=gl_PointCoord-0.5;
 float streak=exp(-q.x*q.x*90.0)*exp(-q.y*q.y*3.0);
 gl_FragColor=vec4(vec3(0.75,0.88,0.95),streak*vA*0.55);
}`
export const BASIC_VERT = `
varying vec3 vPos;varying vec3 vNor;
void main(){vPos=position;vNor=normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`
export const SKY_VERT = `
varying vec3 vDir;
void main(){vDir=position;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`
export const DROP_VERT = `
varying vec3 vNor;varying vec3 vView;varying vec3 vLocal;
void main(){
 vec4 wp=modelMatrix*vec4(position,1.0);
 vNor=normalize(mat3(modelMatrix)*normal);
 vView=cameraPosition-wp.xyz;vLocal=position;
 gl_Position=projectionMatrix*viewMatrix*wp;
}`
export const WOOD_VERT = `
attribute float aKind;
varying vec3 vPos;varying vec3 vNor;varying float vKind;
void main(){vPos=position;vNor=normal;vKind=aKind;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`
