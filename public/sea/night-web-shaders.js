// Shaders for night-web: a dew web at dawn. One analytic little landscape
// (rose horizon, soft hills, the rising sun) is shared by the sky and by
// every drop, so each drop is a lens holding that landscape upside down.
const COMMON = `
uniform float uPhase, uSun, uGrow, uSeed, uTremble, uFall, uWave;
uniform vec3 uSunDir, uCam;
float hash1(float n){ return fract(sin(n*127.1+uSeed*17.0)*43758.5453); }
float hash2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash2(i),hash2(i+vec2(1.0,0.0)),f.x),
             mix(hash2(i+vec2(0.0,1.0)),hash2(i+vec2(1.0,1.0)),f.x),f.y); }
vec3 hazeCol(){ return mix(vec3(0.055,0.075,0.070), vec3(0.30,0.20,0.14), uSun); }
// The small analytic landscape a drop refracts: sky, hills, sun.
vec3 land(vec3 d){
  d = normalize(d);
  float h = clamp(d.y, -1.0, 1.0);
  vec3 sky = mix(vec3(0.16,0.20,0.17), vec3(0.035,0.075,0.10), smoothstep(0.0,0.55,h));
  sky = mix(sky, vec3(0.34,0.16,0.11), exp(-abs(h-0.015)*9.0)*(0.35+0.65*uSun));
  sky = mix(sky, vec3(0.10,0.16,0.10), (1.0-smoothstep(-0.35,0.0,h)));
  float ridge = 0.030 + 0.045*vnoise(vec2(atan(d.x,-d.z)*3.0, 4.7));
  float hill = 1.0 - smoothstep(ridge-0.012, ridge+0.012, h);
  sky = mix(sky, vec3(0.020,0.045,0.038), hill*0.85);
  float sd = max(dot(d,uSunDir), 0.0);
  sky += vec3(1.0,0.42,0.16)*pow(sd,90.0)*(0.25+2.6*uSun);
  sky += vec3(1.0,0.55,0.24)*pow(sd,700.0)*(0.4+5.0*uSun);
  return sky;
}
`
export const SKY_VERT = `
varying vec3 vDir;
void main(){ vDir = position; vec4 mv = modelViewMatrix*vec4(position,1.0);
  gl_Position = projectionMatrix*mv; }
`
export const SKY_FRAG = COMMON + `
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec3 col = land(d);
  // a second, nearer tree line, unsharp, only low down
  float tree = 0.012 + 0.030*vnoise(vec2(atan(d.x,-d.z)*9.0, 1.3));
  float band = (1.0-smoothstep(tree-0.010,tree+0.010,d.y))*smoothstep(-0.06,0.0,d.y);
  col = mix(col, vec3(0.012,0.030,0.024), band*0.8);
  // first stars, going out as the sun comes
  vec2 sp = vec2(atan(d.x,-d.z)*40.0, d.y*90.0);
  vec2 cell = floor(sp); float st = step(0.992,hash2(cell));
  float tw = 0.6+0.4*sin(uPhase*2.0+hash2(cell+7.0)*40.0);
  col += vec3(0.5,0.6,0.7)*st*tw*smoothstep(0.08,0.35,d.y)*(1.0-uSun)*0.35;
  gl_FragColor = vec4(col,1.0);
}
`
export const GROUND_VERT = `
varying vec3 vW;
void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz;
  gl_Position = projectionMatrix*viewMatrix*w; }
`
export const GROUND_FRAG = COMMON + `
varying vec3 vW;
void main(){
  vec2 p = vW.xz;
  float dist = length(vW-uCam);
  float n = vnoise(p*0.16)*0.6 + vnoise(p*0.85)*0.4;
  vec3 col = mix(vec3(0.012,0.035,0.018), vec3(0.045,0.10,0.045), n);
  col = mix(col, vec3(0.10,0.13,0.07), uSun*0.55*(1.0-smoothstep(10.0,120.0,dist)));
  // mist rivers lying in the low places, drifting very slowly
  float mist = smoothstep(0.55,0.85,vnoise(vec2(p.x*0.020+uPhase*0.004, p.y*0.055)));
  mist *= (1.0-smoothstep(25.0,160.0,dist));
  col = mix(col, mix(vec3(0.10,0.13,0.12),vec3(0.34,0.22,0.16),uSun), mist*0.75);
  // dew glints, small and sparse, waking with the sun
  vec2 cell = floor(p*7.0);
  float glint = step(0.986,hash2(cell))*pow(0.5+0.5*sin(uPhase*1.7+hash2(cell+3.0)*50.0),6.0);
  col += vec3(1.0,0.62,0.34)*glint*(0.06+1.1*uSun)*(1.0-smoothstep(8.0,70.0,dist));
  // calm dark pool in the near middle, behind her
  float pool = exp(-pow((vW.x-uCam.x)/16.0,2.0))*(1.0-smoothstep(10.0,46.0,dist));
  col *= 1.0-0.55*pool;
  col = mix(col, hazeCol(), 1.0-exp(-dist*0.0055));
  gl_FragColor = vec4(col,1.0);
}
`
export const THREAD_VERT = COMMON + `
attribute float aKind; attribute float aDelay; attribute float aSeed;
attribute float aDist; attribute float aAmp;
varying float vA; varying float vGlow; varying float vKind; varying float vDepth;
void main(){
  vec3 pos = position;
  float trem = sin(uPhase*7.0+aSeed*43.0+aDist*0.55)*0.5
             + sin(uPhase*11.3+aSeed*91.0)*0.3;
  pos.z += trem*uTremble*aAmp;
  pos.y += sin(uPhase*5.1+aDist*0.4+aSeed*20.0)*uTremble*aAmp*0.5;
  float grow = aKind<0.5 ? 1.0 : smoothstep(aDelay,aDelay+0.35,uGrow);
  vA = grow;
  // waves of light running outward through the threads with the music
  float wave = pow(0.5+0.5*sin(aDist*0.42-uPhase*3.2),3.0);
  vGlow = wave*uWave;
  vKind = aKind;
  vec4 mv = modelViewMatrix*vec4(pos,1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix*mv;
}
`
export const THREAD_FRAG = COMMON + `
varying float vA; varying float vGlow; varying float vKind; varying float vDepth;
void main(){
  if(vA<0.003) discard;
  vec3 silver = vec3(0.30,0.36,0.36);
  vec3 gold = vec3(1.35,0.72,0.32);
  vec3 col = mix(silver,gold,uSun)*(0.35+0.85*uSun);
  col *= 0.55+vGlow*1.6;
  float haze = exp(-vDepth*0.0035);
  float a = vA*haze*(vKind>1.5 ? 0.5 : 0.85);
  gl_FragColor = vec4(col, a);
}
`
export const DROP_VERT = COMMON + `
attribute float aSeed; attribute vec3 aSlide; attribute float aDelay;
varying vec3 vN; varying vec3 vW; varying float vSeed; varying float vFire;
void main(){
  vec4 centre = instanceMatrix*vec4(0.0,0.0,0.0,1.0);
  float giant = step(10.0,aSeed);
  // in the verse drops slide along their thread and join: slow shuttle,
  // swelling a little as two become one
  float shuttle = sin(uPhase*0.55+aSeed*37.0);
  centre.xyz += aSlide*shuttle*uTremble*14.0*(1.0-giant);
  float join = 1.0+0.9*sin(uPhase*0.55+aSeed*37.0+1.57)*uTremble*(1.0-giant);
  // at rest they let go, one after another, and fall
  float letGo = smoothstep(aDelay,aDelay+0.12,uFall)*(1.0-giant);
  float ft = clamp((uFall-aDelay)/0.30,0.0,1.0);
  centre.y -= letGo*ft*ft*26.0;
  centre.x += letGo*ft*(hash1(aSeed)-0.5)*3.0;
  vec3 scl = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz),
                  length(instanceMatrix[2].xyz));
  vec3 pos = centre.xyz + position*scl*join;
  vN = normalize(position);
  vW = pos; vSeed = aSeed;
  vFire = 1.0-letGo*0.85;
  gl_Position = projectionMatrix*viewMatrix*vec4(pos,1.0);
}
`
export const DROP_FRAG = COMMON + `
varying vec3 vN; varying vec3 vW; varying float vSeed; varying float vFire;
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(uCam-vW);
  float fres = pow(1.0-max(dot(N,V),0.0),2.4);
  // lens: the landscape seen through the drop, upside down
  vec3 refr = refract(-V,N,0.72);
  vec3 through = land(vec3(refr.x,-refr.y*0.85+0.06,refr.z));
  vec3 col = through*(0.55+1.5*uSun);
  // bright rim, split a little into colours, never a rainbow
  vec3 rimCol = mix(vec3(0.55,0.75,0.80), vec3(1.25,0.62,0.30), uSun);
  rimCol = mix(rimCol, vec3(0.45,0.55,1.05), fres*0.35);
  col += rimCol*fres*(0.35+1.15*uSun);
  // the sun taking fire in the drop: transmission + a caustic spot
  float toward = pow(max(dot(-V,uSunDir),0.0),6.0);
  col += vec3(1.45,0.66,0.26)*toward*uSun*1.9;
  vec3 hv = normalize(V+uSunDir);
  col += vec3(1.6,0.85,0.42)*pow(max(dot(N,hv),0.0),90.0)*(0.15+2.4*uSun);
  // a small cold sparkle that does not flicker: phase from the seed only
  float spark = pow(max(dot(reflect(-uSunDir,N),V),0.0),160.0);
  col += vec3(0.9,0.95,1.0)*spark*(0.10+1.3*uSun);
  col *= vFire;
  float dist = length(uCam-vW);
  col = mix(col, hazeCol(), (1.0-exp(-dist*0.0042))*0.75);
  gl_FragColor = vec4(col,1.0);
}
`
export const GRASS_VERT = COMMON + `
attribute float aSeed;
varying float vY; varying float vSeed; varying float vDepth;
void main(){
  vec4 base = instanceMatrix*vec4(0.0,0.0,0.0,1.0);
  float hgt = length(instanceMatrix[1].xyz);
  vec3 pos = base.xyz;
  pos.x += position.x*length(instanceMatrix[0].xyz);
  pos.y += position.y*hgt;
  float bend = position.y*position.y;
  float sway = sin(uPhase*1.35+aSeed*47.0+base.x*0.14+base.z*0.10);
  pos.x += bend*(0.22*sway*(0.35+uTremble)+0.30*uGrow);
  pos.z += bend*0.10*sin(uPhase*0.9+aSeed*31.0);
  vY = position.y; vSeed = aSeed;
  vec4 mv = viewMatrix*vec4(pos,1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix*mv;
}
`
export const GRASS_FRAG = COMMON + `
varying float vY; varying float vSeed; varying float vDepth;
void main(){
  vec3 col = mix(vec3(0.010,0.032,0.016), vec3(0.075,0.16,0.065), vY);
  col = mix(col, vec3(0.16,0.17,0.08), uSun*vY*0.6);
  col *= 0.8+0.4*hash1(vSeed);
  col = mix(col, hazeCol(), 1.0-exp(-vDepth*0.006));
  gl_FragColor = vec4(col,1.0);
}
`
export const SOLID_VERT = `
varying vec3 vN; varying vec3 vW;
void main(){ vN = normalize(mat3(modelMatrix)*normal);
  vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz;
  gl_Position = projectionMatrix*viewMatrix*w; }
`
export const SOLID_FRAG = COMMON + `
uniform vec3 uCol; uniform float uWarm;
varying vec3 vN; varying vec3 vW;
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(uCam-vW);
  float dif = 0.25+0.75*max(dot(N,uSunDir),0.0);
  vec3 col = uCol*dif*(0.55+0.9*uSun);
  float rim = pow(1.0-max(dot(N,V),0.0),3.0);
  col += mix(vec3(0.20,0.28,0.30),vec3(1.15,0.58,0.28),uSun)*rim*(0.10+0.55*uSun);
  col += vec3(1.0,0.55,0.22)*uWarm;
  float dist = length(uCam-vW);
  col = mix(col, hazeCol(), (1.0-exp(-dist*0.0042))*0.8);
  gl_FragColor = vec4(col,1.0);
}
`
export const GLOW_VERT = `
varying vec2 vP;
void main(){ vP = position.xy;
  vec4 c = modelViewMatrix*vec4(0.0,0.0,0.0,1.0);
  c.xy += position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
  gl_Position = projectionMatrix*c; }
`
export const GLOW_FRAG = COMMON + `
uniform float uLamp;
varying vec2 vP;
void main(){
  float r2 = dot(vP,vP);
  float a = exp(-r2*5.5)*uLamp;
  gl_FragColor = vec4(vec3(1.5,0.78,0.34), a);
}
`
