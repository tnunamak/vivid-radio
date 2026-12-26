// The stage fills a portrait phone. On wide screens the same play area
// stays in the middle of a wider sea. Fingers use the inverse transform.
import { W, H } from "../../kit/run.mjs";

export function view(width, height) {
  const across = Math.max(W, width * 640 / height);
  return {
    across,
    point(x, y) { return [W * .5 + (x / width - .5) * across, H * y / height]; },
  };
}

const compiling = new WeakMap();

// Queue all the links before asking for results. A phone can compile
// them together while the opening star is already in flight.
export function program(gl, vertex, fragment) {
  const p = gl.createProgram();
  function add(kind, source) {
    const sh = gl.createShader(kind);
    gl.shaderSource(sh, "#version 300 es\nprecision highp float;\n" + source);
    gl.compileShader(sh);
    gl.attachShader(p, sh);
    gl.deleteShader(sh);
    return sh;
  }
  const v = add(gl.VERTEX_SHADER, vertex), f = add(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(p);
  const locations = {};
  function finish() {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error([gl.getProgramInfoLog(p), gl.getShaderInfoLog(v), gl.getShaderInfoLog(f)].join("\n"));
    }
    const size = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < size; i++) {
      const { name } = gl.getActiveUniform(p, i);
      locations[name.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, name);
    }
  }
  if (!compiling.has(gl)) compiling.set(gl, []);
  compiling.get(gl).push({ p, finish });
  return { use() { gl.useProgram(p); return locations; } };
}

export function readyToPaint(gl) {
  const todo = compiling.get(gl), parallel = gl.getExtension("KHR_parallel_shader_compile");
  compiling.delete(gl);
  gl.flush();
  return () => {
    if (!todo.length) return true;
    const end = performance.now() + 3;
    do {
      const shader = todo.at(-1);
      if (parallel && !gl.getProgramParameter(shader.p, parallel.COMPLETION_STATUS_KHR)) return false;
      shader.finish();
      todo.pop();
    } while (todo.length && parallel && performance.now() < end);
    return !todo.length;
  };
}

export const projection = `
uniform float across;
vec4 project(vec2 point){
  return vec4((point.x - 200.) * 2. / across, 1. - point.y / 380., 0., 1.);
}`;

// Dynamic triangles. One upload per material, with stable storage.
export function mesh(gl, layout, capacity) {
  const vao = gl.createVertexArray(), buffer = gl.createBuffer();
  const stride = layout.reduce((sum, size) => sum + size, 0);
  const data = new Float32Array(stride * capacity);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  let offset = 0;
  for (let i = 0; i < layout.length; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, layout[i], gl.FLOAT, false, stride * 4, offset);
    offset += layout[i] * 4;
  }
  gl.bindVertexArray(null);
  return { data, draw(floats, primitive = gl.TRIANGLES) {
    if (!floats) return;
    if (floats > data.length) throw new Error("Mesh exceeded its vertex budget");
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, floats);
    gl.drawArrays(primitive, 0, floats / stride);
    gl.bindVertexArray(null);
  } };
}

// Everything that takes part in a reflection uses the same projection.
// Textures have their origin at the bottom left, the game at the top left.
export const screen = `
uniform float across;
out vec2 uv, at;
void main() {
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  at=vec2(200.+(uv.x-.5)*across,(1.-uv.y)*760.);
  gl_Position=vec4(2.*uv-1.,0.,1.);
}`;
export const optics = `
uniform float across;
vec2 coord(vec2 p) {return vec2(.5+(p.x-200.)/across,1.-p.y/760.);}
float sat(float v){return clamp(v,0.,1.);}
float sq(float x){return x*x;}
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))))-.5;}
float soft(float x){return 1./(1.+x*x);}
`;

export function target(gl) {
  const texture = gl.createTexture(), buffer = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const edge of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, edge, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  let w, h;
  return { texture, begin(width, height) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, width, height);
    if (w === width && h === height) return false;
    w = width; h = height;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return true;
  } };
}

export function sample(gl, unit, texture, location) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.uniform1i(location, unit);
}
