import test from "node:test"
import assert from "node:assert/strict"
import ts from "typescript"

// Classic scripts share a global scope in production. Check each in isolation
// so an accidental read of a player variable fails before the browser run.
for (const [file, allowed] of [
  ["public/jellyfish.js", []], ["public/relay-school.js", []],
  ["public/chase.js", []], ["public/look.js", []],
  ["public/world.js", ["THREE", "createRelaySchool", "createChase", "createLook", "createVoyage", "createJellyfish", "createTrail", "createShoal",
    "createStick", "createIdleGuide", "createWorldClock", "createRhythm", "createScoreRhythm", "createMusicFrame", "createPatchCue", "carryBootDrives", "jellyStroke"]]
]) {
  test(file+" reads only its declared collaborators and browser globals", () => {
    const program=ts.createProgram([file], {allowJs:true, checkJs:true, noEmit:true, types:[], target:ts.ScriptTarget.ESNext})
    const source=program.getSourceFile(file)
    const leaks=program.getSemanticDiagnostics(source)
      .filter(d=>[2304,2552,2580,18004,2663].includes(d.code))
      .filter(d=>!allowed.includes(source.text.slice(d.start,d.start+d.length)))
    assert.deepEqual(leaks.map(d=>ts.flattenDiagnosticMessageText(d.messageText," ")), [])
  })
}
