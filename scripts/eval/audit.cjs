// Read-only. A state snapshot contains listener information so never copy it to the report.
const fs = require("node:fs");
const { normWords } = require("../../lyric-alignment.js");
const { evidence } = require("./audio.cjs");
function audit(state) {
  const seen = new Set(),
    phrases = new Map(),
    arrangements = new Map(),
    songs = [];
  for (const t of [...state.history].reverse().concat(state.current)) {
    if (!t?.id || seen.has(t.id)) continue;
    seen.add(t.id);
    const row = { id: t.id, title: t.title, flags: [] };
    if (t.variation) {
      const prior = arrangements.get(t.variation);
      if (prior) row.flags.push({ kind: "same arrangement brief", prior });
      arrangements.set(t.variation, t.id);
    }
    const words = normWords((t.lyrics || "").replace(/\[[^\]]*\]/g, " ")),
      spans = new Set();
    for (let i = 0; i + 8 <= words.length; i++) {
      const span = words.slice(i, i + 8);
      if (new Set(span).size >= 5) spans.add(span.join(" "));
    }
    for (const span of spans)
      if (phrases.has(span)) {
        row.flags.push({ kind: "eight words shared", prior: phrases.get(span), span });
        break;
      }
    for (const span of spans) phrases.set(span, t.id);
    if (words.length) {
      const eligible =
        ["window-v1","window-v2"].includes(t.timingMethod)
          ? (t.timings || []).filter((l) => normWords(l.text).length >= 2)
          : [];
      const measured = eligible.filter((l) => l.measured === true);
      row.lines = { measured: measured.length, eligible: eligible.length };
      if (!eligible.length) row.flags.push({ kind: "no eligible timing evidence" });
      else if (measured.length / eligible.length < 0.3)
        row.flags.push({ kind: "sparse timing evidence" });
      if (
        measured.some(
          (l, i) =>
            !Number.isFinite(l.start) ||
            !Number.isFinite(l.end) ||
            l.start < 0 ||
            l.start >= l.end ||
            l.end > t.durationSec + 1 ||
            (i && l.start < measured[i - 1].start),
        )
      )
        row.flags.push({ kind: "invalid timing order or bounds" });
    }
    songs.push(row);
  }
  const counts = {};
  for (const s of songs) for (const f of s.flags) counts[f.kind] = (counts[f.kind] || 0) + 1;
  return {
    scope:
      "Unique current and history entries, including displaced tracks. No timing evidence is not proof of bad singing. A repeated brief is not proof of repeated audio.",
    count: songs.length,
    counts,
    songs: songs.reverse(),
  };
}
function orderCheck(briefs, field) {
  const summary = { pairs: 0, stable: 0, flips: 0, positions: [] };
  for (const b of briefs) {
    const [a, c] = b.votes[field];
    if (
      !a ||
      !c ||
      a.order.join() !== [...c.order].reverse().join() ||
      !a.order.includes(a.winner) ||
      !c.order.includes(c.winner)
    )
      throw Error("Expected valid reversed ballots");
    summary.pairs++;
    if (a.winner === c.winner) summary.stable++;
    else summary.flips++;
    for (const v of [a, c]) {
      const i = v.order.indexOf(v.winner);
      summary.positions[i] = (summary.positions[i] || 0) + 1;
    }
  }
  return summary;
}
if (require.main === module) {
  const [file, study, pilot] = process.argv.slice(2),
    read = (f) => JSON.parse(fs.readFileSync(f));
  const report = { station: audit(read(file)) };
  if (study)
    report.lyricEvidence = read(study)
      .rows.filter((r) => r.recording)
      .map((r) => ({ id: r.file, ...evidence(r.lyrics, r.recording.transcript) }));
  if (pilot)
    report.orderSensitivity = Object.fromEntries(
      ["lyrics", "caption"].map((field) => [field, orderCheck(read(pilot).briefs, field)]),
    );
  console.log(JSON.stringify(report, null, 2));
}
module.exports = { audit, orderCheck };
