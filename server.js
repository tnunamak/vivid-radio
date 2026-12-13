/**
 * Jellyfish Jam — an always-on, globally shared AI radio station.
 *
 * One stream, one jukebox: every listener hears the same song at the same
 * moment. Any listener can retune the station with a free-form directive;
 * listeners choose how strongly the station collection shapes each request.
 *
 * The director programs each record against recent airplay and queued songs.
 */
const { interpret, program, compose } = require("./director");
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
  musicModel: process.env.MUSIC_MODEL || "music",
  llmModel: process.env.LLM_MODEL || "default",
  reasoningEffort: process.env.REASONING_EFFORT || "",
  // real songs have real lengths: every track is 2:30-4:00, varied like radio
  songLenMin: 150, songLenMax: 240,
  // The original renderer generates "up to" a duration and truncates mid-phrase at the cap, so
  // ask for headroom beyond the written lyrics and let the outro land.
  endingHeadroom: 25,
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

// ---------------------------------------------------------------- listeners
// Anyone can paste a playlist link (YouTube/Spotify) or a list of songs.
// We extract real tracks, then run them through the same style-understanding
// pass so their taste becomes a template source the station can mix in.
const LISTENERS_FILE = path.join(CONFIG.dataDir, "listeners.json");
let listeners = [];
try { listeners = JSON.parse(fs.readFileSync(LISTENERS_FILE, "utf8")); } catch { /* first run */ }
function saveListeners() {
  fs.mkdirSync(CONFIG.dataDir, { recursive: true });
  fs.writeFileSync(LISTENERS_FILE, JSON.stringify(listeners, null, 1));
}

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

async function spotifyPlaylistTitles(url) {
  const html = await fetchText(url);
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>(.+?)<\/script>/s);
  if (!m) return [];
  const out = [];
  walk(JSON.parse(m[1]), (n) => {
    if (n && (n.__typename === "Track" || n.type === "track" || (typeof n.uri === "string" && n.uri.startsWith("spotify:track")))) {
      const title = n.name || n.title;
      if (title) {
        const artist = (n.artists || []).map((a) => a.name).filter(Boolean).join(", ") || "";
        out.push(artist ? `${artist} — ${title}` : title);
      }
    }
  });
  return out.slice(0, 80);
}

