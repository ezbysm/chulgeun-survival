/**
 * Pixel-art renderers (originally ported from docs/mockup/screens.html, then detailed up).
 * Everything is SVG with shape-rendering: crispEdges, drawn on a small grid and scaled up.
 * Small CSS animations (typing hands, cursor blink, drifting clouds…) hook onto class names
 * defined in style.css.
 */
import type { Phase } from '../game/time';

export const r = (x: number, y: number, w: number, h: number, f: string, o?: number) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${o != null ? ` fill-opacity="${o}"` : ''}/>`;
const g = (cls: string, inner: string) => `<g class="${cls}">${inner}</g>`;

export const HAIR = ['#2b1d14', '#6b3b1f', '#1a1a1a', '#3d2414', '#8a4b25'];
export const SHIRT = ['#4f7cd6', '#e8574a', '#5cc46b', '#b06ad6', '#ffcf3d', '#4fc4c0', '#f08a3c', '#e86aa8', '#7a8aa0', '#2f9e8a'];
const SKIN: [string, string][] = [
  ['#f2c9a0', '#e0b088'],
  ['#e8b48a', '#d09a70'],
  ['#d9a07a', '#bf865f'],
];

export interface Look {
  hair: string;
  shirt: string;
  mug: string;
  /** 0 short · 1 long · 2 spiky · 3 bob · 4 bun */
  style: number;
  /** 0 shirt+tie · 1 hoodie · 2 cardigan */
  outfit: number;
  glasses: boolean;
  /** desk accessory: 0 plant · 1 photo · 2 books · 3 rubber duck */
  acc: number;
  skin: number;
}
export const lookFor = (i: number): Look => ({
  hair: HAIR[i % 5],
  shirt: SHIRT[(i * 3) % 10],
  mug: SHIRT[(i * 7 + 2) % 10],
  style: (i * 3 + 1) % 5,
  outfit: (i + Math.floor(i / 3)) % 3,
  glasses: i % 4 === 1,
  acc: (i * 5 + 2) % 4,
  skin: (i * 7) % 3,
});

/** darken a #rrggbb colour */
export function shade(hex: string, k = 0.75): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => c(v).toString(16).padStart(2, '0')).join('')}`;
}

// ── hi-res helpers ────────────────────────────────────────
// Sprites are drawn on a half-pixel grid: coordinates may use .5 steps, which doubles
// the effective resolution while keeping the original layout units.
const INK = '#1d1b2e';
/** rect with its four corner half-pixels knocked out (rounded silhouette) */
const rr = (x: number, y: number, w: number, h: number, f: string, o?: number) =>
  r(x + 0.5, y, w - 1, h, f, o) + r(x, y + 0.5, 0.5, h - 1, f, o) + r(x + w - 0.5, y + 0.5, 0.5, h - 1, f, o);
type Box = [x: number, y: number, w: number, h: number];
/** half-pixel ink outline around a set of boxes (drawn first, fills go on top) */
const outline = (boxes: Box[], o = 0.75) => boxes.map(([x, y, w, h]) => rr(x - 0.5, y - 0.5, w + 1, h + 1, INK, o)).join('');

// ── window ────────────────────────────────────────────────
interface PhaseLook {
  sky: [string, string, string];
  orb: string;
  ox: number;
  oy: number;
  clouds?: 1;
  cloud?: string;
  cs?: string;
  moon?: 1;
  stars?: 1;
  birds?: 1;
  b: [string, string, string];
  lit: number;
  litC: string;
  off: string;
  street: string;
  beacon: string;
  frame: string;
  sill: string;
  fo: string;
}
const PH: Record<Phase, PhaseLook> = {
  morning: { sky: ['#9fdcf5', '#b8e6f7', '#d6f0f2'], orb: '#ffe27a', ox: 66, oy: 18, clouds: 1, birds: 1, cloud: '#ffffff', cs: '#d6eef8', b: ['#6d8bb8', '#5c7aa8', '#7f9cc6'], lit: 0.08, litC: '#fff4c2', off: '#3e5580', street: '#8a96a8', beacon: '#e8574a', frame: '#f6f1e4', sill: '#d8ccb0', fo: '#8a6a4a' },
  noon: { sky: ['#5cbcf0', '#78caf3', '#9dd8f5'], orb: '#fff1a8', ox: 30, oy: 5, clouds: 1, birds: 1, cloud: '#ffffff', cs: '#cde8f7', b: ['#7f9cc6', '#6d8bb8', '#90abd2'], lit: 0.03, litC: '#fff4c2', off: '#4a6491', street: '#9aa6b8', beacon: '#e8574a', frame: '#f6f1e4', sill: '#d8ccb0', fo: '#8a6a4a' },
  sunset: { sky: ['#5a3f8a', '#b0568a', '#f29a6b'], orb: '#ffd27a', ox: 60, oy: 24, clouds: 1, cloud: '#f7b48a', cs: '#c76a7a', b: ['#2f2a52', '#26224a', '#3a3466'], lit: 0.4, litC: '#ffe27a', off: '#1d1a38', street: '#3a3050', beacon: '#ff6a5a', frame: '#f6f1e4', sill: '#c8b794', fo: '#7a5c40' },
  night: { sky: ['#1a1840', '#22205a', '#2c2a6a'], orb: '#f6f1e4', ox: 64, oy: 5, moon: 1, stars: 1, b: ['#1d1a38', '#181530', '#221e40'], lit: 0.55, litC: '#ffe27a', off: '#141128', street: '#2a2440', beacon: '#ff6a5a', frame: '#d8ccb0', sill: '#a8987a', fo: '#4a3a2a' },
  late: { sky: ['#0b0a1e', '#0f0e26', '#14122e'], orb: '#f6f1e4', ox: 22, oy: 4, moon: 1, stars: 1, b: ['#13112a', '#0f0d22', '#171432'], lit: 0.12, litC: '#ffd27a', off: '#0b0a1c', street: '#1a1630', beacon: '#ff6a5a', frame: '#4a4466', sill: '#3a3456', fo: '#1f1b33' },
};

function cloud(x: number, y: number, w: number, c: string, cs: string): string {
  // puffy cloud from stacked rounded rows
  return rr(x + w * 0.25, y, w * 0.35, 1.5, c) + rr(x + w * 0.1, y + 1, w * 0.6, 1.5, c) + rr(x, y + 2, w, 1.5, c) + r(x + 1, y + 3, w - 2, 0.5, cs) + r(x + w * 0.3, y + 0.5, 1, 0.5, '#ffffff', 0.6);
}

