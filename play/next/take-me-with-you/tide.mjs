import { program } from "./ink.mjs";

// A current runs from the foot of the wave, up the face and right over the
// crest. The foam, the reflection and the airborne divers use the same map.
export const curl = `
uniform vec4 wave;   // foot of wave, signed width, height
uniform vec4 flow;   // time, phase, impact, distance
vec2 bezier(vec2 a,vec2 b,vec2 c,vec2 d,float t) {
  float u=1.-t;
  return u*u*(a*u+3.*b*t)+t*t*(3.*c*u+d*t);
}
vec2 current(float u,float v) {
  vec2 p;
  vec2 top=mix(vec2(-.01,-.77),vec2(.035,-.457),u);
  if(flow.w>.4) {
    top=mix(vec2(.056,-.49),vec2(.2,-.21),u);
    if(v<.68) {
      p=bezier(mix(vec2(-.68,.51),vec2(1.64,.17),u),
        mix(vec2(-.59,-.27),vec2(.91,.11),u),
        mix(vec2(-.37,-.53),vec2(-.19,-.17),u),top,v/.68);
    } else {
      p=bezier(top,mix(vec2(.375,-.44),vec2(.42,-.22),u),
        mix(vec2(.48,-.19),vec2(.39,-.013),u),
        mix(vec2(.69,-.09),vec2(.67,-.056),u),(v-.68)/.32);
    }
  } else if(v<.68) {
    p=bezier(mix(vec2(-.84,.45),vec2(1.18,.013),u),
      mix(vec2(-.35,-.13),vec2(.67,-.003),u),
      mix(vec2(-.48,-.718),vec2(-.21,.043),u),top,v/.68);
  } else {
    p=bezier(top,mix(vec2(.254,-.796),vec2(.098,-.59),u),
      mix(vec2(.408,-.553),vec2(.266,-.54),u),
      mix(vec2(.283,-.387),vec2(.228,-.445),u),(v-.68)/.32);
  }
  float phase=flow.y+flow.x*1.11;
  // Some crests curl under themselves. Others stretch into a ledge.
  float tongue=smoothstep(.66,1.,v), leaning=sin(flow.y*2.-.7);
  float wind=cos(flow.y+.9);
  p.x+=.037*leaning*smoothstep(.28,.72,v)*(1.-.65*u)+.066*wind*tongue;
  p.y+=.045*leaning*sin(3.14159*v)*smoothstep(.45,.81,v)-.076*wind*tongue*(.62+.38*u);
  float lift=smoothstep(.12,.83,v);
  p+=lift*vec2(.025*sin(phase+v*2.)+.052*flow.z,
    .028*sin(phase-.6)+.018*cos(phase*1.5+u*1.6)-.027*flow.z);
  p+=vec2(.005,.007)*sin(v*23.-flow.x*2.6+u*6.+flow.y);
  p.y+=.006*sin(v*41.-flow.x*3.+u*5.)*smoothstep(.6,1.,u);
  float fringe=smoothstep(.38,.68,v)*(1.-u)*(1.-u);
  float gust=sin(v*38.-phase*3.6)+.52*sin(v*83.-phase*5.7)+.31*sin(v*135.-phase*5.1);
  p+=fringe*vec2(.012*gust,.019*gust-.021*sin(v*16.+phase));
  p+=vec2(.031,.045)*smoothstep(.855,1.,v)*sin(u*9.+phase*2.1);
  return wave.xy+p*wave.zw;
}`;

const vertex = `#version 300 es
layout(location=0) in vec2 strip;
uniform vec2 size;
out vec2 film;
${curl}
void main() {
  film=strip;
  vec2 p=current(strip.x,strip.y);
  gl_Position=vec4((p/size-.5)*vec2(2.,-2.),0.,1.);
}`;

