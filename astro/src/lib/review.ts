// Pure helpers for dev review mode (integrations/review-mode). Maps text selected
// on a rendered page back to its markdown source, and reads/writes the per-post
// review notes file (astro/review/<slug>.md) that agents pick up on the next pass.

/** Inline markup characters that never show up in rendered text. */
const MARKUP = new Set(['*', '_', '`', '~', '[', ']']);
/** Block markers at the start of a line: headings, quotes, list bullets. */
const BLOCK_PREFIX = /[ \t]*(?:(?:#{1,6}|>|[-+*]|\d+[.)])[ \t]+)*/y;

export interface Projection {
  /** Approximation of the rendered text: markup dropped, whitespace collapsed. */
  text: string;
  /** map[i] = index in the source of text[i]. */
  map: number[];
}

/** Rendered typography (smart quotes, ellipsis, nbsp) folded back to plain ASCII. */
function fold(c: string): string {
  if (c === '\u2018' || c === '\u2019') return "'";
  if (c === '\u201C' || c === '\u201D') return '"';
  if (c === '\u00A0') return ' ';
  return c;
}

/** Project markdown source to its visible text, keeping a map back to source offsets. */
export function projectMarkdown(src: string): Projection {
  let text = '';
  const map: number[] = [];
  let lastSpace = true;
  const push = (c: string, i: number) => {
    if (/\s/.test(c)) {
      if (lastSpace) return;
      c = ' ';
      lastSpace = true;
    } else lastSpace = false;
    text += c;
    map.push(i);
  };
  let i = 0;
  let lineStart = true;
  while (i < src.length) {
    if (lineStart) {
      BLOCK_PREFIX.lastIndex = i;
      i += BLOCK_PREFIX.exec(src)![0].length;
      lineStart = false;
      continue;
    }
    const c = src[i];
    if (c === '\n') {
      push(c, i);
      lineStart = true;
      i++;
    } else if (c === '\\' && i + 1 < src.length && /[^\w\s]/.test(src[i + 1])) {
      push(src[i + 1], i + 1);
      i += 2;
    } else if (c === ']' && src[i + 1] === '(') {
      const close = src.indexOf(')', i);
      i = close === -1 ? src.length : close + 1;
    } else {
      if (!MARKUP.has(c)) push(c, i);
      i++;
    }
  }
  if (text.endsWith(' ')) {
    text = text.slice(0, -1);
    map.pop();
  }
  return { text, map };
}

/** Normalize text from the browser (a selection, page text) to compare with a projection. */
export function normalizeSelection(text: string): string {
  return [...text.replace(/\u2026/g, '...')]
    .map(fold)
    .filter((c) => !MARKUP.has(c))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SourceRange {
  start: number;
  end: number;
  /** 1-based line number of `start`. */
  line: number;
}

const runs = (s: string, ch: string) => s.match(new RegExp(`\\${ch}+`, 'g'))?.length ?? 0;

/** Grow [start, end) so it doesn't cut emphasis or link markup in half. */
function balance(src: string, start: number, end: number): [number, number] {
  for (const ch of ['*', '_', '~', '`']) {
    if (runs(src.slice(start, end), ch) % 2 === 0) continue;
    let e = end;
    while (src[e] === ch) e++;
    if (e > end && runs(src.slice(start, e), ch) % 2 === 0) {
      end = e;
      continue;
    }
    let s = start;
    while (s > 0 && src[s - 1] === ch) s--;
    if (s < start && runs(src.slice(s, end), ch) % 2 === 0) start = s;
  }
  const slice = src.slice(start, end);
  const opens = slice.split('[').length;
  const closes = slice.split(']').length;
  if (opens > closes) {
    const m = /^[^\]\n]*\]\([^)\n]*\)/.exec(src.slice(end));
    if (m) end += m[0].length;
  } else if (closes > opens) {
    const s = src.lastIndexOf('[', start);
    if (s !== -1 && !src.slice(s, start).includes('\n')) start = s;
  }
  return [start, end];
}

/**
 * Find the source range of text selected on the rendered page. `prefix` (the page
 * text just before the selection) picks between repeated occurrences.
 */
export function locateInSource(src: string, selected: string, prefix = ''): SourceRange | null {
  const needle = normalizeSelection(selected);
  if (!needle) return null;
  const { text, map } = projectMarkdown(src);
  const hits: number[] = [];
  for (let i = text.indexOf(needle); i !== -1; i = text.indexOf(needle, i + 1)) hits.push(i);
  if (hits.length === 0) return null;
  const tail = normalizeSelection(prefix).slice(-40);
  const score = (i: number) => {
    const before = text.slice(0, i).trimEnd();
    let n = 0;
    while (n < tail.length && before[before.length - 1 - n] === tail[tail.length - 1 - n]) n++;
    return n;
  };
  const hit = hits.reduce((best, i) => (score(i) > score(best) ? i : best), hits[0]);
  const [start, end] = balance(src, map[hit], map[hit + needle.length - 1] + 1);
  return { start, end, line: src.slice(0, start).split('\n').length };
}

export interface ReviewNote {
  id: string;
  /** `comment`: a note on existing text. `edit`: Sam changed the text on the page. */
  kind: 'comment' | 'edit';
  line?: number;
  /** comment: the text commented on. edit: the text before the change. */
  quote: string;
  /** comment: the note. edit: the new text Sam wrote (already in the post). */
  body: string;
}

const HEADER = /^## (comment|edit) (\S+)(?: · line (\d+))?$/;

export function parseReviewNotes(md: string): ReviewNote[] {
  const notes: ReviewNote[] = [];
  for (const section of md.split(/^(?=## )/m)) {
    const lines = section.trimEnd().split('\n');
    const m = HEADER.exec(lines[0]);
    if (!m) continue;
    const rest = lines.slice(1);
    const quoteLines: string[] = [];
    let i = 0;
    while (i < rest.length && rest[i].trim() === '') i++;
    while (i < rest.length && rest[i].startsWith('>')) quoteLines.push(rest[i++].replace(/^> ?/, ''));
    notes.push({
      kind: m[1] as ReviewNote['kind'],
      id: m[2],
      line: m[3] ? Number(m[3]) : undefined,
      quote: quoteLines.join('\n'),
      body: rest.slice(i).join('\n').trim(),
    });
  }
  return notes;
}

export function serializeReviewNotes(source: string, notes: ReviewNote[]): string {
  const head = `# Review notes

Left in dev review mode on \`${source}\`. For the agent's next pass:

- **edit**: Sam already changed the post on the page. The quote is the old text; the body is what he wrote, which may be rough, ungrammatical, or an instruction to you rather than final prose. Polish it or act on it in the post.
- **comment**: a note on the quoted text. Address it in the post.

Delete each entry once it's handled; delete this file when it's empty. Line numbers are where the text was when the note was left.
`;
  const sections = notes.map((n) => {
    const quote = n.quote
      .split('\n')
      .map((l) => (l ? `> ${l}` : '>'))
      .join('\n');
    return `## ${n.kind} ${n.id}${n.line ? ` · line ${n.line}` : ''}\n\n${quote}\n\n${n.body}\n`;
  });
  return [head, ...sections].join('\n');
}
