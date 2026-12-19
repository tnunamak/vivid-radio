"use strict";

// node scripts/tuning-audit/replay.cjs SESSION_DIR MANUAL_SONG_ORDER.json [ORIGINAL_SOURCE_DIR]
// Optional trusted checkout supplies the original director and its imports.
// Never execute session code, contact a writer, open media or print the note,
// route text, pitches, caption or lyrics.
const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const {isDeepStrictEqual} = require("node:util");
const {interpretPrivate, program} = require("../../director");
const {inspectTurns, submission} = require("./audit.cjs");

const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const asSaved = value => JSON.parse(JSON.stringify(value));
function check(value, message) {
  if (!value) throw Error(message);
}

function draw(seed) {
  return () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
}

function documents(dir) {
  return (name, optional=false) => {
    check(/^[\w.-]+$/.test(name), "Invalid session file name");
    const file = path.join(dir, name + ".json");
    if (optional && !fs.existsSync(file)) return;
    check(fs.lstatSync(file).isFile(), "Expected a session document");
    const bytes = fs.readFileSync(file);
    return {value:JSON.parse(bytes), sha:digest(bytes)};
  };
}

// Feed only recorded replies back through the shipped reader and composer.
// Check outside the callbacks too. The composer can recover from a failed call.
function tape(load, stem, model, upstream) {
  let calls = 0, verified = 0;
  const prompts = {};
  const contexts = [];
  const call = stage => async (system, user, limit=2500) => {
    const name = stem + "-call" + calls++;
    const input = load(name + ".input");
    const output = load(name + ".output").value;
    const {body} = input.value;
    const expected = [{role:"system",content:system},{role:"user",content:user}];
    if (output.input === input.sha && body.model === model && output.model === input.value.upstream &&
        (!upstream || input.value.upstream === upstream) &&
        body.max_tokens === limit && isDeepStrictEqual(body.messages,expected))
      verified++;
    prompts[stage] = JSON.parse(user.split("\n")[0]);
    if (stage !== "reader") contexts.push(stage === "editor" ? prompts.editor.brief : prompts[stage]);
    return JSON.parse(output.choice.message.content.match(/\{[\s\S]*\}/)?.[0] || "");
  };
  function finish(row) {
    check(verified === calls && !load(stem+"-call"+calls+".input", true), "Recorded calls differ for "+stem);
    if (!row) return;
    // Count each pass, including repairs. A restatement can change the
    // writer's requestedSound while rotation still records the original.
    return {
      withListener:contexts.filter(c => c.listener === row.note).length,
      withSelectedBrief:contexts.filter(c => c.requestedSound === row.route.route).length,
      withQuotedTurn:row.route.turn ? contexts.filter(c => c.listenerWordsForThisTurn === row.route.turn).length : null,
      calls, pitchPriorPremises:prompts.pitch?.recentPremises?.length ?? null,
      writerPriorPremises:prompts.writer?.recentPremises?.length ?? null,
      editorPriorPremises:prompts.editor?.brief?.recentPremises?.length ?? null,
    };
  }
  return {call, finish};
}

