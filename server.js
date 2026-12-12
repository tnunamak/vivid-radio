/**
 * Jellyfish Jam — an always-on, globally shared AI radio station.
 *
 * One stream, one jukebox: every listener hears the same song at the same
 * moment. Any listener can retune the station with a free-form directive;
 * the station then writes the version of that request that its owner (Tim)
 * would like the most, anchored in his indexed YouTube taste.
 *
 * Per song, in ONE prompt to the gateway LLM:
 *   - a diverse TEMPLATE SET sampled from Tim's library (with style tags),
 *   - SEED WORDS sampled from his playlists,
 *   - the current directive,
 * and the LLM blends them into a brand-new song (title, ACE tags, lyrics).
 * The gateway's ACE model renders it; ffmpeg post-processing detects ACE's
 * abrupt truncations and applies a smooth fade-out.
 */
const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFile, execFileSync } = require("child_process");

// ---------------------------------------------------------------- config
const CONFIG = {
  port: parseInt(process.env.PORT || "3000", 10),
  dataDir: process.env.DATA_DIR || path.join(__dirname, "runtime"),
  gatewayBase: process.env.AZIZAM_BASE || "https://ai.vivid.fish",
  apiKey: process.env.AZIZAM_API_KEY || "",
  musicModel: process.env.MUSIC_MODEL || "ace-music-v1-flash",
  llmModel: process.env.LLM_MODEL || "fast",
  reasoningEffort: process.env.REASONING_EFFORT || "",
  songSeconds: Math.min(600, Math.max(30, parseInt(process.env.SONG_SECONDS || "120", 10))),
  queueTarget: Math.max(1, parseInt(process.env.QUEUE_TARGET || "2", 10)),
  historyLimit: 60,
  eventLimit: 80,
};

const TRACKS_DIR = path.join(CONFIG.dataDir, "tracks");
const STATE_FILE = path.join(CONFIG.dataDir, "state.json");

// ---------------------------------------------------------------- state
let state = {
  directive: { text: "", by: "", at: null },
  queue: [], history: [], events: [],
  current: null,               // {id, startedAt} — the ONE live timeline
  likes: {},                   // trackId -> count
  stats: { written: 0, faded: 0, startedAt: Date.now() },
};
let generating = false;
let lastError = null;

function loadState() {
  try {
    const s = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    state.directive = s.directive || state.directive;
    state.queue = Array.isArray(s.queue) ? s.queue : [];
    state.history = (Array.isArray(s.history) ? s.history : []).map((h) =>
      typeof h === "string" ? { id: h, airedAt: null } : h);
    state.events = Array.isArray(s.events) ? s.events : [];
    state.current = s.current && s.current.id ? s.current : null;
    state.likes = s.likes && typeof s.likes === "object" ? s.likes : {};
    state.stats = Object.assign({ written: 0, faded: 0, startedAt: Date.now() }, s.stats);
  } catch { /* first run */ }
}
function saveState() {
  fs.mkdirSync(CONFIG.dataDir, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 1));
}
function emit(kind, text) {
  state.events.push({ t: Date.now(), kind, text });
  if (state.events.length > CONFIG.eventLimit) {
    state.events = state.events.slice(-CONFIG.eventLimit);
  }
  saveState();
}

// ---------------------------------------------------------------- taste
const taste = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "taste.json"), "utf8"));
const styleIndex = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "style-index.json"), "utf8"));

const GENERIC_TAGS = new Set([
  "male vocals", "female vocals", "high energy", "low energy",
  "mid tempo", "mid-tempo", "slow tempo", "fast tempo", "vocal",
]);
const STOPWORDS = new Set(("the a an of in on at to for and or with from by is are be this that it its " +
  "your my our their his her you i we they what when where how why all any some more most other " +
  "official video audio lyrics version mix edit feat featuring official").split(" "));

