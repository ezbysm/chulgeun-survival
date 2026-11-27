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

export function win(phase: Phase): string {
  const p = PH[phase];
  const night = !!p.moon;
  let s = '';
  // sky in three bands with dithered seams
  s += r(0, 0, 84, 44, p.frame) + r(2, 2, 80, 40, p.sky[0]) + r(2, 14, 80, 10, p.sky[1]) + r(2, 24, 80, 18, p.sky[2]);
  for (let x = 2; x < 82; x += 2) s += r(x, 13, 1, 1, p.sky[1]) + r(x + 1, 23, 1, 1, p.sky[2]);
  if (p.stars) {
    const tw: string[] = [];
    [[8, 5], [17, 10], [27, 4], [33, 12], [47, 6], [55, 15], [74, 12], [12, 17], [62, 3], [24, 15], [77, 5], [52, 9], [69, 16]].forEach(([x, y], i) => {
      const px = r(x, y, 1, 1, i % 3 == 0 ? '#c9c4ff' : '#ffffff');
      if (i % 4 === 1) tw.push(px);
      else s += px;
    });
    s += g('twinkle', tw.join(''));
  }
  if (p.clouds)
    s += g('drift', r(10, 7, 8, 2, p.cloud!) + r(7, 9, 15, 2, p.cloud!) + r(12, 6, 4, 1, p.cloud!) + r(9, 11, 10, 1, p.cs!)) + g('drift slow', r(50, 11, 6, 2, p.cloud!) + r(47, 13, 12, 2, p.cloud!) + r(52, 10, 3, 1, p.cloud!) + r(48, 15, 9, 1, p.cs!));
  // sun / moon with a halo ring
  s += r(p.ox - 2, p.oy + 2, 10, 2, p.orb, 0.25) + r(p.ox + 1, p.oy - 1, 4, 8, p.orb, 0.25);
  s += r(p.ox, p.oy, 6, 6, p.orb) + r(p.ox - 1, p.oy + 1, 8, 4, p.orb);
  if (p.moon) s += r(p.ox + 2, p.oy, 4, 4, p.sky[0]) + r(p.ox, p.oy + 3, 1, 1, '#d8d2c0');
  if (p.birds) s += g('fly', r(28, 8, 1, 1, '#2a3344') + r(29, 9, 1, 1, '#2a3344') + r(30, 8, 1, 1, '#2a3344') + r(33, 6, 1, 1, '#2a3344') + r(34, 7, 1, 1, '#2a3344') + r(35, 6, 1, 1, '#2a3344'));
  if (night) s += g('plane', r(6, 9, 2, 1, '#8a83ad') + r(8, 9, 1, 1, '#ff6a5a'));
  // skyline
  const [b1, b2, b3] = p.b;
  s += r(2, 26, 11, 16, b1) + r(5, 23, 1, 3, b1) + r(13, 19, 10, 23, b2) + r(15, 17, 4, 2, b2) + r(23, 29, 13, 13, b3) + r(36, 13, 9, 29, b2) + r(40, 9, 1, 4, b2) + r(45, 23, 15, 19, b1) + r(51, 19, 5, 4, b3) + r(50, 18, 7, 1, b3) + r(60, 27, 10, 15, b3) + r(70, 21, 12, 21, b2) + r(73, 19, 6, 2, b2);
  // roof details: water tank, railings, light edge on each tower
  s += r(26, 27, 3, 2, b2) + r(27, 26, 1, 1, b2) + r(62, 26, 1, 1, b1) + r(65, 26, 1, 1, b1) + r(62, 25, 4, 1, b1);
  s += r(13, 19, 1, 23, '#ffffff', 0.08) + r(36, 13, 1, 29, '#ffffff', 0.08) + r(70, 21, 1, 21, '#ffffff', 0.08) + r(45, 23, 1, 19, '#ffffff', 0.06);
  s += g('blink', r(40, 9, 1, 1, p.beacon)) + g('blink late', r(75, 18, 1, 1, p.beacon));
  // lit windows (deterministic)
  let seed = 7;
  [[4, 28, 3, 4], [15, 21, 3, 6], [25, 31, 3, 3], [38, 15, 2, 8], [47, 25, 4, 5], [62, 29, 3, 4], [72, 23, 3, 6]].forEach(([x0, y0, c, rw]) => {
    for (let j = 0; j < rw; j++)
      for (let k = 0; k < c; k++) {
        seed = (seed * 9301 + 49297) % 233280;
        const lit = seed / 233280 < p.lit;
        s += r(x0 + k * 3, y0 + j * 3, 2, 2, lit ? p.litC : p.off);
        if (lit && night) s += r(x0 + k * 3, y0 + j * 3 + 1, 2, 1, '#000', 0.15);
      }
  });
  // street with tiny car lights at night
  s += r(2, 40, 80, 2, p.street);
  if (night) s += g('cars', r(10, 41, 1, 1, '#fff4c2') + r(12, 41, 1, 1, '#fff4c2') + r(50, 41, 1, 1, '#ff6a5a') + r(52, 41, 1, 1, '#ff6a5a'));
  // frame: mullion, transom, glare, sill with shadow
  s += r(41, 2, 2, 40, p.frame) + r(43, 2, 1, 40, '#000', 0.15) + r(2, 21, 80, 1, p.frame, 0.5) + r(3, 3, 2, 8, '#ffffff', 0.35) + r(5, 3, 1, 3, '#ffffff', 0.2) + r(44, 3, 2, 8, '#ffffff', 0.35) + r(46, 3, 1, 3, '#ffffff', 0.2);
  s += r(2, 2, 80, 1, '#000', 0.12) + r(0, 42, 84, 2, p.sill) + r(0, 43, 84, 1, '#000', 0.12);
  return `<div class="win-frame" style="background:${p.fo}"><svg width="336" height="176" viewBox="0 0 84 44">${s}</svg></div>`;
}

