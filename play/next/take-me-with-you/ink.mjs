// Flat pigment in one stream of triangles. Positions are in the caller's
// picture coordinates, colour is RGB with a separate coverage.
export function program(gl, vertex, fragment) {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(p, shader); gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  return p;
}

export function ink(gl) {
  const p = program(gl, `#version 300 es
    layout(location=0) in vec2 position;
    layout(location=1) in vec4 colour;
    uniform vec2 size;
    out vec4 pigment;
    void main() {
      gl_Position=vec4((position/size-.5)*vec2(2.,-2.),0.,1.);
      pigment=colour;
    }`, `#version 300 es
    precision mediump float;
    in vec4 pigment;
    out vec4 outColour;
    void main() { outColour=pigment; }`);
  const size = gl.getUniformLocation(p, "size"), vao = gl.createVertexArray();
  const buffer = gl.createBuffer(), data = new Float32Array(3 * 65536 * 3), bytes = new Uint8Array(data.buffer);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, bytes.length, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 12, 8);
  let n = 0, width, height, opacity = 1;
  function draw() {
    if (!n) return;
    gl.useProgram(p); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n);
    gl.uniform2f(size, width, height);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, n / 3);
    n = 0;
  }
  function vertex(x, y, c, a) {
    if (n === data.length) draw();
    data[n++] = x; data[n++] = y;
    const i = n++ * 4;
    bytes[i] = c >> 16; bytes[i + 1] = c >> 8; bytes[i + 2] = c;
    bytes[i + 3] = Math.max(0, Math.min(1, a * opacity)) * 255 + .5;
  }
  function tri(x, y, u, v, h, k, c, a = 1) {
    vertex(x, y, c, a); vertex(u, v, c, a); vertex(h, k, c, a);
  }
  function quad(x, y, u, v, h, k, m, l, c, a = 1) {
    tri(x, y, u, v, h, k, c, a); tri(x, y, h, k, m, l, c, a);
  }
  function line(x, y, u, v, width, c, a = 1, end = width) {
    const dx = u - x, dy = v - y, d = Math.sqrt(dx * dx + dy * dy) * 2;
    if (!d) return;
    const nx = -dy / d, ny = dx / d;
    quad(x - nx * width, y - ny * width, x + nx * width, y + ny * width,
      u + nx * end, v + ny * end, u - nx * end, v - ny * end, c, a);
  }
  function disc(x, y, r, c, a = 1, sides = 20, outer = a) {
    let px = x + r, py = y;
    for (let i = 1; i <= sides; i++) {
      const t = 2 * Math.PI * i / sides, bx = x + r * Math.cos(t), by = y + r * Math.sin(t);
      vertex(x, y, c, a); vertex(px, py, c, outer); vertex(bx, by, c, outer);
      px = bx; py = by;
    }
  }
  return { begin(w, h) { width = w; height = h; opacity = 1; }, alpha(a) { opacity = a; }, vertex, tri, quad, line, disc, draw };
}
