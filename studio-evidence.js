// Private, per-master evidence. This file never decides what airs.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { normWords, alignLines } = require("./lyric-alignment");
const digest = data => createHash("sha256").update(data).digest("hex");

// Separate the producer revision from the evidence JSON schema and gateway
// resolution. Never include credentials, listeners, the queue or mutable state.
function studioVersion({musicModel,llmModel,reasoningEffort,lyricSketch}, read = name => fs.readFileSync(path.join(__dirname,name))) {
  const inputs = ["server.js","render-lane.js","private-stations.js","studio-log.js","writer-route.js","director.js","music-research.js","reference-search.js",
    "rotation.js","sound-seed.js","song-form.js","renderer-profile.js","mastering.js","lyric-alignment.js","lyric-timing.js",
    "data/style-index.json","data/taste.json"];
  const hashes = inputs.map(name => [name,digest(read(name))]);
  return "jam-" + digest(JSON.stringify([hashes,musicModel,llmModel,reasoningEffort,lyricSketch])).slice(0,16);
}

// A decoder upgrade can change samples without changing the retained file.
async function fileDigest(file) {
  const hash = createHash("sha256");
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}

// The station and offline comparisons use the same 8 kHz mono s16le decode.
// Preserve the original admission and fade metrics sample for sample.
function measurePcm(pcm, final) {
  let sum = 0, tail = 0, quiet = 0, longest = 0, energy = 0;
  const levels = [];
  const windowBytes = 3 * 16000;
  for (let i = 0; i < pcm.length; i += 2) {
    const sample = pcm.readInt16LE(i) / 32768;
    const square = sample * sample;
    sum += square;
    if (i >= pcm.length - 16000) tail += square;
    quiet = Math.abs(sample) < 0.001 ? quiet + 1 : 0;
    longest = Math.max(longest, quiet);
    if (final) {
      energy += square;
      if ((i + 2) % windowBytes === 0) {
        levels.push(energy === 0 ? null : +((10 * Math.log10(energy / 24000)).toFixed(2)));
        energy = 0;
      }
    }
  }
  const result = { duration: pcm.length / 16000, rms: Math.sqrt(sum / Math.max(1, pcm.length / 2)),
    tail: Math.sqrt(tail / 8000), silence: longest / 8000 };
  if (final) {
    result.pcmSha256 = digest(pcm);
    result.rmsDbfs3s = levels; // complete windows only, null denotes digital silence
  }
  return result;
}

function lyricEvidence({lyrics, timings, timingStats}) {
  const lines = alignLines(lyrics, []);
  const instrumental = /^\s*\[instrumental\]\s*$/i.test(lyrics);
  const status = instrumental ? "instrumental-request" :
    !lines.length ? "no-text" : (timingStats?.failed || (timingStats?.windows > 0 && timingStats.failedWindows === timingStats.windows)) ? "failed" :
    !Array.isArray(timings) ? "unavailable" :
    timingStats?.failedWindows ? "partial" : "analyzed";
  const measured = status === "analyzed" || status === "partial"
    ? timings.filter(line => line.measured) : null;
  return {
    status, writtenLines: lines.length,
    distinctLines: new Set(lines.map(line => normWords(line.text).join(" "))).size,
    matchedLines: measured?.length ?? null,
    failedWindows: timingStats?.failedWindows ?? null,
  };
}

// Reconstruct the exact body with the immutable caption and lyric from meta.json.
// The hash also catches later substitutions of those fields.
function renderDigest({model, tags, lyrics, duration, seed}) {
  return digest(JSON.stringify({model, tags, lyrics, duration, seed}));
}

function saveEvidence(dir, meta, song, request, master, writer, faded, {source, mastering, reported} = {}) {
  try {
    const {intent, chosenIdea, previousAttempt} = song;
    const record = {
      version: 1, studioVersion:meta.studioVersion, trackId: meta.id, attempt: meta.attempt, tuningAt: meta.tuningAt,
      plan: {writer, stanza:song.stanza, vocalDirection:song.vocalDirection, direction: song.route, voice: song.voice, vocalRole: song.vocalRole,
        intendedSec: song.duration, writerSeconds: song.performanceSeconds ?? song.duration,
        previousAttempt, previousRouteAttempt:song.previousRouteAttempt, firstTake:song.firstTake, returnFocus:song.returnFocus,
        effect: intent?.effect, premise:intent?.premise, proposedIdeas:song.proposedIdeas,
        carry: intent?.carry, change: intent?.change, pitch: intent?.pitch,
        arrangement: chosenIdea?.arrangement, rhythm: chosenIdea?.rhythm},
      renderer: {catalog:song.renderer, reported},
      submitted: {model: request.model, duration: request.duration, seed:request.seed, sha256: renderDigest(request)},
      observed: {source, master, mastering, faded, lyrics: lyricEvidence(meta)},
    };
    const file = path.join(dir, "studio.json");
    fs.writeFileSync(file + ".tmp", JSON.stringify(record), { mode: 0o600 });
    fs.renameSync(file + ".tmp", file);
    return record;
  } catch {
    console.warn("[studio] evidence unavailable for", meta.id);
    return null;
  }
}
module.exports = {studioVersion, fileDigest, measurePcm, lyricEvidence, renderDigest, saveEvidence};