// ── desk ──────────────────────────────────────────────────
export type DeskState = 'work' | 'gone' | 'win' | 'away';
export interface DeskLook extends Look {
  state: DeskState;
  tired?: boolean;
  /** mug steam visible */
  steam?: boolean;
  /** standing up (packing) — character raised, bag in hand */
  standing?: boolean;
}

/** Seated character, head-and-torso, on the desk grid (50×36). */
function seated(d: DeskLook, up: number, tired: boolean): string {
  const y = (n: number) => n + up;
  const [sk, skD] = SKIN[d.skin % 3];
  const h = d.hair;
  const hD = shade(h, 0.7);
  const sh = d.shirt;
  const shD = shade(sh, 0.78);
  let s = '';
  // long hair behind shoulders
  if (d.style === 1) s += r(17, y(4), 2, 10, h) + r(31, y(4), 2, 10, h) + r(17, y(13), 2, 1, hD) + r(31, y(13), 2, 1, hD);
  if (d.style === 3) s += r(17, y(3), 2, 8, h) + r(31, y(3), 2, 8, h) + r(17, y(10), 2, 1, hD) + r(31, y(10), 2, 1, hD);
  // torso by outfit
  s += r(18, y(12), 14, 9, sh) + r(30, y(12), 2, 9, shD) + r(18, y(19), 14, 2, '#000', 0.18);
  if (d.outfit === 0) {
    s += r(22, y(12), 6, 2, '#ffffff') + r(22, y(13), 1, 1, '#d8d8e0') + r(27, y(13), 1, 1, '#d8d8e0') + r(24, y(14), 2, 4, '#1d1b2e') + r(24, y(14), 2, 1, '#3d3a56');
  } else if (d.outfit === 1) {
    s += r(20, y(12), 10, 1, shD) + r(19, y(13), 1, 1, shD) + r(30, y(13), 1, 1, shD) + r(23, y(13), 1, 3, '#f6f1e4') + r(26, y(13), 1, 3, '#f6f1e4') + r(21, y(17), 8, 2, shD) + r(21, y(17), 8, 1, '#000', 0.1);
  } else {
    s += r(22, y(12), 6, 9, '#f6f1e4') + r(22, y(12), 6, 1, '#d8d2c0') + r(21, y(12), 1, 9, shD) + r(28, y(12), 1, 9, shD) + r(21, y(15), 1, 1, '#ffcf3d') + r(21, y(18), 1, 1, '#ffcf3d');
  }
  // arms reaching to the keyboard + typing hands (two animated frames)
  s += r(16, y(14), 2, 6, sh) + r(32, y(14), 2, 6, shD) + r(16, y(20), 2, 1, '#000', 0.2) + r(32, y(20), 2, 1, '#000', 0.2);
  if (!d.standing) s += g('ha', r(19, 20, 2, 1, sk) + r(29, 20, 2, 1, sk)) + g('hb', r(19, 19, 2, 1, sk) + r(29, 20, 2, 1, sk));
  else s += r(12, y(13), 4, 7, '#5a3b20') + r(12, y(13), 4, 1, '#7a5230') + r(13, y(12), 2, 1, '#5a3b20') + r(15, y(16), 1, 2, sk); // bag in hand
  // neck + face
  s += r(23, y(11), 4, 1, skD) + r(19, y(5), 12, 6, sk) + r(30, y(5), 1, 6, skD) + r(17, y(7), 1, 2, skD) + r(32, y(7), 1, 2, skD);
  // eyes
  if (tired) s += r(21, y(8), 2, 1, '#2b2b2b') + r(27, y(8), 2, 1, '#2b2b2b') + r(21, y(9), 2, 1, skD) + r(27, y(9), 2, 1, skD);
  else s += r(21, y(7), 2, 2, '#2b2b2b') + r(27, y(7), 2, 2, '#2b2b2b') + r(21, y(7), 1, 1, '#ffffff', 0.85) + r(27, y(7), 1, 1, '#ffffff', 0.85);
  s += r(20, y(9), 2, 1, '#f0a090', 0.7) + r(28, y(9), 2, 1, '#f0a090', 0.7) + r(24, y(10), 2, 1, tired ? '#7a4030' : '#b0705a');
  if (d.glasses) s += r(20, y(6), 4, 1, '#1d1b2e') + r(26, y(6), 4, 1, '#1d1b2e') + r(20, y(9), 4, 1, '#1d1b2e', 0.6) + r(26, y(9), 4, 1, '#1d1b2e', 0.6) + r(20, y(7), 1, 2, '#1d1b2e') + r(23, y(7), 1, 2, '#1d1b2e') + r(26, y(7), 1, 2, '#1d1b2e') + r(29, y(7), 1, 2, '#1d1b2e') + r(24, y(7), 2, 1, '#1d1b2e') + r(22, y(7), 1, 1, '#ffffff', 0.5) + r(28, y(7), 1, 1, '#ffffff', 0.5);
  // hair on top by style
  const hl = r(21, y(2), 4, 1, '#ffffff', 0.3);
  switch (d.style) {
    case 0:
    case 1:
      s += r(19, y(2), 12, 3, h) + r(18, y(3), 1, 6, h) + r(31, y(3), 1, 6, h) + r(19, y(5), 12, 1, h) + r(19, y(4), 12, 1, hD) + hl;
      break;
    case 2:
      s += r(19, y(2), 12, 3, h) + r(19, y(1), 2, 1, h) + r(22, y(0), 2, 2, h) + r(25, y(1), 2, 1, h) + r(28, y(0), 2, 2, h) + r(18, y(3), 1, 4, h) + r(31, y(3), 1, 4, h) + r(19, y(5), 3, 1, h) + r(28, y(5), 3, 1, h) + hl;
      break;
    case 3:
      s += r(18, y(2), 14, 3, h) + r(19, y(1), 12, 1, h) + r(19, y(5), 5, 2, h) + r(26, y(5), 5, 1, h) + r(18, y(4), 14, 1, hD) + hl;
      break;
    default:
      s += r(19, y(2), 12, 3, h) + r(18, y(3), 1, 5, h) + r(31, y(3), 1, 5, h) + r(19, y(5), 12, 1, h) + r(23, y(-1), 4, 3, h) + r(23, y(1), 4, 1, hD) + r(24, y(-1), 2, 1, '#ffffff', 0.25);
  }
  return s;
}

