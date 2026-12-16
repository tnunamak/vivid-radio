const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const express = require("express");
const { createRoom } = require("./room");

const ID = "0123456789abcdef";
const ID2 = "fedcba9876543210";
const START = 1_000_000;
const who = (n) => "listener-" + String(n).padStart(4, "0");

async function station(options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "room-"));
  const clock = { t: START + 10_000 };
  const live = { id: ID, startedAt: START };
  const app = express();
  app.use(express.json());
  const room = createRoom({
    app,
    dir,
    current: () => (options.idle ? null : live),
    trackInfo: () => ({ durationSec: 120 }),
    now: () => clock.t,
  });
  const server = await new Promise((ok) => {
    const s = app.listen(0, "127.0.0.1", () => ok(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = async (body) => {
    const res = await fetch(base + "/api/reactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  const react = (listener, kind = "heart", extra = {}) => post({ listener, id: ID, startedAt: START, kind, ...extra });
  const streams = [];
  const watch = async () => {
    const events = [];
    let raw = "";
    let req;
    await new Promise((ok) => {
      req = http.get(base + "/api/room", (res) => {
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          raw += chunk;
          for (const part of raw.split("\n\n").slice(0, -1)) {
            const m = /event: reaction\ndata: (.*)/.exec(part);
            if (m) events.push(JSON.parse(m[1]));
          }
          raw = raw.slice(raw.lastIndexOf("\n\n") + 2 || 0);
        });
        ok(res);
      });
    });
    streams.push(req);
    return events;
  };
  const settle = () => new Promise((ok) => setTimeout(ok, 50));
  const close = async () => {
    for (const r of streams) r.destroy();
    room.close();
    server.closeAllConnections?.();
    await new Promise((ok) => server.close(ok));
    fs.rmSync(dir, { recursive: true, force: true });
  };
  return { room, live, clock, dir, base, react, post, watch, settle, close };
}

test("a touched listener's reaction is stamped with the server's live second and streamed", async () => {
  const s = await station();
  try {
    const events = await s.watch();
    s.room.touch(who(1), "US");
    const r = await s.react(who(1), "fire");
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { seq: 1, id: ID, startedAt: START, second: 10, kind: "fire", country: "US", group: false });
    await s.settle();
    assert.deepEqual(events, [r.body]);
  } finally {
    await s.close();
  }
});

test("listeners who are unknown, stale, gone, or reacting to another track are refused", async () => {
  const s = await station();
  try {
    assert.equal((await s.react(who(1))).status, 403);
    s.room.touch(who(1));
    s.clock.t += 31_000;
    assert.equal((await s.react(who(1))).status, 403, "stale after 30s without a poll");
    s.room.touch(who(1));
    assert.equal((await s.react(who(1))).status, 200);
    s.clock.t += 1_000;
    assert.equal((await s.react(who(1), "heart", { id: ID2 })).status, 409);
    assert.equal((await s.react(who(1), "heart", { startedAt: START - 5 })).status, 409);
    assert.equal((await s.react(who(1), "poop")).status, 400);
    assert.equal((await s.react("short")).status, 400);
    s.room.leave(who(1));
    assert.equal((await s.react(who(1))).status, 403);
  } finally {
    await s.close();
  }
});

test("nothing can be posted while no track is live", async () => {
  const s = await station({ idle: true });
  try {
    s.room.touch(who(1));
    assert.equal((await s.react(who(1))).status, 409);
  } finally {
    await s.close();
  }
});

test("concurrent peers all see the same ordered events on every stream", async () => {
  const s = await station();
  try {
    const a = await s.watch();
    const b = await s.watch();
    const peers = [1, 2, 3, 4].map(who);
    peers.forEach((p) => s.room.touch(p));
    const kinds = ["heart", "fire", "tears", "wow"];
    const results = await Promise.all(peers.map((p, i) => s.react(p, kinds[i])));
    assert.ok(results.every((r) => r.status === 200));
    await s.settle();
    assert.equal(a.length, 4);
    assert.deepEqual(a, b);
    assert.deepEqual(a.map((e) => e.seq), [1, 2, 3, 4]);
    assert.equal(a.filter((e) => e.group).length, 1, "one wave for the whole burst");
  } finally {
    await s.close();
  }
});

test("a repeat of the same kind in the same second counts once and is not rebroadcast", async () => {
  const s = await station();
  try {
    const events = await s.watch();
    s.room.touch(who(1));
    const first = await s.react(who(1));
    s.clock.t += 450; // same second, past the minimum gap
    const again = await s.react(who(1));
    assert.equal(again.status, 200);
    assert.deepEqual(again.body, first.body);
    await s.settle();
    assert.equal(events.length, 1);
    assert.deepEqual(s.room.report(ID).moments, [{ second: 10, kind: "heart", count: 1 }]);
  } finally {
    await s.close();
  }
});

test("a listener is held to a minimum gap and a burst cap, others are unaffected", async () => {
  const s = await station();
  try {
    s.room.touch(who(1));
    s.room.touch(who(2));
    assert.equal((await s.react(who(1), "heart")).status, 200);
    s.clock.t += 100;
    assert.equal((await s.react(who(1), "fire")).status, 429, "too soon after the last one");
    assert.equal((await s.react(who(2), "fire")).status, 200);
    let ok = 0;
    for (let i = 0; i < 20; i++) {
      s.clock.t += 500;
      s.room.touch(who(1));
      s.room.touch(who(2));
      const r = await s.react(who(1), ["wow", "heart", "fire", "tears"][i % 4]);
      if (r.status === 200) ok++;
    }
    assert.ok(ok > 0 && ok <= 10, `burst cap held, got ${ok}`);
    s.clock.t += 11_000;
    s.room.touch(who(1));
    assert.equal((await s.react(who(1), "tears")).status, 200, "allowed again after the window");
  } finally {
    await s.close();
  }
});

test("group is set once when two unique listeners react within 5 seconds, and again for a new burst", async () => {
  const s = await station();
  try {
    [1, 2, 3].forEach((n) => s.room.touch(who(n)));
    const e1 = (await s.react(who(1))).body;
    s.clock.t += 1_000;
    const solo = (await s.react(who(1), "fire")).body;
    s.clock.t += 1_000;
    const e2 = (await s.react(who(2))).body;
    s.clock.t += 1_000;
    const e3 = (await s.react(who(3))).body;
    assert.deepEqual([e1.group, solo.group, e2.group, e3.group], [false, false, true, false]);
    s.clock.t += 6_000;
    [1, 2, 3].forEach((n) => s.room.touch(who(n)));
    const n1 = (await s.react(who(1), "wow")).body;
    s.clock.t += 500;
    const n2 = (await s.react(who(2), "wow")).body;
    assert.deepEqual([n1.group, n2.group], [false, true]);
  } finally {
    await s.close();
  }
});

test("moments persist across replays, restarts, and are served for replay without any listener data", async () => {
  const s = await station();
  try {
    s.room.touch(who(1), "GB");
    s.room.touch(who(2), "US");
    await s.react(who(1), "heart");
    await s.react(who(2), "heart");
    s.clock.t += 5_000;
    await s.react(who(1), "tears");
    // Replay of the same track later: a new play, same recording.
    s.clock.t += 600_000;
    s.room.touch(who(1));
    s.live.startedAt = s.clock.t - 10_000;
    const replay = await s.post({ listener: who(1), id: ID, startedAt: s.live.startedAt, kind: "heart" });
    assert.equal(replay.status, 200);
    const expected = [
      { second: 10, kind: "heart", count: 3 },
      { second: 15, kind: "tears", count: 1 },
    ];
    assert.deepEqual(s.room.report(ID).moments.slice(0, 2), expected);
    s.room.flush();
    const saved = fs.readFileSync(path.join(s.dir, "room-moments.json"), "utf8");
    assert.ok(!/GB|US|listener-|country/.test(saved), "nothing about people on disk");

    const res = await fetch(s.base + "/api/moments/" + ID);
    assert.deepEqual(Object.keys(await res.json()), ["moments"]);
    assert.equal((await fetch(s.base + "/api/moments/nope")).status, 404);
    assert.deepEqual(await (await fetch(s.base + "/api/moments/" + ID2)).json(), { moments: [] });

    const app = express();
    const reborn = createRoom({ app, dir: s.dir, current: () => null, trackInfo: () => null, now: () => 0 });
    assert.deepEqual(reborn.report(ID).moments.slice(0, 2), expected);
    reborn.close();
  } finally {
    await s.close();
  }
});

test("countries come only from active opt-in listeners and are never stored", async () => {
  const s = await station();
  try {
    s.room.touch(who(1), "US");
    s.room.touch(who(2), "US");
    s.room.touch(who(3), "DE");
    s.room.touch(who(4)); // no opt-in
    s.room.touch(who(5), "not-a-country");
    assert.deepEqual(s.room.report(ID, who(1)), {
      moments: [],
      countries: [{ code: "US", count: 2 }, { code: "DE", count: 1 }],
      listeners: 5,
    });
    s.room.leave(who(2));
    s.clock.t += 31_000;
    s.room.touch(who(3));
    const later = s.room.report(ID);
    assert.deepEqual(later.countries, []);
    assert.equal(later.listeners, 1);
    s.room.touch(who(4));
    const opted = await s.react(who(4));
    assert.equal("country" in opted.body, false, "no country key without opt-in");
    assert.deepEqual(Object.keys(opted.body).sort(), ["group", "id", "kind", "second", "seq", "startedAt"]);
  } finally {
    await s.close();
  }
});

test("events never carry a listener identity or address", async () => {
  const s = await station();
  try {
    const events = await s.watch();
    s.room.touch(who(1), "FR");
    await s.react(who(1));
    await s.settle();
    const wire = JSON.stringify(events);
    assert.ok(!wire.includes("listener") && !wire.includes("127.0.0.1"));
  } finally {
    await s.close();
  }
});

test("silent peers are forgotten and the peer table stays bounded", async () => {
  const s = await station();
  try {
    for (let i = 0; i < 50; i++) s.room.touch(who(i), "US");
    s.clock.t += 100_000;
    s.room.touch(who(999));
    assert.equal(s.room.report(ID).listeners, 1);
    assert.equal(s.room.touch("bad id"), false);
  } finally {
    await s.close();
  }
});

test("glitch marks use private playback time, survive polls and never become reactions", async t=>{
  const s=await station();
  t.after(s.close);
  const post=async second=>(await fetch(s.base+"/api/glitches",{method:"POST",
    headers:{"Content-Type":"application/json"},body:JSON.stringify({id:ID2,second,listener:who(1),country:"US",studioVersion:"fake"})})).status;
  // A private replay can report a glitch without ever joining live.
  for(const bad of [-1,120,0.5,"45"]) assert.equal(await post(bad),400);
  assert.equal(await post(60),204);
  assert.equal(s.room.report(ID2).listeners,0);
  s.room.touch(who(1),"US");
  assert.equal(await post(61),429);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(s.dir,"studio-glitches.json"))),[{id:ID2,second:60,studioVersion:null}]);
  assert.deepEqual(s.room.report(ID2,who(1)).moments,[]);
});
