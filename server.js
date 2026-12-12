/**
 * Vivid Radio — an always-on AI radio station.
 *
 * Continuously generates songs with the Azizam gateway:
 *   1. Picks a style bucket from the listener's indexed taste
 *      (data/style-index.json, built from their YouTube likes/playlists).
 *   2. Asks the gateway LLM to write a new song whose STRUCTURE mirrors a
 *      template song the listener likes (verse/chorus shape, energy).
 *   3. Renders it with the ACE music model (ace-music-v1-flash).
 *   4. Post-processes with ffmpeg: detects abrupt truncations (a common
 *      ACE failure mode) and applies a smooth fade-out, then encodes MP3.
 *
 * A background engine keeps a queue of ready tracks; the web UI plays
 * them back-to-back like a real station.
 */
const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");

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
  historyLimit: 50,
};

const TRACKS_DIR = path.join(CONFIG.dataDir, "tracks");
const STATE_FILE = path.join(CONFIG.dataDir, "state.json");

// ---------------------------------------------------------------- state
// queue: track ids ready to play. history: track ids already aired.
let state = { queue: [], history: [] };
let generating = false;
let lastError = null;

function loadState() {
  try {
    state = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    if (!Array.isArray(state.queue)) state.queue = [];
    if (!Array.isArray(state.history)) state.history = [];
  } catch { /* first run */ }
}
function saveState() {
  fs.mkdirSync(CONFIG.dataDir, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 1));
}

// ---------------------------------------------------------------- taste
const taste = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "taste.json"), "utf8"));
const styleIndex = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "style-index.json"), "utf8"));

// Tags that describe energy/vocals rather than a real style; de-prioritize
// them as bucket seeds so the station explores actual genres.
const GENERIC_TAGS = new Set([
  "male vocals", "female vocals", "high energy", "low energy",
  "mid tempo", "mid-tempo", "slow tempo", "fast tempo", "vocal",
]);

function pickTemplate() {
  // Weight buckets toward specific styles: score = size / sqrt(size),
  // generic tags get a 0.15x penalty.
  const candidates = [];
  for (const [tag, idxs] of Object.entries(styleIndex.buckets)) {
    if (idxs.length < 2) continue;
    let score = Math.sqrt(idxs.length);
    if (GENERIC_TAGS.has(tag)) score *= 0.15;
    for (let i = 0; i < Math.ceil(score); i++) candidates.push({ tag, idxs });
  }
  if (!candidates.length) {
    const all = styleIndex.songs.map((_, i) => i);
    return { tag: "anything", song: styleIndex.songs[randomInt(all.length)] };
  }
  const { idxs } = candidates[randomInt(candidates.length)];
  const song = styleIndex.songs[idxs[randomInt(idxs.length)]];
  return { tag: song.tags.join(", "), song };
}

function randomInt(n) { return Math.floor(Math.random() * n); }

