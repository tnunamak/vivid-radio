// The one switch that stops the studio while the radio plays on from finished songs,
// so that the graphics cards and the writer can do something else for a while.
//
// The break is a file: who asked, why, and when it ends by itself. Every copy of the
// station reads it each time, so a restart or two copies during a deploy cannot disagree.
// Work that has started finishes, and nothing new starts. "clear" means that no song,
// cover, lyric timing or beat search is open in any copy, and that every request to the
// gateway or the hosted writer was answered or has had its full time to stop.
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

// Whoever holds the long random key may use the switch. Only its hash is written here.
const KEEPER = "12871f689b014234da30256b835f8903083234b6ba35169e4e84713851c8af4d";
const sha = text => crypto.createHash("sha256").update(text).digest();
const LONGEST = 6 * 3600_000;       // a forgotten break cannot be longer than this
const SETTLE = 60_000;              // what the gateway gets to stop a request nobody waits for
const LONGEST_PAUSE = 300_000;
const refuse = (status, error, more) => Object.assign(Error(error), {status, more});

// Could the writer or the recorder be away? Then name the one to ask. A rejected lyric is not that.
function serviceDown(error) {
  for (let e = error, depth = 0; e && depth < 5; e = e.cause, depth++) {
    if (e.name === "TimeoutError" || (e instanceof TypeError && e.message === "fetch failed")) return e.kind || "writer";
    if (e.service) return ![400, 413, 422].includes(e.status) && (e.kind || "writer");
  }
  return false;
}

