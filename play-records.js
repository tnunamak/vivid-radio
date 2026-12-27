// Keeps each match and rating from the phone games at /play/. A match is a seed and a
// finger, so it can be played again later on another machine. Nothing is replayed here:
// this process also plays the radio.
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const {existsSync} = require("node:fs");

// Whoever holds a long random key may read the records back: the first is for our tools, the
// second for the owner's page of numbers, so either can be changed alone. Only their hashes are
// written here, and a hash of 256 random bits tells nobody the key.
const READERS = ["17065819b860f73cd92d4b9c03d5e13354b5ce0d83957e328d49a1aa29498e83", "e87c155d7e28abfa26e118af00c253a312b5c259a69d7317cfd46da707cfe542"];
const KINDS = ["play", "feel", "trace"], WATCH = 180e3;
// One piece of a visit, as kit/recorder.mjs sends it: numbers, short plain words and packed
// fingers. The words are the page's own. Nothing else has a place here, so nothing a person
// typed and no address can be kept by mistake.
const words = v => typeof v === "string" && v.length <= 200, number = v => typeof v === "number" && Number.isFinite(v);
const list = v => Array.isArray(v) && v.length <= 60 && v.every(q => number(q) || Array.isArray(q) && q.length <= 4 && q.every(number));
// The day of a race in Second Splash that is the same for everybody: 20270304.
const date = v => { const text = String(v).replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3"), at = new Date(text); return text.length === 10 && !Number.isNaN(at.getTime()) && at.toISOString().startsWith(text); };
const detail = ([name, v]) => name === "log" ? typeof v === "string" && /^[\w-]{0,60000}$/.test(v) : name === "tune" ? !!v && typeof v === "object" && Object.values(v).length <= 60 && Object.values(v).every(number) && (v.day === undefined || date(v.day)) : v === null || typeof v === "boolean" || number(v) || words(v) || list(v);
// What a first match tells (play/kit/lesson.mjs) is read out in words, so only its own words come in.
const SHOWN = ["begin", "hand", "touch", "wrong", "step", "right", "skip", "done", "idea"], TELLS = ["game", "what", "why", "alone", "uses", "ms"];
const shown = q => !!q && Object.keys(q).every(k => TELLS.includes(k)) && /^[a-z]{2,12}$/.test(q.game) && !(q.game in {}) && SHOWN.includes(q.what) && (q.why === undefined || words(q.why)) && (q.alone === undefined || typeof q.alone === "boolean") && [q.uses, q.ms].every(v => v === undefined || number(v));
const event = e => Array.isArray(e) && (e.length === 2 || e.length === 3) && number(e[0]) && e[0] >= 0 && /^[a-z]{2,10}$/.test(e[1]) && (e.length === 2 || !!e[2] && typeof e[2] === "object" && !Array.isArray(e[2]) && Object.keys(e[2]).length <= 24 && Object.entries(e[2]).every(detail)) && (e[1] !== "lesson" || shown(e[2]));
const pieceOk = body => !!body && typeof body === "object" && Object.keys(body).sort().join() === "events,n,phone,v,visit" && body.v === 1 && [body.visit, body.phone].every(id => typeof id === "string" && /^[0-9a-f]{16}$/.test(id)) &&
  Number.isInteger(body.n) && body.n >= 0 && body.n < 1e6 && Array.isArray(body.events) && body.events.length > 0 && body.events.length <= 1000 && body.events.every(event);
// How many people have played lately, so a release can wait for them. Only in memory, only a
// count. `watched` is how many seconds that count covers, because a new process has seen nothing.
function watcher(now) {
  const seen = new Map(), since = now();
  return {
    saw(who) { seen.delete(who); seen.set(who, now()); if (seen.size > 2000) seen.delete(seen.keys().next().value); },
    count() { for (const [who, at] of seen) if (now() - at > WATCH) seen.delete(who); return { playing: seen.size, watched: Math.min(WATCH, now() - since) / 1000 | 0 }; },
  };
}
const sha = text => crypto.createHash("sha256").update(text).digest();

function installPlayRecords(app, dir, {maxBytes = 100 * 1024 ** 2, perMinute = 60, tracesPerMinute = 240, now = Date.now, readers = READERS, rules = path.join(__dirname, "public/play")} = {}) {
  const express = require("express"), players = watcher(now);
  let last = Promise.resolve();
  // Two versions of a game are named by their files, so a name with no file behind it is refused.
  const named = body => ["version", "chosen", "other", "first", "second"].map(q => body[q]).every(name => name == null ||
    typeof name === "string" && /^[a-z]{2,12}(-[a-z]{2,12})?$/.test(name) && name.split("-")[0] === body.game &&
    existsSync(path.join(rules, name.includes("-") ? "versions" : "games", name + ".mjs")));
  // Which edition of a game's scoring a match was played by. Pages from before there were editions send none.
  const counted = ({edition}) => edition == null || Number.isInteger(edition) && edition >= 1 && edition <= 99;
  // Counted for everyone together, before the body is read, so a flood costs the station
  // almost nothing. Behind the proxy every visitor has one address, so there is no fairer count.
  // Reading and saving are counted apart, so guessing at the key cannot stop a match being saved.
  const limiter = (most = perMinute) => {
    let minute = 0, count = 0;
    return (_req, res, next) => {
      const at = Math.floor(now() / 60000);
      if (at !== minute) { minute = at; count = 0; }
      return ++count > most ? res.sendStatus(429) : next();
    };
  };
  app.get("/play/api/now", limiter(), (_req, res) => res.set("cache-control", "no-store").json(players.count()));
  app.get("/play/api/:kind", limiter(), (req, res) => {
    const key = /^Bearer ([0-9a-f]{64})$/.exec(req.get("authorization") || "")?.[1];
    if (!KINDS.includes(req.params.kind) || !key || !readers.some(hash => crypto.timingSafeEqual(sha(key), Buffer.from(hash, "hex")))) return res.sendStatus(404);
    res.set("cache-control", "no-store").type("text/plain");
    res.sendFile(path.join(dir, req.params.kind + ".jsonl"), {dotfiles: "allow", cacheControl: false}, error => error && !res.headersSent && res.sendStatus(404));
  });
  // One write at a time, so two matches never pass the size check together.
  const save = (kind, body, res) => {
    const line = JSON.stringify({...body, at: new Date(now()).toISOString()}) + "\n", file = path.join(dir, kind + ".jsonl");
    last = last.then(async () => {
      await fs.mkdir(dir, {recursive: true});
      const size = await fs.stat(file).then(s => s.size, e => { if (e.code === "ENOENT") return 0; throw e; });
      if (size + Buffer.byteLength(line) > maxBytes) return res.sendStatus(507);
      await fs.appendFile(file, line);
      res.sendStatus(204);
    }).catch(() => res.headersSent || res.sendStatus(503));
  };
  const failed = (error, _req, res, next) => res.headersSent ? next(error) : res.sendStatus(error.status || 400);
  // Pieces of visits are small and many, so they are counted apart and a flood of them
  // cannot stop a match from being saved. A phone that is refused keeps its piece and tries later.
  app.post("/play/api/trace", limiter(tracesPerMinute), express.json({limit: "64kb"}), (req, res) => {
    if (!pieceOk(req.body)) return res.sendStatus(400);
    if (!("late" in req.query) && req.body.events.some(e => e[1] === "hand")) players.saw(req.body.phone);
    save("trace", req.body, res);
  }, failed);
  app.post("/play/api/:kind", (req, res, next) => ["play", "feel"].includes(req.params.kind) ? next() : res.sendStatus(404),
    limiter(), express.json({limit: "1mb"}), (req, res) => {
      const body = req.body;
      if (!body || typeof body !== "object" || typeof body.game !== "string" || !/^[a-z]{2,12}$/.test(body.game) || !named(body) || !counted(body)) return res.sendStatus(400);
      // A page from before there were visits cannot say who it is, so all of those count as one.
      if (req.params.kind === "play" && body.game !== "check" && !body.visit) players.saw("an older page");
      save(req.params.kind, body, res);
    }, failed);
}
module.exports = {installPlayRecords, pieceOk, watcher};
