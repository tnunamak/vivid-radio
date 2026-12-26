// Small helpers for the graphics card. Shaders are all handed over at
// once and asked for later, so that a phone can compile them side by side.
export const pool = `#version 300 es
precision highp float;
precision highp int;
const vec2 POOL = vec2(400., 760.);
vec4 onto(vec2 p) { return vec4(p.x/200.-1., 1.-p.y/380., 0., 1.); }
const vec3 ICE = vec3(.46, .95, 1.), CORAL = vec3(1., .33, .16);
`;

export const whole = pool + `
out vec2 p;
void main() {
  vec2 q = vec2((gl_VertexID<<1)&2, gl_VertexID&2);
  p = vec2(q.x, 1.-q.y)*POOL;
  gl_Position = vec4(q*2.-1., 0., 1.);
}`;

export function programs(gl, sources) {
  const wide = gl.getExtension("KHR_parallel_shader_compile"), made = {};
  for (const [name, [vertex, fragment]] of Object.entries(sources)) {
    const id = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(id, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(id);
    made[name] = { id, at: {} };
  }
  const waiting = Object.keys(made);
  // A browser that can't say which are done finishes them all right here.
  function ready() {
    while (waiting.length) {
      const name = waiting[0], { id } = made[name];
      if (wide && !gl.getProgramParameter(id, wide.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(id, gl.LINK_STATUS)) {
        const why = gl.getAttachedShaders(id).map(s => gl.getShaderInfoLog(s)).join("\n");
        throw new Error(name + ": " + why + gl.getProgramInfoLog(id));
      }
      waiting.shift();
    }
    return !waiting.length;
  }
  const at = (p, name) => name in p.at ? p.at[name] : p.at[name] = gl.getUniformLocation(p.id, name);
  return {
    ready,
    use(name) { gl.useProgram(made[name].id); return made[name]; },
    set(p, name, ...v) {
      const spot = at(p, name);
      if (v.length === 1) gl.uniform1f(spot, v[0]);
      else if (v.length === 2) gl.uniform2f(spot, v[0], v[1]);
      else gl.uniform4f(spot, v[0], v[1], v[2], v[3]);
    },
    many(p, name, list) { gl.uniform4fv(at(p, name), list); },
    texture(p, name, unit) { gl.uniform1i(at(p, name), unit); },
  };
}

// Floats, four at a time, in a buffer that is filled anew for every
// picture. With EACH they are one row for a whole little shape.
export function rows(gl, fours, size, shape = null) {
  const vao = gl.createVertexArray(), buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  let first = 0;
  if (shape) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, shape, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    first = 1;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, size * 4, gl.DYNAMIC_DRAW);
  for (let i = 0; i < fours; i++) {
    gl.enableVertexAttribArray(first + i);
    gl.vertexAttribPointer(first + i, 4, gl.FLOAT, false, fours * 16, i * 16);
    if (shape) gl.vertexAttribDivisor(first + i, 1);
  }
  gl.bindVertexArray(null);
  return {
    fill(data, floats) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, floats);
    },
    bind() { gl.bindVertexArray(vao); },
  };
}