function accessory(acc: number, empty: boolean): string {
  switch (acc) {
    case 1: // photo frame
      return r(10, 16, 5, 6, '#3d2414') + r(11, 17, 3, 4, '#9fdcf5') + r(11, 19, 3, 2, '#5cc46b') + r(12, 17, 1, 1, '#ffe27a') + r(14, 21, 1, 1, '#000', 0.25);
    case 2: // book stack + papers
      return r(9, 20, 7, 2, '#4f7cd6') + r(9, 20, 7, 1, '#6f98ea') + r(10, 18, 6, 2, '#e8574a') + r(10, 18, 6, 1, '#f07a6e') + r(9, 16, 7, 2, '#5cc46b') + r(9, 16, 7, 1, '#7ad888') + r(15, 17, 1, 1, '#f6f1e4') + r(15, 19, 1, 1, '#f6f1e4') + r(15, 21, 1, 1, '#f6f1e4');
    case 3: // rubber duck (debugging partner)
      return r(10, 19, 5, 3, '#ffcf3d') + r(10, 21, 5, 1, '#e0a820') + r(12, 16, 3, 3, '#ffcf3d') + r(15, 17, 1, 1, '#f08a3c') + r(13, 17, 1, 1, empty ? '#7a6a2a' : '#1d1b2e') + r(10, 19, 1, 1, '#fff1b8');
    default: // potted plant
      return r(10, 19, 5, 3, '#c0573a') + r(10, 19, 5, 1, '#d8704e') + r(14, 20, 1, 2, '#a0472e') + r(10, 15, 1, 4, '#5cc46b') + r(12, 13, 1, 6, '#3e9e52') + r(11, 14, 1, 2, '#5cc46b') + r(13, 15, 1, 2, '#5cc46b') + r(14, 16, 1, 3, '#3e9e52') + r(12, 12, 1, 1, '#7ad888') + r(9, 16, 1, 1, '#7ad888');
  }
}

