#!/usr/bin/env node
/*
 * verify-lyrics — prove the station's lyric timings sit on the singing.
 *
 * The server aligns lyric lines to STT segments of the generated audio, but that
 * is one model's opinion. This harness checks the claim independently of it:
 * decode the actual audio, measure a short-time energy envelope, and compare
 * vocal energy under each timed line against (a) the gaps between lines and
 * (b) a shuffled-window control of the same lengths at random offsets.
 *
 * A track passes when its lines sit mostly on vocal energy, beat the gaps, and
 * beat the control. Numbers are printed per track so a human can re-judge.
 *
 * usage: node scripts/verify-lyrics.mjs [base-url]   (default https://radio.vivid.fish)
 */
import { execFileSync } from "node:child_process";

const base = (process.argv[2] || "https://radio.vivid.fish").replace(/\/$/, "");
const st = await (await fetch(`${base}/api/state`)).json();
const tracks = [];
if (st.current && st.current.timings && st.current.timings.length) tracks.push(st.current);
for (const t of st.history || []) if (t.timings && t.timings.length) tracks.push(t);
if (!tracks.length) { console.log("no timed tracks on", base); process.exit(1); }

const HOP = 0.05; // seconds per envelope frame
function envelope(url) {
  const buf = execFileSync("ffmpeg", ["-v", "error", "-i", url, "-ac", "1", "-ar", "8000", "-f", "f32le", "-"], { maxBuffer: 96 * 1024 * 1024 });
  const n = Math.floor(buf.length / 4);
  const frames = Math.floor(n / 8000 * (1 / HOP));
  const e = new Float64Array(frames);
  for (let f = 0; f < frames; f++) {
    let s = 0;
    for (let i = 0; i < 8000 * HOP; i++) { const v = buf.readFloatLE((f * 8000 * HOP + i) * 4); s += v * v; }
    e[f] = Math.sqrt(s / (8000 * HOP));
  }
  return e;
}
const ratio = (e, t0, t1, thr) => {
  const a = Math.max(0, Math.floor(t0 / HOP)), b = Math.min(e.length, Math.ceil(t1 / HOP));
  if (b <= a) return NaN;
  let on = 0;
  for (let i = a; i < b; i++) if (e[i] > thr) on++;
  return on / (b - a);
};

let seed = 12345;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

const rows = [];
let allPass = true;
for (const t of tracks) {
  const dur = t.durationSec || 0;
  const e = envelope(`${base}/audio/${t.id}`);
  const sorted = [...e].sort((a, b) => a - b);
  const peak = sorted[Math.floor(sorted.length * 0.95)] || 1;
  const thr = peak * 0.10; // vocal-active frame
  const lines = t.timings.filter((l) => l.start != null && l.end != null && l.end > l.start);
  if (!lines.length || !dur) { rows.push([t.id, t.title, "skip", "", "", "", "", ""]); continue; }
  // gaps between consecutive lines, only windows longer than 1s
  const gaps = [];
  for (let i = 1; i < lines.length; i++) {
    const g0 = lines[i - 1].end, g1 = lines[i].start;
    if (g1 - g0 > 1) gaps.push([g0, g1]);
  }
  let lineOn = 0, gapOn = 0, ctlOn = 0, nLine = 0;
  for (const l of lines) { lineOn += ratio(e, l.start, l.end, thr); nLine++; }
  for (const [a, b] of gaps) gapOn += ratio(e, a, b, thr);
  for (const l of lines) { // control: same length, random offset, same track
    const off = rnd() * Math.max(0.1, dur - (l.end - l.start));
    ctlOn += ratio(e, off, off + (l.end - l.start), thr);
  }
  const mL = lineOn / nLine, mG = gaps.length ? gapOn / gaps.length : 0, mC = ctlOn / nLine;
  const coverage = lines.reduce((m, l) => m + (l.end - l.start), 0) / dur;
  const pass = mL >= 0.5 && mL > 1.25 * Math.max(mG, mC) ;
  if (!pass) allPass = false;
  rows.push([t.id.slice(0, 8), t.title, t.id === st.current?.id ? "live" : "aired",
    mL.toFixed(2), mG.toFixed(2), mC.toFixed(2), coverage.toFixed(2), pass ? "PASS" : "FAIL"]);
}

console.log(`id       title                          state  line   gap    ctl    cov    verdict`);
for (const r of rows) console.log(`${String(r[0]).padEnd(8)} ${String(r[1]).slice(0, 30).padEnd(30)} ${String(r[2]).padEnd(5)} ${r[3].padStart(4)}  ${r[4].padStart(4)}  ${r[5].padStart(4)}  ${r[6].padStart(4)}  ${r[7]}`);
console.log(allPass ? "ALL PASS — every timed line sits on vocal energy, beats gaps and control"
  : "SOME FAIL — see rows; a FAIL means the line windows do not sit on the singing");
process.exit(allPass ? 0 : 1);