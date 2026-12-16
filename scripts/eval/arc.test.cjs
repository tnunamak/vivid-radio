"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { measureArc } = require("./arc.cjs");

const RATE = 8000;

// Build an s16le Buffer of `sampleCount` samples; valueAt(i, sampleCount)
// returns each signed sample value.
function pcm(sampleCount, valueAt) {
  const buf = Buffer.alloc(sampleCount * 2);
  for (let i = 0; i < sampleCount; i += 1) {
    buf.writeInt16LE(valueAt(i, sampleCount), i * 2);
  }
  return buf;
}

// Constant amplitude per arc window, `outside` everywhere else. Window
// bounds here mirror the spec (floored fractions, exclusive end) only to
// place the fixture samples; the boundary tests below pin them exactly.
function arcPcm({ seconds = 20, opening, middle, return: ret, outside = 0 }) {
  const n = seconds * RATE;
  const inWindow = (i, lo, hi) => i >= Math.floor(lo * n) && i < Math.floor(hi * n);
  return pcm(n, (i) => {
    if (inWindow(i, 0.1, 0.25)) return opening;
    if (inWindow(i, 0.4, 0.6)) return middle;
    if (inWindow(i, 0.75, 0.9)) return ret;
    return outside;
  });
}

// dBFS of a constant amplitude: 20*log10(|a|/32768), rounded to 2 decimals.
// 16384 -> -6.02, 8192 -> -12.04, 4096 -> -18.06, -32768 -> 0.

test("known amplitudes give exact dBFS windows and deltas", () => {
  const result = measureArc(arcPcm({ opening: 8192, middle: 16384, return: 4096 }));
  assert.deepEqual(result, {
    seconds: 20,
    openingDb: -12.04,
    middleDb: -6.02,
    returnDb: -18.06,
    riseDb: 6.02,
    fallDb: 12.04,
    contrastDb: 6.02, // min(rise, fall)
  });
});

test("RMS uses signed samples: alternating polarity measures like constant", () => {
  const alternating = pcm(10 * RATE, (i) => (i % 2 === 0 ? 16384 : -16384));
  const result = measureArc(alternating);
  assert.equal(result.openingDb, -6.02);
  assert.equal(result.middleDb, -6.02);
  assert.equal(result.returnDb, -6.02);
});

test("loud sustained recording has zero contrast, full scale is 0 dBFS", () => {
  const result = measureArc(pcm(10 * RATE, () => -32768));
  assert.deepEqual(result, {
    seconds: 10,
    openingDb: 0,
    middleDb: 0,
    returnDb: 0,
    riseDb: 0,
    fallDb: 0,
    contrastDb: 0,
  });
});

test("silence reports null windows and null deltas, not -Infinity", () => {
  const result = measureArc(pcm(10 * RATE, () => 0));
  assert.deepEqual(result, {
    seconds: 10,
    openingDb: null,
    middleDb: null,
    returnDb: null,
    riseDb: null,
    fallDb: null,
    contrastDb: null,
  });
});

test("a silent window nulls only the deltas that touch it", () => {
  // Dropout at the opening must not read as a huge rise / contrast win.
  const result = measureArc(arcPcm({ opening: 0, middle: 16384, return: 8192 }));
  assert.equal(result.openingDb, null);
  assert.equal(result.middleDb, -6.02);
  assert.equal(result.returnDb, -12.04);
  assert.equal(result.riseDb, null);
  assert.equal(result.fallDb, 6.02);
  assert.equal(result.contrastDb, null);
});

test("inversion: quiet middle between loud opening and return goes negative", () => {
  const result = measureArc(arcPcm({ opening: 16384, middle: 4096, return: 8192 }));
  assert.equal(result.riseDb, -12.04);
  assert.equal(result.fallDb, -6.02);
  assert.equal(result.contrastDb, -12.04); // min of the two negatives
});

test("inversion: return louder than the middle makes fall and contrast negative", () => {
  const result = measureArc(arcPcm({ opening: 4096, middle: 8192, return: 16384 }));
  assert.equal(result.riseDb, 6.02);
  assert.equal(result.fallDb, -6.02);
  assert.equal(result.contrastDb, -6.02);
});

