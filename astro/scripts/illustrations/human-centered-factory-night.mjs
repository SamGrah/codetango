// Generates public/images/human-centered-factory-night-{light,dark}.svg: an isometric
// factory at dusk, a few windows lit and a lamp by the front door, after a vintage linocut
// print. One file per site theme, same drawing; the post shows the one matching the theme.
// Not part of the build; rerun after editing:
// node scripts/illustrations/human-centered-factory-night.mjs public/images/human-centered-factory-night
import { writeFileSync } from 'node:fs';

const outBase = process.argv[2];

// Face tones per theme: +y walls face lower-left, +x walls face lower-right. On the dark
// page the buildings lift to slate so they don't sink into the background.
const PALETTES = {
  light: {
    lit: '#f6d06a', edge: '#93a6ad', wallY: '#4f6168', wallX: '#3b4b52', top: '#6a7c83', slope: '#5f7178', slopeBack: '#768990',
    darkY: '#3c4b51', darkX: '#2c393f', glass: '#3e4d54', door: '#141b1e',
    ground: '#a9bbb9', groundY: '#8a9e9c', groundX: '#768b89', path: '#c4d2d0',
  },
  dark: {
    lit: '#f3df97', edge: '#8fa3ac', wallY: '#4b5d65', wallX: '#303e45', top: '#687c86', slope: '#5b6e78', slopeBack: '#74888f',
    darkY: '#2f3c42', darkX: '#1f292e', glass: '#263237', door: '#0b0f11',
    ground: '#30535a', groundY: '#213a3f', groundX: '#182b2f', path: '#41686f',
  },
};
let C;
// Share of windows lit.
const LIGHTS = 0.5;

// Shallow axonometric projection: +x runs right-down, +y runs left-down, z up. TURN is the
// camera's angle around the scene (45° faces both walls equally; less turns the scene
// counter-clockwise). DEPTH flattens the ground: below 0.5 lowers the camera.
const K = 12.5, TURN = (30 * Math.PI) / 180, DEPTH = 0.3;
const SX = Math.cos(Math.PI / 6) * Math.SQRT2, SY = DEPTH * Math.SQRT2;
const P = ([x, y, z]) => [
  (x * Math.cos(TURN) - y * Math.sin(TURN)) * SX * K,
  ((x * Math.sin(TURN) + y * Math.cos(TURN)) * SY - z) * K,
];
const pts = [];
const poly = (ps, fill, extra = '') => {
  const q = ps.map(P);
  pts.push(...q);
  return `<path d="M${q.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' L')} Z" fill="${fill}"${extra}/>`;
};

const edge = (ps) => {
  const q = ps.map(P);
  return `<path d="M${q.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' L')}" fill="none" stroke="${C.edge}" stroke-width="1.3" stroke-opacity="0.7" stroke-linecap="round" stroke-linejoin="round"/>`;
};

// Seeded so reruns produce the same picture.
let seed = 7;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// A lit window or an unlit one a shade darker than its wall. Lights cluster by row.
// `force` pins a window on or off; rand() still runs so the other windows don't shift.
const windowFill = (p, dark, force) => {
  const on = rand() < p * LIGHTS;
  return (force ?? on) ? C.lit : dark;
};

// Windows on the +y wall (y fixed) or the +x wall (x fixed). `lit` pins windows by
// "row:column" (from the bottom row and the left/back column, both from 0).
function windowsY(y, x0, x1, rows, { w = 0.9, h = 2.2, step = 2, p = 0.3, skip = () => false, lit = {} } = {}) {
  const s = [];
  rows.forEach((z, row) => {
    const rp = p * (0.3 + rand() * 1.4);
    let col = 0;
    for (let u = x0; u + w <= x1 + 1e-9; u += step, col++) {
      if (skip(u, z)) continue;
      s.push(poly([[u, y, z], [u + w, y, z], [u + w, y, z + h], [u, y, z + h]], windowFill(rp, C.darkY, lit[`${row}:${col}`])));
    }
  });
  return s.join('');
}
function windowsX(x, y0, y1, rows, { w = 0.9, h = 2.2, step = 2, p = 0.3, lit = {} } = {}) {
  const s = [];
  rows.forEach((z, row) => {
    const rp = p * (0.3 + rand() * 1.4);
    let col = 0;
    for (let v = y0; v + w <= y1 + 1e-9; v += step, col++) {
      s.push(poly([[x, v, z], [x, v + w, z], [x, v + w, z + h], [x, v, z + h]], windowFill(rp, C.darkX, lit[`${row}:${col}`])));
    }
  });
  return s.join('');
}

function box(x0, y0, x1, y1, h) {
  return poly([[x0, y1, 0], [x1, y1, 0], [x1, y1, h], [x0, y1, h]], C.wallY)
    + poly([[x1, y0, 0], [x1, y1, 0], [x1, y1, h], [x1, y0, h]], C.wallX)
    + poly([[x0, y0, h], [x1, y0, h], [x1, y1, h], [x0, y1, h]], C.top)
    + poly([[x0 + 0.5, y0 + 0.5, h], [x1 - 0.5, y0 + 0.5, h], [x1 - 0.5, y1 - 0.5, h], [x0 + 0.5, y1 - 0.5, h]], C.slope);
}

