const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createStations } = require("./private-stations");

function deferred() {
  let resolve;
  const promise = new Promise((ok) => { resolve = ok; });
  return { promise, resolve };
}

const wait = (ms = 10) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(fn, label = "condition") {
  const end = Date.now() + 2_500;
  while (Date.now() < end) {
    const value = fn();
    if (value) return value;
    await wait(10);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

function harness(produce, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "private-stations-"));
  let clock = options.clock || 1_000_000;
  const studio = createStations({ dir, limit: options.limit || 4, produce, now: () => clock });
  return {
    dir, studio,
    setTime(value) { clock = value; },
    close() { studio.close(); fs.rmSync(dir, { recursive: true, force: true }); },
  };
}

function media({ title = "A private song", duration = 120, lyrics = "A line" } = {}) {
  return async ({ dir, coverReady }) => {
    fs.writeFileSync(path.join(dir, "audio.mp3"), "audio");
    fs.writeFileSync(path.join(dir, "cover.png"), "cover");
    coverReady();
    return { title, duration, lyrics, cover: false, caption: "private caption", family: "private family",
      sound: { mood: "private" }, intent: { premise: "private" }, writerModel: "local-test", studioVersion: "test-v1" };
  };
}

test("one-off jobs produce one private track, persist metadata and survive restart", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "private-stations-restart-"));
  let calls = 0;
  const produce = async (args) => { calls++; return media()(args); };
  const first = createStations({ dir, limit: 3, produce });
  const { id } = first.create({ name: "Only this song", text: "quiet and strange", kind: "song" });
  const ready = await until(() => first.snapshot().stations[0]?.tracks[0], "one-off track");
  assert.equal(calls, 1);
  assert.ok(first.file(id, ready.id, "audio"));
  assert.ok(first.file(id, ready.id, "cover"));
  assert.equal(first.snapshot().stations[0].tracks[0].caption, undefined);
  const saved = JSON.parse(fs.readFileSync(path.join(dir, "private-stations.json"), "utf8"));
  assert.equal(saved.stations[0].tracks[0].caption, "private caption");
  assert.equal(saved.stations[0].tracks[0].tuningAt, saved.stations[0].at);
  first.close();

  const restarted = createStations({ dir, limit: 3, produce });
  await wait(40);
  assert.equal(calls, 1, "completed one-off is not regenerated after restart");
  assert.deepEqual(restarted.snapshot().stations[0].tracks.map((t) => t.id), [ready.id]);
  restarted.remove(id);
  assert.equal(fs.existsSync(path.join(dir, "private-stations", id)), false);
  restarted.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test("private jobs serialize fairly and waiting stations report pressure", async () => {
  const gate = deferred();
  const order = [];
  const h = harness(async ({ station, dir }) => {
    order.push(station.id);
    if (order.length === 1) await gate.promise;
    fs.writeFileSync(path.join(dir, "audio.mp3"), "audio");
    return { title: station.text, duration: 120, lyrics: "line" };
  });
  try {
    const a = h.studio.create({ text: "first", kind: "station" }).id;
    h.studio.presence(a);
    await until(() => order.length === 1, "first private job");
    const b = h.studio.create({ text: "second", kind: "station" }).id;
    h.studio.presence(b);
    const snapshot = h.studio.snapshot();
    assert.equal(snapshot.stations.find((s) => s.id === b).pressure, true);
    assert.equal(order.length, 1, "only one private producer runs at a time");
    const before = fs.readFileSync(path.join(h.dir, "private-stations.json"), "utf8");
    h.studio.presence(b);
    assert.equal(fs.readFileSync(path.join(h.dir, "private-stations.json"), "utf8"), before,
      "presence heartbeats do not write persistence");
    gate.resolve();
    await until(() => order.length >= 2, "round-robin station");
    assert.deepEqual(order.slice(0, 2), [a, b]);
  } finally { h.close(); }
});

test("a station fills one ahead immediately, then follows playback pace and presence expiry", async () => {
  let calls = 0;
  const h = harness(async ({ dir }) => {
    calls++;
    fs.writeFileSync(path.join(dir, "audio.mp3"), "audio");
    return { title: `Track ${calls}`, duration: 10, lyrics: "line" };
  });
  try {
    const id = h.studio.create({ text: "one radio station", kind: "station" }).id;
    h.studio.presence(id);
    await until(() => calls === 2, "one track ahead");
    assert.equal(h.studio.snapshot().stations[0].tracks.length, 2);
    h.setTime(1_000_000 + 9_999);
    h.studio.presence(id);
    await wait(40);
    assert.equal(calls, 2, "the second track starts at the first track's projected end");
    h.setTime(1_000_000 + 10_000);
    h.studio.presence(id);
    await until(() => calls === 3, "third track starts one track ahead");
    h.setTime(1_000_000 + 55_001);
    await wait(1_100);
    assert.equal(calls, 3, "expired browser presence stops generation");
    h.studio.presence(id);
    await until(() => calls === 4, "station resumes on listener presence");
  } finally { h.close(); }
});

