// The last thing light passes through. Bright things bleed into the dark, a hard blow pulls
// the colours apart for a moment, and the corners fall away. One lens for every game.
const VERTEX = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const BLUR = `#version 300 es
precision mediump float; in vec2 uv; out vec4 o; uniform sampler2D a; uniform vec2 way; uniform float cut;
void main(){ vec3 c = vec3(0.); float w[5] = float[](.227,.194,.121,.054,.016);
  for (int i = -4; i <= 4; i++) { vec3 q = texture(a, uv + way * float(i)).rgb; if (cut > 0.) { float l = max(q.r, max(q.g, q.b)); q *= smoothstep(cut, 1., l); } c += q * w[abs(i)]; }
  o = vec4(c, 1.); }`;
const MIX = `#version 300 es
precision mediump float; in vec2 uv; out vec4 o; uniform sampler2D a, b; uniform float bloom, split, time;
float n(vec2 v){ return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){ vec2 d = uv - .5; vec3 c = split > .0005 ? vec3(texture(a, uv - d * split).r, texture(a, uv).g, texture(a, uv + d * split).b) : texture(a, uv).rgb;
  c += texture(b, uv).rgb * bloom; c *= 1. - dot(d, d) * .55; c += (n(uv + time) - .5) * .018; o = vec4(c, 1.); }`;

export function createLens(screen) {
  const gl = screen.getContext("webgl2", { alpha: false, antialias: false, desynchronized: true, powerPreference: "high-performance" });
  if (!gl) return null;
  const program = fragment => {
    const made = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) { const shader = gl.createShader(kind); gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(made, shader); }
    gl.bindAttribLocation(made, 0, "p"); gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made));
    const spots = {}; return { use() { gl.useProgram(made); }, at: name => spots[name] ??= gl.getUniformLocation(made, name) };
  };
  const blur = program(BLUR), mixed = program(MIX), sheet = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, sheet); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const texture = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const seen = texture(), halves = [0, 1].map(() => ({ image: texture(), frame: gl.createFramebuffer() }));
  let w = 0, h = 0;
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  return {
    show(picture, { bloom = .9, split = 0, time = 0 } = {}) {
      if (gl.isContextLost()) return;
      if (screen.width !== picture.width || screen.height !== picture.height || !w) {
        screen.width = picture.width; screen.height = picture.height; w = Math.max(1, picture.width >> 2); h = Math.max(1, picture.height >> 2);
        for (const half of halves) { gl.bindTexture(gl.TEXTURE_2D, half.image); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, half.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, half.image, 0); }
      }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, seen); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);
      blur.use(); gl.viewport(0, 0, w, h); gl.uniform1i(blur.at("a"), 0);
      for (const [from, to, x, y, cut] of [[seen, 0, 1.6 / w, 0, .42], [halves[0].image, 1, 0, 1.6 / h, 0], [halves[1].image, 0, 3.4 / w, 0, 0], [halves[0].image, 1, 0, 3.4 / h, 0]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, halves[to].frame); gl.bindTexture(gl.TEXTURE_2D, from); gl.uniform2f(blur.at("way"), x, y); gl.uniform1f(blur.at("cut"), cut); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, screen.width, screen.height); mixed.use();
      gl.bindTexture(gl.TEXTURE_2D, seen); gl.uniform1i(mixed.at("a"), 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, halves[1].image); gl.uniform1i(mixed.at("b"), 1);
      gl.uniform1f(mixed.at("bloom"), bloom); gl.uniform1f(mixed.at("split"), split); gl.uniform1f(mixed.at("time"), time % 7); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
