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
  const unavailable = () => new DownloadError("Only songs in the public library can be downloaded.");
  function explain(error) {
    if (error instanceof DownloadError) return error;
    if (error?.name === "QuotaExceededError")
      return new DownloadError("Not enough space. Remove a download or free up storage, then try again.");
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

  async function download(id, io) {
    const get = (path, timeout) => io.fetch(path, {
      credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
      signal: globalThis.AbortSignal?.timeout?.(timeout),
    });
    try {
      // Take identity alone from the caller. Only an anonymous catalog
      // lookup can supply the metadata, even on a paired browser.
      const info = await get("/api/library?ids=" + id, 15000);
      if (info.status !== 200) throw unavailable();
      const data = await info.json();
      const track = listeningData(data, id);
      const response = await get("/audio/" + id + "?replay=1", 120000);
      if (response.status !== 200 || response.headers.has("Content-Range")) throw Error();
      const audio = await response.blob();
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
      try { await next; }
      catch (error) { throw explain(error); }
      finally { if (pending.get(id) === next) pending.delete(id); }
    }

    async function files() {
      try {
        return (await io.store("getAll")).filter(complete).sort((a,b) => b.track.downloadedAt - a.track.downloadedAt);
      } catch (error) { throw explain(error); }
    }
    return {
      files,
      list: async () => (await files()).map(row => row.track),
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      async save(song) {
        if (!publicTrack(song)) throw unavailable();
        const id = song.id;
        return change(id, async () => {
          await io.ready();
          if (complete(await io.store("get", id))) return;
          const row = await download(id, io);
          await io.store("put", row);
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
    module.exports = {createDownloads, installControl};
  } else if (!host.document) {
    host.jamDownloads = {file};
  } else {
    let channel, locks;
    try { locks = navigator.locks; } catch { /* The per-tab queue still works. */ }
    try { channel = new BroadcastChannel("jj-downloads"); } catch { /* Changes still appear in this tab. */ }
    host.jamDownloads = createDownloads({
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
    installControl(host);
  }
})(globalThis);
