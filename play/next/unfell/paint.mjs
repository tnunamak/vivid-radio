import { W, H, TAU } from "../../kit/run.mjs";
import { SPAN, END, SEA } from "./fall.mjs";
import { mesh, program, projection } from "./gl.mjs";

export function painter(gl) {
  const ink = program(gl, projection + `
  layout(location=0) in vec2 point;
  layout(location=1) in vec4 tint;
  out vec4 color;
  void main(){gl_Position=project(point);color=tint;}`,
  `in vec4 color; out vec4 outColor; void main(){outColor=color;}`);
  const { data, draw } = mesh(gl, [2, 4], 30000);
  let n;
  function vertex(x, y, c, a) {
    data[n++] = x; data[n++] = y;
    data[n++] = c[0]; data[n++] = c[1]; data[n++] = c[2]; data[n++] = a;
  }
  function disc(x, y, r, c, a, h = r) {
    const count = r > 25 ? 60 : 24;
    let lastX = x + r, lastY = y;
    for (let i = 1; i <= count; i++) {
      const u = x + r * Math.cos(TAU * i / count), v = y + h * Math.sin(TAU * i / count);
      vertex(x, y, c, a); vertex(u, v, c, a); vertex(lastX, lastY, c, a);
      lastX = u; lastY = v;
    }
  }
  function line(x, y, u, v, r, c, a) {
    const d = Math.hypot(u - x, v - y);
    if (!d) return;
    const dx = (v - y) * r / d, dy = (x - u) * r / d;
    vertex(x - dx, y - dy, c, a); vertex(x + dx, y + dy, c, a); vertex(u - dx, v - dy, c, a);
    vertex(u - dx, v - dy, c, a); vertex(x + dx, y + dy, c, a); vertex(u + dx, v + dy, c, a);
  }
  const white = [1, .99, .91], grey = [.4, .44, .47], sides = [[1, .62, .23], [.74, .53, 1]];
  return (s, view) => {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(.065, .081, .098, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(ink.use().across, view.across);
    n = 0;
    const { path: p, cursor: t, grab: g } = s, playing = s.phase === "fall";
    const end = playing && !s.moves.length ? t : END;
    for (const side of [0, 1]) {
      const x = side * W / 2;
      line(x, (SEA + H) / 2, x + W / 2, (SEA + H) / 2, (H - SEA) / 2, sides[side], side === s.turn ? .3 : .1);
      for (let i = 0; i < 3; i++) disc(x + 52 + i * 30, 672, 8, sides[side], i < s.score[side] ? 1 : .3);
    }
    for (const b of s.world.bells) disc(b.x, b.y, b.rx, grey, .53, b.ry);
    for (let i = 1; i <= end; i++) {
      const on = s.free.some(([a, b]) => i > a && i <= b);
      const past = playing && i > t;
      line(p.x[i - 1], p.y[i - 1], p.x[i], p.y[i], on ? 2 : 1, white, past ? .35 : on ? 1 : .56);
    }
    for (const h of p.hits) if (h.t <= end) disc(h.x, h.y, 4, white, 1);
    for (const m of g ? [...s.moves, g.move] : s.moves) {
      const pull = p.pulls.find(f => f.at === m.at);
      const color = sides[m.side], a = pull.grip > .1 ? 1 : .32;
      let x = m.x, y = m.y;
      for (let i = 0; i < SPAN; i++) {
        const u = m.x + m.hand[i * 2], v = m.y + m.hand[i * 2 + 1];
        line(x, y, u, v, 3, color, a);
        x = u; y = v;
      }
      disc(m.x, m.y, 7, color, a); disc(x, y, 5, color, a);
      if (pull.power > 40) disc(p.x[pull.when], p.y[pull.when], 6, color, .88);
    }
    if (g) disc(g.x, g.y, 18, sides[s.turn], .55);
    if (s.phase === "wind") disc(s.plan.aimX, s.plan.aimY, 14, sides[s.turn], .8);
    if (end === END) disc(p.x[END], SEA, 15, sides[p.side], 1);
    disc(p.x[t], p.y[t], 8, white, 1);
    draw(n);
  };
}
