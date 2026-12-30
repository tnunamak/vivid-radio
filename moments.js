// Each shared record keeps its own audio and artwork links after archive
// rotation. A second timestamp on the same recording uses no extra storage.
const fs = require("node:fs");
const path = require("node:path");

const valid = (id) => /^[a-f0-9]{16}$/.test(id);
const encode = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

function installMoments(app, root, tracks, readTrack, fetchAudio = async () => {}) {
  const saved = path.join(root, "shared");
  const {playerPage} = require("./player-page");
  const origin = process.env.PUBLIC_ORIGIN || "https://radio.vivid.fish";
  fs.mkdirSync(saved, { recursive: true });
  function keep(id) {
    const dest = path.join(saved, id);
    if (fs.existsSync(dest)) {
      const now = new Date();
      fs.utimesSync(dest, now, now);
      return;
    }
    const track = readTrack(id);
    if (!track) return;
    const tmp = fs.mkdtempSync(path.join(saved, ".staging-"));
    try {
      for (const name of [track.file, track.cover].filter(Boolean)) {
        const source = fs.existsSync(path.join(tracks,id,name)) ? tracks : path.join(root,"library");
        fs.linkSync(path.join(source, id, name), path.join(tmp, name));
      }
      const { title, tags, lyrics, timings, caption, note, durationSec, file, cover, studioVersion } = track;
      fs.writeFileSync(
        path.join(tmp, "meta.json"),
        JSON.stringify({ id, studioVersion, title, tags, lyrics, timings, caption, note, durationSec, file, cover }),
      );
      fs.renameSync(tmp, dest);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    const records = fs
      .readdirSync(saved)
      .filter(valid)
      .map((name) => ({ name, time: fs.statSync(path.join(saved, name)).mtimeMs }));
    for (const old of records.sort((a, b) => b.time - a.time).slice(160)) {
      fs.rmSync(path.join(saved, old.name), { recursive: true, force: true });
    }
  }
  app.post("/api/share/:id", async (req, res) => {
    const id = req.params.id;
    const track = valid(id) && readTrack(id);
    if (!track) return res.sendStatus(404);
    try {
      await fetchAudio(id, track.file);
      keep(id);
    } catch (error) { return error.code === "ENOENT" ? res.sendStatus(404) : res.set("Retry-After", "15").sendStatus(503); }
    res.json({ path: "/s/" + id });
  });
  app.get("/s/:id", (req, res) => {
    const id = req.params.id;
    const track = valid(id) && readTrack(id);
    if (!track) return res.redirect("/?expired=1");
    const start = Math.max(
      0,
      Math.min(Math.floor(Number(req.query.t) || 0), Math.max(0, Math.floor(track.durationSec) - 2)),
    );
    const url = new URL("/s/" + id + "?t=" + start, origin);
    const title = encode(track.title) + " · Jellyfish Jam";
    const at = Math.floor(start / 60) + ":" + String(start % 60).padStart(2, "0");
    const image = new URL(track.cover ? "/cover/" + id : "/icon-512.png", origin);
    // Share only listening data. No station requests, listener names or history.
    const { tags, lyrics, timings, caption, note, durationSec, cover } = track;
    const data = JSON.stringify({
      id,
      title: track.title,
      studioVersion: track.studioVersion,
      tags,
      lyrics,
      timings,
      caption,
      note,
      durationSec,
      cover,
      start,
    }).replaceAll("<", "\\u003c");
    const head = `<title>${title}</title>
<meta property="og:title" content="${title}">
<meta property="og:description" content="Listen from ${at}, then join the live station.">
<meta property="og:type" content="music.song">
<meta property="og:image" content="${encode(image)}">
<meta property="og:url" content="${encode(url)}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/json" id="sharedRecord">${data}</script>`;
    res.set("Cache-Control", "no-store").send(playerPage(req).replace(/<!-- station preview -->[\s\S]*?<!-- end station preview -->/, () => head));
  });
}
module.exports = { installMoments };
