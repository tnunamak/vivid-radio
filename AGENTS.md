# Jellyfish Jam

[The wiki](wiki/README.md) holds what stays true about the product: its
purpose, principles, words, boundaries and decisions. Read it before you
change the product. When a change makes a page wrong, fix the page in the
same commit. Add no markdown outside `wiki/`. `npm test` rejects it. Status
and plans go in the commit message.

For changes to the visual world, read [the art direction](docs/world.md) and
[the composition study](docs/composition.md) first. The sea is the reference
for surprise and spectacle. The Orchard is the reference for calm and intent.
Preserve both. A new default must earn its place against both in motion.

* Put a learned invariant where a wrong change fails. Use the narrowest
  reliable check, and demonstrate that it rejects a broken example.
* Test structural variety across seeds. Recolouring the same silhouette or
  repeating one flight with randomized offsets still looks copied.
* For visual judgments run `npm run world:pair -- MASTER` with a local song.
  Inspect the quiet approach, musical release and aftermath, then a detour
  and a close pass as described in docs/world.md. Keep the baseline before
  editing. State what is perceptible and where it fails. A plan that mentions
  a shadow cannot prove that a viewer sees contact or depth.
* Keep the world continuous through song changes. Vary light, motion, scale
  and relationships together. Avoid genre switches that spawn literal props.
  A future model may propose bounded art direction data. The local engine
  must be able to validate, replay and render it without the model.

For station tuning changes, follow the listener's note all the way to the
caption and lyrics sent to audio generation. Check a named reference outside
the collection, an explicit override, a hybrid and a note without names.
Distinguish catalog evidence, model interpretation and audible results.

For music generation, studio evaluation or mastering, read [the studio's
priorities and decision process](docs/studio.md) first. Refresh its active decisions at each studio milestone with evidence and the next unresolved check. Keep the recording's
producer version distinct from the current deployment. Update the production
fingerprint inputs when adding a new component that can change the audio.

Keep the [studio map](public/studio/pipeline.mjs) and its change notes in sync with changes to the music pipeline. Keep live status separate from song evidence.
