
import assert from "node:assert/strict";
import test from "node:test";

test("a phone without WebGL 2 gets an explanation instead of a motionless moon", async t => {
  const screen = { replaceChildren(...nodes) { this.children = nodes; } };
  const canvas = { getContext(kind) { assert.equal(kind, "webgl2"); return null; } };
  const globalPage = {
    document: {
      body: screen, querySelector: key => key === "canvas" ? canvas : {},
      createElement: () => ({}),
    },
    location: { search: "" }, matchMedia: () => ({ matches: false }), playing: undefined,
  };
  for (const [key, value] of Object.entries(globalPage)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  await import("./page.mjs?unsupported");
  assert.equal(globalThis.playing, undefined);
  assert.match(screen.children[0].textContent, /WebGL 2/);
});