export function win(phase: Phase): string {
  const p = PH[phase];
  const night = !!p.moon;
  let s = '';
  // sky: three bands with half-pixel dither seams
  s += r(0, 0, 84, 44, p.frame) + r(2, 2, 80, 40, p.sky[0]) + r(2, 14, 80, 10, p.sky[1]) + r(2, 24, 80, 18, p.sky[2]);
  for (let x = 2; x < 82; x += 1) s += r(x + (x % 2) * 0.5, 13.5, 0.5, 0.5, p.sky[1]) + r(x + ((x + 1) % 2) * 0.5, 23.5, 0.5, 0.5, p.sky[2]);
  if (p.stars) {
    const tw: string[] = [];
    [[8, 5], [17, 10], [27, 4], [33, 12], [47, 6], [55, 15], [74, 12], [12, 17], [62, 3], [24, 15], [77, 5], [52, 9], [69, 16], [38, 3], [5, 12], [58, 7]].forEach(([x, y], i) => {
      const c = i % 3 == 0 ? '#c9c4ff' : '#ffffff';
      const px = i % 5 === 0 ? r(x - 0.5, y, 1.5, 0.5, c) + r(x, y - 0.5, 0.5, 1.5, c) : r(x, y, i % 2 ? 0.5 : 1, i % 2 ? 0.5 : 1, c);
      if (i % 4 === 1) tw.push(px);
      else s += px;
    });
    s += g('twinkle', tw.join(''));
  }
  if (p.clouds) s += g('drift', cloud(7, 6.5, 15, p.cloud!, p.cs!)) + g('drift slow', cloud(46, 10.5, 13, p.cloud!, p.cs!));
  // sun / moon: round body, soft halo ring
  s += rr(p.ox - 2, p.oy - 2, 10, 10, p.orb, 0.18) + rr(p.ox - 1, p.oy - 1, 8, 8, p.orb, 0.25);
  s += rr(p.ox, p.oy, 6, 6, p.orb) + r(p.ox + 1, p.oy + 0.5, 1.5, 1, '#ffffff', 0.45);
  if (p.moon) s += rr(p.ox + 2, p.oy - 0.5, 4.5, 5, p.sky[0]) + r(p.ox + 0.5, p.oy + 3, 1, 1, '#d8d2c0') + r(p.ox + 1.5, p.oy + 1.5, 0.5, 0.5, '#d8d2c0');
  if (p.birds) {
    const bird = (x: number, y: number) => r(x, y, 0.5, 0.5, '#2a3344') + r(x + 0.5, y + 0.5, 0.5, 0.5, '#2a3344') + r(x + 1, y + 0.5, 0.5, 0.5, '#2a3344') + r(x + 1.5, y, 0.5, 0.5, '#2a3344');
    s += g('fly', bird(28, 8) + bird(32, 6.5) + bird(30.5, 10));
  }
  if (night) s += g('plane', r(6, 9, 2, 0.5, '#8a83ad') + r(6.5, 8.5, 0.5, 1.5, '#8a83ad') + r(8, 9, 0.5, 0.5, '#ff6a5a'));
  // skyline: towers with half-pixel cornices, rooftop gear and lit edges
  const [b1, b2, b3] = p.b;
  const tower = (x: number, y: number, w: number, c: string) => r(x, y, w, 42 - y, c) + r(x - 0.5, y, w + 1, 0.5, c) + r(x, y + 0.5, w, 0.5, '#ffffff', 0.08) + r(x, y, 0.5, 42 - y, '#ffffff', 0.08) + r(x + w - 0.5, y, 0.5, 42 - y, '#000000', 0.12);
  s += tower(2, 26, 11, b1) + r(5, 23, 1, 3, b1) + r(4.5, 23, 2, 0.5, b1);
  s += tower(13, 19, 10, b2) + rr(15, 17, 4, 2, b2) + r(16, 16, 0.5, 1, b2);
  s += tower(23, 29, 13, b3) + rr(26, 26.5, 3.5, 2.5, b2) + r(26.5, 29, 0.5, 0.5, b2) + r(28.5, 29, 0.5, 0.5, b2);
  s += tower(36, 13, 9, b2) + r(40, 9, 1, 4, b2) + r(39.5, 12, 2, 1, b2);
  s += tower(45, 23, 15, b1) + rr(50, 18, 7, 5, b3) + r(51, 19, 5, 0.5, '#ffffff', 0.06);
  s += tower(60, 27, 10, b3) + r(62, 25, 4, 0.5, b1) + r(62, 25, 0.5, 2, b1) + r(65.5, 25, 0.5, 2, b1);
  s += tower(70, 21, 12, b2) + rr(73, 19, 6, 2, b2);
  s += g('blink', r(40, 8.5, 1, 1, p.beacon)) + g('blink late', r(75.5, 18.5, 0.5, 0.5, p.beacon) + r(16, 15.5, 0.5, 0.5, p.beacon));
  // windows: finer 1.5px panes with sills; deterministic lit pattern
  let seed = 7;
  [[3.5, 28, 4, 6, 2.5], [14.5, 21, 4, 9, 2.25], [24.5, 31, 5, 4, 2.5], [37.5, 15, 3, 12, 2.25], [46.5, 25, 6, 8, 2.25], [61.5, 29, 4, 6, 2.25], [71.5, 23, 5, 8, 2.25]].forEach(([x0, y0, c, rw, pitch]) => {
    for (let j = 0; j < rw; j++)
      for (let k = 0; k < c; k++) {
        seed = (seed * 9301 + 49297) % 233280;
        const lit = seed / 233280 < p.lit;
        const x = x0 + k * pitch;
        const y = y0 + j * pitch;
        s += r(x, y, 1.5, 1.5, lit ? p.litC : p.off);
        if (lit) s += r(x, y + 1, 1.5, 0.5, '#000', night ? 0.18 : 0.08);
        else if (!night) s += r(x, y, 0.5, 0.5, '#ffffff', 0.25);
      }
  });
  // street + cars
  s += r(2, 40, 80, 2, p.street) + r(2, 40, 80, 0.5, '#000', 0.15);
  for (let x = 4; x < 82; x += 6) s += r(x, 41, 2, 0.5, '#ffffff', night ? 0.1 : 0.25);
  if (night) s += g('cars', r(10, 41, 0.5, 0.5, '#fff4c2') + r(11.5, 41, 0.5, 0.5, '#fff4c2') + r(50, 41, 0.5, 0.5, '#ff6a5a') + r(51.5, 41, 0.5, 0.5, '#ff6a5a'));
  else s += g('cars', rr(10, 40.5, 3, 1.5, '#e8574a') + r(10.5, 40.5, 1, 0.5, '#9fdcf5') + rr(50, 40.5, 3, 1.5, '#ffcf3d') + r(51.5, 40.5, 1, 0.5, '#9fdcf5'));
  // frame: mullion, transom, bevel, glare, sill
  s += r(41, 2, 2, 40, p.frame) + r(42.5, 2, 0.5, 40, '#000', 0.12) + r(41, 2, 0.5, 40, '#ffffff', 0.3) + r(2, 21, 80, 1, p.frame, 0.5);
  s += r(2, 2, 80, 0.5, '#000', 0.18) + r(2, 2, 0.5, 40, '#000', 0.12) + r(43, 2, 0.5, 40, '#000', 0.12);
  s += r(3, 3, 1.5, 8, '#ffffff', 0.35) + r(4.5, 3, 0.5, 4, '#ffffff', 0.25) + r(44, 3, 1.5, 8, '#ffffff', 0.35) + r(45.5, 3, 0.5, 4, '#ffffff', 0.25) + r(5.5, 3, 0.5, 2, '#ffffff', 0.15);
  s += r(0, 42, 84, 2, p.sill) + r(0, 42, 84, 0.5, '#ffffff', 0.25) + r(0, 43.5, 84, 0.5, '#000', 0.15);
  return `<div class="win-frame" style="background:${p.fo}"><svg width="336" height="176" viewBox="0 0 84 44">${s}</svg></div>`;
}

// ── desk ──────────────────────────────────────────────────
export type DeskState = 'work' | 'gone' | 'win' | 'away' | 'out';
export interface DeskLook extends Look {
  state: DeskState;
  tired?: boolean;
  /** mug steam visible */
  steam?: boolean;
  /** standing up (packing) — character raised, bag in hand */
  standing?: boolean;
}

function hairTop(style: number, h: string, hD: string, y: (n: number) => number): string {
  const shine = r(21, y(2.5), 3.5, 0.5, '#ffffff', 0.35) + r(20.5, y(3), 1, 0.5, '#ffffff', 0.2) + r(25, y(2.5), 1, 0.5, '#ffffff', 0.15);
  switch (style) {
    case 0:
    case 1:
      return rr(18.5, y(2), 13, 3.5, h) + r(18.5, y(4), 1, 4.5, h) + r(30.5, y(4), 1, 4.5, h) + r(19, y(5), 4, 1, h) + r(23, y(5), 5, 0.5, h) + r(28, y(5), 3, 1, h) + r(22.5, y(5.5), 0.5, 0.5, h) + r(19, y(4.5), 12, 0.5, hD) + shine;
    case 2: {
      let s = rr(18.5, y(2.5), 13, 3, h) + r(18.5, y(4), 1, 3, h) + r(30.5, y(4), 1, 3, h);
      for (const [x, top] of [[19, 1.5], [21.5, 0.5], [24.5, 1], [27.5, 0.5], [29.5, 1.5]] as [number, number][]) s += r(x, y(top), 1.5, 2, h) + r(x + 0.5, y(top - 0.5), 0.5, 0.5, h);
      return s + r(19, y(5), 1.5, 1, h) + r(21.5, y(5), 1, 0.5, h) + r(27, y(5), 1, 0.5, h) + r(29.5, y(5), 1.5, 1, h) + r(19, y(4.5), 12, 0.5, hD) + shine;
    }
    case 3:
      return rr(17.5, y(1.5), 15, 4, h) + r(19, y(5), 5.5, 1.5, h) + r(25.5, y(5), 5.5, 1, h) + r(24.5, y(5), 1, 0.5, h) + r(18, y(5), 1, 0.5, hD) + r(18, y(4.5), 14, 0.5, hD) + shine;
    default:
      return rr(22.5, y(-1.5), 5, 3.5, h) + r(23.5, y(-1), 1.5, 0.5, '#ffffff', 0.3) + r(23, y(1.5), 4, 0.5, '#e8574a') + rr(18.5, y(2), 13, 3.5, h) + r(18.5, y(4), 1, 4, h) + r(30.5, y(4), 1, 4, h) + r(19, y(5), 12, 0.5, h) + r(19, y(5.5), 2, 0.5, h) + r(29, y(5.5), 2, 0.5, h) + r(19, y(4.5), 12, 0.5, hD) + shine;
  }
}

