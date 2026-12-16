// The gateway supplies text for each short audio window, not word timestamps.
// Keep the window boundaries as evidence and estimate only within each window.
const normWords = (text) =>
  String(text)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/['’]/g, "")
    .match(/[\p{L}\p{N}]+/gu) || [];

// A single token is weak evidence. A unique adjacent pair provides the
// same two-word anchor across a line break without choosing among repeats.
function uniquePairs(words) {
  const pairs = new Map();
  for (let i = 1; i < words.length; i++) {
    const pair = words[i-1].word + " " + words[i].word;
    pairs.set(pair, pairs.has(pair) ? -1 : i);
  }
  return pairs;
}

function alignLines(lyrics, segments, confirm = false) {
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
  const matched = new Map();
  let i = score.length,
    j = heard.length;
  while (i && j) {
    if (rows[i][j] === rows[i][j - 1]) j--;
    else if (rows[i][j] === rows[i - 1][j]) i--;
    else {
      matched.set(--i, --j);
      hits[score[i].line].unshift(heard[j]);
    }
  }
  const anchored = new Set();
  if (written.some(words => words.length === 1)) {
    const audioPairs = uniquePairs(heard);
    for (const [pair, end] of uniquePairs(score)) {
      const at = audioPairs.get(pair);
      if (end < 1 || !(at >= 1) || matched.get(end) !== at || matched.get(end-1) !== at-1) continue;
      if (Math.abs(heard[at].start - heard[at-1].end) > 0.001) continue;
      anchored.add(score[end].line);
      anchored.add(score[end-1].line);
    }
  }
  for (const [index, match] of hits.entries()) {
    const count = written[index].length;
    if (count === 1 ? !anchored.has(index) : match.length < Math.max(2, Math.ceil(count * 0.5))) continue;
    const start = match[0].start,
      end = match.at(-1).end;
    if (end <= start) continue;
    if (end - start > Math.max(8, count * 0.9)) {
      // Slow lines can fill two six-second clips. Require nearly every
      // written AND heard word, with no hole in the recording between them.
      if (!confirm || end - start > 12 || count < 8 || match.length < count - 1) continue;
      const first = heard.indexOf(match[0]), last = heard.indexOf(match.at(-1));
      if (last - first + 1 > match.length + 1) continue;
      if (heard.slice(first + 1,last + 1).some((w,i) => w.start - heard[first+i].end > .001)) continue;
    }
    Object.assign(lines[index], { start: +start.toFixed(2), end: +end.toFixed(2), measured: true });
  }
  if (confirm) {
    // A few common words can line up even on the wrong recording. Require
    // a contiguous phrase here or on a nearby line in the same passage.
    const phrases = new Set();
    for (const [k, at] of matched) {
      if (matched.get(k-1)!==at-1 || matched.get(k-2)!==at-2) continue;
      if (heard[at].end-heard[at-2].start>6) continue;
      if (score[k].word===score[k-1].word && score[k].word===score[k-2].word) continue;
      for (let j=k-2; j<=k; j++) {
        const line=score[j].line;
        if (lines[line].measured) phrases.add(line);
      }
    }
    for (const [index,line] of lines.entries()) {
      if (!line.measured || phrases.has(index)) continue;
      const supported = [index-1,index+1].some(j=>phrases.has(j) &&
        Math.max(lines[j].start,line.start)-Math.min(lines[j].end,line.end)<=4);
      if (!supported) Object.assign(line,{start:null,end:null,measured:false});
    }
  }
  return lines;
}

// Persian speech recognition often joins words, changes the half-space or
// substitutes a letter with the same sound. Keep this out of the text shown.
function persianKey(text) {
  return normWords(text).join("").replace(/ي/g,"ی").replace(/ك/g,"ک")
    .replace(/[صث]/g,"س").replace(/[ذضظ]/g,"ز").replace(/ط/g,"ت")
    .replace(/ح/g,"ه").replace(/غ/g,"ق");
}

// Semi-global edit distance. The free first row lets a phrase start anywhere
// in the clip. Carry its start alongside the cost instead of a traceback table.
function phraseSpan(phrase, audio) {
  const cost = new Uint32Array(audio.length + 1);
  const from = cost.map((_, j) => j);
  for (let i = 1; i <= phrase.length; i++) {
    let diagonal = cost[0], origin = 0;
    cost[0] = i;
    for (let j = 1; j <= audio.length; j++) {
      const above = cost[j], previous = from[j];
      cost[j] = diagonal + Number(phrase[i-1] !== audio[j-1]);
      from[j] = origin;
      if (above + 1 < cost[j]) { cost[j] = above + 1; from[j] = previous; }
      if (cost[j-1] + 1 < cost[j]) { cost[j] = cost[j-1] + 1; from[j] = from[j-1]; }
      diagonal = above;
      origin = previous;
    }
  }
  let best;
  for (let j = 1; j <= audio.length; j++) {
    if (cost[j] * 4 > phrase.length) continue;
    if (best && from[j] >= best.end) return null; // ambiguous inside one clip
    const delta = Math.abs(j - from[j] - phrase.length);
    if (!best || cost[j] < best.cost || (cost[j] === best.cost && delta < best.delta))
      best = {start:from[j], end:j, cost:cost[j], delta};
  }
  return best;
}

function recoverPersian(lines, segments) {
  if (lines.length > 500 || !lines.some(l => l.measured)) return lines;
  const keys = lines.map(l => persianKey(l.text));
  const clips = segments.map(s => ({...s, key:persianKey(s.text)})).filter(s => s.key);
  if (keys.join("").length * clips.reduce((n,c) => n+c.key.length,0) > 4000000) return lines;
  const proposed = lines.slice();
  let lower = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].measured) { lower = lines[i].end; continue; }
    const key = keys[i];
    if (key.length < 9 || !/^\p{Script=Arabic}+$/u.test(key) || keys.indexOf(key) !== keys.lastIndexOf(key)) continue;
    const upper = lines.slice(i+1).find(l => l.measured)?.start ?? Infinity;
    let candidate;
    for (const clip of clips) {
      if (clip.end <= lower || clip.start >= upper) continue;
      const span = phraseSpan(key, clip.key);
      if (span === undefined) continue;
      if (!span || candidate) { candidate = null; break; }
      const seconds = (clip.end - clip.start) / clip.key.length;
      const start = +(clip.start + seconds * span.start).toFixed(2);
      const end = +(clip.start + seconds * span.end).toFixed(2);
      if (start >= lower && end <= upper && end-start >= .5 && end-start <= 6)
        candidate = {...lines[i], start, end, measured:true, match:"persian-phrase"};
    }
    if (candidate) proposed[i] = candidate;
  }
  return proposed.map((line,i) => {
    if (line === lines[i]) return line;
    const conflict = proposed.some((other,j) => other.measured &&
      ((j < i && other.end > line.start) || (j > i && other.start < line.end)));
    return conflict ? lines[i] : line;
  });
}

module.exports = { normWords, alignLines, recoverPersian };
