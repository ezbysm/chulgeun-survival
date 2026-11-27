/**
 * Pixel-art renderers ported from docs/mockup/screens.html (win(), desk(), door()).
 * Everything is SVG with shape-rendering: crispEdges, drawn on a small grid and scaled up.
 */
import type { Phase } from '../game/time';

export const r = (x: number, y: number, w: number, h: number, f: string, o?: number) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${o != null ? ` fill-opacity="${o}"` : ''}/>`;

export const HAIR = ['#2b1d14', '#6b3b1f', '#1a1a1a', '#3d2414', '#8a4b25'];
export const SHIRT = ['#4f7cd6', '#e8574a', '#5cc46b', '#b06ad6', '#ffcf3d', '#4fc4c0', '#f08a3c', '#e86aa8', '#7a8aa0', '#2f9e8a'];

export interface Look {
  hair: string;
  shirt: string;
  mug: string;
}
export const lookFor = (i: number): Look => ({ hair: HAIR[i % 5], shirt: SHIRT[(i * 3) % 10], mug: SHIRT[(i * 7 + 2) % 10] });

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
  morning: { sky: ['#9fdcf5', '#b8e6f7', '#d6f0f2'], orb: '#ffe27a', ox: 66, oy: 18, clouds: 1, cloud: '#ffffff', cs: '#d6eef8', b: ['#6d8bb8', '#5c7aa8', '#7f9cc6'], lit: 0.08, litC: '#fff4c2', off: '#3e5580', street: '#8a96a8', beacon: '#e8574a', frame: '#f6f1e4', sill: '#d8ccb0', fo: '#8a6a4a' },
  noon: { sky: ['#5cbcf0', '#78caf3', '#9dd8f5'], orb: '#fff1a8', ox: 30, oy: 5, clouds: 1, cloud: '#ffffff', cs: '#cde8f7', b: ['#7f9cc6', '#6d8bb8', '#90abd2'], lit: 0.03, litC: '#fff4c2', off: '#4a6491', street: '#9aa6b8', beacon: '#e8574a', frame: '#f6f1e4', sill: '#d8ccb0', fo: '#8a6a4a' },
  sunset: { sky: ['#5a3f8a', '#b0568a', '#f29a6b'], orb: '#ffd27a', ox: 60, oy: 24, clouds: 1, cloud: '#f7b48a', cs: '#c76a7a', b: ['#2f2a52', '#26224a', '#3a3466'], lit: 0.4, litC: '#ffe27a', off: '#1d1a38', street: '#3a3050', beacon: '#ff6a5a', frame: '#f6f1e4', sill: '#c8b794', fo: '#7a5c40' },
  night: { sky: ['#1a1840', '#22205a', '#2c2a6a'], orb: '#f6f1e4', ox: 64, oy: 5, moon: 1, stars: 1, b: ['#1d1a38', '#181530', '#221e40'], lit: 0.55, litC: '#ffe27a', off: '#141128', street: '#2a2440', beacon: '#ff6a5a', frame: '#d8ccb0', sill: '#a8987a', fo: '#4a3a2a' },
  late: { sky: ['#0b0a1e', '#0f0e26', '#14122e'], orb: '#f6f1e4', ox: 22, oy: 4, moon: 1, stars: 1, b: ['#13112a', '#0f0d22', '#171432'], lit: 0.12, litC: '#ffd27a', off: '#0b0a1c', street: '#1a1630', beacon: '#ff6a5a', frame: '#4a4466', sill: '#3a3456', fo: '#1f1b33' },
};

export function win(phase: Phase): string {
  const p = PH[phase];
  let s = '';
  s += r(0, 0, 84, 44, p.frame) + r(2, 2, 80, 40, p.sky[0]) + r(2, 14, 80, 10, p.sky[1]) + r(2, 24, 80, 18, p.sky[2]);
  if (p.stars)
    [[8, 5], [17, 10], [27, 4], [33, 12], [47, 6], [55, 15], [74, 12], [12, 17], [62, 3], [24, 15], [77, 5]].forEach(
      ([x, y], i) => (s += r(x, y, 1, 1, i % 3 == 0 ? '#c9c4ff' : '#ffffff')),
    );
  if (p.clouds)
    s += r(10, 7, 8, 2, p.cloud!) + r(7, 9, 15, 2, p.cloud!) + r(9, 11, 10, 1, p.cs!) + r(50, 11, 6, 2, p.cloud!) + r(47, 13, 12, 2, p.cloud!) + r(48, 15, 9, 1, p.cs!);
  s += r(p.ox, p.oy, 6, 6, p.orb) + r(p.ox - 1, p.oy + 1, 8, 4, p.orb);
  if (p.moon) s += r(p.ox + 2, p.oy, 4, 4, p.sky[0]);
  const [b1, b2, b3] = p.b;
  s += r(2, 26, 11, 16, b1) + r(5, 23, 1, 3, b1) + r(13, 19, 10, 23, b2) + r(15, 17, 4, 2, b2) + r(23, 29, 13, 13, b3) + r(36, 13, 9, 29, b2) + r(40, 9, 1, 4, b2) + r(40, 9, 1, 1, p.beacon) + r(45, 23, 15, 19, b1) + r(51, 19, 5, 4, b3) + r(50, 18, 7, 1, b3) + r(60, 27, 10, 15, b3) + r(70, 21, 12, 21, b2) + r(73, 19, 6, 2, b2);
  let seed = 7;
  [[4, 28, 3, 4], [15, 21, 3, 6], [25, 31, 3, 3], [38, 15, 2, 8], [47, 25, 4, 5], [62, 29, 3, 4], [72, 23, 3, 6]].forEach(([x0, y0, c, rw]) => {
    for (let j = 0; j < rw; j++)
      for (let k = 0; k < c; k++) {
        seed = (seed * 9301 + 49297) % 233280;
        s += r(x0 + k * 3, y0 + j * 3, 2, 2, seed / 233280 < p.lit ? p.litC : p.off);
      }
  });
  s += r(2, 40, 80, 2, p.street) + r(41, 2, 2, 40, p.frame) + r(2, 21, 80, 1, p.frame, 0.5) + r(3, 3, 2, 8, '#ffffff', 0.35) + r(44, 3, 2, 8, '#ffffff', 0.35) + r(0, 42, 84, 2, p.sill);
  return `<div class="win-frame" style="background:${p.fo}"><svg width="336" height="176" viewBox="0 0 84 44">${s}</svg></div>`;
}

// ── desk ──────────────────────────────────────────────────
export type DeskState = 'work' | 'gone' | 'win';
export interface DeskLook extends Look {
  state: DeskState;
  tired?: boolean;
  /** mug steam visible */
  steam?: boolean;
  /** standing up (packing) — chair pulled slightly, character raised */
  standing?: boolean;
}

export function deskSvg(d: DeskLook): string {
  const st = d.state;
  const empty = st === 'gone';
  const winS = st === 'win';
  const tired = winS || !!d.tired;
  const up = d.standing ? -2 : 0;
  let s = '';
  if (!empty) {
    // chair
    s += r(15, 10, 1, 12, '#2a2840') + r(34, 10, 1, 12, '#2a2840') + r(16, 9, 18, 14, '#3d3a56') + r(17, 10, 16, 1, '#5a5680');
    // character (shifted up when standing)
    const y = (n: number) => n + up;
    s += r(19, y(2), 12, 3, d.hair) + r(18, y(3), 1, 6, d.hair) + r(31, y(3), 1, 6, d.hair) + r(21, y(2), 4, 1, '#ffffff', 0.3) + r(19, y(5), 12, 6, '#f2c9a0') + r(19, y(5), 12, 1, d.hair) + r(17, y(7), 1, 2, '#e0b088') + r(32, y(7), 1, 2, '#e0b088') + r(21, y(7), 2, tired ? 1 : 2, '#2b2b2b') + r(27, y(7), 2, tired ? 1 : 2, '#2b2b2b') + r(20, y(9), 2, 1, '#f0a090', 0.7) + r(28, y(9), 2, 1, '#f0a090', 0.7) + r(24, y(10), 2, 1, tired ? '#7a4030' : '#b0705a') + r(23, y(11), 4, 1, '#e0b088') + r(18, y(12), 14, 9, d.shirt) + r(22, y(12), 6, 2, '#ffffff') + r(24, y(14), 2, 3, '#1d1b2e') + r(18, y(19), 14, 2, '#000000', 0.18) + r(16, y(14), 2, 7, d.shirt) + r(32, y(14), 2, 7, d.shirt) + r(16, y(20), 2, 1, '#000', 0.2) + r(32, y(20), 2, 1, '#000', 0.2);
    if (d.standing) s += r(12, y(13), 4, 6, '#5a3b20') + r(13, y(12), 2, 1, '#5a3b20'); // bag in hand
  } else {
    // chair pushed out, jacket on it
    s += r(9, 13, 1, 11, '#2a2840') + r(28, 13, 1, 11, '#2a2840') + r(10, 12, 18, 13, '#3d3a56') + r(11, 13, 16, 1, '#5a5680') + r(12, 15, 7, 5, d.shirt, 0.85) + r(11, 16, 1, 6, d.shirt, 0.85);
  }
  // monitor
  s += r(33, 8, 15, 12, '#2a3344') + r(33, 8, 15, 1, '#3e4a60') + r(34, 9, 13, 9, empty ? '#1f2533' : '#2f6f9a');
  if (!empty) s += r(35, 10, 5, 1, '#e8fbff') + r(36, 12, 7, 1, '#ffcf3d') + r(36, 14, 4, 1, '#e8fbff') + r(35, 16, 8, 1, '#5cf08a') + r(34, 9, 13, 1, '#fff', 0.25);
  else s += r(43, 10, 3, 3, '#ffcf3d');
  // stand, mug
  s += r(39, 20, 3, 2, '#2a3344') + r(37, 21, 7, 1, '#2a3344') + r(4, 17, 4, 5, '#f6f1e4') + r(8, 18, 1, 3, '#f6f1e4') + r(5, 17, 2, 1, '#6e4420') + r(4, 19, 4, 1, d.mug || '#e8574a');
  if (!empty && !winS && d.steam !== false) s += `<g class="steam">${r(5, 14, 1, 2, '#fff', 0.6) + r(6, 12, 1, 2, '#fff', 0.6)}</g>`;
  // plant
  s += r(10, 19, 5, 3, '#c0573a') + r(10, 19, 5, 1, '#d8704e') + r(10, 15, 1, 4, '#5cc46b') + r(12, 13, 1, 6, '#3e9e52') + r(11, 14, 1, 2, '#5cc46b') + r(13, 15, 1, 2, '#5cc46b') + r(14, 16, 1, 3, '#3e9e52');
  // desk lamp for the winner
  if (winS) s += r(1, 10, 5, 2, '#ffcf3d') + r(2, 12, 3, 1, '#fff1b8') + r(3, 12, 1, 10, '#8a7a3a');
  // keyboard + desk
  s += r(20, 21, 12, 1, '#d8d8e0') + r(34, 21, 2, 1, '#d8d8e0') + r(1, 22, 48, 3, '#b07a46') + r(1, 22, 48, 1, '#c99460') + r(2, 25, 46, 11, '#8b5a2b') + r(2, 25, 46, 1, '#6e4420') + r(5, 27, 14, 7, '#7a4e25') + r(5, 30, 14, 1, '#6e4420') + r(11, 28, 2, 1, '#ffcf3d') + r(11, 32, 2, 1, '#ffcf3d') + r(31, 27, 14, 7, '#7a4e25') + r(37, 30, 2, 1, '#ffcf3d');
  return `<svg width="150" height="108" viewBox="0 0 50 36">${s}</svg>`;
}

// ── door ──────────────────────────────────────────────────
export function door(night: boolean, open: boolean): string {
  if (open)
    return `<svg width="104" height="168" viewBox="0 0 26 42">${r(0, 0, 26, 42, '#1d1b2e') + r(0, 0, 26, 2, '#6e4a2e') + r(0, 0, 2, 42, '#6e4a2e') + r(24, 0, 2, 42, '#6e4a2e') + r(3, 2, 6, 40, '#a8703f') + r(4, 5, 4, 12, '#8b5a2b') + r(4, 22, 4, 16, '#8b5a2b') + r(10, 30, 14, 12, '#f29a6b', 0.35)}</svg>`;
  const c = night ? ['#2a1e14', '#4a3424', '#3a281a', '#0f0e24', '#8a7a3a'] : ['#6e4a2e', '#a8703f', '#8b5a2b', '#9fdcf5', '#ffcf3d'];
  return `<svg width="104" height="168" viewBox="0 0 26 42">${r(0, 0, 26, 42, c[0]) + r(2, 2, 22, 40, c[1]) + r(4, 4, 18, 14, c[2]) + r(6, 6, 14, 8, c[3]) + r(4, 22, 18, 17, c[2]) + r(19, 20, 3, 2, c[4])}</svg>`;
}

// ── walking character (two-frame walk cycle) ─────────────
export function walker(look: Look, frame: 0 | 1): string {
  const legs = frame === 0 ? r(3, 15, 3, 6, '#2a3344') + r(8, 15, 3, 5, '#2a3344') + r(2, 21, 4, 2, '#1a1a1a') + r(8, 20, 4, 2, '#1a1a1a') : r(3, 15, 3, 5, '#2a3344') + r(8, 15, 3, 6, '#2a3344') + r(2, 20, 4, 2, '#1a1a1a') + r(8, 21, 4, 2, '#1a1a1a');
  return `<svg width="56" height="96" viewBox="0 0 14 24">${r(3, 0, 8, 3, look.hair) + r(2, 1, 1, 6, look.hair) + r(11, 1, 1, 6, look.hair) + r(3, 3, 8, 5, '#f2c9a0') + r(3, 3, 8, 1, look.hair) + r(5, 5, 1, 1, '#2b2b2b') + r(8, 5, 1, 1, '#2b2b2b') + r(6, 7, 2, 1, '#b0705a') + r(2, 8, 10, 7, look.shirt) + r(5, 8, 4, 1, '#fff') + r(12, 9, 2, 6, '#5a3b20') + r(11, 8, 1, 2, '#5a3b20') + r(1, 9, 1, 5, look.shirt) + legs}</svg>`;
}

export const plant = () =>
  `<svg width="56" height="96" viewBox="0 0 14 24">${r(3, 18, 8, 6, '#c0573a') + r(3, 18, 8, 1, '#d8704e') + r(6, 6, 2, 12, '#3e9e52') + r(2, 4, 4, 4, '#5cc46b') + r(8, 2, 4, 5, '#5cc46b') + r(1, 9, 5, 3, '#3e9e52') + r(8, 10, 5, 3, '#3e9e52') + r(5, 0, 3, 4, '#5cc46b')}</svg>`;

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