/** Seated character, head-and-torso, on the desk grid (50×36, half-pixel detail). */
function seated(d: DeskLook, up: number, tired: boolean): string {
  const y = (n: number) => n + up;
  const [sk, skD] = SKIN[d.skin % 3];
  const h = d.hair;
  const hD = shade(h, 0.7);
  const sh = d.shirt;
  const shD = shade(sh, 0.78);
  const shL = shade(sh, 1.12);
  // silhouette outline first
  const boxes: Box[] = [[19, y(4), 12, 7.5], [17.5, y(12), 15, 9.5], [16, y(13.5), 2.5, 6.5], [31.5, y(13.5), 2.5, 6.5], [18.5, y(2), 13, 3.5]];
  if (d.style === 1) boxes.push([17, y(4), 2.5, 10], [30.5, y(4), 2.5, 10]);
  if (d.style === 3) boxes.push([17, y(3.5), 2.5, 8], [30.5, y(3.5), 2.5, 8], [17.5, y(1.5), 15, 4]);
  if (d.style === 4) boxes.push([22.5, y(-1.5), 5, 3.5]);
  let s = outline(boxes);
  // hair falling behind
  if (d.style === 1) s += rr(17, y(4), 2.5, 10, h) + rr(30.5, y(4), 2.5, 10, h) + r(17.5, y(12.5), 1.5, 1, hD) + r(31, y(12.5), 1.5, 1, hD) + r(18, y(6), 0.5, 5, '#ffffff', 0.15);
  if (d.style === 3) s += rr(17, y(3.5), 2.5, 8, h) + rr(30.5, y(3.5), 2.5, 8, h) + r(17.5, y(10.5), 1.5, 0.5, hD) + r(31, y(10.5), 1.5, 0.5, hD);
  // torso
  s += rr(17.5, y(12), 15, 9.5, sh) + r(18, y(12.5), 3, 0.5, shL) + r(30, y(12.5), 2, 8.5, shD) + r(20, y(16), 0.5, 3, shD, 0.7) + r(28.5, y(15.5), 0.5, 3, shD, 0.6) + r(18, y(19.5), 14, 1.5, '#000', 0.15);
  if (d.outfit === 0) {
    const tie = shade(d.mug, 0.6);
    s += r(22, y(12), 6, 1, '#ffffff') + r(22.5, y(13), 1.5, 0.5, '#ffffff') + r(26, y(13), 1.5, 0.5, '#ffffff') + r(22.5, y(12.5), 1, 0.5, '#d8d8e0') + r(26.5, y(12.5), 1, 0.5, '#d8d8e0');
    s += rr(24.25, y(12.5), 1.5, 1.5, tie) + r(24.5, y(14), 1, 3, tie) + r(24.25, y(16.5), 1.5, 0.5, tie) + r(24.75, y(17), 0.5, 0.5, tie) + r(24.5, y(14.5), 0.5, 2, '#ffffff', 0.25);
  } else if (d.outfit === 1) {
    s += rr(19.5, y(11.5), 11, 1.5, shD) + r(20, y(12), 10, 0.5, '#000', 0.12) + r(23, y(13), 0.5, 3, '#f6f1e4') + r(26.5, y(13), 0.5, 3, '#f6f1e4') + r(22.75, y(16), 1, 0.5, '#d8d2c0') + r(26.25, y(16), 1, 0.5, '#d8d2c0');
    s += rr(21, y(17), 8, 2.5, shD) + r(21.5, y(17), 7, 0.5, '#000', 0.12) + r(24.75, y(17.5), 0.5, 2, '#000', 0.1);
  } else {
    s += r(22, y(12), 6, 9, '#f6f1e4') + r(23, y(12), 4, 0.5, '#d8d2c0') + r(22, y(12), 0.5, 9, '#d8d2c0') + r(21.5, y(12), 0.5, 9, shD) + r(28, y(12), 0.5, 9, shD);
    for (const by of [14.5, 16.5, 18.5]) s += r(21.25, y(by), 0.75, 0.75, '#ffcf3d') + r(21.25, y(by + 0.5), 0.75, 0.25, '#9a7a1a');
  }
  // arms and hands
  s += rr(16, y(13.5), 2.5, 6.5, sh) + rr(31.5, y(13.5), 2.5, 6.5, shD) + r(16.5, y(14), 0.5, 3, shL) + r(16, y(19.5), 2.5, 0.5, '#000', 0.2) + r(31.5, y(19.5), 2.5, 0.5, '#000', 0.2);
  if (!d.standing) {
    const hand = (x: number, yy: number) => rr(x, yy, 2.5, 1.5, sk) + r(x + 0.5, yy + 1, 0.5, 0.5, skD) + r(x + 1.5, yy + 1, 0.5, 0.5, skD);
    s += g('ha', hand(18.5, 20) + hand(29, 20)) + g('hb', hand(18.5, 19.25) + hand(29, 20));
  } else {
    s += rr(11, y(12.5), 5, 7.5, '#5a3b20') + rr(11, y(12.5), 5, 2.5, '#7a5230') + r(13.25, y(14.5), 0.5, 0.75, '#ffcf3d') + r(12, y(11.5), 3, 0.5, '#5a3b20') + r(12, y(11.5), 0.5, 1, '#5a3b20') + r(14.5, y(11.5), 0.5, 1, '#5a3b20') + rr(15, y(16), 1.5, 2, sk);
  }
  // neck + head
  s += r(23, y(11), 4, 1.5, skD) + rr(19, y(4), 12, 7.5, sk) + r(29.5, y(5), 1, 6, skD) + r(20, y(10.5), 10, 0.5, skD, 0.6);
  s += rr(17.5, y(7), 2, 2.5, sk) + r(18, y(7.5), 0.5, 1.5, skD) + rr(30.5, y(7), 2, 2.5, skD) + r(31, y(7.5), 0.5, 1.5, shade(skD, 0.85));
  // brows, eyes, nose, blush, mouth
  if (tired) {
    s += r(20.5, y(6.5), 1, 0.5, hD) + r(21.5, y(6), 1.5, 0.5, hD) + r(27, y(6), 1.5, 0.5, hD) + r(28.5, y(6.5), 1, 0.5, hD);
    s += r(21, y(8), 2, 0.5, '#2b2b2b') + r(27, y(8), 2, 0.5, '#2b2b2b') + r(21, y(8.5), 2, 0.5, skD) + r(27, y(8.5), 2, 0.5, skD) + r(21.5, y(9), 1, 0.5, '#b0a0c0', 0.5) + r(27.5, y(9), 1, 0.5, '#b0a0c0', 0.5);
  } else {
    s += r(20.5, y(6), 2.5, 0.5, hD) + r(27, y(6), 2.5, 0.5, hD);
    s += r(21, y(7), 1.5, 2, '#2b2b2b') + r(27.5, y(7), 1.5, 2, '#2b2b2b') + r(21, y(7), 0.5, 0.5, '#ffffff') + r(27.5, y(7), 0.5, 0.5, '#ffffff') + r(22, y(8.5), 0.5, 0.5, '#4a4a6a') + r(28.5, y(8.5), 0.5, 0.5, '#4a4a6a');
  }
  s += r(25, y(8.5), 0.5, 1, skD) + r(20, y(9), 1.5, 0.5, '#f0a090', 0.8) + r(28.5, y(9), 1.5, 0.5, '#f0a090', 0.8);
  if (tired) s += r(24, y(10), 2, 0.5, '#7a4030') + r(23.5, y(10), 0.5, 0.5, '#7a4030', 0.5);
  else s += r(24, y(10), 2, 0.5, '#b0705a') + r(23.5, y(9.5), 0.5, 0.5, '#b0705a') + r(26, y(9.5), 0.5, 0.5, '#b0705a');
  if (d.glasses) {
    const fr = (x: number) => r(x, y(6.5), 3, 0.5, INK) + r(x, y(9), 3, 0.5, INK, 0.7) + r(x, y(6.5), 0.5, 3, INK) + r(x + 2.5, y(6.5), 0.5, 3, INK) + r(x + 0.5, y(7), 2, 2, '#bfe3f0', 0.22) + r(x + 2, y(7), 0.5, 0.5, '#ffffff', 0.6);
    s += fr(20.5) + fr(26.5) + r(23.5, y(7), 3, 0.5, INK) + r(19.5, y(7), 1, 0.5, INK, 0.7) + r(29.5, y(7), 1, 0.5, INK, 0.7);
  }
  s += hairTop(d.style, h, hD, y);
  return s;
}

