import { random } from "../../kit/run.mjs";
import { plane, program, space } from "./gl.mjs";
import { islands } from "./coast.mjs";

// Periodic waves. Two independent slopes, a long swell and salt grain.
// The water, the light passing through it and the reflection all sample
// the same moving surface.
export function waves(gl) {
  const size = 256, r = random(43019);
  const field = new Float32Array(size * size * 4), pixels = new Uint8Array(field.length);
  for (const n of [8, 16, 32, 64, 128]) {
    const step = size / n, mask = n - 1, coarse = n < 32;
    const amp = (coarse ? .46 : .42) * (n === 16 || n === 64 ? .72 : n === 128 ? .37 : 1);
    for (let ch = coarse ? 2 : 0; ch < (coarse ? 3 : 2); ch++) {
      const a = Float32Array.from({ length: n * n }, () => 2 * r() - 1);
      for (let y = 0; y < size; y++) {
        const y0 = Math.floor(y / step), f = y / step - y0, v = f * f * (3 - 2 * f);
        const i = y0 * n, j = ((y0 + 1) & mask) * n;
        for (let x = 0; x < size; x++) {
          const p = Math.floor(x / step), q = (p + 1) & mask;
          const t = x / step - p, u = t * t * (3 - 2 * t);
          const here = a[i + p] * (1 - u) + u * a[i + q], next = a[j + p] * (1 - u) + u * a[j + q];
          field[4 * (size * y + x) + ch] += amp * (here * (1 - v) + v * next);
        }
      }
    }
  }
  for (let i = 0; i < field.length; i++) pixels[i] = i % 4 === 3 ? r() * 255 : Math.min(255, Math.max(0, 128 + 156 * field[i]));
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  return texture;
}

