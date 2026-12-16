'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { songForm } = require('./song-form.js');

test('unknown or empty input => null; instrumental alone', () => {
  for (const v of [undefined, null, 42, {}, '', '   \n ', '[Verse]\n[Chorus]', '!!! ???'])
    assert.equal(songForm(v), null, JSON.stringify(v));
  assert.deepEqual(songForm('[Instrumental]'), { instrumental: true });
  assert.deepEqual(songForm('  [instrumental]\n'), { instrumental: true });
});

test('sparse English form, repeats, median', () => {
  const out = songForm('[Intro]\n[Verse 1]\nHello, world!\nhello world\n[Chorus]\nSing it loud now\n[End]\n');
  assert.deepEqual(out, { form: ['intro', 'verse', 'chorus'], lines: 3, distinct: 2, mostRepeated: 2, medianWords: 2 });
});

test('dense: labels capped at 12, suffixes, instrumental break, unknown => other', () => {
  const heads = ['[Verse 2]','[Pre-Chorus]','[Chorus-2]','[Post Chorus]','[Instrumental Break]','[Bridge]','[Hook]','[Drop]','[Build]','[Solo]','[Refrain]','[Outro]','[Verse 3]','[Secret Prompt Here]'];
  const out = songForm(heads.join('\n') + '\nla la la\n');
  assert.equal(out.form.length, 12);
  assert.deepEqual(out.form.slice(0, 6), ['verse','pre-chorus','chorus','post-chorus','break','bridge']);
  assert.ok(out.form.every((l) => /^[a-z-]+$/.test(l)));
});

test('Persian lines and punctuation variants count as repeats', () => {
  const out = songForm('[Verse]\nسلام دنیا، امروز!\nسلام دنیا امروز\nیک خط دیگر اینجاست\n');
  assert.equal(out.lines, 3);
  assert.equal(out.distinct, 2);
  assert.equal(out.mostRepeated, 2);
});

test('never leaks lyric strings or hidden text', () => {
  const secret = 'xylophone-unicorn-secret-phrase';
  const out = songForm(`[${secret}]\n${secret} ${secret}\n${secret} ${secret}\n`);
  assert.ok(!JSON.stringify(out).includes('xylophone'));
  assert.deepEqual(out.form, ['other']);
});

test('very long repeated input', () => {
  const out = songForm('[Chorus]\n' + 'same line here\n'.repeat(5000));
  assert.deepEqual(out, { form: ['chorus'], lines: 5000, distinct: 1, mostRepeated: 5000, medianWords: 3 });
});

test('even-count median averages middle two', () => {
  const out = songForm('one\na b c d\n');
  assert.equal(out.medianWords, 2.5);
});