function leaf(x: number, y: number, dir: 1 | -1, c: string, cl: string): string {
  return r(x, y, 1.5, 0.5, c) + r(x + (dir > 0 ? 0.5 : -0.5), y - 0.5, 1.5, 0.5, c) + r(x + (dir > 0 ? 1 : -1), y - 1, 1, 0.5, cl);
}

function accessory(acc: number, empty: boolean): string {
  switch (acc) {
    case 1: // photo frame
      return outline([[10, 15.5, 5, 6.5]], 0.5) + rr(10, 15.5, 5, 6.5, '#5a3b20') + r(10.5, 16, 4, 5.5, '#3d2414') + r(11, 16.5, 3, 2.5, '#9fdcf5') + r(11, 18.5, 3, 2.5, '#5cc46b') + r(11, 18.5, 1.5, 0.5, '#7ad888') + rr(13, 16.75, 1, 1, '#ffe27a') + r(11.75, 18, 0.5, 1.5, '#e8574a') + r(12.5, 18.25, 0.5, 1.25, '#4f7cd6') + r(11.75, 17.5, 0.5, 0.5, '#f2c9a0') + r(12.5, 17.75, 0.5, 0.5, '#f2c9a0') + r(10.5, 16, 0.5, 3, '#ffffff', 0.2) + r(14.5, 21.5, 1, 0.5, '#000', 0.25);
    case 2: { // book stack + papers
      const book = (x: number, yy: number, w: number, c: string) => rr(x, yy, w, 2, c) + r(x + 0.5, yy, w - 1, 0.5, shade(c, 1.2)) + r(x + w - 1, yy + 0.5, 0.5, 1, '#f6f1e4') + r(x + w - 1.5, yy + 0.5, 0.5, 1, '#d8d2c0') + r(x + 1, yy + 1, 2, 0.5, '#ffffff', 0.35);
      return outline([[9, 16, 7, 6]], 0.45) + book(9, 20, 7, '#4f7cd6') + book(9.5, 18, 6.5, '#e8574a') + book(9, 16, 7, '#5cc46b') + r(10, 15.5, 4, 0.5, '#f6f1e4') + r(10.5, 15, 3, 0.5, '#f6f1e4');
    }
    case 3: // rubber duck (debugging partner)
      return outline([[9.5, 19, 5.5, 3], [11.5, 16, 3.5, 3.5]], 0.5) + rr(9.5, 19, 5.5, 3, '#ffcf3d') + r(10, 21, 4.5, 0.5, '#e0a820') + rr(11, 19.5, 2.5, 1.25, '#e0a820') + rr(11.5, 16, 3.5, 3.5, '#ffcf3d') + rr(14.75, 17.5, 1.5, 1, '#f08a3c') + r(15, 18, 1, 0.5, '#d0702a') + r(13.5, 17, 0.75, 0.75, empty ? '#7a6a2a' : INK) + r(13.5, 17, 0.25, 0.25, '#ffffff') + r(12, 16.5, 1, 0.5, '#fff1b8') + r(10, 19.5, 1, 0.5, '#fff1b8');
    default: // potted plant
      return outline([[10, 18.5, 5, 3.5]], 0.5) + rr(10, 19, 5, 3, '#c0573a') + rr(9.5, 18.5, 6, 1, '#d8704e') + r(10.5, 18.5, 4, 0.5, '#5a3b20') + r(14, 19.5, 0.5, 2.5, '#a0472e') + r(10.5, 19.5, 0.5, 2, '#e0805e', 0.6) +
        r(12, 13, 0.5, 5.5, '#2f7a3c') + r(11, 15, 0.5, 3.5, '#3e9e52') + r(13.5, 15.5, 0.5, 3, '#3e9e52') +
        leaf(11, 16, -1, '#5cc46b', '#7ad888') + leaf(13.5, 16.5, 1, '#5cc46b', '#7ad888') + leaf(11.5, 14, -1, '#3e9e52', '#5cc46b') + leaf(12.5, 13.5, 1, '#5cc46b', '#7ad888') + rr(11.5, 12, 1.5, 1.5, '#7ad888');
  }
}

