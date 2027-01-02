/**
 * Jellyfish Jam — an always-on, globally shared AI radio station.
 *
 * One stream, one jukebox: every listener hears the same song at the same
 * moment. Any listener can retune the station with a free-form directive;
 * listeners choose how strongly the station collection shapes each request.
 *
 * The director programs each record against recent airplay and queued songs.
 */
const researchMusic = require("./music-research").createResearch();
const { searchReferences } = require("./reference-search");
const { DraftRejected, interpret, interpretPrivate, program, compose } = require("./director");
const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { pipeline } = require("stream");
const { execFile, execFileSync } = require("child_process");

// ---------------------------------------------------------------- config
const queuePolicy = require("./queue-policy");
const CONFIG = {
  port: parseInt(process.env.PORT || "3000", 10),
  dataDir: process.env.DATA_DIR || path.join(__dirname, "runtime"),
  gatewayBase: process.env.AZIZAM_BASE || "https://ai.vivid.fish",
  apiKey: process.env.AZIZAM_API_KEY || "",
  musicModel: process.env.MUSIC_MODEL || "music",
  llmModel: process.env.LLM_MODEL || "default",
  reasoningEffort: process.env.REASONING_EFFORT || "",
  lyricSketch: process.env.JAM_SONGWRITER !== "off" && (process.env.LLM_MODEL || "default")==="default",
  // real songs have real lengths: every track is 2:30-4:00, varied like radio
  songLenMin: 150, songLenMax: 240,
  // The original renderer generates "up to" a duration and truncates mid-phrase at the cap, so
  // ask for headroom beyond the written lyrics and let the outro land.
  endingHeadroom: 25,
  queueTarget: Math.max(1, parseInt(process.env.QUEUE_TARGET || "2", 10)),
  // how many to have ready when nobody listens; without it the studio rests then
  idleQueueTarget: parseInt(process.env.IDLE_QUEUE_TARGET || "0", 10),
  // songs that must be ready to air after the current one, counting archive backfill
  reserveTarget: Math.max(0, parseInt(process.env.RESERVE_TARGET || "3", 10)),
  // the archive is scanned newest-first; older songs are on their way off the volume
  archiveScan: 60,
  // an audience that was seen this recently still owns the shared clock
  idleGraceMs: 90_000,
  historyLimit: 60,
  eventLimit: 80,
};

// A production fingerprint follows a recording through replays and upgrades.
// Include the station glue conservatively. A UI-only change cannot change it.
const writers = require("./writer-route");
const { createMaintenance, serviceDown } = require("./maintenance");
const { createLine } = require("./line");
const studioVersion = require("./studio-evidence").studioVersion(CONFIG);
const hostedVersion = require("./studio-evidence").studioVersion({...CONFIG,llmModel:"openrouter/"+writers.model,reasoningEffort:"off"});
const currentShift = () => writers.readShift(CONFIG.dataDir);
const journal = require("./studio-log").createStudioLog(CONFIG.dataDir, () => currentShift() ? hostedVersion : studioVersion);
const TRACKS_DIR = path.join(CONFIG.dataDir, "tracks");
const songArchive = require("./song-archive").createSongArchive({
  library: path.join(CONFIG.dataDir,"library"), remote: require("./song-archive").createRemote(),
  limitBytes: Number(process.env.JAM_LIBRARY_DISK_MB || 2000) * 1e6,
  busy: () => [state.current?.id, ...state.queue, ...state.history.map(h => h.id)],
});
// The switch for a break: the station plays on, and the studio starts nothing new.
const maintenance = createMaintenance({dir: CONFIG.dataDir, troubled: () => line.away()});
const gateway = maintenance.send;
const STATE_FILE = path.join(CONFIG.dataDir, "state.json");
const preflight = process.env.JAM_PREFLIGHT === "1";
let leaving = false, ending = false;

// ---------------------------------------------------------------- state
let state = {
  directive: { text: "", by: "", at: null },
  queue: [], history: [], events: [],
  current: null,               // {id, startedAt} — the ONE live timeline
  owed: [],                    // requests that were promised a song before a later one replaced them
  missed: [],                  // the last requests the studio could not make, newest first
  finished: 0,                 // how many songs the live station has finished, the proof that the studio works
  likes: {},                   // trackId -> count
  stats: { written: 0, faded: 0, startedAt: Date.now() },
};
const line = createLine({state, pause: Number(process.env.JAM_RETRY_MS) || undefined});
let generating = false;
let lastError = null;
let lastErrorAt = null;
// What the studio is doing right now, for /api/state. `since` moves only when the stage does.
const studio = { stage: "idle", since: Date.now(), detail: "" };
function setStage(stage, detail = "", since = Date.now()) {
  if (studio.stage !== stage) { studio.stage = stage; studio.since = since; }
  studio.detail = detail;
}
// Last time anyone was tuned in. Persisted (state.lastSeen) so a restart does not
// restart or skip the song that was playing.
let lastSeen = 0;

// A file is replaced whole or not at all. Written in place it is empty for a moment, and a server
// that is stopped then, or a full disk, would lose every like and request in it for good.
function writeWhole(file, value) {
  fs.mkdirSync(CONFIG.dataDir, { recursive: true });
  const tmp = file + "." + crypto.randomBytes(5).toString("hex") + ".tmp"; // a release has two servers for a minute: never the same name
  try { fs.writeFileSync(tmp, JSON.stringify(value, null, 1)); fs.renameSync(tmp, file); }
  catch (error) { try { fs.rmSync(tmp, { force: true }); } catch { /* nothing to take away */ } throw error; }
}
// Undefined: there is no file yet. A file that cannot be read is set aside for a person, and what the last
// start could read is used instead. If it cannot even be set aside, the server stops: better than saving an empty station over it.
function readWhole(file, fits) {
  const read = from => { const text = fs.readFileSync(from, "utf8"), value = JSON.parse(text); if (!fits(value)) throw Error("not what was saved"); return {text, value}; };
  const good = file + ".good";
  try {
    const {text, value} = read(file);
    try { const tmp = good + "." + crypto.randomBytes(5).toString("hex") + ".tmp"; fs.writeFileSync(tmp, text); fs.renameSync(tmp, good); } catch { /* a full disk: the last copy stays */ }
    return value;
  } catch (error) {
    if (error.code === "ENOENT" && !fs.existsSync(good)) return undefined;
    console.error("[jam] cannot read", path.basename(file), error.message);
    if (error.code !== "ENOENT") fs.copyFileSync(file, file + ".unread-" + Date.now());
    try { return read(good).value; } catch { return undefined; }
  }
}

function loadState() {
  const s = readWhole(STATE_FILE, value => value && typeof value === "object" && !Array.isArray(value));
  if (!s) return; // first run
  state.directive = s.directive || state.directive;
  // Re-read a legacy request once on the next draft. Keep the live
  // broadcast, queued masters and the identity of the tuning intact.
  if (state.directive.text && state.directive.readingVersion !== 6) {
    delete state.directive.sound;
    state.directive.soundStatus = "pending";
  }
  state.queue = Array.isArray(s.queue) ? s.queue : [];
  state.history = (Array.isArray(s.history) ? s.history : []).map((h) =>
    typeof h === "string" ? { id: h, airedAt: null } : h);
  state.events = Array.isArray(s.events) ? s.events : [];
  state.current = s.current && s.current.id ? s.current : null;
  state.owed = Array.isArray(s.owed) ? s.owed : [];
  state.missed = Array.isArray(s.missed) ? s.missed : [];
  state.finished = Number(s.finished) || 0;
  state.present = Number(s.present) || 0; // how many listened when the last server stopped
  if (s.unfinished?.song && /^[a-f0-9]{16}$/.test(s.unfinished.id || "") && typeof s.unfinished.attempt === "string") state.unfinished = s.unfinished;
  state.hearts = s.hearts || {};
  state.lastAir = s.lastAir || {};
  state.likes = s.likes && typeof s.likes === "object" ? s.likes : {};
  state.stats = Object.assign({ written: 0, faded: 0, startedAt: Date.now() }, s.stats);
  lastSeen = Number(s.lastSeen) || 0;
  // The timeline can save again before the first live poll after a restart.
  if (lastSeen) state.lastSeen = lastSeen;
}
function saveState() { writeWhole(STATE_FILE, state); }
function emit(kind, text) {
  state.events.push({ t: Date.now(), kind, text });
  if (state.events.length > CONFIG.eventLimit) {
    state.events = state.events.slice(-CONFIG.eventLimit);
  }
  saveState();
}

// ---------------------------------------------------------------- listeners
// Anyone can paste a playlist link (YouTube/Spotify) or a list of songs.
// Keep the submitted credits. Legacy generated tags have no supporting evidence.
// Only catalog-backed shelves can contribute genres.
const LISTENERS_FILE = path.join(CONFIG.dataDir, "listeners.json");
let listeners = readWhole(LISTENERS_FILE, Array.isArray) || [];
const emailInput = /[^\s,;@]+@[^\s,;@]+\.[^\s,;@]+/;
// Ignore old imports that mistook an email address for a track.
listeners = listeners.filter(l => !(l.songs?.length===1 && l.songs[0].title===l.source && emailInput.test(l.source)));
function saveListeners() { writeWhole(LISTENERS_FILE, listeners); }

function walk(node, visit) {
  if (!node || typeof node !== "object") return;
  visit(node);
  if (Array.isArray(node)) { for (const n of node) walk(n, visit); }
  else { for (const k of Object.keys(node)) walk(node[k], visit); }
}

