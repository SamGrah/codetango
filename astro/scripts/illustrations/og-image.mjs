// Renders public/og-image.png (the 1200x630 social preview) from the dark factory SVG.
// Needs playwright-core and a Chromium; not part of the build. Rerun after the SVG changes:
// node scripts/illustrations/og-image.mjs public/images/human-centered-factory-night-dark.svg public/og-image.png
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const svg = readFileSync(process.argv[2], 'utf8');
const browser = await chromium.launch({ executablePath: `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-mac-arm64/chrome-headless-shell` });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<body style="margin:0;width:1200px;height:630px;background:#0b1b20;display:grid;place-items:center"><img style="width:1020px" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body>`);
await page.waitForTimeout(500);
await page.screenshot({ path: process.argv[3] });
await browser.close();
