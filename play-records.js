// Keeps each match and rating from the phone games at /play/. A match is a seed and a
// finger, so it can be played again later on another machine. Nothing is replayed here:
// this process also plays the radio.
const express = require("express");
const fs = require("node:fs/promises");
const path = require("node:path");

function installPlayRecords(app, dir, {maxBytes = 100 * 1024 ** 2, perMinute = 60, now = Date.now} = {}) {
  let minute = 0, count = 0, last = Promise.resolve();
  // Counted for everyone together, before the body is read, so a flood costs the station
  // almost nothing. Behind the proxy every visitor has one address, so there is no fairer count.
  const limit = (_req, res, next) => {
    const at = Math.floor(now() / 60000);
    if (at !== minute) { minute = at; count = 0; }
    return ++count > perMinute ? res.sendStatus(429) : next();
  };
  app.post("/play/api/:kind", (req, res, next) => ["play", "feel"].includes(req.params.kind) ? next() : res.sendStatus(404),
    limit, express.json({limit: "1mb"}), (req, res) => {
      const body = req.body;
      if (!body || typeof body !== "object" || typeof body.game !== "string" || !/^[a-z]{2,12}$/.test(body.game)) return res.sendStatus(400);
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
