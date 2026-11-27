/**
 * Event line tables. Each flavor (순한맛 / 매운맛) scales the weight of each line.
 * Keep effects data-driven so custom team lines (roadmap: JSON) can plug in later.
 */
export type Flavor = 'mild' | 'spicy';
export const FLAVORS: { id: Flavor; label: string }[] = [
  { id: 'mild', label: '순한맛' },
  { id: 'spicy', label: '매운맛' },
];
type W = Record<Flavor, number>;

/** Per-flavor tuning knobs. */
export const FLAVOR_TUNING: Record<Flavor, { catchPerMin: number; officePerMin: number; lunchEscape: number; dinner: number }> = {
  mild: { catchPerMin: 0.12, officePerMin: 0.004, lunchEscape: 0.04, dinner: 0.04 },
  spicy: { catchPerMin: 0.24, officePerMin: 0.009, lunchEscape: 0.08, dinner: 0.06 },
};

// ── 점심시간 ─────────────────────────────────────────────
export const LUNCH_START = 12 * 60;
export const LUNCH_END = 13 * 60;
/** 점심 먹고 안 돌아온 사람 (memo, log suffix) */
export const LUNCH_ESCAPES: { memo: string; log: string }[] = [
  { memo: '점심 먹고 도망', log: '점심 먹으러 나가서 돌아오지 않았다' },
  { memo: '오후 반차 (급)', log: '점심 먹다가 갑자기 반차를 올렸다' },
  { memo: '병원 갑니다', log: '"병원 좀 다녀올게요"… 그리고 돌아오지 않았다' },
];
// ── 팀 회식 ───────────────────────────────────────────────
// Rare (rolled once a day). Announced in the late morning/afternoon: from then nobody leaves
// before 18:00. At 18:00 everyone heads out; later only a few come back to keep working.
export const DINNER_NOTICE: [number, number] = [10 * 60, 16 * 60];
export const DINNER_BACK: [number, number] = [19 * 60 + 30, 20 * 60 + 40];
export const DINNER_BACK_LINES = ['2차는 무리… 일이나 하자', '회식 끝! 이제 진짜 일', '배부르다… 커밋만 하고 갈게요', '대리운전 기다리는 중', '노트북을 두고 갔네'];

export const LUNCH_LATE_LINES = ['배불러…', '줄이 너무 길었어요', '커피 사오느라…', '식곤증 온다'];

// ── 퇴근 시도 ─────────────────────────────────────────────
export type AttemptId = 'pack' | 'bye' | 'pass' | 'laptop' | 'sneak' | 'taxi';
export interface AttemptDef {
  id: AttemptId;
  text: string;
  w: W;
}
export const ATTEMPTS: AttemptDef[] = [
  { id: 'pack', text: '가방 챙기는 중', w: { mild: 5, spicy: 5 } },
  { id: 'bye', text: '먼저 가보겠습니다~', w: { mild: 3, spicy: 1.5 } },
  { id: 'pass', text: 'regression 전부 PASS', w: { mild: 0.4, spicy: 0.4 } },
  { id: 'laptop', text: '노트북 미리 닫아둠', w: { mild: 1.5, spicy: 1.5 } },
  { id: 'sneak', text: '슬금슬금…', w: { mild: 2, spicy: 2 } },
  { id: 'taxi', text: '택시 잡혔다!', w: { mild: 1, spicy: 1 } },
];

// ── 붙잡힘 ───────────────────────────────────────────────
export type CatchId = 'hold' | 'call' | 'fail' | 'timing' | 'pr' | 'elevator';
export interface CatchDef {
  id: CatchId;
  text: string;
  /** delay in game minutes before the person may try again */
  delay: [number, number];
  w: W;
}
export const CATCHES: CatchDef[] = [
  { id: 'hold', text: '이것만 보고 가', delay: [45, 75], w: { mild: 4, spicy: 4 } },
  { id: 'call', text: '잠깐만요!', delay: [25, 40], w: { mild: 3, spicy: 3 } },
  { id: 'fail', text: '야간 regression FAIL', delay: [90, 130], w: { mild: 0.3, spicy: 1.2 } },
  { id: 'timing', text: 'timing violation 발견', delay: [40, 60], w: { mild: 0.3, spicy: 1 } },
  { id: 'pr', text: 'JIRA 긴급 확인 요청', delay: [15, 25], w: { mild: 1.2, spicy: 1.5 } },
  { id: 'elevator', text: '엘리베이터 앞 호출', delay: [20, 35], w: { mild: 2, spicy: 2 } },
];

