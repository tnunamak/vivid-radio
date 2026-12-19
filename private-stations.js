// Private stations have their own clocks and media trees. They never enter the
// shared state, queue, or archive.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { soundSeed } = require("./sound-seed");

const ID = /^[a-f0-9]{16}$/;
const MAX_NAME = 80;
const MAX_TEXT = 1_000;
const MAX_TRACKS = 24;
const ACTIVE_MS = 45_000;
const HEARTBEAT_MS = 1_000;
const MAX_ATTEMPTS = 3;
const RECENT_FIELDS = ["route", "tuningAt", "sound", "family", "caption", "intent", "studioVersion", "writerModel"];

function problem(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function createStations({ dir, limit, produce, publicTrack = () => null, now = Date.now }) {
  if (typeof dir !== "string" || !dir || typeof produce !== "function") throw new TypeError("dir and produce are required");
  if (!Number.isInteger(limit) || limit < 1) throw new TypeError("limit must be a positive integer");

  const root = path.resolve(dir);
  const mediaRoot = path.join(root, "private-stations");
  const stateFile = path.join(root, "private-stations.json");
  fs.mkdirSync(mediaRoot, { recursive: true, mode: 0o700 });
  try { fs.chmodSync(root, 0o700); } catch {}
  try { fs.chmodSync(mediaRoot, 0o700); } catch {}

  function save() {
    fs.mkdirSync(root, { recursive: true, mode: 0o700 });
    const tmp = `${stateFile}.${process.pid}.${crypto.randomBytes(5).toString("hex")}.tmp`;
    const body = JSON.stringify({ version: 1, stations: [...stations.values()].map(persisted) });
    fs.writeFileSync(tmp, body, { mode: 0o600, flag: "wx" });
    try { fs.renameSync(tmp, stateFile); }
    catch (error) { try { fs.rmSync(tmp, { force: true }); } catch {} throw error; }
  }

  function validTrack(t) {
    return t && ID.test(t.id) && typeof t.title === "string" &&
      Number.isFinite(t.duration) && t.duration > 0 && t.duration <= 3600 &&
      typeof t.cover === "boolean" && typeof t.lyrics === "string";
  }

  function persisted(s) {
    return {
      id: s.id, name: s.name, text: s.text, kind: s.kind, at: s.at, room:s.room, touched:s.touched,
      seed: s.seed, revision: s.revision, attempts: s.attempts, nextDue: s.nextDue,
      cursorAt: s.cursorAt, tracks: s.tracks.filter(validTrack),
    };
  }

  function load() {
    if (!fs.existsSync(stateFile)) return new Map();
    const doc = JSON.parse(fs.readFileSync(stateFile, "utf8"));
    if (!doc || doc.version !== 1 || !Array.isArray(doc.stations)) throw new Error("Invalid private station state");
    const loaded = new Map();
    for (const item of doc.stations) {
      if (!item || !ID.test(item.id) || loaded.has(item.id) ||
          typeof item.name !== "string" || typeof item.text !== "string" ||
          !["station", "song"].includes(item.kind) || !Array.isArray(item.tracks)) continue;
      const s = {
        room:item.room ?? "owner", touched:item.touched || now(),
        id: item.id, name: item.name.slice(0, MAX_NAME), text: item.text.slice(0, MAX_TEXT),
        kind: item.kind, seed: item.seed, at: Number(item.at) || now(), revision: Number(item.revision) || 0,
        attempts: Number(item.attempts) || 0, nextDue: Number(item.nextDue) || 0,
        cursorAt: Number(item.cursorAt) || 0, tracks: item.tracks.filter(validTrack).slice(-MAX_TRACKS),
        lastPresence: 0, job: null, deleted: false,
      };
      // A recovered station waits for a new browser heartbeat. One-off jobs
      // with a completed song remain complete; only unfinished jobs resume.
      s.attempts = s.kind === "song" && !s.tracks.length ? s.attempts : 0;
      if (s.kind === "song" && s.tracks.length) s.nextDue = Infinity;
      else s.nextDue = 0;
      loaded.set(s.id, s);
    }
    return loaded;
  }

  const stations = load();
  let closed = false;
  let pumping = false;
  let lastServed = null;
  let current = null;
  let retryTimer = null;

  const stationDir = (id) => path.join(mediaRoot, id);
  const trackDir = (id, track) => path.join(stationDir(id), track);
  const alive = (s, revision = s.revision) => !closed && !s.deleted && stations.get(s.id) === s && s.revision === revision;
  const active = (s, t = now()) => s.lastPresence > 0 && t - s.lastPresence <= ACTIVE_MS;

  function canWork(s, t = now()) {
    if (s.deleted || s.job || s.attempts >= MAX_ATTEMPTS) return false;
    if (s.kind === "song") return s.tracks.length === 0 && t >= s.nextDue;
    return active(s, t) && t >= s.nextDue;
  }

  function owned(id, room) {
    const station = stations.get(id);
    return station?.room === room ? station : undefined;
  }

  function reclaimable(s,room) {
    return s.room !== "owner" && s.room !== room && !s.job && now() - s.touched > 31 * 86400_000;
  }

  function snapshot(room="owner") {
    const t = now();
    const eligible = [...stations.values()].filter((s) => canWork(s, t));
    const mine = [...stations.values()].filter(s => s.room === room);
    if (room !== "owner" && mine.some(s => t - s.touched >= 86400_000)) {
      for (const s of mine) s.touched = t;
      save();
    }
    return {
      limit: Math.max(mine.length, limit - stations.size + mine.length + [...stations.values()].filter(s => reclaimable(s,room)).length),
      stations: mine.map((s) => {
        const working = current?.station === s;
        const pressure = eligible.includes(s) && Boolean(current);
        let stage;
        if (working) stage = s.job.stage || "recording";
        else if (pressure) stage = "waiting";
        else if (s.jobStage === "retrying" && s.nextDue > t) stage = "retrying";
        else if (s.attempts >= MAX_ATTEMPTS) stage = "failed";
        else if (s.kind === "song" && s.tracks.length) stage = "ready";
        else if (!s.tracks.length && (s.kind === "song" || active(s, t))) stage = "waiting";
        else if (s.tracks.length && active(s, t)) stage = "playing";
        else stage = "resting";
        return {
          id: s.id, name: s.name, text: s.text, kind: s.kind, stage,
          pressure: pressure || Boolean(working && s.job.stage === "waiting"),
          tracks: s.tracks.slice().reverse().map((track) => ({
            id: track.id, title: track.title, duration: track.duration,
            cover: track.cover, lyrics: track.lyrics, current: track.revision === s.revision,
          })),
        };
      }),
    };
  }

  function removeTrackFiles(s, id) {
    try { fs.rmSync(trackDir(s.id, id), { recursive: true, force: true }); } catch {}
    if (s.deleted || stations.get(s.id) !== s) {
      try { fs.rmSync(stationDir(s.id), { recursive: true, force: true }); } catch {}
    }
  }

  function tick() {
    if (closed || pumping) return;
    const t = now();
    const ordered = [...stations.values()];
    if (!ordered.length) return;
    const eligible = ordered.filter((s) => canWork(s, t));
    if (!eligible.length) return;
    // Rotate the starting point after each job so long-lived sessions share
    // the private renderer fairly.
    let start = lastServed ? ordered.findIndex((s) => s.id === lastServed) + 1 : 0;
    if (start < 0 || start >= ordered.length) start = 0;
    const picked = ordered.slice(start).concat(ordered.slice(0, start)).find((s) => eligible.includes(s));
    if (!picked) return;
    lastServed = picked.id;
    pumping = true;
    const revision = picked.revision;
    const trackId = crypto.randomBytes(8).toString("hex");
    const controller = new AbortController();
    const job = { station: picked, revision, id: trackId, controller, coverReady: false };
    picked.job = job;
    picked.jobStage = "recording";
    current = job;
    const dir = trackDir(picked.id, trackId);
    try {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      save();
    } catch (error) {
      picked.job = null;
      current = null;
      pumping = false;
      picked.attempts = MAX_ATTEMPTS;
      picked.jobStage = "failed";
      picked.lastFailure = String(error?.message || error).slice(0, 240);
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
      try { save(); } catch {}
      return;
    }
    const coverReady = () => {
      job.coverReady = true;
      if (!alive(picked, revision)) return;
      const track = picked.tracks.find((x) => x.id === trackId);
      if (track && !track.cover) {
        track.cover = true;
        try { save(); } catch (error) { picked.lastFailure = String(error?.message || error).slice(0, 240); }
      }
    };
    const stage = (value) => {
      if (!alive(picked, revision)) return;
      job.stage = String(value || "recording").slice(0, 80);
    };
    const stillWanted = () => alive(picked, revision) &&
      (picked.kind === "song" || active(picked));
    const previous = picked.tracks.at(-1);
    const scheduledStart = picked.kind === "song" ? t : Math.max(t, picked.cursorAt || t);
    Promise.resolve().then(() => {
      // A request can sit behind another private recording. Recheck activity
      // and its tuning immediately before the expensive producer starts.
      if (!stillWanted()) return null;
      return produce({
        station: { id: picked.id, text: picked.text, kind: picked.kind, at: picked.at,
          ...(picked.seed ? {seed:picked.seed} : {}) },
        // The workshop keys earlier ideas by listener note. Reconstruct it
        // only for this revision, without saving the note beside every take.
        recent: picked.tracks.filter(track => track.revision === revision)
          .slice(-8).reverse().map(track => ({ ...track, directive: picked.text })),
        dir, id: trackId, signal: controller.signal, stage, coverReady, stillWanted,
      });
    }).then((result) => {
      if (!alive(picked, revision)) { removeTrackFiles(picked, trackId); return; }
      if (result === null) { removeTrackFiles(picked, trackId); return; }
      const title = typeof result?.title === "string" ? result.title.slice(0, 160) : "";
      const duration = Number(result?.duration);
      if (!title || !Number.isFinite(duration) || duration <= 0 || duration > 3600 ||
          !fs.existsSync(path.join(dir, "audio.mp3"))) throw new Error("Private recording was incomplete");
      const track = {
        id: trackId, title, duration, cover: Boolean(result.cover || job.coverReady || fs.existsSync(path.join(dir, "cover.png"))),
        lyrics: typeof result.lyrics === "string" ? result.lyrics.slice(0, 80_000) : "",
        revision, scheduledStart, createdAt: now(),
      };
      for (const key of RECENT_FIELDS) {
        if (result[key] !== undefined) track[key] = JSON.parse(JSON.stringify(result[key]));
      }
      if (track.tuningAt === undefined) track.tuningAt = picked.at;
      picked.tracks.push(track);
      while (picked.tracks.length > MAX_TRACKS) removeTrackFiles(picked, picked.tracks.shift().id);
      if (picked.kind === "song") {
        picked.nextDue = Infinity;
      } else {
        // Fill the one-song buffer as soon as the first song is ready. Later
        // songs follow the projected playback clock, so production keeps one
        // track ahead without running at full speed while nobody is listening.
        const completedAt = now();
        const start = previous
          ? Math.max(scheduledStart, picked.cursorAt || completedAt, completedAt)
          : completedAt;
        track.scheduledStart = start;
        picked.cursorAt = start + duration * 1_000;
        picked.nextDue = start;
      }
      picked.attempts = 0;
      picked.jobStage = "";
      save();
    }).catch((error) => {
      if (!alive(picked, revision)) { removeTrackFiles(picked, trackId); return; }
      removeTrackFiles(picked, trackId);
      picked.tracks = picked.tracks.filter((track) => track.id !== trackId);
      picked.attempts++;
      picked.nextDue = now() + Math.min(30_000, 1_000 * 2 ** picked.attempts);
      picked.jobStage = picked.attempts >= MAX_ATTEMPTS ? "failed" : "retrying";
      picked.lastFailure = String(error?.message || error).slice(0, 240);
      try { save(); } catch {}
    }).finally(() => {
      if (picked.job === job) picked.job = null;
      if (current === job) current = null;
      pumping = false;
      if (!closed) {
        retryTimer = setTimeout(safeTick, 25);
        retryTimer.unref?.();
      }
    });
  }

  function safeTick() {
    try { tick(); }
    catch (error) {
      if (current) {
        const s = current.station;
        current.controller.abort();
        s.job = null;
        s.attempts = MAX_ATTEMPTS;
        s.jobStage = "failed";
        s.lastFailure = String(error?.message || error).slice(0, 240);
        current = null;
      }
      pumping = false;
      try { save(); } catch {}
    }
  }

  const heartbeat = setInterval(safeTick, HEARTBEAT_MS);
  heartbeat.unref?.();

  // Validate the whole selection before looking up media or changing a
  // station. A failed lookup must never change the meaning to "free choice".
  function tuning(input, kind, room) {
    const from = input?.from;
    if (input?.text !== undefined && typeof input.text !== "string") throw problem(400,"Invalid text");
    const text = input?.text?.trim() || (from !== undefined ? "More like this" : "");
    if (!text || text.length > MAX_TEXT) throw problem(400, `text must be 1–${MAX_TEXT} characters`);
    if (from === undefined) return {text};
    if (kind !== "station" || !Array.isArray(from) || !from.length || from.length > 100)
      throw problem(400,"Select 1–100 recordings");
    const seen = new Set();
    for (const ref of from) {
      if (!ref || typeof ref.track !== "string" || !ID.test(ref.track) ||
          (Object.hasOwn(ref,"station") && (typeof ref.station !== "string" || !ID.test(ref.station))) ||
          Object.keys(ref).some(k => k !== "track" && k !== "station")) throw problem(400,"Invalid recording");
      const key = (ref.station || "") + "/" + ref.track;
      if (seen.has(key)) throw problem(400,"Duplicate recording");
      seen.add(key);
    }
    const recordings = from.map(({station,track}) => {
      if (!station) return publicTrack(track);
      if (!file(station,track,"audio",room)) return null;
      return owned(station,room).tracks.find(t=>t.id===track);
    });
    const seed = recordings.every(Boolean) && soundSeed(recordings);
    if (!seed) throw problem(404,"Recording unavailable");
    return {text,seed};
  }

  function create(input, room="owner") {
    if (!input || typeof input !== "object") throw problem(400, "Invalid private session");
    const kind = input.kind;
    if (!(["station", "song"].includes(kind))) throw problem(400, "kind must be station or song");
    const name = typeof input.name === "string" ? input.name.trim() : "";
    if (name.length > MAX_NAME) throw problem(400, `name must be at most ${MAX_NAME} characters`);
    const {text,seed} = tuning(input,kind,room);
    // Reclaim abandoned browser rooms only when a new slot is needed.
    if (stations.size >= limit) for (const s of stations.values()) {
      if (reclaimable(s,room))
        remove(s.id,s.room);
    }
    if (stations.size >= limit) throw problem(409, "Private session limit reached");
    const id = crypto.randomBytes(8).toString("hex");
    const s = {
      id, room, touched:now(), name: name || (kind === "station" ? "Private station" : "Private song"),
      text, seed, kind, at: now(), revision: 0, attempts: 0, nextDue: 0, cursorAt: 0,
      tracks: [], lastPresence: 0, job: null, deleted: false,
    };
    stations.set(id, s);
    save();
    safeTick();
    return { id };
  }

  function retune(id, input, room="owner") {
    if (!ID.test(String(id))) throw problem(404, "Private session not found");
    const s = owned(id,room);
    if (!s) throw problem(404, "Private session not found");
    if (s.kind === "song" && s.tracks.length) throw problem(409, "This one-off song is already complete");
    const {text,seed} = tuning(input,s.kind,room);
    s.text = text;
    s.seed = seed;
    s.at = now();
    s.revision++;
    s.attempts = 0;
    s.nextDue = 0;
    s.cursorAt = 0;
    if (s.job) s.job.controller.abort();
    s.stage = active(s) ? "waiting" : "resting";
    save();
    safeTick();
  }

  function remove(id, room="owner") {
    if (!ID.test(String(id))) throw problem(404, "Private session not found");
    const s = owned(id,room);
    if (!s) throw problem(404, "Private session not found");
    s.deleted = true;
    s.revision++;
    s.job?.controller.abort();
    stations.delete(id);
    save();
    try { fs.rmSync(stationDir(id), { recursive: true, force: true }); } catch {}
  }

  function presence(id, room="owner") {
    if (!ID.test(String(id))) return false;
    const s = owned(id,room);
    if (!s || s.kind !== "station") return false;
    const t = now();
    const wasActive = active(s, t);
    s.lastPresence = t;
    if (!wasActive) {
      s.attempts = 0;
      if (s.tracks.length) {
        const last = s.tracks.at(-1);
        s.cursorAt = t + last.duration * 1_000;
        s.nextDue = t;
      } else s.nextDue = t;
    }
    if (s.stage === "resting") s.stage = "waiting";
    safeTick();
    return true;
  }

  function file(id, track, type, room="owner") {
    if (!ID.test(String(id)) || !ID.test(String(track)) || !["audio", "cover"].includes(type)) return null;
    const s = owned(id,room);
    const t = s?.tracks.find((x) => x.id === track);
    if (!t) return null;
    const name = type === "audio" ? "audio.mp3" : "cover.png";
    const full = path.join(trackDir(id, track), name);
    return fs.existsSync(full) ? full : null;
  }

  function close() {
    if (closed) return;
    closed = true;
    clearInterval(heartbeat);
    if (retryTimer) clearTimeout(retryTimer);
    current?.controller.abort();
  }

  return { snapshot, create, retune, remove, presence, file, close };
}

module.exports = { createStations };
