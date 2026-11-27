export const START = 9 * 60; // 09:00
export const OFF_WORK = 18 * 60; // 18:00

/** Game minutes since midnight -> "HH:MM" (wraps past midnight). */
export function fmt(t: number): string {
  const h = Math.floor(t / 60) % 24;
  const m = Math.floor(t % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export type Phase = 'morning' | 'noon' | 'sunset' | 'night' | 'late';
export function phaseAt(t: number): Phase {
  if (t < 12 * 60) return 'morning';
  if (t < 17 * 60) return 'noon';
  if (t < 19 * 60) return 'sunset';
  if (t < 22 * 60) return 'night';
  return 'late';
}
export const PHASE_NAME: Record<Phase, string> = {
  morning: '아침',
  noon: '한낮',
  sunset: '노을',
  night: '밤',
  late: '심야',
};

export function caption(t: number): string {
  const p = PHASE_NAME[phaseAt(t)];
  if (t < START) return `근무 시작 ${START - t}분 전 · ${p}`;
  if (t < OFF_WORK) {
    const left = OFF_WORK - t;
    const h = Math.floor(left / 60);
    const m = left % 60;
    return `퇴근까지 ${h ? `${h}시간 ` : ''}${m}분 · ${p}`;
  }
  const over = t - OFF_WORK;
  const h = Math.floor(over / 60);
  const m = over % 60;
  return `정시 퇴근 ${h ? `${h}시간 ` : ''}${m}분 경과 · ${p}`;
}