test("a long first recording starts its playback clock at completion", async () => {
  const gate = deferred();
  const starts = [];
  let calls = 0;
  const h = harness(async ({ dir, stillWanted }) => {
    calls++;
    starts.push(stillWanted);
    if (calls === 1) await gate.promise;
    fs.writeFileSync(path.join(dir, "audio.mp3"), "audio");
    return { title: `Track ${calls}`, duration: 180, lyrics: "line" };
  });
  try {
    const id = h.studio.create({ text: "long recording", kind: "station" }).id;
    h.studio.presence(id);
    await until(() => calls === 1, "first long recording");
    for (const elapsed of [40_000, 80_000, 120_000, 180_000]) {
      h.setTime(1_000_000 + elapsed);
      h.studio.presence(id);
    }
    gate.resolve();
    await until(() => h.studio.snapshot().stations[0].tracks.length === 1, "long track ready");
    const saved = JSON.parse(fs.readFileSync(path.join(h.dir, "private-stations.json"), "utf8"));
    assert.equal(saved.stations[0].tracks[0].scheduledStart, 1_180_000,
      "the track starts when its three-minute production completes");
    await until(() => calls === 2, "next recording starts as the first track airs");
  } finally { h.close(); }
});

test("a queued private recording rechecks presence at FIFO start and cleans up a declined job", async () => {
  const gate = deferred();
  let firstJob;
  let calls = 0;
  const h = harness(async (args) => {
    calls++;
    if (calls === 1) {
      firstJob = args;
      await gate.promise;
      if (!args.stillWanted()) return null;
    }
    fs.writeFileSync(path.join(args.dir, "audio.mp3"), "audio");
    return { title: `Track ${calls}`, duration: 120, lyrics: "line" };
  });
  try {
    const id = h.studio.create({ text: "only record while heard", kind: "station" }).id;
    h.studio.presence(id);
    await until(() => firstJob, "queued recorder request");
    assert.equal(firstJob.stillWanted(), true);
    h.setTime(1_045_001);
    assert.equal(firstJob.stillWanted(), false);
    gate.resolve();
    await until(() => fs.existsSync(path.join(h.dir, "private-stations", id, firstJob.id)) === false,
      "declined job directory cleanup");
    assert.equal(h.studio.snapshot().stations[0].tracks.length, 0);
    h.studio.presence(id);
    await until(() => h.studio.snapshot().stations[0].tracks.length === 2, "active station resumed");
  } finally { h.close(); }
});

test("retuning invalidates an in-flight result and uses the updated request", async () => {
  const gates = [deferred(), deferred()];
  const prompts = [];
  let count = 0;
  const h = harness(async ({ station, dir }) => {
    prompts.push(station.text);
    const index = count++;
    await gates[index].promise;
    fs.mkdirSync(dir, { recursive: true }); // model the writer completing late
    fs.writeFileSync(path.join(dir, "audio.mp3"), "late audio");
    return { title: station.text, duration: 120, lyrics: "line" };
  });
  try {
    const id = h.studio.create({ text: "old direction", kind: "station" }).id;
    h.studio.presence(id);
    await until(() => prompts.length === 1, "old job");
    h.studio.retune(id, { text: "new direction" });
    gates[0].resolve();
    await until(() => prompts.length === 2, "new job after stale completion");
    assert.deepEqual(prompts, ["old direction", "new direction"]);
    gates[1].resolve();
    await until(() => h.studio.snapshot().stations[0]?.tracks.length === 1, "new direction published");
    assert.equal(h.studio.snapshot().stations[0].tracks[0].title, "new direction");

  } finally { h.close(); }
});

test("deleting an in-flight station prevents a late result from returning", async () => {
  const gate = deferred();
  let args;
  const h = harness(async (value) => {
    args = value;
    await gate.promise;
    fs.mkdirSync(value.dir, { recursive: true });
    fs.writeFileSync(path.join(value.dir, "audio.mp3"), "late audio");
    return { title: "late", duration: 120, lyrics: "line" };
  });
  try {
    const id = h.studio.create({ text: "delete while working", kind: "station" }).id;
    h.studio.presence(id);
    await until(() => args, "job to delete");
    const staleDir = path.join(h.dir, "private-stations", id);
    h.studio.remove(id);
    gate.resolve();
    await wait(100);
    assert.equal(h.studio.snapshot().stations.some((s) => s.id === id), false);
    assert.equal(fs.existsSync(staleDir), false);
  } finally { h.close(); }
});