// ---------------------------------------------------------------- gateway
async function chatJSON(system, user, maxTokens = 2000) {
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

async function writeSong(template) {
  const instrumental = template.tags.some((t) => t.includes("instrumental"));
  const system =
    "You are the house songwriter for an AI radio station. You write complete " +
    "original songs that borrow the STRUCTURE of a template song: same kind of " +
    "verse/chorus arc, similar energy and length, but entirely new words, a new " +
    "title, and a fresh theme. Lyrics must include section tags like [Verse], " +
    "[Chorus], [Bridge], [Outro]. Write lyrics for a song of about " +
    Math.round(CONFIG.songSeconds / 60) + " minutes: roughly 90-140 words total. " +
    "End with an [Outro] section of two short repeating lines that suit a " +
    "fade-out. Style tags must be lowercase ACE-Step descriptors: genre, mood, " +
    "instruments, tempo, vocal style — max 7, no artist names. " +
    "Respond with JSON only: {\"title\": string, \"tags\": string[], \"lyrics\": string}.";
  const user =
    `Template song: "${template.title}" by ${template.artist}\n` +
    `Its style tags: ${template.tags.join(", ")}\n` +
    `It came from the listener's playlist "${template.source}".\n\n` +
    (instrumental
      ? "The template is instrumental. Write an instrumental piece: lyrics exactly \"[Instrumental]\", and tags describing the instrumentation and mood (include \"instrumental\")."
      : "Write a new song in the same style family. You may shift the mood slightly (e.g. warmer or darker) and change the subject, but keep the genre, instrumentation palette and energy of the template. Add \"clean fade out ending\" to the tags.");
  const song = await chatJSON(system, user);
  if (!song.title || !Array.isArray(song.tags) || !song.lyrics) {
    throw new Error("LLM song incomplete: " + JSON.stringify(song).slice(0, 200));
  }
  return {
    title: String(song.title).slice(0, 80),
    tags: song.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 7).join(", "),
    lyrics: String(song.lyrics),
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

async function rmsOf(file, fromSec = null, toSec = null) {
  const args = ["-v", "error"];
  if (fromSec !== null) args.push("-ss", String(fromSec));
  if (toSec !== null) args.push("-t", String(toSec - fromSec));
  args.push("-i", file, "-ac", "1", "-ar", "8000", "-f", "f32le", "-");
  const { execFileSync } = require("child_process");
  const buf = execFileSync("ffmpeg", args, { maxBuffer: 64 * 1024 * 1024 });
  let sum = 0;
  const n = buf.length / 4;
  for (let i = 0; i < n; i++) sum += buf.readFloatLE(i * 4) ** 2;
  return Math.sqrt(sum / Math.max(1, n));
}

/**
 * ACE often truncates songs abruptly. Detect a hard ending (tail energy
 * close to overall energy) and re-encode with a smooth fade-out.
 * Returns the final mp3 path plus a note about what happened.
 */
async function postProcess(flacPath, id) {
  const mp3Path = path.join(TRACKS_DIR, id, "audio.mp3");
  let duration = 0;
  let faded = false;
  try {
    duration = await probeDuration(flacPath);
    const fullRms = await rmsOf(flacPath);
    const tailStart = Math.max(0, duration - 6);
    const tailRms = await rmsOf(flacPath, tailStart, duration);
    // If the last 6s are still loud relative to the whole song, it was cut off.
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

// ---------------------------------------------------------------- engine
async function generateTrack() {
  const picked = pickTemplate();
  console.log(`[radio] writing song inspired by "${picked.song.title}" — ${picked.song.artist} (${picked.song.source})`);
  const song = await writeSong(picked.song);
  console.log(`[radio] "${song.title}" | ${song.tags}`);

  const audio = await renderSong(song);
  console.log(`[radio] rendered "${song.title}" (${(audio.length / 1e6).toFixed(1)} MB), post-processing...`);

  const id = crypto.randomBytes(8).toString("hex");
  const dir = path.join(TRACKS_DIR, id);
  fs.mkdirSync(dir, { recursive: true });
  const flacPath = path.join(dir, "audio.flac");
  fs.writeFileSync(flacPath, audio);

  const pp = await postProcess(flacPath, id);
  if (pp.faded) console.log(`[radio] applied fade-out to "${song.title}" (abrupt ending detected)`);

  const meta = {
    id,
    title: song.title,
    tags: song.tags,
    lyrics: song.lyrics,
    template: { title: picked.song.title, artist: picked.song.artist, source: picked.song.source },
    file: path.basename(pp.file),
    durationSec: Math.round(pp.duration || 0),
    createdAt: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta, null, 1));
  fs.rmSync(flacPath, { force: true }); // keep the repo-sized image lean

  state.queue.push(id);
  saveState();
  console.log(`[radio] "${song.title}" ready (${state.queue.length} in queue)`);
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
      console.error("[radio] generation failed:", lastError);
      await new Promise((r) => setTimeout(r, 15000)); // back off, keep station alive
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
  res.json({
    station: {
      name: "Vivid Radio",
      musicModel: CONFIG.musicModel,
      llmModel: CONFIG.llmModel,
      songSeconds: CONFIG.songSeconds,
      queueTarget: CONFIG.queueTarget,
      songsReady: state.queue.length,
      generating,
      lastError,
      tasteSummary: {
        playlists: taste.playlists.length,
        indexedSongs: styleIndex.songs.length,
        styleBuckets: Object.keys(styleIndex.buckets).length,
      },
    },
    queue: state.queue.map(trackInfo).filter(Boolean),
    history: state.history.slice(-20).reverse().map(trackInfo).filter(Boolean),
  });
});

app.post("/api/skip", (_req, res) => {
  const id = state.queue.shift();
  if (id) {
    state.history.push(id);
    if (state.history.length > CONFIG.historyLimit) {
      for (const old of state.history.slice(0, state.history.length - CONFIG.historyLimit)) {
        fs.rmSync(path.join(TRACKS_DIR, old), { recursive: true, force: true });
      }
      state.history = state.history.slice(-CONFIG.historyLimit);
    }
    saveState();
  }
  res.json({ skipped: id || null });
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
  console.error("[radio] WARNING: AZIZAM_API_KEY not set — generation will fail.");
}

app.listen(CONFIG.port, () => {
  console.log(`[radio] Vivid Radio listening on :${CONFIG.port}`);
  console.log(`[radio] taste: ${styleIndex.songs.length} indexed songs, ${Object.keys(styleIndex.buckets).length} style buckets`);
  engineLoop();
});