export function deskSvg(d: DeskLook): string {
  const st = d.state;
  const gone = st === 'gone';
  const away = st === 'away';
  const out = st === 'out'; // stepped away (heading for the elevator): empty chair, screen still on
  const winS = st === 'win';
  const nobody = gone || away || out;
  const tired = winS || !!d.tired;
  let s = '';
  // lamp light cone for the last one standing (behind everything) — dithered falloff
  if (winS) {
    for (let i = 0; i < 10; i++) s += r(2.5 - i * 0.35, 12 + i, 2 + i * 0.7, 1, '#fff1b8', 0.22 - i * 0.012);
  }
  // chair
  const chair = (x: number, yy: number, w: number, hh: number) =>
    outline([[x, yy, w, hh]], 0.5) + rr(x, yy, w, hh, '#3d3a56') + r(x + 1, yy + 0.5, w - 2, 0.5, '#5a5680') + r(x, yy + 1, 0.5, hh - 2, '#2f2c46') + r(x + w - 1, yy + 1, 0.5, hh - 2, '#2f2c46') + r(x + w / 2 - 4, yy + 3, 0.5, 0.5, '#2f2c46') + r(x + w / 2 + 3.5, yy + 3, 0.5, 0.5, '#2f2c46') + r(x + w / 2 - 0.25, yy + 3, 0.5, 0.5, '#2f2c46');
  if (gone) {
    s += r(9, 13, 0.5, 11, '#2a2840') + r(27.5, 13, 0.5, 11, '#2a2840') + chair(10, 12, 18, 13);
    // jacket draped over the backrest
    s += outline([[11.5, 14.5, 7.5, 5.5]], 0.4) + rr(11.5, 14.5, 7.5, 5.5, d.shirt) + r(11, 16, 1, 6, d.shirt) + r(12, 15, 6.5, 0.5, '#ffffff', 0.2) + r(17, 15.5, 1.5, 4.5, '#000', 0.15) + r(14.5, 15, 0.5, 4.5, '#000', 0.12) + r(13, 17, 1, 0.5, '#ffffff', 0.4);
  } else if (away) {
    s += r(17, 12, 0.5, 10, '#2a2840') + r(32.5, 12, 0.5, 10, '#2a2840') + chair(18, 11, 14, 11);
    s += rr(19, 12.5, 12, 2, d.shirt, 0.75) + r(19.5, 12.5, 11, 0.5, '#ffffff', 0.15); // cardigan over the backrest
  } else if (out) {
    s += r(13, 11, 0.5, 12, '#2a2840') + r(32.5, 11, 0.5, 12, '#2a2840') + chair(14, 10, 18, 13);
  } else {
    s += r(15, 10, 0.5, 12, '#2a2840') + r(34.5, 10, 0.5, 12, '#2a2840') + chair(16, 9, 18, 14);
    s += seated(d, d.standing ? -2 : 0, tired);
  }
  // monitor: bezel, screen, stand
  s += outline([[33, 8, 15, 12], [37, 21, 7, 1]], 0.55) + rr(33, 8, 15, 12, '#2a3344') + r(33.5, 8.5, 14, 0.5, '#3e4a60') + r(47, 9, 0.5, 10.5, '#1d2533') + r(40.25, 19.25, 0.5, 0.5, '#5cf08a');
  if (gone) {
    s += r(34, 9, 13, 9.5, '#1f2533') + r(35, 10, 0.5, 0.5, '#ffffff', 0.12) + r(35.5, 10.5, 0.5, 0.5, '#ffffff', 0.1) + r(36, 11, 0.5, 0.5, '#ffffff', 0.08) + r(37, 9.5, 0.5, 0.5, '#ffffff', 0.08);
    s += rr(43, 9.5, 3.5, 3.5, '#ffcf3d') + r(43.5, 10.5, 2.5, 0.5, '#9a7a1a', 0.6) + r(43.5, 11.5, 1.5, 0.5, '#9a7a1a', 0.6) + r(46, 12.5, 0.5, 0.5, '#e0a820');
    s += r(40.25, 19.25, 0.5, 0.5, '#e8574a');
  } else if (away) {
    s += r(34, 9, 13, 9.5, '#141a3a') + r(36, 11, 0.5, 0.5, '#ffffff', 0.6) + r(44, 10, 0.5, 0.5, '#c9c4ff') + r(40, 16.5, 0.5, 0.5, '#ffffff', 0.5) + r(45.5, 15, 0.5, 0.5, '#ffffff', 0.4) + r(35, 16, 0.5, 0.5, '#c9c4ff', 0.6);
    s += g('saver', rr(38, 12, 3.5, 2.5, '#5cf08a') + r(38.5, 12.5, 1, 0.5, '#a8f0b4') + r(39.5, 13.5, 1.5, 0.5, '#2f7a3c'));
    s += r(40.25, 19.25, 0.5, 0.5, '#ffcf3d');
  } else {
    s += r(34, 9, 13, 9.5, '#2f6f9a') + r(34, 9, 1.5, 9.5, '#24577a');
    for (let ln = 0; ln < 8; ln++) s += r(34.5, 9.75 + ln * 1.05, 0.5, 0.5, '#5a8ab0');
    const code: [number, number, number, string][] = [
      [36, 9.75, 2, '#ff7ab0'], [38.5, 9.75, 4, '#e8fbff'], [37, 10.8, 1.5, '#ffcf3d'], [39, 10.8, 5, '#9fdcf5'], [37, 11.85, 6, '#5cf08a'],
      [38, 12.9, 3.5, '#e8fbff'], [42, 12.9, 2, '#ff7ab0'], [38, 13.95, 2.5, '#b06ad6'], [41, 13.95, 4.5, '#e8fbff'], [37, 15, 5, '#9fdcf5'],
      [36, 16.05, 2.5, '#e8fbff'], [39, 16.05, 2, '#b06ad6'], [36, 17.1, 1.5, '#ffcf3d'],
    ];
    for (const [x, yy, w, c] of code) s += r(x, yy, w, 0.5, c);
    s += g('blink cursor', r(41.5, 16, 0.5, 1, '#ffffff'));
    s += r(34, 9, 13, 0.5, '#ffffff', 0.22) + r(45, 9.5, 1.5, 0.5, '#ffffff', 0.18) + r(46, 10, 0.5, 1, '#ffffff', 0.12) + r(34, 18, 13, 0.5, '#000', 0.15);
    if (d.acc % 2 === 0) s += rr(45.5, 7.5, 2.5, 2.5, '#ff9ad0') + r(46, 8.5, 1.5, 0.5, '#b04a80', 0.5) + r(47.5, 9.5, 0.5, 0.5, '#e07ab0');
  }
  s += r(39.5, 20, 2, 1.5, '#2a3344') + r(39.5, 20, 0.5, 1.5, '#3e4a60') + rr(37, 21, 7, 1, '#2a3344') + r(37.5, 21, 6, 0.5, '#3e4a60');
  // mug with handle, rim and coffee
  s += outline([[4, 17, 4, 5]], 0.5) + r(8, 18, 1.5, 0.5, INK, 0.5) + r(9.5, 18, 0.5, 2.5, INK, 0.5);
  s += rr(4, 17, 4, 5, '#f6f1e4') + r(7, 17.5, 1, 4, '#d8d2c0') + r(4.5, 17.5, 0.5, 3.5, '#ffffff', 0.7) + r(7.75, 18.25, 1.5, 0.5, '#f6f1e4') + r(9, 18.25, 0.5, 2.25, '#f6f1e4') + r(7.75, 20.25, 1.5, 0.5, '#f6f1e4') + r(4.5, 17, 3, 0.5, '#6e4420') + r(4, 19, 4, 1, d.mug || '#e8574a') + r(4.5, 19, 1, 0.5, '#ffffff', 0.3);
  if (!nobody && !winS && d.steam !== false) s += g('steam', r(5, 15.5, 0.5, 1, '#fff', 0.6) + r(5.5, 14.5, 0.5, 1, '#fff', 0.6) + r(5, 13.5, 0.5, 1, '#fff', 0.5) + r(6.5, 15, 0.5, 1, '#fff', 0.5) + r(7, 13.5, 0.5, 1.5, '#fff', 0.45) + r(6.5, 12, 0.5, 1.5, '#fff', 0.35));
  // desk accessory
  s += accessory(d.acc, nobody);
  // desk lamp for the winner
  if (winS) s += outline([[1, 10, 5, 2]], 0.6) + rr(1, 10, 5, 2, '#ffcf3d') + r(1.5, 10, 4, 0.5, '#fff1b8') + rr(1.5, 11.5, 4, 1, '#ffffff') + r(3, 12, 1, 9.5, '#8a7a3a') + r(3, 12, 0.5, 9.5, '#b0a050') + rr(2, 21, 3, 1, '#5a4a1a');
  // keyboard (two rows of keys) + mouse
  s += outline([[20, 21, 12, 1], [34, 21, 2, 1]], 0.45) + rr(20, 21, 12, 1, '#d8d8e0');
  for (let x = 20.5; x < 31.5; x += 1) s += r(x, 21, 0.5, 0.5, '#a8a8b8') + r(x + 0.5, 21.5, 0.5, 0.5, '#bcbcc8');
  s += rr(34, 21, 2, 1, '#d8d8e0') + r(35, 21, 0.5, 0.5, '#a8a8b8');
  // desk: top with grain, front with bevelled drawers and brass handles
  s += r(0.5, 22, 49, 3, INK, 0.55) + r(1, 22, 48, 3, '#b07a46') + r(1, 22, 48, 0.5, '#d8a470') + r(1, 22.5, 48, 0.5, '#c99460') + r(1, 24.5, 48, 0.5, '#9a6838');
  for (const [x, yy, w] of [[5, 23, 6], [14, 23.5, 4], [26, 23, 7], [39, 23.5, 5], [33.5, 23.5, 2]]) s += r(x, yy, w, 0.5, '#a06c3a');
  s += r(1.5, 25, 47, 11, INK, 0.55) + r(2, 25, 46, 11, '#8b5a2b') + r(2, 25, 46, 1, '#6e4420') + r(2, 35.5, 46, 0.5, '#5e3a1a');
  for (const [x, yy, w] of [[21, 28, 6], [22.5, 30.5, 4], [21.5, 33, 5]]) s += r(x, yy, w, 0.5, '#7f5226');
  for (const x of [5, 31]) s += rr(x, 27, 14, 7, '#7a4e25') + r(x + 0.5, 27, 13, 0.5, '#9a6838') + r(x, 33.5, 14, 0.5, '#5e3a1a') + r(x + 13.5, 27.5, 0.5, 6, '#5e3a1a') + r(x, 27.5, 0.5, 6, '#8f5e30');
  s += r(5.5, 30.25, 13, 0.5, '#5e3a1a') + r(5.5, 30.75, 13, 0.25, '#9a6838');
  const handle = (x: number, yy: number) => rr(x, yy, 3, 1, '#ffcf3d') + r(x + 0.5, yy, 1, 0.5, '#fff1b8') + r(x + 0.5, yy + 0.75, 2, 0.25, '#9a7a1a') + r(x + 0.5, yy + 1, 2, 0.5, '#000', 0.2);
  s += handle(10.5, 28) + handle(10.5, 31.25) + handle(36.5, 29.5);
  return `<svg width="150" height="108" viewBox="0 0 50 36">${s}</svg>`;
}

// ── automatic sliding glass door ─────────────────────────
// Built in layers so the panels can slide and people can walk *behind* the glass:
//   lobby (88×136, behind)  →  people inside  →  two glass panels (44×136 each)  →  steel frame (104×168)
// All on the door's 26×42 unit grid (4px units, half-pixel detail).