const fragment = `#version 300 es
precision highp float;
uniform vec4 flow;
uniform sampler2D paper;
in vec2 film;
out vec4 colour;
vec2 noise(vec2 p) {return texture(paper,p/256.).rg;}
float stripe(float f,float thickness) {
  float aa=clamp(fwidth(f),.004,.48);
  return (1.-smoothstep(thickness-aa*.5,thickness+aa*.5,abs(fract(f)-.5)))*min(1.,thickness*3./aa);
}
void main() {
  float u=film.x, v=film.y, t=flow.x, z=flow.w;
  vec2 k=vec2(u*6.5+flow.y,v*3.3-.36*t);
  vec2 blot=noise(k), trace=noise(k*vec2(5.,2.5)+blot*.74);
  float phase=v-t*.14;
  float band=u+(.026*sin(phase*13.+u*6.)+.013*sin(phase*27.+u*19.))*(1.-u);
  float rake=band*18.+blot.x*1.3+trace.x*.61;
  vec2 flake=noise(vec2(3.*rake,phase*17.));
  float paperGrain=noise(gl_FragCoord.xy*.51).r;
  float crest=smoothstep(.22,.87,v);
  float depth=smoothstep(.01,.95,u);
  float inner=smoothstep(.60,.99,u);
  float edge=1.-smoothstep(.01,.30,u);
  float bevel=.30+.29*blot.r+.14*trace.r+.23*flake.r;
  vec3 c=mix(vec3(.023,.054,.212),vec3(.038,.224,.635),crest);
  c=mix(c,vec3(.016,.116,.458),depth*(1.-.54*crest));
  c+=vec3(.076,.107,.27)*(bevel-.53);
  c+=vec3(.011,.135,.194)*smoothstep(.24,.82,v)*trace.g;
  c+=vec3(.025,.153,.143)*smoothstep(.18,.23,fract(rake*.3))*crest*(1.-u);
  c+=vec3(.032,.175,.203)*smoothstep(.7,.78,fract(rake*.67)+.26*trace.x)*crest;
  c+=vec3(.027,.095,.21)*stripe(rake*.81,.085)*(.09+trace.x);
  c+=vec3(.046,.213,.198)*stripe(rake*1.64+flake.g*.16,.032)*smoothstep(.17,.62,trace.x);
  c+=vec3(.028,.132,.157)*stripe(u*81.+2.1*trace.g,.081)*crest*flake.g;
  // A dark fold under the lip, then the band that catches the sky.
  c*=1.-.34*inner*(1.-smoothstep(.59,.86,v));
  c=mix(c,vec3(.076,.702,.84),edge*crest*(.46+.45*blot.y));
  c+=vec3(.018,.189,.079)*smoothstep(.4,.46,blot.y+.2*trace.x)*crest*(1.-depth);
  c+=vec3(.16,.35,.29)*pow(1.-u,15.)*crest;
  float rim=1.-smoothstep(.32,.99,(1.-u)*30.+trace.x-.36);
  c+=vec3(.078,.328,.275)*rim*(.4+.6*crest);
  float cap=smoothstep(.80,1.,v+trace.g*.075-.047*blot.r);
  c=mix(c,vec3(.27,.774,.873),cap*.73);
  vec2 froth=noise(vec2(u*135.,v*88.-t*14.)+trace*2.);
  float foam=smoothstep(.46,.66,froth.x*.68+froth.y*.24+paperGrain*.13);
  vec2 lather=noise(vec2(v*41.-t*3.1,36.*u)+trace*4.);
  float lace=smoothstep(-.03,.045,(lather.r-.28)*.22+trace.g*.16-u*.49);
  float white=clamp((pow(1.-u,5.)*crest+.39*rim+cap)*(.29+1.45*foam)+.65*lace*crest,0.,1.);
  c=mix(c,vec3(.785,.943,.938),white);
  c+=vec3(.37,.55,.63)*stripe(rake,.018)*smoothstep(.64,.89,flake.x);
  c+=flow.z*vec3(.04,.12,.11)*crest;
  c=mix(c,vec3(.20,.34,.55),z*.51);
  c+=(paperGrain-.5)*.047;
  colour=vec4(c,smoothstep(.014,.19,v)*(.99-.16*z));
}`;

// Both sets of coordinates are stable while the crest is moving. Positive
// width faces into the picture from the left, negative from the right.
export function swells(view, t, phase, pulse, pan) {
  const { w, h, water, sky, bow } = view, size = Math.min(w * 1.025, h * .572, 510);
  const base = Math.min(water, h * 1.012);
  const breathe = .03 * Math.sin(t * .82 + phase);
  const drift = Math.sin(pan * .13 + phase) * size * .045;
  const height = size * (1 - sky * .22 + bow * .37);
  const current = Math.cos(phase * 2 - .67), wind = Math.sin(phase + .3);
  const near = {
    form: [w * .052 + drift - bow * size * .197, base, size * (.948 + .085 * current), height * (1 + breathe + wind * .127)],
    flow: [t, phase, pulse, 0],
  };
  const far = {
    form: [w - drift + size * .038, base - .037 * size, -size * (.68 - wind * .102), height * (.54 - breathe - current * .128)],
    flow: [t * .87, phase + 2.73, pulse, .65],
  };
  return { near, far, base, size };
}

export function tide(gl, paper) {
  const p = program(gl, vertex, fragment), vao = gl.createVertexArray();
  const size = gl.getUniformLocation(p, "size"), wave = gl.getUniformLocation(p, "wave");
  const flow = gl.getUniformLocation(p, "flow"), grid = [];
  const across = 29, along = 118;
  for (let i = 0; i < across; i++) {
    const a = i / across, b = (i + 1) / across;
    if (i) grid.push(a, 1, a, 0);
    for (let j = 0; j <= along; j++) grid.push(a, j / along, b, j / along);
  }
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
  return function draw(v, bank) {
    gl.useProgram(p); gl.bindVertexArray(vao);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindTexture(gl.TEXTURE_2D, paper);
    gl.uniform2f(size, v.w, v.h);
    gl.uniform4fv(wave, bank.form); gl.uniform4fv(flow, bank.flow);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, grid.length / 2);
  };
}
