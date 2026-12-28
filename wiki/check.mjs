// The wiki's rules as code. Pure: the caller supplies the pages and a way
// to read other repository files, so a broken example can be checked too.
// Each problem is one sentence that names the file, the line and the fix.

export const HOME = 'README.md';
export const DATED = 'decisions.md';
export const LIMITS = {pages: 8, lines: 150};

// Words that are true only on the day they are written.
const PASSING = /\b(now|currently|recently|today|yesterday|tomorrow|soon|upcoming|eventually|temporar(?:y|ily)|planned|latest|shipped|at the moment|for the time being|as of|so far|to date|not yet|no longer|this week|last week|next week|in progress|todo|tbd|wip|fixme)\b/i;
const MONTH = 'Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
const DATE = new RegExp(`\\b(?:\\d{4}-\\d{2}-\\d{2}|\\d{1,2} (?:${MONTH})\\b|(?:${MONTH}) \\d{1,2}\\b|(?:${MONTH}) \\d{4})`);
// A measurement belongs to the code or the test that holds it.
const MEASURE = /\b\d+(?:\.\d+)?\s?(?:ms|s|sec|seconds?|minutes?|hours?|days?|fps|hz|kb|mb|gb|px|db)\b|\b\d+(?:\.\d+)?\s?%/i;
const LINK = /\[((?:`[^`]*`|[^\]`])*)\]\(([^)\s]+)\)/g;
const DECISION = /^## (\d+)\. \S/;
const STATUS = /^Decided \d{4}-\d{2}-\d{2} · (?:Stands|Superseded by \[(\d+)\]\(#[^)]+\))$/;

export const slug = heading => heading.trim().toLowerCase()
  .replace(/`/g, '').replace(/[^\p{L}\p{N} _-]/gu, '').replace(/ /g, '-');

// Lines of prose: fenced code is dropped, quotations are marked.
function prose(text) {
  let fenced = false;
  return text.split('\n').map((line, i) => {
    if (/^\s*```/.test(line)) { fenced = !fenced; return null; }
    return fenced ? null : {n: i + 1, line, quoted: /^\s*>/.test(line)};
  }).filter(Boolean);
}

const headings = text => new Set(prose(text)
  .filter(l => /^#{1,6} /.test(l.line)).map(l => slug(l.line.replace(/^#+ /, ''))));

function resolve(target) {
  const out = [];
  for (const part of `wiki/${target}`.split('/')) {
    if (part === '..') out.pop(); else if (part !== '.') out.push(part);
  }
  return out.join('/');
}

// pages: {name: text} for every file in wiki/ that ends in .md.
// read(path): text of a repository file, or null when it does not exist.
export function check({pages, read}) {
  const problems = [], linked = new Set([HOME]);
  const say = (page, n, text) => problems.push(`wiki/${page}:${n} ${text}`);
  const names = Object.keys(pages).sort();
  if (!(HOME in pages)) problems.push(`wiki/${HOME} is missing. It is the page every other page hangs from.`);
  if (names.length > LIMITS.pages)
    problems.push(`The wiki has ${names.length} pages and the limit is ${LIMITS.pages}. Merge a page into another before adding one.`);

  for (const page of names) {
    const lines = prose(pages[page]);
    const total = pages[page].trimEnd().split('\n').length;
    if (page !== DATED && total > LIMITS.lines)
      say(page, total, `The page has ${total} lines and the limit is ${LIMITS.lines}. Cut what the code already says.`);

    for (const {n, line, quoted} of lines) {
      if (!quoted) {
        const measure = line.match(MEASURE);
        if (measure) say(page, n, `"${measure[0]}" is a measurement. Link to the code or test that holds the number.`);
        if (page !== DATED) {
          const passing = line.replace(/\]\([^)]*\)/g, ']').match(PASSING) /* a file may have such a name, the words may not */, date = line.match(DATE);
          if (passing) say(page, n, `"${passing[0]}" is true only on the day it is written. State what stays true, or record a decision.`);
          if (date) say(page, n, `"${date[0]}" is a date. Dates belong in ${DATED} or beside a quotation.`);
        }
      }
      for (const [, label, target] of line.matchAll(LINK)) {
        if (/^(https?:|mailto:)/.test(target)) continue;
        const [file, anchor] = target.split('#');
        const path = file ? resolve(file) : `wiki/${page}`;
        const inWiki = path.startsWith('wiki/') && path.endsWith('.md');
        const text = inWiki ? pages[path.slice(5)] ?? null : read(path);
        if (text == null) { say(page, n, `The link to ${target} points at nothing. Fix the path or remove the link.`); continue; }
        if (inWiki && page === HOME) linked.add(path.slice(5));
        if (anchor && inWiki && !headings(text).has(anchor))
          say(page, n, `${path} has no heading for #${anchor}. Link to a heading that exists.`);
        const code = label.match(/^`([^`]+)`$/);
        if (code && !path.endsWith('.md') && !text.includes(code[1]))
          say(page, n, `${path} does not contain \`${code[1]}\`. The code changed its name for this idea. Change the page to match.`);
      }
    }
  }

  for (const page of names)
    if (!linked.has(page)) problems.push(`wiki/${page} is not linked from wiki/${HOME}. Link it there or merge it into a page that is.`);
  if (DATED in pages) problems.push(...decisions(pages[DATED]));
  return problems;
}

// Decisions are numbered from 1 with no gaps. A decision is never removed
// or renumbered. A later decision replaces it and the earlier one says so.
function decisions(text) {
  const problems = [], lines = text.split('\n');
  const say = (n, message) => problems.push(`wiki/${DATED}:${n} ${message}`);
  const entries = [];
  lines.forEach((line, i) => {
    const m = line.match(DECISION);
    if (m) entries.push({number: Number(m[1]), n: i + 1, status: lines.slice(i + 1).find(l => l.trim())});
    else if (/^## /.test(line)) say(i + 1, 'Every second-level heading is a decision written as "## 7. What we chose".');
  });
  entries.forEach((entry, i) => {
    if (entry.number !== i + 1) say(entry.n, `This is decision ${entry.number} and it should be ${i + 1}. Add a decision at the end and never renumber or remove one.`);
    const status = (entry.status || '').match(STATUS);
    if (!status) say(entry.n, 'The first line under the heading reads "Decided YYYY-MM-DD · Stands" or "Decided YYYY-MM-DD · Superseded by [9](#9-its-heading)".');
    else if (status[1] && !(Number(status[1]) > entry.number && Number(status[1]) <= entries.length))
      say(entry.n, `Decision ${status[1]} must exist and come after decision ${entry.number}.`);
  });
  return problems;
}

// Markdown outside the wiki. kept: files that are not knowledge about the
// product. legacy: files that predate the wiki and wait to be absorbed.
export function strays(files, kept, legacy) {
  return files.flatMap(f => {
    if (f.startsWith('wiki/'))
      return f.indexOf('/', 5) < 0 ? [] : [`${f} is inside a folder. Every wiki page sits directly in wiki/.`];
    return f in kept || f in legacy ? []
      : [`${f} is markdown outside the wiki. Put what lasts in a wiki page. Put the rest in the commit message.`];
  });
}
