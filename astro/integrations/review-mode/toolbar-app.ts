// Client half of review mode (dev toolbar app). Selecting text inside an element
// with [data-review-source] pops up Edit / Comment. Edit opens the selection's
// markdown in place; Comment takes a note. Notes are highlighted on the page and
// listed in the toolbar panel, where they can be resolved.
import { defineToolbarApp } from 'astro/toolbar';
import type { ReviewNote } from '../../src/lib/review';

type Note = ReviewNote & { visible: string };
type Captured = { file: string; text: string; prefix: string; rect: DOMRect; block: DOMRect };

const MARKUP = new Set(['*', '_', '`', '~', '[', ']']);
const FOLD: Record<string, string> = { '\u2018': "'", '\u2019': "'", '\u201C': '"', '\u201D': '"', '\u2026': '...' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

async function api<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/__review', { method: 'POST', body: JSON.stringify(body) });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error);
  return json;
}

const sourceEl = () => document.querySelector<HTMLElement>('[data-review-source]');

/** Text nodes under root, normalized like the server's projection, with a map back to DOM positions. */
function textIndex(root: Node) {
  let text = '';
  const map: [Text, number][] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    for (let i = 0; i < node.data.length; i++) {
      let c = node.data[i];
      if (MARKUP.has(c)) continue;
      if (/\s/.test(c)) {
        if (text.endsWith(' ') || text === '') continue;
        c = ' ';
      }
      for (const ch of FOLD[c] ?? c) {
        text += ch;
        map.push([node, i]);
      }
    }
  }
  return { text, map };
}

function highlight(notes: Note[]) {
  if (!('highlights' in CSS)) return;
  const el = sourceEl();
  const ranges: Record<Note['kind'], Range[]> = { comment: [], edit: [] };
  if (el) {
    const { text, map } = textIndex(el);
    for (const n of notes) {
      const needle = textIndex(Object.assign(document.createElement('div'), { textContent: n.visible })).text.trim();
      const at = needle ? text.indexOf(needle) : -1;
      if (at === -1) continue;
      const [startNode, startOffset] = map[at];
      const [endNode, endOffset] = map[at + needle.length - 1];
      const range = document.createRange();
      range.setStart(startNode, startOffset);
      range.setEnd(endNode, endOffset + 1);
      ranges[n.kind].push(range);
    }
  }
  CSS.highlights.set('review-comment', new Highlight(...ranges.comment));
  CSS.highlights.set('review-edit', new Highlight(...ranges.edit));
  if (!document.getElementById('review-mode-style')) {
    const style = document.createElement('style');
    style.id = 'review-mode-style';
    style.textContent =
      '::highlight(review-comment){background:rgb(250 204 21 / .45)}::highlight(review-edit){background:rgb(74 222 128 / .4)}';
    document.head.append(style);
  }
}

const UI_CSS = `
  :host { all: initial; position: absolute; inset: 0 auto auto 0; z-index: 2000000000; font: 14px/1.45 system-ui, sans-serif; }
  .bubble, .editor { position: absolute; background: #13151a; color: #fff; border: 1px solid #343841; border-radius: 8px; box-shadow: 0 8px 24px rgb(0 0 0 / .35); }
  .bubble { display: flex; padding: 3px; gap: 2px; }
  button { font: inherit; color: inherit; background: none; border: 0; border-radius: 5px; padding: 4px 10px; cursor: pointer; }
  button:hover { background: #2a2e37; }
  button.primary { background: #0f766e; }
  button.primary:hover { background: #115e59; }
  .editor { padding: 8px; display: grid; gap: 6px; }
  .editor label { font-size: 12px; color: #a3a8b3; }
  textarea { font: 14px/1.5 ui-monospace, monospace; color: #fff; background: #0b0c0f; border: 1px solid #343841; border-radius: 5px; padding: 8px; resize: vertical; min-height: 4.5em; box-sizing: border-box; width: 100%; }
  .row { display: flex; gap: 6px; align-items: center; }
  .row .hint { margin-right: auto; font-size: 12px; color: #a3a8b3; }
  .error { color: #fca5a5; font-size: 12px; }
  [hidden] { display: none !important; }
`;

