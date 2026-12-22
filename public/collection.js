/* Playlists belong to this browser's existing listener. They hold public
   recording ids, never a copy of a like, a download, or a studio request. */
(function (root) {
  "use strict";
  const validId = id => typeof id === "string" && /^[a-f0-9]{16}$/.test(id);
  // A private recording belongs to a station, even if a public id matches it.
  const publicTrack = t => validId(t?.id) && !("station" in t) && !t.private && !t.room;
  const storageError = "Playlists need browser storage. Allow it and reopen the library.";
  const changed = "Your playlists changed in another tab. Reopen the playlist and try again.";

  // Every collection belongs to the listener this browser already keeps.
  function listenerKey(win, name) {
    const listener = JSON.parse(win.localStorage.getItem("jj.listener"));
    if (typeof listener !== "string" || !/^[a-z0-9-]{16,64}$/i.test(listener)
        || (win.jamListener && listener !== win.jamListener)) throw Error();
    return "jj." + name + ".v1." + listener;
  }

  function read(win) {
    let key, raw;
    try {
      key = listenerKey(win, "playlists");
      raw = win.localStorage.getItem(key);
    } catch { throw Error(storageError); }
    try {
      const lists = raw === null ? [] : JSON.parse(raw);
      if (!Array.isArray(lists) || lists.some(p =>
        !p || typeof p.name !== "string" || !p.name.trim() || typeof p.id !== "string" || !p.id ||
        !Array.isArray(p.ids) || !p.ids.every(id => typeof id === "string") ||
        new Set(p.ids).size !== p.ids.length)
        || new Set(lists.map(p => p.id)).size !== lists.length) throw Error();
      return { key, raw, lists };
    } catch { throw Error("Couldn’t read your playlists. The saved data is unchanged."); }
  }

  // Small listener-scoped records. A damaged or blocked record reads as its
  // default and is never overwritten by a read.
  function load(win, name, check, fallback) {
    try {
      const raw = win.localStorage.getItem(listenerKey(win, name));
      if (raw === null) return fallback();
      const value = JSON.parse(raw);
      return check(value) ? value : fallback();
    } catch { return fallback(); }
  }
  function store(win, name, value) {
    try { win.localStorage.setItem(listenerKey(win, name), JSON.stringify(value)); return true; }
    catch { return false; }
  }

  // Offline rules are opt-in, one switch each. Nothing here holds audio.
  const SHELVES = [10, 25, 50], LIMITS = [250, 500, 1000, 2000, 5000];
  const defaults = () => ({ liked: false, lists: [], recent: false, shelf: 25, limitMB: 1000, mobile: false });
  function offlineRules(win = root) {
    const saved = load(win, "offline", value => value && typeof value === "object" && !Array.isArray(value), defaults);
    const rules = defaults();
    if (typeof saved.liked === "boolean") rules.liked = saved.liked;
    if (typeof saved.recent === "boolean") rules.recent = saved.recent;
    if (typeof saved.mobile === "boolean") rules.mobile = saved.mobile;
    if (Array.isArray(saved.lists)) rules.lists = [...new Set(saved.lists.filter(id => typeof id === "string" && /^[a-f0-9]{32}$/.test(id)))];
    if (SHELVES.includes(saved.shelf)) rules.shelf = saved.shelf;
    if (LIMITS.includes(saved.limitMB)) rules.limitMB = saved.limitMB;
    return rules;
  }
  function setOfflineRules(win, change) {
    const rules = { ...offlineRules(win), ...change };
    if (!store(win, "offline", rules)) throw Error("Couldn’t save this setting. Check browser storage.");
    return offlineRules(win);
  }

  // A song the listener deliberately removed from this device stays off it
  // until they press Download for it. Only the two Remove confirmations add
  // one. Recent-shelf rotation and cleanup of unfinished copies never do.
  const SKIPS = 500;
  function skippedOffline(win = root) {
    return load(win, "offline-skip", value => Array.isArray(value) && value.every(validId), () => []);
  }
  function skipOffline(win, id, on) {
    if (!validId(id)) return false;
    const before = skippedOffline(win), list = before.filter(x => x !== id);
    if (on) list.unshift(id);
    else if (list.length === before.length) return true;
    return store(win, "offline-skip", list.slice(0, SKIPS));
  }
  // Whether a switched-on rule would download this song again, from what
  // this browser last knew. The library passes a fresher list of likes.
  function wantedOffline(win, id, likedIds = liked(win) || []) {
    const r = offlineRules(win);
    return (r.liked && likedIds.includes(id)) ||
      playlists(win).some(list => r.lists.includes(list.id) && list.ids.includes(id)) ||
      (r.recent && heard(win).slice(0, r.shelf).some(item => item.id === id));
  }

  // Likes are owned by the station. This copy lets a cold offline launch
  // show Liked music in the order the listener liked it.
  function liked(win = root) {
    return load(win, "liked", value => Array.isArray(value) && value.every(validId), () => null);
  }
  function rememberLiked(win, ids) {
    if (!Array.isArray(ids)) return false;
    const clean = [...new Set(ids.filter(validId))];
    const before = liked(win);
    if ((before || []).length === clean.length && clean.every((id, i) => id === before[i])) return false;
    return store(win, "liked", clean);
  }

  // Only the player reports a song as heard, after real audible playback.
  // Browsing, previews and private-room songs never reach this list.
  const HEARD = 100, seen = new Set();
  function heard(win = root) {
    return load(win, "heard", value => Array.isArray(value) &&
      value.every(item => validId(item?.id) && Number.isFinite(item.at)), () => []);
  }
  function heardEnough(seconds, duration) {
    if (!Number.isFinite(seconds) || seconds <= 0) return false;
    const whole = Number.isFinite(duration) && duration > 0 ? duration : Infinity;
    return seconds >= Math.min(30, whole / 2);
  }
  function noteHeard(win, track, evidence = {}, now = Date.now()) {
    if (!publicTrack(track) || !heardEnough(evidence.seconds, track.durationSec)) return false;
    const occurrence = typeof evidence.occurrence === "string" ? evidence.occurrence : track.id + "@" + now;
    if (seen.has(occurrence)) return false;
    const list = heard(win).filter(item => item.id !== track.id);
    list.unshift({ id: track.id, at: now });
    if (!store(win, "heard", list.slice(0, HEARD))) return false;
    seen.add(occurrence);
    return true;
  }
  function forgetHeard(win) { return store(win, "heard", []); }
  function restoreHeard(win, items) {
    const now = heard(win), known = new Set(now.map(item => item.id));
    const merged = [...now, ...items.filter(item => validId(item?.id) && Number.isFinite(item.at) && !known.has(item.id))]
      .sort((a, b) => b.at - a.at).slice(0, HEARD);
    return store(win, "heard", merged);
  }

  // The standalone offline player can read order without starting the radio.
  function playlists(win = root) {
    try {
      return read(win).lists.map(({ id, name, ids }) => ({ id, name, ids: ids.filter(validId) }));
    } catch { return []; }
  }

  function openPlaylists(win = root) {
    let saved = read(win);

    // Apply changes to a fresh copy. A stale editor or a refused write must
    // leave both the visible list and the last saved order intact.
    function edit(id, change) {
      const draft = read(win);
      if (draft.key !== saved.key || draft.raw !== saved.raw) throw Error(changed);
      const list = draft.lists.find(p => p.id === id);
      if (id !== null && !list) throw Error(changed);
      const result = change(list, draft.lists);
      draft.raw = JSON.stringify(draft.lists);
      try { win.localStorage.setItem(draft.key, draft.raw); }
      catch { throw Error("Couldn’t save this change. Check available space and browser storage."); }
      saved = draft;
      return result;
    }
    function nameFor(value, id) {
      const name = value.trim();
      if (!name || name.length > 80) throw Error("Give the playlist a name of up to 80 characters.");
      if (saved.lists.some(p => p.id !== id && p.name.toLowerCase() === name.toLowerCase()))
        throw Error("You already have a playlist with this name.");
      return name;
    }
    function append(list, track) {
      if (!validId(track)) throw Error("This recording can’t be added.");
      if (list.ids.includes(track)) throw Error("Already in this playlist.");
      list.ids.push(track);
    }
    function newId() {
      // Use the same browser API as the listener id, including on LAN radio.
      const bytes = win.crypto.getRandomValues(new Uint8Array(16));
      return Array.from(bytes, x => x.toString(16).padStart(2, "0")).join("");
    }
    return {
      get lists() { return saved.lists; },
      create(name, track) {
        return edit(null, (_, lists) => {
          const list = { id: newId(), name: nameFor(name), ids: [] };
          if (track !== undefined) append(list, track);
          lists.push(list);
          return list;
        });
      },
      // One action turns a set of songs into an ordinary playlist.
      createFrom(name, ids) {
        const tracks = [...new Set((ids || []).filter(validId))];
        if (!tracks.length) throw Error("There are no songs to save yet.");
        return edit(null, (_, lists) => {
          const list = { id: newId(), name: nameFor(name), ids: tracks };
          lists.push(list);
          return list;
        });
      },
      rename: (id, name) => edit(id, list => { list.name = nameFor(name, id); }),
      add: (id, track) => edit(id, list => append(list, track)),
      // A checklist toggles membership and reports the new state.
      toggle: (id, track) => edit(id, list => {
        if (!validId(track)) throw Error("This recording can’t be added.");
        const at = list.ids.indexOf(track);
        if (at < 0) list.ids.push(track); else list.ids.splice(at, 1);
        return at < 0;
      }),
      move: (id, index, by) => edit(id, ({ ids }) => {
        if (!Number.isInteger(index) || !Number.isInteger(by) || !by ||
            index < 0 || index >= ids.length || index + by < 0 || index + by >= ids.length)
          throw Error("Can’t move this song any farther.");
        ids.splice(index + by, 0, ...ids.splice(index, 1));
      }),
      remove: (id, index) => edit(id, ({ ids }) => {
        if (!Number.isInteger(index) || index < 0 || index >= ids.length) throw Error(changed);
        return ids.splice(index, 1)[0];
      }),
      // Undo puts a removed song back where it was.
      insert: (id, index, track) => edit(id, list => {
        if (list.ids.includes(track)) return;
        if (!validId(track) && typeof track !== "string") throw Error(changed);
        list.ids.splice(Math.max(0, Math.min(index, list.ids.length)), 0, track);
      }),
      drop: id => edit(id, (list, lists) => {
        const index = lists.indexOf(list);
        lists.splice(index, 1);
        return { list: { ...list, ids: [...list.ids] }, index };
      }),
      restore: ({ list, index }) => edit(null, (_, lists) => {
        if (lists.some(p => p.id === list.id)) return;
        lists.splice(Math.max(0, Math.min(index, lists.length)), 0,
          { id: list.id, name: nameFor(list.name), ids: [...list.ids] });
      }),
    };
  }

  async function lookup(ids, fetchLibrary) {
    const keys = [...new Set(ids.filter(validId))], tracks = new Map();
    for (let i = 0; i < keys.length; i += 50) {
      const batch = keys.slice(i, i + 50);
      const result = await fetchLibrary("/api/library?ids=" + batch.join(","));
      for (const track of result.tracks)
        if (publicTrack(track) && batch.includes(track.id)) tracks.set(track.id, track);
    }
    return tracks;
  }

  const api = {
    playlists, openPlaylists, lookup, validId, publicTrack,
    offlineRules, setOfflineRules, skippedOffline, skipOffline, wantedOffline, liked, rememberLiked, heard, heardEnough, noteHeard, forgetHeard, restoreHeard,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.jamCollection = api;
})(typeof window !== "undefined" ? window : null);