export function deskSvg(d: DeskLook): string {
  const st = d.state;
  const gone = st === 'gone';
  const away = st === 'away';
  const winS = st === 'win';
  const nobody = gone || away;
  const tired = winS || !!d.tired;
  let s = '';
  // lamp light cone for the last one standing (behind everything)
  if (winS) s += r(0, 12, 7, 10, '#fff1b8', 0.16) + r(1, 14, 5, 8, '#fff1b8', 0.14);
  // chair
  if (gone) {
    s += r(9, 13, 1, 11, '#2a2840') + r(28, 13, 1, 11, '#2a2840') + r(10, 12, 18, 13, '#3d3a56') + r(11, 13, 16, 1, '#5a5680') + r(26, 12, 2, 13, '#2f2c46');
    s += r(12, 15, 7, 5, d.shirt, 0.85) + r(11, 16, 1, 6, d.shirt, 0.85) + r(12, 15, 7, 1, '#ffffff', 0.15) + r(17, 16, 2, 4, '#000', 0.15);
  } else if (away) {
    s += r(17, 12, 1, 10, '#2a2840') + r(32, 12, 1, 10, '#2a2840') + r(18, 11, 14, 11, '#3d3a56') + r(19, 12, 12, 1, '#5a5680') + r(30, 11, 2, 11, '#2f2c46');
    s += r(19, 13, 11, 2, d.shirt, 0.6); // cardigan over the backrest
  } else {
    s += r(15, 10, 1, 12, '#2a2840') + r(34, 10, 1, 12, '#2a2840') + r(16, 9, 18, 14, '#3d3a56') + r(17, 10, 16, 1, '#5a5680') + r(16, 9, 1, 14, '#2f2c46');
    s += seated(d, d.standing ? -2 : 0, tired);
  }
  // monitor
  s += r(33, 8, 15, 12, '#2a3344') + r(33, 8, 15, 1, '#3e4a60') + r(47, 9, 1, 11, '#1d2533');
  if (gone) {
    s += r(34, 9, 13, 9, '#1f2533') + r(35, 10, 2, 1, '#ffffff', 0.08) + r(36, 11, 2, 1, '#ffffff', 0.06) + r(43, 10, 3, 3, '#ffcf3d') + r(43, 12, 3, 1, '#e0a820');
  } else if (away) {
    s += r(34, 9, 13, 9, '#141a3a') + r(36, 11, 1, 1, '#ffffff', 0.6) + r(44, 10, 1, 1, '#c9c4ff') + r(40, 16, 1, 1, '#ffffff', 0.5) + g('saver', r(38, 12, 3, 2, '#5cf08a') + r(39, 12, 1, 1, '#a8f0b4'));
  } else {
    s += r(34, 9, 13, 9, '#2f6f9a') + r(34, 9, 2, 9, '#24577a');
    s += r(37, 10, 3, 1, '#ff7ab0') + r(41, 10, 4, 1, '#e8fbff') + r(38, 12, 2, 1, '#ffcf3d') + r(41, 12, 4, 1, '#9fdcf5') + r(38, 14, 6, 1, '#5cf08a') + r(37, 16, 3, 1, '#e8fbff') + r(41, 16, 2, 1, '#b06ad6');
    s += g('blink cursor', r(44, 16, 1, 1, '#ffffff')) + r(34, 9, 13, 1, '#fff', 0.25) + r(34, 17, 13, 1, '#000', 0.12);
    if (d.acc % 2 === 0) s += r(46, 8, 2, 2, '#ff9ad0') + r(46, 9, 2, 1, '#e07ab0');
  }
  // monitor stand + mug with handle and coffee
  s += r(39, 20, 3, 2, '#2a3344') + r(37, 21, 7, 1, '#2a3344') + r(37, 21, 7, 1, '#ffffff', 0.06);
  s += r(4, 17, 4, 5, '#f6f1e4') + r(7, 17, 1, 5, '#d8d2c0') + r(8, 18, 2, 1, '#f6f1e4') + r(9, 18, 1, 3, '#f6f1e4') + r(8, 20, 2, 1, '#f6f1e4') + r(5, 17, 2, 1, '#6e4420') + r(4, 19, 4, 1, d.mug || '#e8574a');
  if (!nobody && !winS && d.steam !== false) s += g('steam', r(5, 14, 1, 2, '#fff', 0.6) + r(6, 12, 1, 2, '#fff', 0.6) + r(5, 11, 1, 1, '#fff', 0.35));
  // desk accessory
  s += accessory(d.acc, nobody);
  // desk lamp for the winner
  if (winS) s += r(1, 10, 5, 2, '#ffcf3d') + r(1, 10, 5, 1, '#fff1b8') + r(2, 12, 3, 1, '#ffffff') + r(3, 12, 1, 10, '#8a7a3a') + r(2, 21, 3, 1, '#5a4a1a');
  // keyboard (with key pixels) + mouse
  s += r(20, 21, 12, 1, '#d8d8e0');
  for (let x = 21; x < 31; x += 2) s += r(x, 21, 1, 1, '#a8a8b8');
  s += r(34, 21, 2, 1, '#d8d8e0') + r(35, 21, 1, 1, '#a8a8b8');
  // desk: top with grain, front with bevelled drawers
  s += r(1, 22, 48, 3, '#b07a46') + r(1, 22, 48, 1, '#c99460') + r(6, 23, 4, 1, '#a06c3a') + r(26, 24, 5, 1, '#a06c3a') + r(40, 23, 3, 1, '#a06c3a');
  s += r(2, 25, 46, 11, '#8b5a2b') + r(2, 25, 46, 1, '#6e4420') + r(21, 28, 6, 1, '#7f5226') + r(23, 32, 5, 1, '#7f5226') + r(2, 35, 46, 1, '#5e3a1a');
  for (const x of [5, 31]) s += r(x, 27, 14, 7, '#7a4e25') + r(x, 27, 14, 1, '#8f5e30') + r(x, 33, 14, 1, '#5e3a1a') + r(x + 13, 27, 1, 7, '#5e3a1a');
  s += r(5, 30, 14, 1, '#6e4420') + r(11, 28, 2, 1, '#ffcf3d') + r(11, 31, 2, 1, '#ffcf3d') + r(11, 29, 2, 1, '#9a7a1a') + r(11, 32, 2, 1, '#9a7a1a') + r(37, 30, 2, 1, '#ffcf3d') + r(37, 31, 2, 1, '#9a7a1a');
  return `<svg width="150" height="108" viewBox="0 0 50 36">${s}</svg>`;
}

