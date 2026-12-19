// The shared room: one station clock, one-way SSE out, plain REST in.
// Reactions are stamped with the server's own position in the live track, so
// every listener sees the same second. Peers are ephemeral; only per-track
// moment counts (second, kind, count) outlive them, and those carry no
// listener or country data.
const fs = require("node:fs");
const path = require("node:path");

const KINDS = new Set(["heart", "fire", "tears", "wow"]);
const ACTIVE_MS = 30_000; // a live poll must have touched the listener this recently
const FORGET_MS = 90_000; // peers silent this long are dropped
const MIN_GAP_MS = 400; // per listener, between any two reactions
const BURST_MAX = 10; // per listener, within BURST_MS
const BURST_MS = 10_000;
const GROUP_MS = 5_000; // unique listeners inside this window make a group wave
const GROUP_CAP_MS = 30_000; // a burst never stays one wave longer than this
const MAX_PEERS = 5_000;
const MAX_STREAMS = 200;
const MAX_TRACKS = 300;
const MAX_BUCKETS = 400; // distinct (second, kind) moments kept per track
const MAX_SECOND = 3_600;
const HEARTBEAT_MS = 25_000;
const SAVE_DELAY_MS = 2_000;
const LISTENER = /^[A-Za-z0-9_-]{8,64}$/;
const TRACK = /^[a-f0-9]{16}$/;
const COUNTRY = /^[A-Z]{2}$/;

