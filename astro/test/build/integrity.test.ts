import { describe, it, expect, beforeAll } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ensureBuilt, publishedPosts, DIST } from '../helpers/ensure-build';

const CHARTS = fileURLToPath(new URL('../../public/charts', import.meta.url));

describe('build integrity', () => {
  beforeAll(ensureBuilt);

  it('emits the sitemap index', () => {
    expect(existsSync(`${DIST}/sitemap-index.xml`)).toBe(true);
  });

  it('builds the Pagefind search index', () => {
    expect(existsSync(`${DIST}/pagefind/pagefind-entry.json`)).toBe(true);
  });

  it('compiles the Vega-Lite chart pipeline to SVG', () => {
    const svgs = existsSync(CHARTS) ? readdirSync(CHARTS).filter((f) => f.endsWith('.svg')) : [];
    expect(svgs.length, 'at least one chart SVG produced').toBeGreaterThan(0);
  });

  it('ships the generated index-card illustration with its font embedded', () => {
    const file = `${DIST}/images/human-centered-maintainability.svg`;
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file, 'utf8')).toContain('data:font/woff2;base64,');
  });

  it('ships the generated factory-at-night illustration in both theme variants', () => {
    for (const theme of ['light', 'dark']) {
      expect(existsSync(`${DIST}/images/human-centered-factory-night-${theme}.svg`), theme).toBe(true);
    }
  });

  it('gives every page an absolute PNG social preview image that ships', () => {
    expect(existsSync(`${DIST}/og-image.png`)).toBe(true);
    const pages = [`${DIST}/index.html`, ...publishedPosts().map((p) => `${DIST}/blog/${p.id}/index.html`)];
    for (const page of pages) {
      const html = readFileSync(page, 'utf8');
      expect(html, page).toMatch(/<meta property="og:image" content="https:\/\/[^"]+\/og-image\.png"/);
      expect(html, page).toContain('name="twitter:card" content="summary_large_image"');
    }
  });

  it('renders the homepage', () => {
    expect(existsSync(`${DIST}/index.html`)).toBe(true);
  });

  it('gives post heads random head art and About its own composition', () => {
    for (const { id } of publishedPosts()) {
      const html = readFileSync(`${DIST}/blog/${id}/index.html`, 'utf8');
      expect(html, id).toContain('post-head--post');
      expect(html, id).toMatch(/class="art art-l"[\s\S]*class="art art-r"/);
      expect(html, id).toMatch(/dataset\.headArt[\s\S]*astro:before-swap/);
    }
    expect(readFileSync(`${DIST}/about/index.html`, 'utf8')).toContain('post-head--about');
  });

  it('keeps dev review mode out of the build', () => {
    const html = publishedPosts().map((p) => readFileSync(`${DIST}/blog/${p.id}/index.html`, 'utf8'));
    html.push(readFileSync(`${DIST}/about/index.html`, 'utf8'));
    for (const page of html) expect(page).not.toContain('data-review-source');
  });
});
