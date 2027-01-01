// Sky and the cloth itself: exact-geometry pattern, streams, pool, borders.
export const SKY = `
uniform float uT,uDusk,uStar,uSeed;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float ridge(float x){return .030+.016*sin(x*2.1+1.3)+.010*sin(x*5.7+.4)+.005*sin(x*13.0+2.0);}
vec3 sky(vec3 d){
 d=normalize(d);
 float h=d.y, az=atan(d.x,-d.z);
 vec3 zen=mix(vec3(.010,.012,.045),vec3(.004,.006,.026),uDusk);
 vec3 mid=mix(vec3(.055,.030,.085),vec3(.028,.018,.058),uDusk);
 vec3 hor=mix(vec3(.30,.115,.055),vec3(.17,.065,.045),uDusk);
 vec3 col=mix(hor,mid,smoothstep(-.01,.14,h));
 col=mix(col,zen,smoothstep(.10,.55,h));
 // One warm light low at the horizon, a little left of centre; it never moves.
 float glow=exp(-pow((az+.10)*2.6,2.))*exp(-max(h,0.)*7.5);
 col+=vec3(.55,.22,.07)*glow*(1.-.45*uDusk);
 col+=vec3(.10,.045,.10)*exp(-max(h,0.)*3.2)*(1.-uDusk*.5);
 // A low line of far mountains, one silhouette against the last light.
 float m=ridge(az);
 float mount=1.-smoothstep(m-.0016,m+.0016,h);
 vec3 rock=mix(vec3(.016,.012,.038),vec3(.008,.007,.024),uDusk);
 rock+=vec3(.20,.075,.028)*exp(-abs(h-m)*90.)*exp(-pow((az+.10)*2.2,2.));
 col=mix(col,rock,mount*smoothstep(-.02,.004,h));
 // The first star, high and a little right; its twin will lie in the pool.
 vec2 sp=vec2(az-.34,h-.42);
 float star=exp(-dot(sp,sp)*26000.)+ .35*exp(-abs(sp.x)*900.-abs(sp.y)*26000.)
   +.35*exp(-abs(sp.y)*900.-abs(sp.x)*26000.);
 col+=vec3(1.9,1.75,1.45)*star*uStar;
 // A few fainter stars as dusk deepens, fixed, never pulsing together.
 vec2 g=vec2(az,asin(clamp(h,-1.,1.)))*64.;
 vec2 id=floor(g),f=fract(g),k=vec2(hash(id),hash(id+7.31));
 float pin=1.-smoothstep(.02,.09,length(f-mix(vec2(.25),vec2(.75),k)));
 col+=vec3(.30,.34,.45)*pin*step(.972,k.x)*uDusk*smoothstep(.12,.4,h);
 return col;
}`
export const GROUND_V = `
uniform float uFrontFar,uFrontNear,uRollZ,uStir;
varying vec3 vW;
float halfWAt(float z){
 float ageFar=clamp((z-uFrontFar)/340.,0.,1.);
 float ageNear=clamp((uFrontNear-z)/120.,0.,1.);
 float age=min(ageFar,ageNear);
 return mix(8.,268.,age*age*(3.-2.*age));
}
void main(){
 vec3 p=position;
 float hw=halfWAt(p.z);
 // Desert: broad soft swells far out, calm near the middle.
 float dune=(sin(p.x*.004+1.7)*sin(p.z*.003-.6)*9.+sin(p.x*.011-p.z*.006)*2.4)
   *smoothstep(120.,700.,length(p.xz-vec2(0.,-80.)));
 float blend=(1.-smoothstep(hw-15.,hw+45.,abs(p.x)))
   *smoothstep(uFrontFar-30.,uFrontFar+20.,p.z)*(1.-smoothstep(uFrontNear-20.,uFrontNear+30.,p.z));
 float y=dune*(1.-blend);
 // The rolling wave: one long ridge at each front, the cloth still turning over.
 float waveFar=exp(-pow((p.z-uFrontFar)/17.,2.))*7.5;
 float waveNear=exp(-pow((p.z-uFrontNear)/11.,2.))*4.5;
 float across=1.-smoothstep(hw*.82,hw,abs(p.x));
 y+=(waveFar+waveNear)*across*step(abs(p.x),hw+30.);
 y+=blend*.35;
 // The free end stirs beside the roll before the release.
 float nearRoll=exp(-pow((p.z-uRollZ)/16.,2.))*exp(-pow(p.x/14.,2.));
 y+=nearRoll*uStir*.5*sin(p.x*.8-uFrontNear*.0);
 vW=vec3(p.x,y,p.z);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,y,p.z,1.);
}`
export const GROUND_F = `
uniform float uT,uFrontFar,uFrontNear,uThread,uRise,uDusk,uKick,uSeed,uStar;
uniform vec3 uEye;
varying vec3 vW;
const float POOLZ=-300.;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float halfWAt(float z){
 float ageFar=clamp((z-uFrontFar)/340.,0.,1.);
 float ageNear=clamp((uFrontNear-z)/120.,0.,1.);
 float age=min(ageFar,ageNear);
 return mix(8.,268.,age*age*(3.-2.*age));
}
// One rosette: petals round a heart, exact polar geometry.
float rosette(vec2 q,float petals){
 float r=length(q),a=atan(q.y,q.x);
 float petal=.62+.38*cos(a*petals);
 float ring=1.-smoothstep(.05,.16,abs(r-.52*petal));
 float heart=1.-smoothstep(.16,.22,r);
 float dots=(1.-smoothstep(.03,.10,abs(r-.86)))*step(.55,.5+.5*cos(a*petals*2.));
 return max(ring,max(heart,dots*.8));
}
// A spiral arabesque stem: one Archimedean arm, mirrored by the caller.
float spiral(vec2 q){
 float r=length(q),a=atan(q.y,q.x);
 float arm=abs(sin(a*2.+r*7.5));
 float line=(1.-smoothstep(.06,.30,arm))*(1.-smoothstep(.55,1.05,r))*smoothstep(.02,.16,r);
 float leaf=rosette(q-vec2(.62,.30),6.)*.8+rosette(q+vec2(.62,.30),6.)*.8;
 return max(line,leaf);
}
vec3 carpetPattern(vec2 p,float hw,float detail){
 // p in metres on the cloth. True order: borders, field, streams, pool.
 vec3 madder=vec3(.150,.020,.014), indigo=vec3(.010,.016,.062), gold=vec3(.34,.20,.052);
 vec3 ivory=vec3(.30,.24,.16), teal=vec3(.012,.075,.070), deepRed=vec3(.085,.010,.012);
 float edge=hw-abs(p.x);               // metres in from the side border
 float endFar=p.y-uFrontFar, endNear=uFrontNear-p.y;
 float rim=min(edge,min(endFar,endNear));
 vec3 col=indigo;
 // The field: medallion cells, mirrored in both axes, spiral stems between.
 vec2 cell=vec2(44.,44.);
 vec2 g=vec2(abs(p.x),abs(p.y-POOLZ));
 vec2 f=fract(g/cell)-.5;
 vec2 q=f*2.;
 float med=rosette(q*.92,8.);
 float spir=spiral(vec2(abs(q.x),abs(q.y))*.95);
 float lattice=(1.-smoothstep(.02,.055,abs(abs(f.x)-abs(f.y))))*.5;
 col=mix(col,deepRed,smoothstep(.5,.9,med)*.55);
 col=mix(col,gold,med*.85*detail);
 col=mix(col,teal,spir*.55*detail);
 col=mix(col,ivory,lattice*.35*detail);
 // Cypresses woven in rows flanking the streams: dark teardrops, gold tips.
 float rowX=abs(abs(p.x)-26.);
 float treeRow=exp(-pow(rowX/4.5,2.));
 float along=fract((p.y-POOLZ)/36.);
 float tear=treeRow*(1.-smoothstep(.12,.5,abs(along-.5)))*(1.-smoothstep(2.,9.,abs(abs(p.x)-26.)));
 col=mix(col,vec3(.006,.045,.030),clamp(tear,0.,1.)*.9);
 col+=gold*exp(-pow(rowX/1.4,2.))*(1.-smoothstep(0.,.06,abs(along-.16)))*.5*detail;
 // Four streams meeting in the pool: real water carrying the sky.
 float streamW=7.5;
 float inStream=max(1.-smoothstep(streamW-1.2,streamW+.6,abs(p.x)),
                    1.-smoothstep(streamW-1.2,streamW+.6,abs(p.y-POOLZ)));
 float poolR=length(vec2(p.x,(p.y-POOLZ)*1.0));
 float inPool=1.-smoothstep(30.,33.,poolR);
 float water=max(inStream,inPool);
 vec3 skyRef=mix(vec3(.030,.035,.11),vec3(.16,.065,.10),exp(-abs(p.x)*.004));
 float flow=sin(p.y*.55-uT*1.4+sin(p.x*1.7)*1.2)*.5+.5;
 float flow2=sin(p.x*.55-uT*1.1+sin(p.y*1.3)*1.2)*.5+.5;
 float sparkle=pow(flow*flow2,6.)*(.25+.75*uRise);
 vec3 waterCol=skyRef+vec3(.30,.16,.06)*sparkle+vec3(.05,.10,.16)*pow(flow,8.)*.4;
 // The first star lying in the pool, with a fine cross of light.
 vec2 sp=vec2(p.x-4.,p.y-POOLZ+6.);
 float starRef=exp(-dot(sp,sp)*.55)+.3*exp(-abs(sp.x)*2.6-abs(sp.y)*.35)
   +.3*exp(-abs(sp.y)*2.6-abs(sp.x)*.35);
 waterCol+=vec3(1.5,1.35,1.05)*starRef*uStar*(.55+.45*sin(uT*.9)*.3+.7*uRise);
 // Gold banks where water meets wool.
 float bank=max(exp(-pow((abs(p.x)-streamW-1.6)/1.1,2.)),
                exp(-pow((abs(p.y-POOLZ)-streamW-1.6)/1.1,2.)));
 bank=max(bank,exp(-pow((poolR-34.)/1.6,2.)));
 col=mix(col,gold,clamp(bank,0.,1.)*.8);
 col=mix(col,waterCol,water);
 // Borders within borders, corners solved by the rim distance itself:
 // nested bands follow the rectangle, rosettes repeat along each band.
 float alongEdge=(edge<min(endFar,endNear))?p.y:p.x;
 float bandRos=rosette(vec2(fract(alongEdge/22.)-.5,(rim-13.)/22.)*2.2,8.);
 if(rim<26.){
   vec3 bcol=deepRed;
   bcol=mix(bcol,gold,step(abs(rim-2.2),.9));
   bcol=mix(bcol,indigo,step(rim,7.)*step(3.4,rim));
   bcol=mix(bcol,ivory,step(abs(rim-8.6),.8));
   bcol=mix(bcol,madder,step(rim,20.)*step(10.,rim));
   bcol=mix(bcol,gold,bandRos*.9*detail*step(rim,20.)*step(10.,rim));
   bcol=mix(bcol,teal,step(abs(rim-22.5),1.1));
   bcol=mix(bcol,gold,step(abs(rim-25.2),.8));
   col=bcol;
 }
 // Knots: a fine woven grain close by, averaged away far off.
 float knot=sin(p.x*9.0)*sin(p.y*9.0);
 col*=1.+.10*knot*detail*detail*detail;
 return col;
}
void main(){
 vec2 p=vW.xz;
 float dist=length(vW-uEye);
 float detail=exp(-dist*.006);
 float hw=halfWAt(p.y);
 float inCarpet=step(abs(p.x),hw)*step(uFrontFar,p.y)*step(p.y,uFrontNear);
 // Desert sand at last violet: broad ripple bands, fading with distance.
 float ripple=sin(p.x*.35+p.y*.9+sin(p.y*.05)*4.)*.5+.5;
 vec3 sand=mix(vec3(.030,.020,.045),vec3(.055,.034,.052),ripple*detail+.25);
 sand+=vec3(.10,.045,.02)*exp(-dist*.0016)*.6;
 // Threads creeping from the roll in the verse: fine curling roots of
 // madder and gold, reaching farther as uThread grows, still in the breath.
 vec2 tp=p-vec2(0.,-55.);
 float tr=length(tp*vec2(.55,1.));
 float ta=atan(tp.y,tp.x);
 float curl=abs(sin(ta*7.+tr*.85+sin(tr*.3)*2.));
 float thread=(1.-smoothstep(.03,.16,curl))*(1.-smoothstep(uThread*95.-14.,uThread*95.,tr))
   *smoothstep(2.,9.,tr);
 vec3 threadCol=mix(vec3(.30,.045,.03),vec3(.55,.32,.09),.5+.5*sin(ta*7.));
 sand+=threadCol*thread*(.35+.65*uThread)*(.8+.5*uKick);
 // The lamp's small pool of light on the sand beside the roll.
 float lampD=length(p-vec2(8.8,-53.));
 sand+=vec3(.42,.20,.06)*exp(-lampD*lampD*.045)*(1.-inCarpet*.75);
 vec3 col=sand;
 if(inCarpet>.5){
   vec3 cloth=carpetPattern(p,hw,detail);
   // One warm light low at the horizon rakes the cloth; near ground calm.
   float rake=.55+.75*exp(-max(-p.y-40.,0.)*.0016);
   float lampPool=exp(-lampD*lampD*.02)*.5;
   col=cloth*(rake*(1.-.35*uDusk)+lampPool);
   // The wave itself catches the light as it turns over.
   float wave=exp(-pow((p.y-uFrontFar)/17.,2.))+exp(-pow((p.y-uFrontNear)/11.,2.));
   col+=vec3(.20,.09,.035)*wave*clamp(1.-abs(p.x)/max(hw,1.),0.,1.);
 }
 col*=mix(.32,1.,smoothstep(5.,55.,dist));
 // Air: violet haze eats the far land into the horizon colour.
 float haze=1.-exp(-dist*.0011);
 col=mix(col,mix(vec3(.10,.045,.075),vec3(.05,.028,.06),uDusk),haze*.85);
 gl_FragColor=vec4(col,1.);
}`