/** The elevator lobby seen through the doorway (22×34 units). */
export function doorLobby(night: boolean): string {
  const wall = night ? '#3a3858' : '#dfe3ec';
  const wallD = night ? '#2e2c48' : '#c8cede';
  const floor = night ? '#2a2840' : '#a8b0c0';
  let s = r(0, 0, 22, 34, wall) + r(0, 0, 22, 1, wallD);
  // ceiling light and its pool
  s += rr(5, 0.5, 12, 1, '#fffbe8') + r(4, 1.5, 14, 1, '#fffbe8', night ? 0.25 : 0.35) + r(3, 2.5, 16, 1, '#fffbe8', night ? 0.12 : 0.18);
  // elevator: frame, doors, seam, floor indicator, call button
  // elevator frame and the lit cab behind its doors (the doors themselves are a separate sliding layer)
  s += rr(4.5, 6, 13, 21, '#7a8498') + r(5.5, 7, 11, 20, '#d8c8a8') + r(5.5, 7, 11, 1, '#fffbe8') + r(6, 8, 10, 1, '#fffbe8', 0.4);
  s += r(5.5, 8, 1, 19, '#c0ae8a') + r(15.5, 8, 1, 19, '#c0ae8a') + r(6.5, 16.5, 9, 0.5, '#f0e8d8') + r(6.5, 17, 9, 0.5, '#a8987a') + r(5.5, 24.5, 11, 2.5, '#8a7a5a') + r(5.5, 24.5, 11, 0.5, '#a8987a');
  s += rr(7.5, 3, 7, 2.5, '#1d1b2e') + r(8.5, 3.75, 1, 1, '#ff6a5a') + r(10, 3.75, 0.5, 1, '#ff6a5a') + r(11, 3.75, 1, 0.5, '#ff6a5a') + r(11, 4.25, 0.5, 0.5, '#ff6a5a') + r(13, 3.75, 0.5, 1, '#5cf08a');
  s += rr(18.5, 14, 2, 3.5, '#6e7a90') + rr(19, 14.5, 1, 1, '#ffcf3d') + r(19, 16, 1, 1, '#d8dde8');
  // skirting and tiled floor in perspective
  s += r(0, 26.5, 22, 0.5, wallD) + r(0, 27, 22, 7, floor) + r(0, 27, 22, 0.5, '#000', 0.15);
  for (const [y, o] of [[29, 0.12], [31.5, 0.1]] as [number, number][]) s += r(0, y, 22, 0.5, '#000', o);
  for (const x of [3, 8, 14, 19]) s += r(x, 27.5, 0.5, 6.5, '#000', 0.08);
  s += r(6, 27.5, 10, 0.5, '#ffffff', night ? 0.05 : 0.25); // light reflection
  // a lobby plant in the corner
  s += rr(1, 21, 3, 6, '#3e9e52') + r(1.5, 21.5, 1, 1, '#5cc46b') + rr(1, 24.5, 3, 2.5, '#c0573a');
  return `<svg width="88" height="136" viewBox="0 0 22 34">${s}</svg>`;
}

/** One elevator door leaf (5.5×20 units → 22×80 px). */
export function elevatorDoor(side: 'l' | 'r'): string {
  const meet = side === 'l' ? 5 : 0;
  let s = r(0, 0, 5.5, 20, '#b8c0d0') + r(0, 0, 5.5, 0.5, '#d8dde8') + r(meet, 0, 0.5, 20, '#6e7a90') + r(side === 'l' ? 0 : 5, 0, 0.5, 20, '#d8dde8');
  s += r(1, 2, 0.5, 14, '#ffffff', 0.35) + r(1.5, 2, 0.5, 6, '#ffffff', 0.2) + r(0, 19.5, 5.5, 0.5, '#8a94a8');
  return `<svg width="22" height="80" viewBox="0 0 5.5 20">${s}</svg>`;
}

/** One glass panel (11×34 units). `side` decides where the meeting edge is. */
export function doorPanel(side: 'l' | 'r'): string {
  const rail = '#9aa4b8';
  const meet = side === 'l' ? 10.5 : 0;
  let s = r(0, 0, 11, 34, '#bfe3f0', 0.3) + r(0, 0, 11, 34, '#ffffff', 0.06);
  // rails and stiles
  s += r(0, 0, 11, 1, rail) + r(0, 0, 11, 0.5, '#c8d0dc') + r(0, 33, 11, 1, rail) + r(0, 0, 0.5, 34, rail) + r(10.5, 0, 0.5, 34, rail) + r(meet, 0, 0.5, 34, '#6e7a90');
  // diagonal glare streaks (stepped)
  for (let k = 0; k < 7; k++) s += r(2 + k * 0.5, 4 + k, 1, 1, '#ffffff', 0.4) + r(4.5 + k * 0.5, 4 + k, 0.5, 1, '#ffffff', 0.25);
  s += r(2, 24, 0.5, 4, '#ffffff', 0.25) + r(2.5, 23, 0.5, 1, '#ffffff', 0.2);
  // safety dots band (so nobody walks into the glass)
  for (let x = 1.5; x < 10; x += 1.5) s += r(x, 17, 0.75, 0.75, '#ffffff', 0.85);
  s += r(1, 18.25, 9, 0.25, '#ffffff', 0.4);
  return `<svg width="44" height="136" viewBox="0 0 11 34">${s}</svg>`;
}

/** Steel frame, header with motion sensor, threshold (26×42 units, transparent doorway). */
export function doorFrame(night: boolean): string {
  const st = night ? '#4a5066' : '#7a8498';
  const stL = night ? '#5e6680' : '#9aa4b8';
  const stD = night ? '#363a4e' : '#5a6478';
  let s = '';
  // sides
  s += r(0, 0, 2, 42, st) + r(24, 0, 2, 42, st) + r(0.5, 6, 0.5, 34, stL) + r(1.5, 6, 0.5, 34, stD) + r(24, 6, 0.5, 34, stD) + r(25, 6, 0.5, 34, stL);
  // header + sensor (LED colour is driven by CSS: .door.open .led)
  s += r(0, 0, 26, 6, st) + r(0, 0, 26, 0.5, stL) + r(0, 5.5, 26, 0.5, stD) + r(2, 6, 22, 0.5, '#000', 0.3);
  s += rr(10, 1.5, 6, 3, '#2a3344') + rr(11, 2.25, 3, 1.5, '#1d1b2e') + r(11.5, 2.5, 1, 0.5, '#5a6478') + `<rect class="led" x="14.75" y="2.5" width="0.75" height="0.75"/>`;
  s += r(3, 2.5, 5, 0.5, stD) + r(18, 2.5, 5, 0.5, stD); // header seams
  // threshold track
  s += r(0, 40, 26, 2, '#8a94a8') + r(0, 40, 26, 0.5, '#c8d0dc') + r(2, 40.75, 22, 0.25, '#4a5066') + r(0, 41.5, 26, 0.5, '#000', 0.15);
  return `<svg width="104" height="168" viewBox="0 0 26 42">${s}</svg>`;
}

