// The dusk the being floats in: no horizon, rose light in the middle height, violet above, and depth after depth of cloud below.
export const AIR = `
const vec3 S=vec3(.262,-.005,-.965);
vec3 air(vec3 d){
 float e=d.y,s=max(0.,dot(d,S));
 vec3 c=mix(vec3(.40,.105,.130),vec3(.205,.066,.165),ss(.00,.12,e));c=mix(c,vec3(.070,.030,.130),ss(.09,.26,e));c=mix(c,vec3(.020,.013,.062),ss(.24,.66,e));
 c=mix(c,vec3(.150,.046,.122),ss(-.01,-.11,e));c=mix(c,vec3(.050,.022,.088),ss(-.09,-.25,e));c=mix(c,vec3(.017,.011,.050),ss(-.24,-.60,e));
 c+=vec3(.42,.135,.020)*pow(max(s,0.),30.)*exp(-sq((e-.0)/.11));c*=.66+.34*sq(s);return c;}
vec3 far(vec3 c,vec3 w,float dist){vec3 d=(w-cameraPosition)/dist;return mix(c,air(d),1.-exp(-max(0.,dist-60.)*.00060));}
`
// Three pictures that repeat, drawn once, all by one shader, which a phone builds once: height, its two slopes, and something soft in the fourth place.
const BAKE = `
varying vec2 v;uniform float uKind,uSeed;
vec2 h2(vec2 p,vec2 m){p=mod(p,m)+uSeed;return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
float gn(vec2 p,vec2 m){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
 #define G(o) dot(h2(i+o,m)*2.-1.,f-o)
 return mix(mix(G(vec2(0.,0.)),G(vec2(1.,0.)),u.x),mix(G(vec2(0.,1.)),G(vec2(1.,1.)),u.x),u.y);}
// Rock, or a cloud: five octaves that only push the place about, then four or six ridges there. soft: only the five octaves, which are the fourth place of both. Stones: the nearest of nine.
// One loop for all, and the noise is asked for in one place only: a phone builds all that a shader calls once for every call, and written out this held it for eight times as long.
float height(vec2 p,bool rock,bool stone,bool soft){vec2 q=soft||rock?p:p+.3,m=vec2(soft?6.:rock?3.:4.),x=p*14.,c=floor(x);float s=0.,a=.5,d=9.,r=1.;
 for(int k=0;k<11;k++){
  if(stone){if(k>8)break;vec2 g=vec2(k/3-1,k-k/3*3-1),o=h2(c+g,vec2(14.));float rr=.28+.40*fract(o.x*7.3),l=length(g+.2+o*.6-(x-c))/rr;if(l<d){d=l;r=rr;}}
  else{if(k==5){if(soft)break;q=p+(rock?vec2(s*.05,s*.11):vec2(s,-s)*.06);m=rock?vec2(4.,8.):vec2(4.);a=rock?.55:.5;s=0.;}if(rock&&k>8)break;
   float g=gn(q*m,m);s+=a*(k<5?g:rock?1.-pow(abs(g)*2.2,.8):1.-abs(g)*2.4);m*=2.;a*=k<5||rock?.5:.52;}}
 return stone?sqrt(max(0.,1.-d*d))*r*1.4:soft?clamp(.5+s*1.25,0.,1.):clamp(rock?s*.95:s*1.05-.10,0.,1.);}
void main(){float e=1./512.,h=0.,w=0.;vec2 g=vec2(0.);bool stone=uKind>.5&&uKind<1.5;if(stone)w=h2(floor(v*14.),vec2(14.)).x;
 for(int i=0;i<6;i++){if(stone&&i==5)break;vec2 o=i==0?vec2(0.):i==1?vec2(e,0.):i==2?-vec2(e,0.):i==3?vec2(0.,e):i==4?-vec2(0.,e):vec2(.5);float x=height(v+o,uKind<.5,stone,i==5);if(i==0)h=x;else if(i==1)g.x=x;else if(i==2)g.x-=x;else if(i==3)g.y=x;else if(i==4)g.y-=x;else w=x;}
 g/=2.*e;gl_FragColor=vec4(h,clamp(g/36.+.5,0.,1.),w);}`