// ── door ──────────────────────────────────────────────────
export function door(night: boolean, open: boolean): string {
  if (open)
    return `<svg width="104" height="168" viewBox="0 0 26 42">${r(0, 0, 26, 42, '#1d1b2e') + r(0, 0, 26, 2, '#6e4a2e') + r(0, 0, 2, 42, '#6e4a2e') + r(24, 0, 2, 42, '#6e4a2e') + r(10, 4, 14, 38, '#2b2840') + r(14, 8, 6, 34, '#45406a', 0.5) + r(10, 30, 14, 12, '#f29a6b', 0.35) + r(3, 2, 6, 40, '#a8703f') + r(8, 2, 1, 40, '#7a4e25') + r(4, 5, 4, 12, '#8b5a2b') + r(4, 22, 4, 16, '#8b5a2b') + r(4, 5, 4, 1, '#c08a50') + r(4, 22, 4, 1, '#c08a50')}</svg>`;
  const c = night ? ['#2a1e14', '#4a3424', '#3a281a', '#0f0e24', '#8a7a3a', '#5a4030'] : ['#6e4a2e', '#a8703f', '#8b5a2b', '#9fdcf5', '#ffcf3d', '#c08a50'];
  return `<svg width="104" height="168" viewBox="0 0 26 42">${
    r(0, 0, 26, 42, c[0]) + r(2, 2, 22, 40, c[1]) + r(2, 2, 22, 1, c[5]) + r(23, 2, 1, 40, c[0]) +
    r(4, 4, 18, 14, c[2]) + r(6, 6, 14, 8, c[3]) + r(7, 7, 2, 4, '#ffffff', night ? 0.08 : 0.4) + r(10, 7, 1, 2, '#ffffff', night ? 0.05 : 0.3) + r(6, 13, 14, 1, '#000', 0.2) +
    r(4, 22, 18, 17, c[2]) + r(4, 22, 18, 1, c[5]) + r(5, 23, 16, 15, '#000', 0.06) +
    r(19, 20, 3, 2, c[4]) + r(19, 21, 3, 1, '#000', 0.25) + r(18, 23, 1, 2, c[4], 0.6) +
    r(2, 38, 22, 4, night ? '#3a3456' : '#b8b0a0') + r(2, 38, 22, 1, '#ffffff', 0.15)
  }</svg>`;
}

