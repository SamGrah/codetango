// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import reviewMode from './integrations/review-mode/index.ts';

// https://astro.build/config
export default defineConfig({
  site: 'https://codetango.vercel.app',
  // reviewMode is dev-only: in-page edits/comments via the dev toolbar.
  integrations: [sitemap(), reviewMode()],
  markdown: {
    shikiConfig: {
      // Dual-theme build-time highlighting; CSS in global.css switches
      // between the emitted --shiki-light/--shiki-dark custom properties.
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: false,
    },
  },
});
