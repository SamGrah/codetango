// Generates public/images/human-centered-maintainability.svg: a hand-drawn graph on an
// index card, after Jessica Hagy's Indexed / How to Be Interesting style. Not part of the
// build; rerun after editing: node scripts/illustrations/human-centered-maintainability.mjs public/images/human-centered-maintainability.svg
// Font: Patrick Hand (OFL-1.1), embedded in the SVG so it renders inside <img>.

import { readFileSync, writeFileSync } from 'node:fs';

const font = readFileSync(new URL('./patrick-hand.woff2', import.meta.url)).toString('base64');
const out = process.argv[2];

const W = 760, H = 456;
const X0 = 96, X1 = 690, Y0 = 392, YTOP = 96;
const x = (t) => X0 + (t / 24) * (X1 - X0);
const y = (m) => Y0 - (m / 100) * (Y0 - YTOP - 14);

const dark = (t) => Math.max(0, 100 - 2 * (Math.exp(0.165 * t) - 1));
const human = (t) => 100 - 0.6 * t;

const path = (f, to = 24) => {
  const pts = [];
  for (let t = 0; t <= to + 1e-9; t += 0.25) pts.push(`${x(t).toFixed(1)},${y(f(t)).toFixed(1)}`);
  return 'M' + pts.join(' L');
};

const ruled = [];
for (let ly = 92; ly < H - 10; ly += 26) ruled.push(`<path d="M0,${ly} H${W}" stroke="#dce8f4" stroke-width="1"/>`);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-labelledby="t d" style="max-width:${W}px">
<title id="t">Maintainability over time: dark factory versus human-centric factory</title>
<desc id="d">A hand-drawn graph on an index card, illustrative rather than measured. The vertical axis is maintainability and the horizontal axis is time, t. The dark factory (10x) line holds up at first, then falls away in a hockey-stick curve to zero, labelled unbounded instability. The human centric factory (3x) line declines in a straight line with a slight slope.</desc>
<defs>
<style>@font-face{font-family:"Patrick Hand";src:url(data:font/woff2;base64,${font}) format("woff2");}</style>
<filter id="ic-wobble" x="-5%" y="-5%" width="110%" height="110%">
<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="n"/>
<feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G"/>
</filter>
<marker id="ic-ah" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M1,1.5 L10.5,6 L1,10.5" fill="none" stroke="#222" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker>
<marker id="ic-ah-s" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="7" markerHeight="7" orient="auto"><path d="M1,1.5 L10.5,6 L1,10.5" fill="none" stroke="#444" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker>
</defs>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="5" fill="#fefefb" stroke="#dedfd8"/>
${ruled.join('\n')}
<path d="M0,62 H${W}" stroke="#f2cfce" stroke-width="1.2"/>
<g filter="url(#ic-wobble)" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M${X0},${Y0 + 4} V${YTOP - 22}" stroke="#222" stroke-width="2.6" marker-end="url(#ic-ah)"/>
<path d="M${X0 - 4},${Y0} H${X1 + 26}" stroke="#222" stroke-width="2.6" marker-end="url(#ic-ah)"/>
${[6, 12, 18, 24].map((t) => `<path d="M${x(t).toFixed(1)},${Y0 - 6} V${Y0 + 8}" stroke="#222" stroke-width="2.2"/>`).join('\n')}
<path d="${path(human)}" stroke="#222" stroke-width="3.4"/>
<path d="${path(dark)}" stroke="#00897B" stroke-width="3.4"/>
<path d="M${x(19.2).toFixed(1)},${(y(26) + 4).toFixed(1)} Q${x(20.6).toFixed(1)},${(y(26) + 2).toFixed(1)} ${(x(21.25) - 9).toFixed(1)},${(y(dark(21.25)) + 2).toFixed(1)}" stroke="#444" stroke-width="1.8" marker-end="url(#ic-ah-s)"/>
</g>
<g font-family="'Patrick Hand', 'Comic Sans MS', cursive" fill="#222">
<text transform="translate(${X0 - 30},${(Y0 + YTOP) / 2}) rotate(-90)" font-size="25" text-anchor="middle">Maintainability</text>
<text x="${X1 + 40}" y="${Y0 + 8}" font-size="28">t</text>
<text x="${X1}" y="${(y(human(24)) - 24).toFixed(1)}" font-size="24" text-anchor="end">Human Centric Factory (3x)</text>
<text x="${(x(17) - 26).toFixed(1)}" y="${(y(dark(17)) + 8).toFixed(1)}" font-size="24" text-anchor="end" fill="#00796B">Dark factory (10x)</text>
<text x="${(x(19.2) - 8).toFixed(1)}" y="${(y(26) + 10).toFixed(1)}" font-size="22" text-anchor="end" fill="#444">unbounded instability</text>
</g>
</svg>
`;
writeFileSync(out, svg);
console.log(`wrote ${out} (${(svg.length / 1024).toFixed(1)} KB)`);
