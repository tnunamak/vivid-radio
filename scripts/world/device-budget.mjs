// Gate 10 (docs/foundation-release.md): device budget evaluator and in-page recorder.
//
// `recorderSource()` returns a string to evaluate in the playing page on the physical
// device. It samples the real page only (requestAnimationFrame, the world's draw counter
// `window.__jam.world.frames`, the <audio id="audio"> events, pointerdown, visibility).
// It keeps everything in memory, sends nothing and records no URL, UA, track or user data.
// `window.__budgetRec.stop()` returns plain JSON. Feed it to `evaluate()`, which is pure.
//
// Honest limits: input latency is a PROXY (pointerdown to the first rAF callback that
// observes a higher draw counter; no input-device, compositor or scan-out time). Whether
// the run happened on a physical device, on the same route, with capture off is declared
// by the operator in `spec.declared`; code cannot prove it. Missing or non-physical
// evidence yields "unknown", never "pass".

export const GATE = Object.freeze({
  durationMs: 15 * 60e3, warmupMs: 60e3, windowMs: 3 * 60e3,
  budgetSlack: 1.1, withinMin: 0.95, latencyP95Ms: 100, minInputs: 20,
  slowdownMax: 0.10, stallMs: 1000, gapFactor: 3, audioGapMs: 500, audioExplainMs: 3000,
  audioMinTicks: 0.5, growthMax: 1.25, minRafMs: 2, minResSamples: 20,
})

// Self-contained: serialized with toString(), so it must not reference module scope.
export function installDeviceBudgetRecorder(opts) {
  const o = Object.assign({ audioId: "audio", maxFrames: 200000, sampleMs: 500, resourceMs: 10000 }, opts || {})
  const W = window, D = document, now = () => Math.round(W.performance.now() * 10) / 10
  if (W.__budgetRec && W.__budgetRec.running) W.__budgetRec.stop()
  const frames = () => { try { const f = W.__jam.drawnFrames ?? W.__jam.world.frames; return typeof f === "number" ? f : -1 } catch (e) { return -1 } }
  const audio = D.getElementById(o.audioId)
  let gl = false
  try {
    const c = D.createElement("canvas"), g = c.getContext("webgl"), x = g && g.getExtension("WEBGL_debug_renderer_info")
    gl = !!x && /swiftshader|llvmpipe|software|basic render/i.test(String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)))
  } catch (e) { /* unknown renderer stays false; the operator declares physical */ }
  const r = {
    v: 1, start: now(), end: null,
    meta: { webdriver: !!W.navigator.webdriver, softwareGL: gl, hasAudio: !!audio, hasHeap: !!(W.performance.memory),
      dpr: W.devicePixelRatio || 1, vw: W.innerWidth, vh: W.innerHeight, hiddenAtStart: D.visibilityState === "hidden", truncated: false },
    t: [], f: [], vis: [], audio: [], tick: [], input: [], res: [],
  }
  let raf = 0, pending = [], running = true
  const loop = () => {
    const t = now(), f = frames()
    if (r.t.length < o.maxFrames) { r.t.push(t); r.f.push(f) } else r.meta.truncated = true
    for (let i = pending.length - 1; i >= 0; i--) if (f > pending[i][1]) { r.input.push([pending[i][0], Math.round((t - pending[i][0]) * 10) / 10]); pending.splice(i, 1) }
    raf = W.requestAnimationFrame(loop)
  }
  const vis = h => r.vis.push([now(), h ? 1 : 0])
  const onVis = () => { vis(D.visibilityState === "hidden"); if (D.visibilityState === "hidden") pending = [] }
  const onFreeze = () => vis(true), onResume = () => vis(D.visibilityState === "hidden")
  const onDown = () => pending.push([now(), frames()])
  const aEv = ["playing", "pause", "waiting", "stalled", "error", "ended", "emptied", "loadstart", "seeking"]
  const onAudio = e => r.audio.push([now(), e.type, audio.currentTime])
  const sample = () => { if (audio) r.tick.push([now(), audio.currentTime, audio.paused ? 1 : 0, audio.readyState]) }
  const resource = () => r.res.push([now(), W.performance.memory ? W.performance.memory.usedJSHeapSize : null, D.getElementsByTagName("*").length])
  D.addEventListener("visibilitychange", onVis); D.addEventListener("freeze", onFreeze); D.addEventListener("resume", onResume)
  W.addEventListener("pointerdown", onDown, true)
  if (audio) aEv.forEach(n => audio.addEventListener(n, onAudio))
  const ti = W.setInterval(sample, o.sampleMs), ri = W.setInterval(resource, o.resourceMs)
  resource(); sample(); raf = W.requestAnimationFrame(loop)
  W.__budgetRec = {
    get running() { return running },
    stop() {
      running = false; r.end = now()
      W.cancelAnimationFrame(raf); W.clearInterval(ti); W.clearInterval(ri)
      D.removeEventListener("visibilitychange", onVis); D.removeEventListener("freeze", onFreeze); D.removeEventListener("resume", onResume)
      W.removeEventListener("pointerdown", onDown, true)
      if (audio) aEv.forEach(n => audio.removeEventListener(n, onAudio))
      for (const p of pending) r.input.push([p[0], null])
      return JSON.parse(JSON.stringify(r))
    },
  }
  return true
}