// ── walking character (two-frame walk cycle) ─────────────
export type Carry = 'bag' | 'coffee' | 'none';
export function walker(look: Look, frame: 0 | 1, carry: Carry = 'bag'): string {
  const [sk, skD] = SKIN[look.skin % 3];
  const h = look.hair;
  const sh = look.shirt;
  const shD = shade(sh, 0.78);
  let s = '';
  if (look.style === 1 || look.style === 3) s += r(2, 1, 1, look.style === 1 ? 9 : 7, h) + r(11, 1, 1, look.style === 1 ? 9 : 7, h);
  // legs (alternate)
  s += frame === 0
    ? r(3, 15, 3, 6, '#2a3344') + r(8, 15, 3, 5, '#2a3344') + r(2, 21, 4, 2, '#1a1a1a') + r(8, 20, 4, 2, '#1a1a1a') + r(5, 15, 1, 6, '#1d2533')
    : r(3, 15, 3, 5, '#2a3344') + r(8, 15, 3, 6, '#2a3344') + r(2, 20, 4, 2, '#1a1a1a') + r(8, 21, 4, 2, '#1a1a1a') + r(10, 15, 1, 6, '#1d2533');
  // body
  s += r(2, 8, 10, 7, sh) + r(10, 8, 2, 7, shD) + r(2, 14, 10, 1, '#000', 0.15);
  if (look.outfit === 0) s += r(5, 8, 4, 1, '#fff') + r(6, 9, 2, 3, '#1d1b2e');
  else if (look.outfit === 1) s += r(4, 8, 6, 1, shD) + r(5, 9, 1, 2, '#f6f1e4') + r(8, 9, 1, 2, '#f6f1e4');
  else s += r(5, 8, 4, 7, '#f6f1e4') + r(4, 8, 1, 7, shD) + r(9, 8, 1, 7, shD);
  // arms swing
  const armY = frame === 0 ? 9 : 10;
  s += r(1, armY, 1, 5, sh) + r(1, armY + 5, 1, 1, sk);
  if (carry === 'bag') s += r(12, 9, 2, 6, '#5a3b20') + r(12, 9, 2, 1, '#7a5230') + r(11, 8, 1, 2, '#5a3b20');
  else if (carry === 'coffee') s += r(12, armY + 2, 2, 3, '#f6f1e4') + r(12, armY + 3, 2, 1, '#8b5a2b') + r(12, armY + 1, 2, 1, '#2a3344') + r(11, armY + 3, 1, 1, sk);
  else s += r(12, armY, 1, 5, shD) + r(12, armY + 5, 1, 1, sk);
  // head
  s += r(3, 3, 8, 5, sk) + r(10, 3, 1, 5, skD) + r(5, 5, 1, 1, '#2b2b2b') + r(8, 5, 1, 1, '#2b2b2b') + r(6, 7, 2, 1, '#b0705a') + r(4, 6, 1, 1, '#f0a090', 0.6) + r(9, 6, 1, 1, '#f0a090', 0.6);
  if (look.glasses) s += r(4, 4, 3, 1, '#1d1b2e') + r(7, 4, 3, 1, '#1d1b2e') + r(4, 5, 1, 1, '#1d1b2e', 0.6) + r(9, 5, 1, 1, '#1d1b2e', 0.6);
  s += r(3, 0, 8, 3, h) + r(2, 1, 1, 5, h) + r(11, 1, 1, 5, h) + r(3, 3, 8, 1, h) + r(4, 0, 3, 1, '#ffffff', 0.25);
  if (look.style === 2) s += r(4, -1, 2, 1, h) + r(8, -1, 2, 1, h);
  if (look.style === 4) s += r(5, -2, 4, 2, h);
  return `<svg width="56" height="96" viewBox="0 0 14 24" style="overflow:visible">${s}</svg>`;
}

