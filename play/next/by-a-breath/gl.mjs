// Projection shared by every swimmer. World y is height, z points towards
// the eye. The screen centre sits below mid-frame to leave sky above a pass.
export const space = `
precision highp float;
uniform vec4 camera; // x, height, eye distance, focal length
uniform vec4 screen; // pixel size, portrait scale, waterline from the top
uniform vec4 life;   // seconds, height of the ceiling, seed, seconds above
uniform vec4 sun;    // centre in portrait units, window radius, warmth
uniform vec4 light;  // rise, passage, breakthrough, reduced motion
uniform vec4 angle;
uniform vec4 silver;
uniform vec4 red;
uniform sampler2D ripples;
const float TAU = 6.28318530718;
float sat(float x) { return clamp(x,0.,1.); }
float sq(float x) { return x*x; }
float rnd(float x) { return fract(sin(x*32.451+18.43)*2578.213); }
vec2 toScreen(vec2 p) { return (p-.5*screen.xy)/screen.z; }
vec3 eye() { return vec3(camera.x, camera.y - angle.y*camera.z, angle.x*camera.z); }
vec4 project(vec3 p) {
  vec2 q = p.xy-camera.xy;
  float depth = camera.z + q.y*angle.z - p.z*angle.w;
  vec2 xy = vec2(q.x, angle.x*q.y + angle.y*p.z) * camera.w * screen.z / screen.xy;
  float up = (screen.w-.23)*depth;
  if (xy.y>up && depth>0.) xy.y = up+.18*depth*(1.-exp((up-xy.y)/(.18*depth)));
  xy.y += (.5-screen.w)*depth;
  return vec4(xy*2., depth*1.002-.3, depth);
}
vec3 axis(float a) { return vec3(sin(a),cos(a),0.); }
vec3 spoke(float a, float q) { return vec3(cos(a)*cos(q),-sin(a)*cos(q),sin(q)); }
float noise(vec2 uv) { return texture(ripples,uv).r; }
`;

export const plane = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position = vec4(p*2.-1.,.99999,1.);
}`;

export function program(gl, vertex, fragment) {
  const id = gl.createProgram();
  const stages = [];
  for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(id, shader);
    stages.push(shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(id);
  if (!gl.getProgramParameter(id, gl.LINK_STATUS)) {
    const errors = stages.map(shader => gl.getShaderInfoLog(shader));
    throw new Error(errors.join("\n") + gl.getProgramInfoLog(id));
  }
  const locations = new Map();
  function address(k) {
    if (!locations.has(k)) locations.set(k, gl.getUniformLocation(id, k));
    return locations.get(k);
  }
  const four = (k, x, y, z, w) => gl.uniform4f(address(k), x, y, z, w);
  function use(f) {
    gl.useProgram(id);
    if (!f) return;
    four("camera", f.x, f.h, f.eye, f.focus);
    four("screen", f.w, f.tall, f.unit, f.centre);
    four("life", f.time, f.height - f.h, f.seed, f.end);
    four("sun", f.skyX, f.skyY, f.window, f.warm);
    four("light", f.rise, f.pass, f.break, +f.calm);
    four("angle", f.cos, f.sin, f.up, f.across);
    for (let i = 0; i < 2; i++) {
      const r = f.rings[i];
      four(i ? "red" : "silver", r.x, r.h, r.r, r.a);
    }
  }
  return { use, four, address };
}

// Mesh laid out as strips of quads wrapped round one or both axes.
// Vertices share the ends of the strips so a moving seam cannot open.
export function grid(gl, columns, rows) {
  const count = columns * rows * 6, index = new Uint16Array(count);
  for (let j = 0, at = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
    const a = (columns + 1) * j + i, b = a + columns + 1;
    index[at++] = a; index[at++] = a + 1; index[at++] = b;
    index[at++] = b; index[at++] = a + 1; index[at++] = b + 1;
  }
  const buffer = gl.createBuffer(), vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return () => {
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  };
}

// The light and the swimmers behind the racers share a single colour
// target. A glass lip can then bend what is actually behind it.
export function backdrop(gl) {
  const target = gl.createFramebuffer(), texture = gl.createTexture(), depth = gl.createRenderbuffer();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);
  const reveal = program(gl, plane, `#version 300 es
    precision highp float;
    uniform sampler2D distance;
    uniform vec4 size;
    out vec4 outColor;
    void main() {
      vec2 uv = gl_FragCoord.xy / size.xy;
      outColor = texture(distance, uv);
    }`);
  let w = 0, h = 0;
  function begin(width, height) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    if (w !== width || h !== height) {
      w = width; h = height;
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      gl.activeTexture(gl.TEXTURE0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("Cannot draw the sea");
    }
    gl.viewport(0, 0, width, height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }
  function show(f) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, f.w, f.tall);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    reveal.use();
    gl.uniform1i(reveal.address("distance"), 1);
    reveal.four("size", f.w, f.tall, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { begin, show };
}
