// Draws the sea. It knows nothing about the rules: it is given lights, shapes
// and ribbons, and paints them. Every jelly is a lamp, and yours casts shadows.
const quad = `#version 300 es
in vec2 at; out vec2 uv; void main(){ uv=at*.5+.5; gl_Position=vec4(at,0.,1.); }`;
const noise = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }`;
const water = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform vec2 view, cam; uniform float time, pulse, calm; uniform vec3 tide, next; uniform float dread;
uniform int lamps, rocks; uniform vec4 lampAt[24]; uniform vec3 lampHue[24]; uniform vec3 rockAt[16]; uniform vec2 me;
${noise}
void main(){
  vec2 p=cam+(uv-.5)*view; float t=time*calm;
  vec2 q=p*.0011; float deep=fbm(q+vec2(t*.012,-t*.008)), fine=fbm(q*3.1-vec2(t*.03,0.)+deep*1.7);
  vec3 c=mix(vec3(.004,.017,.042),vec3(.008,.062,.088),deep*.9+fine*.25);
  c+=vec3(.022,.012,.05)*smoothstep(.45,.85,fbm(q*.6+9.));
  // Light falling from far above, bent by a surface nobody ever sees.
  vec2 w=p*.0042+vec2(fine*1.2,t*.05); float net=pow(1.-abs(sin(w.x+sin(w.y*1.3+t*.14)*1.1)*sin(w.y*1.1+sin(w.x*.9-t*.11)*1.2)),7.);
  c+=vec3(.012,.05,.055)*net*(.35+.5*pulse)*(.4+deep);
  // Lamps light the water itself.
  for(int i=0;i<lamps;i++){
    vec2 d=p-lampAt[i].xy; float reach=lampAt[i].z, g=dot(d,d)/(reach*reach);
    if(g>9.) continue;
    float lit=exp(-g*2.1)*.34+.13/(1.+g*11.);
    if(i==0) for(int k=0;k<rocks;k++){
      // Soft shadow: how squarely does this rock stand between here and the lamp?
      vec2 a=rockAt[k].xy-lampAt[0].xy, v=d; float l=length(v)+.001; vec2 n=v/l; float along=dot(a,n);
      if(along>0.&&along<l+rockAt[k].z*.4){ float off=abs(a.x*n.y-a.y*n.x)/rockAt[k].z; lit*=1.-.82*(1.-smoothstep(.62,1.12+along*.0009,off))*smoothstep(0.,rockAt[k].z*1.2,l-along+rockAt[k].z*.5); }
    }
    c+=lampHue[i]*lit*lampAt[i].w*(.62+.75*fine);
  }
  // The dark. Its edge is ink that never holds still.
  vec2 e=p-tide.xy; float r=length(e), a=atan(e.y,e.x);
  float torn=(fbm(vec2(a*7.,r*.004-t*.16)+deep)-.5)*150.+(noise(p*.019+t*.3)-.5)*34.;
  float past=r-tide.z+torn*smoothstep(0.,260.,tide.z);
  float ink=smoothstep(-26.,130.,past);
  float rim=exp(-pow((past+14.)/30.,2.))*.8+exp(-pow((past+30.)/110.,2.))*.24;
  c=mix(c,vec3(.0015,.0008,.005)+vec3(.02,.004,.04)*pow(fine,2.5),ink*.97);
  c+=vec3(.62,.13,.55)*rim*(.6+.55*noise(p*.013-t*.4))*(.75+.6*pulse+dread*.5);
  // The next safe water, a thin dotted promise.
  if(next.z>0.){ vec2 n=p-next.xy; float d=abs(length(n)-next.z), dash=smoothstep(.1,.3,abs(sin(atan(n.y,n.x)*max(6.,next.z*.045)+t*.3)));
    c+=vec3(.42,.95,.85)*(exp(-d*d/5.)*.42*dash+exp(-d/40.)*.018)*(1.-ink); }
  o=vec4(c,1.);
}`;
const spriteV = `#version 300 es
in vec2 at; in vec4 i0,i1,i2,i3,i4; uniform vec2 view,cam; out vec2 p; flat out vec4 a,b,l,h;
void main(){ float c=cos(i0.w),s=sin(i0.w); p=at*1.6; vec2 q=p*i0.z; if(i1.x==7.) q.x*=i1.y; q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
  a=i1;b=i2;l=i3;h=i4; if(i1.x<2.){ float sx=l.x*c+l.y*s; l.y=-l.x*s+l.y*c; l.x=sx; }
  gl_Position=vec4((i0.xy+q-cam)/view*2.,0.,1.); }`;