// Word bank: words that actually occur in Tim's library titles and playlist
// names. High-frequency ones are his "successful" words; we mix both.
const wordFreq = new Map();
function addWords(text) {
  for (const w of String(text).toLowerCase().replace(/[^a-zà-ÿ' -]/g, " ").split(/[\s-]+/)) {
    if (w.length >= 4 && w.length <= 18 && !STOPWORDS.has(w)) {
      wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
    }
  }
}
for (const p of taste.playlists) {
  addWords(p.title);
  for (const s of p.songs) { addWords(s.title); }
}
for (const s of taste.likedSongs) addWords(s.title);
const HOT_WORDS = [...wordFreq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map((e) => e[0]);
const ALL_WORDS = [...wordFreq.keys()];

function sampleSeedWords(n = 8) {
  const out = new Set();
  // a couple of his most-used words, then random ones
  for (let i = 0; i < 2 && HOT_WORDS.length; i++) out.add(HOT_WORDS[randomInt(HOT_WORDS.length)]);
  while (out.size < n && ALL_WORDS.length) out.add(ALL_WORDS[randomInt(ALL_WORDS.length)]);
  return [...out];
}

function randomInt(n) { return Math.floor(Math.random() * n); }
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Build the template set for one song: keyword-matched songs from the
 * directive (if any) plus random songs from distinct style buckets, so the
 * LLM always has a diverse, taste-anchored palette to blend.
 */
function pickTemplateSet(directive) {
  const tokens = String(directive || "").toLowerCase()
    .replace(/[^a-zà-ÿ' ]/g, " ").split(/\s+/)
    .filter((t) => t.length >= 4 && !STOPWORDS.has(t));
  const matched = [];
  if (tokens.length) {
    styleIndex.songs.forEach((s, i) => {
      const hay = (s.title + " " + s.artist + " " + s.tags.join(" ") + " " + s.source).toLowerCase();
      const hits = tokens.filter((t) => hay.includes(t)).length;
      if (hits) matched.push({ i, hits });
    });
    matched.sort((a, b) => b.hits - a.hits);
  }
  const chosen = new Set();
  for (const m of shuffle(matched).slice(0, 4)) chosen.add(m.i);

  // fill with one song per distinct bucket, diversity first
  const buckets = Object.entries(styleIndex.buckets)
    .filter(([, idxs]) => idxs.length >= 2)
    .sort(() => Math.random() - 0.5);
  for (const [, idxs] of buckets) {
    if (chosen.size >= 9) break;
    const i = idxs[randomInt(idxs.length)];
    chosen.add(i);
  }
  while (chosen.size < 9) chosen.add(randomInt(styleIndex.songs.length));
  return [...chosen].map((i) => styleIndex.songs[i]);
}

// ---------------------------------------------------------------- gateway
async function chatJSON(system, user, maxTokens = 2500) {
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
  const res = await fetch(CONFIG.gatewayBase + "/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: "Bearer " + CONFIG.apiKey, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`chat ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const d = await res.json();
  const text = d.choices[0].message.content;
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("no JSON object in LLM response");
  return JSON.parse(m[0]);
}

const SYSTEM =
  "You are the resident songwriter and DJ of Jellyfish Jam, an always-on radio " +
  "station with one shared stream: whatever you write next is what every " +
  "listener hears. Every song you write is a NEW song grown from Tim's private " +
  "music library — never a cover, never pasted from a template.\n\n" +
  "Tim's taste is diverse and the station is anchored in it. When there is no " +
  "directive, write freely from the templates. When there IS a directive, the " +
  "directive is a lens: you must produce the version of what the listener " +
  "asked for that TIM would like the most. If the request sits outside Tim's " +
  "library, find the nearest template the request resembles and lean on it " +
  "hard — the finished song must still sound like it grew from Tim's shelves, " +
  "even when the listener asked for something alien.\n\n" +
  "Respond with JSON only, no prose:\n" +
  '{"title": string, "tags": string[], "lyrics": string, "note": string}\n' +
  '- tags: at most 7 lowercase ACE-Step descriptors (genre, mood, instruments, ' +
  "tempo, vocal style). If the piece is instrumental, include \"instrumental\" " +
  "and set lyrics to exactly \"[Instrumental]\".\n" +
  "- lyrics: section-tagged ([Verse], [Chorus], [Bridge], [Outro]), roughly " +
  "90-140 words for a two-to-three minute song, ending with an [Outro] of two " +
  "short repeating lines that suit a fade-out.\n" +
  "- note: one short line for the station feed explaining your choice, e.g. " +
  "\"djent tribute to Polyphia shaped by the heavy request\".";

function writeSongPrompt(directive, templates, seedWords) {
  const lines = templates.map((t, i) =>
    `${i + 1}. "${t.title}" — ${t.artist} [${t.tags.join(", ")}] (from "${t.source}")`);
  return [
    `STATION DIRECTIVE: ${directive ? `"${directive}"` : "none — free-play from the library"}`,
    "",
    "TEMPLATE SET from Tim's library. Pick what fits the directive, blend two " +
    "or three if that serves it, and invent entirely new words:",
    ...lines,
    "",
    `SEED WORDS sampled from Tim's playlists (weave in at most a couple, subtly, only if they help): ${seedWords.join(", ")}`,
    "",
    "Write the next song for the stream.",
  ].join("\n");
}

async function writeSong(directive) {
  const templates = pickTemplateSet(directive);
  const seedWords = sampleSeedWords(8);
  const song = await chatJSON(SYSTEM, writeSongPrompt(directive, templates, seedWords));
  if (!song.title || !Array.isArray(song.tags) || !song.lyrics) {
    throw new Error("LLM song incomplete: " + JSON.stringify(song).slice(0, 200));
  }
  return {
    title: String(song.title).slice(0, 80),
    tags: song.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 7).join(", "),
    lyrics: String(song.lyrics),
    note: String(song.note || "").slice(0, 160),
    templates,
  };
}

async function renderSong(song) {
  const res = await fetch(CONFIG.gatewayBase + "/v1/audio/generate", {
    method: "POST",
    headers: { Authorization: "Bearer " + CONFIG.apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: CONFIG.musicModel,
      tags: song.tags,
      lyrics: song.lyrics,
      duration: CONFIG.songSeconds,
    }),
  });
  if (!res.ok) throw new Error(`audio ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 10000) throw new Error("audio response too small");
  return buf;
}

// ---------------------------------------------------------------- ffmpeg
function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) =>
      err ? reject(Object.assign(err, { stderr: String(stderr).slice(-500) })) : resolve(stdout));
  });
}

async function probeDuration(file) {
  const out = await run("ffprobe", [
    "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file,
  ]);
  return parseFloat(String(out).trim());
}

function rmsOf(file, fromSec = null, toSec = null) {
  const args = ["-v", "error"];
  if (fromSec !== null) args.push("-ss", String(fromSec));
  if (toSec !== null) args.push("-t", String(toSec - fromSec));
  args.push("-i", file, "-ac", "1", "-ar", "8000", "-f", "f32le", "-");
  const buf = execFileSync("ffmpeg", args, { maxBuffer: 64 * 1024 * 1024 });
  let sum = 0;
  const n = buf.length / 4;
  for (let i = 0; i < n; i++) sum += buf.readFloatLE(i * 4) ** 2;
  return Math.sqrt(sum / Math.max(1, n));
}

/**
 * ACE often truncates songs abruptly. Detect a hard ending (tail energy
 * close to overall energy) and re-encode with a smooth fade-out.
 */
async function postProcess(flacPath, id) {
  const mp3Path = path.join(TRACKS_DIR, id, "audio.mp3");
  let duration = 0;
  let faded = false;
  try {
    duration = await probeDuration(flacPath);
    const fullRms = rmsOf(flacPath);
    const tailStart = Math.max(0, duration - 6);
    const tailRms = rmsOf(flacPath, tailStart, duration);
    if (fullRms > 0.01 && tailRms > fullRms * 0.55) {
      const fadeLen = Math.min(8, duration * 0.15);
      await run("ffmpeg", [
        "-y", "-v", "error", "-i", flacPath,
        "-af", `afade=t=out:st=${(duration - fadeLen).toFixed(2)}:d=${fadeLen.toFixed(2)}`,
        "-codec:a", "libmp3lame", "-b:a", "160k", mp3Path,
      ]);
      faded = true;
    } else {
      await run("ffmpeg", ["-y", "-v", "error", "-i", flacPath,
        "-codec:a", "libmp3lame", "-b:a", "160k", mp3Path]);
    }
  } catch (e) {
    console.error("postProcess failed, keeping flac:", e.message || e);
    return { file: flacPath, ext: "flac", faded: false, duration };
  }
  return { file: mp3Path, ext: "mp3", faded, duration };
}

// ---------------------------------------------------------------- timeline
/**
 * The station is a jukebox, not a playlist: ONE timeline, and every listener
 * aligns to it. When the current song runs past its real duration it airs out
 * and the next queued song starts for everyone at the same instant.
 */
function advanceTimeline(now = Date.now(), quiet = false) {
  let changed = false;
  if (state.current) {
    const meta = trackInfo(state.current.id);
    const dur = (meta && meta.durationSec) || CONFIG.songSeconds;
    if (now - state.current.startedAt >= dur * 1000) {
      state.history.unshift({ id: state.current.id, airedAt: state.current.startedAt });
      state.current = null;
      changed = true;
      if (!quiet && meta) emit("air", `"${meta.title}" aired and passed into the archive`);
    }
  }
  if (!state.current && state.queue.length) {
    const id = state.queue.shift();
    state.current = { id, startedAt: now };
    changed = true;
    if (!quiet) {
      const meta = trackInfo(id);
      emit("air", meta ? `On air now: "${meta.title}"` : "On air now");
    }
  }
  if (changed) {
    if (state.history.length > CONFIG.historyLimit) {
      for (const old of state.history.slice(CONFIG.historyLimit).map((h) => h.id)) {
        fs.rmSync(path.join(TRACKS_DIR, old), { recursive: true, force: true });
      }
      state.history = state.history.slice(0, CONFIG.historyLimit);
    }
    saveState();
  }
  return changed;
}

// ---------------------------------------------------------------- engine
async function generateTrack() {
  const directive = state.directive.text;
  const song = await writeSong(directive);
  emit("write", song.note
    ? `Writing "${song.title}" — ${song.note}`
    : `Writing "${song.title}"`);

  emit("render", `Teaching ACE to play "${song.title}"`);
  const audio = await renderSong(song);

  const id = crypto.randomBytes(8).toString("hex");
  const dir = path.join(TRACKS_DIR, id);
  fs.mkdirSync(dir, { recursive: true });
  const flacPath = path.join(dir, "audio.flac");
  fs.writeFileSync(flacPath, audio);

  const pp = await postProcess(flacPath, id);
  state.stats.written += 1;
  if (pp.faded) {
    state.stats.faded += 1;
    emit("fade", `Smoothed an abrupt ending on "${song.title}"`);
  }

  const meta = {
    id,
    title: song.title,
    tags: song.tags,
    lyrics: song.lyrics,
    note: song.note,
    directive: directive || null,
    templates: song.templates.map((t) => ({ title: t.title, artist: t.artist, source: t.source })),
    file: path.basename(pp.file),
    durationSec: Math.round(pp.duration || 0),
    createdAt: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta, null, 1));
  fs.rmSync(flacPath, { force: true });

  state.queue.push(id);
  emit("done", `"${song.title}" queued as #${state.queue.length}`);
  console.log(`[jam] "${song.title}" ready (${state.queue.length} in queue)`);
}

async function engineLoop() {
  while (true) {
    try {
      if (!generating && state.queue.length < CONFIG.queueTarget) {
        generating = true;
        lastError = null;
        await generateTrack();
      }
    } catch (e) {
      lastError = String(e.message || e).slice(0, 300);
      console.error("[jam] generation failed:", lastError);
      await new Promise((r) => setTimeout(r, 15000));
    } finally {
      generating = false;
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}

// ---------------------------------------------------------------- http
function trackInfo(id) {
  try {
    return JSON.parse(fs.readFileSync(path.join(TRACKS_DIR, id, "meta.json"), "utf8"));
  } catch { return null; }
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/healthz", (_req, res) => res.json({ ok: true }));

app.get("/api/state", (_req, res) => {
  advanceTimeline();
  const cur = state.current ? Object.assign(trackInfo(state.current.id) || {}, {
    startedAt: state.current.startedAt,
    elapsedSec: (Date.now() - state.current.startedAt) / 1000,
  }) : null;
  res.json({
    serverNow: Date.now(),
    station: {
      name: "Jellyfish Jam",
      musicModel: CONFIG.musicModel,
      llmModel: CONFIG.llmModel,
      reasoningEffort: CONFIG.reasoningEffort || null,
      songSeconds: CONFIG.songSeconds,
      queueTarget: CONFIG.queueTarget,
      songsReady: state.queue.length,
      generating,
      lastError,
      stats: state.stats,
      tasteSummary: {
        playlists: taste.playlists.length,
        indexedSongs: styleIndex.songs.length,
        styleBuckets: Object.keys(styleIndex.buckets).length,
      },
    },
    directive: state.directive,
    current: cur,
    likes: state.likes,
    queue: state.queue.map(trackInfo).filter(Boolean),
    history: state.history.slice(0, 24).map((h) =>
      Object.assign(trackInfo(h.id) || {}, { airedAt: h.airedAt })).filter((t) => t.id),
    events: state.events.slice(-30),
  });
});

app.post("/api/likes", (req, res) => {
  const id = String(req.body.id || "");
  if (!trackInfo(id)) return res.status(404).json({ error: "unknown track" });
  state.likes[id] = (state.likes[id] || 0) + 1;
  const by = String(req.body.by || "").trim().slice(0, 40);
  const t = trackInfo(id);
  emit("like", `Someone${by ? ` (${by})` : ""} liked "${t.title}" — ${state.likes[id]} total`);
  res.json({ likes: state.likes[id] });
});

app.post("/api/retune", (req, res) => {
  const text = String(req.body.text || "").trim().slice(0, 300);
  const by = String(req.body.by || "").trim().slice(0, 40);
  if (!text) return res.status(400).json({ error: "empty directive" });
  state.directive = { text, by, at: Date.now() };
  saveState();
  emit("retune", `Station retuned${by ? ` by ${by}` : ""}: "${text}"`);
  res.json({ directive: state.directive });
});

app.post("/api/skip", (_req, res) => {
  // skip the live track if there is one, else the head of the queue
  if (state.current) {
    const t = trackInfo(state.current.id);
    state.history.unshift({ id: state.current.id, airedAt: state.current.startedAt });
    state.current = null;
    emit("skip", t ? `"${t.title}" skipped for everyone` : "Track skipped");
  } else {
    const id = state.queue.shift();
    if (id) {
      const t = trackInfo(id);
      state.history.unshift({ id, airedAt: null });
      emit("skip", t ? `"${t.title}" skipped` : "Track skipped");
    }
  }
  advanceTimeline();
  res.json({ skipped: true });
});

app.get("/audio/:id", (req, res) => {
  const id = req.params.id;
  if (!/^[a-f0-9]{16}$/.test(id)) return res.status(400).end();
  const meta = trackInfo(id);
  if (!meta) return res.status(404).end();
  const file = path.join(TRACKS_DIR, id, meta.file);
  res.setHeader("Content-Type", meta.file.endsWith(".mp3") ? "audio/mpeg" : "audio/flac");
  res.setHeader("Cache-Control", "no-store");
  res.sendFile(file);
});

// ---------------------------------------------------------------- start
loadState();
fs.mkdirSync(TRACKS_DIR, { recursive: true });

if (!CONFIG.apiKey) {
  console.error("[jam] WARNING: AZIZAM_API_KEY not set — generation will fail.");
}

loadState();
advanceTimeline();                      // catch up after downtime: radio never waits
setInterval(() => advanceTimeline(), 1000);

app.listen(CONFIG.port, () => {
  console.log(`[jam] Jellyfish Jam listening on :${CONFIG.port}`);
  console.log(`[jam] taste: ${styleIndex.songs.length} indexed songs, ${Object.keys(styleIndex.buckets).length} style buckets`);
  engineLoop();
});