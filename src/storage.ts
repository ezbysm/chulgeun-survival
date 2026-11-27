import type { Flavor } from './game/events';

export interface Settings {
  names: string[];
  flavor: Flavor;
  speed: 1 | 2 | 4;
  sound: boolean;
}
const KEY = 'chulgeun-survival:v1';
export const SAMPLE_NAMES = ['민준', '서연', '도윤', '하은', '지호', '수아', '현우', '지민', '예준', '채원', '시우', '유나', '준서', '소율', '건우', '다은', '우진', '서윤', '태윤', '하린'];
const DEFAULTS: Settings = { names: SAMPLE_NAMES.slice(), flavor: 'spicy', speed: 2, sound: true };

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS, names: DEFAULTS.names.slice() };
    const s = JSON.parse(raw) as Partial<Settings>;
    return {
      names: Array.isArray(s.names) ? s.names.filter((n) => typeof n === 'string' && n.trim()).slice(0, 30) : DEFAULTS.names.slice(),
      flavor: s.flavor === 'mild' || s.flavor === 'spicy' || s.flavor === 'rtl' ? s.flavor : DEFAULTS.flavor,
      speed: s.speed === 1 || s.speed === 2 || s.speed === 4 ? s.speed : DEFAULTS.speed,
      sound: typeof s.sound === 'boolean' ? s.sound : DEFAULTS.sound,
    };
  } catch {
    return { ...DEFAULTS, names: DEFAULTS.names.slice() };
  }
}
export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode etc. — settings just won't persist */
  }
}