async function fetchText(url, signal) {
  const res = await fetch(url, { signal, headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36" } });
  if (!res.ok) throw new Error(`fetch ${res.status}`);
  return res.text();
}

async function spotifyPlaylistTitles(id) {
  const html = await fetchText("https://open.spotify.com/embed/playlist/"+id, AbortSignal.timeout(8000));
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>(.+?)<\/script>/s);
  if (!m) return [];
  const out = [];
  walk(JSON.parse(m[1]), (n) => {
    if (n && (n.__typename === "Track" || n.type === "track" || (typeof n.uri === "string" && n.uri.startsWith("spotify:track")))) {
      const title = n.name || n.title;
      if (title) {
        const artist = (n.artists || []).map((a) => a.name).filter(Boolean).join(", ") || n.subtitle || "";
        out.push(artist ? `${artist} — ${title}` : title);
      }
    }
  });
  return out.slice(0, 80);
}

async function extractTitles(input) {
  const text = String(input || "");
  if (emailInput.test(text)) return [];
  const url = /^https?:\/\//i.test(text) ? new URL(text) : null;
  const spotify = url?.hostname === "open.spotify.com";
  const profile = spotify ? url.pathname.match(/^\/(?:intl-[\w-]+\/)?user\/([\w.-]+)\/?$/)?.[1]
    : text.match(/^@?([\w.-]{2,40})$/)?.[1];
  if (profile) {
    const html = await fetchText("https://open.spotify.com/user/" + profile, AbortSignal.timeout(8000));
    const ids = [...new Set(Array.from(html.matchAll(/playlist\/([A-Za-z0-9]{22})/g),m=>m[1]))].slice(0,3);
    const lists = await Promise.all(ids.map(id=>spotifyPlaylistTitles(id).catch(()=>[])));
    return [...new Set(lists.flat())].slice(0,80);
  }
  if (spotify) {
    const id = url.pathname.match(/^\/(?:intl-[\w-]+\/)?(?:embed\/)?playlist\/([A-Za-z0-9]{22})\/?$/)?.[1];
    return id ? spotifyPlaylistTitles(id) : [];
  }
  if (url && /^(?:(?:www|music|m)\.)?(?:youtube\.com|youtu\.be)$/.test(url.hostname)) {
    const html = await fetchText(text, AbortSignal.timeout(8000));
    let m = html.match(/ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s) ||
            html.match(/window\[["']ytInitialData["']\]\s*=\s*(\{.+?\});/s);
    if (m) {
      const titles = [];
      walk(JSON.parse(m[1]), (n) => {
        const r = n.playlistVideoRenderer;
        if (r && r.title) {
          const t = r.title.runs ? r.title.runs.map((x) => x.text).join("") : r.title.simpleText;
          if (t) titles.push(t);
        }
      });
      if (titles.length) return titles.slice(0, 80);
    }
  }
  if (url || /open\.spotify\.com|youtube\.com|youtu\.be/i.test(text)) return [];
  // free text: one song/artist per line, or comma separated
  return text.split(/[\n,;]+/).map((s) => s.trim()).filter((s) => s.length > 2).slice(0, 80);
}

// A retune aborts the writing of a song nobody asked for any more.
const within = (ms, cancel) => cancel ? AbortSignal.any([AbortSignal.timeout(ms), cancel]) : AbortSignal.timeout(ms);

// Never put upstream response bodies into studio diagnostics.
class ServiceFailure extends Error {
  constructor(service, status) {
    super(`${service} service returned HTTP ${status}.`);
    this.service = service;
    this.status = status;
  }
}
async function checkService(response, service) {
  if (response.ok) return;
  await response.body?.cancel().catch(() => {});
  throw new ServiceFailure(service, response.status);
}

async function chatJSONFast(writer,system, user, cancel) {
  const res = await writer.request({
    model: "fast",
    messages: [{ role: "system", content: system }, { role: "user", content: user }],
    stream: false,
  },within(90000,cancel));
  await checkService(res, "Writing");
  const d = await res.json();
  const m = d.choices[0].message.content.match(/\{[\s\S]*\}/) || d.choices[0].message.content.match(/\[[\s\S]*\]/);
  if (!m) throw new Error("no JSON in fast response");
  return JSON.parse(m[0]);
}

async function ingestListener(name, input) {
  const titles = await extractTitles(input);
  if (!titles.length) throw new Error("no tracks found in that input");
  emit("listener", `Indexing ${name}'s taste — ${titles.length} tracks`);
  // Preserve bare titles as such. A missing credit or genre is unknown.
  const songs = titles.map(line => {
    const pair = line.match(/^(.+?)\s+[-–—]\s+(.+)$/u);
    return {artist: (pair?.[1] || "").trim().slice(0,60),
      title: (pair?.[2] || line).trim().slice(0,90), tags: []};
  });
  listeners = listeners.filter((l) => l.name.toLowerCase() !== String(name).toLowerCase());
  listeners.push({ name: String(name).slice(0, 40), source: String(input).slice(0, 300), songs, addedAt: Date.now() });
  saveListeners();
  emit("listener", `${name}'s taste is on the shelf — ${songs.length} songs indexed`);
  return songs.length;
}

function findListener(directive) {
  const d = String(directive || "").toLowerCase();
  return listeners.filter(l => l.name && d.includes(l.name.toLowerCase()))
    .sort((a, b) => b.name.length - a.name.length)[0] || null;
}

// ---------------------------------------------------------------- taste
const taste = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "taste.json"), "utf8"));
const styleIndex = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "style-index.json"), "utf8"));

// ---------------------------------------------------------------- gateway
async function chatJSON(writer,system, user, maxTokens = 2500, cancel) {
  const body = {
    model: CONFIG.llmModel,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    max_tokens: maxTokens,
    stream: false,
  };
  if (CONFIG.reasoningEffort) body.reasoning_effort = CONFIG.reasoningEffort;
  const res = await writer.request(body,within(90000,cancel));
  await checkService(res, "Writing");
  const d = await res.json();
  const text = d.choices[0].message.content;
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new SyntaxError("no JSON object in LLM response");
  return JSON.parse(m[0]);
}

// Discover while the writer prepares a draft. A missing catalog must never
// prevent the existing model alias from making a recording.
const { identifyRenderer } = require("./renderer-profile");
async function rendererProfile(cancel) {
  try {
    const r = await fetch(CONFIG.gatewayBase + "/v1/models", {
      signal: within(1500,cancel), headers: {Authorization: "Bearer " + CONFIG.apiKey},
    });
    if (r.ok) return identifyRenderer(CONFIG.musicModel, await r.json());
    await r.body?.cancel();
  } catch { /* Optional gateway extension. */ }
}

const usesFlash = profile => profile?.workflow === "audio.generate.ace-music-v1-flash";
const recordingDuration = seconds => Math.min(600, (seconds || CONFIG.songLenMin) + CONFIG.endingHeadroom);

const asked = line.wants;
// During a break a song under way finishes, even when its request was replaced.
const wanted = tuning => asked(tuning) || Boolean(maintenance.away());

async function writeSong(writer,tuning, targetLen, cancel, recording = null, attempt) {
  const directive = tuning.text;
  const profile = rendererProfile(cancel);
  const fast = (system, user) => chatJSONFast(writer,system, user, cancel);
  const write = (system, user, maxTokens) => chatJSON(writer,system, user, maxTokens, cancel);
  const pending = state.queue.map(trackInfo).filter(Boolean);
  const recent = [
    recording && {...recording, directive, tuningAt:tuning.at},
    ...pending.filter(t => t.tuningAt === tuning.at).reverse(),
    state.current && trackInfo(state.current.id),
    ...state.history.slice(0, 16).map(h => trackInfo(h.id)),
    ...pending.filter(t => t.tuningAt !== tuning.at),
  ].filter(Boolean).filter((t,i,tracks)=>tracks.findIndex(other=>other.id===t.id)===i);
  for (const track of recent) {
    track.liked = Boolean(state.likes[track.id]);
    // The in-flight song already has its intent. Reload only for stored tracks.
    const premise = !track.intent && journal.premiseFor(track);
    if (premise) track.intent = {premise};
  }
  const guest = findListener(directive);
  const references = (guest?.songs || []).map(s => ({title:s.title, artist:s.artist, tags:guest.source==="quick" ? s.tags : [], source: guest.name + "'s taste"}));

  if (directive && !tuning.sound) {
    tuning.readingVersion = 6;
    tuning.soundStatus = "interpreting";
    setStage("interpreting", `reading the request: "${directive.slice(0, 80)}"`);
    saveState();
    try {
      const sound = await interpret(directive, references, write,
        queries => searchReferences(queries, cancel), write,
        (queries, topics, records) => researchMusic(queries, topics, records, cancel));
      if (!wanted(tuning)) return null;
      if (sound) {
        tuning.sound = sound;
      }
      tuning.soundStatus = sound ? "ready" : "fallback";
    } catch {
      // Keep the original request usable if the optional interpretation fails.
      if (!wanted(tuning)) return null;
      tuning.soundStatus = "fallback";
      console.warn("[jam] using the listener's original words without a sound description");
    }
    saveState();
  }
  if (!wanted(tuning)) return null;
  const plan = program(styleIndex.songs, recent, directive, references, Math.random, tuning);
  // Only the selected library credit leaves the server, never a shelf or listener.
  if (plan.anchor?.artist && plan.anchor.title && process.env.LIBRARY_LOOKUP !== "off") {
    const [record] = await searchReferences([plan.anchor], cancel);
    if (!wanted(tuning)) return null;
    if (record?.genre) plan.anchor = {...plan.anchor,
      tags:[...new Set([...plan.anchor.tags, record.genre])], catalogGenre:record.genre};
  }
  journal.append("brief",tuning,attempt,{direction:plan.route,reading:tuning.sound?.essentials,
    voice:plan.voice,vocalRole:plan.vocalRole,targetSec:targetLen});
  if (!recording) setStage("writing", `writing a song${directive ? ` for "${directive.slice(0, 80)}"` : " in free play"}`);
  plan.renderer = await profile;
  // Flash writes the supplied duration into its arrangement plan, even when
  // the caller intended the last 25 seconds only as room to finish.
  if (usesFlash(plan.renderer)) plan.performanceSeconds = recordingDuration(targetLen);
  cancel?.throwIfAborted();
  const sketch = writer.local && CONFIG.lyricSketch ? async context => {
    const result = await writers.sketch(writer,context,cancel);
    cancel?.throwIfAborted();
    journal.append("stanza",tuning,attempt,{status:result.status,lyricsLines:result.lines?.length});
    return result;
  } : undefined;
  return compose(plan, directive, recent, targetLen, fast, write, write, reason =>
    journal.append("revision",tuning,attempt,{reason,stage:"writing"}), {sketch});
}

const recordingLane = require("./render-lane").createRenderLane();
const {metaWords,metaSignature,tuningScore,alike} = require("./library-match");