export const bakeMaterial = (THREE, seed) => new THREE.ShaderMaterial({uniforms: {uKind: {value: 0}, uSeed: {value: seed % 61}}, vertexShader: "varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: BAKE, depthTest: false})
export const SKY_VERT = `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w*.99999;}`
// Banks of cloud, one behind the other: each has its own height, and the nearer, the darker and the more violet.
export const SKY_FRAG = AIR + `varying vec3 vD;uniform sampler2D uCloud;uniform float uDrift,uT;
void main(){vec3 d=normalize(vD);float az=atan(d.x,-d.z),e=d.y;vec3 c=air(d);float s=max(0.,dot(d,S));
 // thin veils above
 {vec4 t=texture2D(uCloud,vec2(az*.30+uDrift*.10,e*1.3+.2)),t2=texture2D(uCloud,vec2(az*.55+uDrift*.16+.4,e*3.6));float a=ss(.44,.90,t.w*.66+t2.w*.38)*ss(-.04,.12,e);vec3 lit=mix(vec3(.17,.056,.17),vec3(.60,.175,.150),exp(-abs(e-.04)*9.)*(.35+.65*s));c=mix(c,lit,a*.55);}
 for(int i=0;i<5;i++){float k=float(i),q=1.75-k*.30;float base=-.030-.062*k-.016*k*k;if(e>base+.17)continue;
  float x=az*q+uDrift*(.10+.08*k)+k*2.37;vec4 w=texture2D(uCloud,vec2(x*.13,.13+.21*k)),t=texture2D(uCloud,vec2(x*.47,.61+.17*k+e*.25)),in1=texture2D(uCloud,vec2(x*.33,e*.95+.3*k));
  float edge=base+(w.w-.5)*.20+(t.x-.5)*.045*(.5+w.w),h=edge-e;float a=ss(-.005-.004*k,.012+.012*k,h)*exp(-max(0.,h)*(5.-.5*k))*(.66+.5*in1.w)*.92;
  float lit=exp(-max(0.,h)*(20.-2.5*k))*(.45+.55*ss(.25,.75,w.w))+.16*(in1.w-.5);
  vec3 dark=mix(vec3(.150,.048,.120),vec3(.016,.010,.046),pow(max(k/4.,0.),.6)),light=mix(vec3(.72,.215,.150),vec3(.072,.028,.098),pow(max(k/4.,0.),.55));
  c=mix(c,mix(dark,light,clamp(lit,0.,1.))*(.62+.38*s),min(a,.96));}
 gl_FragColor=vec4(c,1.);}`
// Near clouds that stand in space, so that we pass them. aPuff: width, height, a number, how much of the light it takes.
export const PUFF_VERT = `attribute vec3 aAt;attribute vec4 aPuff;varying vec2 vU;varying vec4 vI;varying vec3 vW;uniform float uDrift;
void main(){vU=position.xy*2.-1.;vec3 p=aAt;p.x+=uDrift*60.;vec4 m=viewMatrix*vec4(p,1.);m.xy+=vU*aPuff.xy;vW=p;vI=vec4(aPuff.zw,ss(40.,130.,-m.z),0.);gl_Position=vI.z>.004?projectionMatrix*m:vec4(2.,2.,2.,1.);}`
export const PUFF_FRAG = AIR + `varying vec2 vU;varying vec4 vI;varying vec3 vW;uniform sampler2D uCloud;
void main(){float r=dot(vU,vU);if(r>1.||vI.z<=0.)discard;vec4 t=texture2D(uCloud,vU*vec2(.24,.13)+vI.x*vec2(.37,.61)),t2=texture2D(uCloud,vU*vec2(.62,.36)+vI.x*.7);
 float a=ss(.34,.95,(t.w*.75+t2.w*.32)*1.10-.55*r+.10)*(1.-r)*vI.z;float lit=clamp(.38+(t2.w-.5)*.9+(t.w-.5)*.5+vU.y*.9,0.,1.);vec3 c=mix(vec3(.034,.016,.070),mix(vec3(.095,.036,.115),vec3(.62,.19,.145),vI.y),lit);
 float dist=distance(cameraPosition,vW);gl_FragColor=vec4(far(c,vW,dist),a*.9);}`
// Mist that pours from the edges of the wings and lies under the island. aMist: size, which place, a number, 0 under the island or 1 from the wings.
export const MIST_VERT = `attribute vec3 aAt;attribute vec4 aMist;varying vec2 vU;varying vec3 vI,vW;uniform float uT,uPour,uWind;
void main(){vU=position.xy*2.-1.;float wing=aMist.w,age=fract(uT*(wing>.5?.16:.035)+aMist.z);vec3 p=aAt;if(wing>.5){p.x+=age*26.;p.y-=age*age*30.;}else{p.y-=age*9.;p.x+=uWind*age*40.;}
 vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vec4 m=viewMatrix*w;float s=aMist.x*(.55+1.1*age);m.xy+=vU*s*mix(vec2(1.25,.8),vec2(1.9,.9),wing);vI=vec3(sin(age*3.14159)*mix(.30,.40*uPour,wing)*ss(25.,70.,-m.z),aMist.z,wing);gl_Position=vI.x>.004?projectionMatrix*m:vec4(2.,2.,2.,1.);}`
export const MIST_FRAG = AIR + `varying vec2 vU;varying vec3 vI,vW;uniform sampler2D uCloud;
void main(){float r=dot(vU,vU);if(r>1.||vI.x<.003)discard;float t=texture2D(uCloud,vU*.17+vI.y*vec2(3.7,1.9)).x;float a=(1.-r)*(1.-r)*ss(.2,.85,t)*vI.x;gl_FragColor=vec4(far(mix(vec3(.20,.075,.17),vec3(.55,.20,.17),vI.z*.7),vW,distance(cameraPosition,vW)),a);}`
