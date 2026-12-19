/* Playlists belong to this browser's existing listener. They hold public
   recording ids, never a copy of a like, a download, or a studio request. */
(function (root) {
  "use strict";
  const validId = id => typeof id === "string" && /^[a-f0-9]{16}$/.test(id);
  // A private recording belongs to a station, even if a public id matches it.
  const publicTrack = t => validId(t?.id) && !("station" in t) && !t.private && !t.room;
  const storageError = "Playlists need browser storage. Allow it and reopen the library.";
  const changed = "Your playlists changed in another tab. Reopen the playlist and try again.";

  function read(win) {
    let key, raw;
    try {
      const listener = JSON.parse(win.localStorage.getItem("jj.listener"));
      if (typeof listener !== "string" || !/^[a-z0-9-]{16,64}$/i.test(listener)
          || (win.jamListener && listener !== win.jamListener)) throw Error();
      key = "jj.playlists.v1." + listener;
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
    return {
      get lists() { return saved.lists; },
      create(name, track) {
        return edit(null, (_, lists) => {
          // Use the same browser API as the listener id, including on LAN radio.
          const bytes = win.crypto.getRandomValues(new Uint8Array(16));
          const id = Array.from(bytes, x => x.toString(16).padStart(2, "0")).join("");
          const list = { id, name: nameFor(name), ids: [] };
          if (track !== undefined) append(list, track);
          lists.push(list);
          return list;
        });
      },
      rename: (id, name) => edit(id, list => { list.name = nameFor(name, id); }),
      add: (id, track) => edit(id, list => append(list, track)),
      move: (id, index, by) => edit(id, ({ ids }) => {
        if (!Number.isInteger(index) || ![1, -1].includes(by) ||
            index < 0 || index >= ids.length || index + by < 0 || index + by >= ids.length)
          throw Error("Can’t move this song any farther.");
        [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
      }),
      remove: (id, index) => edit(id, ({ ids }) => {
        if (!Number.isInteger(index) || index < 0 || index >= ids.length) throw Error(changed);
        ids.splice(index, 1);
      }),
      drop: id => edit(id, (list, lists) => { lists.splice(lists.indexOf(list), 1); }),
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

  const offline = "Go online to create a private station.";
  const unconfirmed = "Couldn’t confirm creation. Check My stations before trying again.";
  const denied = {
    400: "Check the station name, note and selected songs.",
    403: "Your private room is locked. Reopen it and try again.",
    404: "A song or its sound details are unavailable. Choose another recording.",
    409: "Your private room is full. Remove a station to make space.",
    412: "Your private room changed. Reopen this request to start again.",
  };

  async function room(win) {
    if (win.navigator?.onLine === false) throw Error(offline);
    let response;
    try {
      response = await win.fetch("/api/private/access", {
        cache: "no-store", credentials: "same-origin", signal: win.AbortSignal?.timeout?.(12000),
      });
    } catch { throw Error("Couldn’t reach your private room. Check your connection."); }
    const stamp = response.status === 204 && response.headers?.get("X-Jam-Room");
    if (!stamp) throw Error(denied[403]);
    return stamp;
  }

  // Freeze only recording references and the room precondition at draft open.
  // No private station is created until the listener submits this specific draft.
  async function stationDraft(win, refs) {
    if (!Array.isArray(refs) || !refs.length || refs.length > 100)
      throw Error("Choose between 1 and 100 songs for a station.");
    const seen = new Set();
    const from = refs.map(ref => {
      if (!validId(ref?.track) || ("station" in ref && !validId(ref.station))
          || Object.keys(ref).some(key => key !== "track" && key !== "station"))
        throw Error("A recording is unavailable. Check your selection.");
      const key = (ref.station || "") + "/" + ref.track;
      if (seen.has(key)) throw Error("Choose each recording only once.");
      seen.add(key);
      return ref.station ? { station: ref.station, track: ref.track } : { track: ref.track };
    });
    const stamp = await room(win);
    return async function submit(name, text) {
      if (submit.sent) throw Error("This request was already sent.");
      if (win.navigator?.onLine === false) throw Error(offline);
      name = name.trim(); text = text.trim();
      if (name.length > 80 || text.length > 1000) throw Error(denied[400]);
      if (/https?:\/\/|www\./i.test(name + " " + text)) throw Error("Describe the sound in words and leave out links.");
      submit.sent = true;
      let response;
      try {
        response = await win.fetch("/api/private", {
          method: "POST", credentials: "same-origin", cache: "no-store", signal: win.AbortSignal?.timeout?.(12000),
          headers: { "Content-Type": "application/json", "X-Jam-Private": "1", "X-Jam-Room": stamp },
          body: JSON.stringify({ kind: "station", name, text, from }),
        });
      } catch { throw Error(unconfirmed); }
      if (response.status !== 201) throw Error(denied[response.status] || unconfirmed);
      const result = await response.json().catch(() => null);
      if (!validId(result?.id)) throw Error(unconfirmed);
      return result.id;
    };
  }

  const api = { playlists, openPlaylists, lookup, room, stationDraft, validId, publicTrack };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.jamCollection = api;
})(typeof window !== "undefined" ? window : null);