function createRoom({ app, dir, current, trackInfo, now = Date.now }) {
  const file = path.join(dir, "room-moments.json");
  const peers = new Map(); // listener -> { seen, country, recent: [timestamps], done: Map(slot -> event) }
  const streams = new Set();
  let seq = 0;
  let burst = null; // { start, last, listeners:Set, waved }
  let tracks = load(); // id -> { at, buckets: { "second:kind": count } }
  let saveTimer = null;
  let sweptAt = 0;

  function load() {
    try {
      const raw = JSON.parse(fs.readFileSync(file, "utf8"));
      const out = new Map();
      for (const [id, t] of Object.entries(raw)) {
        if (TRACK.test(id) && t && typeof t.buckets === "object") out.set(id, { at: +t.at || 0, buckets: t.buckets });
      }
      return out;
    } catch {
      return new Map();
    }
  }

  function save() {
    saveTimer = null;
    try {
      fs.mkdirSync(dir, { recursive: true });
      const tmp = file + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(tracks)));
      fs.renameSync(tmp, file);
    } catch {
      // Moments are a nicety; never let a full disk break the station.
    }
  }

  function scheduleSave() {
    if (saveTimer) return;
    saveTimer = setTimeout(save, SAVE_DELAY_MS);
    saveTimer.unref?.();
  }

  function sweep(t) {
    if (t - sweptAt < 1_000) return;
    sweptAt = t;
    for (const [id, p] of peers) if (t - p.seen > FORGET_MS) peers.delete(id);
  }

  const active = (p, t) => p && t - p.seen <= ACTIVE_MS;

  function touch(listener, country) {
    if (typeof listener!=="string" || !LISTENER.test(listener)) return false;
    const t = now();
    sweep(t);
    const old = peers.get(listener);
    peers.delete(listener); // re-insert keeps Map order = least recently seen first
    peers.set(listener, {
      seen: t,
      country: COUNTRY.test(String(country)) ? country : null, // opt-in only, replaced each poll
      recent: old ? old.recent : [],
      done: old ? old.done : new Map(),
    });
    while (peers.size > MAX_PEERS) peers.delete(peers.keys().next().value);
    return true;
  }

  function leave(listener) {
    peers.delete(listener);
  }

  function bump(id, second, kind, t) {
    let track = tracks.get(id);
    if (!track) {
      track = { at: t, buckets: {} };
      tracks.set(id, track);
      if (tracks.size > MAX_TRACKS) {
        const oldest = [...tracks].sort((a, b) => a[1].at - b[1].at)[0][0];
        tracks.delete(oldest);
      }
    }
    track.at = t;
    const key = second + ":" + kind;
    if (key in track.buckets) track.buckets[key]++;
    else if (Object.keys(track.buckets).length < MAX_BUCKETS) track.buckets[key] = 1;
    scheduleSave();
  }

  function momentsFor(id) {
    const track = tracks.get(id);
    if (!track) return [];
    return Object.entries(track.buckets)
      .map(([key, count]) => {
        const [second, kind] = key.split(":");
        return { second: +second, kind, count };
      })
      .sort((a, b) => a.second - b.second || a.kind.localeCompare(b.kind));
  }

  function report(id, listener) {
    const t = now();
    sweep(t);
    const counts = new Map();
    let listeners = 0;
    for (const p of peers.values()) {
      if (!active(p, t)) continue;
      listeners++;
      if (p.country) counts.set(p.country, (counts.get(p.country) || 0) + 1);
    }
    // The asker counts even if their own poll has not landed yet.
    if (listener && LISTENER.test(String(listener)) && !active(peers.get(listener), t)) listeners++;
    return {
      moments: momentsFor(id),
      countries: [...counts].map(([code, count]) => ({ code, count })).sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)),
      listeners,
    };
  }

  function publish(event) {
    const frame = `id: ${event.seq}\nevent: reaction\ndata: ${JSON.stringify(event)}\n\n`;
    for (const res of streams) {
      try {
        if(!res.write(frame)){streams.delete(res);res.end();}
      } catch {
        streams.delete(res);
      }
    }
  }

  function react(body, t) {
    const { listener, id, startedAt, kind, clientAction } = body || {};
    if (typeof listener!=="string" || !LISTENER.test(listener) || !KINDS.has(kind) || typeof id!=="string" || !TRACK.test(id) || !Number.isFinite(startedAt))
      return { status: 400, error: "invalid reaction" };
    if (clientAction !== undefined && (typeof clientAction !== "string" || !/^[a-f0-9]{32}$/.test(clientAction)))
      return { status: 400, error: "invalid reaction" };
    sweep(t);
    const peer = peers.get(listener);
    if (!active(peer, t)) return { status: 403, error: "listener not active" };
    const live = current();
    if (!live || live.id !== id || live.startedAt !== startedAt) return { status: 409, error: "track is not live" };
    const second = Math.floor((t - live.startedAt) / 1000);
    const info = trackInfo(id);
    const limit = Math.min(MAX_SECOND, info && Number.isFinite(info.durationSec) ? Math.ceil(info.durationSec) : MAX_SECOND);
    if (second < 0 || second > limit) return { status: 409, error: "outside the track" };

    const slot = `${id}:${live.startedAt}:${second}:${kind}`;
    if (peer.done.has(slot)) return { status: 200, event: peer.done.get(slot) };
    peer.recent = peer.recent.filter((x) => t - x < BURST_MS);
    const last = peer.recent[peer.recent.length - 1];
    if (peer.recent.length >= BURST_MAX || (last !== undefined && t - last < MIN_GAP_MS))
      return { status: 429, error: "too fast" };
    peer.recent.push(t);
    if (peer.done.size > 64) peer.done.clear();

    if (!burst || burst.air!==live.startedAt || burst.id!==id || t - burst.last > GROUP_MS || t - burst.start > GROUP_CAP_MS)
      burst = { id, air:live.startedAt, start: t, last: t, listeners: new Set(), waved: false };
    burst.last = t;
    burst.listeners.add(listener);
    const group = burst.listeners.size >= 2 && !burst.waved;
    if (group) burst.waved = true;

    bump(id, second, kind, t);
    // This per-press value only joins an optimistic spark to its live echo. It is never part of the saved song reaction.
    const event = { seq: ++seq, id, startedAt: live.startedAt, second, kind, group,
      ...(clientAction === undefined ? {} : {clientAction}) };
    if (peer.country) event.country = peer.country;
    peer.done.set(slot, event);
    publish(event);
    return { status: 200, event };
  }

  app.get("/api/room", (req, res) => {
    if (streams.size >= MAX_STREAMS) return res.sendStatus(503);
    res.set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.flushHeaders?.();
    res.write("retry: 5000\n: room\n\n");
    streams.add(res);
    req.on("close", () => streams.delete(res));
  });

  // A playback fault is private feedback, never a reaction or skip vote.
  // Use the player's position so a private replay can flag an earlier passage.
  const reports = path.join(dir,"studio-glitches.json");
  // Private replays never join the live room. Limit writes independently.
  const recentReports = new Map();
  app.post("/api/glitches", (req,res) => {
    const {listener,id,second} = req.body || {};
    if (typeof listener !== "string" || !LISTENER.test(listener)) return res.sendStatus(400);
    const t = now();
    for (const [key,at] of recentReports) if (t - at >= 10000) recentReports.delete(key);
    if (recentReports.has(listener) || recentReports.size >= 30) return res.sendStatus(429);
    if (typeof id !== "string" || !TRACK.test(id) || !Number.isInteger(second) || second < 0)
      return res.sendStatus(400);
    const track = trackInfo(id);
    if (!track || !(second < track.durationSec)) return res.sendStatus(400);
    try {
      const rows = fs.existsSync(reports) ? JSON.parse(fs.readFileSync(reports,"utf8")) : [];
      rows.push({id, second, studioVersion:track.studioVersion || null});
      fs.writeFileSync(reports+".tmp", JSON.stringify(rows.slice(-500)), {mode:0o600});
      fs.renameSync(reports+".tmp",reports);
      recentReports.set(listener,t);
      res.sendStatus(204);
    } catch { res.sendStatus(503); }
  });

  app.post("/api/reactions", (req, res) => {
    const out = react(req.body, now());
    if (out.error) return res.status(out.status).json({ error: out.error });
    res.json(out.event);
  });

  app.get("/api/moments/:id", (req, res) => {
    if (!TRACK.test(req.params.id)) return res.sendStatus(404);
    res.json({ moments: momentsFor(req.params.id) });
  });

  const heartbeat = setInterval(() => {
    for (const res of streams) {
      try {
        res.write(": ping\n\n");
      } catch {
        streams.delete(res);
      }
    }
    sweep(now());
  }, HEARTBEAT_MS);
  heartbeat.unref?.();

  return {
    touch,
    leave,
    report,
    flush() {
      if (saveTimer) clearTimeout(saveTimer);
      save();
    },
    close() {
      clearInterval(heartbeat);
      if (saveTimer) clearTimeout(saveTimer);
      for (const res of streams) res.end();
      streams.clear();
    },
  };
}

module.exports = { createRoom };