export function recorderSource(opts = {}) {
  return `(${installDeviceBudgetRecorder.toString()})(${JSON.stringify(opts)})`
}

// ---------- pure evaluator ----------
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN }
const pctl = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.max(0, Math.ceil(p * s.length) - 1)] : NaN }
const check = (status, value, note) => ({ status, value, note })

function segments(rec) {
  const segs = []; let hidden = !!rec.meta?.hiddenAtStart, from = rec.start, fg = 0, hiddenCount = hidden ? 1 : 0, hiddenMs = 0, h0 = rec.start
  for (const [t, h] of [...(rec.vis || [])].sort((a, b) => a[0] - b[0])) {
    if (!!h === hidden) continue
    if (hidden) { hiddenMs += t - h0; from = t } else { segs.push({ from, to: t, fg }); fg += t - from; hiddenCount++; h0 = t }
    hidden = !!h
  }
  if (hidden) hiddenMs += rec.end - h0; else { segs.push({ from, to: rec.end, fg }); fg += rec.end - from }
  return { segs, fgMs: fg, hiddenCount, hiddenMs }
}
const fgAt = (segs, t) => { for (const s of segs) if (t >= s.from && t <= s.to) return s.fg + t - s.from; return null }

function frameIntervals(rec, segs, nonphysical) {
  const out = []; let rafCount = 0, drawn = 0, hiddenSamples = 0, fast = 0, resets = 0, jumps = 0
  const T = rec.t || [], F = rec.f || []
  for (const s of segs) {
    let anchor = null, prevF = null, prevT = null
    for (let i = 0; i < T.length; i++) {
      const t = T[i], f = F[i]
      if (t < s.from || t > s.to) continue
      if (prevT !== null && t - prevT < GATE.minRafMs) fast++
      rafCount++
      if (f < 0) { nonphysical.add("draw counter unavailable (window.__jam.world.frames)"); continue }
      if (anchor === null) { anchor = t; prevF = f; prevT = t; continue }
      prevT = t
      if (f < prevF) { resets++; anchor = t; prevF = f; continue }
      if (f > prevF) { if (f - prevF > 1) jumps++; drawn += f - prevF; out.push({ fg: s.fg + t - s.from, dt: t - anchor }); anchor = t; prevF = f }
    }
    if (anchor === null) continue
    if (s.to === rec.end) out.push({ fg: s.fg + s.to - s.from, dt: s.to - anchor, tail: true })
  }
  for (const t of T) if (fgAt(segs, t) === null) hiddenSamples++
  return { out, rafCount, drawn, hiddenSamples, fast, resets, jumps }
}

