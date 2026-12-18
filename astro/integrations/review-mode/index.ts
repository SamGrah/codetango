// Dev-only review mode: select text on a post to edit its markdown in place or
// leave a comment. Edits are written to the source file and, like comments,
// logged in astro/review/<slug>.md for the agent's next pass. Nothing here runs
// in `astro build`, so production output and the JS budget are unaffected.
import type { AstroIntegration } from 'astro';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  locateInSource,
  parseReviewNotes,
  serializeReviewNotes,
  projectMarkdown,
  type ReviewNote,
} from '../../src/lib/review';

type Request =
  | { action: 'list'; file: string }
  | { action: 'locate'; file: string; text: string; prefix?: string }
  | { action: 'edit'; file: string; start: number; end: number; original: string; replacement: string }
  | { action: 'comment'; file: string; text: string; prefix?: string; note: string }
  | { action: 'resolve'; file: string; id: string };

export default function reviewMode(): AstroIntegration {
  let root = '';
  return {
    name: 'codetango-review-mode',
    hooks: {
      'astro:config:setup': ({ command, config, addDevToolbarApp }) => {
        if (command !== 'dev') return;
        root = fileURLToPath(config.root);
        addDevToolbarApp({
          id: 'codetango-review',
          name: 'Review notes',
          icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
          entrypoint: new URL('./toolbar-app.ts', import.meta.url),
        });
      },
      'astro:server:setup': ({ server }) => {
        server.middlewares.use('/__review', (req, res) => {
          let raw = '';
          req.on('data', (chunk) => (raw += chunk));
          req.on('end', () => {
            const send = (status: number, body: unknown) => {
              res.statusCode = status;
              res.setHeader('content-type', 'application/json');
              res.end(JSON.stringify(body));
            };
            try {
              send(200, handle(root, JSON.parse(raw) as Request));
            } catch (e) {
              send(400, { error: e instanceof Error ? e.message : String(e) });
            }
          });
        });
      },
    },
  };
}

function handle(root: string, req: Request) {
  const path = isAbsolute(req.file) ? req.file : resolve(root, req.file);
  const rel = relative(root, path);
  if (rel.startsWith('..') || !rel.startsWith('src') || extname(path) !== '.md')
    throw new Error(`not a reviewable file: ${req.file}`);
  const notesPath = join(root, 'review', `${basename(path, '.md')}.md`);
  const notes = existsSync(notesPath) ? parseReviewNotes(readFileSync(notesPath, 'utf8')) : [];
  const source = readFileSync(path, 'utf8');

  const save = (next: ReviewNote[]) => {
    if (next.length === 0) {
      if (existsSync(notesPath)) unlinkSync(notesPath);
    } else {
      mkdirSync(join(root, 'review'), { recursive: true });
      writeFileSync(notesPath, serializeReviewNotes(rel, next));
    }
    return list(next);
  };
  const id = (prefix: string) => `${prefix}${Date.now().toString(36)}`;

  switch (req.action) {
    case 'list':
      return list(notes);
    case 'locate': {
      const range = locateInSource(source, req.text, req.prefix);
      if (!range) throw new Error("Couldn't match that selection to the markdown. Try a smaller one.");
      return { ...range, snippet: source.slice(range.start, range.end) };
    }
    case 'edit': {
      if (source.slice(req.start, req.end) !== req.original)
        throw new Error('The file changed since you selected that text. Reload and try again.');
      if (req.replacement === req.original) return list(notes);
      writeFileSync(path, source.slice(0, req.start) + req.replacement + source.slice(req.end));
      const line = source.slice(0, req.start).split('\n').length;
      return save([...notes, { id: id('e'), kind: 'edit', line, quote: req.original, body: req.replacement }]);
    }
    case 'comment': {
      const range = locateInSource(source, req.text, req.prefix);
      const quote = range ? source.slice(range.start, range.end) : req.text.trim();
      return save([...notes, { id: id('c'), kind: 'comment', line: range?.line, quote, body: req.note.trim() }]);
    }
    case 'resolve':
      return save(notes.filter((n) => n.id !== req.id));
  }
}

/** Notes plus their visible text, so the client can highlight them on the page. */
function list(notes: ReviewNote[]) {
  return {
    notes: notes.map((n) => ({ ...n, visible: projectMarkdown(n.kind === 'edit' ? n.body : n.quote).text })),
  };
}
