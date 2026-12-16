"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { identifyRenderer } = require("./renderer-profile.js");

function catalog() {
  return {
    data: [
      {
        id: "music",
        azizam_alias: true,
        azizam_resolves_to: { audio_generate: "ace-music-v1-flash" },
      },
      {
        id: "ace-music-v1-flash",
        azizam_workflow: true,
        azizam_workflow_id: "audio.generate.ace-music-v1-flash",
        azizam_intent: "audio.generate",
        azizam_backend: "comfyui",
        azizam_manifest_version: "0.1.0",
      },
    ],
  };
}

const expected = {
  requested: "music",
  resolved: "ace-music-v1-flash",
  workflow: "audio.generate.ace-music-v1-flash",
  backend: "comfyui",
  version: "0.1.0",
};

test("complete valid example resolves through the alias", () => {
  assert.deepEqual(identifyRenderer("music", catalog()), expected);
});

test("direct workflow ID resolves to itself", () => {
  assert.deepEqual(identifyRenderer("ace-music-v1-flash", catalog()), {
    ...expected,
    requested: "ace-music-v1-flash",
  });
});

test("malformed input returns undefined", () => {
  const bad = [
    [undefined, catalog()],
    [null, catalog()],
    [42, catalog()],
    ["", catalog()],
    ["music ", catalog()],
    ["music!", catalog()],
    ["x".repeat(161), catalog()],
    ["music", undefined],
    ["music", null],
    ["music", "music"],
    ["music", []],
    ["music", {}],
    ["music", { data: {} }],
    ["music", { data: [] }],
    ["music", { data: [null, "music", 42] }],
    ["unknown-model", catalog()],
  ];
  for (const [model, cat] of bad) {
    assert.equal(identifyRenderer(model, cat), undefined, JSON.stringify(model));
  }
  // Broken alias / workflow evidence.
  for (const mutate of [
    (c) => { c.data[0].azizam_alias = "true"; },
    (c) => { delete c.data[0].azizam_resolves_to; },
    (c) => { c.data[0].azizam_resolves_to = "ace-music-v1-flash"; },
    (c) => { c.data[0].azizam_resolves_to = {}; },
    (c) => { c.data[0].azizam_resolves_to = { audio_generate: 42 }; },
    (c) => { c.data[0].azizam_resolves_to = { audio_generate: "" }; },
    (c) => { c.data[0].azizam_resolves_to = { chat: "ace-music-v1-flash" }; },
    (c) => { c.data[1].azizam_workflow = 1; },
    (c) => { delete c.data[1].azizam_workflow_id; },
    (c) => { c.data[1].azizam_backend = ""; },
    (c) => { c.data[1].azizam_backend = "comfy ui"; },
    (c) => { c.data[1].azizam_manifest_version = "0.1.0;rm"; },
    (c) => { c.data[1].azizam_workflow_id = "x".repeat(161); },
    (c) => { c.data[0].azizam_workflow = true; },
  ]) {
    const c = catalog();
    mutate(c);
    assert.equal(identifyRenderer("music", c), undefined);
  }
});

test("wrong intent returns undefined", () => {
  for (const intent of ["chat", "audio.transcribe", "AUDIO.GENERATE", undefined]) {
    const c = catalog();
    c.data[1].azizam_intent = intent;
    assert.equal(identifyRenderer("music", c), undefined);
    assert.equal(identifyRenderer("ace-music-v1-flash", c), undefined);
  }
});

test("missing target and alias chains return undefined", () => {
  const missing = catalog();
  missing.data.pop();
  assert.equal(identifyRenderer("music", missing), undefined);

  const chain = catalog();
  chain.data[1] = {
    id: "ace-music-v1-flash",
    azizam_alias: true,
    azizam_resolves_to: { audio_generate: "other" },
  };
  chain.data.push({
    id: "other",
    azizam_workflow: true,
    azizam_workflow_id: "audio.generate.other",
    azizam_intent: "audio.generate",
    azizam_backend: "comfyui",
    azizam_manifest_version: "0.1.0",
  });
  assert.equal(identifyRenderer("music", chain), undefined);
});

test("duplicates are ambiguous and return undefined", () => {
  const dupAlias = catalog();
  dupAlias.data.push(structuredClone(dupAlias.data[0]));
  assert.equal(identifyRenderer("music", dupAlias), undefined);

  const dupTarget = catalog();
  dupTarget.data.push(structuredClone(dupTarget.data[1]));
  assert.equal(identifyRenderer("music", dupTarget), undefined);
  assert.equal(identifyRenderer("ace-music-v1-flash", dupTarget), undefined);

  const shadowed = catalog();
  shadowed.data.push({ id: "music" });
  assert.equal(identifyRenderer("music", shadowed), undefined);
});

test("changing aliases are honored on each call (no caching)", () => {
  const c = catalog();
  assert.deepEqual(identifyRenderer("music", c), expected);
  c.data[0].azizam_resolves_to.audio_generate = "ace-music-v2";
  c.data.push({
    id: "ace-music-v2",
    azizam_workflow: true,
    azizam_workflow_id: "audio.generate.ace-music-v2",
    azizam_intent: "audio.generate",
    azizam_backend: "comfyui",
    azizam_manifest_version: "0.2.0",
  });
  assert.deepEqual(identifyRenderer("music", c), {
    requested: "music",
    resolved: "ace-music-v2",
    workflow: "audio.generate.ace-music-v2",
    backend: "comfyui",
    version: "0.2.0",
  });
  assert.equal(identifyRenderer("music", { data: [] }), undefined);
});

test("arbitrary extra attributes are never leaked", () => {
  const c = catalog();
  c.object = "list";
  c.data[0].secret = "alias-secret";
  c.data[0].azizam_resolves_to.chat = "something-else";
  Object.assign(c.data[1], {
    api_key: "target-secret",
    azizam_extra: { nested: true },
    owned_by: "someone",
  });
  const result = identifyRenderer("music", c);
  assert.deepEqual(result, expected);
  assert.deepEqual(Object.keys(result), [
    "requested",
    "resolved",
    "workflow",
    "backend",
    "version",
  ]);
  assert.ok(!JSON.stringify(result).includes("secret"));
});