const spriteF = `#version 300 es
precision highp float; in vec2 p; flat in vec4 a,b,l,h; out vec4 o; uniform float time,pulse; uniform sampler2D glyphs;
${noise}
void main(){
  float k=a.x, r=length(p), an=atan(p.y,p.x);
  if(k==0.){ // coral
    float s=a.y, n=5.+floor(s*6.), lobe=.9+.075*cos(an*n+s*31.)+.03*cos(an*n*2.+s*9.);
    float d=r/lobe; if(d>1.12) discard;
    float fold=sin(an*(n*3.)+sin(r*9.+s*20.)*1.5+s*7.), ring=sin(r*15.-s*12.);
    float ridge=fold*ring; vec2 g=p*(.75+.25*ridge)+vec2(cos(an*n*3.),sin(an*n*3.))*.16*ring;
    vec3 N=normalize(vec3(g,sqrt(max(.03,1.-min(1.,d*d))))); float lit=max(0.,dot(N,normalize(vec3(l.xy,.42))));
    vec3 base=mix(vec3(.38,.10,.26),mix(vec3(.08,.27,.36),vec3(.42,.19,.09),step(.66,s)),step(.36,s));
    float edge=pow(clamp(d,0.,1.),5.);
    vec3 c=base*(.055+.05*ridge)+base*h.rgb*lit*l.z*2.4+h.rgb*edge*lit*l.z*1.5;
    float tip=smoothstep(.55,1.,fold)*smoothstep(.4,.9,ring)*smoothstep(1.,.5,d);
    c+=mix(base*2.6,vec3(.4,1.,.9),.35)*tip*(.09+.34*pulse+.3*l.z);
    c+=vec3(1.,.93,.8)*a.z*(edge*1.8+tip);
    float m=1.-smoothstep(.95,1.03,d); o=vec4(c*m,m); return; }
  if(k==1.){ // stone
    float s=a.y, f=6.28318/(5.+floor(s*3.)), seg=cos(floor(.5+(an+s*6.)/f)*f-(an+s*6.))*r, d=mix(seg,r,.45)*1.03; if(d>1.7) discard;
    vec3 N=normalize(vec3(p*.9+.12*vec2(noise(p*4.+s*40.)-.5,noise(p*4.+s*70.)-.5),sqrt(max(.05,1.-min(1.,d*d)))));
    vec3 L=normalize(vec3(l.xy,.5)); float lit=max(0.,dot(N,L)), sp=pow(max(0.,dot(reflect(-L,N),vec3(0,0,1))),18.);
    float spiral=smoothstep(.75,1.,sin(r*19.-an*2.+s*9.))*smoothstep(.8,.3,r);
    vec3 c=vec3(.22,.27,.33)*(.085+lit*l.z*1.9*h.rgb)+h.rgb*sp*l.z*.9+vec3(.35,.75,.9)*spiral*(.08+.25*l.z+.2*pulse);
    float m=1.-smoothstep(.96,1.03,d), hot=a.z;
    c+=mix(vec3(1.,.45,.15),vec3(1.,.95,.85),hot)*hot*(pow(clamp(d,0.,1.),3.)*1.7+.25);
    vec3 halo=vec3(1.,.55,.25)*hot*exp(-max(0.,d-1.)*5.)*(1.-m)*.7;
    o=vec4(c*m+halo,m); return; }
  if(k==2.){ // jelly, facing +x
    float ph=a.y, light=a.z, hot=a.w; vec2 q=vec2((p.x+.28)/(1.22-.2*ph),p.y/(.9+.17*ph));
    float d=length(q), dome=1.-smoothstep(.955,1.02,d), hem=q.x+.06-.05*cos(q.y*17.)-.10*q.y*q.y*(1.-ph*2.); 
    float m=dome*smoothstep(-.09,-.03,hem);
    float edge=pow(clamp(d,0.,1.),7.), rib=pow(abs(cos(atan(q.y,q.x+.55)*9.)),10.)*smoothstep(.15,.7,d), lip=exp(-hem*hem*95.)*dome;
    vec2 g=vec2(p.x-.12,p.y); float ga=atan(g.y,g.x), heart=exp(-pow((length(g)-.23-.09*cos(ga*4.))/.075,2.));
    float core=exp(-dot(g,g)*5.5);
    vec3 c=b.rgb*b.rgb*(.10+edge*1.35+rib*.34+lip*.8)+mix(b.rgb,vec3(1.),.3)*(heart*.62+core*(.12+light*.55))*(1.+.35*pulse);
    c=mix(c,vec3(1.,.97,.9)*(edge*1.9+lip*1.5+core*.6+.1),hot*.6);
    float out1=exp(-max(0.,length(p)-.2)*2.9)*(.05+.09*light+.2*hot);
    o=vec4(c*m*b.a+mix(b.rgb,vec3(1.,.9,.75),hot)*out1*b.a,m*.62*b.a); return; }
  if(k==3.){ float tw=.72+.28*sin(time*3.+a.y*40.); o=vec4(b.rgb*(exp(-r*r*26.)*2.6+exp(-r*3.2)*.3*smoothstep(1.6,.9,r))*tw*b.a,0.); return; }
  if(k==4.){ // pearl
    float m=1.-smoothstep(.96,1.02,r); vec3 N=vec3(p,sqrt(max(0.,1.-r*r))); float band=dot(N,vec3(.3,.5,.8))*5.+time*.6;
    vec3 iri=.55+.45*cos(band+vec3(0.,2.1,4.2)); vec3 c=mix(vec3(.95,.92,.85),iri,.5)*(.6+.7*N.z)+pow(max(0.,dot(N,normalize(vec3(-.5,-.6,.8)))),24.)*2.;
    o=vec4(c*m*1.25+mix(vec3(1.),iri,.4)*exp(-max(0.,r-1.)*4.)*(1.-m)*(.5+.35*pulse)*smoothstep(1.6,1.2,r),m); return; }
  if(k==5.){ // pod carrying a gift
    float m=1.-smoothstep(.94,1.02,r), edge=pow(clamp(r,0.,1.),4.);
    vec2 g=clamp(p*.72+.5,0.,1.), cell=vec2(mod(a.y,4.),floor(a.y/4.)); float ink=texture(glyphs,(cell+vec2(g.x,g.y))/4.).a*step(r,.95);
    vec3 c=b.rgb*(.07+edge*1.3)+vec3(1.)*ink*1.25; o=vec4((c*m+b.rgb*exp(-max(0.,r-1.)*4.5)*(1.-m)*.42*smoothstep(1.6,1.2,r))*b.a,m*.72*b.a); return; }
  if(k==6.){ // ring: y width, z dashes, w sweep 0..1
    float w=a.y, d=abs(r-1.)/w, dash=a.z>0.?smoothstep(-.1,.25,cos(an*a.z)):1.; float cut=a.w<1.?step(fract(an/6.28318+1.25),a.w):1.;
    o=vec4(b.rgb*exp(-d*d)*dash*cut*b.a,0.); return; }
  if(k==7.){ float g=exp(-p.x*p.x*2.6-p.y*p.y*7.); o=vec4(b.rgb*g*b.a,0.); return; }
  o=vec4(b.rgb*smoothstep(1.,.1,r)*b.a,0.);
}`;
const ribbonV = `#version 300 es
in vec2 at; in float side; in vec4 hue; uniform vec2 view,cam; out float s; out vec4 c;
void main(){ s=side; c=hue; gl_Position=vec4((at-cam)/view*2.,0.,1.); }`;
const ribbonF = `#version 300 es
precision highp float; in float s; in vec4 c; out vec4 o; void main(){ float e=1.-s*s; o=vec4(c.rgb*c.a*(e*e*1.1+.12*e),0.); }`;
const down = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D from; uniform vec2 px; uniform float first;
void main(){ vec3 c=texture(from,uv).rgb*4.; c+=texture(from,uv+px).rgb+texture(from,uv-px).rgb+texture(from,uv+px*vec2(1,-1)).rgb+texture(from,uv+px*vec2(-1,1)).rgb;
  c/=8.; if(first>.5){ float b=max(c.r,max(c.g,c.b)); c*=smoothstep(.35,1.5,b); } o=vec4(min(c,vec3(12.)),1.); }`;
const up = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D from; uniform vec2 px; uniform float gain;
void main(){ vec3 c=vec3(0.); c+=texture(from,uv+px*vec2(-2,0)).rgb+texture(from,uv+px*vec2(2,0)).rgb+texture(from,uv+px*vec2(0,2)).rgb+texture(from,uv+px*vec2(0,-2)).rgb;
  c+=2.*(texture(from,uv+px).rgb+texture(from,uv-px).rgb+texture(from,uv+px*vec2(1,-1)).rgb+texture(from,uv+px*vec2(-1,1)).rgb); o=vec4(c/12.*gain,1.); }`;