const fragment = `#version 300 es
${space}
out vec4 outColor;
uniform vec4 tide; // approach to land, contact, wave scale, boundary current
uniform sampler2D islands;
uniform vec4 crest; // projected contact, width and winner
uniform vec4 first, second; // two approaching overhead reflections

vec3 water(vec2 p, vec2 q, float r, vec2 wind, float sky, float height) {
  // Streaming light below the broken ring of the sky. Cones are fixed to
  // the swell above us, so it is possible to swim in and out of their light.
  float t = life.x*.031, rise=light.x;
  float spread = 1.08 + max(0.,-q.y)*.37;
  vec2 along = vec2((q.x-.26+wind.x*.016)/spread + .116*height, .036*height);
  vec3 rays = texture(ripples,along*vec2(.44,.57)+vec2(t*.3,.011*camera.y)).rgb;
  float fine = noise(along*vec2(1.74,.92)+vec2(-t*.31,.013*camera.y));
  float shaft = .21 + .59*rays.b + .58*sq(rays.r) + .12*rays.g + .36*sq(fine);
  float fall = smoothstep(-1.37,1.26,p.y+.13) * .71;
  float glow = 1./(1.+sq(length((q-vec2(.22,.12))*vec2(.83,.43)))*1.27);
  float rift = sin(.124*camera.y+1.7*life.z-1.9);
  float open = smoothstep(-.77,.85,rift);
  float reef = smoothstep(.33,.73,rise);
  float l = (.25 + .21*rise + .08*tide.x + .12*light.z);
  vec3 abyss = mix(vec3(.007,.031,.075),vec3(.007,.144,.206),fall+.1*rise);
  vec3 cold = mix(vec3(.072,.31,.61),vec3(.016,.65,.65),.38+.57*open);
  vec3 sea = mix(cold,vec3(.043,.7,.526),.75*reef);
  vec3 lightWell = mix(sea,vec3(.94,.78,.47),tide.x*.6);
  vec3 c = abyss + sea*l*(.48+fall+sky*.47)*(.29+.71*shaft);
  c += lightWell*glow*(.16+.73*shaft)*(.68+.29*rise);
  c += vec3(.96,.72,.48) * glow * smoothstep(.83,1.47,shaft)*(.35+.64*rise);
  c += vec3(.23,.46,.44)*exp(-2.8*abs(r-1.))*(.12+.83*sky);
  c += (.16+tide.x*.16)*vec3(.25,.36,.24)*sky*(wind.y+.5);
  c += sky*sq(sat(.24+.79*shaft))*vec3(.027,.096,.136);
  c += vec3(.042,.083,.137)*sat(.3+.68*rift)*fall;
  return c;
}

// The distant coast sits all the way around the window. As the rings
// ascend, a few spires grow separate from the silhouette and show trees.
vec3 coast(vec3 c, vec2 q, float arc, float r, vec2 wind) {
  // Broad waves move the horizon. Fine waves move light along it. Keep
  // the two separate so the ridge has a continuous shape in the swell.
  vec4 land = texture(islands,vec2(arc+.003*camera.x,.5));
  float trees = land.b*(.025+.103*light.x);
  float low = 1.016 - (.28+.28*light.x)*land.g;
  float high = 1.019 - (.236+.39*light.x)*land.r - trees;
  float haze = smoothstep(low-.019,low+.022,r);
  float foothill = smoothstep(low+.021,low+.27,r);
  float sunset = 1.-smoothstep(-.1,.97,q.y+.25*q.x);
  vec3 shade = mix(vec3(.852,.528,.478),vec3(.457,.423,.54),foothill);
  shade+=sunset*vec3(.18,.17,.089);
  c=mix(c,shade,haze*.86);
  float deep = smoothstep(high,high+.231,r);
  vec3 stone = mix(vec3(.403,.374,.442),vec3(.077,.227,.298),deep);
  stone+=vec3(.42,.25,.109)*(.68*sunset+.11*land.a+.19*wind.x)*(1.-deep);
  stone*=.93+.1*smoothstep(.05,.58,land.r);
  float mist=smoothstep(.852,1.007,r)*(.38+.31*wind.y);
  stone=mix(stone,vec3(.52,.72,.734),mist);
  return mix(c,stone,smoothstep(high-.008,high+.012,r));
}

// A thin inverted double image lives in the displaced ceiling. It draws
// closer to its own ring, then folds into the same ripple at contact.
vec3 mirror(vec3 c, vec2 p, vec2 bend, vec4 ring, vec3 tint) {
  vec2 d = (p-ring.xy+.57*bend)*vec2(1.,1.76);
  float z=abs(length(d)-ring.z);
  float glitter = .51+.49*smoothstep(-.07,.044,bend.y);
  float rim = (1.-smoothstep(.008,.023,z))*.64+.23*exp(-z*19.);
  return mix(c,tint,ring.w*rim*glitter);
}

void main() {
  float t = life.x, rise = light.x, warm = sun.w, near = tide.x;
  vec2 p = toScreen(gl_FragCoord.xy);
  vec2 q = (p-sun.xy) / (sun.z*vec2(1.,.596+.068*near));
  vec2 sea = vec2(p.x+.027*camera.x+.01*t, p.y*3.27-.023*t+.007*camera.y);
  vec3 w0=texture(ripples,sea*vec2(.63,1.24)).rgb-.5;
  vec3 w1=texture(ripples,sea*vec2(1.6,2.13)+vec2(-.031,.079)*t+w0.rg*.067).rgb-.5;
  vec3 w2=texture(ripples,sea*vec2(.18,.34)-vec2(.015,.004)*t).rgb-.5;
  vec2 wind=w0.rg+.43*w1.rg+1.36*w2.rg;
  float strength=(.012+.027*min(2.,dot(q,q))+.041*near)*tide.z;
  vec2 bend = (w2.rg*1.34+w0.rg*.45+.16*w1.rg)*vec2(.71,1.59)*strength;
  q+=bend;
  float burst=0., front=0., curl=0.;
  if (life.w>0.) {
    float age=life.w;
    vec2 d=(p-crest.xy)*vec2(1.,1.73);
    float dist=length(d)-crest.z;
    float walk = dist - sqrt(age)*.72;
    float limit = (1.-smoothstep(.31,1.8,age));
    float ripple = sin(54.*walk-6.*age+.7*w2.r) * exp(-5.7*abs(walk));
    front=(1.-smoothstep(.013,.104,abs(walk)))*limit;
    curl=ripple*limit;
    burst = smoothstep(.0,.132,age)*limit*exp(-1.66*abs(walk+.21));
    q += d/(.18+length(d))*.086*curl + wind*burst*vec2(.38,.61);
    q += .071*burst*vec2(w1.x*.7,w1.y);
  }
  float r=length(q), arc=atan(q.x,q.y)/TAU+.5;
  float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  float sky=smoothstep(-2.55,-.23,q.y) * (1.-.32*smoothstep(.45,1.9,abs(q.x)));
  vec3 c=water(p,q,r,wind,sky,-q.y);
  float shimmer=smoothstep(.62,1.24,r)*(1.-smoothstep(1.,2.95,r));
  float prism = abs(w0.r+.44*w1.g+.76*w2.r);
  float reef = 1.-smoothstep(.002,.038,abs(prism-.17));
  vec3 gleam = vec3(.63,.96,.88);
  float rim=abs(r-1.);
  c += gleam * (.069+.14*reef+.36*sq(sat(wind.y+.07))) * shimmer * (.7+.32*rise);
  c += vec3(.72,.64,.36)*smoothstep(.90,1.23,1.32-rim)*(1.-smoothstep(.05,.35,rim))*(.37+.49*wind.y);
  vec2 star=vec2(.26+.06*sin(life.z*14.),-.23+.06*near);
  vec2 dif=(q-star)*vec2(1.,.6);
  float halo=dot(dif,dif);
  if (r<1.31) {
    vec3 bright = vec3(1.,.98,.85);
    vec3 peach = mix(vec3(1.,.53,.39),vec3(1.,.675,.46),warm);
    vec3 disc = mix(peach,bright,smoothstep(-.2,.99,q.y+.66-.68*r));
    vec3 cloud=texture(ripples,vec2(q.x*.19,q.y*.57)+vec2(t*.003,life.z)).rgb;
    float cloudiness = smoothstep(.64,.91,cloud.b*.82+cloud.r*.35+.24*q.y);
    disc=mix(disc,vec3(.96,.44,.35),.38*cloudiness);
    disc=mix(disc,vec3(.93,.995,.91),smoothstep(.15,.98,q.y-.17*q.x)*.77);
    disc=coast(disc,q,arc,r,wind);
    disc=mix(disc,vec3(1.,.915,.64),.55*exp(-halo*7.));
    disc+=vec3(1.,.95,.75)*.7*(1.-smoothstep(.0052,.0059,halo));
    disc+=.18*vec3(1.,.66,.4)*reef*(.1+smoothstep(.4,1.,r));
    float edge=1.-smoothstep(.97,1.012,r);
    c=mix(c,disc,edge*.99);
    c+=vec3(.84,.86,.66)*exp(-90.*rim)*.75;
    c+=vec3(1.,.76,.43)*exp(-17.*halo)*.32;
  }
  c+=vec3(1.,.61,.28)*.115*exp(-1.6*halo);
  if(near>.001 && life.w<.18) {
    c=mirror(c,p,bend,first,vec3(.45,.96,1.));
    c=mirror(c,p,bend,second,vec3(.97,.18,.089));
  }
  if(life.w>0.) {
    vec3 rimColour=mix(vec3(.41,.96,1.),vec3(1.,.253,.098),crest.w);
    float stain=sat(.46*front+.39*curl+.47*burst);
    c=mix(c,c*mix(vec3(.09,.28,.39),rimColour,.61)+.16*rimColour,stain);
    c+=vec3(.93,.95,.71)*sq(sat(.61*front+.85*burst*reef+.71*abs(curl)));
  }
  float side=abs(p.x+camera.x*.06);
  float shadow=smoothstep(.28,.89,side+.006*(wind.x+.2));
  c *= 1.-shadow*(.15+.17*(1.-smoothstep(-.9,.2,p.y))+.2*tide.w);
  c *= 1.-.22*smoothstep(.55,1.28,-p.y);
  c=mix(c,vec3(.006,.055,.094),light.z*.88*(1.-smoothstep(-.39,-.03,p.y)));
  c+=vec3(grain*.015);
  outColor=vec4(c,1.);
}`;

export function daylight(gl) {
  const shader = program(gl, plane, fragment, "daylight 1"), coast = islands(gl);
  return (f, s) => {
    shader.use(f);
    coast(s, shader);
    const hit = f.first;
    shader.four("crest", hit.x, hit.y, hit.radius, hit.side);
    for (const contact of f.impacts) {
      const approach = Math.min(1, Math.max(0, -contact.age * .39));
      const shine = Math.min(1, .23 + f.near * .57) * (1 - approach) * (1 - f.break);
      shader.four(contact.side ? "second" : "first", contact.x, contact.y + approach * .44,
        contact.radius * (1 - .34 * approach), shine);
    }
    shader.four("tide", f.near, f.touch, f.calm ? .63 : 1, Math.max(0, Math.abs(f.x) - 1.7));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
