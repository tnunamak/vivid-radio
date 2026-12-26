// Copper gets one old picture at a time and remembers where it put its
// finger. Even a sudden change of plan has to pull that finger back.
import { Math } from "../../kit/maths.mjs";
import { STEP, TAU, W, H, clamp, dist } from "../../kit/run.mjs";
import { offer } from "./wake.mjs";

function shoal(board, k) {
  const [silver, copper] = board.needles;
  let best = null;
  for (const f of board.fish) {
    let x = 0, y = 0, count = 0;
    for (const q of board.fish) if (dist(f, q) <= k.gather) {
      x += q.x; y += q.y; count++;
    }
    const center = {
      x: clamp(x / count, k.left + k.lap, k.right - k.lap),
      y: clamp(y / count, k.top + k.lap, k.bottom - k.lap),
    };
    // Prefer a busy school, especially if the other player is getting close.
    const value = (count + (dist(silver, center) < k.contest ? k.interest : 0)) /
      (dist(copper, center) + TAU * k.lap);
    if (!best || value > best.value) best = { center, value };
  }
  return best;
}

function circle(start, center, k) {
  const a = Math.atan2(start.y - center.y, start.x - center.x);
  const sign = start.x < center.x ? -1 : 1;
  const point = (i, radius) => {
    const angle = a + sign * TAU * i / k.waypoints;
    return { x: clamp(center.x + Math.cos(angle) * radius, k.left, k.right),
      y: clamp(center.y + Math.sin(angle) * radius, k.top, k.bottom) };
  };
  const route = [];
  // Cross the approach on the way out, or cut inside if we began
  // among the fish. A near miss really does leave the line open.
  const outside = dist(start, center) > k.lap;
  route.push(point(0, k.lap + (outside ? -1 : 1) * k.outside / 2));
  for (let i = 1; i < k.waypoints; i++) route.push(point(i, k.lap));
  route.push(point(1, k.lap + (outside ? 1 : -1) * k.outside));
  return route;
}

export function steer(m, board, k) {
  if (board) {
    if (!m.hand.down) {
      const { x, y } = board.needles[1];
      m.cursor = { x, y };
      m.hand = { down: true, x: W / 2, y: H / 2 };
      return m.hand;
    }
    if (board.tick >= (m.committed ?? 0)) {
      const cut = offer(board, 1, k);
      if (cut && cut.value > m.value) {
        m.route = [{ x: clamp(cut.end.x, k.left, k.right), y: clamp(cut.end.y, k.top, k.bottom) }];
        m.committed = board.tick + k.rethink;
      } else if (!m.route.length) {
        const next = shoal(board, k);
        if (next) {
          m.route = circle(m.cursor, next.center, k);
          m.value = next.value;
        }
      }
    }
  }
  if (!m.route.length) return;
  const to = m.route[0], far = dist(m.cursor, to);
  const step = Math.min(1, k.pace * STEP / (far || 1));
  const dx = (to.x - m.cursor.x) * step, dy = (to.y - m.cursor.y) * step;
  m.cursor.x += dx;
  m.cursor.y += dy;
  m.hand = { down: true, x: m.hand.x + dx / k.gain, y: m.hand.y + dy / k.gain };
  if (step === 1) m.route.shift();
  return m.hand;
}
