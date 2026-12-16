"use strict";

// Measure a recording's loudness arc from decoded audio.
//
// Input is the signed 16-bit little-endian mono 8000 Hz PCM Buffer produced
// by decode() in recording-score.js at the repo root. Three windows of the
// actual sample length are compared -- opening 10-25%, middle 40-60% and
// return 75-90% -- so the first 10% (attack / intro) and the last 10%
// (fade-out) never count, and no lyric timestamps are involved. A silent
// window reports null rather than -Infinity, and any delta touching a
// silent window is null too, so a dropout cannot masquerade as a win.

const SAMPLE_RATE = 8000;
const MIN_SECONDS = 10;
const FULL_SCALE = 32768;

// [startFraction, endFraction) of the sample length; both bounds floored.
const WINDOWS = {
  opening: [0.1, 0.25],
  middle: [0.4, 0.6],
  return: [0.75, 0.9],
};

function round2(value) {
  const rounded = Math.round(value * 100) / 100;
  return rounded === 0 ? 0 : rounded; // normalize -0
}

// RMS level of samples [start, end) in dBFS (reference 32768), or null when
// the window is exactly silent. Unrounded; callers round after calculating.
function windowDb(pcm, sampleCount, [startFraction, endFraction]) {
  const start = Math.floor(startFraction * sampleCount);
  const end = Math.floor(endFraction * sampleCount);
  let sumSquares = 0;
  for (let i = start; i < end; i += 1) {
    const sample = pcm.readInt16LE(i * 2);
    sumSquares += sample * sample;
  }
  if (sumSquares === 0) return null;
  const rms = Math.sqrt(sumSquares / (end - start));
  return 20 * Math.log10(rms / FULL_SCALE);
}

function deltaDb(laterDb, earlierDb) {
  if (laterDb === null || earlierDb === null) return null;
  return laterDb - earlierDb;
}

function measureArc(pcm) {
  if (!Buffer.isBuffer(pcm)) {
    throw new TypeError("measureArc: pcm must be a Buffer of s16le mono 8000Hz samples");
  }
  if (pcm.length % 2 !== 0) {
    throw new TypeError("measureArc: pcm has an odd byte length, not whole s16le samples");
  }
  const sampleCount = pcm.length / 2;
  if (sampleCount < MIN_SECONDS * SAMPLE_RATE) {
    throw new RangeError(
      `measureArc: pcm is ${sampleCount / SAMPLE_RATE}s, shorter than the ${MIN_SECONDS}s minimum`,
    );
  }

  const openingDb = windowDb(pcm, sampleCount, WINDOWS.opening);
  const middleDb = windowDb(pcm, sampleCount, WINDOWS.middle);
  const returnDb = windowDb(pcm, sampleCount, WINDOWS.return);
  const riseDb = deltaDb(middleDb, openingDb);
  const fallDb = deltaDb(middleDb, returnDb);
  const contrastDb =
    riseDb === null || fallDb === null ? null : Math.min(riseDb, fallDb);

  const roundOrNull = (value) => (value === null ? null : round2(value));
  return {
    seconds: round2(sampleCount / SAMPLE_RATE),
    openingDb: roundOrNull(openingDb),
    middleDb: roundOrNull(middleDb),
    returnDb: roundOrNull(returnDb),
    riseDb: roundOrNull(riseDb),
    fallDb: roundOrNull(fallDb),
    contrastDb: roundOrNull(contrastDb),
  };
}

async function main(argv) {
  const files = argv.slice(2);
  if (files.length === 0) {
    console.error("usage: node scripts/eval/arc.cjs FILE...");
    process.exitCode = 1;
    return;
  }
  // Required lazily so importing measureArc never loads the decoder.
  const { decode } = require("../../recording-score.js");
  for (const file of files) {
    const pcm = await decode(file);
    console.log(JSON.stringify({ file, ...measureArc(pcm) }));
  }
}

if (require.main === module) {
  main(process.argv).catch((error) => {
    console.error(`arc: ${error && error.message ? error.message : error}`);
    process.exitCode = 1;
  });
}

module.exports = { measureArc };