function createMaintenance({dir, now = Date.now, fetch: request = (...args) => globalThis.fetch(...args), pause = 18_000, look = async () => {}}) {
  const file = path.join(dir, "maintenance.json"), records = path.join(dir, "studio-work");
  const own = crypto.randomBytes(8).toString("hex") + ".json";
  const jobs = new Set(), sent = new Set(), missing = new Set();
  let looking = null, chance = false, recorded = 0, failures = 0, retryAt = 0;

  function write(target, value) {
    fs.mkdirSync(path.dirname(target), {recursive: true});
    const tmp = target + "." + crypto.randomBytes(5).toString("hex") + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(value), {mode: 0o600});
    fs.renameSync(tmp, target);
  }
  function read(target) { try { return JSON.parse(fs.readFileSync(target, "utf8")); } catch { return null; } }

  function lease() {
    const row = read(file);
    return row && typeof row.owner === "string" && row.until > now() && row.until <= now() + LONGEST ? row : null;
  }

  // Leave word on the disk before starting, and only then look at the switch. A copy that
  // turns the switch looks for these records afterwards, so one of the two always sees the other.
  function note() {
    const t = now();
    for (const r of sent) if (r.until <= t) sent.delete(r);
    const need = jobs.size || sent.size ? Math.max(t + SETTLE, ...[...sent].map(r => r.until)) : 0;
    if (!need && recorded) fs.rmSync(path.join(records, own), {force: true});
    if (need > recorded) write(path.join(records, own), {until: need + SETTLE});
    recorded = need > recorded ? need + SETTLE : need ? recorded : 0;
  }
  // A disk that refuses to be written may stop new songs. It must never stop the radio.
  function record() {
    try { note(); return true; }
    catch (error) { console.error("[jam] could not write down the studio's work:", error.message); return false; }
  }
  const heartbeat = setInterval(record, 20_000);
  heartbeat.unref();

  function track(label, action) {
    const job = {label};
    jobs.add(job);
    const done = () => { jobs.delete(job); record(); };
    return {done, noted: record(), run: async () => { try { return await action(); } finally { done(); } }};
  }
  // Start something new, or return null during a break.
  function start(label, action) {
    if (lease()) return null;
    const job = track(label, action);
    if (!job.noted || lease()) { job.done(); return null; }
    return job.run();
  }
  // Part of something that has started, such as its cover. It may outlast its song.
  const part = (label, action) => track(label, action).run();

  // Every request that costs the cards or the writer goes through here.
  async function send(url, init, limit = 300_000) {
    if (!jobs.size && lease()) throw Error("The studio is taking a break");
    const row = {until: now() + limit};
    sent.add(row);
    try {
      note();
      const reply = await request(url, init);
      sent.delete(row);
      return reply;
    } catch (error) {
      // Nobody heard how it ended, so the gateway may still be working on it.
      if (["ECONNREFUSED", "ENOTFOUND"].includes(error?.cause?.code)) sent.delete(row);
      else row.until = Math.max(row.until, now() + SETTLE);
      throw error;
    } finally { record(); }
  }

  function work() {
    record();
    const t = now(), rows = [...jobs].map(job => job.label);
    if (sent.size && !jobs.size) rows.push("a request nobody waits for, until " + new Date(Math.max(...[...sent].map(r => r.until))).toISOString());
    for (const name of fs.existsSync(records) ? fs.readdirSync(records) : []) {
      if (name === own || !name.endsWith(".json")) continue;
      const until = read(path.join(records, name))?.until;
      if (until > t) rows.push("another copy of the station, until " + new Date(until).toISOString());
      else if (until) fs.rmSync(path.join(records, name), {force: true});
    }
    return rows;
  }
  function status() {
    const held = lease(), open = work();
    return {state: !held ? "off" : open.length ? "draining" : "clear", ...held, work: open,
      ...(failures > 1 ? {trouble: {failures, retryAt}} : {})};
  }

  function on({owner, reason, until} = {}) {
    if (typeof owner !== "string" || !/^[\w .:@/-]{1,80}$/.test(owner)) throw refuse(400, "Name an owner, up to 80 plain characters");
    if (typeof reason !== "string" || !reason.trim() || reason.length > 200) throw refuse(400, "Give a reason, up to 200 characters");
    if (!Number.isFinite(until) || until <= now() || until > now() + LONGEST) throw refuse(400, "End it within the next 6 hours");
    const held = lease();
    if (held && held.owner !== owner) throw refuse(409, "Someone else has the switch", status());
    write(file, {owner, reason: reason.trim(), since: held?.since ?? now(), until});
    return status();
  }
  function off({owner} = {}) {
    const held = lease();
    if (held && held.owner !== owner) throw refuse(409, "Someone else has the switch", status());
    if (held) { fs.rmSync(file, {force: true}); worked(); }
    return status();
  }

  // Whether a service is away is never decided by somebody's request, because one request can
  // fail for ever on a service that works. A small fixed question to that service decides it.
  // Without an answer the studio pauses, a little longer each time, and asks that question again.
  // If it fails again, one song may try as well, so a flaw in the question cannot stop the studio.
  function ask() {
    return looking ??= (async () => {
      await null;
      try {
        for (const kind of missing) {
          const answer = start("a look whether the studio answers", () => look(kind));
          if (!answer) return true; // a planned break: nobody may ask now, so nobody is blamed
          await answer.catch(error => { if (serviceDown(error)) throw error; });
        }
        worked();
        return false;
      } catch {
        chance = failures > 0;
        retryAt = now() + Math.min(LONGEST_PAUSE, pause * 2 ** failures++);
        return true;
      } finally { looking = null; }
    })();
  }
  function worked() { failures = retryAt = 0; chance = false; missing.clear(); }
  // Was it the service, and not the request? Songs already under way in an outage count once.
  async function failed(error) {
    const kind = serviceDown(error);
    if (!kind) return false;
    while (looking) await looking;
    missing.add(kind);
    chance = false;
    return failures && now() < retryAt ? true : ask();
  }
  // May a new song start? After a pause the small question goes first, never a request.
  function closed() {
    if (lease() || looking) return true;
    if (failures && now() >= retryAt) void ask();
    return failures > 0 && !chance;
  }
  // What a listener is told. One failure is a hiccup and the next try follows at once.
  function away() {
    const held = lease();
    return held ? {planned: true, until: held.until} : failures > 1 ? {planned: false} : null;
  }

  function install(app, keeper = process.env.JAM_MAINTENANCE_HASH || KEEPER) {
    app.use("/api/maintenance", (req, res, next) => {
      const key = /^Bearer ([0-9a-f]{64})$/.exec(req.get("authorization") || "")?.[1];
      if (!key || !crypto.timingSafeEqual(sha(key), Buffer.from(keeper, "hex"))) return res.sendStatus(404);
      res.set("Cache-Control", "private, no-store");
      const act = {GET: status, POST: () => on(req.body), DELETE: () => off(req.body)}[req.method];
      if (!act) return res.sendStatus(405);
      try { res.json(act()); }
      catch (error) {
        if (!error.status) return next(error);
        res.status(error.status).json({error: error.message, ...error.more});
      }
    });
  }
  return {on, off, status, start, part, send, failed, worked, closed, away, install, close: () => clearInterval(heartbeat)};
}
module.exports = {createMaintenance, serviceDown};
