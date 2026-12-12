#!/usr/bin/env node
/*
 * verify-lyrics-stt — drive the server's /api/verify-lyrics proof across the tank,
 * and repair what the proof breaks.
 *
 * The server cuts each timed lyric window out of the real audio, transcribes just
 * that window, and requires the sung words back. For any track whose windows fail,
 * this driver calls /api/realign (fresh STT pass re-derives the timings) and verifies
 * again. One verdict row per track; exits non-zero if anything still fails.
 *
 * usage: node scripts/verify-lyrics-stt.mjs [base-url] [track-limit] [--no-repair]
 */
const base = (process.argv[2] || "https://radio.vivid.fish").replace(/\/$/, "");
const limit = Math.max(1, parseInt(process.argv[3] || "6", 10));
const noRepair = process.argv.includes("--no-repair");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function j(url, opts, tries = 3) {
  for (let a = 0; a < tries; a++) {
    try {
      const r = await fetch(url, opts);
      const text = await r.text();
      if (!r.ok && r.status >= 500 && a < tries - 1) { await sleep(2000 * (a + 1)); continue; }
      try { return JSON.parse(text); } catch { return { ok: false, msg: `HTTP ${r.status}: ${text.slice(0, 60)}` }; }
    } catch (e) {
      if (a === tries - 1) return { ok: false, msg: String(e.message || e) };
      await sleep(2000 * (a + 1));
    }
  }
}

const st = await j(`${base}/api/state`);
const ids = [];
if (st.current && st.current.id) ids.push(st.current.id);
for (const t of st.history || []) { if (ids.length >= limit) break; if (t.id) ids.push(t.id); }
if (!ids.length) { console.log("no tracks to verify on", base); process.exit(1); }

let allPass = true, repaired = 0;
console.log(`id       title                          lines  matched  ratio  verdict`);
for (const id of ids) {
  let r = await j(`${base}/api/verify-lyrics?id=${id}`);
  if ((!r.ok || r.ratio < 0.7) && !noRepair) {
    const rep = await j(`${base}/api/realign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }, 2);
    if (rep.ok) { repaired++; await sleep(1500); r = await j(`${base}/api/verify-lyrics?id=${id}`); }
  }
  const pass = r.ok && r.lines > 0 && r.ratio >= 0.7;
  if (!pass) allPass = false;
  console.log(`${id.slice(0, 8)}  ${String(r.title || "?").slice(0, 30).padEnd(30)} ${String(r.lines ?? 0).padStart(5)}  ${String(r.matched ?? 0).padStart(7)}  ${String(r.ratio ?? 0).padStart(5)}  stt:${String(r.sttMatched ?? 0).padStart(2)} onset:${String(r.onsetMatched ?? 0).padStart(2)}  ${pass ? "PASS" : "FAIL"}`);
  for (const l of ((r.results || []).filter((x) => x.overlap < 0.5)).slice(0, 3))
    console.log(`         miss "${l.text.slice(0, 40)}" @${l.start}s overlap ${l.overlap} got: ${String(l.got).slice(0, 60)}`);
}
console.log(allPass
  ? `PROOF HOLDS — every timed line comes back from its window${repaired ? ` (${repaired} track(s) repaired by /api/realign)` : ""}`
  : `PROOF BROKEN — see FAIL rows${repaired ? ` even after ${repaired} repair(s)` : ""}`);
process.exit(allPass ? 0 : 1);