// ── 혼잣말 ───────────────────────────────────────────────
export type ThinkEffect = 'none' | 'buffUp' | 'buffDown' | 'coffee';
export interface ThinkDef {
  text: string;
  effect: ThinkEffect;
  /** shows the tired face while the bubble is up */
  tired?: boolean;
  /** only before this game minute (e.g. morning-only lines) */
  before?: number;
  w: W;
}
export const THINKS: ThinkDef[] = [
  { text: '아 집에 가고 싶다', effect: 'none', tired: true, w: { mild: 3, spicy: 3 } },
  { text: '퇴근까지 몇 분이지', effect: 'none', w: { mild: 2, spicy: 2 } },
  { text: '오늘은 꼭 칼퇴한다', effect: 'buffUp', w: { mild: 2, spicy: 2 } },
  { text: '커피 한 잔 더…', effect: 'coffee', tired: true, w: { mild: 2, spicy: 2 } },
  { text: '이거 누가 짰어… 아 나구나', effect: 'none', w: { mild: 1.5, spicy: 1.5 } },
  { text: '시뮬레이션 99%에서 멈춤', effect: 'buffDown', tired: true, w: { mild: 0.5, spicy: 1 } },
  { text: 'regression 왜 아직…', effect: 'none', tired: true, w: { mild: 0.3, spicy: 0.5 } },
  { text: 'setup violation 또…', effect: 'none', tired: true, w: { mild: 0, spicy: 0.3 } },
  { text: '출근하자마자 퇴근하고 싶다', effect: 'none', before: 11 * 60, w: { mild: 3, spicy: 3 } },
  { text: '커피부터 마시고…', effect: 'coffee', before: 11 * 60, w: { mild: 2, spicy: 2 } },
  { text: '벌써 피곤해', effect: 'none', tired: true, w: { mild: 2, spicy: 2 } },
  { text: '점심 뭐 먹지', effect: 'none', before: 13 * 60, w: { mild: 2, spicy: 2 } },
];

// ── 돌발 상황 ─────────────────────────────────────────────
export type OfficeId = 'meeting' | 'food' | 'rain' | 'server' | 'blackout';
export interface OfficeDef {
  id: OfficeId;
  title: string;
  desc: string;
  /** earliest game minute it can happen */
  from: number;
  /** no longer happens from this game minute on (exclusive) */
  until?: number;
  /** minimum people remaining for it to be eligible */
  minLeft: number;
  w: W;
}
export const OFFICE: OfficeDef[] = [
  { id: 'meeting', title: '회의 연장', desc: '남은 전원 퇴근 지연', from: 15 * 60, until: 18 * 60, minLeft: 2, w: { mild: 3, spicy: 3 } },
  { id: 'food', title: '야식 도착', desc: '무작위 2명 잔류', from: 19 * 60, minLeft: 3, w: { mild: 2, spicy: 2 } },
  { id: 'rain', title: '비가 온다', desc: '모두의 퇴근 속도 절반', from: 14 * 60, minLeft: 2, w: { mild: 2, spicy: 2 } },
  { id: 'server', title: 'Perforce 서버 다운', desc: '일을 못 하니 무작위 3명 즉시 퇴근', from: 18 * 60, minLeft: 5, w: { mild: 1.5, spicy: 1.5 } },
  { id: 'blackout', title: '정전!', desc: '불이 다시 켜지자 2명이 사라졌다', from: 18 * 60 + 30, minLeft: 4, w: { mild: 0.4, spicy: 1 } },
];

// ── 퇴근 메모 ─────────────────────────────────────────────
export const MEMO_GENERIC = ['퇴근했습니다', '내일 봬요', '육퇴 아니고 퇴근', '먼저 갑니다', '수고하셨습니다'];