function audioCheck(rec, segs, lo, hi) {
  if (!rec.meta?.hasAudio) return check("unknown", null, "no audio element recorded")
  const ticks = (rec.tick || []).filter(x => { const g = fgAt(segs, x[0]); return g !== null && g >= lo && g <= hi })
  const expect = (hi - lo) / 500
  if (ticks.length < expect * GATE.audioMinTicks) return check("unknown", ticks.length, "too few audio samples")
  const playing = ticks.filter(x => !x[2] && x[3] >= 3).length / ticks.length
  if (playing < 0.9) return check("unknown", +playing.toFixed(3), "audio was not playing for 90% of the run")
  const ev = (rec.audio || []).filter(e => { const g = fgAt(segs, e[0]); return g !== null && g >= lo - 1e3 && g <= hi })
  const change = ev.filter(e => /ended|emptied|loadstart/.test(e[1])).map(e => e[0])
  const explained = t => change.some(c => t >= c - 1e3 && t <= c + GATE.audioExplainMs)
  const gaps = ev.filter(e => /waiting|stalled|error|pause/.test(e[1]) && !explained(e[0])).map(e => e[0])
  for (let i = 1; i < ticks.length; i++) {
    const a = ticks[i - 1], b = ticks[i], w = b[0] - a[0], c = (b[1] - a[1]) * 1e3
    if (Math.abs(fgAt(segs, b[0]) - fgAt(segs, a[0]) - w) > 1 || w < GATE.audioGapMs || explained(b[0]) || explained(a[0])) continue
    if (c < w * 0.5 || c < 0) gaps.push(b[0])
  }
  const clusters = gaps.sort((x, y) => x - y).filter((t, i, a) => i === 0 || t - a[i - 1] > 2000).length
  const changes = change.sort((x, y) => x - y).filter((t, i, a) => i === 0 || t - a[i - 1] > 3000).length
  if (clusters) return check("fail", clusters, `${clusters} unexplained audio gap(s)`)
  if (!changes) return check("unknown", 0, "no track change observed; the tour must include track changes")
  return check("pass", { gaps: 0, trackChanges: changes }, "")
}

function growth(rec, segs, lo, hi, pick) {
  const pts = (rec.res || []).map(x => [fgAt(segs, x[0]), pick(x)]).filter(([g, v]) => g !== null && g >= lo && g <= hi && Number.isFinite(v))
  if (pts.length < GATE.minResSamples) return null
  const b = new Map(); for (const [g, v] of pts) { const k = Math.floor((g - lo) / 6e4); (b.get(k) || b.set(k, []).get(k)).push(v) }
  const m = [...b.keys()].sort((x, y) => x - y).map(k => median(b.get(k)))
  if (m.length < 6) return null
  const ratio = median(m.slice(-3)) / median(m.slice(0, 3)), up = m.slice(1).filter((v, i) => v >= m[i]).length / (m.length - 1)
  return { ratio: +ratio.toFixed(3), sustained: ratio > GATE.growthMax && up >= 0.7 }
}

