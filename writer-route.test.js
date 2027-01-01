const test = require("node:test");
const assert = require("node:assert/strict");
const { route } = require("./writer-route");

const cfg = { llmModel: "default", gatewayBase: "http://gateway", apiKey: "local-only" };
const localWriter = route(cfg, undefined);
const hostedWriter = route(cfg, { key: "sk-or-test", start: 0, end: Date.now() + 60000 });

// Capture the exact body and URL the transport would send, without any network.
async function sentBy(writer, body) {
  let sent;
  await writer.request(body, null, async (url, options) => {
    sent = { url, body: JSON.parse(options.body) };
    return new Response("{}");
  });
  return sent;
}

test("regular local xhigh drafts bound thinking to half their token limit", async () => {
  for (const [max, budget] of [[3600, 1800], [4800, 2400], [1800, 900]]) {
    const body = { model: "default", stream: false, reasoning_effort: "xhigh", max_tokens: max,
      messages: [{ role: "user", content: "x" }] };
    const { url, body: sent } = await sentBy(localWriter, body);
    assert.equal(url, "http://gateway/v1/chat/completions");
    assert.equal(sent.max_tokens, max);
    assert.equal(sent.reasoning_effort, "xhigh");
    assert.deepEqual(sent.chat_template_kwargs, { thinking_budget: budget });
    assert.equal(body.chat_template_kwargs, undefined, "caller's body must not be mutated");
  }
});

test("existing kwargs survive, and stricter limits or thinking-off flags are kept", async () => {
  const base = { model: "default", reasoning_effort: "xhigh", max_tokens: 4800, messages: [] };
  const kept = await sentBy(localWriter, { ...base, chat_template_kwargs: { other: 1, thinking_budget: 100 } });
  assert.deepEqual(kept.body.chat_template_kwargs, { other: 1, thinking_budget: 100 });
  const looser = await sentBy(localWriter, { ...base, chat_template_kwargs: { other: 1, thinking_budget: 9000 } });
  assert.deepEqual(looser.body.chat_template_kwargs, { other: 1, thinking_budget: 2400 });
  const unlimited = await sentBy(localWriter, { ...base, chat_template_kwargs: { thinking_budget: -1 } });
  assert.equal(unlimited.body.chat_template_kwargs.thinking_budget, 2400);
  const off = await sentBy(localWriter, { ...base, chat_template_kwargs: { enable_thinking: false } });
  assert.deepEqual(off.body.chat_template_kwargs, { enable_thinking: false });
});

test("other routes and requests keep their exact bodies", async () => {
  const cases = [
    { model: "default", reasoning_effort: "high", max_tokens: 4800, messages: [] },
    { model: "default", max_tokens: 4800, messages: [] },
    { model: "default", reasoning_effort: "xhigh", messages: [] },
    { model: "fast", stream: false, messages: [] },
    { model: "fast", reasoning_effort: "xhigh", max_tokens: 1800, messages: [] },
    { model: "jam-songwriter", reasoning_effort: "xhigh", max_tokens: 144,
      chat_template_kwargs: { enable_thinking: false }, messages: [] },
  ];
  for (const body of cases) {
    const { body: sent } = await sentBy(localWriter, body);
    assert.deepEqual(sent, body);
  }
});

test("hosted shift requests never gain local thinking settings", async () => {
  const { body: sent } = await sentBy(hostedWriter,
    { model: "default", reasoning_effort: "xhigh", max_tokens: 4800, messages: [] });
  assert.equal(sent.chat_template_kwargs, undefined);
  assert.equal(sent.reasoning_effort, undefined);
});
