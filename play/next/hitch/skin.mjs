// The light and shadow passes use the same moving skin, including
// the jaw hinge, pleated gills and the lag in the feelers.
export const view = `
uniform vec4 camera;
uniform vec4 sun;
uniform vec4 axis;
vec2 pose(vec2 p) {return mat2(axis)*p;}
vec2 unpose(vec2 p) {return transpose(mat2(axis))*p;}
uniform float time;
uniform float tier;
vec4 project(vec3 p) {
  vec2 q = pose(p.xy-camera.xy)*camera.zw;
  return vec4(q.x,-q.y,-.067*p.z,1.-p.z*.052);
}
vec4 shadePosition(vec3 p) {
  vec2 q = p.xy+p.z*vec2(.49,.81)-camera.xy;
  return vec4(pose(q)*camera.zw*.76,-p.z*.105,1.);
}
`;

export const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 at;
layout(location=1) in vec3 orthogonal;
layout(location=2) in vec4 skin;
layout(location=3) in vec2 motion;
uniform highp sampler2D spine;
uniform vec4 face;
uniform vec4 urge;
uniform bool lightPass;
uniform float gulp;
uniform float links;
uniform vec3 aim;
uniform vec4 focus;
out vec2 glance;
out vec3 world;
out vec3 normal;
out vec2 uv;
out vec4 muscle;
flat out int kind;
`+view+`
void main() {
  float k=max(0.,skin.x);
  if(k>23.) k=23.+(k-23.)*(links-23.)/97.;
  glance=vec2(0.);
  // Linear filtering of float textures is not guaranteed on a phone.
  ivec2 j=ivec2(int(k),0), next=ivec2(min(int(links),j.x+1),0);
  vec4 link=mix(texelFetch(spine,j,0),texelFetch(spine,next,0),fract(k));
  vec4 across=mix(texelFetchOffset(spine,j,0,ivec2(0,1)),texelFetchOffset(spine,next,0,ivec2(0,1)),fract(k));
  vec4 back=mix(texelFetchOffset(spine,j,0,ivec2(0,2)),texelFetchOffset(spine,next,0,ivec2(0,2)),fract(k));
  mat3 basis=mat3(cross(across.xyz,back.xyz),across.xyz,back.xyz);
  vec3 p=at, n=orthogonal;
  kind=int(skin.y);
  float flex=motion.x, side=motion.y;
  float loose=1.-smoothstep(.18,.61,face.z*side);
  if (skin.x<0.) {
    if (kind==4||kind==5||kind==10||kind==13) {
      float a=face.x*flex;
      mat2 hinge=mat2(cos(a),-sin(a),sin(a),cos(a));
      p.xz=hinge*(p.xz+vec2(.60,.07))-vec2(.60,.07);
      n.xz=hinge*n.xz;
    }
    if (kind==7) {
      p.z-=(1.-face.y)*.043;
      vec3 stare=transpose(basis)*normalize(focus.xyz+vec3(.001,0.,0.));
      glance=vec2(stare.x,dot(stare,vec3(0.,-side*.61,.79)))*.409;
    }
    if (kind==12) {
      p.y+=side*flex*(.027+.036*sin(time*5.+at.x*4.)+.25*loose*face.w)*sin(3.14159*skin.z);
      p.x+=flex*loose*.06*face.w;
    }
    if (kind==11) {
      p.y+=side*flex*(.21*sin(time*4.-skin.z*6.)+.14*urge.x);
      p.z+=flex*(.2*cos(time*4.+skin.z*6.)-.2*face.x);
      vec3 probe=transpose(basis)*focus.xyz;
      float reach=min(1.,2.1/(.01+length(probe)));
      vec3 tip=probe*reach+vec3(0.,side*.23,.12);
      p+=flex*smoothstep(.18,.98,urge.z)*(tip-vec3(-1.53,side*.72,.33))*.91;
    }
    p*=urge.y;
  } else {
    if (kind==2||kind==3) {
      float wave=sin(k*.43-time*4.)*flex, stream=abs(urge.x);
      p.y+=wave*(.27+.31*stream)-urge.x*flex*.4;
      p.z+=side*wave*.31;
      n.z+=wave*.31;
      if (kind==3 && k<20.) {
        float wing=1.+face.w*(loose*.48-(1.-loose)*.69);
        p.y*=mix(1.,wing,flex);
      }
    }
    if(kind==0 && gulp>0.) {
      float swallow=sin(3.14159*gulp)*(1.-smoothstep(.35,3.4,abs(k-13.*gulp)));
      p*=1.+.39*swallow;
    }
    p*=link.w;
  }
  world=link.xyz+basis*p;
  normal=normalize(basis*n);
  uv=vec2(kind==0?k:skin.z,skin.w);
  muscle=vec4(across.w,back.w,side,loose);
  gl_Position=lightPass ? shadePosition(world) : project(world);
}`;

export const depth = `#version 300 es
precision mediump float;
void main() {}
`;

export const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec2 glance;
in vec3 world;
in vec3 normal;
in vec2 uv;
in vec4 muscle;
flat in int kind;
uniform highp sampler2DShadow shadows;
uniform sampler2D waves;
uniform vec4 face;
uniform vec4 urge;
uniform vec3 aim;
uniform vec4 focus;
uniform vec3 scars;
uniform vec3 eyeLight;
uniform float gulp;
uniform vec4 route;
uniform float deep;
out vec4 color;
`+view+`
const vec3 blue=vec3(.056,.093,.22), plum=vec3(.32,.14,.36);
const vec3 glacial=vec3(.39,.91,.89), mint=vec3(.79,1.,.88);
const vec3 copper=vec3(.95,.284,.115), gold=vec3(1.,.632,.19);
const vec3 key=vec3(-.355,-.594,.721);
float sq(float f){return f*f;}
float disk(vec2 q,float r) { return 1.-smoothstep(r-.036,r+.036,length(q)); }
float stripe(float f, float w){return 1.-smoothstep(w*.43,w,abs(f));}
float shade(vec3 p,float bias) {
  if(tier>2.5) {
    // Keep the far side of a tight crossing dark even on a device
    // without the second geometry pass.
    float near=smoothstep(-1.01,.54,p.z);
    return .55+.41*near-.27*muscle.y*(1.-near);
  }
  vec3 st=shadePosition(p).xyz*.5+.5;
  vec2 dx=vec2(.00097,.00064);
  st.z-=bias;
  if(tier>.5) return texture(shadows,st);
  return .25*(texture(shadows,st+vec3( dx,0.))+texture(shadows,st+vec3(-dx,0.))
             +texture(shadows,st+vec3(-dx.x,dx.y,0.))+texture(shadows,st+vec3(dx.x,-dx.y,0.)));
}
void main() {
  vec3 N=normalize(normal);
  bool sail=kind==2||kind==3||kind==12;
  if(sail && N.z<0.) N=-N;
  vec3 eye=normalize(vec3((camera.xy-world.xy)*.051,1.));
  vec3 ray=sun.xyz-world;
  float d2=dot(ray,ray), u=uv.x, v=uv.y;
  float crown=cos((v-.5)*6.283185);
  float heat=muscle.x, squeeze=muscle.y, side=muscle.z, loose=muscle.w;
  vec3 albedo=blue, emission=vec3(0.);
  float gloss=.43, fine=.0;
  if(kind==0) {
    // Offset rows of scallops, with a bright lip towards the head.
    float a=u*1.78, b=v*22.;
    vec2 sc=vec2(fract(a+floor(b)*.5)-.5,fract(b)-.5);
    float edge=abs(sc.x-.26+sc.y*sc.y*1.28);
    float scale=(1.-smoothstep(.01,.105,edge))*(1.-smoothstep(.35,.5,abs(sc.y)));
    float w=sin(u*.85+v*6.28+3.*sin(v*12.56+u*.23));
    float pool=sin(u*1.22+v*46.)*.5+.5;
    float streak=sin(u*.48+3.4*crown)+cos(u*.83-crown*8.);
    float high=smoothstep(-.83,.86,crown);
    vec3 opal=mix(vec3(.562,.218,.444),vec3(.092,.154,.36),high);
    opal=mix(opal,vec3(.074,.61,.59),smoothstep(-.15,1.34,streak)*.82);
    opal=mix(opal,plum,.15+.1*w);
    opal=mix(opal,vec3(.83,.294,.152),min(1.,heat*.79+squeeze*.49));
    float band=abs(crown-(.28+w*.095+.14*sin(u*.44)));
    opal=mix(opal,blue,.64*stripe(band,.205));
    opal=mix(opal,mix(glacial,gold,heat),.65*stripe(band,.059));
    float dots=disk(vec2((fract(u*.39)-.5)*2.,(crown-.59-.12*w)*5.2),.41);
    opal=mix(opal,mix(glacial,gold,heat),dots*.82);
    float plate=1.-smoothstep(-.69,-.51,crown);
    float rim=stripe(fract(u*.75+.32*crown)-.5,.067);
    opal=mix(opal,mix(vec3(.94,.622,.50),vec3(.97,.88,.64),pool)-rim*.19,plate);
    albedo=opal+vec3(.064,.092,.073)*scale*(1.-plate);
    albedo+=vec3(.036,.011,.047)*w;
    float scar=min(abs(u-scars.x),min(abs(u-scars.y),abs(u-scars.z)));
    albedo=mix(albedo,mint,stripe(scar,.63)*.98);
    fine=scale*.24;
    if(gulp>0.) {
      float ember=1.-smoothstep(.28,4.9,abs(u-13.*gulp));
      emission+=vec3(1.,.716,.196)*ember*sin(3.14159*gulp)*(.76+.61*scale+.82*plate);
    }
    emission+=(dots*.14+stripe(band,.059)*.2)*mix(glacial,gold,heat);
    emission+=heat*vec3(.33,.088,.008)*(.45+.55*scale);
    float away=abs(u-route.x);
    float rimLight=(1.-smoothstep(.28,5.2,away))*(.35+.24*cos(time*7.-away)+route.y);
    vec3 glow=mix(vec3(.09,.82,.78),vec3(1.,.727,.115),abs(deep-route.y));
    emission+=glow*rimLight*(.31+.63*scale+.34*stripe(band,.17));
    float tight=route.z*smoothstep(.21,.97,squeeze);
    emission+=tight*(.6+.4*route.w)*mix(copper,gold,sin(time*8.)*.41+.51);
  } else if(kind==1) {
    float spots=sin(24.*u-3.*sin(17.*v))+sin(39.*u+v*20.);
    albedo=mix(vec3(.247,.152,.34),vec3(.126,.50,.59),smoothstep(-.5,1.25,spots));
    albedo=mix(albedo,vec3(.47,.30,.61),.3+.14*crown);
    albedo=mix(albedo,vec3(.82,.41,.25),1.-smoothstep(-.62,-.46,crown));
    fine=.25;
  } else if(kind==2||kind==3) {
    float rib=abs(fract(u)-.5)*2.;
    float filigree=stripe(fract(u*5.)-.5,.06);
    float web=pow(rib,12.)+.18*filigree;
    float outer=smoothstep(.71,1.,v);
    vec3 base=mix(vec3(.35,.075,.24),copper,smoothstep(.12,.79,v));
    base=mix(base,vec3(.91,.40,.54),outer);
    vec3 ice=mix(vec3(.079,.135,.38),vec3(.028,.712,.823),smoothstep(.16,.78,v));
    base=mix(base,ice,deep*.94);
    albedo=mix(base,mix(gold,mint,deep),clamp(web+.91*stripe(v-1.,.086),0.,1.));
    emission+=albedo*(.08+.23*outer+.17*web);
    gloss=.26;
  } else if(kind==4) {
    albedo=mix(vec3(.418,.15,.22),vec3(.94,.693,.48),1.-smoothstep(-.41,-.24,crown));
    emission+=vec3(.93,.34,.051)*heat;
  } else if(kind==5) {
    albedo=mix(vec3(.079,.008,.038),vec3(.414,.061,.117),.5*(1.+cos(u*6.28)));
    gloss=.14;
  } else if(kind==6) {
    albedo=vec3(.026,.014,.07);
    gloss=.2;
  } else if(kind==7) {
    vec2 q=uv-glance;
    float r=length(q);
    float iris=disk(q,.819);
    float pupil=disk(q*vec2(1.54+.74*urge.z,1.),.58);
    float grain=.5+.5*sin(atan(q.y,q.x)*44.+r*14.);
    vec3 amber=mix(vec3(1.,.39,.041),vec3(1.,.93,.35),.21+.51*r+grain*.32);
    float low=1.-smoothstep(-.67,.64,focus.w);
    vec3 ice=mix(vec3(.025,.579,.769),mint,.27+.46*r+grain*.32);
    amber=mix(amber,ice,low*(.17+.83*urge.z));
    amber+=.29*stripe(r-.743,.075);
    float open=1.-smoothstep(face.y-.035,face.y+.035,abs(uv.y+.21*uv.x)+.45*uv.x*uv.x);
    albedo=mix(blue,amber,iris*(1.-pupil)*open);
    emission=albedo*(.25+.24*urge.z)+vec3(1.)*(1.4*disk(q-vec2(.178,.28),.139)+disk(q+vec2(.225,.32),.061))*open;
    gloss=.4;
  } else if(kind==8||kind==13) {
    albedo=mix(vec3(.162,.315,.38),mix(glacial,gold,.34+heat*.63),smoothstep(.03,.73,u));
    emission+=albedo*.11;
  } else if(kind==9||kind==10) {
    float ridge=kind==9 ? .044*sin(u*69.) : .0;
    albedo=mix(vec3(.61,.275,.105),vec3(1.,.927,.733),kind==10 ? 1. : smoothstep(.05,.9,u))+ridge;
    gloss=.77;
  } else if(kind==11) {
    float low=(1.-smoothstep(-.57,.72,focus.w))*urge.z;
    albedo=mix(gold,glacial,low);
    emission+=mix(mix(copper,vec3(1.,.845,.479),u),glacial,low)*(.4+u*u*.56);
  } else {
    float rim=stripe(v-1.,.115);
    float belief=clamp(.41+.7*dot(normalize(aim+vec3(0.,.0001,0.)),N),0.,1.);
    float pulse=(.15+.85*heat)*belief;
    albedo=mix(blue,vec3(.16,.703,.675),.72*v);
    albedo+=glacial*(.09+.09*cos(u*33.+v*6.));
    albedo=mix(albedo,gold,rim*.81);
    vec3 intention=mix(glacial,mix(copper,gold,belief),smoothstep(-.68,.54,focus.w));
    emission+=intention*pulse*(v+rim*.7);
    emission+=face.w*(1.-v*.27)*mix(vec3(.89,.045,.015),vec3(1.,.89,.33),loose);
  }
  if((kind==0 || sail) && world.z>eyeLight.z+.24) {
    vec2 delta=(world.xy-camera.xy)/(1.-world.z*.052)-eyeLight.xy;
    float r2=dot(delta,delta);
    float pool=(1.-smoothstep(.006,.209,r2))*.22;
    float iris=(1.-smoothstep(.003,.032,r2))*.63;
    float flare=(pool+iris)*face.y*urge.z;
    vec3 hue=mix(vec3(.031,.91,1.),vec3(1.,.625,.077),smoothstep(-.8,.64,focus.w));
    emission+=hue*flare*(.81+fine*2.2);
  }
  float ndl=dot(N,key), ndv=clamp(dot(N,eye),0.,1.);
  vec2 wash=world.xy*.063+world.z*vec2(.024,.047);
  float pattern=texture(waves,wash+vec2(.013*time,-.011*time)).g;
  float lace=texture(waves,wash.yx*.73+vec2(.009*time,.02*time)).g;
  float caustic=pow(min(1.,pattern*.63+lace*.62),3.);
  float sh=shade(world,.0011+.002*(1.-max(0.,ndl)));
  float lit=(.04+.96*sh)*smoothstep(-.28,.84,ndl);
  float pearl=pow(1.-ndv,2.6);
  vec3 keyLight=vec3(1.,.933,.786)*lit*(.88+.82*caustic);
  vec3 hemi=vec3(.193,.284,.426)+N.z*.105+.10*max(0.,-N.y);
  vec3 reflected=mix(vec3(.28,.33,.67),vec3(.12,.64,.66),clamp(.61+.58*N.y,0.,1.));
  vec3 rgb=albedo*(keyLight+hemi) + reflected*(.036+.51*pearl);
  vec3 H=normalize(key+eye);
  float mirror=max(0.,dot(N,H));
  rgb+=gloss*(.5*pow(mirror,22.)+.8*pow(mirror,108.)+.34*fine)*sh*vec3(1.,.967,.86);
  rgb+=gloss*vec3(.20,.58,.64)*pow(max(0.,dot(N,normalize(vec3(.6,.63,.4)))),9.);
  vec3 lamp=mix(vec3(.063,.674,1.),vec3(1.,.635,.14),smoothstep(-1.3,.43,sun.z))*(1.2+.53*sun.w)/(d2+.47);
  rgb+=lamp*(.2+1.07*max(0.,dot(N,normalize(ray))));
  rgb+=emission;
  float mist=clamp(.08-.176*world.z,0.,.65);
  rgb=mix(rgb,vec3(.031,.415,.54),mist);
  rgb=rgb/(1.+max(vec3(0.),rgb-.83)*.71);
  color=vec4(rgb,1.);
}`;
