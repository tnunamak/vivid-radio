// What the lead is made of. All three kinds of tissue (gel, organs, silk) share these lights.
export const lookGlsl = /* glsl */`
mediump float carry(vec3 p){return 1.+.7*smoothstep(4.,13.,distance(p,cameraPosition));} // the lead's own light reaches further than the water would let it
uniform mediump float uWarm,uGlow,uHits,uSqueezeNow; uniform vec3 uLamp; uniform mat3 uTurn;
float hash3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z);}
mediump float noise3(vec3 p){vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
// Sunlight at the lead. The deep takes the red out of the sun; the animal's pigments put some of it back.
mediump vec3 sunHere(vec3 p){return uSunColor*exp(-vec3(.045,.03,.03)*16.*.55)*mix(1.,caustic(p),.55)*(.3+.75*uLife)*mix(.35,1.,seaShade(p+uSun*2.2,uSun));} // looked up above the bell, so it feels what others cast and not its own shadow
mediump vec3 skyHere(vec3 n){return mix(uMid*.8,uShallow*1.15,n.y*.5+.5)*(.45+.6*uLife)*mix(1.,.36,uPale);} // on white the sky would bleach the animal
// The bell shades what hangs below it, and the shade is the colour of the gel.
mediump vec3 bellShade(vec3 p){vec3 d=uHeroPos-p; float k=dot(d,uSun); float r=length(d-uSun*k); return mix(vec3(1.),mix(vec3(.4,.3,.5),vec3(.55,.2,.12),uWarm),smoothstep(1.05,.55,r)*smoothstep(-.1,.5,k));}
// Warm light from the organs, seen by a point in the animal's space. While the bell closes, its light is pressed from the crown to the rim, where the arms take it on.
mediump vec3 innerLight(vec3 local){vec3 d=local-uLamp; mediump float low=smoothstep(.05,.95,-local.y); return mix(vec3(.62,.3,.62),vec3(2.5,1.08,.38),uWarm)*uGlow*carry(uHeroPos)*(1.+uSqueezeNow*(1.5*low-.35))/(1.+dot(d,d)*2.3);}
`

// Pigment drawn inside the wall: x stripe, y canals, z mottling, w ring muscle.
export const gelGlsl = /* glsl */`
// Stars fixed to directions, not to the wall: they slide behind it as the view turns, which is what makes them far.
mediump float starsAt(vec3 d,float n,float size){vec3 p=d*n,i=floor(p); float o=0.;
  for(int x=0;x<8;x++){vec3 c=i+vec3(x&1,(x>>1)&1,(x>>2)&1)-step(fract(p),vec3(.5)); float k=hash3(c+31.7); if(k<.55)continue;
    vec3 at=normalize(c+.25+.5*vec3(hash3(c+1.3),hash3(c+5.1),hash3(c+9.7))); float r=length(d-at)/size; o+=exp(-r*r)*(k-.5)*2.2;}
  return o;}
mediump vec3 nightInside(vec3 d,float open){
  float px=max(length(dFdx(d)),length(dFdy(d)));
  // Neighbours must still agree on a star's width where the gel turns opaque.
  if(open==0.)return vec3(0.);
  mediump float veil=noise3(d*3.2+2.)*noise3(d*7.+9.);
  mediump vec3 c=vec3(.012,.010,.05)+vec3(.34,.07,.42)*veil*veil*2.2+vec3(.02,.12,.26)*pow(noise3(d*4.1+20.),3.);
  float a=max(.005,px*.8),b=max(.0032,px*.7);
  c+=vec3(1.,.82,.6)*starsAt(d,11.,a)*min(1.,.000025/(a*a)*1.)*1.6+vec3(.6,.75,1.)*starsAt(d,23.,b)*min(1.,.0000102/(b*b))*.9;
  return c*(.45+.8*uGlow);
}
mediump float lineAt(float x,float w,float f){return smoothstep(w+f,w,abs(x))*min(1.,(w+.5*f)/(w+f)+.0);}
mediump vec4 pigment(float s,float a,float fs,float fa){
  vec3 q=vec3(cos(a),sin(a),0.)*s;
  mediump float wob=noise3(q*5.+3.)-.5, fine=noise3(q*21.);
  // sixteen flames, pointed at the crown, widening to fill each lappet
  float x=.5-.5*cos(16.*(a+wob*.05/max(s,.2)));
  float open=mix(.02,.6,smoothstep(.2,.98,s+wob*.1)), soft=.1+8.*fa;
  mediump float flame=smoothstep(1.-open-soft,1.-open+soft,x)*smoothstep(.16,.34,s+wob*.1);
  mediump float heart=smoothstep(1.-open*.35-soft,1.-open*.35+soft,x);
  flame*=1.-.38*heart;
  // canals that branch as they run outward
  mediump float c=0.;
  float w1=sin(a*8.+wob*.3)/8.*s; c=max(c,lineAt(w1,.0035,fa*s*1.2)*smoothstep(.2,.3,s));
  float b=a+(fine-.5)*.018+wob*.06;
  c=max(c,.8*lineAt(sin(b*16.+1.5708)/16.*s,.0028,fa*s*1.2)*smoothstep(.36,.5,s));
  c=max(c,.6*lineAt(sin(b*32.)/32.*s,.0022,fa*s*1.2)*smoothstep(.55,.68,s)*smoothstep(.02,.005,fa));
  c=max(c,.45*lineAt(sin(b*64.)/64.*s,.0016,fa*s*1.2)*smoothstep(.72,.82,s)*smoothstep(.012,.004,fa));
  mediump float ring=(.5+.5*sin(s*150.+wob*5.))*smoothstep(.45,.62,s)*smoothstep(.97,.86,s)*smoothstep(.03,.01,fs);
  return vec4(flame,c,fine*.6+noise3(q*48.)*.4,ring);
}
`
