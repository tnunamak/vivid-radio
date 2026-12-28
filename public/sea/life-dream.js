// The invented swimmers: four bodies that belong to no sea. Each is a handful of soft sheets, and the whole creature is worked out in the
// vertex shader from (across, along, which limb), so all of it can flow; normals come from the moving surface itself.
//   silk   four veils that whirl open round a knot       petal  two rings of petals that take turns to row
//   moth   four round fans of veins and lamps   plume  a rowing back of paired feathers   bone   a spine and open ribs with a running fin, nothing between them
// moth and plume have two gestures that no wild one makes: drive under 0, their wings reach forward, all of it at -1; drive over 2, they fold back to a point, all of it at 4 (river-belief.js).
// They are lit from inside: a hot heart, fine shining veins and small lamps behind thin skin that lets the distance through. Six pairs of
// colours, one for a party. How bright they are follows water.burst, the ones near the lead first.
import * as THREE from "/vendor/three-160.module.js"
import {forms} from "./life-sight.js"

const COMMON = /* glsl */`
attribute vec3 aAt; attribute float aPart; attribute vec4 iPos,iDir,iMove;
varying vec3 vP,vN; varying vec4 vA; varying float vSeed;
#if defined(CORNERS)&&!defined(CASTS)
varying vec3 vPlain,vRich,vWet,vGlow,vAir; varying vec2 vInk; 
#define fwidth(x) .01
float fil(float g,float w){return 0.;}
float thinAt(float u,float v,float k,float part,out float ao){ // the same words as the skin's, with no fine lines
  vec3 a=vec3(0.),hot=a,body=a,gem=a; float hue=0.,lampy=0.,line=0.,core=0.,clear=0.,thin=.9; ao=1.; WORDS
  return thin; }
#endif
float ph,drive,bend,wide; const float PI=3.14159265;
vec2 arc(float a,float c,float l){ c=abs(c)<.05?.05:c; return vec2(sin(a)-sin(a-c*l),cos(a-c*l)-cos(a))/c; } // a limb of even curve: how far along its first heading's axis and how far out
vec3 tube(vec3 c,float r,float u,float flat_){ float a=u*2.*PI; return c+vec3(0.,sin(a)*r,cos(a)*r*flat_); }
SHAPE
vec3 S(vec3 at,float part){ vec3 q=shape(at.x,at.y,at.z,part); float s=.5-q.x; q.z+=bend*(s-.2)*abs(s-.2)*.5; return q; }
void main(){
  ph=iMove.x; drive=iMove.y; bend=iMove.z; vSeed=iMove.w; wide=length(iPos.xyz-cameraPosition)/max(iPos.w,.01)*.0011;
  vec3 q=S(aAt,aPart); vec2 e=vec2(aAt.x>.5?-.01:.01,aAt.y>.5?-.01:.01); vec3 n=cross(S(aAt+vec3(e.x,0.,0.),aPart)-q,S(aAt+vec3(0.,e.y,0.),aPart)-q)*sign(e.x*e.y); n/=max(length(n),1e-7);
  vec3 F=iDir.xyz,R=normalize(cross(F,vec3(0.,1.,0.))+vec3(1e-5,0.,0.)),U=cross(R,F); float c=cos(iDir.w),s=sin(iDir.w); vec3 U2=U*c+R*s,R2=R*c-U*s;
  vP=iPos.xyz+(F*q.x+U2*q.y+R2*q.z)*iPos.w; vN=F*n.x+U2*n.y+R2*n.z; vA=vec4(aAt.xy,aAt.z,aPart); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
#if defined(CORNERS)&&!defined(CASTS)
  vec3 V=normalize(cameraPosition-vP),N=normalize(vN+V*1e-3)*.9999; if(dot(N,V)<0.) N=-N; float ao,thin=thinAt(aAt.x,aAt.y,floor(aAt.z+.5),aPart,ao);
  Lit l=seaLit(N,V,vP,thin,ao); vPlain=l.plain; vRich=l.rich; vWet=l.wet; vGlow=l.glow; vInk=vec2(l.ink,l.sung); vAir=seaScatter(-V);
#endif
}`
const FRAG = /* glsl */`
#ifdef CORNERS
varying vec3 vPlain,vRich,vWet,vGlow,vAir; varying vec2 vInk;
#endif
varying vec3 vP,vN; varying vec4 vA; varying float vSeed; uniform float uFar,uBurst,uWas;
// a fine line where fract(g) is one half, w wide in cells; gone before it is smaller than a pixel
float fil(float g,float w){ float px=fwidth(g); return (1.-smoothstep(w,w+px*1.3+.01,abs(fract(g)-.5)))*(1.-smoothstep(.22,.6,px)); }
void main(){
  vec3 V=normalize(cameraPosition-vP),N=normalize(vN+V*1e-3)*.9999; if(dot(N,V)<0.) N=-N; float u=vA.x,v=vA.y,k=floor(vA.z+.5),part=vA.w;
  // hot: the light it carries inside. body: what that light shines through. Six pairs, one for each party.
  vec3 hot,body; float s6=floor(fract(vSeed)*5.999);
  // dark skins, and light of two hues far from each other; most of the light is warm, so that nothing drowns in a blue place
  vec3 gem; if(s6<.5){hot=vec3(1.35,.32,.12);body=vec3(.16,.02,.15);gem=vec3(.25,.95,1.1);} else if(s6<1.5){hot=vec3(1.3,.68,.14);body=vec3(.20,.03,.07);gem=vec3(.95,.25,1.1);} else if(s6<2.5){hot=vec3(.16,1.0,.80);body=vec3(.17,.02,.10);gem=vec3(1.35,.42,.16);}
  else if(s6<3.5){hot=vec3(1.25,.20,.62);body=vec3(.07,.03,.18);gem=vec3(1.3,.80,.20);} else if(s6<4.5){hot=vec3(.80,1.05,.18);body=vec3(.02,.10,.07);gem=vec3(1.3,.25,.60);} else {hot=vec3(1.25,.62,.42);body=vec3(.10,.03,.17);gem=vec3(.45,.60,1.35);}
  float hue=0.,lampy=0.; vec3 a=body; float line=0.,core=0.,clear=0.,thin=.9,ao=1.;
  SKIN
  float rim=pow(max(1.-abs(dot(N,V)),0.),2.5),L=distance(vP,cameraPosition); vec3 rd=-V;
#ifdef CORNERS
  vec3 air=vAir,col=seaDyed(Lit(vPlain,vRich,vWet,vGlow,vInk.x,vInk.y),a);
#else
  vec3 air=seaScatter(rd),col=seaLight(a,N,V,vP,thin,ao);
#endif
  col=mix(col,air*.85+a*.22,clear*(1.-rim)*(1.-line)); // thin skin lets the distance through
  float b=mix(uBurst,uWas,smoothstep(6.,38.,distance(vP,uHeroPos))),up=.58+.85*b; // the near ones brighten first
  vec3 lit=mix(hot,gem,hue); vec3 e=(mix(lit,vec3(max(lit.r,max(lit.g,lit.b))),.25*line)*line*1.05+hot*core*.85+body*core*.35+mix(hot,gem,.5)*rim*.30+gem*lampy*1.5)*up;
  col+=e*mix(1.,.55,uPale);
  col=seaFog(col,mix(cameraPosition,vP,.7)); col=mix(col,air,smoothstep(uFar*.72,uFar,L)); if(any(isnan(col))||any(isinf(col))) col=body; gl_FragColor=vec4(clamp(col,0.,60.),1.);
}`

