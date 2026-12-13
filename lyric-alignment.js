// The gateway supplies text for each short audio window, not word timestamps.
// Keep the window boundaries as evidence and estimate only within each window.
const normWords = (text) =>
  String(text)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/['’]/g, "")
    .match(/[\p{L}\p{N}]+/gu) || [];

function alignLines(lyrics, segments) {
  const lines = String(lyrics || "")
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s && !/^\[.*\]$/.test(s))
    .map((text) => ({ text, start: null, end: null, measured: false }));
  const written = lines.map((line) => normWords(line.text));
  const score = written.flatMap((words, line) => words.map((word) => ({ word, line })));
  const heard = segments.flatMap(({ text, start, end }) => {
    const words = normWords(text);
    const step = (end - start) / words.length;
    return words.map((word, i) => ({ word, start: start + step * i, end: start + step * (i + 1) }));
  });
  // A repeated hook must stay in sequence with both surrounding verses.
  // Find the longest common subsequence over the whole performance. Prefer
  // skipping a later duplicate on ties. Bound memory for malformed replies.
  if (!score.length || !heard.length || score.length * heard.length > 4000000) return lines;
  const rows = Array.from({ length: score.length + 1 }, () => new Uint16Array(heard.length + 1));
  for (let i = 1; i <= score.length; i++) {
    for (let j = 1; j <= heard.length; j++) {
      rows[i][j] =
        score[i - 1].word === heard[j - 1].word
          ? rows[i - 1][j - 1] + 1
          : Math.max(rows[i - 1][j], rows[i][j - 1]);
    }
  }
  const hits = lines.map(() => []);
  let i = score.length,
    j = heard.length;
  while (i && j) {
    if (rows[i][j] === rows[i][j - 1]) j--;
    else if (rows[i][j] === rows[i - 1][j]) i--;
    else hits[score[--i].line].unshift(heard[--j]);
  }
  for (const [index, match] of hits.entries()) {
    const count = written[index].length;
    if (match.length < Math.max(2, Math.ceil(count * 0.5))) continue;
    const start = match[0].start,
      end = match.at(-1).end;
    if (end <= start || end - start > Math.max(8, count * 0.9)) continue;
    Object.assign(lines[index], { start: +start.toFixed(2), end: +end.toFixed(2), measured: true });
  }
  return lines;
}
module.exports = { normWords, alignLines };