export const plant = () =>
  `<svg width="56" height="96" viewBox="0 0 14 24">${r(3, 18, 8, 6, '#c0573a') + r(3, 18, 8, 1, '#d8704e') + r(9, 19, 2, 5, '#a0472e') + r(3, 23, 8, 1, '#8a3a22') + r(6, 6, 2, 12, '#3e9e52') + r(2, 4, 4, 4, '#5cc46b') + r(2, 4, 2, 1, '#7ad888') + r(8, 2, 4, 5, '#5cc46b') + r(10, 2, 2, 1, '#7ad888') + r(1, 9, 5, 3, '#3e9e52') + r(8, 10, 5, 3, '#3e9e52') + r(5, 0, 3, 4, '#5cc46b') + r(6, 0, 1, 1, '#7ad888') + r(11, 6, 1, 1, '#2f7a3c') + r(3, 7, 1, 1, '#2f7a3c')}</svg>`;

/** Cork board with pinned notes — wall decoration during play. */
export const corkBoard = () =>
  `<svg width="120" height="84" viewBox="0 0 30 21">${
    r(0, 0, 30, 21, '#6e4a2e') + r(1, 1, 28, 19, '#c99460') + r(1, 1, 28, 1, '#a8703f') +
    [[3, 4], [9, 6], [17, 3], [24, 7], [6, 13], [14, 14], [22, 13]].map(([x, y]) => r(x, y, 1, 1, '#a8703f')).join('') +
    r(3, 3, 7, 6, '#fff1b8') + r(4, 5, 5, 1, '#8a7a3a') + r(4, 7, 3, 1, '#8a7a3a') + r(6, 3, 1, 1, '#e8574a') +
    r(12, 4, 6, 7, '#f6f1e4') + r(13, 6, 4, 1, '#7a8aa0') + r(13, 8, 4, 1, '#7a8aa0') + r(13, 9, 2, 1, '#7a8aa0') + r(14, 4, 1, 1, '#4f7cd6') +
    r(20, 3, 7, 5, '#a8e0ff') + r(21, 5, 5, 1, '#4f7cd6') + r(23, 3, 1, 1, '#5cc46b') +
    r(4, 12, 6, 6, '#ff9ad0') + r(5, 14, 4, 1, '#b04a80') + r(5, 16, 3, 1, '#b04a80') + r(7, 12, 1, 1, '#ffcf3d') +
    r(19, 11, 8, 7, '#f6f1e4') + r(20, 12, 6, 1, '#e8574a') + r(20, 14, 2, 2, '#5cc46b') + r(23, 14, 3, 1, '#7a8aa0') + r(23, 16, 2, 1, '#7a8aa0') + r(22, 11, 1, 1, '#e8574a') +
    r(1, 19, 28, 1, '#000', 0.12)
  }</svg>`;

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