// Gable roof with its ridge along x: the gable end is the +x wall.
function gableX(x0, y0, x1, y1, h, r) {
  const ym = (y0 + y1) / 2;
  return poly([[x0, y0, h], [x1, y0, h], [x1, ym, h + r], [x0, ym, h + r]], C.slopeBack)
    + poly([[x0, y1, 0], [x1, y1, 0], [x1, y1, h], [x0, y1, h]], C.wallY)
    + poly([[x1, y0, 0], [x1, y1, 0], [x1, y1, h], [x1, ym, h + r], [x1, y0, h]], C.wallX)
    + poly([[x0, ym, h + r], [x1, ym, h + r], [x1, y1, h], [x0, y1, h]], C.slope);
}

// Gable roof with its ridge along y: the gable end is the +y wall.
function gableY(x0, y0, x1, y1, h, r) {
  const xm = (x0 + x1) / 2;
  return poly([[x0, y0, h], [x0, y1, h], [xm, y1, h + r], [xm, y0, h + r]], C.slopeBack)
    + poly([[x0, y1, 0], [x1, y1, 0], [x1, y1, h], [xm, y1, h + r], [x0, y1, h]], C.wallY)
    + poly([[x1, y0, 0], [x1, y1, 0], [x1, y1, h], [x1, y0, h]], C.wallX)
    + poly([[xm, y0, h + r], [xm, y1, h + r], [x1, y1, h], [x1, y0, h]], C.slope);
}

// Sawtooth roof: teeth along x, each with a glazed vertical face toward +x.
function sawtooth(x0, y0, x1, y1, h, teeth, r) {
  let s = poly([[x0, y1, 0], [x1, y1, 0], [x1, y1, h], [x0, y1, h]], C.wallY)
    + poly([[x1, y0, 0], [x1, y1, 0], [x1, y1, h], [x1, y0, h]], C.wallX);
  const tw = (x1 - x0) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = x0 + i * tw, b = a + tw;
    s += poly([[a, y0, h], [b, y0, h + r], [b, y1, h + r], [a, y1, h]], C.slopeBack);
    s += poly([[b, y0, h], [b, y1, h], [b, y1, h + r], [b, y0, h + r]], C.glass);
    const panes = 5, pw = (y1 - y0) / panes, rp = 0.35 * (0.2 + rand() * 1.6);
    for (let j = 0; j < panes; j++) {
      const v = y0 + j * pw;
      s += poly([[b, v + 0.3, h + 0.4], [b, v + pw - 0.3, h + 0.4], [b, v + pw - 0.3, h + r - 0.5], [b, v + 0.3, h + r - 0.5]], windowFill(rp, C.glass));
    }
    s += poly([[a, y1, h], [b, y1, h + r], [b, y1, h]], C.wallY);
    // Faint ridge and corner line so each tooth reads at a glance.
    s += edge([[b, y0, h + r], [b, y1, h + r], [b, y1, h]]);
  }
  return s;
}

const GX = 58, GY = 38, DOOR = [18, 20.6], HALL_Y = 17;
const LAMP = [24, 18.8];