async function replay(dir, manualOrder, originalDir=path.resolve(__dirname,"../..")) {
  const load = documents(dir);
  const plan = load("plan");
  const {note, sequence, seconds, hashes} = plan.value;
  const sound = load("sound").value;
  const manifest = load("masters");
  const complete = load("completed").value;
  check(complete.plan === plan.sha && manifest.value.plan === plan.sha &&
    Number.isSafeInteger(complete.i) && complete.i > 0 &&
    Array.isArray(complete.branches) && complete.branches.length > 0 &&
    new Set(complete.branches).size === complete.branches.length, "Session plan mismatch");
  // A later deployment cannot attest to the earlier writer's inputs. Still
  // inspect linked dispatches when a matching checkout is unavailable.
  const changed = ["director.js","rotation.js","song-form.js"].filter(file =>
    digest(fs.readFileSync(path.resolve(originalDir,file))) !== hashes[file]);
  const original = changed.length ? null : require(path.resolve(originalDir,"director.js"));
  if (original) {
    const read = tape(load,"read",plan.value.model);
    const savedReading = await original.interpret(note, [], read.call("reader"));
    check(isDeepStrictEqual(asSaved(savedReading), sound), "Different reading");
    read.finish();
  }
  // Reuse the saved reading. Only the order is supplied by the auditor.
  // Do not reuse a writer response for a newly selected direction.
  const proposed = await interpretPrivate(note, async () => ({...sound, songOrder:manualOrder}));
  check(isDeepStrictEqual(proposed?.routes, sound.routes), "The current reading changes the route pool");

  const history = [], hypothetical = [], takes = [], returnRequests = [];
  for (let slot=1; slot<=complete.i; slot++) {
    const branches = slot === complete.i ? complete.branches : ["common"];
    const names = branches.map(branch => branch+"-"+slot);
    const before = history.slice().reverse();
    const first = load(names[0]).value;
    const at = first.route.tuningAt;
    const candidate = program([],hypothetical,note,[],draw(sequence+slot),{at,influence:0,sound:proposed});
    if (proposed.songOrder) hypothetical.unshift(candidate);

    for (const name of names) {
      const track = manifest.value.tracks[name];
      check(track?.file === name+".json" && /^[\w-]+$/.test(name), "Unexpected manifest entry");
      const source = load(name);
      const row = source.value;
      check(row.plan === plan.sha && row.note === note && row.slot === slot && row.branch+"-"+slot === name &&
        row.sourceQueue && [plan.value.old,hashes["private-stations.js"]].includes(row.sourceQueue) &&
        row.returning === (slot === complete.i) && row.returning === before.some(s => s.route === row.route.route) &&
        row.route.tuningAt === at && row.song.tuningAt === at && row.request.model === plan.value.audioModel &&
        row.route.route === first.route.route && row.route.turn === first.route.turn && row.song.route === row.route.route &&
        row.song.turn === row.route.turn && row.history.length === before.length, "Draft identity mismatch");
      const recent = row.history.map(({route,note:directive,prior}, i) => {
        const {title,lyrics,caption,family,intent,route:previous} = before[i];
        check(route === previous && prior === intent?.premise, "Wrong prior draft");
        return {route,title,lyrics,caption,family,intent,directive,tuningAt:at};
      });
      let prompts;
      if (original) {
        const random = draw(sequence+slot);
        const selected = original.program([],recent,note,[],random,{at,influence:0,sound});
        selected.performanceSeconds = seconds;
        check(isDeepStrictEqual(asSaved(selected),row.route), "Selection drift at "+name);
        const saved = tape(load,name,plan.value.model,row.model);
        const edits = [];
        const song = await original.compose(selected,note,recent,seconds,saved.call("pitch"),saved.call("writer"),
          saved.call("editor"), e => edits.push(e), {random});
        prompts = saved.finish(row);
        check(isDeepStrictEqual(asSaved(song),row.song) && isDeepStrictEqual(edits,row.edits),
          "Final draft or editing drift at "+name);
      }
      const submitted = submission(track,source,manifest.sha,load(name+".attempt",true),
        load(name+".receipt",true)?.value);
      takes.push({name, ...prompts, declaredPitch:row.song.intent?.pitch, ...submitted});
      if (slot === complete.i) returnRequests.push(row.request);
    }
    history.push(first.song);
  }
  check(takes.length === Object.keys(manifest.value.tracks).length, "Unaccounted manifest entry");
  return {
    basis:"Saved selections and dispatch documents. Manual order changes only candidate eligibility.",
    planSha:plan.sha, manifestSha:manifest.sha,
    originalCalls:original ? "reproduced" : {skippedForChangedFiles:changed},
    recorded:inspectTurns(manualOrder,sound.routes,history),
    hypotheticalSelectionsOnly:hypothetical.length === history.length
      ? inspectTurns(manualOrder,sound.routes,hypothetical.reverse()) : null,
    changedReturnFields:["model","duration","seed","tags","lyrics"].filter(field =>
      returnRequests.some(r => r[field] !== returnRequests[0][field])),
    takes,
  };
}

if (require.main === module) {
  const [dir, order, originalDir] = process.argv.slice(2);
  if (!dir || !order) {
    console.error("Usage: node scripts/tuning-audit/replay.cjs SESSION_DIR MANUAL_SONG_ORDER.json [ORIGINAL_SOURCE_DIR]");
    process.exitCode = 2;
  } else {
    Promise.resolve().then(() => replay(dir, JSON.parse(fs.readFileSync(order)), originalDir))
      .then(report => console.log(JSON.stringify(report,null,2)))
      .catch(error => {
        // Malformed JSON errors can contain private input fragments.
        console.error(error.constructor === Error ? error.message : "Invalid session data");
        process.exitCode = 1;
      });
  }
}

module.exports = {replay};
