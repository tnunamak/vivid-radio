// What scripts/kit.mjs does inside the browser: one sea for a whole run, and the ingredients called into it one after the other.
// These functions are sent to the page as text, so each stands alone.

// A made-up song that comes round every 30 seconds: 9 hushed, 13 loud with a beat every half second, 8 to let go.
export async function open({W, H, all, inSea}) {
  const {createSea} = await import("/sea/sea.js"), ROUND = 30 * 60, canvas = document.createElement("canvas"); document.body.append(canvas)
  const row = i => { const t = i % ROUND / 60, on = t > 9 && t < 22, s = t % .5; return {kick: on ? .8 : .1, low: on ? .75 : .15, air: on ? .7 : .2, pres: on ? .6 : .25, beat: i % 30 === 0, hitKick: on ? Math.exp(-9 * s) : 0, hitSnare: on && t % 1 > .5 ? Math.exp(-9 * s) : 0, hitSwell: on ? .6 : 0, build: 0, after: 0, level: on ? .86 : .42, intimacy: on ? .2 : .7, harmonic: .6, spark: .4, airy: .5, gather: t > 7 && t < 9 ? (t - 7) / 2 : 0, release: t > 9 && t < 12 ? 1 - (t - 9) / 3 : 0, hush: on ? 0 : .5} }
  const sea = createSea({canvas, width: W, height: H, quality: "phone", seed: 11, plan: Array.from({length: (ROUND + 900) * all.length + 60}, (_, i) => row(i)), ...(!inSea && {only: ["director", "light", "hero", "pulse", "motes", "kit"]})}), K = sea.water.kit, gl = sea.renderer.getContext(), px = new Uint8Array(4); let i = 0
  K.choose = null; for (const [d, mark] of all) K.shelf.offer(d, true, mark)
  const settle = () => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }
  const clock = createClock(gl); window.stage = {sea, K, ROUND, clock, get i() { return i }, step(n) { for (n = Math.ceil(n - 1e-6); n > 0; n--) sea.step(row(i++)) }, shot() { sea.draw(); return canvas.toDataURL("image/jpeg", .92) }, settle,
    // By turns of eight pictures, without it, with it, with it, without it, so that a view which grows dearer on the way does not count for or against it, a step between two pictures so that the shadows take their usual turns. By the chip's own
    // clock: what else the computer does is not in it. -> [ms it costs (less than nothing if it hides what is dearer than itself), how far off that may be, ms without it]
    async cost(aim) { const got = await clock(144, () => sea.draw(), settle, k => { const turn = k / 9 | 0; K.object.visible = turn % 4 === 1 || turn % 4 === 2; this.step(1); aim?.() }); K.object.visible = true; if (got.why) return got
      const mean = l => l.reduce((a, b) => a + b, 0) / l.length, ms = Array.from({length: 16}, (_, i) => mean(got.ms.slice(i * 9 + 1, i * 9 + 9))) // the first of each turn does not count
      const pairs = ms.flatMap((x, i) => i % 4 === 3 ? [(ms[i - 2] + ms[i - 1] - ms[i - 3] - x) / 2] : []), cost = mean(pairs); return [cost, 2 * Math.sqrt(mean(pairs.map(x => (x - cost) ** 2)) / (pairs.length - 1)), mean(ms.filter((_, i) => i % 4 === 0 || i % 4 === 3))] }}
  stage.step(1); sea.draw(); settle(); return sea.renderer.info.programs.length
}

