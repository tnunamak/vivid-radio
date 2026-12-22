/* One playback core for the radio and the offline player.
   The page keeps one <audio> element for its whole life. This file decides
   what that element should do and remembers why; it never draws.
   - desired: what the listener asked for (playing, paused, stopped) and who asked.
   - observed: what the element reports (preparing, buffering, playing, paused,
     interrupted, ended, error).
   - persisted: a small snapshot that lets a reopened page show the same queue
     and position, paused until the listener presses Play.
   Every source change gets a new generation. Late promises and events from an
   older generation are ignored, and each occurrence ends at most once. */
(function (root) {
  "use strict";

  /* ------------------------------------------------------------ queue */
  const REPEATS = ["off", "all", "one"];
  let keySerial = 0;
  function newKey(random) {
    keySerial = (keySerial + 1) % 1e9;
    return "q" + keySerial.toString(36) + Math.floor(random() * 2 ** 32).toString(36);
  }
  function shuffled(list, random) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  const validTrack = t => !!t && typeof t === "object" && typeof t.id === "string" && t.id.length > 0;

  // seq is the play order. base is the listener's order, restored when shuffle ends.
  function createQueue(options = {}) {
    const random = options.random || Math.random;
    const tracks = new Map();
    let seq = [], base = [], pos = -1, repeat = "off", shuffle = false, revision = 0, lineup = 0, context = null;

    function changed() { revision++; }
    function entry(key) { return key && tracks.has(key) ? { key, track: tracks.get(key) } : null; }
    function admit(track) {
      const key = newKey(random);
      tracks.set(key, track);
      return key;
    }
    function forget(key) {
      if (!seq.includes(key) && !base.includes(key)) tracks.delete(key);
    }
    function replace(list, start = 0, opts = {}) {
      const usable = (Array.isArray(list) ? list : []).filter(validTrack);
      const first = Math.max(0, Math.min(usable.length - 1, Number.isInteger(start) ? start : 0));
      tracks.clear(); lineup++;
      base = usable.map(admit);
      context = opts.context ?? null;
      if (opts.repeat && REPEATS.includes(opts.repeat)) repeat = opts.repeat;
      shuffle = !!opts.shuffle;
      if (!base.length) { seq = []; pos = -1; changed(); return null; }
      if (shuffle) {
        const head = base[first];
        seq = [head, ...shuffled(base.filter(k => k !== head), random)];
        pos = 0;
      } else { seq = base.slice(); pos = first; }
      changed();
      return current();
    }
    function current() { return pos >= 0 ? entry(seq[pos]) : null; }
    function upcoming(n = Infinity) {
      if (pos < 0) return [];
      if (repeat === "one") return [current()].slice(0, n);
      const out = seq.slice(pos + 1);
      if (repeat === "all" && !shuffle) out.push(...seq.slice(0, pos));
      return out.slice(0, n).map(entry);
    }
    function wrap() {
      if (!shuffle) { pos = 0; return; }
      // A new shuffled cycle never begins with the song that just played.
      const last = seq[pos];
      let next = shuffled(base, random);
      if (next.length > 1 && next[0] === last) next.push(next.shift());
      seq = next; pos = 0;
    }
    // auto: the song ended by itself. Repeat one only repeats an automatic end.
    function advance({ auto = false } = {}) {
      if (pos < 0) return null;
      if (auto && repeat === "one") return current();
      if (pos + 1 < seq.length) pos++;
      else if (repeat !== "off" && seq.length) wrap();
      else return null;
      changed();
      return current();
    }
    function back() {
      if (pos < 0) return null;
      if (pos > 0) pos--;
      else if (repeat === "all" && seq.length > 1 && !shuffle) pos = seq.length - 1;
      else return null;
      changed();
      return current();
    }
    function insertAfterCurrent(list, key, anchor) {
      const at = anchor >= 0 ? anchor + 1 : list.length;
      list.splice(at, 0, key);
    }
    // first: the list is waiting and nothing plays yet, so the song goes to
    // the front and becomes the one a start begins with.
    function playNext(track, { first = false } = {}) {
      if (!validTrack(track)) return null;
      const key = admit(track);
      if (pos < 0) { seq = [key]; base = [key]; pos = 0; changed(); return entry(key); }
      if (first) {
        seq.splice(pos, 0, key);
        base.splice(Math.max(0, base.indexOf(seq[pos + 1])), 0, key);
      } else {
        insertAfterCurrent(seq, key, pos);
        insertAfterCurrent(base, key, base.indexOf(seq[pos]));
      }
      changed();
      return entry(key);
    }
    // A listener chose this occurrence. An unknown or removed key changes nothing.
    function select(key) {
      const at = seq.indexOf(key);
      if (at < 0) return null;
      if (at !== pos) { pos = at; changed(); }
      return current();
    }
    function add(track) {
      if (!validTrack(track)) return null;
      const key = admit(track);
      seq.push(key); base.push(key);
      if (pos < 0) pos = 0;
      changed();
      return entry(key);
    }
    // index counts positions in the upcoming list. The current song stays put.
    function move(key, index) {
      const from = seq.indexOf(key);
      if (from <= pos || !Number.isInteger(index)) return false;
      seq.splice(from, 1);
      const to = Math.max(pos + 1, Math.min(seq.length, pos + 1 + index));
      seq.splice(to, 0, key);
      if (!shuffle) base = seq.slice();
      changed();
      return true;
    }
    // A waiting list has no song playing, so any entry can become the first.
    function lead(key) {
      const from = seq.indexOf(key);
      if (from < 0 || from === pos) return false;
      seq.splice(from, 1);
      seq.splice(pos, 0, key);
      if (!shuffle) base = seq.slice();
      changed();
      return true;
    }
    // Removing the current song makes the following one current. The caller
    // decides whether to load it; nothing here touches the media element.
    function remove(key) {
      const at = seq.indexOf(key);
      if (at < 0) return { removed: false, current: false };
      const wasCurrent = at === pos;
      seq.splice(at, 1);
      base = base.filter(k => k !== key);
      if (at < pos) pos--;
      if (pos >= seq.length) pos = seq.length - 1;
      forget(key);
      changed();
      return { removed: true, current: wasCurrent };
    }
    // A new name for the same list. Songs, order and place stay.
    function retitle(value) { context = value; changed(); }
    function setRepeat(mode) {
      if (!REPEATS.includes(mode) || mode === repeat) return false;
      repeat = mode; changed(); return true;
    }
    function setShuffle(on) {
      on = !!on;
      if (on === shuffle) return false;
      shuffle = on;
      const cur = seq[pos];
      if (on) {
        seq = cur ? [...seq.slice(0, pos + 1), ...shuffled(seq.slice(pos + 1), random)] : seq;
      } else {
        seq = base.slice();
        pos = cur ? seq.indexOf(cur) : -1;
      }
      changed();
      return true;
    }
    function snapshot() {
      return {
        v: 1, pos, repeat, shuffle, revision, context,
        seq: seq.map(key => ({ key, track: tracks.get(key) })),
        base: base.slice(),
      };
    }
    // A snapshot from storage is untrusted. Anything inconsistent restores nothing.
    function restore(snap) {
      if (!snap || snap.v !== 1 || !Array.isArray(snap.seq) || !Array.isArray(snap.base)) return false;
      const items = snap.seq.filter(e => e && typeof e.key === "string" && validTrack(e.track));
      const keys = items.map(e => e.key);
      if (items.length !== snap.seq.length || new Set(keys).size !== keys.length ||
          snap.base.length !== keys.length || !snap.base.every(k => keys.includes(k)) ||
          !Number.isInteger(snap.pos) || snap.pos < -1 || snap.pos >= keys.length ||
          (keys.length && snap.pos < 0) || !REPEATS.includes(snap.repeat)) return false;
      tracks.clear();
      for (const e of items) tracks.set(e.key, e.track);
      seq = keys; base = snap.base.slice(); pos = snap.pos;
      repeat = snap.repeat; shuffle = !!snap.shuffle; context = snap.context ?? null;
      changed();
      return true;
    }
    function view() {
      return {
        items: seq.map(key => ({ key, track: tracks.get(key) })), index: pos,
        repeat, shuffle, revision, lineup, context,
      };
    }
    return {
      replace, current, upcoming, advance, back, playNext, add, select, move, lead, remove, retitle,
      setRepeat, setShuffle, snapshot, restore, view,
      get revision() { return revision; }, get repeat() { return repeat; },
      get shuffle() { return shuffle; }, get length() { return seq.length; },
      get index() { return pos; }, get context() { return context; },
    };
  }

  /* ------------------------------------------------------------ diagnostics */
  // A local ring of player events. Nothing leaves the device unless the
  // listener copies the report. Paths keep no query strings or listener ids.
  function createJournal({ limit = 200, now = () => Date.now() } = {}) {
    const rows = [];
    const scrub = value => typeof value === "string"
      ? value.replace(/^blob:.*$/, "blob:").replace(/\?.*$/, "").replace(/[a-f0-9]{24,}/gi, "…").slice(0, 160)
      : value;
    function note(kind, detail = {}) {
      const clean = {};
      for (const [k, v] of Object.entries(detail || {}))
        if (v === null || ["string", "number", "boolean"].includes(typeof v)) clean[k] = scrub(v);
      rows.push({ t: now(), kind, ...clean });
      if (rows.length > limit) rows.splice(0, rows.length - limit);
    }
    return { note, rows: () => rows.slice(), clear: () => { rows.length = 0; } };
  }

  /* ------------------------------------------------------------ engine */
  const OBSERVED = ["idle", "preparing", "buffering", "playing", "paused", "interrupted", "ended", "error"];

  // Recovery escalates one stage per check: wait, play again, reload the same
  // source at the remembered position, then ask the listener. It never
  // changes the song and never resumes a pause the listener chose.
  const RECOVERY = { stallMs: 6000, maxReloads: 2, backoffMs: [4000, 12000] };

  function createEngine(media, options = {}) {
    const now = options.now || (() => Date.now());
    const journal = options.journal || createJournal({ now });
    const recovery = { ...RECOVERY, ...(options.recovery || {}) };
    const listeners = new Set();
    let generation = 0, desired = "stopped", desiredBy = "init", observed = "idle", reason = "none";
    let source = null;          // {key, url, at, generation}
    let pendingSeek = null, endedGeneration = -1, pausing = 0;
    let lastPosition = 0, lastProgressAt = now(), stage = 0, reloads = 0, nextRecoveryAt = 0;
    let lastPlayError = null;

    function snapshot() {
      return {
        generation, desired, desiredBy, observed, reason,
        key: source?.key ?? null,
        position: Number.isFinite(media.currentTime) ? media.currentTime : 0,
        duration: Number.isFinite(media.duration) ? media.duration : null,
        stage, playError: lastPlayError,
      };
    }
    function emit() { const s = snapshot(); for (const f of listeners) { try { f(s); } catch { /* a view error must not stop audio */ } } }
    function set(next, why) {
      if (!OBSERVED.includes(next)) return;
      if (next === observed && why === reason) return;
      observed = next; reason = why ?? reason;
      journal.note("observed", { state: next, reason: reason, key: source?.key ?? null, gen: generation });
      emit();
    }
    function resetProgress() {
      lastPosition = media.currentTime || 0; lastProgressAt = now();
      stage = 0; nextRecoveryAt = 0;
    }

    function attemptPlay(gen, why) {
      lastPlayError = null;
      let attempt;
      try { attempt = media.play(); }
      catch (error) { attempt = Promise.reject(error); }
      journal.note("play", { gen, why });
      return Promise.resolve(attempt).then(() => {
        if (gen !== generation) return false;
        return true;
      }, error => {
        if (gen !== generation) return false;
        const name = error?.name || "Error";
        if (name === "AbortError") return false; // a newer load replaced this one
        lastPlayError = name;
        journal.note("play-failed", { gen, name });
        if (name === "NotAllowedError") {
          // The browser needs a fresh gesture. Keep the listener's wish visible.
          set("paused", "needs-gesture");
          options.onNeedsGesture?.(snapshot());
        } else if (name === "NotSupportedError") {
          set("error", "unsupported");
          options.onError?.(snapshot());
        } else set("error", "play-failed");
        return false;
      });
    }

    // A minimal source switch for a boundary: set src and play in the same task.
    function load({ key, url, at = 0, play = true, why = "load" } = {}) {
      if (!url) return null;
      const gen = ++generation;
      const previous = source?.key ?? null;
      source = { key: key ?? url, url, at, generation: gen };
      pendingSeek = at > 0 ? at : null;
      endedGeneration = -1; reloads = 0;
      if (play) { desired = "playing"; desiredBy = why; }
      set("preparing", why);
      let same = false;
      // A failed element must fetch again, even for the same address.
      try { same = media.getAttribute?.("src") === url && !media.ended && !media.error; } catch { same = false; }
      if (!same) media.src = url;
      else if (previous !== source.key) {
        // The same recording as another occurrence starts at its own offset.
        // Reloading the same key keeps its place, so a live airing stays aligned.
        const start = Math.max(0, Number(at) || 0);
        if (media.readyState >= 1) {
          pendingSeek = null;
          try { media.currentTime = start; } catch { pendingSeek = start; }
        } else pendingSeek = start;
      }
      resetProgress();
      if (play) attemptPlay(gen, why);
      return gen;
    }
    // The sound already playing becomes another occurrence. Nothing reloads.
    function adopt(key) { if (source) source.key = key; }
    function play(by = "user") {
      desired = "playing"; desiredBy = by;
      options.configureAudioSession?.();
      if (!source) return Promise.resolve(false);
      resetProgress();
      if (!media.paused && !media.ended) return Promise.resolve(true);
      return attemptPlay(generation, by);
    }
    function pause(by = "user") {
      desired = by === "stop" ? "stopped" : "paused"; desiredBy = by;
      if (!media.paused) { pausing++; media.pause(); }
      set("paused", by);
    }
    // The page accepted a pause it did not ask for. Keep the observed reason.
    function release(by = "system") {
      desired = "paused"; desiredBy = by;
      emit();
    }
    function stop(by = "user") {
      pause("stop");
      desiredBy = by;
      generation++;
      source = null;
      try { media.removeAttribute("src"); media.load(); } catch { /* nothing loaded */ }
      set("idle", by);
    }
    function seek(seconds) {
      if (!Number.isFinite(seconds) || !source) return;
      if (media.readyState >= 1) media.currentTime = Math.max(0, seconds);
      else pendingSeek = Math.max(0, seconds);
      resetProgress();
    }

    const on = (type, f) => media.addEventListener(type, f);
    on("loadedmetadata", () => {
      if (pendingSeek !== null && source) {
        const at = pendingSeek; pendingSeek = null;
        try { media.currentTime = at; } catch { /* the browser will report it */ }
      }
    });
    on("playing", () => { resetProgress(); set("playing", desiredBy); });
    on("waiting", () => { if (desired === "playing") set("buffering", "waiting"); });
    on("stalled", () => journal.note("stalled", { gen: generation, at: Math.round(media.currentTime || 0) }));
    on("pause", () => {
      if (pausing > 0) { pausing--; return; }
      if (media.ended) return;
      // A source that failed stops the element too. That is an error, not an interruption.
      if (media.error || observed === "error") return;
      // Nobody here asked for this pause: the system, another app or a
      // disconnected headset did. Keep the wish, but do not fight for focus.
      if (desired === "playing") set("interrupted", "system");
    });
    on("ended", () => {
      if (endedGeneration === generation || !source) return;
      endedGeneration = generation;
      set("ended", "ended");
      options.onEnded?.(source.key, generation);
    });
    on("error", () => {
      const code = media.error?.code;
      journal.note("media-error", { gen: generation, code: code ?? null });
      if (!source) return;
      set("error", code === 4 ? "unsupported" : "network");
    });
    on("timeupdate", () => {
      // Only forward motion is progress. A reload or seek moves the clock without playing.
      const t = media.currentTime || 0;
      if (t > lastPosition + 0.05) { lastPosition = t; lastProgressAt = now(); stage = 0; }
    });
    on("seeking", () => { lastPosition = media.currentTime || 0; lastProgressAt = now(); });

    // Called on an interval while the page can run, and on lifecycle events.
    // Returns the action taken, for tests and the diagnostics view.
    function check({ remote = false } = {}) {
      if (!source || desired !== "playing" || remote) return "idle";
      if (media.paused || media.ended || media.seeking) return "idle";
      const t = now();
      const position = media.currentTime || 0;
      if (position > lastPosition + 0.05) { lastPosition = position; lastProgressAt = t; stage = 0; return "ok"; }
      if (stage === 3) return "asked"; // only Play or a new song restarts recovery
      if (t - lastProgressAt < recovery.stallMs || t < nextRecoveryAt) return "waiting";
      // Frozen but unpaused: escalate one stage at a time.
      if (stage === 0) {
        stage = 1; nextRecoveryAt = t + recovery.stallMs;
        set("buffering", "stalled");
        journal.note("recover", { stage: "wait", gen: generation });
        return "wait";
      }
      if (stage === 1) {
        stage = 2; nextRecoveryAt = t + recovery.stallMs;
        journal.note("recover", { stage: "play", gen: generation });
        attemptPlay(generation, "recover");
        return "play";
      }
      if (reloads < recovery.maxReloads) {
        const gen = generation;
        const at = options.positionFor?.(source.key) ?? lastPosition;
        reloads++;
        stage = 2; nextRecoveryAt = t + (recovery.backoffMs[reloads - 1] ?? recovery.backoffMs.at(-1));
        journal.note("recover", { stage: "reload", gen, at: Math.round(at) });
        pendingSeek = at > 0 ? at : null;
        lastPosition = at; lastProgressAt = t;
        const url = options.refresh?.(source.key) || source.url;
        source.url = url;
        media.src = url;
        attemptPlay(gen, "reload");
        return "reload";
      }
      stage = 3;
      journal.note("recover", { stage: "ask", gen: generation });
      set("error", "stalled");
      options.onNeedsGesture?.(snapshot());
      return "ask";
    }

    return {
      load, adopt, play, pause, release, stop, seek, check, journal,
      state: snapshot,
      subscribe(f) { listeners.add(f); return () => listeners.delete(f); },
      isCurrent: gen => gen === generation,
      get generation() { return generation; },
      get key() { return source?.key ?? null; },
      get desired() { return desired; },
    };
  }

  /* ------------------------------------------------------------ system integration */
  // Audio Session is experimental. Ask for the playback category before the
  // first sound and again after an interruption; never on a timer.
  function configureAudioSession(nav = root?.document ? root.navigator : undefined) {
    try {
      if (nav && "audioSession" in nav && nav.audioSession && nav.audioSession.type !== "playback") {
        nav.audioSession.type = "playback";
        return true;
      }
    } catch { /* unsupported in this state */ }
    return false;
  }

  const ACTIONS = ["play", "pause", "stop", "nexttrack", "previoustrack", "seekto", "seekbackward", "seekforward"];
  // Each handler is registered separately; a browser may reject any one of them.
  function bindMediaSession(session, handlers = {}, { Metadata = root?.MediaMetadata } = {}) {
    if (!session) return { metadata() {}, state() {}, position() {}, release() {} };
    const bound = new Set();
    function update(map) {
      for (const action of ACTIONS) {
        const f = map[action];
        try {
          session.setActionHandler(action, f ? details => f(details || {}) : null);
          if (f) bound.add(action); else bound.delete(action);
        } catch { bound.delete(action); }
      }
    }
    update(handlers);
    let lastPosition = null;
    return {
      actions: () => [...bound],
      handlers: update,
      metadata(track, artwork) {
        if (!track || typeof Metadata !== "function") return;
        try {
          session.metadata = new Metadata({
            title: track.title || "Untitled", artist: track.artist || "Jellyfish Jam",
            album: track.album || "Jellyfish Jam", artwork: artwork || [],
          });
        } catch { /* metadata is optional */ }
      },
      // Mirror the observed state, never the wish.
      state(observed) {
        const value = observed === "playing" ? "playing" : observed === "idle" ? "none" : "paused";
        try { session.playbackState = value; } catch {}
      },
      // Only finite, in-range values; skip repeats within half a second of drift.
      position({ duration, position, rate = 1 } = {}, force = false) {
        if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(position) || !(rate > 0)) {
          if (lastPosition) { try { session.setPositionState?.(); } catch {} lastPosition = null; }
          return false;
        }
        const at = Math.max(0, Math.min(duration, position));
        if (!force && lastPosition && lastPosition.duration === duration && lastPosition.rate === rate &&
            Math.abs(lastPosition.position + (Date.now() - lastPosition.when) / 1000 * rate - at) < 0.5) return false;
        try { session.setPositionState?.({ duration, position: at, playbackRate: rate }); }
        catch { return false; }
        lastPosition = { duration, position: at, rate, when: Date.now() };
        return true;
      },
      release() {
        update({});
        try { session.metadata = null; session.playbackState = "none"; } catch {}
      },
    };
  }

  // A pause nobody here asked for may end by itself only when the audio
  // session also reported an interruption at that moment, as a call does.
  // An unplugged headset reports no session interruption, so it never comes
  // back on the speaker. A chosen Pause or Stop clears what is pending.
  function createInterruption({ now = () => Date.now(), windowMs = 120000, pairMs = 10000 } = {}) {
    let pausedAt = null, sessionAt = null;
    return {
      paused() { pausedAt = now(); },
      // Returns true once, when an interrupted session becomes active again.
      session(state) {
        if (state === "interrupted") { sessionAt = now(); return false; }
        if (state !== "active") return false;
        const resume = pausedAt !== null && sessionAt !== null && Math.abs(sessionAt - pausedAt) <= pairMs &&
          now() - pausedAt < windowMs;
        pausedAt = sessionAt = null;
        return resume;
      },
      clear() { pausedAt = sessionAt = null; },
      get pending() { return pausedAt !== null; },
    };
  }

  // One audible tab per browser profile. A tab that starts sound tells the
  // others; they pause as interrupted. No lock is held, so a frozen tab
  // cannot block playback elsewhere.
  function createOwnership({ name = "jj-playback", id, Channel = root?.document ? root.BroadcastChannel : undefined, onYield } = {}) {
    const self = id || Math.random().toString(36).slice(2);
    let channel = null;
    try { channel = Channel ? new Channel(name) : null; } catch { channel = null; }
    if (channel) channel.onmessage = event => {
      const data = event?.data;
      if (data?.type === "claim" && data.id !== self) onYield?.(data);
    };
    return {
      id: self,
      claim(kind = "audio") { try { channel?.postMessage({ type: "claim", id: self, kind, at: Date.now() }); } catch {} },
      close() { try { channel?.close(); } catch {} channel = null; },
      get available() { return !!channel; },
    };
  }

  /* ------------------------------------------------------------ persisted session */
  // Version 1. Older or unreadable snapshots are dropped, never half-applied.
  const SESSION_VERSION = 1, SESSION_MAX_AGE = 7 * 24 * 3600 * 1000;
  // storage may be a function: reading window.localStorage itself can throw.
  const storageOf = storage => typeof storage === "function" ? storage() : storage;
  function readSession(storage, key, now = Date.now()) {
    try {
      const raw = storageOf(storage)?.getItem(key);
      if (!raw) return null;
      const snap = JSON.parse(raw);
      if (!snap || snap.v !== SESSION_VERSION || !Number.isFinite(snap.at) || now - snap.at > SESSION_MAX_AGE || snap.at > now + 60000) return null;
      if (!Number.isFinite(snap.position) || snap.position < 0) return null;
      return snap;
    } catch { return null; }
  }
  function writeSession(storage, key, snap, now = Date.now()) {
    try {
      const store = storageOf(storage);
      if (!store) return false;
      store.setItem(key, JSON.stringify({ ...snap, v: SESSION_VERSION, at: now }));
      return true;
    } catch { return false; }
  }

  function capabilities(win = root) {
    const nav = win?.navigator || {};
    const audio = win?.document?.createElement?.("audio");
    const can = type => { try { return audio?.canPlayType?.(type) || ""; } catch { return ""; } };
    return {
      mediaSession: !!nav.mediaSession,
      positionState: !!nav.mediaSession?.setPositionState,
      audioSession: "audioSession" in nav,
      broadcastChannel: typeof win?.BroadcastChannel === "function",
      webLocks: !!nav.locks,
      remotePlayback: !!audio && "remote" in audio,
      airplay: typeof win?.WebKitPlaybackTargetAvailabilityEvent === "function",
      serviceWorker: !!nav.serviceWorker?.controller,
      standalone: !!win?.matchMedia?.("(display-mode: standalone)")?.matches || nav.standalone === true,
      mp3: can("audio/mpeg"), flac: can("audio/flac"),
      storagePersisted: null,
    };
  }

  const api = {
    createQueue, createEngine, createJournal, configureAudioSession, bindMediaSession,
    createOwnership, createInterruption, readSession, writeSession, capabilities, RECOVERY, SESSION_VERSION,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root && root.document) root.jamPlayback = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : null));