// parts: [id, limbs, across, along] at full detail, and the same for a phone
export const dreams = {
  silk: {size: 1.5, long: 1.7, rate: 2.3, speed: .5, roam: 2.2, group: [1, 2], far: 62,
    fine: [[0, 1, 18, 22], [1, 4, 10, 54], [2, 1, 8, 40]], small: [[0, 1, 10, 10], [1, 4, 5, 26], [2, 1, 4, 18]],
    shape: /* glsl */`vec3 shape(float u,float v,float k,float part){
      if(part<.5){ float r=.03*pow(max(sin(PI*pow(v,.62)),0.),.8); return tube(vec3(.40-.16*v,.012*sin(ph-v*2.),0.),r,u,.8); }
      if(part>1.5){ float w=(.012+.07*sin(PI*pow(v,.7)))*(1.-.7*v); return vec3(.26-.72*v,.05*v*sin(ph-v*5.5)+(u-.5)*w*2.,.09*v*sin(ph*.5-v*4.)); }
      // four veils whirl open round a knot, like a skirt in a turn; no head goes before and nothing trails straight
      float late=ph-v*4.6-k*.4,swirl=k*1.5708+2.7*v+ph*.3,odd=mod(k,2.),L=mix(.95,.66,odd),r=.02+(.50-.08*odd)*pow(v,.75)*(.78+.22*sin(late)); float w=(.03+.19*pow(max(sin(PI*pow(v,.6)),0.),.9))*(1.-.25*v);
      vec3 rad=vec3(0.,cos(swirl),sin(swirl)),tan_=vec3(0.,-sin(swirl),cos(swirl)),c=vec3(.34-L*v+.10*v*sin(late*.8+k),0.,0.)+rad*r; float tw=.5+.9*v+.5*sin(late*.7+k)*v,x=(u-.5)*w*2.;
      return c+tan_*cos(tw)*x+vec3(sin(tw)*x,0.,0.)+rad*(.02*sin(u*9.+v*13.-ph*1.4)*v-abs(u-.5)*w*.35); }`,
    skin: `if(part<.5){ a=mix(hot*.6,body,smoothstep(.2,.9,v)); core=1.-smoothstep(.1,.7,v); thin=.5; }
      else { float e=min(u,1.-u); a=mix(hot*.35+body*.5,body*1.2,smoothstep(0.,.5,v)); core=exp(-v*4.)*.9; float f=fil(u*7.+.5+sin(v*6.)*.4,.045); line=max(f*(.75-.45*v),(1.-smoothstep(0.,.02+fwidth(u)*1.4,e))*(.35+.6*v)); clear=.5*smoothstep(.1,.8,v)*(1.-f); }`},
  petal: {size: .8, long: .8, rate: 2.6, speed: .42, roam: 1.5, group: [2, 3], far: 62,
    fine: [[0, 1, 16, 16], [1, 14, 8, 18], [2, 5, 4, 26]], small: [[0, 1, 9, 8], [1, 14, 4, 8], [2, 5, 3, 10]],
    shape: /* glsl */`vec3 shape(float u,float v,float k,float part){
      if(part<.5){ float r=.036*pow(max(sin(PI*pow(v,.8)),0.),.7); return tube(vec3(.46-.22*v,0.,0.),r,u,1.); }
      if(part>1.5){ float a=k*1.2566+.4,x=(u-.5)*.012*(1.-v)+0.; float w=(k<2.5?.55:.8); return vec3(.27-w*v,cos(a)*(.02+.05*v)+.05*v*sin(ph*.5-v*5.+k)+x,sin(a)*(.02+.05*v)+.05*v*cos(ph*.45-v*4.+k*2.)+x); }
      float odd=mod(k,2.),a=k*.448799,t=ph+odd*PI,beat=.5+.5*sin(t+.55*sin(t)); // a slow opening and a quicker pull, one ring after the other
      float A=mix(mix(.78,1.6,beat),.62,drive),C=mix(-.55+1.3*(.5+.5*sin(t-1.25)),1.75,drive), // drive is fear here: the petals shut into a bud
      L=mix(.46,.36,odd)*(1.-.25*drive); vec2 q=arc(A,C,v)*L; float w=.128*pow(max(sin(PI*pow(v*.93+.02,1.15)),0.),.62)*(1.-.18*odd)+.006,x=(u-.5)*2.,cup=-x*x*w*.7;
      vec3 rad=vec3(0.,cos(a),sin(a)),tan_=vec3(0.,-sin(a),cos(a)); float h=A-C*v; vec3 nn=vec3(sin(h),0.,0.)+rad*cos(h); return vec3(.36-odd*.05-q.x,0.,0.)+rad*(.035+q.y)+tan_*x*w+nn*(cup+.012*x*sin(v*9.-ph)); }`,
    skin: `if(part<.5){ a=hot*.6; core=.9; thin=.5; } else if(part>1.5){ a=body; line=.25+.75*smoothstep(.9,.97,v); }
      else { float x=(u-.5)*2.,e=min(u,1.-u),odd=mod(k,2.); a=mix(hot*.55,mix(body*1.5,body*.9+hot*.12,odd),smoothstep(0.,.6,v)); core=exp(-v*3.4)*1.1; ao=.55+.45*smoothstep(0.,.45,v);
        float mid=(1.-smoothstep(.02,.03+fwidth(x)*1.3,abs(x)))*(1.-smoothstep(.85,1.,v)),f=fil(v*9.-abs(x)*2.6*(1.-.4*v),.05)*smoothstep(.04,.2,abs(x))*(1.-smoothstep(.75,.95,abs(x))); // a midrib and side veins that run out and forward
        line=max(max(mid*.9,f*(.7-.35*v)),(1.-smoothstep(0.,.018+fwidth(u)*1.3,e))*(.3+.5*v)); clear=.45*smoothstep(.25,.9,v)*(1.-f); }`},
  // moth: each wing is a fan. u runs round it from the front edge to the back, v from the root out, so veins are lines of even u and the edge is round
  moth: {size: 1.25, long: 1.2, rate: 3.1, speed: .7, roam: 2.6, group: [1, 2], far: 62,
    fine: [[0, 1, 16, 22], [1, 4, 40, 18], [2, 2, 6, 24]], small: [[0, 1, 7, 8], [1, 4, 18, 8], [2, 2, 3, 8]],
    shape: /* glsl */`vec3 shape(float u,float v,float k,float part){ float heave=-.035*sin(ph);
      if(part<.5){ float r=.050*pow(max(sin(PI*pow(v,.55)),0.),.8)*(1.-.35*v)*(1.+.10*sin(v*44.)*smoothstep(.3,.5,v)); return tube(vec3(.34-.66*v,heave*(1.-v)+.05*v*v*sin(ph-2.2),0.),r,u,.9); }
      float side=mod(k,2.)<.5?1.:-1.;
      if(part>1.5){ float w=.040*pow(max(sin(PI*pow(v,.6)),0.),.8)+.002; return vec3(.32+.22*sin(v*1.5)+(u-.5)*w,.02+.16*v*v+heave+.02*v*sin(ph-1.),side*(.02+.20*v)+(u-.5)*w*side*2.); }
      float hind=k<1.5?0.:1.,late=ph-hind*.7-v*.55,fold=clamp(drive*.5-1.,0.,1.),open=clamp(-drive,0.,1.),still=1.-.85*max(fold,open),a=mix(mix(mix(1.02,-.20,u),mix(.02,-1.34,u),hind)+open*mix(.32,.5,hind),mix(mix(-1.2,-1.5,u),mix(-1.3,-1.6,u),hind),fold);
      float r=mix(.80-.22*pow(abs(u-.22)*1.25,1.6),.52+.10*sin(u*3.),hind)*(.94+.06*abs(cos(PI*6.*u))),tail=hind*exp(-pow((u-.80)/.085,2.)); r+=.40*tail; float x=r*v*sin(a),out_=r*v*cos(a),span=mix(.80,.56,hind);
      float A=(.14+.70*sin(late)*(.6+.4*clamp(drive,0.,2.)))*still,C=(.95*sin(late-1.2)+.10)*still; vec2 q=arc(A,-C,out_/span)*span;
      float lift=q.y-x*.30*cos(late)*v+.022*v*v*sin(u*21.-ph*2.+k)+.03*v*(1.-v)*cos(PI*12.*u)*.5+tail*v*v*.10*sin(ph-2.4);
      return vec3(x+.10-hind*.12,heave+.012-hind*.014+lift,side*(.012+q.x)); }`,
    skin: `if(part<.5){ a=mix(hot*.5,body,smoothstep(.2,.9,v)); a*=.75+.25*sin(v*44.); core=.75*(1.-smoothstep(.1,.9,v)); line=.35*(1.-smoothstep(.1,.35,abs(fract(v*7.)-.5))); thin=.4; } else if(part>1.5){ a=body; line=.3+.6*smoothstep(.75,1.,v); core=.3; }
      else { float g=u*6.+.5,w=.030/(v+.12); a=mix(hot*.55,mix(body*1.6,body*.8,smoothstep(.45,.95,v)),smoothstep(.02,.5,v)); core=exp(-v*3.6);
        float vein=fil(g,w),twig=fil(g*2.+.5+sin(v*17.)*.10,w*1.1)*smoothstep(.34,.46,v)*.6,web=fil(v*13.+cos((fract(g)-.5)*6.283)*.55,.045)*smoothstep(.3,.5,v)*.35; vec2 q=vec2((fract(u*6.)-.5)*v*1.05,(v-.80)*4.2); float d=length(q),px=fwidth(d),lamp=1.-smoothstep(.17,.18+px,d),ring=1.-smoothstep(.025,.04+px,abs(d-.27));
        a=mix(a,body*.25,(1.-smoothstep(.27,.28+px,d))*.8); lampy=lamp; line=max(max(vein*(.95-.45*v),max(twig,web)*(1.-lamp)*smoothstep(.27,.30,d)),max(ring*.6,smoothstep(.955,.985,v)*.8)); clear=.5*smoothstep(.15,.6,v)*(1.-smoothstep(.75,.95,v)*.5)*(1.-lamp)*smoothstep(.2,.3,d); }`},
  // plume: a long back that swims in waves and rows with paired feathers, a crest of small lamps before and three streamers behind
  plume: {size: 2.6, long: 1.3, rate: 2.2, speed: .8, roam: 3, group: [1, 2], far: 62,
    fine: [[0, 1, 10, 56], [1, 36, 6, 16], [2, 5, 6, 18], [3, 3, 4, 26]], small: [[0, 1, 5, 24], [1, 24, 3, 6], [2, 5, 3, 8], [3, 3, 2, 10]],
    shape: /* glsl */`vec3 spine(float s){ return vec3(.5-s,.07*s*sin(ph*.45-s*4.5),(.02+.10*s)*sin(ph*.7-s*6.5)); }
      vec3 shape(float u,float v,float k,float part){
      if(part<.5) return tube(spine(v),.021*pow(max(sin(PI*pow(v,.34)),0.),.7)+.0015,u,1.);
      if(part>2.5){ vec3 c=spine(1.); float w=.022*pow(max(sin(PI*pow(v,.75)),0.),.8),t=k-1.; return c+vec3(-.42*v,.07*v*sin(ph*.5-v*5.+t)+t*.05*v,.10*v*sin(ph*.7-6.5-v*4.+t*.6)+(u-.5)*w*2.); }
      if(part>1.5){ float a=(k-2.)*.55; vec3 c=spine(0.); float r=.0022+.011*smoothstep(.80,.92,v)*sqrt(max(1.-v,0.)*8.); c+=vec3(.12*sin(v*2.4)-.07*v,.15*v*cos(a)+.01*sin(ph+k)*v,.15*v*sin(a)); return tube(c,max(r,wide*.7),u,1.); }
      float i=floor(k*.5),side=mod(k,2.)<.5?1.:-1.,f=(i+.5)/PAIRS,s=.07+.80*f,beat=ph-f*4.6,len=.33*pow(max(sin(PI*pow(f*.90+.08,.62)),0.),.75)+.03;
      float fold=clamp(drive*.5-1.,0.,1.),open=clamp(-drive,0.,1.),A=(.20+.62*sin(beat)-.45*v*cos(beat))*(1.-.8*max(fold,open)),sweep=mix(mix(.35+.55*f+.35*v,1.45,fold),.2*f-.35-.5*v,open); len*=1.+.35*open; float w=.038*pow(max(sin(PI*pow(v*.94+.03,.72)),0.),.65)*(1.-.35*f),x=(u-.5)*2.;
      vec3 d=vec3(-sin(sweep),cos(sweep)*sin(A),side*cos(sweep)*cos(A)); return spine(s)+d*len*v+vec3(cos(sweep),0.,side*sin(sweep))*x*w+vec3(0.,-x*x*w*.45,0.); }`,
    skin: `if(part<.5){ a=mix(hot*.5,body*1.3,smoothstep(0.,.7,v)); core=.35+.5*(1.-smoothstep(0.,.5,v)); line=.7*(1.-smoothstep(.12,.3,abs(fract(v*18.)-.5)))*(1.-smoothstep(.3,.7,fwidth(v*18.))); thin=.4; } else if(part>2.5){ float e=min(u,1.-u); a=body*1.3; line=max((1.-smoothstep(0.,.05+fwidth(u),e))*.5,fil(u*2.,.06)*.6)*(1.-.5*v); clear=.4; }
      else if(part>1.5){ a=body; lampy=smoothstep(.80,.9,v); line=.3; }
      else { float f=(floor(k*.5)+.5)/PAIRS,x=(u-.5)*2.,e=min(u,1.-u); a=mix(mix(hot*.5,body*mix(1.1,.6,f),smoothstep(0.,.5,v)),gem*.30+body*.3,smoothstep(.55,1.,v)*(.35+.65*f)); core=exp(-v*3.8)*.9; ao=.62+.38*(1.-x*x); hue=smoothstep(.30,.85,v);
        float mid=(1.-smoothstep(.05,.07+fwidth(x)*1.3,abs(x)))*(1.-.4*v),barb=fil(v*15.-abs(x)*1.6,.07)*.55; vec2 q=vec2(x*.55,(v-.84)*4.); float d=length(q),lamp=1.-smoothstep(.20,.22+fwidth(d),d); lampy=lamp;
        line=max(max(mid*.8,barb*.7),(1.-smoothstep(0.,.05+fwidth(u),e))*.3)*(1.-lamp)*(.35+.65*smoothstep(.25,.7,abs(fract(f*3.+.2)-.5)*2.)); clear=.45*smoothstep(.1,.6,v)*(1.-lamp)*(1.-barb); }`},
  bone: {size: 2.3, long: 1, rate: 2.7, speed: .55, roam: 2.8, group: [1, 2], far: 62,
    fine: [[0, 1, 8, 70], [1, 2, 6, 90], [2, 26, 26, 5], [3, 1, 14, 14]], small: [[0, 1, 5, 36], [1, 2, 3, 44], [2, 16, 14, 3], [3, 1, 8, 8]],
    shape: /* glsl */`vec3 spine(float s){ return vec3(.5-s,.03*s*sin(ph*.5-s*4.),(.035+.10*s)*sin(ph-s*7.5)); }
      float leaf(float s){ return .17*pow(max(sin(PI*pow(clamp(s,0.,1.),.72)),0.),.85)*(1.-.25*s); }
      vec3 shape(float u,float v,float k,float part){
      if(part>2.5){ float r=.030*pow(max(sin(PI*v),0.),.6); return tube(vec3(.525-.075*v,0.,.035*sin(ph)),r,u,.8); }
      if(part<.5) return tube(spine(v*.99+.01),max(.0085*(1.-.8*v),wide),u,1.);
      if(part<1.5){ float up=k<.5?1.:-1.,s=.10+.90*v,h=leaf(s),w=.05*pow(max(sin(PI*pow(v,.6)),0.),.6)*(1.-.5*v); vec3 c=spine(s); c.x-=.06; float o=h+u*w; c.y+=up*o; c.z+=.02*u*sin(ph*2.-s*30.)+.012*sin(ph*2.-s*30.-1.); return c; }
      float s=.07+.84*(k+.5)/RIBS,h=leaf(s),a=u*2.*PI,r=max(.0036*(1.-.4*s),wide*.8); vec3 c=spine(s),dir=vec3(0.,sin(a),cos(a)*.30); float b=v*2.*PI; return c+vec3(-.06*sin(a)*sin(a)-0.,dir.y*h,dir.z*h)+normalize(vec3(0.,dir.y,dir.z*2.)+1e-5)*cos(b)*r+vec3(1.,0.,0.)*sin(b)*r; }`,
    skin: `if(part>2.5){ a=hot*.4+body*.5; core=.7*smoothstep(1.,.2,v); thin=.6; } else if(part<.5){ a=body*1.3; line=.35+.65*pow(.5+.5*sin(v*16.-uTime*1.1),6.); } else if(part<1.5){ a=mix(body*1.5,hot*.5,u); line=max(fil(v*46.,.09)*.7,smoothstep(.86,.95,u)); clear=.4*(1.-u); }
      else { a=body*1.2+hot*.15; float s=(vA.z+.5)/RIBS; line=.25+.6*pow(.5+.5*sin(s*16.-uTime*1.1),6.); }`},
}
function grid(parts) {
  const at = [], part = [], index = []
  for (const [id, limbs, nu, nv] of parts) for (let k = 0; k < limbs; k++) { const base = part.length
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { at.push(i / nu, j / nv, k); part.push(id) }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * (nv + 1) + j, b = a + nv + 1; index.push(a, b, a + 1, b, b + 1, a + 1) } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("aAt", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("position", g.attributes.aAt); g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1)); g.setIndex(index); return g
}
export function dreamMesh(ctx, kind, n, fine, glow) {
  const {water} = ctx, d = dreams[kind], parts = d.fine, half = d.small.map(([id, limbs, nu, nv]) => [id, limbs, Math.max(3, Math.round(nu * .5)), Math.max(3, Math.round(nv * .5))])
  const ribs = (parts.find(p => p[0] === 2) ?? [0, 1])[1], pairs = p => (p.find(x => x[0] === 1) ?? [0, 2])[1] / 2
  const make = list => { const g = grid(list), a = g.attributes.aAt, b = g.attributes.aPart; // the coarser forms have fewer ribs and feathers, spread over the same body
    for (const id of kind === "bone" ? [2] : kind === "plume" ? [1] : []) { const have = list.find(p => p[0] === id)[1], all = parts.find(p => p[0] === id)[1]; if (have !== all) for (let i = 0; i < b.count; i++) if (b.getX(i) === id) { const k = a.getZ(i); a.setZ(i, id === 1 ? 2 * Math.floor((Math.floor(k / 2) + .5) * all / have) + k % 2 : (k + .5) * all / have - .5) } } return g }
  const fill = s => s.replaceAll("RIBS", ribs.toFixed(1)).replaceAll("PAIRS", pairs(parts).toFixed(1)), material = new THREE.ShaderMaterial({side: THREE.DoubleSide, defines: fine ? {} : {CORNERS: 1}, uniforms: {...water.uniforms, ...glow, uFar: {value: d.far}}, vertexShader: water.glsl + fill(COMMON.replace("SHAPE", d.shape).replace("WORDS", d.skin)), fragmentShader: water.glsl + fill(FRAG.replace("SKIN", d.skin))})
  return forms([make(d.fine), make(d.small), make(half)], material, n, fine ? [210, 60] : [260, 90]) // on a phone the finest is for the great one that comes near: its corners carry the light
}
