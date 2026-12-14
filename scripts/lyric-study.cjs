// Offline experiment only. No station state or audio renders.
// Pass a saved copy of the baseline director and an empty/partial output directory.
const fs = require("node:fs");
const path = require("node:path");
const current = require("../director.js");
const requests = [
  [
    "water",
    "Low intimate voice over a hypnotic broken electronic beat, Nordic synth textures. Sparse English vocal.",
  ],
  [
    "county",
    "Dark alt-country, quiet pedal steel and a weary voice. A song about being the first in your family to leave town.",
  ],
  [
    "dance",
    "Euphoric piano house at 126 BPM, a huge communal vocal that needs very few words. Joy without irony.",
  ],
  [
    "salsa",
    "Salsa romántica en español. Dos personas se reencuentran en una pista de baile después de años. Coro y pregón.",
  ],
  [
    "garage",
    "Fast, funny garage punk, short lines, shouted hook. A band playing to an empty room as if it were a stadium.",
  ],
  [
    "soul",
    "Contemporary R&B, a patient groove, stacked harmonies. Apologizing to a friend without asking to be forgiven.",
  ],
];
const simple = `Write an exceptional original song for the requested recording. Use natural, singable language in the listener's requested style. Return only JSON with title, lyrics as a single string with section headers, caption (a 55–95 word description of the music for a recording model), tags (array of genre and sound descriptors), note, and art (style, palette, subject). No existing lyrics or artist names.`;
// Use a different genre so the example cannot supply the requested story.
function examplePrompt(id) {
  const example =
    id === "dance"
      ? require("../songs/leave-the-light-off.json")
      : require("../songs/listen-to-us-now.json");
  return (
    `Write one original record. Here is an example from another session. Study how much work the best line does, and how the record makes us hear it differently by the end. Leave the example's words, characters, structure, scene, genre and devices behind. Find an equally strong musical idea native to this request. No commentary. Use the same JSON fields. Caption is a short description for the musicians in English with exact tempo, groove, voices, instruments and the change a listener should hear. Use only section names in brackets on their own lines. Repeat sung words in full. End with [End].\n` +
    JSON.stringify(example)
  );
}

async function main() {
  const [file, dir] = process.argv.slice(2);
  if (!file || !dir || !process.env.AZIZAM_API_KEY)
    throw Error("Supply baseline module, output directory and gateway credentials");
  const baseline = require(path.resolve(file));
  fs.mkdirSync(dir, { recursive: true });
  const model = process.env.STUDY_MODEL || "fast";
  const out = [];
  for (const [id, request] of requests) {
    const choices = [];
    for (const [writer, engine] of [
      ["baseline", baseline],
      ["single", null],
      ["revised", current],
      ...(process.argv.includes("--example") ? [["example", null]] : []),
    ]) {
      const dest = path.join(dir, id + "-" + writer + ".json");
      let calls = 0;
      async function chat(system, user, max_tokens = 1300) {
        calls++;
        const r = await fetch(
          (process.env.AZIZAM_BASE || "https://ai.vivid.fish") + "/v1/chat/completions",
          {
            method: "POST",
            signal: AbortSignal.timeout(90000),
            headers: {
              Authorization: "Bearer " + process.env.AZIZAM_API_KEY,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model,
              max_tokens,
              ...(writer === "example" ? { response_format: { type: "json_object" } } : {}),
              messages: [
                { role: "system", content: system },
                { role: "user", content: user },
              ],
            }),
          },
        );
        if (!r.ok) throw Error("gateway " + r.status);
        return JSON.parse((await r.json()).choices[0].message.content.match(/\{[\s\S]*\}/)?.[0] || "");
      }
      if (!fs.existsSync(dest)) {
        let draft;
        if (engine) {
          let seed = 10 + requests.findIndex((row) => row[0] === id) * 997;
          const plan = engine.program(
            [],
            [],
            request,
            [],
            () => (seed = (seed * 16807) % 2147483647) / 2147483647,
            { influence: 0 },
          );
          draft = await engine.compose(plan, request, [], 180, chat, chat, chat);
        } else {
          for (let pass = 0; pass < 2; pass++) {
            try {
              draft =
                writer === "example"
                  ? await chat(examplePrompt(id), request + "\n180 seconds.", 1900)
                  : await chat(simple, request + "\nDuration 180 seconds.", 4800);
              if (
                typeof draft.lyrics !== "string" ||
                typeof draft.title !== "string" ||
                !draft.caption?.trim()
              )
                throw new SyntaxError("expected lyric string");
              break;
            } catch (error) {
              if (pass || !(error instanceof SyntaxError)) throw error;
            }
          }
        }
        if (!draft?.lyrics?.trim()) throw Error("No lyrics for " + id);
        fs.writeFileSync(dest, JSON.stringify({ model, calls, request, draft }, null, 2));
      }
      const saved = JSON.parse(fs.readFileSync(dest));
      if (saved.model !== model || saved.request !== request)
        throw Error("Use a fresh directory for this experiment.");
      const { title, lyrics, caption } = saved.draft;
      choices.push({ title, lyrics, caption, writer });
      console.log(id, writer, saved.calls, lyrics.length);
    }
    out.push({ id, request, choices });
    fs.writeFileSync(path.join(dir, "inputs.json"), JSON.stringify(out, null, 2));
  }
}
main().catch((e) => {
  console.error(e.message.slice(0, 150));
  process.exitCode = 1;
});
