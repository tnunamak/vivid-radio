// One station owns the volume. A new front can serve the old station while
// its own waits for the kernel lock, so the deployment health check can pass.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { spawn } = require("node:child_process");
const { pipeline } = require("node:stream");
const { setTimeout: delay } = require("node:timers/promises");

const dir = path.resolve(process.env.DATA_DIR || path.join(__dirname, "runtime"));
const socketPath = path.join(dir, "station.sock"), lock = path.join(dir, "station.lock");
const HOLD = 25_000, LINGER = 14_000 /* three health checks and the router's two seconds */, MAX_BODY = 5 * 1024 ** 2, MAX_HELD = 20 * 1024 ** 2;
const HOP = ["connection", "keep-alive", "proxy-connection", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade"];
const HANDOFF = "x-jam-handoff";
function onward(headers) {
  const out = { ...headers };
  for (const name of [...HOP, ...String(out.connection || "").toLowerCase().split(",").map(s => s.trim()), HANDOFF]) delete out[name];
  return out;
}

let child, trialChild, tried = false, leaving = false, held = 0;
const unavailable = res => { if (!res.destroyed && !res.headersSent) res.writeHead(503, { "Retry-After": "1", "Cache-Control": "no-store" }).end(); };
const exited = p => p.exitCode !== null || p.signalCode !== null ? Promise.resolve() : new Promise(resolve => p.once("exit", resolve));

function forward(req, res, body, until) {
  if (res.destroyed) return;
  const headers = onward(req.headers);
  if (body.length || headers["content-length"] !== undefined) headers["content-length"] = String(body.length);
  let connected = false, answered = false;
  const retry = () => {
    if (res.destroyed) return;
    if (req.url.split("?")[0] === "/api/state" || Date.now() >= until) return unavailable(res);
    res.retry = setTimeout(forward, 50, req, res, body, until);
  };
  const ask = res.ask = http.request({socketPath, agent: false, method: req.method, path: req.url, headers}, up => {
    answered = true;
    // Only this specific response, returned by the station before any route
    // ran, proves the request was never admitted. An ordinary 503 is passed on.
    if (up.statusCode === 503 && up.headers[HANDOFF] === "1") {
      up.resume(); up.once("end", retry); up.once("error", () => unavailable(res));
      return;
    }
    res.writeHead(up.statusCode, onward(up.headers));
    pipeline(up, res, () => {});
  });
  ask.on("socket", s => {
    if (!s.connecting) connected = true;
    else s.once("connect", () => { connected = true; });
  });
  ask.on("error", error => {
    if (res.destroyed) return;
    if (res.headersSent) return res.destroy();
    // Once a socket connects, the request may have changed state even when
    // there is no response. Never send it twice on an ambiguous transport error.
    if (!connected && !answered && ["ENOENT", "ECONNREFUSED"].includes(error.code)) return retry();
    unavailable(res);
  });
  ask.end(body);
}

const front = http.createServer((req, res) => {
  // A front that leaves says so first. The router then stops sending people here while it still answers them;
  // otherwise some would be sent to an address that has just vanished and wait half a minute for nothing.
  if (req.url.split("?")[0] === "/healthz" && (!tried || leaving)) return unavailable(res);
  const parts = []; let size = 0, reserved = true;
  const release = () => { if (reserved) { reserved = false; held -= size; parts.length = 0; } };
  res.once("close", () => { clearTimeout(res.retry); res.ask?.destroy(); release(); });
  req.on("data", part => {
    if (!reserved) return;
    if (size + part.length > MAX_BODY || held + part.length > MAX_HELD) {
      release();
      if (!res.headersSent) res.writeHead(size + part.length > MAX_BODY ? 413 : 503).end();
      req.resume();
      return;
    }
    size += part.length; held += part.length; parts.push(part);
  });
  req.on("end", () => { if (reserved) forward(req, res, Buffer.concat(parts), Date.now() + HOLD); });
  req.on("error", () => res.destroy());
  req.on("aborted", () => res.destroy());
});
front.listen(Number(process.env.PORT || 3000), () => console.log("[jam] front listening on :" + front.address().port));

// A syntax error or failed start must not make a new front healthy through
// the old station. The trial uses an empty folder, no credentials or studio.
async function trial() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "jam-trial-")), trialSocket = path.join(root, "s");
  const test = trialChild = spawn(process.execPath, ["server.js"], {cwd: __dirname, stdio: "inherit", env: {
    PATH: process.env.PATH, NODE_ENV: process.env.NODE_ENV, DATA_DIR: root, JAM_SOCKET: trialSocket,
    JAM_PREFLIGHT: "1", IDLE_QUEUE_TARGET: "0", WORLD_PULSE: "0", LIBRARY_LOOKUP: "off", AZIZAM_BASE: "http://127.0.0.1:9",
  }});
  let failed = false;
  test.on("error", () => { failed = true; });
  try {
    for (let i = 0; i < 200 && !leaving && !failed && test.exitCode === null && test.signalCode === null; i++) {
      const ready = await new Promise(resolve => {
        const req = http.get({socketPath: trialSocket, path: "/healthz", agent: false}, r => { r.resume(); resolve(r.statusCode === 200); });
        req.setTimeout(250, () => req.destroy()); req.on("error", () => resolve(false));
      });
      if (ready) return;
      await delay(100);
    }
    throw Error("this release does not start");
  } finally {
    if (!failed) {
      test.kill("SIGKILL");
      await exited(test);
    }
    trialChild = null;
    fs.rmSync(root, {recursive: true, force: true});
  }
}
function stop() {
  if (leaving) return;
  leaving = true;
  trialChild?.kill("SIGKILL");
  if (!child) return; // trial's finally ends the front
  child.kill("SIGTERM");
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
trial().then(() => {
  if (leaving) return process.exit(0);
  fs.mkdirSync(dir, {recursive: true});
  // --no-fork replaces the waiting flock process with server.js. The same
  // process owns the lock until it dies, even if the volume has a stale socket.
  child = spawn("flock", ["-F", lock, process.execPath, "server.js"], {
    cwd: __dirname, stdio: ["ignore", "inherit", "inherit", "ipc"], env: {...process.env, JAM_PREFLIGHT:"0", JAM_SOCKET: socketPath, DATA_DIR: dir},
  });
  child.on("error", error => { console.error("[jam]", error.message); process.exit(1); });
  child.once("spawn", () => { tried = true; });
  child.on("exit", () => {
    if (!leaving) return process.exit(1);
    // The old front can still serve the new owner through the same socket.
    setTimeout(() => process.exit(0), LINGER);
  });
}).catch(error => { if (!leaving) console.error("[jam]", error.message); process.exit(leaving ? 0 : 1); });
