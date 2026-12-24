/* Public downloads live in this browser. The page writes whole songs, the
   worker can read a recording, and neither persists an API response. */
(function (host) {
  "use strict";
  const validId = id => typeof id === "string" && /^[a-f0-9]{16}$/.test(id);
  const publicTrack = track => validId(track?.id) && !("station" in track) && !track.private && !track.room;
  const playable = track => publicTrack(track) && typeof track.title === "string" && track.title.trim() &&
    Number.isFinite(track.durationSec) && track.durationSec > 0;
  const audioType = type => /^audio\/(mpeg|flac)$/.test(type);
  class DownloadError extends Error {}
  // A song that can't fit, with its verified size, so it waits for space
  // instead of being fetched again.
  class LimitError extends DownloadError {
    constructor(bytes) { super("This song doesn’t fit in your download limit."); this.bytes = bytes; }
  }
  // No room on the device. Every later song would fail the same way.
  class FullError extends DownloadError {
    constructor() { super("This device’s storage is full. Free up space, then try again."); }
  }
  const unavailable = () => new DownloadError("Only songs in the public library can be downloaded.");
  function explain(error) {
    if (error instanceof DownloadError) return error;
    if (error?.name === "QuotaExceededError") return new FullError();
    return new DownloadError("Couldn’t use downloads. Check this browser’s storage settings and try again.");
  }

  // One IndexedDB record is the commit boundary for title, lyrics, artwork
  // and bytes. In particular an individual put's success precedes commit.
  function store(operation, value) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open("jj-downloads", 1);
      let blocked = false;
      open.onupgradeneeded = () => open.result.createObjectStore("songs", {keyPath: "track.id"});
      open.onerror = () => reject(open.error);
      open.onblocked = () => {
        blocked = true;
        reject(new DownloadError("Close other radio tabs and try again."));
      };
      open.onsuccess = () => {
        const db = open.result;
        if (blocked) return db.close();
        try {
          const write = operation === "put" || operation === "delete";
          const tx = db.transaction("songs", write ? "readwrite" : "readonly");
          const songs = tx.objectStore("songs");
          const request = operation === "getAll" ? songs.getAll() : songs[operation](value);
          tx.oncomplete = () => resolve(request.result);
          tx.onabort = () => reject(tx.error);
        } catch (error) { reject(error); }
        finally { db.close(); }
      };
    });
  }
  function complete(row) {
    return playable(row?.track) && row.audio instanceof Blob && audioType(row.audio.type) &&
      row.audio.size > 0 && row.audio.size === row.track.bytes;
  }
  // Rows saved before automatic rules carry no mark. The listener chose each
  // of them, so they stay protected.
  const kept = row => row.keep !== false;
  async function file(id) {
    if (!validId(id)) return;
    const row = await store("get", id);
    if (complete(row)) return row;
  }

  function listeningData(data, id) {
    const song = data?.tracks?.[0];
    if (!Array.isArray(data?.tracks) || data.tracks.length !== 1 || song?.id !== id || !playable(song))
      throw unavailable();
    const track = {id, title:song.title, durationSec:song.durationSec};
    if (Number.isFinite(song.airedAt)) track.airedAt = song.airedAt;
    for (const key of ["tags", "lyrics", "studioVersion"])
      if (typeof song[key] === "string") track[key] = song[key];
    if (Array.isArray(song.timings)) {
      track.timings = song.timings.filter(line => typeof line?.text === "string")
        .map(({text, start, end, measured}) => Number.isFinite(start) && Number.isFinite(end)
          ? {text, start, end, measured:measured === true} : {text});
    }
    return track;
  }

  // Check readable audio metadata and catalog duration without playing or
  // decoding an entire album into memory. A short transfer is never a song.
  function checkAudio(blob, seconds) {
    return new Promise((resolve, reject) => {
      const audio = document.createElement("audio");
      const url = URL.createObjectURL(blob);
      const timer = setTimeout(() => finish(false), 15000);
      function finish(ok) {
        clearTimeout(timer);
        audio.onloadedmetadata = audio.onerror = null;
        audio.removeAttribute("src");
        audio.load();
        URL.revokeObjectURL(url);
        if (ok) resolve();
        else reject(new DownloadError("This recording couldn’t be opened here. Try downloading it again."));
      }
      audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) && audio.duration > 0 &&
        Math.abs(audio.duration - seconds) <= Math.max(2, seconds * .02));
      audio.onerror = () => finish(false);
      audio.preload = "metadata";
      audio.src = url;
    });
  }

  // Read the body in pieces so a listener can see progress and pause. The
  // song is only a song when every byte the server promised has arrived.
  // A transfer that goes quiet is abandoned, so it can't hold up the queue.
  async function body(response, progress, signal, quietMs) {
    const total = Number(response.headers.get("Content-Length")) || 0;
    const type = (response.headers.get("Content-Type") || "").split(";")[0].trim();
    if (!response.body?.getReader || !progress) return response.blob();
    const reader = response.body.getReader(), parts = [];
    let received = 0;
    progress(0, total);
    for (;;) {
      if (signal?.aborted) { reader.cancel().catch(() => {}); throw signal.reason || Error("aborted"); }
      let quiet = false;
      const timer = setTimeout(() => { quiet = true; reader.cancel().catch(() => {}); }, quietMs);
      let chunk;
      try { chunk = await reader.read(); }
      finally { clearTimeout(timer); }
      if (quiet) throw Error("stalled");
      const { done, value } = chunk;
      if (done) break;
      parts.push(value);
      received += value.byteLength;
      progress(received, total);
    }
    return new Blob(parts, { type });
  }

  async function download(id, io, options = {}) {
    const { progress, signal } = options;
    const get = (path, timeout) => {
      const limits = [globalThis.AbortSignal?.timeout?.(timeout), signal].filter(Boolean);
      return io.fetch(path, {
        credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
        signal: limits.length > 1 && AbortSignal.any ? AbortSignal.any(limits) : limits[0],
      });
    };
    try {
      // Take identity alone from the caller. Only an anonymous catalog
      // lookup can supply the metadata, even on a paired browser.
      const info = await get("/api/library?ids=" + id, 15000);
      if (info.status !== 200) throw unavailable();
      const data = await info.json();
      const track = listeningData(data, id);
      const response = await get("/audio/" + id + "?replay=1", 600000);
      if (response.status !== 200 || response.headers.has("Content-Range")) throw Error();
      // A trustworthy length that can't fit is enough. Don't read the body.
      const promised = Number(response.headers.get("Content-Length"));
      if (options.budget !== undefined && !response.headers.has("Content-Encoding") && promised > options.budget) {
        response.body?.cancel?.().catch(() => {});
        throw new LimitError(promised);
      }
      const audio = await body(response, progress, signal, io.quietMs ?? 60000);
      const length = response.headers.get("Content-Length");
      if (!audioType(audio.type) || !audio.size ||
          (length !== null && !response.headers.has("Content-Encoding") && Number(length) !== audio.size))
        throw Error();
      await io.check(audio, track.durationSec);
      let artwork;
      if (data.tracks[0].cover) {
        try {
          const cover = await get("/cover/" + id, 5000);
          if (cover.status === 200 && /^image\/(png|jpeg|webp)$/.test(cover.headers.get("Content-Type")))
            artwork = await cover.blob();
        } catch { /* The app icon can stand in for missing artwork. */ }
      }
      return {track:{...track, bytes:audio.size, downloadedAt:Date.now()}, audio, artwork};
    } catch (error) {
      if (signal?.aborted) throw new DownloadError("Paused.");
      if (error instanceof DownloadError) throw error;
      throw new DownloadError("Download interrupted. Check your connection and try again.");
    }
  }

  // An older worker may still own this tab. A registration alone cannot
  // promise that a fresh launch without the network has a player to open.
  function ready() {
    return new Promise((resolve, reject) => {
      const sw = navigator.serviceWorker;
      if (!sw) return reject(new DownloadError("Offline playback needs a browser with service workers and a secure connection."));
      const channel = new MessageChannel();
      const timer = setTimeout(() => finish(false), 6000);
      function finish(ok) {
        clearTimeout(timer);
        channel.port1.close();
        if (ok) resolve();
        else reject(new DownloadError("The offline player isn’t ready. Close all radio tabs, reopen the app online and try again."));
      }
      channel.port1.onmessage = event => finish(event.data === true);
      sw.ready.then(registration => {
        registration.active.postMessage("jj:downloads-ready", [channel.port2]);
      }).catch(() => finish(false));
    });
  }

  function createDownloads(io) {
    const listeners = new Set(), pending = new Map();
    function changed() {
      for (const listener of listeners) {
        try { listener(); } catch { /* An observer cannot roll back a committed song. */ }
      }
    }
    io.listen?.(changed);

    // Serialize changes to a single song. An earlier slow save cannot undo
    // a later removal. Web Locks extends that ordering across open tabs.
    async function change(id, fn) {
      if (!validId(id)) throw unavailable();
      const previous = pending.get(id) || Promise.resolve();
      const next = previous.catch(() => {}).then(() => io.locks ? io.locks.request("jj-song-" + id, fn) : fn());
      pending.set(id, next);
      try { return await next; }
      catch (error) { throw explain(error); }
      finally { if (pending.get(id) === next) pending.delete(id); }
    }

    async function rows() {
      try { return await io.store("getAll"); }
      catch (error) { throw explain(error); }
    }
    async function files() {
      return (await rows()).filter(complete).sort((a,b) => b.track.downloadedAt - a.track.downloadedAt);
    }
    // An interrupted write leaves nothing. A row that fails its checks is
    // never played, but it is counted so the listener can clear it.
    async function inventory() {
      const all = await rows();
      return {
        files: all.filter(complete).sort((a,b) => b.track.downloadedAt - a.track.downloadedAt),
        damaged: all.filter(row => !complete(row)).map(row => row?.track?.id).filter(validId),
      };
    }
    return {
      files, inventory,
      list: async () => (await files()).map(row => ({...row.track, keep:kept(row), via:row.via || []})),
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      // A listener's Download is kept until they remove it. A rule saves
      // with keep:false and records why, so the copy can be released later.
      async save(song, options = {}) {
        if (!publicTrack(song)) throw unavailable();
        const id = song.id, keep = options.keep !== false;
        const via = Array.isArray(options.via) ? options.via.filter(v => typeof v === "string").slice(0, 8) : [];
        return change(id, async () => {
          await io.ready();
          const existing = await io.store("get", id);
          if (complete(existing)) {
            if (keep && !kept(existing)) {
              await io.store("put", {...existing, keep:true});
              changed();
              io.notify?.();
            }
            return;
          }
          // An estimate can be wrong. Check real sizes against what is on
          // the device now, before reading and again before committing.
          const automatic = !keep && options.limitBytes !== undefined;
          const used = async () => (await io.store("getAll"))
            .filter(other => complete(other) && !kept(other) && other.track.id !== id)
            .reduce((n, other) => n + other.audio.size + (other.artwork?.size || 0), 0);
          const row = await download(id, io, automatic ? {...options, budget:options.limitBytes - await used()} : options);
          if (automatic) {
            const bytes = row.audio.size + (row.artwork?.size || 0);
            if (await used() + bytes > options.limitBytes) throw new LimitError(bytes);
          }
          await io.store("put", {...row, keep, via: keep ? ["manual"] : via});
          changed();
          io.notify?.();
        });
      },
      // Protect a copy a rule saved, or release the protection again.
      mark(id, keep) {
        return change(id, async () => {
          const row = await io.store("get", id);
          if (!complete(row) || kept(row) === keep) return;
          await io.store("put", {...row, keep});
          changed();
          io.notify?.();
        });
      },
      remove(id) {
        return change(id, async () => {
          await io.store("delete", id);
          changed();
          io.notify?.();
        });
      },
      // Automatic cleanup reads the row again under the song's lock, so a
      // Keep pressed a moment earlier, in any tab, always wins.
      release(id) {
        return change(id, async () => {
          const row = await io.store("get", id);
          if (!row || kept(row)) return false;
          await io.store("delete", id);
          changed();
          io.notify?.();
          return true;
        });
      },
    };
  }

  // Which wanted songs to save next, which rolled off the recent shelf and
  // which stay but no longer match a rule. Kept songs are never released.
  // wants are in priority order; each is {id, track, reasons:[...]}.
  function plan({rows, wants, limitBytes, settled}) {
    const have = new Map(rows.map(row => [row.track.id, row]));
    const wanted = new Map();
    for (const want of wants) {
      if (!validId(want?.id)) continue;
      const known = wanted.get(want.id);
      if (known) known.reasons = [...new Set([...known.reasons, ...want.reasons])];
      else wanted.set(want.id, {...want, reasons:[...want.reasons]});
    }
    let automatic = 0;
    const roll = [], loose = [];
    const bytesOf = row => (row.audio?.size || row.track.bytes || 0) + (row.artwork?.size || 0);
    for (const row of rows) {
      if (kept(row)) continue;
      if (wanted.has(row.track.id)) { automatic += bytesOf(row); continue; }
      // Only the recent shelf is rolling. Liked and playlist copies wait for
      // the listener to free them, and use the limit until then.
      const via = row.via || [];
      if (settled && via.length && via.every(v => v === "recent")) roll.push(row.track.id);
      else { loose.push(row.track.id); automatic += bytesOf(row); }
    }
    const save = [], over = [];
    let pending = 0, unknown = 0;
    for (const want of wanted.values()) {
      if (have.has(want.id)) continue;
      const bytes = Number.isFinite(want.track?.bytes) && want.track.bytes > 0 ? want.track.bytes : null;
      const guess = bytes ?? estimate(want.track);
      if (automatic + pending + guess > limitBytes) { over.push(want.id); continue; }
      pending += guess;
      if (bytes === null) unknown++;
      save.push(want);
    }
    return {save, over, roll, loose, automatic, pending, unknown, wanted};
  }
  // Without a known size, assume a lossless master: a generous guess keeps
  // the limit honest. The interface labels it as approximate.
  function estimate(track) {
    const seconds = Number.isFinite(track?.durationSec) && track.durationSec > 0 ? track.durationSec : 240;
    return Math.round(seconds * 120000);
  }

  // The types that answer "is this mobile data?" one way or the other.
  const METERED = ["cellular", "bluetooth", "wimax"], UNMETERED = ["wifi", "ethernet"];
  // Automatic saving waits only when the browser says the connection is
  // metered. Many browsers, and Android behind some VPNs, can't say. There,
  // switching Keep offline on is the listener's answer. A one-off override
  // covers the current queue.
  function network(nav, rules = {}, override = false) {
    if (nav?.onLine === false) return {ok:false, reason:"Waiting for a connection"};
    const connection = nav?.connection;
    if (connection?.saveData && !override) return {ok:false, reason:"Data Saver is on", override:true};
    if (rules.mobile || override || UNMETERED.includes(connection?.type)) return {ok:true};
    if (METERED.includes(connection?.type)) return {ok:false, reason:"Waiting for Wi-Fi", override:true};
    return {ok:true, unsure:true};
  }

  // One automatic transfer at a time, never during a pause, a Data Saver
  // hold, an unconfirmed connection or while the music is still loading.
  function createKeeper(io) {
    const listeners = new Set(), failed = new Map();
    const state = {status:"off", reason:"", current:null, done:0, total:0, over:0, roll:0, loose:[], paused:false, override:false, retrying:false};
    let active = null, again = false, controller = null, timer = 0, consent = new Set(), waiting = [];
    let later = 0, unreached = false;
    // full holds how many copies there were when storage ran out.
    let full = null, revived = -Infinity, reviving = 0;
    const sizes = new Map(); // verified sizes of songs that did not fit
    const emit = () => listeners.forEach(fn => { try { fn(state); } catch { /* observers stay optional */ } });
    function set(change) { Object.assign(state, change); emit(); }

    // A second request during a run joins it and asks for one more pass.
    function run() {
      if (active) { again = true; return active; }
      active = work().finally(() => { active = null; });
      return active;
    }
    async function work() {
      // A song that fails waits for the next run, so one bad file can't
      // hold up the rest or retry in a tight loop.
      const skip = new Set();
      const loop = async () => {
        do {
          again = false;
          await pass(skip);
        } while (again);
      };
      try {
        // One tab at a time does automatic work, so two tabs can't both
        // fill the same limit.
        if (io.locks) await io.locks.request("jj-keeper", {ifAvailable:true}, async lock => {
          if (lock) await loop();
          else set({status:"waiting", reason:"Downloading in another Jellyfish Jam tab", current:null, canOverride:false});
        });
        else await loop();
        // A dropped transfer or an unreachable library is tried again on its
        // own, a bounded number of times for each song.
        clearTimeout(later);
        const retrying = unreached || [...skip].some(id => (failed.get(id)?.tries || 0) < 3);
        if (retrying) {
          later = setTimeout(() => run().catch(() => {}), io.retryMs ?? 30000);
          later?.unref?.();
        }
        set({retrying});
      } catch { set({status:"error", reason:"Couldn’t check downloads on this device.", current:null}); }
    }
    async function pass(skip) {
      const wants = await io.wants();
      unreached = !!wants.retry;
      if (!wants.active) { consent.clear(); set({status:"off", reason:"", current:null, done:0, total:0, over:0}); return; }
      if (wants.reason) { set({status:"waiting", reason:wants.reason, current:null, canOverride:false}); return; }
      let rows;
      try { rows = await io.downloads.files(); }
      catch (error) { set({status:"error", reason:error.message}); return; }
      // A size learned from a real transfer replaces the catalog's estimate.
      const items = wants.items.map(want => sizes.has(want.id)
        ? {...want, track:{...want.track, bytes:sizes.get(want.id)}} : want);
      const result = plan({rows, wants:items, limitBytes:wants.limitBytes, settled:wants.settled});
      for (const id of result.roll) {
        try { await io.downloads.release(id); } catch { /* a later pass retries */ }
      }
      const queue = result.save.filter(want => (failed.get(want.id)?.tries || 0) < 3 && !skip.has(want.id));
      const blocked = result.save.length - queue.length;
      set({total: state.done + queue.length, over:result.over.length, roll:result.roll.length,
        loose:result.loose, failed:blocked, pendingBytes:result.pending, unknown:result.unknown});
      waiting = queue.map(want => want.id);
      if (!queue.length) {
        consent.clear();
        set({status: result.over.length ? "limit" : blocked ? "failed" : "ready", reason:"", current:null,
          done:0, total:0, override:false});
        return;
      }
      // Freeing a download makes room. So may Try again, or reopening the page.
      if (full && rows.length >= full.rows) {
        set({status:"full", reason:full.reason, current:null});
        return;
      }
      full = null;
      if (state.paused) { set({status:"paused", reason:"Paused", current:null}); return; }
      if (io.busy?.()) { set({status:"waiting", reason:"Waiting while your music loads", current:null}); return; }
      // Download now covers the songs that were waiting when it was pressed,
      // never a song added later.
      const want = queue.find(item => consent.has(item.id)) || queue[0];
      const net = io.network(consent.has(want.id));
      if (!net.ok) { set({status:"waiting", reason:net.reason, canOverride:!!net.override, current:null}); return; }
      controller = new AbortController();
      set({status:"saving", reason:"", current:{id:want.id, title:want.track?.title || "", received:0, total:0}});
      try {
        await io.downloads.save(want.track, {
          keep:false, via:want.reasons, signal:controller.signal, limitBytes:wants.limitBytes,
          progress: (received, total) => set({current:{...state.current, received, total}}),
        });
        failed.delete(want.id);
        consent.delete(want.id);
        set({done: state.done + 1});
        again = true;
      } catch (error) {
        if (controller.signal.aborted) { set({status:"paused", reason:"Paused", current:null}); return; }
        if (error instanceof LimitError) {
          // Not a failure: it waits for space and is not fetched again.
          sizes.set(want.id, error.bytes);
          set({current:null});
          again = true;
          return;
        }
        if (error instanceof FullError) {
          full = {rows:(await io.downloads.files().catch(() => rows)).length, reason:error.message};
          set({status:"full", reason:full.reason, current:null});
          return;
        }
        const tries = (failed.get(want.id)?.tries || 0) + 1;
        failed.set(want.id, {tries, message:error.message});
        skip.add(want.id);
        set({current:null});
        again = true;
      } finally { controller = null; }
    }
    function kick(delay = 1500) {
      clearTimeout(timer);
      timer = setTimeout(() => run().catch(() => {}), delay);
      timer?.unref?.(); // A server-side check must not wait on a browser timer.
    }
    // The connection returned or the listener came back: songs that ran out of
    // tries get new ones. At most once per interval, and a signal that comes
    // sooner is held until then.
    function revive() {
      clearTimeout(reviving);
      if (!failed.size) return kick(0);
      const wait = revived + (io.reviveMs ?? 60000) - Date.now();
      if (wait > 0) {
        reviving = setTimeout(revive, wait);
        reviving?.unref?.();
        return kick(0);
      }
      revived = Date.now();
      failed.clear();
      kick(0);
    }
    return {
      state, run, kick, revive,
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      pause() { state.paused = true; consent.clear(); controller?.abort(); set({status:"paused", reason:"Paused", override:false}); },
      resume() { state.paused = false; kick(0); },
      // Switching a rule on tries what failed before. A pause stays until Resume.
      start() { failed.clear(); full = null; kick(0); },
      // An explicit one-off answer to an unconfirmed or metered connection,
      // for exactly the songs waiting now.
      now() { consent = new Set(waiting); state.override = consent.size > 0; state.paused = false; kick(0); },
      retry() { failed.clear(); full = null; kick(0); },
      failures: () => [...failed.entries()].map(([id, f]) => ({id, ...f})),
    };
  }

  function installControl(win) {
    const button = win.document.getElementById("installJam");
    const help = win.document.getElementById("installHelp");
    if (!button || !help) return;
    const nav = win.navigator;
    button.hidden = true;
    if (win.matchMedia("(display-mode: standalone)").matches || nav.standalone) {
      help.textContent = "";
      return;
    }
    if (/iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1))
      help.textContent = "In Safari, choose Share, then Add to Home Screen. Open the app there before downloading songs for it.";
    const instructions = help.textContent;
    let offer;
    win.addEventListener("beforeinstallprompt", event => {
      event.preventDefault();
      offer = event;
      help.textContent = "";
      button.hidden = false;
    });
    win.addEventListener("appinstalled", () => {
      offer = null;
      button.hidden = true;
      help.textContent = "";
    });
    button.onclick = async () => {
      const event = offer;
      if (!event) return;
      offer = null;
      button.hidden = true;
      try {
        await event.prompt();
        const choice = await event.userChoice;
        if (choice?.outcome === "dismissed" && !offer) help.textContent = instructions;
      } catch { help.textContent = "Try installing from your browser’s menu."; }
    };
  }

  if (typeof module === "object" && module.exports) {
    module.exports = {createDownloads, installControl, plan, network, createKeeper, estimate};
  } else if (!host.document) {
    host.jamDownloads = {file};
  } else {
    let channel, locks;
    try { locks = navigator.locks; } catch { /* The per-tab queue still works. */ }
    try { channel = new BroadcastChannel("jj-downloads"); } catch { /* Changes still appear in this tab. */ }
    const downloads = host.jamDownloads = createDownloads({
      store, ready, check:checkAudio, fetch:(url, options) => host.fetch(url, options), locks,
      listen(fn) {
        if (channel) channel.onmessage = fn;
        else host.addEventListener("focus", fn);
        host.addEventListener("pageshow", e => { if (e.persisted) fn(); });
      },
      notify() {
        try { channel?.postMessage("changed"); } catch { /* A closing tab can lose its channel. */ }
      },
    });
    Object.assign(downloads, {plan, network, createKeeper, estimate});
    installControl(host);
  }
})(globalThis);