// ── walking character (four-frame walk cycle) ────────────
export type Carry = 'bag' | 'coffee' | 'none';
export function walker(look: Look, frame: 0 | 1 | 2 | 3, carry: Carry = 'bag'): string {
  const [sk, skD] = SKIN[look.skin % 3];
  const h = look.hair;
  const hD = shade(h, 0.7);
  const sh = look.shirt;
  const shD = shade(sh, 0.78);
  const bob = frame % 2 === 1 ? 0.5 : 0;
  const Y = (n: number) => n + bob;
  // legs per frame: [left leg length, right leg length, left x shift, right x shift]
  const legs: [number, number, number, number][] = [[6, 5, -0.5, 0.5], [5.5, 5.5, 0, 0], [5, 6, 0.5, -0.5], [5.5, 5.5, 0, 0]];
  const [ll, rl, lx, rx] = legs[frame];
  const armSwing = [0, 0.5, 1, 0.5][frame];
  let s = outline([[3, Y(3), 8, 5], [2, Y(8), 10, 7], [3, 15, 3, ll], [8, 15, 3, rl], [2.5, Y(-0.5), 9, 4]], 0.7);
  if (look.style === 1 || look.style === 3) s += rr(1.5, Y(1), 1.5, look.style === 1 ? 9 : 7, h) + rr(11, Y(1), 1.5, look.style === 1 ? 9 : 7, h);
  // legs + shoes
  s += rr(3 + lx, 15, 3, ll, '#2a3344') + rr(8 + rx, 15, 3, rl, '#2a3344') + r(5 + lx, 15, 0.5, ll, '#1d2533') + r(10 + rx, 15, 0.5, rl, '#1d2533');
  s += rr(2.5 + lx, 15 + ll - 0.5, 4, 2, '#1a1a1a') + r(3 + lx, 15 + ll - 0.5, 2, 0.5, '#4a4a5a') + rr(7.5 + rx, 15 + rl - 0.5, 4, 2, '#1a1a1a') + r(8 + rx, 15 + rl - 0.5, 2, 0.5, '#4a4a5a');
  // body
  s += rr(2, Y(8), 10, 7, sh) + r(10, Y(8.5), 2, 6, shD) + r(2.5, Y(8.5), 2, 0.5, shade(sh, 1.12)) + r(2, Y(14), 10, 1, '#000', 0.15);
  if (look.outfit === 0) s += r(5, Y(8), 4, 1, '#fff') + rr(6.25, Y(8.5), 1.5, 1.5, shade(look.mug, 0.6)) + r(6.5, Y(9.5), 1, 3, shade(look.mug, 0.6));
  else if (look.outfit === 1) s += rr(4, Y(7.5), 6, 1.5, shD) + r(5, Y(9), 0.5, 2, '#f6f1e4') + r(8.5, Y(9), 0.5, 2, '#f6f1e4') + rr(4, Y(11.5), 6, 2, shD);
  else s += r(5, Y(8), 4, 7, '#f6f1e4') + r(4.5, Y(8), 0.5, 7, shD) + r(9, Y(8), 0.5, 7, shD) + r(4.25, Y(10), 0.5, 0.5, '#ffcf3d') + r(4.25, Y(12), 0.5, 0.5, '#ffcf3d');
  // near arm swings
  s += rr(0.5, Y(9 + armSwing), 1.5, 5, sh) + rr(0.5, Y(13.5 + armSwing), 1.5, 1.5, sk);
  if (carry === 'bag') s += outline([[12, Y(9), 2.5, 6]], 0.6) + rr(12, Y(9), 2.5, 6, '#5a3b20') + rr(12, Y(9), 2.5, 2, '#7a5230') + r(13, Y(10.5), 0.5, 0.5, '#ffcf3d') + r(11.5, Y(8), 0.5, 1.5, '#5a3b20');
  else if (carry === 'coffee') s += outline([[12, Y(10.5), 2, 3]], 0.6) + rr(12, Y(10.5), 2, 3, '#f6f1e4') + r(12, Y(11.5), 2, 1, '#8b5a2b') + rr(11.75, Y(10), 2.5, 1, '#2a3344') + rr(11, Y(11.5), 1.5, 1.5, sk);
  else s += rr(12, Y(9 + 1 - armSwing), 1.5, 5, shD) + rr(12, Y(13.5 + 1 - armSwing), 1.5, 1.5, skD);
  // head
  s += rr(3, Y(3), 8, 5, sk) + r(10, Y(3.5), 1, 4, skD) + r(5, Y(5), 1, 1.5, '#2b2b2b') + r(8, Y(5), 1, 1.5, '#2b2b2b') + r(5, Y(5), 0.5, 0.5, '#ffffff') + r(8, Y(5), 0.5, 0.5, '#ffffff');
  s += r(6, Y(7), 2, 0.5, '#b0705a') + r(5.5, Y(6.5), 0.5, 0.5, '#b0705a') + r(8, Y(6.5), 0.5, 0.5, '#b0705a') + r(4, Y(6.5), 1, 0.5, '#f0a090', 0.7) + r(9, Y(6.5), 1, 0.5, '#f0a090', 0.7);
  if (look.glasses) s += r(4.5, Y(4.5), 2, 0.5, INK) + r(7.5, Y(4.5), 2, 0.5, INK) + r(6.5, Y(5), 1, 0.5, INK) + r(4.5, Y(4.5), 0.5, 2, INK) + r(9, Y(4.5), 0.5, 2, INK);
  s += rr(2.5, Y(-0.5), 9, 4, h) + r(2.5, Y(1), 1, 5, h) + r(10.5, Y(1), 1, 5, h) + r(3, Y(3), 8, 0.5, h) + r(3.5, Y(3.5), 2, 0.5, h) + r(3, Y(2.5), 8, 0.5, hD) + r(4, Y(0), 3, 0.5, '#ffffff', 0.3);
  if (look.style === 2) s += r(4, Y(-1.5), 1.5, 1, h) + r(6.5, Y(-2), 1.5, 1.5, h) + r(9, Y(-1.5), 1.5, 1, h);
  if (look.style === 4) s += rr(5, Y(-2.5), 4, 2.5, h) + r(5.5, Y(-0.5), 3, 0.5, '#e8574a');
  return `<svg width="56" height="96" viewBox="0 0 14 24" style="overflow:visible">${s}</svg>`;
}

/** Big floor plant beside the door (14×24 grid, half-pixel detail): a leafy bush in a terracotta pot. */
export function plant(): string {
  const GD = '#2f7a3c';
  const G = '#3e9e52';
  const GL = '#5cc46b';
  const GH = '#8ae09a';
  // one leaf = a pointed oval built from stacked rows, lit from the top-left
  const leaf = (cx: number, cy: number, w: number, h: number, tilt: -1 | 0 | 1) => {
    let s = '';
    const rows = Math.round(h * 2);
    for (let i = 0; i < rows; i++) {
      const t = (i + 0.5) / rows;
      const ww = Math.max(0.5, Math.round(w * Math.sin(Math.PI * t) * 2) / 2);
      const x = cx - ww / 2 + tilt * (t - 0.5) * 1.5;
      const y = cy - h / 2 + i * 0.5;
      s += r(x, y, ww, 0.5, i < rows * 0.45 ? GL : G);
      if (ww >= 1.5) s += r(x + ww - 0.5, y, 0.5, 0.5, GD, 0.7);
    }
    s += r(cx - 0.25, cy - h / 2 + 0.5, 0.5, h - 1, GD, 0.45) + r(cx - w / 2 + 0.5 + (tilt < 0 ? 0.5 : 0), cy - h / 2 + 1, 0.5, 0.5, GH);
    return s;
  };
  let s = '';
  // dark mass behind the leaves gives the bush its volume
  s += rr(3, 5, 8, 10, GD) + rr(1.5, 7.5, 11, 5, GD) + rr(2.5, 6, 9, 8, GD) + rr(4.5, 2.5, 5, 4, GD) + r(4, 13.5, 6, 1.5, '#000', 0.15);
  // stems peeking out
  s += r(6.75, 13, 0.5, 5, GD) + r(5.5, 14.5, 0.5, 3.5, GD) + r(8, 15, 0.5, 3, GD);
  // leaves, back row to front row
  s += leaf(4, 6, 3, 4, -1) + leaf(10, 6, 3, 4, 1) + leaf(7, 3, 3, 4.5, 0);
  s += leaf(2.75, 10, 3, 4, -1) + leaf(11.25, 10, 3, 4, 1) + leaf(5.5, 8, 3, 4, -1) + leaf(8.5, 8, 3, 4, 1);
  s += leaf(4.5, 12.5, 3, 3.5, -1) + leaf(9.5, 12.5, 3, 3.5, 1) + leaf(7, 10.5, 3, 4, 0);
  // sparkles of light on the canopy
  s += r(6, 1.5, 0.5, 0.5, GH) + r(3, 4.5, 0.5, 0.5, GH) + r(11, 7.5, 0.5, 0.5, GH);
  // pot: outline, rim, body with bands, soil, floor shadow
  s += rr(2.5, 16.5, 9, 8, INK, 0.75);
  s += rr(3, 17, 8, 1.5, '#d8704e') + r(3.5, 17, 7, 0.5, '#f0957a') + r(3.5, 17.5, 7, 0.5, '#4a2e1a') + r(4.5, 17.5, 1, 0.5, '#6e4420');
  s += r(3.5, 18.5, 7, 5.5, '#c0573a') + r(9, 18.5, 1.5, 5.5, '#a0472e') + r(4, 18.5, 1, 5, '#e0805e', 0.7);
  s += r(3.5, 20, 7, 0.5, '#a0472e') + r(4, 20, 1, 0.5, '#d8704e') + r(3.5, 22, 7, 0.5, '#a0472e', 0.6) + r(5.5, 21, 2, 0.5, '#e0805e', 0.5);
  s += r(4, 23.5, 6, 0.5, '#8a3a22') + r(1.5, 23.75, 11, 0.25, '#000', 0.2);
  return `<svg width="56" height="96" viewBox="0 0 14 24" style="overflow:visible">${s}</svg>`;
}

