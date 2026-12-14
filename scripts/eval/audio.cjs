// Offline measurements only. No model calls, source files stay untouched.
const { execFileSync, spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { normWords } = require("../../lyric-alignment.js");
const hash = (x) => createHash("sha256").update(x).digest("hex");

function readLevels(result) {
  if (result.status !== 0) throw Error("Undecodable audio");
  const log = result.stderr.toString().split("Summary:").pop();
  const lufs = Number(log.match(/I:\s+([-\d.]+) LUFS/)?.[1]);
  const peak = Number(log.match(/Peak:\s+([-\d.]+) dBFS/)?.[1]);
  if (!Number.isFinite(lufs) || !Number.isFinite(peak)) throw Error("Silent or unmeasurable recording");
  return { lufs, peak };
}
function prepare(files) {
  const readings = files.map((file) =>
    readLevels(
      spawnSync(
        "ffmpeg",
        [
          "-nostdin",
          "-hide_banner",
          "-nostats",
          "-i",
          file,
          "-map",
          "0:a:0",
          "-af",
          "ebur128=peak=true",
          "-f",
          "null",
          "-",
        ],
        { maxBuffer: 8 * 1024 * 1024 },
      ),
    ),
  );
  // Preserve dynamics. Turn down both tracks when either would otherwise need a limiter.
  const target = Math.min(-16, ...readings.map((r) => r.lufs - r.peak - 2));
  return files.map((f, i) => audio(f, target - readings[i].lufs));
}
function audio(file, gain) {
  const ff = (...args) =>
    execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-i", file, "-map", "0:a:0", ...args], {
      maxBuffer: 64 * 1024 * 1024,
    });
  // Strip even the embedded art and titles. Use one output codec and measure the delivered file.
  const mp3 = ff(
    "-map_metadata",
    "-1",
    "-af",
    "volume=" + gain + "dB",
    "-ar",
    "48000",
    "-ac",
    "2",
    "-b:a",
    "160k",
    "-f",
    "mp3",
    "pipe:1",
  );

  const result = spawnSync(
    "ffmpeg",
    [
      "-nostdin",
      "-hide_banner",
      "-nostats",
      "-i",
      "pipe:0",
      "-af",
      "ebur128=peak=true",
      "-ac",
      "1",
      "-ar",
      "8000",
      "-f",
      "s16le",
      "pipe:1",
    ],
    { input: mp3, maxBuffer: 64 * 1024 * 1024 },
  );
  const { lufs, peak } = readLevels(result);
  const pcm = result.stdout,
    duration = pcm.length / 16000;
  const levels = [];
  for (let k = 0; k + 1600 <= pcm.length; k += 1600) {
    let sum = 0;
    for (let i = k; i < k + 1600; i += 2) sum += pcm.readInt16LE(i) ** 2;
    levels.push(10 * Math.log10(1e-12 + sum / 800 / 32768 ** 2));
  }
  let gap = 0,
    longest = 0;
  for (const db of levels) {
    gap = db < -55 ? gap + 1 : 0;
    longest = Math.max(longest, gap);
  }
  return {
    mp3,
    stats: {
      recording: hash(mp3),
      pcm: hash(pcm),
      source: hash(require("fs").readFileSync(file)),
      duration: +duration.toFixed(2),
      lufs,
      peak,
      longestQuietSeconds: longest / 10,
      lastFull100msDb: Math.round(levels.at(-1)),
    },
  };
}

// Longest shared subsequence. A single recognized chorus cannot count as three.
function evidence(lyrics, transcript) {
  if (!lyrics || /^\s*\[instrumental\]\s*$/i.test(lyrics) || !transcript?.trim()) return null;
  const words = normWords(lyrics.replace(/\[[^\]]*\]/g, " ")),
    heard = normWords(transcript);
  if (!words.length || !heard.length) return null;
  if (words.length * heard.length > 4e6) throw Error("Transcript too long");
  const row = new Uint32Array(heard.length + 1);
  for (const word of words) {
    let prev = 0;
    for (let k = 1; k <= heard.length; k++) {
      const old = row[k];
      row[k] = word === heard[k - 1] ? prev + 1 : Math.max(old, row[k - 1]);
      prev = old;
    }
  }
  return {
    matched: row.at(-1),
    written: words.length,
    transcribed: heard.length,
    orderedCoverage: +(row.at(-1) / words.length).toFixed(3),
  };
}
module.exports = { prepare, hash, evidence };