async function extractTitles(input) {
  const text = String(input || "");
  // a bare Spotify username: scrape their public profile for playlists
  if (/^[\w.@-]{2,40}$/.test(text) && !/^\d+$/.test(text)) {
    try {
      const html = await fetchText("https://open.spotify.com/user/" + text.replace(/^@/, ""));
      const links = [...new Set((html.match(/playlist\/[A-Za-z0-9]{22}/g) || []))].slice(0, 3);
      const titles = [];
      for (const l of links) {
        const t = await spotifyPlaylistTitles("https://open.spotify.com/playlist/" + l.slice(9));
        titles.push(...t);
        if (titles.length >= 80) break;
      }
      if (titles.length) return titles.slice(0, 80);
    } catch { /* fall through to free text */ }
  }
  if (/youtube\.com|youtu\.be/.test(text)) {
    const html = await fetchText(text);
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
  if (/open\.spotify\.com/.test(text)) {
    const out = await spotifyPlaylistTitles(text);
    if (out.length) return out;
  }
  // free text: one song/artist per line, or comma separated
  return text.split(/[\n,;]+/).map((s) => s.trim()).filter((s) => s.length > 2).slice(0, 80);
}

async function chatJSONFast(system, user) {
  const res = await fetch(CONFIG.gatewayBase + "/v1/chat/completions", {
    signal: AbortSignal.timeout(90000),
    method: "POST",
    headers: { Authorization: "Bearer " + CONFIG.apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "fast",
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      stream: false,
    }),
  });
  if (!res.ok) throw new Error(`chat ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const d = await res.json();
  const m = d.choices[0].message.content.match(/\{[\s\S]*\}/) || d.choices[0].message.content.match(/\[[\s\S]*\]/);
  if (!m) throw new Error("no JSON in fast response");
  return JSON.parse(m[0]);
}

const STYLE_SYSTEM =
  "You tag songs for a music AI. Given lines of songs, return JSON array of " +
  '{"title": string, "artist": string, "tags": [3-6 lowercase music style descriptors]} ' +
  "(genre, mood, instruments, tempo, vocals). Split 'Artist - Title' lines. " +
  "If a line names one artist with many songs, tag each generically. JSON only.";

async function ingestListener(name, input) {
  const titles = await extractTitles(input);
  if (!titles.length) throw new Error("no tracks found in that input");
  emit("listener", `Indexing ${name}'s taste — ${titles.length} tracks`);
  const songs = [];
  for (let i = 0; i < titles.length; i += 40) {
    const batch = titles.slice(i, i + 40);
    let tagged;
    try {
      tagged = await chatJSONFast(STYLE_SYSTEM, batch.map((t, j) => `${j + 1}. ${t}`).join("\n"));
    } catch {
      tagged = batch.map((t) => ({ title: t, artist: "", tags: [] }));
    }
    if (!Array.isArray(tagged)) tagged = [tagged];
    for (const t of tagged) {
      if (t && t.title) songs.push({
        title: String(t.title).slice(0, 90),
        artist: String(t.artist || "").slice(0, 60),
        tags: Array.isArray(t.tags) ? t.tags.slice(0, 6).map((x) => String(x).toLowerCase()) : [],
      });
    }
  }
  listeners = listeners.filter((l) => l.name.toLowerCase() !== String(name).toLowerCase());
  listeners.push({ name: String(name).slice(0, 40), source: String(input).slice(0, 300), songs, addedAt: Date.now() });
  saveListeners();
  emit("listener", `${name}'s taste is on the shelf — ${songs.length} songs indexed`);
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
    signal: AbortSignal.timeout(90000),
    method: "POST",
    headers: { Authorization: "Bearer " + CONFIG.apiKey, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`chat ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const d = await res.json();
  const text = d.choices[0].message.content;
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new SyntaxError("no JSON object in LLM response");
  return JSON.parse(m[0]);
}

async function writeSong(directive, targetLen) {
  const pending = state.queue.map(trackInfo).filter(Boolean);
  const recent = [
    ...pending.filter(t => t.tuningAt === state.directive.at).reverse(),
    state.current && trackInfo(state.current.id),
    ...state.history.slice(0, 16).map(h => trackInfo(h.id)),
    ...pending.filter(t => t.tuningAt !== state.directive.at),
  ].filter(Boolean);
  for (const track of recent) track.liked = Boolean(state.likes[track.id]);
  const guest = findListener(directive);
  const references = (guest?.songs || []).map(s => ({...s, source: guest.name + "'s taste"}));
  const tuning = state.directive;
  if (directive && !tuning.sound) {
    try {
      const sound = await interpret(directive, references, chatJSONFast);
      if (tuning !== state.directive) return null;
      if (sound) {
        tuning.sound = sound;
        saveState();
      }
    } catch {
      // Keep the original request usable if the optional interpretation fails.
      console.warn("[jam] using the listener's original words without a sound description");
    }
  }
  const plan = program(styleIndex.songs, recent, directive, references, Math.random, tuning);
  return compose(plan, directive, recent, targetLen, chatJSONFast, chatJSON, chatJSON);
}

async function renderSong(song) {
  const res = await fetch(CONFIG.gatewayBase + "/v1/audio/generate", {
    signal: AbortSignal.timeout(300000),
    method: "POST",
    headers: { Authorization: "Bearer " + CONFIG.apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: CONFIG.musicModel,
      tags: song.caption,
      lyrics: song.lyrics,
      duration: Math.min(600, (song.duration || CONFIG.songLenMin) + CONFIG.endingHeadroom),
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

// A streamed FLAC need not have a duration header. Decode once, off the
// event loop, and measure actual samples including the last second.
async function measure(file) {
  const pcm = await new Promise((resolve, reject) => {
    execFile("ffmpeg", ["-v","error","-xerror","-i",file,"-ac","1","-ar","8000","-f","s16le","-"],
      {encoding:"buffer",maxBuffer:16*1024*1024,timeout:30000},
      (err, out) => err ? reject(err) : resolve(out));
  });
  let sum = 0, tail = 0, quiet = 0, longest = 0;
  for (let i = 0; i < pcm.length; i += 2) {
    const sample = pcm.readInt16LE(i) / 32768;
    sum += sample * sample;
    if (i >= pcm.length - 16000) tail += sample * sample;
    quiet = Math.abs(sample) < 0.001 ? quiet + 1 : 0;
    longest = Math.max(longest, quiet);
  }
  return { duration: pcm.length / 16000, rms: Math.sqrt(sum / Math.max(1, pcm.length/2)),
    tail: Math.sqrt(tail / 8000), silence: longest / 8000 };
}

// ---------------------------------------------------------------- karaoke
// The gateway's diarized STT returns segment start/end times, but only for
// audio under ~40s. So we slice the rendered track into 38s chunks, transcribe
// them in parallel, and stitch the timeline back together.
async function transcribeTimings(mp3Path, durationSec) {
  const CHUNK = 38;
  const n = Math.max(1, Math.ceil((durationSec || 0) / CHUNK));
  const tmp = mp3Path + ".stt";
  fs.mkdirSync(tmp, { recursive: true });
  const jobs = [];
  for (let c = 0; c < n; c++) {
    const start = c * CHUNK;
    const chunkPath = path.join(tmp, `c${c}.mp3`);
    await run("ffmpeg", ["-y", "-v", "error", "-ss", String(start), "-t", String(CHUNK), "-i", mp3Path, "-c", "copy", chunkPath]);
    jobs.push(async () => {
      /* a dropped chunk used to vanish silently and the lyric line display
         ended long before the song did; retry, and log the failure if it still dies */
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const fd = new FormData();
          fd.append("file", new Blob([fs.readFileSync(chunkPath)], { type: "audio/mpeg" }), "chunk.mp3");
          fd.append("model", "stt-diarize");
          fd.append("response_format", "diarized_json");
          const res = await fetch(CONFIG.gatewayBase + "/v1/audio/transcriptions", {
            signal: AbortSignal.timeout(20000),
            method: "POST",
            headers: { Authorization: "Bearer " + CONFIG.apiKey },
            body: fd,
          });
          if (!res.ok) throw new Error(`stt ${res.status}`);
          const d = await res.json();
          return (d.segments || []).map((s) => ({ start: s.start + start, end: s.end + start, text: String(s.text || "") }));
        } catch (e) {
          if (attempt === 2) {
            console.error(`[jam] stt chunk ${c}/${n} failed after retries: ${e.message}`);
            return [];
          }
          await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        }
      }
      return [];
    });
  }
  /* two at a time: five parallel diarize requests were the ones getting dropped */
  const results = [];
  for (let i = 0; i < jobs.length; i += 2) {
    const pair = await Promise.all(jobs.slice(i, i + 2).map(start => start()));
    results.push(...pair);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  return results.flat().sort((a, b) => a.start - b.start);
}

const normWords = (s) =>
  String(s).toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);

// match written lyric lines to sung segments, in order; gaps interpolate
function alignLines(lyrics, segments) {
  const lines = [];
  for (const raw of String(lyrics || "").split("\n")) {
    const t = raw.trim();
    if (!t || /^\[.*\]$/.test(t)) continue;
    lines.push({ text: t, start: null, end: null, measured: false });
  }
  if (!lines.length) return [];
  let ptr = 0;
  for (const line of lines) {
    const lw = normWords(line.text);
    if (!lw.length) continue;
    let best = null;
    for (let i = ptr; i < Math.min(ptr + 10, segments.length); i++) {
      const set = new Set(normWords(segments[i].text));
      const hit = lw.filter((w) => set.has(w)).length / lw.length;
      if (hit >= 0.5 && (!best || hit > best.hit)) best = { i, hit };
    }
    if (best) {
      line.start = segments[best.i].start;
      line.end = segments[best.i].end;
      line.measured = true;
      ptr = best.i + 1;
    }
  }
  let last = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].start == null) {
      let j = i + 1;
      while (j < lines.length && lines[j].start == null) j++;
      const nextStart = j < lines.length ? lines[j].start
        : (segments.length ? segments[segments.length - 1].end : last + 4);
      const span = Math.max(0.5, (nextStart - last) / (j - i + 1));
      for (let k = i; k < j; k++) {
        lines[k].start = last + span * (k - i);
        lines[k].end = last + span * (k - i + 1);
      }
      last = nextStart;
      i = j - 1;
    } else {
      last = lines[i].end;
    }
  }
  return lines.map(({ text, start, end, measured }) => ({ text, start: +start.toFixed(2), end: +end.toFixed(2), measured }));
}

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

// backstop when STT gives nothing: spread words evenly over the singable span
function estimateTimings(lyrics, durationSec) {
  const lines = [];
  for (const raw of String(lyrics || "").split("\n")) {
    const t = raw.trim();
    if (!t || /^\[.*\]$/.test(t)) continue;
    lines.push(t);
  }
  if (!lines.length) return [];
  const total = Math.max(30, (durationSec || 120) - 14);
  const weights = lines.map((l) => normWords(l).length || 1);
  const wsum = weights.reduce((a, b) => a + b, 0);
  let t = 8;
  return lines.map((text, i) => {
    const d = (total * weights[i]) / wsum;
    const out = { text, start: +t.toFixed(2), end: +(t + d).toFixed(2) };
    t += d;
    return out;
  });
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

async function makeCover(song) {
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
      const res = await fetch(CONFIG.gatewayBase + "/v1/images/generations", {
        signal: AbortSignal.timeout(90000),
        method: "POST",
        headers: { Authorization: "Bearer " + CONFIG.apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ model, prompt, size: "1024x1024", n: 1 }),
      });
      if (!res.ok) { console.error("[jam] cover", model, res.status, (await res.text()).slice(0, 120)); continue; }
      const d = await res.json();
      const b64 = d.data && d.data[0] && (d.data[0].b64_json || d.data[0].base64);
      if (b64) return Buffer.from(b64, "base64");
      console.error("[jam] cover", model, "no b64 in response:", JSON.stringify(d).slice(0, 160));
    } catch (e) { console.error("[jam] cover", model, String(e.message || e).slice(0, 120)); }
  }
  return null;
}

async function postProcess(flacPath, id) {
  const mp3Path = path.join(TRACKS_DIR, id, "audio.mp3");
  let duration = 0;
  let faded = false;
  try {
    const source = await measure(flacPath);
    duration = source.duration;
    const fullRms = source.rms, tailRms = source.tail;
    if (fullRms > 0.01 && tailRms > fullRms * 0.55) {
      const fadeLen = Math.min(8, duration * 0.15);
      await run("ffmpeg", [
        "-y", "-v", "error", "-i", flacPath,
        "-af", `afade=t=out:st=${(duration - fadeLen).toFixed(2)}:d=${fadeLen.toFixed(2)},loudnorm=I=-14:TP=-1.5:LRA=11`,
        "-codec:a", "libmp3lame", "-b:a", "256k", mp3Path,
      ]);
      faded = true;
    } else {
      await run("ffmpeg", ["-y", "-v", "error", "-i", flacPath,
        "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
        "-codec:a", "libmp3lame", "-b:a", "256k", mp3Path]);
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
    const dur = (meta && meta.durationSec) || CONFIG.songLenMin;
    if (now - state.current.startedAt >= dur * 1000) {
      if (state.queue.length) {
        state.history.unshift({ id: state.current.id, airedAt: state.current.startedAt });
        state.current = null;
        changed = true;
        if (!quiet && meta) emit("air", `"${meta.title}" aired and passed into the archive`);
      } else {
        // empty tank: hold the last track on loop so nobody ever meets silence
        state.current.startedAt = now - ((now - state.current.startedAt) % (dur * 1000));
      }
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
      /* a trimmed id can still be needed: it may be on air, queued, or a
         duplicate of a track that aired again after a refill (refillTank
         re-airs old tracks, so history can hold the same id twice); deleting
         the directory then pulled the media out from under live state */
      const keep = new Set(state.queue);
      if (state.current) keep.add(state.current.id);
      const kept = state.history.slice(0, CONFIG.historyLimit).map((h) => h.id);
      for (const old of state.history.slice(CONFIG.historyLimit).map((h) => h.id)) {
        if (keep.has(old) || kept.includes(old)) continue;
        fs.rmSync(path.join(TRACKS_DIR, old), { recursive: true, force: true });
      }
      state.history = state.history.slice(0, CONFIG.historyLimit);
    }
    saveState();
  }
  return changed;
}

// ---------------------------------------------------------------- tank refill
// Whatever happens to the process — crash, redeploy, drained tank — the
// station must never meet silence. Finished songs live on the volume; if the
// timeline is empty, the newest of them goes back on air at once.
function trackOnDisk(id) {
  const dir = path.join(TRACKS_DIR, id);
  const metaPath = path.join(dir, "meta.json");
  if (!fs.existsSync(metaPath)) return null;
  try {
    const m = JSON.parse(fs.readFileSync(metaPath, "utf8"));
    if (!fs.existsSync(path.join(dir, m.file || "audio.mp3"))) return null;
    return m;
  } catch { return null; }
}
function refillTank() {
  if (state.current || state.queue.length) return false;
  /* the newest metadata is not the newest playable audio: a track whose render
     lost its files must not block an older song still on the volume
     (formal-verification finding against 9ffe443; see .agents/skills/
     verify-timeline-protocol). Rank first, then keep the newest that plays. */
  const cands = [];
  try {
    for (const d of fs.readdirSync(TRACKS_DIR)) {
      const metaPath = path.join(TRACKS_DIR, d, "meta.json");
      if (!fs.existsSync(metaPath)) continue;
      cands.push({ id: d, m: fs.statSync(metaPath).mtimeMs });
    }
  } catch { /* volume not mounted yet */ }
  cands.sort((a, b) => b.m - a.m);
  for (const c of cands) {
    const meta = trackOnDisk(c.id);
    if (!meta) continue;
    state.current = { id: c.id, startedAt: Date.now() };
    emit("air", `refilled the tank from the archive — "${meta.title || "untitled"}"`);
    saveState();
    return true;
  }
  return false;
}
setInterval(() => {
  // a current whose files vanished is as good as silence
  if (state.current && !trackOnDisk(state.current.id)) state.current = null;
  if (!state.current && !state.queue.length) refillTank();
}, 10000);

// ---------------------------------------------------------------- engine
async function generateTrack() {
  const tuning = state.directive;
  const directive = tuning.text;
  const targetLen = CONFIG.songLenMin + Math.round(Math.random() * (CONFIG.songLenMax - CONFIG.songLenMin));
  const song = await writeSong(directive, targetLen);
  if (!song || tuning !== state.directive) return;
  emit("write", song.note
    ? `Writing "${song.title}" (${Math.floor(targetLen / 60)}:${String(targetLen % 60).padStart(2, "0")}) — ${song.note}`
    : `Writing "${song.title}"`);

  emit("render", `Recording "${song.title}"`);
  const [audio, cover] = await Promise.all([renderSong(song), makeCover(song)]);
  // A late render cannot take the slot the listener just requested.
  if (tuning !== state.directive && state.queue.length) return;
  if (cover) emit("cover", `Painting the cover for "${song.title}"`);

  const id = crypto.randomBytes(8).toString("hex");
  const dir = path.join(TRACKS_DIR, id);
  fs.mkdirSync(dir, { recursive: true });
  const flacPath = path.join(dir, "audio.flac");
  fs.writeFileSync(flacPath, audio);

  if (cover) fs.writeFileSync(path.join(dir, "cover.png"), cover);
  const pp = await postProcess(flacPath, id);
  try {
    const master = await measure(pp.file);
    pp.duration = master.duration;
    if (master.duration < 60 || master.rms < 0.002 || master.silence > 10)
      throw Error("Master failed audio check: " + JSON.stringify(master));
  } catch (error) {
    fs.rmSync(dir, {recursive:true, force:true});
    throw error;
  }
  state.stats.written += 1;
  if (pp.faded) {
    state.stats.faded += 1;
    emit("fade", `Smoothed an abrupt ending on "${song.title}"`);
  }

  let timings = null;
  if (pp.ext === "mp3" && !/^\[instrumental\]$/i.test(song.lyrics)) {
    try {
      const segments = await transcribeTimings(pp.file, pp.duration);
      timings = alignLines(song.lyrics, segments);
      if (!timings.length) timings = estimateTimings(song.lyrics, pp.duration);
      emit("stt", timings.some(line => line.measured)
        ? `Matched ${timings.filter(line => line.measured).length} of ${timings.length} lyric lines for "${song.title}"`
        : `No lyric matches for "${song.title}"`);
    } catch (e) {
      console.error("[jam] stt failed:", String(e.message || e).slice(0, 160));
      timings = estimateTimings(song.lyrics, pp.duration);
    }
  }

  if (tuning !== state.directive && state.queue.length) {
    fs.rmSync(dir, {recursive:true, force:true});
    return;
  }
  const meta = {
    id,
    title: song.title,
    caption: song.caption, family: song.family, form: song.form, scene: song.scene,
    referenceFamily: song.referenceFamily,
    art: song.art, tuningAt: tuning.at, variation: song.variation, influence: song.influence,
    tags: song.tags,
    lyrics: song.lyrics,
    timings,
    note: song.note,
    directive: directive || null,
    templates: song.templates.map((t) => ({ title: t.title, artist: t.artist, source: t.source })),
    file: path.basename(pp.file),
    cover: cover ? "cover.png" : null,
    durationSec: Math.round(pp.duration || 0),
    createdAt: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta, null, 1));
  if (pp.file !== flacPath) fs.rmSync(flacPath, { force: true });

  // Put the new request ahead of the previous programming, in creation order.
  const next = tuning === state.directive && tuning.at
    ? state.queue.findIndex(q => trackInfo(q)?.tuningAt !== tuning.at) : -1;
  if (next < 0) state.queue.push(id);
  else state.queue.splice(next, 0, id);
  emit("done", `"${song.title}" queued as #${state.queue.indexOf(id) + 1}`);
  console.log(`[jam] "${song.title}" ready (${state.queue.length} in queue)`);
}

let inFlight = 0;
let writingFor = null;
async function engineLoop() {
  while (true) {
    try {
      // Reserve the slot across asynchronous writing, rendering and transcription.
      if (!generating && state.queue.length + inFlight < CONFIG.queueTarget && hasListeners()) {
        generating = true;
        writingFor = state.directive;
        inFlight++;
        lastError = null;
        try { await generateTrack(); } finally { inFlight--; }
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
function recordDirectory(id) {
  const active = path.join(TRACKS_DIR,id);
  return fs.existsSync(path.join(active, "meta.json")) ? active : path.join(CONFIG.dataDir,"shared",id);
}

function trackInfo(id) {
  try {
    return JSON.parse(fs.readFileSync(path.join(recordDirectory(id), "meta.json"), "utf8"));
  } catch { return null; }
}

// presence: the station only spends gateway cycles while somebody is tuned in
let lastSeen = 0;
const hasListeners = () => Date.now() - lastSeen < 90_000;

const app = express();
app.use(express.json());
require("./moments").installMoments(app,CONFIG.dataDir,TRACKS_DIR,trackInfo);
app.use(express.static(path.join(__dirname, "public")));
app.get("/vendor/three-160.min.js", (_req, res) => {
  res.sendFile(path.join(__dirname, "node_modules/three/build/three.min.js"), {maxAge:"1y", immutable:true});
});
app.get("/cast", (_req, res) => res.sendFile(path.join(__dirname, "public", "cast.html")));

app.get("/healthz", (_req, res) => res.json({ ok: true }));

app.get("/api/state", (req, res) => {
  if (req.query.preview !== "1") {
    lastSeen = Date.now();
    advanceTimeline();
  }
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
      songLengths: [CONFIG.songLenMin, CONFIG.songLenMax],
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
    retuneStatus: {
      text: state.directive.text || "",
      by: state.directive.by || "",
      at: state.directive.at || null,
      shaping: generating && writingFor === state.directive,
      ready: state.queue.some(id => trackInfo(id)?.tuningAt === state.directive.at),
    },
    current: cur,
    likes: state.likes,
    listeners: listeners.map((l) => ({ name: l.name, songCount: l.songs.length, addedAt: l.addedAt })),
    queue: state.queue.map(trackInfo).filter(Boolean),
    history: state.history.slice(0, 24).map((h) =>
      Object.assign(trackInfo(h.id) || {}, { airedAt: h.airedAt })).filter((t) => t.id),
    events: state.events.slice(-30),
  });
});

app.post("/api/listeners", (req, res) => {
  const name = String(req.body.name || "").trim().slice(0, 40);
  const input = String(req.body.input || "").trim().slice(0, 400);
  if (!name || !input) return res.status(400).json({ error: "name and input required" });
  ingestListener(name, input).catch((e) => emit("listener", `Could not read ${name}'s list: ${String(e.message || e).slice(0, 120)}`));
  res.json({ accepted: true });
});

// quick taste redirect: one artist name or one song title, resolved against
// the open iTunes catalog, shelved, and pointed at as the station's lens at once.
// If the catalog does not answer, the raw words become the directive anyway —
// the interaction must never feel broken.
app.post("/api/taste-quick", async (req, res) => {
  const q = String((req.body && req.body.q) || "").trim().slice(0, 120);
  if (!q) return res.status(400).json({ ok: false, msg: "name an artist or a song first" });
  // one OR a few artists/songs: "A, B and C" resolves each term separately
  const terms = [...new Set(q.split(/\s*,\s*|\s+and\s+/i).map((t) => t.trim()).filter(Boolean))].slice(0, 4);
  const norm = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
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
  retune(directive, String(req.body.by || "").slice(0, 40), req.body.influence);
  emit("retune", shelf
    ? `Station retuned to ${shelf}'s sound — the next song already leans that way` +
      (partial ? ` (partial: catalog didn't resolve ${unresolvedTerms.join(", ")}; those words ride along in the directive)` : "")
    : `Station retuned: "${q}" — the catalog didn't answer${catalogAnswered ? " with a match" : ""}, so your words are the lens`);
  res.json({ ok: true, shelf, songs: picked.length, genre, fallback: !shelf,
    partial, catalogAnswered, terms, resolvedTerms, unresolvedTerms, directive });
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

function retune(text, by, influence) {
  state.directive = { text, by, at: Date.now(),
    influence: text && [0, 35, 60, 90].includes(influence) ? influence : 35 };
  // Make room immediately. Keep the nearest fallback on deck, and preserve
  // the displaced track for replay just like a skip before airtime.
  if (state.queue.length >= CONFIG.queueTarget && state.queue.length > 1) {
    state.history.unshift({id: state.queue.pop(), airedAt: null});
  }
  saveState();
}

app.post("/api/retune", (req, res) => {
  const text = req.body.reset === true ? "" : String(req.body.text || "").trim().slice(0, 300);
  const by = String(req.body.by || "").trim().slice(0, 40);
  if (!text && req.body.reset !== true) return res.status(400).json({ error: "empty directive" });
  retune(text, by, req.body.influence);
  emit("retune", !text ? "Back to free play" : `Station retuned${by ? ` by ${by}` : ""}: "${text}"`);
  res.json({ directive: state.directive });
});

app.post("/api/skip", (req, res) => {
  // skips must be tagged: stale shells misfire them and used to drain the
  // queue to silence. untagged skips pass through harmlessly.
  const via = req.body && req.body.via;
  if (via !== "button" && via !== "endwait") return res.json({ ignored: true });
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
  const src = path.join(TRACKS_DIR, id, meta.file);
  if (!fs.existsSync(src)) return res.status(404).json({ ok: false, msg: "no audio" });
  const lines = meta.timings.filter((l) => l.start != null && l.end != null && l.end > l.start);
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
      const r = await fetch(CONFIG.gatewayBase + "/v1/audio/transcriptions", {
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
  const sttMatched = results.filter((r) => r.overlap >= 0.5).length;
  const onsetMatched = results.filter((r) => r.onsetNear).length;
  const matched = results.filter((r) => r.overlap >= 0.5 || r.onsetNear).length;
  res.json({ ok: true, id, title: meta.title, lines: results.length, matched, sttMatched, onsetMatched, ratio: +(matched / results.length).toFixed(2), results });
});

/* repair path for the proof: re-derive timings from a fresh STT pass over the
   real audio and rewrite meta.json. Invoked by the verify driver only when a
   track's windows failed the proof. */
app.post("/api/realign", async (req, res) => {
  const id = String((req.body && req.body.id) || "");
  if (!/^[a-f0-9]{16}$/.test(id)) return res.status(400).json({ ok: false, msg: "id" });
  const dir = path.join(TRACKS_DIR, id);
  let meta;
  try { meta = JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8")); } catch { return res.status(404).json({ ok: false, msg: "no meta" }); }
  const mp3 = path.join(dir, meta.file || "audio.mp3");
  if (!fs.existsSync(mp3)) return res.status(404).json({ ok: false, msg: "no audio" });
  const segments = await transcribeTimings(mp3, meta.durationSec);
  const wasLines = (meta.timings || []).length;
  if (segments.length) meta.timings = alignLines(meta.lyrics, segments);
  /* lines STT never confirmed get snapped to the nearest vocal onset in the
     audio's own envelope, within ±5s, keeping each line's sung length */
  const onsets = vocalOnsets(mp3);
  if (!onsets.length) return res.json({ ok: false, msg: "no stt and no onsets; timings left as-is" });
  let prev = -1;
  for (const l of meta.timings) {
    if (onsets.length) {
      let best = null;
      for (const o of onsets) { const d = Math.abs(o - l.start); if (d <= 6 && (!best || d < best.d)) best = { o, d }; }
      if (best && best.d > 0.9) { const len = l.end - l.start; l.start = +best.o.toFixed(2); l.end = +(best.o + len).toFixed(2); }
    }
    if (l.start < prev + 0.8) { const len = l.end - l.start; l.start = +(prev + 0.8).toFixed(2); l.end = +(l.start + len).toFixed(2); }
    prev = l.start;
  }
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta));
  res.json({ ok: true, id, lines: (meta.timings || []).length, wasLines, lastEnd: meta.timings.length ? meta.timings[meta.timings.length - 1].end : 0 });
});

app.get("/audio/:id", (req, res) => {
  const id = req.params.id;
  if (!/^[a-f0-9]{16}$/.test(id)) return res.status(400).end();
  const meta = trackInfo(id);
  if (!meta) return res.status(404).end();
  if (req.query.replay !== "1" && state.current?.id === id) lastSeen = Date.now();
  const file = path.join(recordDirectory(id),meta.file);
  res.setHeader("Content-Type", meta.file.endsWith(".mp3") ? "audio/mpeg" : "audio/flac");
  res.setHeader("Cache-Control", "no-store");
  res.sendFile(file);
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

if (!CONFIG.apiKey) {
  console.error("[jam] WARNING: AZIZAM_API_KEY not set — generation will fail.");
}

loadState();
advanceTimeline();                      // catch up after downtime: radio never waits
refillTank();                           // and if the tank is dry, fill it from disk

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
      if (last > (meta.durationSec || 0) * 0.6) continue;
      console.log(`[jam] retiming ${id}: lyrics end at ${last}s of ${meta.durationSec}s`);
      const segments = await transcribeTimings(mp3, meta.durationSec);
      if (!segments.length) continue;
      meta.timings = alignLines(meta.lyrics, segments);
      fs.writeFileSync(metaPath, JSON.stringify(meta));
      console.log(`[jam] retimed ${id}: last line now ends at ${meta.timings[meta.timings.length - 1].end}s`);
    } catch (e) { console.error(`[jam] retiming ${id} failed: ${e.message}`); }
  }
}
retimingSweep();

// idle freeze: with nobody tuned in the timeline holds, so the tank stays
// full for the next listener instead of airing out into an empty room
setInterval(() => { if (hasListeners()) advanceTimeline(); }, 1000);

const server = app.listen(CONFIG.port, () => {
  console.log(`[jam] Jellyfish Jam listening on :${server.address().port}`);
  console.log(`[jam] taste: ${styleIndex.songs.length} indexed songs, ${Object.keys(styleIndex.buckets).length} style buckets`);
  engineLoop();
});