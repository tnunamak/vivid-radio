import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { link, openLink } from "./link.mjs";

test("an invitation sent between a lift and the next frame carries that lift exactly once", async () => {
  let sent;
  const page = await openPage(new URL("./page.mjs?share", import.meta.url), {
    search: "?seed=684109&pair", navigator: { share: async message => { sent = message; } },
  });
  const share = document.querySelector("#send");
  page.down(200);
  page.up(200);
  page.frame();
  page.down(291);
  page.up(204);
  const { s, log } = page.playing, before = structuredClone(s);
  assert.equal(log.length, 2);
  await share.onclick();
  assert.deepEqual(s, before, "sharing advanced the game");
  const incoming = openLink(new URL(sent.url).hash);
  assert.equal(incoming.moves.length, 1);
  assert.equal(incoming.moves[0].hand[0], 0);
  assert.equal(incoming.moves[0].hand.at(-2), -87);
  page.frame();
  assert.equal(s.moves.length, 1);
  assert.equal(link(s), link(incoming));
  assert.deepEqual(s.path, incoming.path);
});

test("sharing the last point while the star is still falling promises a replay", async () => {
  let sent;
  const page = await openPage(new URL("./page.mjs?finish", import.meta.url), {
    search: "?seed=62872&pair", navigator: { share: async message => { sent = message; } },
  });
  const share = document.querySelector("#send");
  const { s } = page.playing;
  page.down(200);
  page.up(200);
  for (let i = 0; i < 5000 && s.phase !== "over"; i++) {
    page.frame();
    if (s.phase === "ready") {
      page.down(211);
      page.up(189);
    }
    if (s.phase === "fall" && s.point >= 0 && s.score[s.point] === 2) {
      await share.onclick();
      assert.match(sent.text, /last swing/);
      assert.equal(new URL(sent.url).hash, link(s));
      return;
    }
  }
  assert.fail("no deciding swing");
});
