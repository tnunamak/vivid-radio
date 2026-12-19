/* The recording's section starts and steady looks; no player or renderer state. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.vividSections = api;
})(typeof window === "object" ? window : globalThis, function () {
  "use strict";
  const kinds = {
    intro: "intro", verse: "verse", chorus: "chorus", "final chorus": "chorus", hook: "chorus", refrain: "chorus",
    "pre chorus": "pre-chorus", bridge: "bridge", breakdown: "bridge", solo: "bridge", middle: "bridge",
    break: "break", "instrumental break": "break", instrumental: "break", drop: "break", chops: "break",
    outro: "outro", coda: "outro", end: "outro",
  };
  const lifts = { intro: -.35, verse: 0, chorus: .8, bridge: -.2, outro: -.45, "pre-chorus": .28, break: -.08 };
  const lower = .06, upper = .95;
  const label = name => name.trim().toLowerCase().replace(/[\s_-]+/g, " ").replace(/\s*\d+$/, "");

  function sectionsOf(lyrics, {timings, durationSec, cues, tint = () => 0} = {}) {
    if (/^\s*\[instrumental\]\s*$/i.test(lyrics)) return [{kind: "verse", start: lower, end: upper, lift: 0, valence: 0}];
    const parts = [], body = [];
    let current;
    function begin(kind) {
      current = {kind, lines: [], first: body.length};
      parts.push(current);
    }
    for (const raw of String(lyrics || "").split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      const header = line.match(/^\[(.+)\]$/);
      if (header) {
        const name = label(header[1]);
        begin(Object.hasOwn(kinds, name) ? kinds[name] : current?.kind ?? "verse");
      } else {
        if (!current) begin("verse");
        current.lines.push(line);
        body.push(line);
      }
    }
    if (!parts.length) return [];
    const total = parts.reduce((n, p) => n + Math.max(1, p.lines.length), 0);
    let at = lower, chorusTint;
    const result = parts.map(({kind, lines}) => {
      const end = at + .89 * Math.max(1, lines.length) / total;
      const valence = tint(lines.join(" "));
      if (kind === "chorus" && chorusTint === undefined) chorusTint = valence;
      const item = {kind, start: at, end, lift: lifts[kind], valence: kind === "chorus" ? chorusTint : valence};
      at = end;
      return item;
    });
    // The timing service keeps each lyric line, even unmeasured. Refuse any
    // reindexing of repeated lines when it doesn't name this exact body in order.
    if (!(Number.isFinite(durationSec) && durationSec > 0) || !Array.isArray(timings) ||
        timings.length !== body.length || body.some((text, i) =>
          typeof timings[i]?.text !== "string" || timings[i].text.trim() !== text)) return result;
    const anchors = [];
    for (let i = 0; i < parts.length; i++) {
      const {first, lines} = parts[i];
      const line = lines.length ? timings[first] : null;
      if (!line || !(line.measured === true && Number.isFinite(line.start) && line.start >= 0 && line.start < durationSec)) continue;
      const time = line.start / durationSec;
      if ((i > 0 && time === 0) || (anchors.length && time <= anchors.at(-1).time)) continue;
      anchors.push({i, time, seconds: line.start});
    }
    if (!anchors.length) return result;

    const starts = result.map(section => section.start);
    const end = anchors.at(-1).time < upper ? upper : 1;
    const knots = [...(anchors[0].i ? [{i: 0, time: Math.min(lower, anchors[0].time * .5)}] : []),
      ...anchors, {i: parts.length, time: end}];
    for (let k = 0; k < knots.length - 1; k++) {
      const a = knots[k], b = knots[k + 1], x = starts[a.i], y = starts[b.i] ?? at;
      result[a.i].start = a.time;
      for (let i = a.i + 1; i < b.i; i++) result[i].start = a.time + (b.time - a.time) * (starts[i] - x) / (y - x);
    }
    // Snap measured anchors, never estimated starts. A cue may not leap over
    // either neighbor already placed by the lyric timeline.
    for (const {i, seconds} of anchors) {
      result[i].measured = true;
      const floor = i ? result[i - 1].start : -Infinity;
      const ceiling = result[i + 1]?.start ?? end;
      const within = ms => Number.isFinite(ms) && ms >= 0 && ms / (durationSec * 1000) > floor && ms / (durationSec * 1000) < ceiling;
      const ms = seconds * 1000;
      let best = null;
      for (const lift of cues?.lifts ?? []) {
        const time = lift.atMs;
        if (time < ms - 2000 || time > ms + 6000 || !within(time)) continue;
        if (best === null || Math.abs(time - ms) < Math.abs(best - ms) ||
            (Math.abs(time - ms) === Math.abs(best - ms) && time < best)) best = time;
      }
      if (best === null) {
        const bars = cues?.bars ?? [];
        for (let j = bars.length - 1; j >= 0; j--) {
          const time = bars[j];
          if (time > ms) continue;
          const span = (bars[j + 1] ?? time) - time || time - (bars[j - 1] ?? time);
          if (span > 0 && ms - time <= span && within(time)) best = time;
          break;
        }
      }
      if (best !== null) result[i].start = best / (durationSec * 1000);
    }
    for (let i = 0; i < result.length; i++) result[i].end = result[i + 1]?.start ?? end;
    return result;
  }
  return {sectionsOf};
});
