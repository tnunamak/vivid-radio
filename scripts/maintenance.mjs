#!/usr/bin/env node
// The switch for a break of the studio, for people and agents. The radio plays on.
//   on --owner NAME --reason TEXT --for 90m     start it, or move its end time
//   wait --owner NAME [--timeout 20m]           return once the cards and the writer are free
//   off --owner NAME                            end it
//   status
// Answers are JSON. Exit 0: done. 2: it is not yours, or it has ended. 3: still not clear. 1: anything else.
import {readFileSync} from "node:fs";
import {homedir} from "node:os";
import path from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {fileURLToPath} from "node:url";

export function minutes(text) {
  const [, n, unit] = /^(\d+(?:\.\d+)?)(m|h)$/.exec(text ?? "") || [];
  if (!n) throw Error("Give a time such as 90m or 2h");
  return Number(n) * (unit === "h" ? 60 : 1);
}
export async function run(args, {call, say = console.log, now = Date.now, sleep = delay, step = 3000}) {
  const [verb, ...rest] = args, given = {};
  for (let i = 0; i < rest.length; i += 2) {
    if (!/^--(owner|reason|for|timeout)$/.test(rest[i]) || rest[i + 1] === undefined) throw Error("Unknown option " + rest[i]);
    given[rest[i].slice(2)] = rest[i + 1];
  }
  const {owner} = given;
  if (verb !== "status" && !owner) throw Error("Say who you are with --owner");
  const tell = ({status, body}) => {
    const {since, until, ...more} = body, time = at => at && new Date(at).toISOString();
    say(JSON.stringify({...more, since: time(since), until: time(until)}));
    if (![200, 409].includes(status)) throw Error("The station answered " + status);
    return status === 409 ? 2 : 0;
  };
  if (verb === "status") return tell(await call("GET"));
  if (verb === "on") return tell(await call("POST", {owner, reason: given.reason, until: now() + minutes(given.for) * 60_000}));
  if (verb === "off") return tell(await call("DELETE", {owner}));
  if (verb !== "wait") throw Error("Use on, wait, off or status");
  const end = now() + minutes(given.timeout ?? "30m") * 60_000;
  for (;;) {
    // The station may restart while we wait. The switch survives that, so ask again.
    const reply = await call("GET").catch(error => ({status: 0, body: {error: error.message}}));
    if (reply.status === 404) throw Error("The station refused the key");
    if (reply.status === 200) {
      if (reply.body.state === "off" || reply.body.owner !== owner) { tell(reply); return 2; }
      if (reply.body.state === "clear") return tell(reply);
    }
    if (now() + step > end) { say(JSON.stringify(reply.body)); return 3; }
    await sleep(step);
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const key = (process.env.JAM_MAINTENANCE_KEY || readFileSync(path.join(homedir(), ".config/jellyfish-jam/maintenance-token"), "utf8")).trim();
    const origin = process.env.JAM_ORIGIN || "https://radio.vivid.fish";
    process.exitCode = await run(process.argv.slice(2), {call: async (method, body) => {
      const reply = await fetch(origin + "/api/maintenance", {method, redirect: "error", signal: AbortSignal.timeout(15000),
        headers: {Authorization: "Bearer " + key, "Content-Type": "application/json"}, body: body && JSON.stringify(body)});
      return {status: reply.status, body: await reply.json().catch(() => ({}))};
    }});
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
