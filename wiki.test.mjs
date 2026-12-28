import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {check, strays, LIMITS} from './wiki/check.mjs';
import {kept, legacy} from './wiki/legacy.mjs';

const read = path => { try { return statSync(path).isFile() ? readFileSync(path, 'utf8') : null; } catch { return null; } };
const pages = Object.fromEntries(readdirSync('wiki').filter(f => f.endsWith('.md'))
  .map(f => [f, readFileSync(`wiki/${f}`, 'utf8')]));

test('the wiki keeps its own rules', () => {
  assert.deepEqual(check({pages, read}), []);
});

// Lower this number when a legacy file is retired. Never raise it.
const LEGACY = 33;

test('markdown outside the wiki is on a list that only shrinks', t => {
  let files;
  try {
    files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', '*.md'], {encoding: 'utf8'})
      .split('\n').filter(Boolean);
  } catch { return t.skip('needs git'); }
  assert.deepEqual(strays(files, kept, legacy), []);
  for (const kind of Object.values(legacy)) assert.match(kind, /^(living|record|ledger|working)$/);
  assert.ok(Object.keys(legacy).length <= LEGACY, 'The legacy list grew. Put the new knowledge in a wiki page.');
});

// A small sound wiki, then one fault at a time. Each fault must be caught.
const sound = {
  'README.md': '# Wiki\n\n[Terms](terms.md) and [Decisions](decisions.md#1-one-stream).\n',
  'terms.md': '# Terms\n\nA [`createRoom`](../room.js) holds the listeners who are present.\n\n> "that is just a default bias for now" — the owner, 2026-12-13\n',
  'decisions.md': '# Decisions\n\n## 1. One stream\n\nDecided 2026-12-12 · Superseded by [2](#2-two-streams)\n\nIt was the plan for now.\n\n## 2. Two streams\n\nDecided 2026-12-18 · Stands\n\nText.\n',
};
const repository = {'room.js': 'function createRoom() {}'};
const run = change => check({pages: {...sound, ...change}, read: path => repository[path] ?? null});
const decision = (number, status) => ({'decisions.md': `# Decisions\n\n## ${number}. One stream\n\n${status}\n`, 'README.md': '# Wiki\n\n[Terms](terms.md) and [Decisions](decisions.md).\n'});

test('the checker accepts a sound wiki, with dated words inside a quotation', () => {
  assert.deepEqual(run({}), []);
});

test('the checker reads the words of a link and not the name of its file', () => {
  const page = words => ({'terms.md': `# Terms\n\n[${words}](../today.mjs)\n`}), look = words => check({pages: {...sound, ...page(words)}, read: path => path === 'today.mjs' ? '' : repository[path] ?? null});
  assert.deepEqual(look('The race of the day'), []);
  assert.match(look('The race today').join(), /"today" is true only on the day/);
});

const faults = [
  ['a page that the home page does not link', {'orphan.md': '# Orphan\n'}, /orphan\.md is not linked/],
  ['a link to a file that is gone', {'terms.md': '# Terms\n\n[the room](../gone.js)\n'}, /points at nothing/],
  ['a term whose symbol was renamed', {'terms.md': '# Terms\n\nA [`openRoom`](../room.js).\n'}, /does not contain `openRoom`/],
  ['a link to a heading that is gone', {'README.md': sound['README.md'].replace('#1-one-stream', '#1-no-stream')}, /no heading for #1-no-stream/],
  ['a status report', {'terms.md': '# Terms\n\nThe room currently has no chat.\n'}, /"currently" is true only on the day/],
  ['the word now', {'terms.md': '# Terms\n\nThe browser now takes fixed steps.\n'}, /"now" is true only on the day/],
  ['a date outside the decisions', {'terms.md': '# Terms\n\nOn December 16 the studio kept pace.\n'}, /"December 16" is a date/],
  ['a measurement', {'terms.md': '# Terms\n\nA listener is forgotten after 90 seconds.\n'}, /"90 seconds" is a measurement/],
  ['a measurement inside a decision', decision(1, 'Decided 2026-12-12 · Stands\n\nRendering took 41% longer.'), /"41%" is a measurement/],
  ['a page that outgrew the limit', {'terms.md': '# Terms\n' + 'A line.\n'.repeat(LIMITS.lines)}, /the limit is/],
  ['more pages than the limit', Object.fromEntries(Array.from({length: LIMITS.pages}, (_, i) => [`p${i}.md`, '# P\n'])), /Merge a page into another/],
  ['a decision that was renumbered', decision(2, 'Decided 2026-12-12 · Stands'), /it should be 1/],
  ['a decision without its date', decision(1, 'We chose one stream.'), /The first line under the heading/],
  ['a decision superseded by one that does not exist', decision(1, 'Decided 2026-12-12 · Superseded by [4](#4-x)'), /Decision 4 must exist/],
  ['a heading in the decisions that is not a decision', {'decisions.md': sound['decisions.md'] + '\n## Notes\n'}, /Every second-level heading is a decision/],
];
for (const [name, change, expected] of faults)
  test(`the checker rejects ${name}`, () => {
    assert.ok(run(change).some(problem => expected.test(problem)), run(change).join('\n') || 'no problem reported');
  });

test('the checker rejects markdown that is on neither list', () => {
  const known = strays(['README.md', 'docs/world.md', 'wiki/product.md'], {'README.md': 'run it'}, {'docs/world.md': 'living'});
  assert.deepEqual(known, []);
  assert.match(strays(['docs/status-update.md'], {}, {})[0], /outside the wiki/);
  assert.match(strays(['wiki/notes/idea.md'], {}, {})[0], /inside a folder/);
});
