'use strict';
const { normWords } = require('./lyric-alignment.js');

// Compact, nonverbatim memory of previous songwriting choices. Only fixed
// allowlist labels and counts leave this function; lyric text never does.
const LABELS = new Set([
  'verse', 'chorus', 'refrain', 'pre-chorus', 'post-chorus', 'intro',
  'outro', 'break', 'bridge', 'hook', 'drop', 'build', 'solo',
]);

function labelOf(raw) {
  let s = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (s === 'end') return null;
  if (s === 'instrumental break') return 'break';
  s = s.replace(/[\s-]?\d+$/, '').trim(); // numeric suffix: "Verse 2", "chorus-2"
  const hyphen = s.replace(/ /g, '-');
  if (LABELS.has(hyphen)) return hyphen;
  if (LABELS.has(s)) return s;
  return 'other';
}

function songForm(lyrics) {
  if (typeof lyrics !== 'string' || lyrics.trim() === '') return null;
  if (/^\s*\[instrumental\]\s*$/i.test(lyrics)) return { instrumental: true };

  const form = [];
  const counts = new Map();
  const wordCounts = [];
  for (const rawLine of lyrics.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const header = line.match(/^\[([^\]]*)\]$/);
    if (header) {
      const label = labelOf(header[1]);
      if (label && form.length < 12) form.push(label);
      continue;
    }
    const words = normWords(line);
    if (words.length === 0) continue;
    wordCounts.push(words.length);
    const key = words.join(' ');
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  if (wordCounts.length === 0) return null;

  const sorted = [...wordCounts].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const medianWords = sorted.length % 2
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
  return {
    form,
    lines: wordCounts.length,
    distinct: counts.size,
    mostRepeated: Math.max(...counts.values()),
    medianWords,
  };
}

module.exports = { songForm };
