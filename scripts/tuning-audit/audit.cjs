"use strict";

// Run offline from the project root.
// node --test --test-concurrency=1 scripts/tuning-audit/*.test.cjs
// node scripts/tuning-audit/challenge.cjs
// node scripts/tuning-audit/replay.cjs SESSION_DIR MANUAL_SONG_ORDER.json [ORIGINAL_SOURCE_DIR]

const {isDeepStrictEqual} = require("node:util");
const {renderDigest} = require("../../studio-evidence");
const fingerprint = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

// Independent listener annotation, never inferred from a model reply. Null
// denotes an open slot. A quoted turn only establishes a route attribution.
function inspectTurns({turns, start}, routes, plans) {
  if (!Array.isArray(turns) || turns.length !== 2 || !["listed","either"].includes(start) ||
      turns.some(t => t !== null && (typeof t !== "string" || !t.trim())))
    throw Error("Expected two distinct listener slots and their starting rule");
  const keys = turns.map(t => t?.trim().toLowerCase() ?? null);
  if (keys[0] === keys[1]) throw Error("Repeated listener slot");
  const direct = routes.map(r => keys.indexOf(r.turn?.trim().toLowerCase()));
  const selected = plans.map(plan => {
    const index = routes.findIndex(r => r.brief === plan.route);
    if (index === -1 || routes[index].turn !== plan.turn) return "unknown";
    return direct[index] === -1 ? "other" : direct[index] + 1;
  });
  const missing = [0,1].filter(i => turns[i] !== null && !direct.includes(i)).map(i => i+1);
  const expected = turns.map((t,i) => t === null ? "other" : i+1);
  const missedPairs = [];
  for (let i=1; i<selected.length; i++) {
    const pair = selected.slice(i-1,i+1);
    if (!expected.every(s => pair.includes(s))) missedPairs.push([i, i+1]);
  }
  const wrongPosition = [];
  if (start === "listed") {
    selected.forEach((actual,i) => {
      if (actual !== expected[i%2]) wrongPosition.push({slot:i+1, expected:expected[i%2], actual});
    });
  }
  return {missing, selected, missedPairs, wrongPosition};
}

// The session records documents as {value, sha} using SHA-256 of the file
// bytes. An attempt is written BEFORE dispatch. Only a linked completion
// receipt provides evidence of a response. No media or listening verdict here.
function submission(track, source, manifestSha, attempt, receipt) {
  const {song, request, producer} = source.value;
  if (!fingerprint(manifestSha) || !fingerprint(source.sha) || !producer ||
      track.source !== source.sha || track.producer !== producer ||
      !isDeepStrictEqual(track.request, request) ||
      typeof request.model !== "string" || !request.model || !Number.isFinite(request.duration) || request.duration <= 0 ||
      (request.seed !== undefined && !Number.isSafeInteger(request.seed)) ||
      Object.keys(request).some(k => !["model","tags","lyrics","duration","seed"].includes(k)) ||
      typeof song.caption !== "string" || !song.caption || typeof song.lyrics !== "string" || !song.lyrics ||
      request.tags !== song.caption || request.lyrics !== song.lyrics)
    throw Error("Draft, final caption and lyrics, or recording manifest disagree");
  if (attempt && (!fingerprint(attempt.sha) || attempt.value.input !== manifestSha || attempt.value.request !== source.sha ||
      !Number.isFinite(attempt.value.at) || attempt.value.at <= 0))
    throw Error("Recording attempt does not match the manifest and draft");
  if (receipt && (!attempt || receipt.input !== manifestSha || receipt.request !== source.sha ||
      receipt.attempt !== attempt.sha || !fingerprint(receipt.flac?.sha) || !fingerprint(receipt.mp3?.sha) ||
      !Number.isFinite(receipt.ended) || receipt.ended < attempt.value.at))
    throw Error("Completion receipt does not match the recording attempt");
  return {
    state:receipt ? "receipt" : attempt ? "attempt" : "prepared",
    producer, requestDigest:renderDigest(request), heard:null,
  };
}

module.exports = {inspectTurns, submission};