export function evaluate(rec, spec = {}) {
  const fps = spec.tier?.fps, d = spec.declared || {}
  let info = null
  const budget = 1000 / fps, nonphysical = new Set(), missing = new Set(), checks = {}
  if (fps !== 30 && fps !== 60) missing.add("spec.tier.fps must be 30 or 60")
  if (d.physicalDevice !== true) nonphysical.add("physical device not declared")
  if (!rec || rec.v !== 1 || !Array.isArray(rec.t) || rec.end == null) return finish({ missing: ["recording missing or unfinished"], nonphysical: [...nonphysical] })
  if (rec.meta?.webdriver) nonphysical.add("browser reports automation (webdriver)")
  if (rec.meta?.softwareGL) nonphysical.add("software renderer")
  if (rec.meta?.truncated) missing.add("recording truncated")
  if (d.sameRoute !== true) missing.add("same-route not declared")
  if (d.captureDisabled !== true) missing.add("capture-disabled not declared")
  const { segs, fgMs, hiddenCount, hiddenMs } = segments(rec)
  const fi = frameIntervals(rec, segs, nonphysical)
  if (fi.drawn > fi.rafCount) nonphysical.add("draw counter advanced faster than requestAnimationFrame")
  if (fi.fast > Math.max(3, fi.rafCount * 0.01)) nonphysical.add("sub-2ms rAF intervals (fake frames)")
  if (fi.resets) nonphysical.add("draw counter reset (page reloaded mid-run)")
  if (fi.hiddenSamples > Math.max(5, fi.rafCount * 0.01)) nonphysical.add("frames sampled while hidden")
  info = { foregroundMs: Math.round(fgMs), hiddenCount, hiddenMs: Math.round(hiddenMs), rafSamples: fi.rafCount, drawnFrames: fi.drawn, multiDrawSamples: fi.jumps }
  const lo = GATE.warmupMs, hi = fgMs
  if (fgMs < GATE.durationMs - 1000) missing.add(`foreground ${Math.round(fgMs / 1e3)}s < ${GATE.durationMs / 1e3}s required`)
  const iv = fi.out.filter(x => x.fg >= lo)
  const anaMs = Math.max(0, hi - lo)
  // Frames
  if (!(fps && iv.length)) checks.frameBudget = check("fail", 0, fps ? "no drawn frames in foreground (counter frozen or never started)" : "no tier")
  else {
    const within = iv.filter(x => !x.tail && x.dt <= budget * GATE.budgetSlack).length
    const frac = within / Math.max(iv.length, anaMs / budget)
    const stalls = iv.filter(x => x.dt > GATE.stallMs).length, gaps = iv.filter(x => x.dt > budget * GATE.gapFactor && x.dt <= GATE.stallMs).length
    checks.frameBudget = check(frac >= GATE.withinMin ? "pass" : "fail", { withinFraction: +frac.toFixed(4), gaps, stalls, p95Ms: +pctl(iv.map(x => x.dt), 0.95).toFixed(1) }, `need >= ${GATE.withinMin} within ${GATE.budgetSlack}x ${budget.toFixed(1)}ms`)
  }
  // Latency proxy
  const inp = (rec.input || []).filter(x => { const g = fgAt(segs, x[0]); return g !== null && g >= lo && (x[1] !== null || rec.end - x[0] > 2000) })
  if (inp.length < GATE.minInputs) checks.inputToDrawnFramePROXY = check("unknown", inp.length, `need >= ${GATE.minInputs} pointerdown samples`)
  else { const p = pctl(inp.map(x => x[1] === null ? Infinity : x[1]), 0.95); checks.inputToDrawnFramePROXY = check(p < GATE.latencyP95Ms ? "pass" : "fail", { p95Ms: p, n: inp.length }, "PROXY: pointerdown to the first rAF callback seeing a higher draw counter; excludes input hardware, compositor and display scan-out") }
  checks.audio = audioCheck(rec, segs, lo, hi)
  const g = [growth(rec, segs, lo, hi, x => x[1]), growth(rec, segs, lo, hi, x => x[2])]
  checks.resourceGrowth = g.every(x => !x) ? check("unknown", null, "no usable heap or node series") : check(g.some(x => x?.sustained) ? "fail" : "pass", { heapRatio: g[0]?.ratio ?? null, nodeRatio: g[1]?.ratio ?? null }, "last 3 min vs first 3 min, per-minute medians")
  // Slowdown, first vs last 3 min on the foreground clock after warm-up
  const win = (a, b) => { const w = fi.out.filter(x => x.fg > a && x.fg <= b); return w.length ? w.reduce((s, x) => s + x.dt, 0) / w.length : NaN }
  const first = win(lo, lo + GATE.windowMs), last = win(hi - GATE.windowMs, hi), sd = last / first - 1
  checks.slowdown = hi < lo + 2 * GATE.windowMs || !Number.isFinite(sd) ? check("unknown", null, "windows unavailable") : check(sd <= GATE.slowdownMax ? "pass" : "fail", { firstMeanMs: +first.toFixed(2), lastMeanMs: +last.toFixed(2), slowdown: +sd.toFixed(4) }, "mean drawn-frame interval, last 3 min vs first 3 min after warm-up")
  return finish({ missing: [...missing], nonphysical: [...nonphysical] })

  function finish({ missing, nonphysical }) {
    const bad = Object.entries(checks).filter(([, c]) => c.status === "unknown").map(([k]) => k)
    const failed = Object.entries(checks).filter(([, c]) => c.status === "fail").map(([k]) => k)
    // Non-physical or incomplete evidence proves nothing about the device: never pass, never fail.
    const verdict = nonphysical.length || missing.length ? "unknown" : failed.length ? "fail" : bad.length ? "unknown" : "pass"
    return { gate: 10, verdict, physicalCertified: verdict === "pass", tierFps: fps, failed, unknown: bad, missing, nonphysical, checks, info,
      thermal: d.thermal ?? null, caveats: ["input latency is a proxy, not input-to-photon", "physical device, same route and capture-off are operator declarations", "busy passages are not machine-verified"] }
  }
}