function render(theme) {
C = PALETTES[theme];
seed = 7;
pts.length = 0;

// Ground tile with a little thickness, and the lit path from the front door.
let svgBody = '';
svgBody += poly([[0, GY, 0], [GX, GY, 0], [GX, GY, -1.6], [0, GY, -1.6]], C.groundY);
svgBody += poly([[GX, 0, 0], [GX, GY, 0], [GX, GY, -1.6], [GX, 0, -1.6]], C.groundX);
svgBody += poly([[0, 0, 0], [GX, 0, 0], [GX, GY, 0], [0, GY, 0]], C.ground);
svgBody += poly([[DOOR[0] - 0.3, HALL_Y, 0], [DOOR[1] + 0.3, HALL_Y, 0], [DOOR[1] + 0.3, GY, 0], [DOOR[0] - 0.3, GY, 0]], C.path);

// Buildings, back to front.
// Office tower, behind the hall.
svgBody += box(2, 3, 10, 11, 17);
svgBody += windowsY(11, 2.8, 10, [2, 5, 8, 11, 14], { w: 0.8, h: 1.8, step: 1.8, p: 0.35, lit: { '3:1': true } });
svgBody += windowsX(10, 3.8, 11, [2, 5, 8, 11, 14], { w: 0.8, h: 1.8, step: 1.8, p: 0.3 });

// Low wing, front left.
svgBody += box(2, 22, 12, 32, 5.5);
svgBody += windowsY(32, 3, 12, [1.4], { w: 1.2, h: 2.4, step: 2.2, p: 0.35 });
svgBody += windowsX(12, 23, 32, [1.4], { w: 1.2, h: 2.4, step: 2.2, p: 0.25 });

// Main hall with the front door.
svgBody += gableX(12, 5, 36, HALL_Y, 10, 5);
svgBody += windowsY(HALL_Y, 13.2, 36, [1.4, 5.6], { w: 0.9, h: 3, step: 1.9, p: 0.4, skip: (u, z) => z < 4.5 && u > DOOR[0] - 1.6 && u < DOOR[1] + 0.8 });
svgBody += windowsX(36, 6.4, 16, [5.6], { w: 0.9, h: 3, step: 1.9, p: 0.3 });
svgBody += poly([[36, 9.9, 11.3], [36, 12.1, 11.3], [36, 12.1, 12.8], [36, 9.9, 12.8]], C.lit);
const door = poly([[DOOR[0], HALL_Y, 0], [DOOR[1], HALL_Y, 0], [DOOR[1], HALL_Y, 4.2], [DOOR[0], HALL_Y, 4.2]], C.door, ` stroke="${C.lit}" stroke-opacity="0.45" stroke-width="1.4"`);

// Lamp post just outside the door, with its glow on the wall and the path.
const [lx, ly] = LAMP;
const [gx, gy] = P([lx, ly, 5.9]);
const [px, py] = P([lx - 1.4, ly + 0.6, 0]);
const lamp = `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="${(5.4 * K).toFixed(1)}" ry="${(5.2 * DEPTH * K).toFixed(1)}" fill="url(#fn-glow)"/>`
  + `<circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="${(6 * K).toFixed(1)}" fill="url(#fn-glow)"/>`
  + door
  + poly([[lx - 0.14, ly, 0], [lx + 0.14, ly, 0], [lx + 0.14, ly, 5.4], [lx - 0.14, ly, 5.4]], C.door)
  + poly([[lx - 0.5, ly, 5.3], [lx + 0.5, ly, 5.3], [lx + 0.38, ly, 6.4], [lx - 0.38, ly, 6.4]], C.lit)
  + poly([[lx - 0.65, ly, 6.4], [lx + 0.65, ly, 6.4], [lx, ly, 7.1]], C.door);
svgBody += lamp;

// Sawtooth shed, right of the hall.
svgBody += sawtooth(38, 4, 56, 20, 6.5, 4, 3.2);
svgBody += windowsY(20, 39, 56, [1.6], { w: 1.4, h: 2.2, step: 2.4, p: 0.3 });
svgBody += windowsX(56, 5, 20, [1.6], { w: 1.4, h: 2.2, step: 2.4, p: 0.25 });

// Gabled block, front right.
svgBody += gableY(40, 24, 52, 37, 8, 4);
svgBody += windowsY(37, 41.2, 52, [1.4, 4.8], { w: 1, h: 2.4, step: 2, p: 0.3, lit: { '1:4': false } });
svgBody += windowsX(52, 25, 37, [1.4, 4.8], { w: 1, h: 2.4, step: 2, p: 0.22, lit: { '1:3': true } });

// Fit the frame around everything drawn, with a margin of sky.
const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
const M = 10;
const vx = Math.min(...xs) - M, vy = Math.min(...ys) - M;
const vw = Math.max(...xs) + M - vx, vh = Math.max(...ys) + M - vy;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx.toFixed(0)} ${vy.toFixed(0)} ${vw.toFixed(0)} ${vh.toFixed(0)}" width="100%" role="img" aria-labelledby="t d">
<title id="t">An isometric factory at dusk with some of its windows lit</title>
<desc id="d">An isometric view of a dark factory complex at dusk on a small tile of ground, in the style of a vintage print. Only a few of its windows are lit, in scattered clusters, and a single lamp glows outside the front door, lighting the path.</desc>
<defs>
<filter id="fn-ink" x="-2%" y="-2%" width="104%" height="104%">
<feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="11" result="n"/>
<feDisplacementMap in="SourceGraphic" in2="n" scale="1.4" xChannelSelector="R" yChannelSelector="G" result="rough"/>
<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="g"/>
<feColorMatrix in="g" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 0.95" result="ga"/>
<feComposite in="ga" in2="rough" operator="in" result="gi"/>
<feComponentTransfer in="gi" result="gs"><feFuncA type="linear" slope="0.2"/></feComponentTransfer>
<feMerge><feMergeNode in="rough"/><feMergeNode in="gs"/></feMerge>
</filter>
<radialGradient id="fn-glow">
<stop offset="0" stop-color="${C.lit}" stop-opacity="0.5"/>
<stop offset="0.45" stop-color="${C.lit}" stop-opacity="0.14"/>
<stop offset="1" stop-color="${C.lit}" stop-opacity="0"/>
</radialGradient>
</defs>
<g filter="url(#fn-ink)">
${svgBody}
</g>
</svg>
`;

const out = `${outBase}-${theme}.svg`;
writeFileSync(out, svg);
console.log(`wrote ${out} (${(svg.length / 1024).toFixed(1)} KB, ${vw.toFixed(0)}x${vh.toFixed(0)})`);
}

render('light');
render('dark');
