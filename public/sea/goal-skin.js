// How a far goal takes light. Two small programs: the body, and the one light that stands behind it or in it.
// It is a dark shape before a light: what looks away from the light stays deep, what looks at it shines, a thin skin lets it through.
// Its structure comes in four sizes, from ten metres down to a hand, and each is there only while it is wider than two dots of the picture.
const PLACE = /* glsl */`// The lens sees 220 m. What lies further is drawn in towards the lens along its own line of sight: it covers the same dots, and nearer still hides further.
vec4 afar(vec3 p){ vec3 d=p-cameraPosition; float l=length(d),x=max(l-140.,0.); return projectionMatrix*viewMatrix*vec4(cameraPosition+d*((min(l,140.)+72.*x/(x+150.))/max(l,.01)),1.); }
`
export function skins({THREE, water}) {
  const own = {uOpen: {value: 0}, uNear: {value: 0}, uRise: {value: 0}, uHeart: {value: new THREE.Vector4(0, 0, 0, 20)}, uHue: {value: new THREE.Vector3(1, .8, .6)}, uSilk: {value: new THREE.Vector3(.8, .2, .5)}, uBody: {value: new THREE.Vector3(.1, .05, .2)}, uDot: {value: .001}, uGoalSong: {value: new THREE.Vector4(0, 0, -1, .5)} /* pulse, great moment, how far its wave has run, how many windows are lit */}
  const uniforms = {...water.uniforms, ...own}
  const body = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, transparent: false, vertexShader: water.glsl + PLACE + /* glsl */`attribute vec3 go; attribute vec4 tag; uniform float uOpen,uNear; varying vec3 vP,vN; varying vec4 vT;
void main(){ vec3 q=position+go*uOpen-normal*tag.w*(1.-uNear); vec4 p=modelMatrix*vec4(q,1.); float slow=uTime*.21+dot(q,vec3(.021,.034,.027)); p.xyz+=vec3(sin(slow),.5*sin(slow*1.3+1.),cos(slow*.8))*.9;
  vP=p.xyz; vN=mat3(modelMatrix)*normal; vT=vec4(tag.xyz,tag.w>0.?uNear:1.); gl_Position=afar(vP); }`,
  fragmentShader: water.glsl + /* glsl */`uniform mediump vec4 uGoalSong; uniform highp vec4 uHeart; uniform mediump vec3 uHue,uBody,uSilk; uniform highp float uDot; uniform mediump float uRise; varying vec3 vP,vN; varying vec4 vT;
float bit(vec2 c){ vec3 q=fract(vec3(c.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
mediump float soft(vec2 x){ vec2 i=floor(x),f=x-i; f*=f*(3.-2.*f); return mix(mix(bit(i),bit(i+vec2(1.,0.)),f.x),mix(bit(i+vec2(0.,1.)),bit(i+1.),f.x),f.y); }
// A line every w metres, d wide, as far as the picture can hold it
mediump float seam(float x,float w,float d,float px){ float k=abs(fract(x/w+.5)-.5)*w; return smoothstep(d+px,d*.3,k)*smoothstep(.34*w,.10*w,px); }
void main(){
  vec3 to=vP-cameraPosition; float L=length(to),px=L*uDot; mediump vec3 V=to/-L,N=normalize(vN); float face=dot(N,V); if(face<0.){N=-N;face=-face;}
  vec2 q=vT.yz; float kind=floor(vT.x),own=fract(vT.x)*7.; vec3 h=uHeart.xyz-vP; float far=length(h); mediump vec3 H=h/max(far,.01);
  mediump float pale=uPale,glow=0.,thin=0.,deep=1.,grit=0.,wave=exp(-pow((far-uGoalSong.z)*.09,2.))*uGoalSong.y; 
  mediump float w1=smoothstep(2.4,.6,px),w2=smoothstep(.62,.16,px),w3=smoothstep(.10,.025,px);
  if(kind<.5){ // old bone: plates of nine metres, ribs of two, and hair-fine lines
    float warp=soft(q*vec2(.35,.10)+own)*3.; deep=1.-.55*seam(q.y+warp,9.,.45,px)*w1; deep*=1.-.45*w2*seam(q.y+warp*.5+.6*sin(q.x*2.1),1.7,.12,px);
    grit=w2*(soft(q*vec2(1.9,.7))-.5)+w3*.7*(soft(q*vec2(11.,3.))-.5); glow=seam(q.y+warp,9.,.22,px)*(.10+.5*uGoalSong.x+2.5*wave)*step(.45,bit(vec2(floor((q.y+warp)/9.+.5),own)));
  }else if(kind<1.5){ // a sail or a husk: veins that fan out, a net between them, light through it
    float fan=q.x/(1.+.012*q.y); mediump float s=soft(q*vec2(.10,.045)+own*3.); mediump float v1=seam(fan+1.1*sin(q.y*.045+own),5.2,.17,px)*w1,v2=seam(q.y+2.6*sin(fan*.6+own)+1.3*sin(fan*1.7),2.3,.045,px)*w2,v3=w3*max(seam(q.x+.6*q.y+.25*sin(q.y*2.3),.62,.022,px),seam(q.x-.7*q.y+.25*sin(q.x*2.1),.74,.022,px));
    thin=(1.-.80*v1)*(1.-.35*v2)*(.30+.85*s); deep=(1.-.35*v1-.25*v2-.3*v3)*(.72+.5*soft(q*.55+own)); grit=w2*(soft(q*.9)-.5)*.35+w3*(soft(q*vec2(9.,4.))-.5)*.5; glow=(v1*.25+v2*.10)*(.25+.8*uGoalSong.x)+v1*2.2*wave+v3*.05;
  }else if(kind<2.5){ // a tower: floors, windows, and somebody home
    vec2 c=vec2(q.x/1.7,q.y/2.3),i=floor(c),f=abs(c-i-.5); float floor_=seam(q.y,11.5,.5,px); mediump float who=bit(i+floor(own*31.)),on=step(who,uGoalSong.w+.55*wave+.10*uGoalSong.x),pane=(1.-smoothstep(.20,.30+px,f.x))*(1.-smoothstep(.27,.36+px,f.y)),held=smoothstep(.75,.25,px);
    mediump float many=bit(floor(c/vec2(3.,4.))+own); glow=mix(smoothstep(.35,.95,many)*uGoalSong.w*.75,on*pane*(.55+1.1*bit(i+7.))*(1.-.5*w3*smoothstep(.06,.0,f.x)),held)*(1.1+1.4*wave); deep=(1.-.5*floor_)*(1.-.35*pane*held); grit=w3*(soft(q*6.)-.5);
  }else if(kind<3.5){ glow=.8+.9*uGoalSong.x+1.5*wave; grit=soft(q*.6)-.5; } // what lies in the seed
  else { float at=q.y/2.6-uTime*.12,i=floor(at); mediump float b=bit(vec2(i,own)); glow=(.10+smoothstep(.55,.95,b)*(1.4+1.8*uGoalSong.x)*exp(-pow((at-i-.5)*6.,2.))*smoothstep(1.6,.3,px)+2.*wave)*vT.w; } // threads, and lights that climb them
  N=normalize(N+grit*.55*cross(N,vec3(.36,.48,.8)));
  mediump float nl=dot(N,H),fall=1./(1.+pow(far/(uHeart.w*2.1),2.)),front=max(nl*.85+.15,0.),through=thin*(.25+max(-nl,0.)),before=max(dot(V,-H),0.),edge=1.-face; edge*=edge; edge*=edge; before*=before; before*=before;
  mediump float near=smoothstep(190.,35.,L),key=max(dot(N,uSun)*.8+.2,0.); vec3 j=uHeroPos-vP; float jj=dot(j,j);
  mediump vec3 root=sqrt(uBody),warm=mix(root,uHue*.5,.45),c=uBody*deep*(seaScatter(N)*mix(.50,.16,pale)+uSunColor*key*(.05+.34*near)*(1.-.72*pale)+uHeroGlow*max(dot(N,j)/sqrt(jj+1.)+.3,0.)*1.6/(1.+jj*.030));
  c+=uHue*deep*(warm*front*front*1.5+uSilk*through*(.22+1.1*before)*mix(1.5,1.,pale))*(.06*thin+fall); c=mix(c,c*(.25+1.2*uSilk),thin*.8); c+=uHue*(edge*before*(1.3+.6*thin))*(.45+.55*fall); // the thin line of light round whatever stands before it
  c+=uHue*mix(vec3(1.),vec3(1.25,.80,.45),step(1.5,kind)*step(kind,2.5))*glow*(.55+.45*uLife);
  mediump vec3 air=seaScatter(-V); float veil=(1.-exp(-L*.0035))*mix(.34,.30,pale); c=mix(c,air*mix(.50,.55,pale),veil);
  gl_FragColor=vec4(c,uRise); }`})
  // The light: an even body without a crust, and a narrow glow. It stands behind what is before it, and comes apart into mere light round whoever swims into it.
  const light = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    vertexShader: PLACE + /* glsl */`uniform vec4 uHeart; varying vec2 v; void main(){ v=position.xy*5.5; vec3 x=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x),y=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y); gl_Position=afar(uHeart.xyz+(x*v.x+y*v.y)*uHeart.w); }`,
    fragmentShader: /* glsl */`uniform mediump vec3 uHue; uniform mediump vec4 uGoalSong; uniform mediump float uRise,uPale; uniform highp float uTime; varying highp vec2 v; uniform mediump float uClose,uVeil;
void main(){ highp float r=length(v); if(r>5.5)discard; mediump float disc=smoothstep(1.05,.90,r),in_=sqrt(max(1.-r*r,0.)),fold=.5+.5*sin(v.y*3.+1.3*sin(v.x*2.1+uTime*.07)+uTime*.05); mediump float halo=exp(-max(r-.96,0.)*2.6)*smoothstep(3.4,1.4,r);
  mediump vec3 tint=uHue*sqrt(uHue)*vec3(1.,.88,1.),c=mix(tint*.62,uHue*1.25+.18,in_*in_*(.85+.15*fold))*disc*(1.+.20*uGoalSong.x+.5*uGoalSong.y)+tint*halo*(.30+.10*uGoalSong.x+.30*uGoalSong.y)*mix(1.,.55,uPale); mediump float round_=max(1.-r/5.5,0.); c+=tint*round_*round_*.15*uVeil*(1.-.8*uPale); mediump float a=max(disc,halo*.5*uPale); gl_FragColor=vec4(c,a)*uRise*uClose; }`})
  own.uClose = light.uniforms.uClose = {value: 1}; own.uVeil = light.uniforms.uVeil = {value: 1} // the faint wide glow that a dark shape stands out from in a black world. Near by it goes
  return {own, body, light, dispose() { body.dispose(); light.dispose() }}
}