test("generation failures back off, stop after three attempts and retry on a fresh visit", async () => {
  let calls = 0;
  const h = harness(async ({ dir }) => {
    calls++;
    if (calls <= 3) throw new Error("temporary render failure");
    fs.writeFileSync(path.join(dir, "audio.mp3"), "audio");
    return { title: "recovered", duration: 120, lyrics: "line" };
  });
  try {
    const id = h.studio.create({ text: "recoverable", kind: "station" }).id;
    h.studio.presence(id);
    await until(() => calls === 1, "first attempt");
    await until(() => h.studio.snapshot().stations[0].stage === "retrying", "first backoff");
    h.setTime(1_003_000);
    h.studio.presence(id);
    await until(() => calls === 2, "second attempt");
    await until(() => h.studio.snapshot().stations[0].stage === "retrying", "second backoff");
    h.setTime(1_010_000);
    h.studio.presence(id);
    await until(() => calls === 3, "third attempt");
    await until(() => h.studio.snapshot().stations[0].stage === "failed", "bounded failure");
    assert.equal(h.studio.snapshot().stations[0].error, undefined, "private error details are not exposed");
    await wait(1_100);
    assert.equal(calls, 3, "failed job does not spin");
    h.setTime(1_100_000);
    h.studio.presence(id);
    await until(() => h.studio.snapshot().stations[0].tracks[0]?.title === "recovered", "manual retry on return");
  } finally { h.close(); }
});

test("track retention is bounded and validates identifiers and session limits", async () => {
  let calls = 0;
  const h = harness(async ({ dir }) => {
    calls++;
    fs.writeFileSync(path.join(dir, "audio.mp3"), "audio");
    return { title: `Song ${calls}`, duration: 10, lyrics: "line" };
  }, { limit: 1 });
  try {
    assert.throws(() => h.studio.create({ text: "", kind: "station" }), { status: 400 });
    const id = h.studio.create({ text: "allowed", kind: "station" }).id;
    assert.throws(() => h.studio.create({ text: "over limit", kind: "song" }), { status: 409 });
    assert.equal(h.studio.presence("../escape"), false);
    assert.equal(h.studio.file(id, "../escape", "audio"), null);
    h.studio.presence(id);
    await until(() => calls >= 2, "initial buffered tracks");
    const first = h.studio.snapshot().stations[0].tracks.at(-1).id;
    while (calls < 26) {
      await wait(35);
      const target = calls + 1;
      h.setTime(1_000_000 + (calls - 1) * 10_000);
      h.studio.presence(id);
      await until(() => calls >= target, "track generation");
      await until(() => h.studio.snapshot().stations[0].tracks[0]?.title === `Song ${target}`, "new retained track");
    }
    const trackIds = h.studio.snapshot().stations[0].tracks.map((track) => track.id);
    assert.equal(trackIds.length, 24);
    assert.equal(h.studio.file(id, first, "audio"), null, "evicted media is removed with its row");
  } finally { h.close(); }
});

test("retuning leaves earlier songs playable outside automatic rotation", async () => {
  const h = harness(media());
  try {
    const {id} = h.studio.create({kind:"station",text:"quiet"});
    h.studio.presence(id);
    const tracks = () => h.studio.snapshot().stations[0].tracks;
    await until(() => tracks().length === 2);
    const first = tracks()[0].id;
    h.setTime(1_000_010);
    h.studio.retune(id,{text:"noisy"});
    assert.ok(tracks().every(t => !t.current));
    await until(() => tracks().some(t => t.current));
    assert.ok(h.studio.file(id,first,"audio"));
    assert.equal(tracks().find(t => t.id === first).current,false);
  } finally { h.close(); }
});

test("a full studio offers expired browser slots on restart and keeps owner songs", async t => {
  const h = harness(media(), {limit:2});
  t.after(()=>h.close());
  const item = {kind:"song", text:"summer"};
  h.studio.create(item);
  const {id} = h.studio.create(item,"guest");
  const song = await until(()=>h.studio.snapshot("guest").stations[0]?.tracks[0],"guest recording");
  h.studio.close();
  let clock = 1_000_000;
  const next = createStations({dir:h.dir,limit:2,produce:media(),now:()=>clock});
  t.after(()=>next.close());
  assert.equal(next.snapshot("other").limit,0);
  assert.equal(next.snapshot("guest").stations[0].id,id);
  assert.equal(next.snapshot().stations.length,1);
  assert.equal(next.file(id,song.id,"audio","other"),null);
  clock += 32 * 86400_000;
  assert.equal(next.snapshot("other").limit,1);
  next.create(item,"other");
  assert.equal(next.snapshot("guest").stations.length,0);
  assert.equal(next.snapshot().stations.length,1);
});