async function renderSong(request, cancel) {
  const res = await gateway(CONFIG.gatewayBase + "/v1/audio/generate", {
    signal: within(300000, cancel),
    method: "POST",
    headers: { Authorization: "Bearer " + CONFIG.apiKey, "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  await checkService(res, "Recording");
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 10000) throw new Error("audio response too small");
  const model = res.headers.get("x-audio-model");
  return {bytes:buf, reported: /^[a-z0-9_./:-]{1,160}$/i.test(model || "") ? model : undefined};
}

// ---------------------------------------------------------------- ffmpeg
const processing = new Set();
function run(cmd, args) {
  if (ending) return Promise.reject(Error("The station is stopping"));
  return new Promise((resolve, reject) => {
    const child = execFile(cmd, args, { maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) =>
      err ? reject(Object.assign(err, { stderr: String(stderr).slice(-500) })) : resolve(stdout));
    processing.add(child);
    child.once("close", () => processing.delete(child));
  });
}

// A streamed FLAC need not have a duration header. Decode once, off the
// event loop, and measure actual samples including the last second.
const scores = require("./recording-score");
const { fileDigest, lyricEvidence, measurePcm, saveEvidence } = require("./studio-evidence");
async function measure(file, masterId, keepPcm) {
  const pcm = await scores.decode(file);
  const result = measurePcm(pcm, true);
  if (keepPcm) keepPcm(pcm);
  else if (masterId) scores.prepare(masterId,file,pcm,result.pcmSha256);
  return result;
}

// ---------------------------------------------------------------- karaoke
const { normWords, alignLines } = require("./lyric-alignment");
const lyricTiming = require("./lyric-timing");
const transcribeTimings = lyricTiming.createTimer({run, gatewayBase:CONFIG.gatewayBase, apiKey:CONFIG.apiKey,
  send:(url,init)=>gateway(url,init,15000)});
const songWorlds = require("./song-worlds").createSongWorlds({
  file:path.join(CONFIG.dataDir,"song-worlds.json"), dir:path.join(__dirname,"public/sea"), enabled:Boolean(CONFIG.apiKey) && process.env.SONG_WORLDS !== "0",
  idle:()=>!generating && !ahead, start:action=>maintenance.start("choosing worlds for songs",action), read:trackInfo,
  list:async ()=>[...new Set([state.current?.id,...state.queue,...reservePicks(10),...await allPulseIds(AbortSignal.timeout(30000))].filter(Boolean))],
  ask:async (system,user)=>{
    const res=await gateway(CONFIG.gatewayBase+"/v1/chat/completions",{method:"POST",signal:AbortSignal.timeout(180000),
      headers:{"Content-Type":"application/json",Authorization:"Bearer "+CONFIG.apiKey},
      body:JSON.stringify({model:"fast",max_tokens:3000,stream:false,messages:[{role:"system",content:system},{role:"user",content:user}]})});
    if(!res.ok)throw Error("choosing worlds: "+res.status);
    return JSON.parse((await res.json()).choices[0].message.content.match(/\{[\s\S]*\}/)[0]);
  },
});
const pulses = require("./recording-pulse").createRecordingPulse({
  fetch:gateway, start:action=>maintenance.start("finding a beat",action),
  enabled:process.env.WORLD_PULSE !== "0", gatewayBase:CONFIG.gatewayBase, apiKey:CONFIG.apiKey,
  // The playing song and the songs about to play come before the rest.
  list:async (includeArchive,signal)=>({queue:[state.current?.id,...state.queue,...reservePicks(3)].filter(Boolean),
    ...(includeArchive ? {archive:await allPulseIds(signal)} : {})}),
  locate:async id=>{
    const track=trackInfo(id), dir=recordDirectory(id);
    if(typeof track?.file==="string" && !fs.existsSync(path.join(dir,track.file))) {
      // A stored song with its beats needs no second look. Another comes back first.
      if(["pulse.json","pulse-skip.json"].some(name=>fs.existsSync(path.join(dir,name))))return null;
      await songArchive.local(dir,track.file);
    }
    return typeof track?.file==="string" && track.file===path.basename(track.file) &&
      {file:scores.recordingFile(track,recordDirectory,id),durationSec:track.durationSec};
  },
  durationMs:async ({file})=>Math.ceil((await scores.decode(file)).length/16),
});

/* an independent structural timing signal: vocal onsets read off the audio's own
   energy envelope. STT is one model's ear; onsets are the audio's body. Used to
   repair lines STT never confirmed and to corroborate them in the proof. */
function vocalOnsets(mp3Path) {
  try {
    const buf = execFileSync("ffmpeg", ["-v", "error", "-i", mp3Path, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"], { maxBuffer: 96 * 1024 * 1024 });
    const hop = 160, frames = Math.floor(buf.length / (2 * hop));
    const e = new Float64Array(frames);
    for (let f = 0; f < frames; f++) {
      let s = 0;
      for (let i = 0; i < hop; i++) { const v = buf.readInt16LE((f * hop + i) * 2) / 32768; s += v * v; }
      e[f] = Math.sqrt(s / hop);
    }
    const sorted = Float64Array.prototype.slice.call(e).sort();
    const floor = sorted[Math.floor(frames * 0.4)] || 1e-6;
    const onsets = [];
    let cool = 0;
    for (let i = 1; i < frames; i++) {
      const t = (i * hop) / 8000;
      if (t < cool) continue;
      if (e[i] > floor * 2.2 && e[i] > e[i - 1] * 1.2) { onsets.push(t); cool = t + 0.45; }
    }
    return onsets;
  } catch { return []; }
}

const COVER_FALLBACKS = [
  { style: "cut-paper linocut, high contrast", palette: "ink black, bone white, one hot red", subject: "a hand reaching out of torn paper toward a small bright door" },
  { style: "risograph print, misregistered layers", palette: "fluorescent pink, teal, off-white", subject: "a crowd seen from above as flat repeating figures" },
  { style: "oil impasto, thick knife strokes", palette: "burnt sienna, midnight blue, gold leaf", subject: "a single lit window in a storm of brushwork" },
  { style: "cyanotype photogram", palette: "prussian blue, white", subject: "feathers and keys arranged on an invisible grid" },
  { style: "brutalist concert poster, hard edges", palette: "concrete grey, signal orange", subject: "a geometric monolith against a flat sky" },
  { style: "watercolor wash, wet edges", palette: "raw umber, pale celadon, rose madder", subject: "a bridge dissolving into rain" },
  { style: "ukiyo-e woodblock", palette: "indigo, paper cream, vermilion", subject: "a wave curling over a night ferry" },
  { style: "glitch print, datamosh smear", palette: "cyan, magenta, dead grey", subject: "a face broken into shifted scanline bands" },
];

async function makeCover(song, cancel, quiet=false) {
  const art = song.art || COVER_FALLBACKS[Math.floor(Math.random() * COVER_FALLBACKS.length)];
  const prompt =
    "Original album cover artwork, no text, no lettering, no words. " +
    `Technique: ${art.style || "painterly illustration"}. Palette: ${art.palette || "deep ocean dark with luminous aqua and coral"}. ` +
    `Subject: ${art.subject || "a glowing jellyfish above a sunken jukebox"}. ` +
    `Mood and material inspired by ${song.tags}. Full-bleed illustration only, with entirely blank surfaces. ` +
    "One clear focal subject, strong composition, finished gallery-quality " +
    "artwork. Avoid AI cliches: no centered glowing orb, no generic neon grid, " +
    "no lazy bokeh soup, no symmetrical wizard-of-oz layout.";
  for (const model of ["image", "image-fast"]) {
    try {
      const res = await gateway(CONFIG.gatewayBase + "/v1/images/generations", {
        signal: within(90000, cancel),
        method: "POST",
        headers: { Authorization: "Bearer " + CONFIG.apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ model, prompt, size: "1024x1024", n: 1 }),
      }, 90000);
      if (!res.ok) { if (quiet) await res.body?.cancel(); else console.error("[jam] cover", model, res.status, (await res.text()).slice(0, 120)); continue; }
      const d = await res.json();
      const b64 = d.data && d.data[0] && (d.data[0].b64_json || d.data[0].base64);
      if (b64) return Buffer.from(b64, "base64");
      if (!quiet) console.error("[jam] cover", model, "no b64 in response:", JSON.stringify(d).slice(0, 160));
    } catch (e) {
      if (cancel?.aborted) throw e;
      if (!quiet) console.error("[jam] cover", model, String(e.message || e).slice(0, 120));
    }
  }
  return null;
}

const {masterAudio} = require("./mastering");
async function postProcess(flacPath, quiet=false) {
  const mp3Path = path.join(path.dirname(flacPath), "audio.mp3");
  let duration = 0;
  let faded = false, source, mastering;
  try {
    source = await measure(flacPath);
    duration = source.duration;
    const fullRms = source.rms, tailRms = source.tail;
    faded = fullRms > 0.01 && tailRms > fullRms * 0.55;
    const fadeLen = Math.min(8, duration * 0.15);
    const fade = faded ? `afade=t=out:st=${(duration - fadeLen).toFixed(2)}:d=${fadeLen.toFixed(2)}` : "";
    mastering = await masterAudio(flacPath, mp3Path, fade);
  } catch (e) {
    if (!quiet) console.error("postProcess failed, keeping flac:", e.message || e);
    return { file: flacPath, ext: "flac", faded: false, duration, source };
  }
  return { file: mp3Path, ext: "mp3", faded, duration, source, mastering };
}

// ---------------------------------------------------------------- presence
// The station only runs its clock while somebody is tuned in. Optional
// stocking fills the fresh queue while the clock is held. A listener who returns within the grace window finds the shared
// clock where it would have been; after a longer absence the clock was frozen.
const hasListeners = (now = Date.now()) => now - lastSeen < CONFIG.idleGraceMs;
function holdIdleClock(now) {
  const idle = now - lastSeen - CONFIG.idleGraceMs;
  if (!lastSeen || idle <= 0) return;
  if (state.current) state.current.startedAt = Math.min(now, state.current.startedAt + idle);
  // the held time is spent: the next return must not count it twice
  lastSeen = now - CONFIG.idleGraceMs;
  state.lastSeen = lastSeen;
  saveState();
}
function markPresent(now = Date.now()) {
  holdIdleClock(now);
  lastSeen = now;
  if (now - (state.lastSeen || 0) > 10_000) { state.lastSeen = now; saveState(); }
}

// ---------------------------------------------------------------- archive reserve
// Finished songs live on the volume. The studio queue (state.queue) holds only
// fresh songs written for the station; the reserve is derived from the archive
// at read time, so it never counts toward generation and never blocks a retune.
function trackOnDisk(id) {
  const dir = recordDirectory(id);
  const metaPath = path.join(dir, "meta.json");
  if (!fs.existsSync(metaPath)) return null;
  try {
    const m = JSON.parse(fs.readFileSync(metaPath, "utf8"));
    if (!songArchive.onDisk(dir, m.file || "audio.mp3")) return null;
    return m;
  } catch { return null; }
}
let archiveCache = { at: 0, ids: [] };
function invalidateArchive() { archiveCache.at = 0; }
// newest metadata first; the playable check happens at pick time
function archiveIds(now = Date.now()) {
  if (now - archiveCache.at < 5000) return archiveCache.ids;
  const found = [];
  try {
    // A break also airs songs from the library. They count while history holds them,
    // so that afterwards the rotation is as large as before.
    for (const d of new Set([...fs.readdirSync(TRACKS_DIR), ...state.history.map(h => h.id)])) {
      try { found.push({ id: d, m: fs.statSync(path.join(recordDirectory(d), "meta.json")).mtimeMs }); }
      catch { /* no metadata: not a song */ }
    }
  } catch { /* volume not mounted yet */ }
  found.sort((x, y) => y.m - x.m);
  archiveCache = { at: now, ids: found.slice(0, CONFIG.archiveScan).map((f) => f.id) };
  return archiveCache.ids;
}
// Cache only musical metadata for the lifetime of the bounded archive scan.
// Always recheck the actual file before announcing or playing a reserve.
function reserveMeta(id) {
  const cache = archiveCache.music ??= new Map();
  if (!cache.has(id)) {
    const {directive, tuningAt, family, referenceFamily, tags, caption} = trackInfo(id) || {};
    cache.set(id, {directive, tuningAt, family, referenceFamily, tags, caption});
  }
  return cache.get(id);
}

function tuningProfile() {
  const tuning = state.directive;
  if (!tuning?.text) return null; // free play: no preference at all
  const profile = {
    at: tuning.at || null,
    text: String(tuning.text).toLowerCase().trim(),
    tagWords: metaWords(tuning.text),
    captionWords: metaWords(tuning.text),
    families: new Set(),
  };
  const sound = tuning.sound;
  for (const w of metaWords([sound?.essentials, sound?.tags, sound?.influences, sound?.emotionalAim])) {
    profile.tagWords.add(w);
    profile.captionWords.add(w);
  }
  // The recent same musical reading: current, queued fresh, then history.
  // Bounded: examine at most 8 ids, learn from at most 4 matches.
  const recent = [state.current?.id, ...state.queue,
    ...state.history.slice(0, 12).map((h) => h.id)].filter(Boolean);
  let learned = 0;
  for (const id of [...new Set(recent)].slice(0, 8)) {
    if (learned >= 4) break;
    const meta = reserveMeta(id);
    const sameReading = (profile.at && meta.tuningAt === profile.at) ||
      String(meta.directive || "").toLowerCase().trim() === profile.text;
    if (!sameReading) continue;
    learned++;
    for (const w of metaWords(meta.tags)) profile.tagWords.add(w);
    for (const w of metaWords(meta.caption)) profile.captionWords.add(w);
    if (meta.family) profile.families.add(meta.family);
    if (meta.referenceFamily) profile.families.add(meta.referenceFamily);
  }
  return profile;
}

// During a break nothing new arrives for hours, and the few best matches would come
// round again and again. So every public recording takes part, and one that aired
// lately waits until the others had their turn. Likes and the tuning still lead.
const REPEAT_MS = 3 * 3600_000;
function breakPicks(n, now = Date.now()) {
  const taken = new Set([state.current?.id, ...state.queue].filter(Boolean));
  const aired = new Map(Object.entries(state.lastAir || {}));
  for (const h of state.history) if (h.airedAt != null && !(aired.get(h.id) >= h.airedAt)) aired.set(h.id, h.airedAt);
  const songs = catalog.songs(), byId = new Map(songs.map(song => [song.id, song]));
  const profile = tuningProfile();
  const lately = id => aired.get(id) > now - REPEAT_MS;
  const ranked = songs.filter(song => !taken.has(song.id)).map(song => {
    const at = aired.get(song.id) ?? 0, late = lately(song.id) ? at : 0;
    return {song, at, late, votes: state.likes?.[song.id] >= 2 ? state.likes[song.id] : 0,
      score: profile && !late ? tuningScore(song, profile) : 0};
  }).sort((a,b) => a.late-b.late || (profile ? b.score-a.score || b.votes-a.votes : b.votes-a.votes) || a.at-b.at);
  const seen = new Set([...taken, ...[...aired.keys()].filter(lately)].map(id => metaSignature(byId.get(id))).filter(Boolean));
  const picks = [];
  let prior = byId.get(state.queue.at(-1) ?? state.current?.id);
  // Neighbours differ: never the same arrangement, and in free play not the same style.
  const follows = ({song, late}) => (late || !seen.has(metaSignature(song))) && !alike(song, prior) &&
    (profile || !song.family || song.family !== prior?.family);
  while (picks.length < n && ranked.length) {
    const at = Math.max(0, ranked.findIndex(follows));
    const [{song}] = ranked.splice(at, 1);
    if (!trackOnDisk(song.id)) continue;
    seen.add(metaSignature(song));
    picks.push(song.id);
    prior = song;
  }
  return picks;
}

// Stable sorts preserve newest-first disk order among never-aired ties.
function reservePicks(n) {
  if (n <= 0) return [];
  if (maintenance.away()) return breakPicks(n);
  const taken = new Set(state.queue);
  if (state.current) taken.add(state.current.id);
  const aired = new Map();
  for (const h of state.history) {
    if (h.airedAt != null && !(aired.get(h.id) >= h.airedAt)) aired.set(h.id, h.airedAt);
  }
  const candidates = archiveIds().filter(id => !taken.has(id));
  const profile = tuningProfile();
  const cooling = new Set(state.history.slice(0,6).map(h=>h.id));
  const ranked = candidates.map(id => {
    const at = aired.get(id) ?? 0;
    const votes = at && !cooling.has(id) && state.likes?.[id] >= 2 ? state.likes[id] : 0;
    const score = profile && !cooling.has(id) ? tuningScore(reserveMeta(id), profile) : 0;
    return {id, at, votes, score};
  }).sort((a,b) => b.votes-a.votes || b.score-a.score || a.at-b.at);

  const seen = new Set([...taken].map(id => metaSignature(reserveMeta(id))));
  const picks = [], deferred = [];
  for (const {id} of ranked) {
    const meta = trackOnDisk(id);
    if (!meta) continue;
    const signature = metaSignature(meta);
    if (signature && seen.has(signature)) {
      deferred.push(id);
      continue;
    }
    seen.add(signature);
    picks.push(id);
    if (picks.length === n) return picks;
  }
  // A duplicate arrangement beats a silent player.
  return picks.concat(deferred.slice(0, n-picks.length));
}

// ---------------------------------------------------------------- timeline
/**
 * The station is a jukebox, not a playlist: ONE timeline, and every listener
 * aligns to it. When the current song runs past its real duration it airs out
 * and the next song starts for everyone at the same instant: fresh studio music
 * first, then the least recently aired song in the archive. The same song loops
 * only when it is the only playable song on the volume.
 */
function dropUnplayableQueue() {
  let changed = false;
  while (state.queue.length && !trackOnDisk(state.queue[0])) { state.queue.shift(); changed = true; }
  return changed;
}
function nextUp() {
  if (state.queue.length) return { id: state.queue[0], reserve: false };
  const [id] = reservePicks(1);
  return id ? { id, reserve: true } : null;
}
function advanceTimeline(now = Date.now(), quiet = false, successor = null) {
  let changed = dropUnplayableQueue();
  if (state.current) {
    const meta = trackInfo(state.current.id);
    const dur = (meta && meta.durationSec) || CONFIG.songLenMin;
    if (now - state.current.startedAt >= dur * 1000) {
      if ((successor = nextUp())) {
        state.history.unshift({ id: state.current.id, airedAt: state.current.startedAt });
        state.current = null;
        changed = true;
        if (!quiet && meta) emit("air", `"${meta.title}" aired and passed into the archive`);
      } else {
        // nothing else is playable anywhere: hold the last track on loop so nobody ever meets silence
        state.current.firstAir = false;
        state.current.startedAt = now - ((now - state.current.startedAt) % (dur * 1000));
        if (!changed) saveState(); // Same song, new airing. No queue change or history trim.
      }
    }
  }
  if (!state.current) {
    const next = successor || nextUp();
    if (next) {
      if (!next.reserve) state.queue.shift();
      // Private plays don't count. A retune can archive a still-unheard master.
      const prior = state.history.filter(h => h.id === next.id);
      const heard = state.lastAir?.[next.id] != null || prior.some(h => h.airedAt != null);
      const firstAir = heard ? false : (!next.reserve || prior.some(h => h.savedBeforeAir)) ? true : null;
      state.current = { id: next.id, startedAt: now, firstAir };
      changed = true;
      if (!quiet) {
        const meta = trackInfo(next.id);
        emit("air", (next.reserve ? "From the archive: " : "On air now: ") + (meta ? `"${meta.title}"` : "a song"));
      }
    }
  }
  if (changed) {
    if (state.history.length > CONFIG.historyLimit) {
      // Replay the trimmed rows oldest first. Only a real broadcast can
      // replace an earlier date, even if a retune saved the same song later.
      const trimmed = state.history.splice(CONFIG.historyLimit);
      for (const { id, airedAt } of trimmed.toReversed()) {
        if (Number.isFinite(airedAt)) (state.lastAir ||= {})[id] = airedAt;
      }

      // Moving the media is independent of remembering a broadcast.
      const keep = new Set(state.queue);
      if (state.current) keep.add(state.current.id);
      const kept = state.history.map((h) => h.id);
      for (const old of new Set(trimmed.map((h) => h.id))) {
        if (keep.has(old) || kept.includes(old)) continue;
        // The library is on the same volume. Moving a song releases its
        // rotation slot without copying audio or breaking a saved replay.
        const src=path.join(TRACKS_DIR,old);
        if(!fs.existsSync(src))continue;
        try {
          fs.renameSync(src,path.join(CONFIG.dataDir,"library",old));
        } catch(e) { console.warn("[jam] retained in rotation directory", old, e.code); }
        invalidateArchive();
      }
    }
    saveState();
  }
  return changed;
}
setInterval(() => {
  // a current whose files vanished is as good as silence
  if (state.current && !trackOnDisk(state.current.id)) { state.current = null; saveState(); }
  if (!state.current) advanceTimeline();
}, 10000);

// ---------------------------------------------------------------- engine
// Only the engine reserves a recording slot. The writer may prepare one
// extra score, never audio. Retunes cancel both even between engine ticks.
let ahead = null;
const production = { activeMs:0, producedSec:0, completed:0, rejected:0, failed:0, lastIssue:null };
let measuredAt = Date.now();
setInterval(() => {
  const now = Date.now();
  // Include writing failures, backoff and all finishing work, count overlap once.
  if (generating || (ahead && !ahead.ready) || (queuePolicy.demand(CONFIG, hasListeners(now), state.queue.length) && idleMisses < IDLE_TRIES))
    production.activeMs += Math.max(0, now - measuredAt);
  measuredAt = now;
  if (!hasListeners(now) && ahead && !ahead.ready && !queuePolicy.demand(CONFIG, false, state.queue.length)) discardDraft();
}, 1000);

function discardDraft() {
  if (ahead?.attempt) journal.append("discarded",ahead.tuning,ahead.attempt,{reason:"retuned"});
  // During a break let the writer finish, so that the caller knows when it is free.
  if (!maintenance.away()) ahead?.controller.abort();
  ahead = null;
}

function failureInfo(error, stage) {
  const cause = error.cause instanceof ServiceFailure || error.cause?.name === "TimeoutError" ? error.cause : error;
  if (cause instanceof ServiceFailure) return {reason:cause.message, status:cause.status};
  if (error.message?.startsWith("Master failed audio check")) return {reason:"Recording failed the audio check."};
  if (error.message === "audio response too small") return {reason:"Recording service returned incomplete audio."};
  const task = stage === "writing" ? "Writing" : stage === "rendering" ? "Recording" : "Finishing";
  if (cause.name === "TimeoutError") return {reason:task + " timed out."};
  if (cause instanceof SyntaxError) return {reason:task + " returned an unreadable response."};
  return {reason:task + " did not complete."};
}

function reportIssue(error, stage) {
  if (error instanceof DraftRejected) {
    production.rejected++;
    production.lastIssue = "Lyrics needed more work. Trying a new draft.";
  } else {
    production.failed++;
    production.lastIssue = failureInfo(error, stage).reason;
  }
  return production.lastIssue;
}

async function draft(tuning, cancel, recording) {
  const targetLen = CONFIG.songLenMin + Math.round(Math.random() * (CONFIG.songLenMax - CONFIG.songLenMin));
  const attempt = crypto.randomBytes(8).toString("hex");
  journal.append("start",tuning,attempt);
  try {
    const shift=currentShift();
    const writer=writers.route(CONFIG,shift,gateway);
    const song = await writeSong(writer,tuning, targetLen, cancel, recording, attempt);
    if (song) {
      song.writerModel=writer.name;
      song.producerVersion=shift ? hostedVersion : studioVersion;
    }
    journal.append(song && !cancel.aborted ? "written" : "discarded", tuning, attempt,
      {title:song?.title,caption:song?.caption,direction:song?.route,
        previousAttempt:song?.previousAttempt, effect:song?.intent?.effect, premise:song?.intent?.premise,
        carry:song?.intent?.carry, change:song?.intent?.change, pitch:song?.intent?.pitch,
        arrangement:song?.chosenIdea?.arrangement, rhythm:song?.chosenIdea?.rhythm});
    return {song, targetLen, attempt};
  } catch(error) {
    const rejected = error instanceof DraftRejected;
    journal.append(cancel.aborted ? "discarded" : rejected ? "rejected" : "failed", tuning, attempt,
      {stage:"writing",...(rejected ? {reason:error.message} : failureInfo(error,"writing"))});
    throw error;
  }
}

function writeAhead(tuning, recording) {
  // The audio queue and the single text slot have separate budgets. Even
  // the take filling the last audio slot can give the writer a head start.
  if (leaving || ahead || tuning !== state.directive || !hasListeners()) return;
  const slot = { controller:new AbortController(), ready:false, tuning };
  const writing = maintenance.start("writing the next song", () => draft(tuning, slot.controller.signal, recording));
  if (!writing) return;
  ahead = slot;
  slot.result = writing.then(result => {
    if (slot !== ahead || !asked(tuning)) return null;
    slot.attempt = result.attempt;
    slot.ready = true;
    return result;
  }, error => {
    if (slot === ahead) {
      ahead = null;
      reportIssue(error,"writing");
      console.warn("[jam] next draft failed:", String(error.message).slice(0,300));
    }
    return null;
  });
}

async function generateTrack(cancel, tuning) {
  try {
    await recordTrack(cancel, tuning);
  } catch (error) {
    if (!cancel.aborted) {
      console.error("[jam] generation failed:", String(error.message || error).slice(0,300));
      throw Error(reportIssue(error,studio.stage), {cause:error});
    }
    throw error;
  }
}

async function recordTrack(cancel, tuning) {
  const slot = ahead;
  let prepared;
  if (slot && slot.tuning === tuning) {
    setStage("writing", "finishing the next draft");
    prepared = await slot.result;
    if (ahead === slot) ahead = null;
    if (cancel.aborted || !wanted(tuning)) return;
    if (!hasListeners() && !queuePolicy.demand(CONFIG, false, state.queue.length)) {
      if (prepared) journal.append("discarded",tuning,prepared.attempt,{reason:"idle"});
      return;
    }
  }
  const left = state.unfinished;
  const kept = left && left.at === (tuning.at ?? null) && left.text === tuning.text
    ? {song:left.song, targetLen:left.song.duration, attempt:left.attempt} : null;
  const {song,targetLen,attempt} = kept || prepared || await draft(tuning, cancel);
  if (!song || !wanted(tuning)) return;
  emit("write", song.note
    ? `Writing "${song.title}" (${Math.floor(targetLen / 60)}:${String(targetLen % 60).padStart(2, "0")}) — ${song.note}`
    : `Writing "${song.title}"`);

  // The admitted recording may finish if a listener arrives; otherwise
  // record only while idle stocking still needs a song.
  if (!hasListeners() && !queuePolicy.demand(CONFIG, false, state.queue.length)) return journal.append("discarded",tuning,attempt,{reason:"idle"});
  try {
    await finishTrack(tuning, song, attempt, cancel);
  } catch(error) {
    if (!leaving && state.unfinished?.attempt === attempt) {
      delete state.unfinished;
      saveState();
    }
    journal.append(leaving ? "interrupted" : cancel.aborted ? "discarded" : "failed",tuning,attempt,
      {stage:studio.stage,title:song.title,...failureInfo(error,studio.stage)});
    throw error;
  }
}

// An image service outage must not create an unbounded queue of artwork.
let pendingCovers = 0;
async function optionalCover(song, cancel) {
  if (pendingCovers >= 2) return null;
  pendingCovers++;
  try { return await makeCover(song, cancel); }
  catch { return null; }
  finally { pendingCovers--; }
}

function attachCover(id, attempt, bytes) {
  const meta = trackInfo(id);
  if (!bytes || !meta || meta.attempt !== attempt || meta.cover) return false;
  const dir = recordDirectory(id);
  const tmp = path.join(dir, "meta.cover.tmp");
  fs.writeFileSync(path.join(dir, "cover.png"), bytes, {flag:"wx"});
  fs.writeFileSync(tmp, JSON.stringify({...meta,cover:"cover.png"},null,1));
  fs.renameSync(tmp,path.join(dir,"meta.json"));
  invalidateArchive();
  return true;
}

// The durable ID remains the same across attempts to finish this draft. A
// completed directory may already exist if the writer died before saving its
// queue. A different process never reuses a half-written mastering directory.
function enqueueRecording(tuning, meta, faded) {
  const id = meta.id;
  if (!state.queue.includes(id) && state.current?.id !== id && !state.history.some(h => h.id === id)) {
    const earlier = other => other?.promised || other?.tuningAt === tuning.at;
    const next = asked(tuning) && tuning.at
      ? state.queue.findLastIndex(q => earlier(trackInfo(q))) + 1 : state.queue.length;
    state.queue.splice(next, 0, id);
    state.stats.written++;
    if (faded) state.stats.faded++;
    line.finished(tuning);
  }
  delete state.unfinished;
  saveState(); // the queue and the removal of the unfinished draft are one save
}

function recoverRecording() {
  const left = state.unfinished;
  if (!left) return;
  const tuning = [...state.owed, state.directive].find(t => (t.at ?? null) === left.at && t.text === left.text);
  const meta = trackInfo(left.id);
  if (meta?.attempt !== left.attempt || !trackOnDisk(left.id)) return;
  if (tuning) enqueueRecording(tuning, meta, left.faded);
  else { delete state.unfinished; saveState(); } // an already finished but replaced record remains in the archive
  invalidateArchive();
}

async function finishTrack(tuning, song, attempt, cancel) {
  if (leaving || cancel.aborted) return;
  const directive = tuning.text;
  const previous = state.unfinished;
  const id = previous?.attempt === attempt ? previous.id : crypto.randomBytes(8).toString("hex");
  state.unfinished = {at:tuning.at ?? null, text:tuning.text, song, attempt, id};
  emit("render", `Recording "${song.title}"`);
  const elapsed = {};
  async function timed(field, action) {
    const start = performance.now();
    try { return await action(); }
    finally { elapsed[field] = Math.round(performance.now() - start); }
  }
  const request = {
    model: CONFIG.musicModel, tags: song.caption, lyrics: song.lyrics,
    duration: recordingDuration(song.duration),
  };
  if (usesFlash(song.renderer)) {
    request.seed = previous?.attempt === attempt && Number.isInteger(previous.seed) ? previous.seed : crypto.randomBytes(4).readUInt32LE();
    state.unfinished.seed = request.seed;
    saveState();
  }
  const queuedAt = performance.now();
  if (recordingLane.busy) setStage("waiting", "waiting for the recorder");
  const art = maintenance.part("a cover", () => timed("coverMs", () => optionalCover(song, cancel)));
  let recordedSeconds;
  const recording = recordingLane.run(cancel, () => {
    setStage("rendering", `recording "${song.title}"`);
    elapsed.recorderWaitMs = Math.round(performance.now() - queuedAt);
    return timed("recordMs", () => renderSong(request, cancel));
  }, {programme:"live",ready:()=>state.queue.length,observe:set=>{recordedSeconds=set;}});
  writeAhead(tuning, {...song,attempt});
  const audio = await recording;
  // A late render cannot take the slot the listener just requested.
  if (leaving) return;
  if (!wanted(tuning) || cancel.aborted) {
    if (state.unfinished?.attempt === attempt) { delete state.unfinished; saveState(); }
    return journal.append("discarded",tuning,attempt,{reason:"retuned"});
  }

  const staging = path.join(CONFIG.dataDir, "recording");
  fs.mkdirSync(staging, {recursive:true});
  const dir = fs.mkdtempSync(path.join(staging, id + "-"));
  try {
    const flacPath = path.join(dir, "audio.flac");
    fs.writeFileSync(flacPath, audio.bytes);

    setStage("mastering", `mastering "${song.title}"`);
    const pp = await timed("masterMs", () => postProcess(flacPath));
    let master, masterPcm;
    try {
      master = await measure(pp.file, undefined, pcm => { masterPcm = pcm; });
      pp.duration = master.duration;
      recordedSeconds?.(master.duration);
      master.fileSha256 = await fileDigest(pp.file).catch(() => null);
      if (master.duration < 60 || master.rms < 0.002 || master.silence > 10)
        throw Error("Master failed audio check: " + JSON.stringify(master));
    } catch (error) {
      fs.rmSync(dir, {recursive:true, force:true});
      throw error;
    }
    if (pp.faded) {
      emit("fade", `Smoothed an abrupt ending on "${song.title}"`);
    }

    let timings = null;
    const timingStats = {failedWindows:0};
    if (pp.ext === "mp3" && !/^\[instrumental\]$/i.test(song.lyrics)) {
      setStage("transcribing", `timing the lyrics of "${song.title}"`);
      try {
        const segments = await timed("transcribeMs", () => transcribeTimings(pp.file, pp.duration, timingStats, song));
        timings = lyricTiming.timingFor(song, segments);
        emit("stt", timingStats.failedWindows === timingStats.windows ? "Lyric timing unavailable" : timings.some(line => line.measured)
          ? `Matched ${timings.filter(line => line.measured).length} of ${timings.length} lyric lines for "${song.title}"`
          : `No lyric matches for "${song.title}"`);
      } catch (e) {
        console.error("[jam] stt failed:", String(e.message || e).slice(0, 160));
        timingStats.failed = true;
        timings = alignLines(song.lyrics, []);
      }
    }

    if (leaving) return;
    if (!wanted(tuning) || cancel.aborted) {
      if (state.unfinished?.attempt === attempt) { delete state.unfinished; saveState(); }
      return journal.append("discarded",tuning,attempt,{reason:"retuned"});
    }
    const meta = {
      id,
      title: song.title,
      timingMethod: lyricTiming.method,
      caption: song.caption, family: song.family,
      studioVersion:song.producerVersion, writerModel:song.writerModel, vocalDirection:song.vocalDirection,
      lyricSketch:song.stanza && {model:song.stanza.model,status:song.stanza.status,matched:song.stanza.matched},
      attempt, route:song.route, vocalRole:song.vocalRole, reading:tuning.sound?.essentials,
      references:song.references,
      libraryTags:song.anchor?.tags, libraryCatalogGenre:song.anchor?.catalogGenre, timingStats,
      referenceFamily: song.referenceFamily,
      art: song.art, tuningAt: tuning.at, influence: song.influence,
      tags: song.tags,
      lyrics: song.lyrics,
      timings,
      note: song.note,
      directive: directive || null,
      ...(tuning.open && tuning.promised && {promised:true}),
      templates: song.templates.map((t) => ({ title: t.title, artist: t.artist, source: t.source })),
      file: path.basename(pp.file),
      cover: null,
      durationSec: Math.round(pp.duration || 0),
      createdAt: new Date().toISOString(),
    };
    fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta, null, 1));
    if (pp.file !== flacPath) fs.rmSync(flacPath, { force: true });

    const evidence = saveEvidence(dir, meta, song, request, master, song.writerModel, pp.faded,
      {source:pp.source, mastering:pp.mastering, reported:audio.reported});
    // Keep the completed master invisible until its files are all present.
    // If the owner dies after the rename, the next owner finishes the queue save.
    state.unfinished.faded = pp.faded;
    saveState();
    fs.renameSync(dir, path.join(TRACKS_DIR, id));
    scores.prepare(id, path.join(TRACKS_DIR, id, meta.file), masterPcm, master.pcmSha256);
    masterPcm = null;
    pulses.note(id);
    invalidateArchive();
    enqueueRecording(tuning, meta, pp.faded);
    const alignment = evidence?.observed.lyrics ?? lyricEvidence(meta);
    const measured = timings?.filter(l=>l.measured);
    journal.append("queued",tuning,attempt,{...elapsed,studioVersion:meta.studioVersion,trackId:id,title:song.title,
      durationSec:meta.durationSec,lyricsLines:alignment.writtenLines,alignment:alignment.status,
      matchedLines:alignment.matchedLines,instrumental:alignment.status === "instrumental-request",
      failedWindows:timingStats.failedWindows,reason:alignment.status === "failed" ? "transcription failed" : undefined,
      measuredSec:alignment.matchedLines == null ? undefined : Math.round(measured.reduce((n,l)=>n+l.end-l.start,0))});
    art.then(bytes => {
      const attached = attachCover(id,attempt,bytes);
      journal.append("art",tuning,attempt,{trackId:id,studioVersion:meta.studioVersion,
        coverMs:elapsed.coverMs,status:attached ? "ready" : "unavailable"});
    }).catch(()=>console.warn("[jam] could not attach cover",id));
    production.completed++;
    production.producedSec += meta.durationSec;
    production.lastIssue = null;
    emit("done", `"${song.title}" queued as #${state.queue.indexOf(id) + 1}`);
    console.log(`[jam] "${song.title}" ready (${state.queue.length} in queue)`);
  } finally {
    // This directory is unique even when the same draft is resumed. A killed
    // owner can leave one behind, but it is never mistaken for a finished song.
    fs.rmSync(dir, {recursive:true, force:true});
  }
}

let inFlight = 0;
let writingFor = null;
let generation = null;      // AbortController of the song being made
function rest() {
  lastError = production.lastIssue = null;
  setStage("resting", "finished songs play until the studio is back");
  if (state.directive.open) state.directive.promised = true;
}
// Whatever happens in here, such as a full disk, the engine goes on.
function noteFailure(tuning, error) {
  try {
    lastError = String(error.message || error).slice(0, 300);
    lastErrorAt = Date.now();
    setStage("retrying", lastError);
    const over = tuning && line.wants(tuning) && line.failed(tuning, error, error.cause instanceof DraftRejected);
    if (maintenance.away()) rest();
    if (over) emit("retune", `The studio couldn't make "${tuning.text}"`);
    else saveState();
  } catch (problem) { console.error("[jam] could not note a failed song:", String(problem.message || problem).slice(0, 300)); }
}
// With nobody there a studio that fails so often in a row waits for the next listener, instead of trying all night.
const IDLE_TRIES = 5; let idleMisses = 0;
async function engineLoop() {
  while (!leaving) {
    let backoff = 3000, tuning;
    try {
      // Reserve the slot across asynchronous writing, rendering and transcription.
      // Only fresh songs count: archive backfill must never starve generation.
      const listening = hasListeners();
      tuning = line.ready();
      if (listening) idleMisses = 0;
      const needsSong = queuePolicy.demand(CONFIG, listening, state.queue.length, inFlight, tuning) && (listening || idleMisses < IDLE_TRIES);
      if (!listening && !needsSong) {
        setStage("paused", queuePolicy.stockEnabled(CONFIG) && idleMisses < IDLE_TRIES ? "songs are ready for the next listener" : "no one is tuned in", lastSeen ? lastSeen + CONFIG.idleGraceMs : Date.now());
      } else if (generating || !needsSong) {
        if (!generating) setStage("idle", "the studio queue is full");
      } else if (maintenance.closed() || !tuning) {
        // A single failure keeps its own status until the next try.
        if (maintenance.away()) rest();
      } else {
        generating = true;
        writingFor = tuning;
        inFlight++;
        if (!listening) idleMisses++; // until it is finished
        generation = new AbortController();
        lastError = null;
        setStage("starting", listening ? "picking the next record" : "stocking songs for the next listener");
        const completed = production.completed;
        const {signal} = generation;
        try { await maintenance.start("a song", () => generateTrack(signal, tuning)); } finally { inFlight--; }
        if (production.completed > completed) backoff = idleMisses = 0;
      }
    } catch (e) {
      if (generation?.signal.aborted) {
        // the listener retuned: not a failure, start on the new request at once
        console.log(leaving ? "[jam] recording interrupted by release" : "[jam] dropped a song made for a request that was replaced");
      } else {
        noteFailure(tuning, e);
      }
    } finally {
      generating = false;
      generation = null;
    }
    if (backoff) await new Promise((r) => setTimeout(r, backoff));
  }
}

// ---------------------------------------------------------------- http
function recordDirectory(id) {
  const active = path.join(TRACKS_DIR,id);
  if(fs.existsSync(path.join(active,"meta.json")))return active;
  const saved=path.join(CONFIG.dataDir,"library",id);
  return fs.existsSync(path.join(saved,"meta.json")) ? saved : path.join(CONFIG.dataDir,"shared",id);
}

// Unlike the reserve, the one background pass includes the full public archive.
async function allPulseIds(signal) {
  const entries = new Map();
  for (const root of [TRACKS_DIR,path.join(CONFIG.dataDir,"library"),path.join(CONFIG.dataDir,"shared")]) {
    let dir;
    try {dir=await fs.promises.opendir(root);} catch(error) {if(error.code==="ENOENT")continue;throw error;}
    for await (const entry of dir) {
      signal.throwIfAborted();
      if(!entry.isDirectory()||!/^[a-f0-9]{16}$/.test(entry.name)||entries.has(entry.name))continue;
      try {entries.set(entry.name,(await fs.promises.stat(path.join(root,entry.name,"meta.json"))).mtimeMs);}
      catch(error) {if(error.code!=="ENOENT")throw error;}
    }
  }
  return [...entries].sort((a,b)=>b[1]-a[1]).map(([id])=>id);
}

function trackInfo(id) {
  try {
    return JSON.parse(fs.readFileSync(path.join(recordDirectory(id), "meta.json"), "utf8"));
  } catch { return null; }
}

// A private request never enters shared state, web research, hosted writer
// shifts, the public evidence journal, visual score cache, or archive.
async function privateTake({station, recent, dir, signal, stage, coverReady, stillWanted, acceptSound, programme, ready, shedArtwork}) {
  const writer = writers.route(CONFIG,undefined,gateway);
  const fast = (system,user) => chatJSONFast(writer,system,user,signal);
  const write = (system,user,n) => chatJSON(writer,system,user,n,signal);
  const seconds = CONFIG.songLenMin + Math.round(Math.random() * (CONFIG.songLenMax - CONFIG.songLenMin));
  const profile = rendererProfile(signal);
  const previous = recent.find(t => t.tuningAt === station.at && t.sound);
  stage("interpreting");
  const sound = station.sound || previous?.sound || await interpretPrivate(station.text,write,station.seed).catch(()=>null);
  signal.throwIfAborted();
  if (station.seed && !sound) throw new Error("Could not interpret the selected recordings");
  if (sound) acceptSound(sound);
  const plan = program([],recent,station.text,[],Math.random,{at:station.at,influence:0,sound,seed:station.seed});
  plan.renderer = await profile;
  if (usesFlash(plan.renderer)) plan.performanceSeconds = recordingDuration(seconds);
  stage("writing");
  const sketch = CONFIG.lyricSketch ? context=>writers.sketch(writer,context,signal) : undefined;
  const song = await compose(plan,station.text,recent,seconds,fast,write,write,undefined,{sketch});
  signal.throwIfAborted();
  const request = {model:CONFIG.musicModel,tags:song.caption,lyrics:song.lyrics,
    duration:recordingDuration(song.duration)};
  if (usesFlash(plan.renderer)) request.seed = crypto.randomBytes(4).readUInt32LE();
  stage("waiting");
  let recordedSeconds;
  const audio = await recordingLane.run(signal,()=>{
    if (!stillWanted()) return null;
    stage("recording");
    return renderSong(request,signal);
  }, {programme,ready,wanted:stillWanted,observe:set=>{recordedSeconds=set;}});
  signal.throwIfAborted();
  if (!audio) return null;
  stage("mastering");
  const flac = path.join(dir,"audio.flac");
  fs.writeFileSync(flac,audio.bytes,{mode:0o600});
  const pp = await postProcess(flac,true);
  if (pp.ext !== "mp3") throw Error("Private master unavailable");
  fs.unlinkSync(flac);
  const master = await measure(pp.file);
  recordedSeconds?.(master.duration);
  if (master.duration < 60 || master.rms < 0.002 || master.silence > 10)
    throw Error("Private master failed audio check");
  signal.throwIfAborted();
  // Artwork never holds a completed recording off air. Never recreate a
  // directory if the owner deletes the station while the image is in flight.
  if (!shedArtwork()) maintenance.part("a cover",()=>makeCover(song,AbortSignal.any([signal,AbortSignal.timeout(90000)]),true)).then(bytes=>{
    if (bytes && !signal.aborted) {
      fs.writeFileSync(path.join(dir,"cover.png"),bytes,{mode:0o600,flag:"wx"});
      coverReady();
    }
  }).catch(()=>{});
  return {title:song.title, lyrics:song.lyrics, duration:master.duration, cover:false,
    route:song.route, tuningAt:station.at, sound, family:song.family, caption:song.caption,
    intent:song.intent, studioVersion, writerModel:writer.name};
}

const app = express();
const openReplies = new Set();
app.use((req, res, next) => {
  if (leaving) return res.status(503).set("X-Jam-Handoff", "1").set("Cache-Control", "no-store").end();
  // The long-lived media and room streams reconnect; they must not prevent
  // the other replies from finishing. The reply is counted before any route.
  if (!/^\/(audio\/|api\/room$|api\/private\/[^/]+\/audio\/)/.test(req.path)) {
    res.asked = req.path; openReplies.add(res);
    res.once("close", () => openReplies.delete(res));
  }
  next();
});
let privateStations;
try {
  const ownerDir = path.resolve(CONFIG.dataDir, "owner");
  privateStations = require("./private-stations").createStations({
    dir: path.join(ownerDir,"stations"), lane:recordingLane,
    produce:async take=>{
      return maintenance.start("a personal song",()=>privateTake(take));
    },
    mayStart:()=>!leaving && !preflight && !maintenance.closed(), away:maintenance.away, outage:serviceDown,
    live:t=>lastSeen>0 && t-lastSeen<=45_000,
    publicTrack:id=>catalog.recording(id), library:(profile,wide)=>catalog.match(profile,wide),
    playable:track=>catalog.playable(track),
    maxBytes:Number(process.env.JAM_PRIVATE_GB ?? 10)*1024**3,
  });
  require("./private-access").installPrivate(app, ownerDir, privateStations, {score: require("./recording-score").personal});
} catch {
  console.error("[jam] Private station storage unavailable");
  app.use("/api/private",(_req,res)=>res.sendStatus(503));
}
require("./play-records").installPlayRecords(app, path.join(CONFIG.dataDir,"play"));
app.use(express.json());
const audience=require("./room").createRoom({app,dir:CONFIG.dataDir,current:()=>state.current,trackInfo});
const catalog=require("./catalog").installCatalog(app,CONFIG.dataDir,()=>state,trackInfo,recordDirectory,saveState,songArchive);
const tv = require("./tv").installTV(app);
maintenance.install(app);
scores.install(app,trackInfo,recordDirectory,songArchive.local);
require("./player-page").installPlayerPage(app);
app.get("/tv", (_req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
require("./moments").installMoments(app,CONFIG.dataDir,TRACKS_DIR,trackInfo,(id,file)=>songArchive.local(recordDirectory(id),file));
app.use(express.static(path.join(__dirname, "public")));
app.get("/vendor/three-160.min.js", (_req, res) => {
  res.sendFile(path.join(__dirname, "node_modules/three/build/three.min.js"), {maxAge:"1y", immutable:true});
});
app.get("/vendor/three-160.module.js", (_req, res) => {
  res.sendFile(path.join(__dirname, "node_modules/three/build/three.module.min.js"), {maxAge:"1y", immutable:true});
});
app.get("/cast", (_req, res) => res.sendFile(path.join(__dirname, "public", "cast.html")));

app.get("/healthz", (_req, res) => res.json({ ok: true }));

// What plays after the current song: fresh studio songs first, then archive
// backfill (reserve: true) up to the reserve target. Only songs whose audio is on disk count.
function upcomingProjection() {
  const fresh = state.queue.filter((id) => trackOnDisk(id) && trackInfo(id)).map((id) => ({ id, reserve: false }));
  const backfill = reservePicks(CONFIG.reserveTarget - fresh.length).map((id) => ({ id, reserve: true }));
  return [...fresh, ...backfill];
}
function studioReport(now, upcoming, shift) {
  const ready = upcoming.filter((u) => !u.reserve).length;
  const base = { stage: studio.stage, since: studio.since, detail: studio.detail };
  // the loop re-labels the studio every few seconds; a lapsed audience is visible sooner
  if (!generating && !hasListeners(now) && !queuePolicy.demand(CONFIG, false, ready)) {
    Object.assign(base, { stage: "paused", detail: queuePolicy.stockEnabled(CONFIG) ? "songs are ready for the next listener" : "no one is tuned in",
      since: studio.stage === "paused" ? studio.since : (lastSeen ? lastSeen + CONFIG.idleGraceMs : now) });
  }
  return {
    ...base, studioVersion:shift ? hostedVersion : studioVersion,
    production: {
      activeSec: Math.floor(production.activeMs / 1000), producedSec: production.producedSec,
      completed: production.completed, rejected: production.rejected, failed: production.failed,
      ratio: production.completed && production.activeMs ? production.producedSec * 1000 / production.activeMs : null,
      writingAhead: Boolean(ahead && !ahead.ready), draftReady: Boolean(ahead?.ready),
      lastIssue: production.lastIssue,
    },
    ready,                                   // fresh songs queued by the studio
    target: queuePolicy.targetFor(CONFIG, hasListeners(now)), // active or idle fresh-song threshold
    backfill: upcoming.length - ready,       // archive songs filling the reserve
    reserve: { ready: upcoming.length, target: CONFIG.reserveTarget },
    audience: hasListeners(now),
    away: maintenance.away(),                // a break: no new songs, and when it ends if that is known
    lastError, lastErrorAt,
  };
}

const room = require("./skip-votes").skipVotes();
app.post("/api/leave", (req,res) => {
  room.leave(req.body?.listener);
  audience.leave(req.body?.listener);
  res.sendStatus(204);
});
app.get("/api/state", (req, res) => {
  const listener=req.get("X-Jam-Listener");
  res.set("Cache-Control","private, no-store");
  if (req.query.preview !== "1") {
    audience.touch(listener,req.get("X-Jam-Country"));
    markPresent();
    advanceTimeline();
  }
  const now = Date.now();
  const upcoming = upcomingProjection();
  const cur = state.current ? Object.assign(trackInfo(state.current.id) || {}, {
    startedAt: state.current.startedAt,
    firstAir: state.current.firstAir ?? null,
    elapsedSec: (now - state.current.startedAt) / 1000,
    worlds: songWorlds.of(state.current.id), // which other worlds suit it (song-worlds.js)
  }) : null;
  const shift=currentShift();
  res.json({
    serverNow: now,
    room: room.snapshot(state.current, req.get("X-Jam-Listener"), req.query.preview !== "1"),
    station: {
      name: "Jellyfish Jam",
      musicModel: CONFIG.musicModel,
      llmModel: shift ? writers.model : CONFIG.llmModel,
      hostedUntil: shift?.end,
      reasoningEffort: shift ? null : CONFIG.reasoningEffort || null,
      songLengths: [CONFIG.songLenMin, CONFIG.songLenMax],
      queueTarget: CONFIG.queueTarget,
      songsReady: state.queue.length,   // fresh studio songs only; see studio and queue[].reserve
      generating,
      lastError,
      stats: state.stats,
      songArchive: songArchive.status(),
      tasteSummary: {
        playlists: taste.playlists.length,
        indexedSongs: styleIndex.songs.length,
        styleBuckets: Object.keys(styleIndex.buckets).length,
      },
    },
    directive: {...state.directive, who: undefined},
    requests: line.report(),
    retuneStatus: {
      text: state.directive.text || "",
      by: state.directive.by || "",
      at: state.directive.at || null,
      shaping: generating && writingFor === state.directive,
      interpreting:
        generating && writingFor === state.directive &&
        ["pending", "interpreting"].includes(state.directive.soundStatus),
      interpretationFailed: state.directive.soundStatus === "fallback",
      ready: state.queue.some(id => trackInfo(id)?.tuningAt === state.directive.at),
    },
    current: cur,
    likes: state.likes,
    myLikes: catalog.mine(listener),
    audience: audience.report(cur?.id,req.query.preview==="1"?null:listener),
    listeners: listeners.map((l) => ({ name: l.name, songCount: l.songs.length, addedAt: l.addedAt })),
    queue: upcoming.map(({ id, reserve }) => ({ ...trackInfo(id), reserve, encore:reserve && state.likes[id]>=2 && state.history.some(h=>h.id===id && h.airedAt) })),
    studio: studioReport(now, upcoming, shift),
    history: state.history.filter((h,i,all)=>all.findIndex(other=>other.id===h.id)===i).slice(0, 24).map((h) =>
      Object.assign(trackInfo(h.id) || {}, { airedAt: h.airedAt })).filter((t) => t.id),
    events: state.events.slice(-30),
  });
});

app.post("/api/listeners", (req, res) => {
  const name = String(req.body.name || "").trim().slice(0, 40);
  const input = String(req.body.input || "").trim().slice(0, 400);
  if (!name || !input) return res.status(400).json({ error: "name and input required" });
  if (emailInput.test(input)) return res.status(400).json({error:"Use a public Spotify profile or playlist link. Email addresses cannot identify a public profile."});
  ingestListener(name, input).then(count=>res.json({accepted:true,count}))
    .catch(()=>res.status(422).json({error:"No tracks imported. Try a public playlist link or paste artist – song pairs separated by commas."}));
});

// quick taste redirect: one artist name or one song title, resolved against
// the open iTunes catalog, shelved, and pointed at as the station's lens at once.
// If the catalog does not answer, the raw words become the directive anyway —
// the interaction must never feel broken.
app.post("/api/taste-quick", async (req, res) => {
  const q = String((req.body && req.body.q) || "").trim().slice(0, 120);
  if (!q) return res.status(400).json({ ok: false, msg: "name an artist or a song first" });
  const who = whoAsks(req), no = line.refusal(q, who);
  if (no) return res.status(503).json({ ok: false, full: true, error: no });
  // one OR a few artists/songs: "A, B and C" resolves each term separately
  const terms = [...new Set(q.split(/\s*,\s*|\s+and\s+/i).map((t) => t.trim()).filter(Boolean))].slice(0, 4);
  const norm = (x) => String(x || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const relevant = (term, x) => {
    const t = norm(term), a = norm(x.artistName), tr = norm(x.trackName);
    if (!t || (!a && !tr)) return -1;
    if (a === t) return 100;                       // artist-exact: strongest
    if (tr === t) return 90;                       // song-exact
    if (a.includes(t) || (t.length > 2 && t.includes(a))) return 80;
    if (tr.includes(t) || (t.length > 2 && t.includes(tr))) return 70;
    const toks = t.split(" ").filter((w) => w.length > 2);
    if (toks.length && toks.every((w) => (a + " " + tr).includes(w))) return 50;
    return -1; // catalog noise for an unknown term must not shelf as a hit
  };
  // never block on the catalog longer than ~4s total
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 4000);
  let answered = 0;
  const perTerm = await Promise.all(terms.map(async (term) => {
    try {
      const d = JSON.parse(await fetchText(
        `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=25`, ctl.signal));
      answered++;
      return (Array.isArray(d.results) ? d.results : [])
        .map((x) => ({ x, score: relevant(term, x) })).filter((r) => r.score >= 0)
        .sort((m, n) => n.score - m.score).map((r) => r.x);
    } catch { return []; } // timeout / catalog down: term stays unresolved
  }));
  clearTimeout(timer);
  const resolvedTerms = terms.filter((_, i) => perTerm[i].length);
  const unresolvedTerms = terms.filter((_, i) => !perTerm[i].length);
  const catalogAnswered = answered === terms.length;
  const partial = unresolvedTerms.length > 0 && resolvedTerms.length > 0;
  // union round-robin so every resolved term is represented; cap shelf ~12
  const seen = new Set(), picked = [];
  for (let round = 0; picked.length < 12; round++) {
    let added = false;
    for (const list of perTerm) {
      const x = list[round];
      if (!x) continue;
      const key = norm(x.artistName) + "|" + norm(x.trackName);
      if (seen.has(key)) continue;
      seen.add(key); picked.push(x); added = true;
      if (picked.length >= 12) break;
    }
    if (!added) break;
  }
  const genre = String((picked[0] && picked[0].primaryGenreName) || "").toLowerCase();
  let shelf = null;
  if (picked.length) {
    shelf = q.slice(0, 40); // shelf under the listener's original words
    listeners = listeners.filter((l) => l.name.toLowerCase() !== shelf.toLowerCase());
    const songs = picked.map((x) => ({
      title: String(x.trackName || "").slice(0, 90),
      artist: String(x.artistName || "").slice(0, 60),
      tags: x.primaryGenreName ? [String(x.primaryGenreName).toLowerCase()] : [],
    })).filter((x) => x.title);
    listeners.push({ name: shelf, source: "quick", songs, addedAt: Date.now() });
    saveListeners();
    emit("listener", `${shelf}'s taste is on the shelf — ${songs.length} songs indexed` +
      (partial ? ` (catalog didn't resolve: ${unresolvedTerms.join(", ")})` : ""));
  }
  const directive = shelf ? `mix in ${q}'s taste` : q;
  retune(directive, String(req.body.by || "").slice(0, 40), req.body.influence, who);
  emit("retune", shelf
    ? `Station retuned to ${shelf}'s sound` + (line.waiting()[0] === state.directive && !maintenance.away() ? " — the next song already leans that way" : "") +
      (partial ? ` (partial: catalog didn't resolve ${unresolvedTerms.join(", ")}; those words ride along in the directive)` : "")
    : `Station retuned: "${q}" — the catalog didn't answer${catalogAnswered ? " with a match" : ""}, so your words are the lens`);
  res.json({ ok: true, shelf, songs: picked.length, genre, fallback: !shelf,
    partial, catalogAnswered, terms, resolvedTerms, unresolvedTerms, directive, at:state.directive.at });
});

function retune(text, by, influence, who) {
  const resting = Boolean(maintenance.away());
  if (!line.ask({text, by, who, influence: text && [0, 35, 60, 90].includes(influence) ? influence : 35}, resting)) return saveState();
  journal.append("tuned",state.directive);
  // Make room immediately. Keep the nearest fallback on deck, and preserve
  // the displaced track for replay just like a skip before airtime.
  // During a break, or behind others, no song for this request is coming to take that
  // place yet. A song somebody was promised never leaves the queue unheard.
  // Songs stocked for the old tuning go too: they stay in the archive, and the station
  // does not fall back to the old sound after one song of the new one.
  while (!resting && !state.owed.length && state.queue.length >= CONFIG.queueTarget) {
    const last = state.queue.findLastIndex(q => !trackInfo(q)?.promised);
    if (last < Math.min(1, CONFIG.queueTarget - 1)) break;
    state.history.unshift({id: state.queue.splice(last, 1)[0], airedAt: null, savedBeforeAir:true});
  }
  if (ahead && !asked(ahead.tuning)) discardDraft();
  production.lastIssue = null;
  lastError = null;
  if (!wanted(writingFor)) generation?.abort();   // do not finish a song for a request that was just replaced
  saveState();
}

// Which waiting requests are one listener's. Kept as a hash, and never sent to the page.
const whoAsks = req => crypto.createHash("sha256").update("line " + (req.get("X-Jam-Listener") || "")).digest("hex").slice(0, 16);

app.post("/api/retune", (req, res) => {
  const text = req.body.reset === true ? "" : String(req.body.text || "").trim().slice(0, 300);
  const by = String(req.body.by || "").trim().slice(0, 40);
  if (!text && req.body.reset !== true) return res.status(400).json({ error: "empty directive" });
  const who = whoAsks(req), no = line.refusal(text, who);
  if (no) return res.status(503).json({ full: true, error: no });
  retune(text, by, req.body.influence, who);
  emit("retune", !text ? "Back to free play" : `Station retuned${by ? ` by ${by}` : ""}: "${text}"`);
  res.json({ directive: {...state.directive, who: undefined} });
});

app.post("/api/skip", (req, res) => {
  const now = Date.now();
  // A live return will shift a frozen song's start. A tap for its old
  // start cannot bring the station back or spend the time it was idle.
  if (!state.current || (lastSeen && now > lastSeen + CONFIG.idleGraceMs))
    return res.json({ skipped: false, stale: true });

  const { id, startedAt } = state.current;
  advanceTimeline(now);
  // Catch-up can start another song or loop this one in place.
  if (state.current?.id !== id || state.current.startedAt !== startedAt)
    return res.json({ skipped: false, stale: true });

  const successor = nextUp(); // Choose before the skipped song becomes eligible again.
  const result = room.vote(state.current, req.body || {}, Boolean(successor), () => markPresent(now));
  if (!result.skipped) {
    if (result.stale && !successor) result.reason = "nothing else to play";
    return res.json(result);
  }
  const t = trackInfo(id);
  state.history.unshift({ id, airedAt: startedAt });
  state.current = null;
  emit("skip", t ? `Listeners voted to skip "${t.title}"` : "Listeners voted to skip");
  advanceTimeline(now, false, successor);
  res.json({ skipped: true });
});

/* Proof the lyrics are timed correctly: cut each timed window out of the
   real audio, transcribe JUST that window with an independent STT pass, and
   require the sung words back. Per-line overlap is returned so a human can
   re-judge. The alignment the station ships is one model's opinion; this is
   the audio answering for itself. */
app.get("/api/verify-lyrics", async (req, res) => {
  const id = String(req.query.id || "");
  if (!/^[a-f0-9]{16}$/.test(id)) return res.status(400).json({ ok: false, msg: "id" });
  const meta = trackInfo(id);
  if (!meta || !Array.isArray(meta.timings) || !meta.timings.length) return res.status(404).json({ ok: false, msg: "no timed track" });
  const src = await songArchive.local(recordDirectory(id), meta.file).catch(() => null);
  if (!src) return res.status(404).json({ ok: false, msg: "no audio" });
  const lines = meta.timings.filter((l) => l.measured && l.start != null && l.end != null && l.end > l.start);
  if (!lines.length) return res.status(404).json({ok:false,msg:"no matched lyric lines"});
  const check = maintenance.start("checking lyrics", async () => {
  const onsets = vocalOnsets(src);
  const results = [];
  for (const l of lines) {
    const dur = Math.min(12, l.end - l.start + 0.4);
    const tmp = path.join(TRACKS_DIR, id, `v${Math.round(l.start * 10)}.wav`);
    try {
      await run("ffmpeg", ["-y", "-v", "error", "-ss", String(Math.max(0, l.start - 0.2)), "-t", String(dur), "-i", src, "-ac", "1", "-ar", "16000", tmp]);
      const fd = new FormData();
      fd.append("file", new Blob([fs.readFileSync(tmp)], { type: "audio/wav" }), "w.wav");
      fd.append("model", "stt-diarize");
      fd.append("response_format", "diarized_json");
      const r = await gateway(CONFIG.gatewayBase + "/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: "Bearer " + CONFIG.apiKey },
        body: fd,
      });
      if (!r.ok) throw new Error(`stt ${r.status}`);
      const d = await r.json();
      const got = normWords((d.segments || []).map((s) => s.text).join(" ")).join(" ");
      const lw = normWords(l.text);
      const gs = new Set(got.split(" ").filter(Boolean));
      const hit = lw.filter((w) => gs.has(w)).length;
      const onsetNear = onsets.some((o) => Math.abs(o - l.start) <= 1.0);
      results.push({ text: l.text, start: l.start, overlap: lw.length ? +(hit / lw.length).toFixed(2) : 0, onsetNear, got });
    } catch (e) {
      results.push({ text: l.text, start: l.start, overlap: 0, got: `ERR ${e.message}` });
    } finally { try { fs.rmSync(tmp); } catch { /* tmp cleanup best-effort */ } }
  }
  return results;
  });
  if (!check) return res.status(503).json({ ok: false, msg: "The studio is taking a break" });
  const results = await check;
  const sttMatched = results.filter((r) => r.overlap >= 0.5).length;
  const onsetMatched = results.filter((r) => r.onsetNear).length;
  const matched = sttMatched; // A nearby beat alone cannot confirm the lyric.
  res.json({ ok: true, id, title: meta.title, lines: results.length, matched, sttMatched, onsetMatched, ratio: +(matched / results.length).toFixed(2), results });
});

// Only one historical recording at a time. Never replace a measured line.
let repairing = false;
async function retime(id) {
  if (repairing) return {ok:false,msg:"Already repairing a song"};
  const original=trackInfo(id);
  if (!original?.lyrics || /^\[instrumental\]$/i.test(original.lyrics.trim())) return {ok:false,msg:"No lyrics"};
  repairing=true;
  try {
    const file=await songArchive.local(recordDirectory(id),original.file || "audio.mp3").catch(()=>null);
    if (!file) return {ok:false,msg:"No audio"};
    const stats={};
    const segments=await maintenance.start("timing lyrics",()=>transcribeTimings(file,original.durationSec,stats,original));
    if (!segments) return {ok:false,msg:"The studio is taking a break"};
    // Library rotation and artwork may have changed the record during recognition.
    const meta=trackInfo(id);
    if (!meta || meta.lyrics!==original.lyrics || meta.file!==original.file) return {ok:false,msg:"Song changed"};
    const next=lyricTiming.repair(meta.timings,lyricTiming.timingFor(meta,segments));
    const before=meta.timings?.filter(l=>l.measured).length || 0;
    const matched=next.filter(l=>l.measured).length;
    if (matched<=before) return {ok:false,msg:"No additional matches. Existing timings kept.",before,stats};
    const wasLines=meta.timings?.length || 0;
    meta.repairStats={...stats,before,added:matched-before,previousMethod:meta.timingMethod};
    meta.timings=next;
    meta.timingMethod=lyricTiming.method;
    const dest=path.join(recordDirectory(id),"meta.json");
    fs.writeFileSync(dest+".retiming",JSON.stringify(meta));
    fs.renameSync(dest+".retiming",dest);
    return {ok:true,id,lines:next.length,wasLines,before,matched,stats,lastEnd:next.findLast(l=>l.measured).end};
  } finally { repairing=false; }
}
app.post("/api/realign", async (req,res) => {
  const id=String(req.body?.id || "");
  if (!/^[a-f0-9]{16}$/.test(id)) return res.status(400).json({ok:false,msg:"id"});
  if (!trackInfo(id)) return res.status(404).json({ok:false,msg:"no meta"});
  try { res.json(await retime(id)); }
  catch { res.status(503).json({ok:false,msg:"Could not repair lyrics"}); }
});

app.use("/audio", (_req,res,next)=>{
  res.set("Access-Control-Allow-Origin","*");
  res.set("Access-Control-Allow-Headers","Range, Content-Type");
  res.set("Access-Control-Expose-Headers","Content-Length, Content-Range, Accept-Ranges");
  if(_req.method==="OPTIONS")return res.sendStatus(204);
  next();
});
app.get("/audio/:id", async (req, res) => {
  const id = req.params.id;
  if (!/^[a-f0-9]{16}$/.test(id)) return res.status(400).end();
  const meta = trackInfo(id);
  if (!meta) return res.status(404).end();
  if (req.query.replay !== "1" && state.current?.id === id) markPresent();
  let song;
  try { song = await songArchive.open(recordDirectory(id),meta.file); }
  catch (error) {
    if (error.code === "ENOENT") return res.status(404).end();
    return res.set("Retry-After","15").set("Cache-Control","no-store").status(503).end();
  }
  res.setHeader("Content-Type", meta.file.endsWith(".mp3") ? "audio/mpeg" : "audio/flac");
  res.setHeader("Cache-Control", "no-store");
  if (song.file) return res.sendFile(song.file);
  // The rest of the song is still on its way from storage.
  const {size} = song, ranges = req.range(size);
  res.setHeader("Accept-Ranges", "bytes");
  if (ranges === -1) return res.status(416).set("Content-Range", `bytes */${size}`).end();
  const one = Array.isArray(ranges) && ranges.type === "bytes" && ranges.length === 1 ? ranges[0] : null;
  const {start, end} = one || {start:0, end:size - 1};
  if (one) res.status(206).set("Content-Range", `bytes ${start}-${end}/${size}`);
  res.set("Content-Length", String(end - start + 1));
  if (req.method === "HEAD") return res.end();
  pipeline(song.read(start, end), res, () => {}); // a failure cuts the reply short, and the player asks again
});

app.get("/cover/:id", (req, res) => {
  const id = req.params.id;
  if (!/^[a-f0-9]{16}$/.test(id)) return res.status(400).end();
  const meta = trackInfo(id);
  const file = meta && meta.cover ? path.join(recordDirectory(id),meta.cover) : null;
  if (!file || !fs.existsSync(file)) return res.redirect("/icon-512.png");
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.sendFile(file);
});

// ---------------------------------------------------------------- start
fs.mkdirSync(TRACKS_DIR, { recursive: true });
fs.mkdirSync(path.join(CONFIG.dataDir,"library"), {recursive:true});

if (!CONFIG.apiKey) {
  console.error("[jam] WARNING: AZIZAM_API_KEY not set — generation will fail.");
}

loadState();
if (Date.now() - (state.lastSeen || 0) < 60_000) room.expect(state.present);
recoverRecording();
holdIdleClock(Date.now());              // downtime with nobody tuned in does not eat the song
advanceTimeline();                      // catch up after downtime; a dry tank fills from the archive

/* tracks transcribed before the chunk-retry fix still carry lyric lines that
   stop well before the song does; re-time the recent ones at boot */
async function retimingSweep() {
  const ids = [];
  if (state.current) ids.push(state.current.id);
  for (const q of state.queue) ids.push(q);
  /* newest first, bounded so old tracks cannot starve the live writer: history is unshifted, so slice(-6) was
     re-timing the six OLDEST tracks while the truncated ones stayed truncated */
  for (const h of state.history.slice(0, 6)) ids.push(h.id);
  for (const id of [...new Set(ids)]) {
    try {
      const dir = path.join(TRACKS_DIR, id);
      const metaPath = path.join(dir, "meta.json");
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
      const mp3 = path.join(dir, meta.file || "audio.mp3");
      if (!meta.lyrics || /^\[instrumental\]$/i.test(meta.lyrics) || !fs.existsSync(mp3)) continue;
      const last = (meta.timings || []).reduce((m, t) => Math.max(m, t.end || 0), 0);
      if (["window-v1",lyricTiming.method].includes(meta.timingMethod) || last > (meta.durationSec || 0) * 0.6) continue;
      console.log(`[jam] retiming ${id}: lyrics end at ${last}s of ${meta.durationSec}s`);
      await retime(id);
    } catch (e) { console.error(`[jam] retiming ${id} failed: ${e.message}`); }
  }
}
if (!preflight) retimingSweep();

// idle freeze: with nobody tuned in the timeline holds, so the tank stays
// full for the next listener instead of airing out into an empty room
setInterval(() => { if (hasListeners()) advanceTimeline(); }, 1000);

// Only the holder of the front's kernel lock starts this socket server.
const listeningSocket = process.env.JAM_SOCKET;
if (listeningSocket) fs.rmSync(listeningSocket, {force:true});
const server = app.listen(listeningSocket || CONFIG.port, () => {
  console.log(`[jam] Jellyfish Jam listening on ${listeningSocket ? "socket" : ":" + server.address().port}`);
  if (preflight) return;
  console.log(`[jam] taste: ${styleIndex.songs.length} indexed songs, ${Object.keys(styleIndex.buckets).length} style buckets`);
  pulses.note(state.current?.id);
  pulses.start();
  songWorlds.start();
  songArchive.start();
  engineLoop();
});

// Keep the lock while replies finish and the last whole state and room moments
// are saved. The front keeps accepting connections so another front can take over.
async function drain() {
  if (leaving) return;
  leaving = true;
  // Stop new socket accepts; requests already accepted but not dispatched
  // receive the middleware handoff response rather than starting a route.
  server.close();
  ahead?.controller.abort();
  generation?.abort();
  tv.stop();
  const began = Date.now(), until = began + 12_000, say = what => console.log(`[jam] stopping: ${what} after ${Date.now() - began} ms`);
  say(`${openReplies.size} replies open (${[...openReplies].slice(0, 5).map(res => res.asked.split("/").slice(0, 3).join("/")).join(" ")}), ${processing.size} programs at work`);
  await new Promise(done => setTimeout(done, 100));
  while (openReplies.size && Date.now() < until) await new Promise(done => setTimeout(done, 20));
  say(`${openReplies.size} replies left`);
  ending = true;
  privateStations?.close();
  // A master subprocess must not keep writing a file when the lock is freed.
  await Promise.all([...processing].map(child => new Promise(done => {
    child.once("close", done);
    child.kill("SIGKILL");
  })));
  say("programs ended");
  try { audience.flush(); if (lastSeen) state.lastSeen = lastSeen; state.present = room.snapshot(state.current).listeners; saveState(); say("saved"); }
  catch (error) { console.error("[jam] could not save at shutdown:", error.message); process.exit(1); }
  process.exit(0);
}
if (listeningSocket) {
  process.on("SIGTERM", drain);
  process.on("SIGINT", drain);
  if (process.send) process.on("disconnect", drain);
}