test("strict boundaries: samples outside the windows never count", () => {
  // Full scale everywhere except the three windows; if any outside sample
  // leaked in, the window levels would rise above the known amplitudes.
  const result = measureArc(
    arcPcm({ opening: 8192, middle: 16384, return: 8192, outside: -32768 }),
  );
  assert.equal(result.openingDb, -12.04);
  assert.equal(result.middleDb, -6.02);
  assert.equal(result.returnDb, -12.04);
});

test("fade in the last 10% is excluded from the return window", () => {
  const n = 20 * RATE;
  const buf = arcPcm({ opening: 8192, middle: 16384, return: 8192, outside: 8192 });
  // Silence from 90% to the end, as a fade-out would leave it; also silence
  // the first 10%. Neither may move the measured windows.
  for (let i = Math.floor(0.9 * n); i < n; i += 1) buf.writeInt16LE(0, i * 2);
  for (let i = 0; i < Math.floor(0.1 * n); i += 1) buf.writeInt16LE(0, i * 2);
  const result = measureArc(buf);
  assert.equal(result.openingDb, -12.04);
  assert.equal(result.returnDb, -12.04);
  assert.equal(result.fallDb, 6.02);
  assert.equal(result.contrastDb, 6.02);
});

test("window bounds are exact sample indices with an exclusive end", () => {
  // 10s = 80000 samples: opening [8000,20000), middle [32000,48000),
  // return [60000,72000). One full-scale sample inside each window, plus
  // full-scale samples immediately before each start and at each end.
  // Only the inside samples may count, so each window RMS is
  // 32768/sqrt(windowLength): 12000 -> -40.79 dBFS, 16000 -> -42.04 dBFS.
  const hot = new Set([
    7999, 19999, 20000,
    31999, 47999, 48000,
    59999, 71999, 72000,
  ]);
  const result = measureArc(pcm(10 * RATE, (i) => (hot.has(i) ? -32768 : 0)));
  assert.equal(result.openingDb, -40.79);
  assert.equal(result.middleDb, -42.04);
  assert.equal(result.returnDb, -40.79);
});

test("both bounds are floored when the length is not a round number", () => {
  // 80005 samples: opening is [floor(8000.5), floor(20001.25)) = [8000,20001).
  const onlyAt = (index) => pcm(80005, (i) => (i === index ? -32768 : 0));
  // First sample of the floored start is inside (a ceil start would miss it).
  assert.notEqual(measureArc(onlyAt(8000)).openingDb, null);
  // Sample at the floored exclusive end is outside (a ceil end would take it).
  assert.equal(measureArc(onlyAt(20001)).openingDb, null);
  // Last sample before the exclusive end is inside.
  assert.notEqual(measureArc(onlyAt(20000)).openingDb, null);
});

test("seconds is the actual length, rounded to 2 decimals", () => {
  assert.equal(measureArc(pcm(80400, () => 0)).seconds, 10.05);
  assert.equal(measureArc(pcm(80004, () => 0)).seconds, 10);
});

test("malformed input is rejected", () => {
  assert.throws(() => measureArc(null), TypeError);
  assert.throws(() => measureArc("not pcm"), TypeError);
  assert.throws(() => measureArc([0, 0]), TypeError);
  assert.throws(() => measureArc(new Uint8Array(160000)), TypeError); // not a Buffer
  assert.throws(() => measureArc(Buffer.alloc(160001)), TypeError); // odd byte length
  assert.throws(() => measureArc(Buffer.alloc(0)), RangeError); // empty / < 10s
  assert.throws(() => measureArc(pcm(10 * RATE - 1, () => 0)), RangeError); // just under 10s
  // Exactly 10s is accepted.
  assert.equal(measureArc(pcm(10 * RATE, () => 0)).seconds, 10);
});

test("CLI with no files fails nonzero", () => {
  const run = spawnSync(process.execPath, [path.join(__dirname, "arc.cjs")], {
    encoding: "utf8",
  });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /usage:/);
});