export async function show({id, at, inSea}) {
  const s = window.stage, {sea, K} = s, C = sea.camera; let start = at * s.ROUND; const until = t => { while (s.i < start + t * 60) { s.step(Math.min(20, start + t * 60 - s.i)); sea.draw() } }, pictures = [], times = []
  until(.1); for (const o of K.guests) o.leave(); for (let n = 0; n < 900 && K.guests.length; n += 20) s.step(20) /* the one before has gone, or its dots would count as this one's */; if (inSea) for (let n = 0; n < 480 && ["wonder", "meet"].includes(sea.water.stage?.focus); n++) s.step(1) // as guests.js does
  start = Math.max(start, s.i - 6); const g = K.call(id, {stay: inSea ? 26 : 19, side: 1}); K.missed.length = 0; until(.5); if (!g.copies) return {missed: K.missed}
  if (inSea) { // and how much of the picture is really the guest: the same moment drawn with it and without it
    const dots = on => { K.object.visible = on; sea.draw(); const X = sea.renderer.getContext(), a = new Uint8Array(X.drawingBufferWidth * X.drawingBufferHeight * 4); X.bindFramebuffer(X.FRAMEBUFFER, null); X.readPixels(0, 0, X.drawingBufferWidth, X.drawingBufferHeight, X.RGBA, X.UNSIGNED_BYTE, a); K.object.visible = true; return a }, share = () => { const a = dots(false), b = dots(true); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 36) n++; const L = sea.frame.lead.position.clone(), far = L.distanceTo(C.position), W = sea.renderer.getContext().drawingBufferWidth, H = a.length / 4 / W, r = 1.1 / (far * Math.tan(C.fov * Math.PI / 360)) * H / 2, z = L.project(C), x0 = (z.x + 1) / 2 * W, y0 = (z.y + 1) / 2 * H; let all = 0, hid = 0
      if (g.pos.distanceTo(C.position) < far) for (let y = Math.max(0, Math.ceil(y0 - r)); y < Math.min(H, y0 + r); y++) for (let x = Math.max(0, Math.ceil(x0 - r)); x < Math.min(W, x0 + r); x++) if ((x - x0) ** 2 + (y - y0) ** 2 < r * r) { const i = (y * W + x) * 4; all++; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 36) hid++ }
      return [n / a.length * 400, all ? hid / all * 100 : 0] }, seen = [], P = g.pos.clone(), wall = () => { const w = sea.water, said = `sight ${g.sight}`, e = C.position, all = e.distanceTo(g.pos), at = P.clone(); for (let d = 1.5; d < all; d += .4) { at.copy(e).lerp(g.pos, d / all); const c = K.wall?.(at.x, at.y, at.z) ?? 60; if (c < .35) return `${said}, a wall after ${d.toFixed(1)} m (${c.toFixed(1)})${w.morph?.on ? `, ${Math.hypot(at.x - w.morph.x, at.y - w.morph.y, at.z - w.morph.z).toFixed(0)} m from the wonder that changes` : ""}${w.dive?.k ? ", diving" : ""}${w.portal ? ", gate " + w.portal.state : ""}` } return said }
    // the same moment by the chip's own clock: without, with, with, without, three times over -> [ms, how far off]
    const timed = async () => { const got = await s.clock(12, () => sea.draw(), s.settle, k => { K.object.visible = k % 4 === 1 || k % 4 === 2 }); K.object.visible = true; if (got.why) return got
      const {ms} = got, d = [0, 4, 8].map(k => (ms[k + 1] + ms[k + 2] - ms[k] - ms[k + 3]) / 2).sort((a, b) => a - b); return [d[1], (d[2] - d[0]) / 2] }
    for (let t = 2; t <= 25; t++) { until(t); P.copy(g.pos).project(C); const [part, hid] = share(); seen.push([t, part, g.cover * 100, g.pos.distanceTo(C.position), P.x, P.y, sea.water.stage?.focus ?? "", hid, await timed(), wall()]); if ([6, 10, 14, 18, 22].includes(t)) pictures.push([`${t} s ${seen.at(-1)[1].toFixed(1)} %`, s.shot()]) } return {pictures, times, seen, met: g.met} }
  // a field stands round the camera, wherever that is: there the camera only turns its head
  const field = g.home === "field", look = (far, a, b, turn = 0) => () => { if (field) { C.rotateY(turn); C.updateMatrixWorld(); return } const r = g.wide * far, q = g.pos; C.position.set(q.x + Math.sin(a) * Math.cos(b) * r, q.y + Math.sin(b) * r, q.z + Math.cos(a) * Math.cos(b) * r); C.lookAt(q.x, q.y, q.z); C.updateMatrixWorld() }
  const close = () => { let one = g.copies[0], d = 1e9; for (const c of g.copies) { const e = c.pos.distanceTo(field ? sea.frame.lead.position : g.pos); if (c.show > .4 && e < d) { d = e; one = c } } const r = Math.max(.25, one.size * g.dish.got.reach), p = one.pos; C.position.set(p.x + r * 1.15, p.y + r * .45, p.z + r * 1.25); C.lookAt(p.x, p.y, p.z); C.updateMatrixWorld() }
  const take = (name, aim) => { s.step(1); aim(); pictures.push([name, s.shot()]) }, whole = look(2.5, .5, .2)
  until(8.2); take("quiet", whole); until(12); take("loud", whole); times.push(["loud, whole", await s.cost(whole)]); take("close", close); times.push(["loud, close", await s.cost(close)]); take("behind", look(2.2, 3.6, -.25, Math.PI)); take("far", look(Math.min(9, 40 / g.wide), .9, .1, 1.3)); return {pictures, times}
}

export async function sheet({pictures, W, H}) {
  const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = W * pictures.length; c.height = H
  for (const [i, [name, u]] of pictures.entries()) { const m = new Image(); m.src = u; await m.decode(); g.drawImage(m, i * W, 0); g.font = "16px sans-serif"; g.fillStyle = "#000a"; g.fillRect(i * W, 0, 96, 26); g.fillStyle = "#fff"; g.fillText(name, i * W + 8, 18) } return c.toDataURL("image/jpeg", .9)
}
