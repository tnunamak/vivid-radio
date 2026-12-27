// Each page names all the files it needs at its start, so the phone fetches them at once and not one after the other.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import test from "node:test";
import { ROOT, OPEN } from "./files.mjs";
import { named, needs, pages, write } from "./named.mjs";

test("each page names exactly the files it needs, before anything else that asks for one", () => {
  assert.ok(pages().length > 6);
  for (const page of pages()) {
    const html = readFileSync(page, "utf8"), name = relative(ROOT, page);
    assert.deepEqual(named(html), needs(page), name + " does not name its files: run node play/named.mjs");
    assert.ok(html.lastIndexOf("modulepreload") < html.indexOf('<script type="module"'), name);
    for (const f of named(html)) if (!f.startsWith("/")) assert.match(relative(ROOT, join(page, "..", f)), OPEN, f + " is not published");
  }
});
test("a new import is missed until it is named, and what is asked for later is not", () => {
  const at = mkdtempSync(join(tmpdir(), "named-")), page = join(at, "index.html"), put = (name, text) => writeFileSync(join(at, name), text);
  try {
    put("index.html", '<title>x</title>\n<script type="module">\nimport { a } from "./a.mjs";\n</script>\n<script type="module" src="b.mjs"></script>\n');
    put("a.mjs", 'export const a = "./not.mjs", from = "./nor.mjs";\n'); put("later.mjs", ""); put("d.mjs", "");
    put("b.mjs", 'import * as THREE from "/vendor/three-160.module.js";\nimport {\n  c,\n} from "./c.mjs";\nconst it = import("./later.mjs");\n// import "./no.mjs"\n'); put("c.mjs", 'export { a as c } from "./a.mjs";\n');
    assert.equal(write(page), true); assert.deepEqual(named(readFileSync(page, "utf8")), ["/vendor/three-160.module.js", "a.mjs", "b.mjs", "c.mjs"]); assert.equal(write(page), false, "written twice it stays the same");
    put("c.mjs", 'export { a as c } from "./a.mjs";\nimport "./d.mjs";\n'); assert.notDeepEqual(named(readFileSync(page, "utf8")), needs(page));
  } finally { rmSync(at, { recursive: true }); }
});
