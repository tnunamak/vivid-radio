const fs = require("node:fs"),
  path = require("node:path");
const { hash, prepare, evidence } = require("./audio.cjs");
const { validate, score } = require("./score.cjs");
const [op, root, ...args] = process.argv.slice(2);
const load = (f) => JSON.parse(fs.readFileSync(f));
const read = (f) => load(path.join(root, f));
const save = (file, value) =>
  fs.writeFileSync(
    path.join(root, file),
    typeof value === "string" ? value : JSON.stringify(value, null, 2) + "\n",
    { flag: "wx", mode: 0o600 },
  );
function build() {
  const plan = read("plan.json"),
    freeze = validate(plan),
    files = read("files.json");
  if (read("freeze.json").digest !== freeze) throw Error("Plan changed since freeze");
  const used = new Set(),
    blind = [];
  const pairs = plan.briefs.map((b) => {
    const takes = files[b.id];
    if (!Array.isArray(takes) || takes.length !== 2)
      throw Error("Expected two takes or explicit failure for " + b.id);
    if (takes.some((t) => t.failure)) return { failure: takes.map((t) => t.failure || null) };
    const encoded = prepare(takes.map((t) => path.resolve(root, t.file)));
    const tracks = encoded.map(({ stats }, i) => {
      if (used.has(stats.pcm) || used.has(stats.source)) throw Error("Reused recording: " + b.id);
      used.add(stats.pcm);
      used.add(stats.source);
      if (stats.duration < plan.minSeconds || stats.peak > 0) throw Error("Short or clipping: " + b.id);
      return {
        ...stats,
        title: takes[i].title,
        tokens: takes[i].tokens,
        lyrics: evidence(takes[i].lyrics, takes[i].transcript),
      };
    });
    if (Math.abs(tracks[0].lufs - tracks[1].lufs) > 0.5) throw Error("Level mismatch: " + b.id);
    blind.push({
      id: b.id,
      request: b.request,
      tracks: encoded.map(({ stats, mp3 }) => ({ id: stats.recording, src: mp3.toString("base64") })),
    });
    return { tracks };
  });
  const study = hash(JSON.stringify([freeze, pairs])),
    key = { study, freeze, plan, pairs };
  if (blind.length) {
    const template = fs.readFileSync(path.join(__dirname, "room.html"), "utf8");
    const data = JSON.stringify({
      study,
      seconds: plan.minSeconds,
      pairs: blind,
      credits: plan.credits,
    }).replaceAll("<", "\\u003c");
    save(
      "Listen.html",
      template.replace("/*STUDY*/", () => data),
    );
  }
  save("key.json", key);
  console.log(JSON.stringify(score(key, []), null, 2));
}
if (op === "freeze")
  save("freeze.json", { digest: validate(read("plan.json")), created: new Date().toISOString() });
else if (op === "build") build();
else if (op === "score") console.log(JSON.stringify(score(read("key.json"), args.map(load)), null, 2));
else throw Error("Use freeze DIR, build DIR, or score DIR [ballots...]");
