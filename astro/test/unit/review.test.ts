import { describe, it, expect } from 'vitest';
import {
  projectMarkdown,
  normalizeSelection,
  locateInSource,
  parseReviewNotes,
  serializeReviewNotes,
  type ReviewNote,
} from '../../src/lib/review';

const slice = (src: string, sel: string, prefix?: string) => {
  const r = locateInSource(src, sel, prefix);
  return r && src.slice(r.start, r.end);
};

describe('projectMarkdown', () => {
  it('drops inline markup, link targets, and block markers', () => {
    const src = '## Heading\n\n> A **bold** [link](https://x.y) and `code`.\n\n- item one';
    expect(projectMarkdown(src).text).toBe('Heading A bold link and code. item one');
  });

  it('maps every projected character back to the source', () => {
    const src = 'a **b** c';
    const { text, map } = projectMarkdown(src);
    expect([...text].every((c, i) => src[map[i]] === c || (c === ' ' && /\s/.test(src[map[i]])))).toBe(true);
  });
});

describe('normalizeSelection', () => {
  it('folds smart quotes, ellipses, and whitespace', () => {
    expect(normalizeSelection('  It\u2019s \u201Cfine\u201D\u2026\n\nnext ')).toBe('It\'s "fine"... next');
  });
});

describe('locateInSource', () => {
  const src = '---\ntitle: "T"\n---\n\nI use **Beads** daily.\n\nSee [the docs](https://d.io) now.\n\nI use it twice.';

  it('finds plain text across paragraphs and reports the line', () => {
    const r = locateInSource(src, 'daily.\n\nSee');
    expect(r?.line).toBe(5);
    expect(src.slice(r!.start, r!.end)).toBe('daily.\n\nSee');
  });

  it('keeps emphasis balanced', () => {
    expect(slice(src, 'use Beads')).toBe('use **Beads**');
    expect(slice(src, 'Beads daily')).toBe('**Beads** daily');
  });

  it('keeps links whole when the selection cuts them', () => {
    expect(slice(src, 'See the docs')).toBe('See [the docs](https://d.io)');
    expect(slice(src, 'docs now')).toBe('[the docs](https://d.io) now');
  });

  it('uses the prefix to pick between repeated text', () => {
    expect(locateInSource(src, 'I use', 'docs now.')?.line).toBe(9);
    expect(locateInSource(src, 'I use')?.line).toBe(5);
  });

  it('matches rendered smart quotes against straight source quotes', () => {
    expect(slice("It's here.", 'It\u2019s here')).toBe("It's here");
  });

  it('returns null when the text is not in the source', () => {
    expect(locateInSource(src, 'Dec 8, 2026')).toBeNull();
    expect(locateInSource(src, '   ')).toBeNull();
  });
});

describe('review notes file', () => {
  const notes: ReviewNote[] = [
    { id: 'c1', kind: 'comment', line: 12, quote: 'old line one\n\nline two', body: 'Tighten this.' },
    { id: 'e1', kind: 'edit', quote: 'teh', body: 'the [add an example here]' },
  ];

  it('round-trips through serializeReviewNotes and parseReviewNotes', () => {
    const md = serializeReviewNotes('src/content/blog/x.md', notes);
    expect(md).toContain('`src/content/blog/x.md`');
    expect(md).toContain('## comment c1 · line 12');
    expect(parseReviewNotes(md)).toEqual(notes);
  });

  it('ignores the preamble and returns nothing for an empty file', () => {
    expect(parseReviewNotes(serializeReviewNotes('a.md', []))).toEqual([]);
  });
});
