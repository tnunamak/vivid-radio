// The comet's whole picture is one drawing: above the horizon the sky, below it the same sky once more in still water.
// Directions are written as q = (x, y) / -z, so a straight line in the sky stays straight and the mirror is q with y turned over.
export const VERT = `varying vec3 vRay; uniform mat4 uUnproject; uniform mat3 uTurn;
void main(){vec4 p=uUnproject*vec4(position.xy,1.,1.);vRay=uTurn*(p.xyz/p.w);gl_Position=vec4(position.xy,1.,1.);}`
export const FRAG = `
varying vec3 vRay;
uniform sampler2D tThread,tCloud;
uniform float uPhase,uSeed,uOpen,uFan,uLength,uShine,uShort,uGather,uRest,uStar,uTurned,uLow,uKick,uKnot,uPeaks,uLit,uEyeY,uWave,uWaveAmp,uBreath,uMeteorP,uMeteorAmp,uTravel,uSize;
uniform vec2 uHead,uAxis,uMeteorA,uMeteorB,uHut;
const vec3 BLUE=vec3(.20,.44,1.);
float hash(vec2 p){p=fract(p*vec2(.1031,.1030)+uSeed);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float gauss(float x){return exp(-x*x);}
// One sheet of stars: most are faint, a few are bright, each with its own tint.
vec3 stars(vec2 q,float scale,float rare,float px,float tall){
 vec2 g=q*scale,id=floor(g),f=g-id;float a=hash(id),b=hash(id+17.3),c=hash(id+41.9);
 vec2 off=(f-.15-.7*vec2(a,b))/scale;off.y/=tall;
 float mag=c*c;mag*=mag;mag*=mag*c;float size=max(px*.62,.0007)*(1.+1.1*mag);
 float there=step(rare,hash(id+71.7)),shimmer=.82+.18*sin(uPhase*(1.1+a)+b*40.);
 return mix(vec3(.62,.76,1.),vec3(1.,.86,.68),step(.72,a)*.8)*exp(-dot(off,off)/(size*size))*(.045+1.7*mag)*there*shimmer/tall;
}
float ridge(float x,float k){float a=texture2D(tCloud,vec2(x*.83+k,.13+k)).r,b=texture2D(tCloud,vec2(x*1.9+k,.57+k)).g,c=texture2D(tCloud,vec2(x*6.3,.31+k)).r;return a*a*(.75+.5*b)+.16*b+.07*c;}
vec3 sky(vec2 q,float px,float soft){
 float h=q.y,tall=1.+1.6*soft;
 vec2 p=q-uHead;
 // Night air: nearly black overhead, deep blue, and a breath of the day that went down below the comet.
 float west=gauss((q.x-uHead.x)*1.7);
 vec3 col=mix(vec3(.0035,.0085,.030),vec3(.0075,.023,.062),exp(-h*3.2));
 col+=vec3(.008,.026,.046)*exp(-h*9.)*(.45+.55*west);
 col+=mix(vec3(.036,.066,.062),vec3(.52,.235,.075),uRest*.85)*exp(-h*34.)*(.22+.78*west)*(.85+.25*uLow);
 // Dust tail. k names a thread: every thread leaves the head along the axis and falls behind in its own curve.
 vec2 t=p*uSize;float s=dot(t,uAxis),v=dot(t,vec2(uAxis.y,-uAxis.x)),r=length(t),run=max(s,0.);
 float sway=.035*sin(uPhase*.55-r*5.)*uOpen;
 float k=(v-.16*run*run)/(run*run*2.5+.045*run+.0070)/max(uFan*(1.+uBreath),.02)+sway;
 float fine=texture2D(tThread,vec2(k*.62+.1,r*.35-uPhase*.012),soft*3.-.6).r;
 float mid=texture2D(tThread,vec2(k*.155+.4,r*.22-uPhase*.006),soft*1.5).g;
 float cloud=texture2D(tCloud,vec2(k*.35-r*.3,r*1.1-uPhase*.016)).r;
 float veil=smoothstep(-.10,.16,k)*exp(-pow(max(k-.16,0.)/.74,1.7));
 float bands=.30+.95*gauss((k-.17)/.13)+.72*gauss((k-.52)/.15)+.50*gauss((k-.94)/.19);
 float edge=smoothstep(.2,1.3,k);
 float grain=mix(1.,.10+1.9*fine*fine*fine+.85*mid,(.48+.50*edge)*(1.-.55*soft));
 float reach=1.-smoothstep(uLength*.50,uLength,r+.22*uLength*(cloud-.5));
 float fall=exp(-r/(.20+.34*uLength))/(.10+3.6*r);
 float veilWide=smoothstep(-.35,.3,k)*exp(-pow(max(k-.1,0.)/1.25,1.6))*reach*fall*smoothstep(-.01,.06,s)*.16;
 float dust=veil*bands*grain*(.55+.9*cloud)*reach*fall*smoothstep(-.006,.022,s);
 vec3 dustCol=mix(vec3(1.,.88,.70),mix(vec3(1.,.68,.38),vec3(1.,.58,.26),uRest),smoothstep(0.,.34,r+.05*k));
 dustCol=mix(dustCol,vec3(.86,.50,.52),.55*smoothstep(.55,1.5,k)*(1.-.6*uRest));
 float glowTail=(dust+veilWide)*uShine*(1.-.38*soft);
 // Ion tail: straight and thin, a few strands, knots of light going out along it.
 float vb=v+.0035*sin(s*17.-uPhase*.5)*run*3.,wb=.0034+.019*run;
 float strand=texture2D(tThread,vec2(vb/wb*.045+.7,s*.3-uKnot*.5),soft*3.).g;
 float knot=texture2D(tCloud,vec2(s*.95-uKnot,.77)).g;knot=smoothstep(.42,.80,knot);
 float ion=(gauss(vb/wb)*.45+gauss(vb/(wb*.30))*.75)*(.30+1.0*strand)*(.40+1.5*knot);
 ion*=smoothstep(-.004,.03,s)*exp(-run/(.18+.55*uLength))*(1.-smoothstep(uLength*.70,uLength*1.15,r));
 // Stars, and the faint river of them, which the comet outshines.
 float over=clamp(glowTail*2.2,0.,1.),c=cos(uTurned),n=sin(uTurned);
 vec2 w=q-vec2(-.5,1.1);w=mat2(c,-n,n,c)*w;
 vec2 m=mat2(.80,.60,-.60,.80)*w;float across=m.y+.52;
 float milkA=texture2D(tCloud,m*1.1).r,milkB=texture2D(tCloud,m*3.1+.3).g;
 float river=gauss((across+.10*(milkA-.5))/.13);
 float lane=smoothstep(.30,.80,milkA*.55+milkB*.45+.25*gauss((across+.02)/.035));
 float air=smoothstep(.0,.20,h),night=uStar*air*(1.-.55*uOpen)*(1.-.75*over)*(1.-.5*uGather*exp(-r*5.));
 col+=(vec3(.036,.049,.088)*river*(.55+.7*milkB)*(1.-.72*lane)+vec3(.05,.03,.035)*gauss(across/.05)*milkB*(1.-lane)*.5)*night;
 vec3 pin=stars(w,11.,.50,px*1.2,tall)*1.5+stars(w+3.1,37.,.55-.3*river,px,tall)*.5;
 if(soft<.5)pin+=stars(w+7.7,83.,.62-.5*river,px,1.)*.20;
 col+=pin*night*(1.-.55*soft);
 if(uMeteorP>=0.){
  vec2 a=q-uMeteorA,b=uMeteorB-uMeteorA;float along=dot(a,b)/dot(b,b),off=abs(a.x*b.y-a.y*b.x)/length(b);
  float trail=exp(-max(uMeteorP-along,0.)*6.5)*(1.-smoothstep(uMeteorP-.012,uMeteorP+.004,along))*step(0.,along);
  col+=vec3(.72,.84,1.)*trail*gauss(off/(px*(.8+.5*soft)))*uMeteorAmp*(1.-.5*soft);
 }
 col*=1.-vec3(.20,.42,.62)*min(over*1.3,1.);
 col+=dustCol*glowTail+BLUE*ion*uShine*1.25*(1.-.45*uRest);
 s/=uSize;v/=uSize;r/=uSize;
 // The head: a fine drop, blunt toward the sun that is gone, drawn out into the tail.
 float hood=max(r-.80*s,0.);
 float drop=exp(-(v*v*1.25+s*s*(s>0.?.42:1.35))/(.0000125*(1.+.9*uOpen)*(1.+.8*soft)+px*px*.35));
 float coma=1./(1.+hood*hood/(.00016*(1.+.9*uOpen)*(1.-.35*soft)))*exp(-r*mix(34.,26.,uOpen));
 col+=vec3(1.,.90,.74)*drop*(1.5+3.6*uOpen+.5*uGather+.25*uKick)*(1.-.62*soft);
 col+=mix(vec3(.62,.74,.80),vec3(1.,.80,.54),.35+.5*uOpen)*coma*(.11+.10*uShort+.30*uOpen+.10*uGather+.05*uKick)*(1.-.45*soft);
 col+=mix(vec3(.10,.17,.27),vec3(.30,.19,.10),.4+.5*uRest)*exp(-r*6.5)*(.05+.05*uShort+.20*uOpen);
 // A thin mist wanders along the edge of the water.
 if(h<.06){float m=texture2D(tCloud,vec2(q.x*.8-uPhase*.009,h*2.2+.21)).r;m=smoothstep(.34,.80,m)*gauss((h-.011)/.013);col+=mix(vec3(.011,.025,.035),vec3(.14,.080,.052),uRest*.8)*m;}
 // Far low mountains that only the comet's light gives back.
 if(h<.085&&uPeaks>.001){
  float light=uPeaks*smoothstep(0.,.35,uPeaks*1.5-abs(q.x-uHead.x)*.9);
  for(int i=0;i<2;i++){
   float fi=float(i),k0=fi*.37+.05,x=q.x*(1.+.35*fi)+.31,H=(.070-.030*fi)*ridge(x,k0)+.002;
   vec2 at=vec2(x*2.3+h*1.6,h*6.5+k0);float fold=texture2D(tCloud,at).g;
   float face=.5+.5*clamp((fold-texture2D(tCloud,at+vec2(.035,.012)*clamp((uHead.x-q.x)*9.,-1.,1.)).g)*3.,-1.,1.);
   vec3 rock=mix(vec3(.010,.022,.052),vec3(.006,.014,.036),fi);
   rock+=mix(vec3(.050,.062,.105),vec3(.270,.165,.095),face)*(.5+.6*fold)*(.30+.70*face)*uLit*(.35+.65*gauss((q.x-uHead.x)*1.5));
   rock=mix(rock,col,.30*(1.-fi)+.55*exp(-h*75.));
   col=mix(col,rock,light*smoothstep(-px,px*(1.+3.*soft),H-h));
  }
 }
 return col;
}
void main(){
 vec2 q=vRay.xy/max(-vRay.z,.05);float px=max(fwidth(q.x),fwidth(q.y));
 if(q.y>=0.){gl_FragColor=vec4(sky(q,px,0.),1.);return;}
 // Still water. The mirror is a little longer than the sky, dimmer with every step nearer, and bent by one wave that is hardly one.
 float deep=-q.y;vec2 at=vec2(q.x,-1.)*uEyeY/max(deep,.0015);at.y-=uTravel;
 float far=exp(-.012*uEyeY/max(deep,.0015));
 float roll=texture2D(tCloud,at*vec2(.011,.046)+vec2(uPhase*.004,uPhase*.011)).r-.5,small=texture2D(tCloud,at*vec2(.05,.21)-vec2(0.,uPhase*.021)).g-.5;
 float band=gauss(log(max(deep,.0015)*uWave/uEyeY)/.22)*uWaveAmp;
 float bend=(roll*.026+small*.010*(1.+uKick))*far*(.5+deep*.6)*(1.-.5*uGather)+band*.007*sin(log(max(deep,.0015)*uWave/uEyeY)*16.);
 vec3 col=sky(vec2(q.x+bend*.16,max(deep*.88+bend,.0004)),px,1.);
 float keep=.09+.88*exp(-deep*5.);
 col=col*keep*vec3(.96,.96,1.02)+vec3(.0025,.0085,.024)*(1.-keep);
 col+=vec3(.05,.07,.11)*band*keep*.25;
 // The lamp in the hut reaches over the water as one thin thread.
 float lamp=gauss((q.x-uHut.x+bend*.5)/(.0022+.016*(deep-uHut.y)))*exp(-max(deep-uHut.y,0.)*22.)*smoothstep(uHut.y+.026,uHut.y+.046,deep);
 col+=vec3(1.,.62,.10)*lamp*.34*smoothstep(-.12,.16,small+.05);
 gl_FragColor=vec4(col,1.);
}`
// Two small pictures by rule, both repeating without a seam: threads (fast across, slow along) and cloud.
export function createNoise(THREE, random) {
  const lattice = (nx, ny) => { const a = new Float32Array(nx * ny); for (let i = 0; i < a.length; i++) a[i] = random(); return a }
  const ease = f => f * f * (3 - 2 * f)
  const make = (w, h, channels) => {
    const sum = channels.map(() => new Float32Array(w * h)), data = new Uint8Array(w * h * 4)
    channels.forEach((octaves, c) => {
      const into = sum[c]; let low = 1e9, high = -1e9
      for (const [nx, ny, amp] of octaves) {
        const grid = lattice(nx, ny)
        for (let y = 0; y < h; y++) {
          const gy = y * ny / h, y0 = Math.floor(gy), fy = ease(gy - y0), a = y0 % ny * nx, b = (y0 + 1) % ny * nx
          for (let x = 0; x < w; x++) {
            const gx = x * nx / w, x0 = Math.floor(gx), fx = ease(gx - x0), x1 = (x0 + 1) % nx, up = grid[a + x0] + (grid[a + x1] - grid[a + x0]) * fx, dn = grid[b + x0] + (grid[b + x1] - grid[b + x0]) * fx
            into[y * w + x] += amp * (up + (dn - up) * fy)
          }
        }
      }
      for (const x of into) { if (x < low) low = x; if (x > high) high = x }
      for (let i = 0; i < into.length; i++) data[i * 4 + c] = 255 * (into[i] - low) / (high - low)
    })
    for (let i = 3; i < data.length; i += 4) data[i] = 255
    const t = new THREE.DataTexture(data, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true
    return t
  }
  return {
    thread: make(512, 16, [[[24, 2, .5], [61, 3, .7], [128, 4, .8], [256, 4, .7], [512, 5, .5]], [[16, 2, 1], [37, 2, .8], [90, 3, .5]]]),
    cloud: make(128, 128, [[[4, 4, 1], [9, 9, .55], [19, 19, .3], [40, 40, .16], [84, 84, .08]], [[6, 6, 1], [13, 13, .6], [27, 27, .36], [58, 58, .2]]])
  }
}