export default defineToolbarApp({
  init(canvas, app) {
    let notes: Note[] = [];
    let captured: Captured | null = null;

    const host = document.createElement('codetango-review');
    const ui = host.attachShadow({ mode: 'open' });
    ui.innerHTML = `<style>${UI_CSS}</style>
      <div class="bubble" hidden><button data-act="edit">Edit</button><button data-act="comment">Comment</button></div>
      <form class="editor" hidden>
        <label></label>
        <textarea spellcheck="true"></textarea>
        <div class="error" hidden></div>
        <div class="row"><span class="hint">⌘↵ save · Esc cancel</span><button type="button" data-act="cancel">Cancel</button><button class="primary">Save</button></div>
      </form>`;
    // Outside <body>, so ClientRouter swaps don't remove it.
    document.documentElement.append(host);
    // Keep typing in the editor away from the site's "/" and ⌘K search shortcuts and the toolbar's Esc.
    for (const type of ['keydown', 'keyup', 'mouseup'] as const) host.addEventListener(type, (e) => e.stopPropagation());

    const bubble = ui.querySelector<HTMLElement>('.bubble')!;
    const editor = ui.querySelector<HTMLFormElement>('.editor')!;
    const label = editor.querySelector('label')!;
    const textarea = editor.querySelector('textarea')!;
    const error = editor.querySelector<HTMLElement>('.error')!;
    let onSave: (() => Promise<void>) | null = null;

    const place = (el: HTMLElement, top: number, left: number, width?: number) => {
      el.style.top = `${top + scrollY}px`;
      el.style.left = `${left + scrollX}px`;
      el.style.width = width ? `${width}px` : '';
    };
    const close = () => {
      bubble.hidden = editor.hidden = true;
      onSave = null;
    };

    document.addEventListener('mouseup', () => {
      setTimeout(() => {
        if (!editor.hidden) return;
        const sel = getSelection();
        const el = sourceEl();
        if (!sel || sel.isCollapsed || !el || !sel.toString().trim()) return void (bubble.hidden = true);
        const range = sel.getRangeAt(0);
        if (!el.contains(range.commonAncestorContainer)) return void (bubble.hidden = true);
        const before = document.createRange();
        before.setStart(el, 0);
        before.setEnd(range.startContainer, range.startOffset);
        const common = range.commonAncestorContainer;
        let block = common instanceof Element ? common : common.parentElement!;
        block = block.closest('p, li, h1, h2, h3, h4, blockquote, td, .prose, article') ?? block;
        captured = {
          file: el.dataset.reviewSource!,
          text: sel.toString(),
          prefix: before.toString().slice(-200),
          rect: range.getBoundingClientRect(),
          block: block.getBoundingClientRect(),
        };
        bubble.hidden = false;
        place(bubble, captured.rect.top - bubble.offsetHeight - 6, captured.rect.left);
      });
    });

    const openEditor = (title: string, value: string, save: () => Promise<void>) => {
      if (!captured) return;
      bubble.hidden = true;
      label.textContent = title;
      textarea.value = value;
      textarea.rows = Math.min(16, Math.max(3, value.split('\n').length + 1));
      error.hidden = true;
      textarea.hidden = false;
      editor.hidden = false;
      const width = Math.max(360, captured.block.width);
      place(editor, captured.rect.top - 8, Math.min(captured.block.left, innerWidth - width - 16), width);
      textarea.focus();
      onSave = save;
    };

    bubble.addEventListener('click', async (e) => {
      const act = (e.target as HTMLElement).closest('button')?.dataset.act;
      const c = captured;
      if (!c) return;
      if (act === 'comment') {
        openEditor(`Comment on “${c.text.trim().slice(0, 60)}${c.text.length > 60 ? '…' : ''}”`, '', async () => {
          if (!textarea.value.trim()) return close();
          render((await api<{ notes: Note[] }>({ action: 'comment', note: textarea.value, ...c })).notes);
          getSelection()?.removeAllRanges();
          close();
        });
      } else if (act === 'edit') {
        try {
          const loc = await api<{ start: number; end: number; line: number; snippet: string }>({ action: 'locate', ...c });
          openEditor(`Edit markdown · line ${loc.line} · logged for the agent's next pass`, loc.snippet, async () => {
            await api({ action: 'edit', file: c.file, start: loc.start, end: loc.end, original: loc.snippet, replacement: textarea.value });
            close();
            // Astro's dev server reloads the page when the markdown changes; this is the fallback.
            setTimeout(() => location.reload(), 1500);
          });
        } catch (err) {
          openEditor('Edit', '', async () => close());
          error.textContent = (err as Error).message;
          error.hidden = false;
          textarea.hidden = true;
        }
      }
    });

    editor.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await onSave?.();
      } catch (err) {
        error.textContent = (err as Error).message;
        error.hidden = false;
      }
    });
    editor.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) editor.requestSubmit();
    });
    editor.querySelector('[data-act="cancel"]')!.addEventListener('click', close);
    document.addEventListener('mousedown', (e) => {
      if (!e.composedPath().includes(host) && editor.hidden) bubble.hidden = true;
    });

    // Toolbar panel: this page's notes, each resolvable.
    function render(next: Note[]) {
      notes = next;
      highlight(notes);
      app.toggleNotification({ state: notes.length > 0, level: 'info' });
      const items = notes
        .map(
          (n) => `<li><div><span class="kind ${n.kind}">${n.kind}</span>${n.line ? ` <span class="muted">line ${n.line}</span>` : ''}</div>
            <blockquote>${esc(n.quote)}</blockquote>${n.body ? `<p>${esc(n.body)}</p>` : ''}
            <button data-resolve="${n.id}">Resolve</button></li>`
        )
        .join('');
      canvas.innerHTML = `<style>
          ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; max-height: 60vh; overflow: auto; }
          li { border-top: 1px solid #343841; padding-top: 10px; }
          blockquote { margin: 6px 0; padding-left: 10px; border-left: 3px solid #4b5160; color: #c9ced8; white-space: pre-wrap; }
          p { margin: 6px 0; white-space: pre-wrap; }
          .kind { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; padding: 1px 6px; border-radius: 4px; color: #13151a; }
          .comment { background: #facc15; } .edit { background: #4ade80; }
          .muted { color: #a3a8b3; font-size: 12px; }
          button { font: inherit; color: #fff; background: #2a2e37; border: 0; border-radius: 5px; padding: 3px 10px; cursor: pointer; }
        </style>
        <astro-dev-toolbar-window>
          <h2 style="margin:0 0 4px;font-size:16px">Review notes</h2>
          <p class="muted">${
            sourceEl()
              ? 'Select text on the page to edit it or leave a comment. Notes are saved to <code>astro/review/</code> for the agent\u2019s next pass.'
              : 'This page has no reviewable markdown source.'
          }</p>
          ${notes.length ? `<ul>${items}</ul>` : '<p class="muted">No open notes on this page.</p>'}
        </astro-dev-toolbar-window>`;
    }
    canvas.addEventListener('click', async (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-resolve]')?.dataset.resolve;
      const el = sourceEl();
      if (id && el) render((await api<{ notes: Note[] }>({ action: 'resolve', file: el.dataset.reviewSource, id })).notes);
    });

    const refresh = async () => {
      close();
      const el = sourceEl();
      render(el ? (await api<{ notes: Note[] }>({ action: 'list', file: el.dataset.reviewSource })).notes : []);
    };
    document.addEventListener('astro:page-load', refresh);
    refresh();
  },
});
