// Keeps each match and rating from the phone games at /play/. A match is a seed and a
// finger, so it can be played again later on another machine. Nothing is replayed here:
// this process also plays the radio.
const express = require("express");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const {existsSync} = require("node:fs");

// Whoever holds the long random key may read the records back. Only its hash is written here,
// and a hash of 256 random bits tells nobody the key.
const READER = "17065819b860f73cd92d4b9c03d5e13354b5ce0d83957e328d49a1aa29498e83";
const sha = text => crypto.createHash("sha256").update(text).digest();

function installPlayRecords(app, dir, {maxBytes = 100 * 1024 ** 2, perMinute = 60, now = Date.now, reader = READER, rules = path.join(__dirname, "public/play")} = {}) {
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
  const limiter = () => {
    let minute = 0, count = 0;
    return (_req, res, next) => {
      const at = Math.floor(now() / 60000);
      if (at !== minute) { minute = at; count = 0; }
      return ++count > perMinute ? res.sendStatus(429) : next();
    };
  };
  app.get("/play/api/:kind", limiter(), (req, res) => {
    const key = /^Bearer ([0-9a-f]{64})$/.exec(req.get("authorization") || "")?.[1];
    if (!["play", "feel"].includes(req.params.kind) || !key || !crypto.timingSafeEqual(sha(key), Buffer.from(reader, "hex"))) return res.sendStatus(404);
    res.set("cache-control", "no-store").type("text/plain");
    res.sendFile(path.join(dir, req.params.kind + ".jsonl"), {dotfiles: "allow", cacheControl: false}, error => error && !res.headersSent && res.sendStatus(404));
  });
  app.post("/play/api/:kind", (req, res, next) => ["play", "feel"].includes(req.params.kind) ? next() : res.sendStatus(404),
    limiter(), express.json({limit: "1mb"}), (req, res) => {
      const body = req.body;
      if (!body || typeof body !== "object" || typeof body.game !== "string" || !/^[a-z]{2,12}$/.test(body.game) || !named(body) || !counted(body)) return res.sendStatus(400);
      const line = JSON.stringify({...body, at: new Date(now()).toISOString()}) + "\n";
      const file = path.join(dir, req.params.kind + ".jsonl");
      // One write at a time, so two matches never pass the size check together.
      last = last.then(async () => {
        await fs.mkdir(dir, {recursive: true});
        const size = await fs.stat(file).then(s => s.size, e => { if (e.code === "ENOENT") return 0; throw e; });
        if (size + Buffer.byteLength(line) > maxBytes) return res.sendStatus(507);
        await fs.appendFile(file, line);
        res.sendStatus(204);
      }).catch(() => res.headersSent || res.sendStatus(503));
    }, (error, _req, res, next) => res.headersSent ? next(error) : res.sendStatus(error.status || 400));
}
module.exports = {installPlayRecords};
