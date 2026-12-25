/* Personal stations. A station is the player's own private queue, topped up
   by the studio while it plays. So Next, Back, the lock screen, a failed song
   and Play next all work as they do for any queue. The queue's context says
   which station it belongs to. When the listener plays something else, that
   context is gone, and so is the station.

   No DOM here. The page supplies:
     now()              -> {track, live, position} or null: what is heard
     take(entry, keep)  play this entry; keep: it already sounds, do not reload
     listening()        the listener wants sound now
     toLive()           back to live radio
     say(text, action)  a short message, with an optional {label, run} */
(function (root) {
  "use strict";
  const enc = encodeURIComponent, AHEAD = 3;
  const same = (a, b) => !!a && !!b && a.id === b.id && (a.station || "") === (b.station || "");
  const ref = t => t.station ? { id: t.id, station: t.station } : { id: t.id };
  const audioUrl = t => t.station ? "/api/private/" + enc(t.station) + "/audio/" + enc(t.id) : "/audio/" + enc(t.id) + "?replay=1";
  const coverUrl = t => t?.cover ? (t.station ? "/api/private/" + enc(t.station) : "") + "/cover/" + enc(t.id) : null;

  function nameFromWords(text, max = 40) {
    const words = String(text || "").trim().replace(/\s+/g, " ");
    const name = words.length <= max ? words : words.slice(0, max + 1).replace(/\s+\S*$/, "").slice(0, max);
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
  // One plain line for a request the studio cannot start on yet.
  function saved(what, away, verb = "make it") {
    const at = away.planned && new Date(away.until).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return what + " is saved. " + (at ? "The studio is taking a break and will " + verb + " after about " + at + "."
      : "The studio can’t make new songs right now and will " + verb + " as soon as it can.");
  }
  // One line for a request that is not being made yet: a break, or others who asked before.
  function waitLine(what, at, state) {
    const { waiting = [], again = [] } = state?.requests || {}, ahead = waiting.indexOf(at), away = state?.studio?.away;
    if (ahead < 0) return "";
    return away ? saved(what, away) : again.includes(at) ? what + " didn’t work yet. The studio will try it again." : ahead ? what + " is saved. " + (ahead === 1 ? "One request comes" : ahead + " requests come") + " first." : "";
  }
  // What a listener should know about the requests they sent, given as [{at, text}].
  function requestLine(sent, state) {
    const { missed = [] } = state?.requests || {};
    const lost = sent.filter(r => missed.some(m => m.at === r.at));
    if (lost.length) return "The studio couldn’t make " + lost.map(r => "“" + r.text + "”").join(" or ") + ". Try other words.";
    return waitLine("Your request", sent.at(-1)?.at, state);
  }
  function studioSentence(studio) {
    if (!studio) return "";
    if (studio.away) return "The studio is taking a break, so this station is playing songs made earlier. New ones start when it’s back.";
    if (studio.full) return "The studio is busy, so this station is playing songs you haven’t heard yet. New ones start as soon as there’s room.";
    const every = Math.round(studio.freshEvery || 1);
    return every <= 1 ? "" : "The studio is making music for " + studio.streams + " stations right now, so about 1 song in " + every +
      " is brand new. The rest are ones you haven’t heard.";
  }
  function statusLine(s, playing, away) {
    const fresh = (s.upNext || []).filter(t => t.fresh).length;
    if (s.kind === "song") return s.stage === "failed" ? "Couldn’t make this one" : s.tracks?.length ? "Ready to play"
      : { writing: "Writing your song", recording: "Recording your song", mastering: "Finishing your song", retrying: "Trying your song again" }[s.stage] || (away ? "Saved until the studio is back" : "Making your song");
    if (playing) return s.upNext?.length ? "Playing" : away ? "New songs start when the studio is back" : "Making your next song";
    return fresh ? fresh + (fresh === 1 ? " new song" : " new songs") : s.text === "More like this" ? "" : s.text;
  }

  function createClient(fetch) {
    let room = null;
    async function call(method, path = "", body) {
      const headers = method === "GET" ? {} : { "X-Jam-Private": "1", "Content-Type": "application/json" };
      if (room) headers["X-Jam-Room"] = room;
      let res;
      try { res = await fetch("/api/private" + path, { method, headers, cache: "no-store", body: body && JSON.stringify(body),
        signal: root?.AbortSignal?.timeout?.(15000) }); }
      catch { throw Error("Couldn’t reach the studio. Try again."); }
      // The room can change under this page, for example after pairing. Take the
      // new one, so that the next attempt is about what is on screen now.
      room = res.headers.get("X-Jam-Room") || (res.status === 412 ? null : room);
      if (res.status === 204) return null;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(Error(data.error || "That didn’t work. Try again."), { status: res.status });
      return data;
    }
    return {
      list: () => call("GET"),
      create: body => call("POST", "", body),
      presence: (id, body) => call("POST", "/" + enc(id) + "/presence", body),
      update: (id, body) => call("POST", "/" + enc(id), body),
      keep: (id, track, keep) => call("POST", "/" + enc(id) + "/keep", { track, keep }),
      remove: id => call("DELETE", "/" + enc(id), {}),
    };
  }

  function createController({ client, queue, player, changed = () => {}, clock = root || globalThis, beat = 12000, waitBeat = 4000, undoMs = 7000 }) {
    let station = null, studio = null, stations = [], kept = [], next = null, dry = false;
    let timer = 0, turn = 0, reading = 0, wish = 0, loaded = false, sounded = null, spot = null, removing = new Map();
    let over = null, passing = false;
    const heard = new Map(), supplied = new Set();
    const active = () => !!station && queue.context?.station === station.id;
    const tracks = () => queue.view().items.slice(queue.index + 1);

    // Where the sound comes from: live radio, or one lineup of the queue.
    function source() { const now = player.now(); return now && (now.live ? "live" : "queue " + queue.view().lineup); }
    // Exactly what the listener has on, paused or not. A request that takes a
    // moment may start sound only if this is still so when the answer comes.
    function place() { const now = player.now(); return now && [source(), now.live || queue.current()?.key, now.live || now.track.id, now.live || player.listening()].join(); }
    function request() {
      const mine = ++wish, at = place(), latest = () => mine === wish;
      // From silence, live radio may start first, to open the sound in the tap.
      return { latest, still: () => latest() && (at === place() || (!at && player.now()?.live)) };
    }
    function forgetNext() { if (next) { next = null; turn++; } }

    // What the station lined up may change until it plays. What the listener
    // queued goes first and is never touched.
    function fill(upNext) {
      const now = queue.current()?.track, later = tracks(), theirs = later.filter(e => !supplied.has(e.key)), mine = later.filter(e => supplied.has(e.key));
      const want = [];
      for (const t of [...upNext.filter(t => t.fresh), ...mine.map(e => e.track), ...upNext])
        if (want.length < AHEAD && !same(t, now) && ![...want, ...theirs.map(e => e.track)].some(o => same(o, t))) want.push(t);
      if (want.length === mine.length && want.every((t, i) => same(t, mine[i].track)) && later.slice(theirs.length).every(e => supplied.has(e.key))) return;
      for (const e of mine) if (!want.some(t => same(t, e.track))) { supplied.delete(e.key); queue.remove(e.key); }
      want.forEach((t, i) => {
        const key = mine.find(e => same(e.track, t))?.key || queue.add(t).key;
        supplied.add(key); queue.move(key, theirs.length + i);
      });
    }
    // Play a station from its first song. `keep` means that song already sounds.
    function begin(s, first, keep = false, position = 0) {
      next = null; dry = false; station = s; supplied.clear();
      const entry = queue.replace([first], 0, { repeat: "off", context: { title: s.name, station: s.id } });
      sounded = null;
      player.take(entry, keep, position);
      fill(s.upNext || []);
      tick();
    }
    function open(reply, seed) {
      const s = reply.station, now = player.now(), first = seed || s.upNext?.[0];
      studio = reply.studio || studio;
      if (first) begin(s, first, !!seed && same(seed, now?.track));
      // Nothing in the library suits it. Whatever plays keeps playing, and the
      // station takes over at the end of a song.
      else { next = s; passing = false; if (!now) player.toLive(); over = source(); player.say(studio?.away ? saved("Your station", studio.away, "make its first song") : "Making its first song. This keeps playing until it’s ready."); tick(); }
      changed();
    }
    async function tick() {
      clock.clearTimeout(timer);
      const s = next || (active() ? station : null);
      if (!s) { if (station) { station = null; changed(); } return; }
      const mine = ++turn, sent = [...heard.values()];
      // A paused listener does not hold a place in the studio.
      if (next || player.listening()) try {
        const now = !next && !dry ? player.now()?.track : null;
        const reply = await client.presence(s.id, { ...(now ? { playing: ref(now) } : {}), ...(sent.length ? { heard: sent.slice(-50) } : {}) });
        if (mine !== turn) return;
        for (const t of sent) heard.delete((t.station || "") + t.id);
        studio = reply.studio;
        stations = stations.map(o => o.id === s.id ? reply.station : o);
        if (next) {
          next = reply.station;
          // The music ran out while the first song was being made.
          if (dry && player.listening() && next.upNext.length) begin(next, next.upNext[0]);
        }
        else if (active()) {
          station = reply.station; fill(station.upNext);
          if (dry && player.listening() && tracks().length) { dry = false; player.take(queue.advance(), false, 0); }
        }
        changed();
      } catch (error) {
        if (mine !== turn) return;
        // Removed in another tab. The songs already queued still play.
        if (error.status === 404) { next = null; station = null; changed(); return; }
      }
      timer = clock.setTimeout(tick, next || dry ? waitBeat : beat); timer?.unref?.();
    }
    async function load() {
      const mine = ++reading, data = await client.list();
      if (mine !== reading) return;
      stations = data.stations.filter(s => !removing.has(s.id)).sort((a, b) => b.touched - a.touched);
      kept = data.kept; loaded = true; studio = active() || next ? studio || data.studio : data.studio;
      changed();
      return data;
    }
    async function create(body, seed) {
      const asked = request(), sounding = !!seed && same(seed, player.now()?.track), reply = await client.create(body);
      stations = [reply.station, ...stations.filter(s => s.id !== reply.id)];
      if (body.kind === "song") { studio = reply.studio; changed(); player.say(studio?.away ? saved("Your song", studio.away) : "Making your song. It’ll be in Stations when it’s ready."); return reply; }
      // The listener chose something else meanwhile, or the song it starts from
      // is over. What plays now stands.
      if (!asked.still() || (sounding && !same(seed, player.now()?.track))) {
        changed();
        if (asked.latest()) player.say(reply.station.name + " is in Stations", { label: "Play", run: () => { api.play(reply.id).catch(e => player.say(e.message)); } });
        return reply;
      }
      const before = player.now() && { ...player.now(), queue: queue.view(), station: api.station };
      open(reply, seed);
      if (seed) player.say("Station started", { label: "Undo", run: () => { undo(reply.id, before); } });
      return reply;
    }
    // Takes back one new station. What the listener chose since then plays on.
    async function undo(id, before) {
      const playing = active() && station.id === id;
      stations = stations.filter(s => s.id !== id);
      if (next?.id === id) forgetNext();
      if (playing) {
        station = null; supplied.clear();
        if (before && !before.live) {
          const { items, index, repeat, context } = before.queue, kept = items[index] && same(items[index].track, before.track);
          const entry = kept ? queue.replace(items.map(e => e.track), index, { repeat, context }) : queue.replace([before.track]);
          station = kept ? before.station : null;
          player.take(entry, same(before.track, player.now()?.track), before.position);
          tick();
        } else player.toLive();
      }
      changed();
      try { await client.remove(id); } catch { /* It stays in the list on the next visit. */ }
    }
    const api = {
      get active() { return active(); }, get station() { return active() ? station : null; }, get waiting() { return next; }, get dry() { return dry && active(); },
      get stations() { return stations; }, get kept() { return kept; }, get studio() { return studio; },
      get name() { return active() ? station.name : null; },
      load, tick,
      fromSong: track => create({ kind: "station", from: [{ track: track.id, ...(track.station ? { station: track.station } : {}) }], name: "More like " + nameFromWords(track.title, 60) }, track),
      fromSongs: (ids, title) => create({ kind: "station", from: ids.map(track => ({ track })), name: "More like " + nameFromWords(title, 60) }),
      fromWords: (text, kind = "station") => create({ kind, text: text.trim(), name: nameFromWords(text) }),
      async play(id) {
        const asked = request(), s = (await load())?.stations.find(s => s.id === id);
        if (!asked.still()) return;
        if (!s) throw Error("That station is gone.");
        if (active() && station.id === id) return forgetNext();
        if (s.kind === "song") return api.playSong(s.tracks[0], s.name);
        open({ station: s });
      },
      playSong(track, title) { wish++; forgetNext(); station = null; player.take(queue.replace([track], 0, { repeat: "off", context: title ? { title } : null }), false, 0); changed(); },
      // Called when a song ends. True: the station decides what comes next.
      ended() {
        if (next?.upNext?.length) { begin(next, next.upNext[0]); changed(); return true; }
        if (!active() || tracks().length) { passing = !!next && !tracks().length; return false; }
        dry = true; tick(); changed(); return true;
      },
      skip() {
        if (!active()) return false;
        if (next?.upNext?.length) { begin(next, next.upNext[0]); changed(); }
        else if (tracks().length) player.take(queue.advance(), false, 0);
        else player.say(studio?.away ? "New songs start when the studio is back." : "Your next song is still being made.");
        return true;
      },
      // The page calls this on every change of song, pause or resume.
      moved() {
        const now = player.now()?.track, from = source();
        // A waiting station takes over from what was playing when it was asked
        // for, or from what followed by itself. A new choice ends the wait.
        if (next && from && from !== over) { if (over && !passing) { forgetNext(); changed(); } over = from; passing = false; }
        if (active() && now && !same(now, sounded)) heard.set((now.station || "") + now.id, ref(now));
        const here = now && (now.station || "") + now.id + player.listening(), was = spot;
        sounded = now; spot = here;
        if (here !== was && (station || next)) tick();
      },
      async change(id, { text, name }) {
        const old = stations.find(s => s.id === id), body = {};
        if (text?.trim() && text.trim() !== old?.text) body.text = text.trim();
        if (name?.trim() && name.trim() !== old?.name) body.name = name.trim();
        if (!Object.keys(body).length) return;
        const reply = await client.update(id, body);
        stations = stations.map(s => s.id === id ? reply.station : s);
        if (active() && station.id === id) {
          station = reply.station; studio = reply.studio;
          if (body.name) queue.retitle({ title: station.name, station: id });
          // Songs lined up for the old sound no longer belong.
          if (body.text) { for (const e of tracks()) if (supplied.delete(e.key)) queue.remove(e.key); fill(station.upNext); tick(); }
        }
        changed();
      },
      remove(id) {
        const s = stations.find(s => s.id === id), playing = active() && station.id === id;
        if (!s) return;
        stations = stations.filter(o => o.id !== id);
        if (playing) { station = null; player.toLive(); }
        if (next?.id === id) forgetNext();
        const wait = clock.setTimeout(async () => { try { await client.remove(id); } catch (e) { player.say(e.message); } removing.delete(id); load().catch(() => {}); }, undoMs);
        removing.set(id, wait);
        player.say("Deleted " + s.name, { label: "Undo", run() { clock.clearTimeout(wait); removing.delete(id); load().catch(() => {}); } });
        changed();
      },
      isKept: t => loaded ? kept.some(k => same(k, t)) : !!t.kept,
      async heart(t, on = !api.isKept(t)) {
        await client.keep(t.station, t.id, on);
        kept = kept.filter(k => !same(k, t)); if (on) kept = [{ ...t, kept: true }, ...kept];
        for (const e of queue.view().items) if (same(e.track, t)) e.track.kept = on;
        changed(); return on;
      },
      snapshot: () => active() ? { id: station.id, name: station.name } : null,
      // Back after a reload. The song starts inside the listener's own tap; the
      // rest of the station arrives behind it.
      resume(saved) {
        begin({ id: saved.station.id, name: saved.station.name, upNext: [] }, saved.track, false, saved.position);
        load().catch(() => {});
      },
    };
    return api;
  }
  const api = { createClient, createController, nameFromWords, studioSentence, statusLine, saved, waitLine, requestLine, audioUrl, coverUrl, same };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.jamStations = api;
})(typeof window !== "undefined" ? window : null);
