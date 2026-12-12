#!/usr/bin/env node
/*
 * verify-lyrics-stt — drive the server's /api/verify-lyrics proof across the tank.
 * The server cuts each timed lyric window out of the real audio, transcribes just
 * that window, and requires the sung words back. This script runs it over the
 * live track plus recent aired tracks and prints one verdict row per track.
 *
 * usage: node scripts/verify-lyrics-stt.mjs [base-url] [track-limit]
 */
const base = (process.argv[2] || "https://radio.vivid.fish").replace(/\/$/, "");
const limit = Math.max(1, parseInt(process.argv[3] || "6", 10));

const st = await (await fetch(`${base}/api/state`)).json();
const ids = [];
if (st.current && st.current.id) ids.push(st.current.id);
for (const t of st.history || []) { if (ids.length >= limit) break; if (t.id) ids.push(t.id); }
if (!ids.length) { console.log("no tracks to verify on", base); process.exit(1); }

let allPass = true;
console.log(`id       title                          lines  matched  ratio  verdict`);
for (const id of ids) {
  const r = await (await fetch(`${base}/api/verify-lyrics?id=${id}`)).json();
  const pass = r.ok && r.lines > 0 && r.ratio >= 0.7;
  if (!pass) allPass = false;
  console.log(`${id.slice(0, 8)}  ${String(r.title || "?").slice(0, 30).padEnd(30)} ${String(r.lines).padStart(5)}  ${String(r.matched).padStart(7)}  ${String(r.ratio).padStart(5)}  ${pass ? "PASS" : "FAIL"}`);
  for (const l of (r.results || []).filter((x) => x.overlap < 0.5).slice(0, 3))
    console.log(`         miss "${l.text.slice(0, 40)}" @${l.start}s overlap ${l.overlap} got: ${String(l.got).slice(0, 60)}`);
}
console.log(allPass
  ? "PROOF HOLDS — the words come back from the windows the station displays"
  : "PROOF BROKEN — see FAIL rows; those windows do not contain their sung line");
process.exit(allPass ? 0 : 1);