const finish = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D scene, glow; uniform vec4 waves[6]; uniform vec2 view; uniform float time, hurt, fade;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){
  vec2 q=uv; for(int i=0;i<6;i++){ if(waves[i].w<=0.) continue; vec2 d=(uv-waves[i].xy)*view; float r=length(d), w=exp(-pow((r-waves[i].z)/26.,2.)); q-=normalize(d+.001)/view*w*waves[i].w; }
  vec2 e=uv-.5; float far=dot(e,e); vec2 split=e*far*.006*(1.+hurt*5.);
  vec3 c=vec3(texture(scene,q+split).r,texture(scene,q).g,texture(scene,q-split).b)+texture(glow,q).rgb*.42;
  c*=1.-far*.75; c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(1.2,.75,1.05),hurt*.35);
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./1.9));
  c+=(hash(uv*view+fract(time)*71.)-.5)*.014; o=vec4(c*fade,1.);
}`;

export function createSea(canvas, icons) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
  if (!gl) throw new Error("This browser cannot draw the sea");
  const wide = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    ["at", "i0", "i1", "i2", "i3", "i4"].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    if (v === ribbonV) { gl.bindAttribLocation(p, 1, "side"); gl.bindAttribLocation(p, 2, "hue"); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  };
  const P = { water: program(quad, water), sprite: program(spriteV, spriteF), ribbon: program(ribbonV, ribbonF), down: program(quad, down), up: program(quad, up), finish: program(quad, finish) };
  const box = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, box); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const flat = gl.createVertexArray(); gl.bindVertexArray(flat); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const each = 20, most = 3000, sprites = new Float32Array(each * most), spriteBuf = gl.createBuffer(), spriteVao = gl.createVertexArray();
  gl.bindVertexArray(spriteVao); gl.bindBuffer(gl.ARRAY_BUFFER, box); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuf); gl.bufferData(gl.ARRAY_BUFFER, sprites.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribDivisor(i + 1, 1); }
  const from = n => { for (let i = 0; i < 5; i++) gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, each * 4, (n * each + i * 4) * 4); };
  const rib = 7, ribMost = 30000, ribbons = new Float32Array(rib * ribMost), ribBuf = gl.createBuffer(), ribVao = gl.createVertexArray();
  gl.bindVertexArray(ribVao); gl.bindBuffer(gl.ARRAY_BUFFER, ribBuf); gl.bufferData(gl.ARRAY_BUFFER, ribbons.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, rib * 4, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, rib * 4, 8);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, rib * 4, 12);
  const atlas = gl.createTexture(); {
    const c = document.createElement("canvas"); c.width = c.height = 384; const g = c.getContext("2d");
    g.strokeStyle = "#fff"; g.lineWidth = 2.1; g.lineCap = g.lineJoin = "round";
    icons.forEach((d, i) => { g.setTransform(3, 0, 0, 3, (i % 4) * 96 + 12, Math.floor(i / 4) * 96 + 12); g.stroke(new Path2D(d)); });
    gl.bindTexture(gl.TEXTURE_2D, atlas); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  let targets = [], W = 0, H = 0;
  function target(w, h) {
    const tex = gl.createTexture(), fbo = gl.createFramebuffer(); w = Math.max(2, w | 0); h = Math.max(2, h | 0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (wide) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h };
  }
  function resize(w, h) {
    if (w === W && h === H) return;
    for (const t of targets) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }
    W = canvas.width = w; H = canvas.height = h;
    // [0] scene, [1] soft water, [2..] glow, each half the last
    targets = [target(w, h), target(w * .5, h * .5)];
    for (let i = 0, s = .5; i < 5; i++, s *= .5) targets.push(target(w * s, h * s));
  }
  let count = 0, points = 0;
  const api = {
    resize,
    begin() { count = points = 0; },
    // kind, place, size, turn, three numbers, colour, alpha, light on it
    sprite(kind, x, y, size, turn, p1, p2, p3, hue, alpha = 1, lx = 0, ly = 0, lit = 0, lamp = hue) {
      if (count >= most) return;
      sprites.set([x, y, size, turn, kind, p1, p2, p3, hue[0], hue[1], hue[2], alpha, lx, ly, lit, 0, lamp[0], lamp[1], lamp[2], 0], count++ * each);
    },
    get mark() { return count; },
    // points: [x, y, width, alpha] from root to tip
    ribbon(path, hue) {
      const n = path.length; if (n < 2 || points + n * 2 + 2 > ribMost) return;
      const put = (x, y, s, a) => { ribbons.set([x, y, s, hue[0], hue[1], hue[2], a], points++ * rib); };
      for (let i = 0; i < n; i++) {
        const [x, y, w, a] = path[i], b = path[Math.max(0, i - 1)], c = path[Math.min(n - 1, i + 1)], dx = c[0] - b[0], dy = c[1] - b[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w;
        if (!i) put(x + nx, y + ny, -1, 0);
        put(x + nx, y + ny, -1, a); put(x - nx, y - ny, 1, a);
        if (i === n - 1) put(x - nx, y - ny, 1, 0);
      }
    },
    draw(v, split) {
      if (gl.isContextLost()) return;
      const [scene, soft, ...glow] = targets, view = [v.w, v.h], bind = (t, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
      const to = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null); gl.viewport(0, 0, t ? t.w : W, t ? t.h : H); };
      gl.disable(gl.BLEND); gl.bindVertexArray(flat);
      let { p, u } = P.water; gl.useProgram(p); to(soft);
      gl.uniform2f(u.view, v.w, -v.h); gl.uniform2f(u.cam, v.x, v.y); gl.uniform1f(u.time, v.time); gl.uniform1f(u.pulse, v.pulse); gl.uniform1f(u.calm, v.calm); gl.uniform1f(u.dread, v.dread);
      gl.uniform3fv(u.tide, v.tide); gl.uniform3fv(u.next, v.next); gl.uniform1i(u.lamps, v.lamps.length); gl.uniform1i(u.rocks, v.rocks.length);
      if (v.lamps.length) { gl.uniform4fv(u.lampAt, v.lamps.flatMap(l => [l.x, l.y, l.reach, l.power])); gl.uniform3fv(u.lampHue, v.lamps.flatMap(l => l.hue)); }
      if (v.rocks.length) gl.uniform3fv(u.rockAt, v.rocks.flatMap(r => [r.x, r.y, r.r]));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      ({ p, u } = P.up); gl.useProgram(p); to(scene); bind(soft.tex, 0); gl.uniform1i(u.from, 0); gl.uniform2f(u.px, .3 / soft.w, .3 / soft.h); gl.uniform1f(u.gain, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sprites, 0, count * each);
      gl.bindBuffer(gl.ARRAY_BUFFER, ribBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ribbons, 0, points * rib);
      const some = (a, b) => {
        if (b <= a) return;
        const { p, u } = P.sprite; gl.useProgram(p); gl.bindVertexArray(spriteVao); gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuf); from(a);
        gl.uniform2f(u.view, v.w, -v.h); gl.uniform2f(u.cam, v.x, v.y); gl.uniform1f(u.time, v.time); gl.uniform1f(u.pulse, v.pulse); bind(atlas, 0); gl.uniform1i(u.glyphs, 0);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b - a);
      };
      some(0, split);
      if (points) { const { p, u } = P.ribbon; gl.useProgram(p); gl.bindVertexArray(ribVao); gl.uniform2f(u.view, v.w, -v.h); gl.uniform2f(u.cam, v.x, v.y); gl.drawArrays(gl.TRIANGLE_STRIP, 0, points); }
      some(split, count);
      gl.disable(gl.BLEND); gl.bindVertexArray(flat);
      ({ p, u } = P.down); gl.useProgram(p); gl.uniform1i(u.from, 0);
      let last = scene; glow.forEach((t, i) => { to(t); bind(last.tex, 0); gl.uniform2f(u.px, 1 / last.w, 1 / last.h); gl.uniform1f(u.first, i ? 0 : 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); last = t; });
      ({ p, u } = P.up); gl.useProgram(p); gl.uniform1i(u.from, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = glow.length - 1; i > 0; i--) { to(glow[i - 1]); bind(glow[i].tex, 0); gl.uniform2f(u.px, .5 / glow[i].w, .5 / glow[i].h); gl.uniform1f(u.gain, .82); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.disable(gl.BLEND);
      ({ p, u } = P.finish); gl.useProgram(p); to(null); bind(scene.tex, 0); bind(glow[0].tex, 1); gl.uniform1i(u.scene, 0); gl.uniform1i(u.glow, 1); gl.activeTexture(gl.TEXTURE0);
      const waves = new Float32Array(24); v.waves.slice(-6).forEach((w, i) => waves.set([.5 + (w.x - v.x) / v.w, .5 - (w.y - v.y) / v.h, w.r, w.power], i * 4));
      gl.uniform4fv(u.waves, waves); gl.uniform2f(u.view, v.w, v.h); gl.uniform1f(u.time, v.time); gl.uniform1f(u.hurt, v.hurt); gl.uniform1f(u.fade, v.fade); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
  return api;
}
