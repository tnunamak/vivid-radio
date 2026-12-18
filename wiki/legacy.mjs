// Markdown outside the wiki. A file missing from both lists fails the test.

// Files that serve the thing beside them. They are not knowledge about
// the product, so they stay where they are.
export const kept = {
  'README.md': 'how to run and deploy the station',
  'AGENTS.md': 'instructions for agents working in this repository',
  '.agents/skills/songwriting-experiment/SKILL.md': 'a procedure',
  '.agents/skills/verify-timeline-protocol/SKILL.md': 'a procedure',
  'scripts/eval/README.md': 'how to run the listening study',
  'scripts/market/README.md': 'how to run the market model',
};

// Files that predate the wiki. This list only shrinks. To retire a file,
// move what lasts into a wiki page, delete the file and delete its line.
//   living  holds current truth that the wiki does not hold yet
//   record  one dated trial, release, proposal or investigation
//   ledger  a list of open and finished work
//   working raw material for a design that is still open
export const legacy = {
  'PRODUCT.md': 'living',
  'docs/vision.md': 'living',
  'docs/world.md': 'living',
  'docs/composition.md': 'living',
  'docs/world-architecture.md': 'living',
  'docs/migrations.md': 'living',
  'docs/studio.md': 'living',
  'docs/studio-programming.md': 'living',
  'docs/songwriter.md': 'living',
  'docs/private-stations.md': 'living',
  'docs/tv.md': 'living',
  'design-dot.md': 'record',
  'design-muse.md': 'record',
  'research-cast.md': 'record',
  'songwriting-lora-project-brief.md': 'record',
  'docs/breadth-trial.md': 'record',
  'docs/drive-home.md': 'record',
  'docs/foundation-evidence.md': 'record',
  'docs/foundation-release.md': 'record',
  'docs/latitude.md': 'record',
  'docs/passage.md': 'record',
  'docs/principal-songwriter.md': 'record',
  'docs/range-trial.md': 'record',
  'docs/reach-trial.md': 'record',
  'docs/renderer-steering.md': 'record',
  'docs/return.md': 'record',
  'docs/score-revision.md': 'record',
  'docs/writer-pilot.md': 'record',
  'PRD.md': 'ledger',
  'ROADMAP.md': 'ledger',
  'docs/game-references.md': 'working',
  'docs/ideas/catalog.md': 'working',
  'docs/ideas/tim-in-his-own-words.md': 'working',
};