/** Cork board with pinned notes — wall decoration during play (30×21 grid, half-pixel detail). */
export function corkBoard(): string {
  let s = '';
  // frame with bevel
  s += rr(-0.5, -0.5, 31, 22, INK, 0.7) + r(0, 0, 30, 21, '#6e4a2e') + r(0, 0, 30, 0.5, '#a8703f') + r(0, 0, 0.5, 21, '#8b5a2b') + r(29.5, 0, 0.5, 21, '#4a2e1a') + r(0, 20.5, 30, 0.5, '#4a2e1a');
  s += r(1, 1, 28, 19, '#c99460') + r(1, 1, 28, 0.5, '#8b5a2b', 0.6) + r(1, 1, 0.5, 19, '#8b5a2b', 0.4);
  // cork texture: deterministic speckles in two tones
  let seed = 11;
  for (let i = 0; i < 70; i++) {
    seed = (seed * 9301 + 49297) % 233280;
    const x = 1.5 + ((seed % 54) / 2);
    seed = (seed * 9301 + 49297) % 233280;
    const y = 1.5 + ((seed % 36) / 2);
    s += r(x, y, 0.5, 0.5, i % 3 ? '#b07a46' : '#ddb07c');
  }
  // pinned items: paper with shadow, lines, pin with highlight
  const pin = (x: number, y: number, c: string) => rr(x - 0.5, y - 0.5, 1.5, 1.5, c) + r(x - 0.25, y - 0.25, 0.5, 0.5, '#ffffff', 0.7) + r(x + 0.5, y + 1, 0.5, 0.5, '#000', 0.25);
  const paper = (x: number, y: number, w: number, h: number, c: string, tilt = 0) =>
    r(x + 0.5, y + 0.5, w, h, '#000', 0.18) + r(x, y, w, h, c) + (tilt ? r(x + w - 1, y + h - 1, 1, 1, shade(c, 0.85)) : '') + r(x, y, w, 0.5, '#ffffff', 0.3);
  const lines = (x: number, y: number, ws: number[], c: string) => ws.map((w, i) => r(x, y + i, w, 0.5, c)).join('');
  // sticky note (yellow), to-do list
  s += paper(2.5, 2.5, 7, 6.5, '#fff1b8', 1) + lines(3.5, 4.5, [5, 4, 3], '#8a7a3a') + r(3.5, 4.5, 0.5, 0.5, '#5cc46b') + r(3.5, 5.5, 0.5, 0.5, '#5cc46b') + pin(6, 3, '#e8574a');
  // white memo with schedule
  s += paper(11.5, 3.5, 6.5, 8, '#f6f1e4') + r(12, 4.5, 5.5, 0.5, '#e8574a') + lines(12.5, 6, [4.5, 3.5, 4.5, 2.5], '#7a8aa0') + pin(14.75, 4, '#4f7cd6');
  // blue card: sprint board
  s += paper(19.5, 2.5, 8, 5.5, '#a8e0ff') + r(20, 3.5, 7, 0.5, '#4f7cd6') + rr(20.5, 4.5, 2, 2.5, '#ffffff') + rr(23, 4.5, 2, 2.5, '#ffffff') + rr(25.5, 4.5, 1.5, 2.5, '#ffffff') + r(21, 5, 1, 0.5, '#e8574a') + r(23.5, 5, 1, 0.5, '#ffcf3d') + r(25.75, 5, 1, 0.5, '#5cc46b') + pin(23.5, 3, '#5cc46b');
  // pink note
  s += paper(3.5, 11.5, 6, 6.5, '#ff9ad0', 1) + lines(4.5, 13.5, [4, 3, 3.5], '#b04a80') + pin(6.5, 12, '#ffcf3d');
  // calendar page with a circled day
  s += paper(19, 10.5, 8.5, 8, '#f6f1e4') + r(19, 10.5, 8.5, 1.5, '#e8574a') + r(19.5, 11, 3, 0.5, '#ffffff');
  for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) s += r(20 + col * 1.5, 13 + row * 1.75, 0.5, 0.5, '#7a8aa0');
  s += rr(24, 14, 1.5, 1.5, '#5cc46b', 0.5) + r(24.5, 14.5, 0.5, 0.5, '#2f7a3c') + pin(23.25, 10.75, '#e8574a');
  // small photo
  s += paper(12, 13.5, 4.5, 4.5, '#ffffff') + r(12.5, 14, 3.5, 2.5, '#9fdcf5') + r(12.5, 15.5, 3.5, 1, '#5cc46b') + r(13, 14.5, 0.5, 0.5, '#ffe27a') + pin(14.25, 13.75, '#b06ad6');
  return `<svg width="120" height="84" viewBox="0 0 30 21" style="overflow:visible">${s}</svg>`;
}

/**
 * SK hynix wall sign: wing symbol + "SK hynix" wordmark in hand-built pixel letters,
 * on a white acrylic plaque with standoff screws. 1 unit = 3px.
 */
const GLYPHS: Record<string, string[]> = {
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  h: ['#...', '#...', '###.', '#..#', '#..#', '#..#', '#..#'],
  y: ['....', '....', '#..#', '#..#', '#..#', '.###', '...#', '###.'],
  n: ['....', '....', '###.', '#..#', '#..#', '#..#', '#..#'],
  i: ['#', '.', '#', '#', '#', '#', '#'],
  x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
};
function word(text: string, x0: number, y0: number, color: string): [string, number] {
  let s = '';
  let x = x0;
  for (const ch of text) {
    if (ch === ' ') {
      x += 2;
      continue;
    }
    const g = GLYPHS[ch];
    g.forEach((row, yy) =>
      [...row].forEach((c, xx) => {
        if (c !== '#') return;
        s += r(x + xx + 0.5, y0 + yy + 0.5, 1, 1, '#3a1a10', 0.18) + r(x + xx, y0 + yy, 1, 1, color);
        // bold: thicken vertical strokes by half a unit
        s += r(x + xx + 0.5, y0 + yy, 0.5, 1, color);
      }),
    );
    x += g[0].length + 1;
  }
  return [s, x];
}
export function skLogo(): string {
  const RED = '#ea002c';
  const ORANGE = '#f47725';
  const W = 50;
  const H = 11;
  let s = '';
  // happiness-wings symbol: a big red wing over a smaller orange one
  const ox = 0;
  const oy = 0;
  const wing = (rows: [number, number, number][], c: string, hi: string) =>
    rows.map(([y, x, w]) => r(ox + x + 0.5, oy + y + 0.5, w, 0.5, '#3a1a10', 0.18) + r(ox + x, oy + y, w, 0.5, c)).join('') + rows.slice(1, 3).map(([y, x]) => r(ox + x + 0.5, oy + y, 1, 0.5, hi)).join('');
  // upper wing sweeps up to a point on the right; lower wing tucks underneath, offset right
  s += wing([[0, 7, 1.5], [0.5, 5.5, 3.5], [1, 4, 5], [1.5, 2.5, 6], [2, 1.5, 6.5], [2.5, 1, 6.5], [3, 0.5, 6], [3.5, 0.5, 5], [4, 0.5, 3.5], [4.5, 1, 2]], RED, '#ff5a6e');
  s += wing([[4.5, 8, 1.5], [5, 6.5, 3.5], [5.5, 5, 5], [6, 4, 5.5], [6.5, 3.5, 5.5], [7, 3.5, 4.5], [7.5, 4, 3], [8, 4.5, 1.5]], ORANGE, '#ffa860');
  // wordmark
  const [sk, x1] = word('SK', 11, 1, RED);
  const [hy] = word('hynix', x1 + 1.5, 1, ORANGE);
  s += sk + hy;
  return `<svg width="${W * 3}" height="${H * 3}" viewBox="0 0 ${W} ${H}" style="overflow:visible">${s}</svg>`;
}

export const playIcon = (c = '#0f2a15') => `<svg width="24" height="28" viewBox="0 0 6 7">${r(0, 0, 2, 7, c) + r(2, 1, 2, 5, c) + r(4, 2, 2, 3, c)}</svg>`;

/** Pixel speaker icon for the sound toggle. */
export const speakerIcon = (on: boolean, c = '#f6f1e4') =>
  `<svg width="22" height="18" viewBox="0 0 11 9">${r(0, 3, 2, 3, c) + r(2, 2, 1, 5, c) + r(3, 1, 1, 7, c) + r(4, 0, 1, 9, c) + (on ? r(6, 3, 1, 3, c) + r(8, 1, 1, 7, c) + r(7, 2, 1, 1, c) + r(7, 6, 1, 1, c) : r(6, 2, 1, 1, c) + r(7, 3, 1, 1, c) + r(8, 4, 1, 1, c) + r(9, 5, 1, 1, c) + r(10, 6, 1, 1, c) + r(10, 2, 1, 1, c) + r(9, 3, 1, 1, c) + r(7, 5, 1, 1, c) + r(6, 6, 1, 1, c))}</svg>`;

// ── scene colours per phase ───────────────────────────────
export interface SceneTheme {
  wall: string;
  trim: string;
  top: string;
  floor: string;
  clockBorder: string;
  sub: string;
  night: boolean;
}
export const SCENE: Record<Phase, SceneTheme> = {
  morning: { wall: '#e9dfc7', trim: '#8a6a4a', top: '#d2c5a6', floor: '#c79a6b', clockBorder: '#f6f1e4', sub: '#5a4632', night: false },
  noon: { wall: '#e9dfc7', trim: '#8a6a4a', top: '#d2c5a6', floor: '#c79a6b', clockBorder: '#f6f1e4', sub: '#5a4632', night: false },
  sunset: { wall: '#d9c9a8', trim: '#7a5c40', top: '#c4b28e', floor: '#c79a6b', clockBorder: '#f6f1e4', sub: '#4a3826', night: false },
  night: { wall: '#625a7e', trim: '#3a3050', top: '#544c70', floor: '#7a5a42', clockBorder: '#8a83ad', sub: '#d8d2ee', night: true },
  late: { wall: '#2e2a48', trim: '#1f1b33', top: '#26223e', floor: '#3e3028', clockBorder: '#4a4466', sub: '#a49dc6', night: true },
};
