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
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error([gl.getProgramInfoLog(p), gl.getShaderInfoLog(v), gl.getShaderInfoLog(f)].join("\n"));
  }
  const locations = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(p, i);
    locations[name.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, name);
  }
  return { use() { gl.useProgram(p); return locations; } };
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
  return { data, draw(floats) {
    if (!floats) return;
    if (floats > data.length) throw new Error("Mesh exceeded its vertex budget");
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, floats);
    gl.drawArrays(gl.TRIANGLES, 0, floats / stride);
    gl.bindVertexArray(null);
  } };
}
