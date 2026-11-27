import { createRng, type Rng } from './rng';
import { josa } from './josa';
import { START, OFF_WORK, fmt } from './time';
import {
  ATTEMPTS,
  CATCHES,
  THINKS,
  OFFICE,
  MEMO_GENERIC,
  FLAVOR_TUNING,
  LUNCH_START,
  LUNCH_END,
  LUNCH_ESCAPES,
  LUNCH_LATE_LINES,
  DINNER_NOTICE,
  DINNER_BACK,
  DINNER_BACK_LINES,
  type AttemptDef,
  type AttemptId,
  type CatchDef,
  type Flavor,
  type OfficeDef,
} from './events';

/**
 * Pure, deterministic game simulation. One `step()` = one game minute.
 * The UI only consumes the emitted events; it never touches the RNG, so a seed
 * (plus the same participant list and flavor) always replays the same game.
 */

export type PersonState = 'seated' | 'packing' | 'lunch' | 'dinner' | 'gone';
export interface Person {
  id: number;
  name: string;
  state: PersonState;
  /** cannot attempt to leave before this game minute */
  delayUntil: number;
  /** multiplier on leave-attempt probability (혼잣말 효과) */
  mood: number;
  /** one-shot boost from 노트북 미리 닫아둠 */
  laptop: boolean;
  /** packing: minutes until reaching the door */
  packLeft: number;
  packMode: AttemptId | null;
  /** 슬금슬금: ignores one catch */
  stealth: boolean;
  attempts: number;
  caught: number;
  goneAt: number | null;
  memo: string | null;
  lastCatch: { t: number; kind: CatchDef['id']; by: number | null } | null;
  /** lunch: minute they come back (null = escaped) */
  lunchBack: number | null;
  /** lunch escapee: minute their escape is noticed */
  escapeAt: number | null;
  /** team dinner: minute they come back to the office, or go home from the dinner */
  dinnerBack: number | null;
  dinnerHome: number | null;
}

export type LogTag = 'think' | 'try' | 'leave' | 'catch' | 'event';

export type GameEvent =
  | { type: 'think'; t: number; who: number; text: string; tired: boolean; coffee: boolean; log: string }
  | { type: 'attempt'; t: number; who: number; text: string; mode: AttemptId; log: string }
  | { type: 'leave'; t: number; who: number; memo: string; say: string; log: string; quiet: boolean }
  | { type: 'catch'; t: number; who: number; text: string; by: number | null; kind: CatchDef['id']; log: string }
  | { type: 'dodge'; t: number; who: number; text: string; log: string }
  | { type: 'office'; t: number; id: OfficeDef['id']; title: string; affected: number[]; log: string }
  | { type: 'lunchOut'; t: number; who: number[]; log: string }
  | { type: 'lunchBack'; t: number; who: number; late: boolean; say: string; log: string }
  | { type: 'lunchEnd'; t: number; log: string }
  | { type: 'escape'; t: number; who: number; memo: string; log: string }
  | { type: 'dinnerNotice'; t: number; log: string }
  | { type: 'dinnerOut'; t: number; who: number[]; log: string }
  | { type: 'dinnerBack'; t: number; who: number; say: string; log: string }
  | { type: 'finale'; t: number; log: string }
  | { type: 'end'; t: number; winner: number; endTime: number };

export const LOG_TAG: Record<GameEvent['type'], LogTag> = {
  think: 'think',
  attempt: 'try',
  leave: 'leave',
  catch: 'catch',
  dodge: 'try',
  office: 'event',
  lunchOut: 'event',
  lunchBack: 'think',
  lunchEnd: 'event',
  escape: 'leave',
  dinnerNotice: 'event',
  dinnerOut: 'event',
  dinnerBack: 'try',
  finale: 'event',
  end: 'event',
};

/**
 * Walking to the elevator takes ~20 game minutes (it is shown on screen), so the per-minute
 * catch chance is scaled down to keep the overall odds of being caught about the same.
 */
const WALK_SCALE = 0.22;

/** Hard stop: nobody stays past 03:00. */
const HARD_CAP = 27 * 60;

const harmonic = (n: number) => {
  let s = 0;
  for (let i = 1; i <= n; i++) s += 1 / i;
  return s;
};

export class Game {
  readonly rng: Rng;
  readonly people: Person[];
  t = START;
  done = false;
  winner: number | null = null;
  endTime: number | null = null;
  totalCaught = 0;
  /** rain: halves leave probability until this minute */
  rainUntil = -1;
  private officeCooldown = 0;
  /** team dinner (rare): when it is announced, and when the few come back */
  readonly dinner: { notice: number; back: number } | null;
  private finaleSent = false;
  private readonly baseHazard: number;
  private readonly tuning;

  constructor(
    names: string[],
    readonly flavor: Flavor,
    readonly seed: number,
  ) {
    if (names.length < 2) throw new Error('need at least 2 participants');
    this.rng = createRng(seed);
    this.tuning = FLAVOR_TUNING[flavor];
    this.people = names.map((name, id) => ({
      id,
      name,
      state: 'seated',
      delayUntil: 0,
      mood: 1,
      laptop: false,
      packLeft: 0,
      packMode: null,
      stealth: false,
      attempts: 0,
      caught: 0,
      goneAt: null,
      memo: null,
      lastCatch: null,
      lunchBack: null,
      escapeAt: null,
      dinnerBack: null,
      dinnerHome: null,
    }));
    this.dinner = this.rng.chance(this.tuning.dinner)
      ? { notice: this.rng.int(DINNER_NOTICE[0], DINNER_NOTICE[1]), back: this.rng.int(DINNER_BACK[0], DINNER_BACK[1]) }
      : null;
    // Scale the per-person leave hazard so the expected time for everyone but one
    // to leave is roughly constant (~4.5h after 18:00) regardless of team size.
    this.baseHazard = harmonic(names.length - 1) / (200 + 25 * Math.max(0, 6 - names.length));
  }

  get remaining(): Person[] {
    return this.people.filter((p) => p.state !== 'gone');
  }
  get goneCount(): number {
    return this.people.length - this.remaining.length;
  }
  /** Departure order (earliest first). */
  get ranking(): Person[] {
    const gone = this.people.filter((p) => p.state === 'gone').sort((a, b) => a.goneAt! - b.goneAt! || a.id - b.id);
    return this.winner != null ? [...gone, this.people[this.winner]] : gone;
  }

  /** Advance one game minute and return what happened. */
  step(): GameEvent[] {
    if (this.done) return [];
    this.t += 1;
    const out: GameEvent[] = [];
    const t = this.t;
    const rng = this.rng;

    // 0) 점심시간 — everyone heads out at 12:00 and (mostly) comes back around 13:00
    if (t === LUNCH_START) out.push(this.startLunch());
    if (t >= LUNCH_START && t <= LUNCH_END + 45) {
      if (t === LUNCH_END) out.push({ type: 'lunchEnd', t, log: '점심시간 끝 — 오후 업무 시작' });
      for (const p of this.people) {
        if (p.state !== 'lunch') continue;
        if (p.lunchBack === t) {
          p.state = 'seated';
          const late = t > LUNCH_END + 5;
          const say = late ? rng.pick(LUNCH_LATE_LINES) : '';
          out.push({ type: 'lunchBack', t, who: p.id, late, say, log: late ? `${p.name}, ${t - LUNCH_END}분 늦게 복귀. "${say}"` : '' });
        } else if (p.escapeAt === t && this.dinner && this.dinner.notice <= t) {
          // was about to skip out, but the team dinner got announced: back to the desk after all
          p.state = 'seated';
          const say = '회식이라 돌아왔어요…';
          out.push({ type: 'lunchBack', t, who: p.id, late: true, say, log: `${p.name}, 도망가려다 회식 공지를 보고 ${t - LUNCH_END}분 늦게 복귀` });
        } else if (p.escapeAt === t) {
          const e = rng.pick(LUNCH_ESCAPES);
          p.state = 'gone';
          p.goneAt = t;
          p.memo = e.memo;
          out.push({ type: 'escape', t, who: p.id, memo: e.memo, log: `${p.name}, ${e.log}` });
          if (this.checkEnd(out)) return out;
        }
      }
    }

    // 0b) 팀 회식 — announcement, everyone out at 18:00, a few come back later
    if (this.dinner) {
      if (t === this.dinner.notice) out.push({ type: 'dinnerNotice', t, log: '팀 회식 공지! 오늘 18시 전원 회식 — 그 전엔 아무도 못 간다' });
      if (t === OFF_WORK) out.push(this.startDinner());
      for (const p of this.people) {
        if (p.state !== 'dinner') continue;
        if (p.dinnerBack === t) {
          p.state = 'seated';
          p.delayUntil = t + rng.int(15, 40);
          const say = rng.pick(DINNER_BACK_LINES);
          out.push({ type: 'dinnerBack', t, who: p.id, say, log: `${p.name}, 회식 끝나고 사무실로 복귀. "${say}"` });
        } else if (p.dinnerHome === t) {
          out.push(this.leave(p, 'dinner'));
          if (this.checkEnd(out)) return out;
        }
      }
    }
    const atDinner = this.people.some((p) => p.state === 'dinner');

    // 1) 혼잣말 — ambience, from the start of the day
    if (rng.chance(0.07)) {
      const seated = this.people.filter((p) => p.state === 'seated');
      if (seated.length) {
        const p = rng.pick(seated);
        const def = rng.weighted(
          THINKS.filter((d) => d.before == null || t < d.before),
          (d) => d.w[this.flavor],
        );
        if (def.effect === 'buffUp') p.mood = Math.min(2, p.mood * 1.3);
        if (def.effect === 'buffDown') p.mood = Math.max(0.5, p.mood * 0.75);
        out.push({
          type: 'think',
          t,
          who: p.id,
          text: def.text,
          tired: !!def.tired,
          coffee: def.effect === 'coffee',
          log: `${p.name}: "${def.text}"`,
        });
      }
    }

    // 2) 돌발 상황 — office-wide (not while everyone is out at the team dinner)
    if (!atDinner && t >= this.officeCooldown && rng.chance(this.tuning.officePerMin)) {
      const left = this.remaining.length;
      const options = OFFICE.filter((o) => t >= o.from && (o.until == null || t < o.until) && left >= o.minLeft);
      if (options.length) {
        const def = rng.weighted(options, (o) => o.w[this.flavor]);
        out.push(...this.applyOffice(def));
        this.officeCooldown = t + 45;
        if (this.checkEnd(out)) return out;
      }
    }

    // Process people in a fresh random order every minute so nobody is favoured by list position.
    for (const p of rng.shuffle(this.people)) {
      if (p.state === 'gone') continue;

      // 3) walking to the door: may be caught on the way
      if (p.state === 'packing') {
        p.packLeft -= 1;
        const catchers = this.people.filter((q) => q.state === 'seated' && q.id !== p.id);
        if (catchers.length && rng.chance(this.catchChance())) {
          if (p.packMode === 'taxi') {
            out.push({ type: 'dodge', t, who: p.id, text: '택시 왔어요!', log: `${p.name}, 붙잡혔지만 "택시 왔어요!" 그대로 직진` });
          } else if (p.stealth) {
            p.stealth = false;
            out.push({ type: 'dodge', t, who: p.id, text: '(못 들은 척)', log: `${p.name}, 부르는 소리를 못 들은 척 지나갔다` });
          } else {
            out.push(this.applyCatch(p, catchers));
            continue;
          }
        }
        if (p.packLeft <= 0) {
          out.push(this.leave(p, p.packMode ?? 'pack'));
          if (this.checkEnd(out)) return out;
        }
        continue;
      }

      // 4) seated: maybe try to leave (from 18:00)
      if (p.state !== 'seated' || t < OFF_WORK || t < p.delayUntil) continue;
      if (!rng.chance(this.hazard(p))) continue;
      p.attempts += 1;
      const wasLaptop = p.laptop;
      p.laptop = false;
      const def = rng.weighted(
        ATTEMPTS.filter((a) => !(wasLaptop && a.id === 'laptop')),
        (a) => a.w[this.flavor],
      );
      out.push(this.attempt(p, def));
      if (def.id === 'bye' || def.id === 'pass') {
        out.push(this.leave(p, def.id));
        if (this.checkEnd(out)) return out;
      }
    }

    // 5) the last two
    if (!this.finaleSent && this.remaining.length === 2) {
      this.finaleSent = true;
      const [a, b] = this.remaining;
      out.push({ type: 'finale', t, log: `결승전! ${josa(a.name, '과/와')} ${b.name}만 남았다` });
    }

    if (t >= HARD_CAP) this.forceEnd(out);
    return out;
  }

  /** Run to completion (tests / instant result). */
  runToEnd(): GameEvent[] {
    const all: GameEvent[] = [];
    while (!this.done) all.push(...this.step());
    return all;
  }

  // ── internals ──────────────────────────────────────────

  private startDinner(): GameEvent {
    const rng = this.rng;
    const here = this.people.filter((p) => p.state === 'seated' || p.state === 'packing');
    // 2–4 people come back to the office (everyone, if that's all there is); the rest go home
    const back = here.length <= 2 ? here.length : Math.min(here.length, rng.int(2, 4));
    const returners = rng.shuffle(here).slice(0, back);
    const base = this.dinner!.back;
    for (const p of here) {
      p.state = 'dinner';
      p.packMode = null;
      if (returners.includes(p)) p.dinnerBack = base + rng.int(0, 25);
      else p.dinnerHome = rng.int(OFF_WORK + 60, base - 5);
    }
    return { type: 'dinnerOut', t: this.t, who: here.map((p) => p.id), log: `회식 출발! 전원 ${here.length}명 식당으로 — 몇 명은 다시 돌아온대` };
  }

  private startLunch(): GameEvent {
    const rng = this.rng;
    const here = this.people.filter((p) => p.state === 'seated' || p.state === 'packing');
    // escapees: independent coin flips, but always leave at least two people in the game —
    // and nobody runs off once a team dinner has been announced
    const noticed = this.dinner != null && this.dinner.notice <= this.t;
    const maxEscapes = noticed ? 0 : Math.min(2, Math.max(0, here.length - 2));
    const escapees = rng
      .shuffle(here)
      .filter(() => rng.chance(this.tuning.lunchEscape))
      .slice(0, maxEscapes);
    for (const p of here) {
      p.state = 'lunch';
      p.packMode = null;
      if (escapees.includes(p)) {
        p.lunchBack = null;
        p.escapeAt = LUNCH_END + rng.int(15, 40);
      } else {
        p.lunchBack = LUNCH_END + (rng.chance(0.15) ? rng.int(8, 25) : rng.int(-4, 3));
      }
    }
    return { type: 'lunchOut', t: this.t, who: here.map((p) => p.id), log: '점심시간! 전원 식사하러 출발' };
  }

  private hazard(p: Person): number {
    const t = this.t;
    let h = this.baseHazard * p.mood;
    if (p.laptop) h *= 4;
    if (t < this.rainUntil) h *= 0.5;
    // gets late → everyone gets more desperate, which guarantees an ending
    if (t > 22 * 60) h *= (1 + (t - 22 * 60) / 30) ** 2;
    return Math.min(h, 0.6);
  }

  /** Past 22:30 nobody has the energy for long detours: delays shrink. */
  private lateDelay(d: number): number {
    return this.t > 22 * 60 + 30 ? Math.ceil(d * 0.4) : d;
  }

  private catchChance(): number {
    const left = this.remaining.length;
    // fewer people left → slightly more catches: the last few get held back a bit more
    // (7+ left: ×1, then +8% per person gone: 6 → ×1.08 … 2 → ×1.40)
    const crowd = 1 + 0.08 * Math.max(0, 7 - left);
    const late = this.t > 23 * 60 ? 0.5 : 1;
    return this.tuning.catchPerMin * WALK_SCALE * crowd * late;
  }

  private attempt(p: Person, def: AttemptDef): GameEvent {
    const n = p.name;
    let log: string;
    switch (def.id) {
      case 'pack':
        p.state = 'packing';
        p.packMode = 'pack';
        p.packLeft = this.rng.int(16, 28);
        log = `${josa(n, '이/가')} 가방을 챙기기 시작했다`;
        break;
      case 'sneak':
        p.state = 'packing';
        p.packMode = 'sneak';
        p.stealth = true;
        p.packLeft = this.rng.int(14, 24);
        log = `${josa(n, '이/가')} 슬금슬금 문 쪽으로 향한다`;
        break;
      case 'taxi':
        p.state = 'packing';
        p.packMode = 'taxi';
        p.packLeft = this.rng.int(9, 13);
        log = `${n}: "택시 잡혔다!" 문으로 직행`;
        break;
      case 'laptop':
        p.laptop = true;
        p.delayUntil = this.t + this.rng.int(5, 15);
        log = `${josa(n, '은/는')} 노트북을 미리 닫아뒀다. 칼퇴 각`;
        break;
      case 'bye':
        log = `${n}: "먼저 가보겠습니다~"`;
        break;
      case 'pass':
        log = `${n}: "regression 전부 PASS!"`;
        break;
    }
    return { type: 'attempt', t: this.t, who: p.id, text: def.text, mode: def.id, log };
  }

  private applyCatch(p: Person, catchers: Person[]): GameEvent {
    const def = this.rng.weighted(CATCHES, (c) => c.w[this.flavor]);
    const t = this.t;
    p.state = 'seated';
    p.packMode = null;
    p.stealth = false;
    p.caught += 1;
    this.totalCaught += 1;
    p.delayUntil = t + this.lateDelay(this.rng.int(def.delay[0], def.delay[1]));
    let by: number | null = null;
    const n = p.name;
    let log: string;
    switch (def.id) {
      case 'call': {
        const c = this.rng.pick(catchers);
        by = c.id;
        c.delayUntil = Math.max(c.delayUntil, t + this.lateDelay(this.rng.int(def.delay[0], def.delay[1])));
        log = `${josa(c.name, '이/가')} ${josa(n, '을/를')} 불러 세웠다. "잠깐만요! 이거 좀…"`;
        break;
      }
      case 'hold':
        log = `${n}, 퇴근 직전 "이것만 보고 가" 메일 수신`;
        break;
      case 'fail':
        log = `${n}에게 "야간 regression FAIL" 알림 도착`;
        break;
      case 'timing':
        log = `${n}, 퇴근 직전 timing violation 발견`;
        break;
      case 'pr':
        log = `${n}에게 JIRA 긴급 확인 요청 도착`;
        break;
      case 'elevator':
        log = `${n}, 엘리베이터 앞에서 호출받고 자리로 복귀`;
        break;
    }
    p.lastCatch = { t, kind: def.id, by };
    return { type: 'catch', t, who: p.id, text: def.text, by, kind: def.id, log };
  }

  private memoFor(mode: AttemptId | 'server' | 'dinner' | 'blackout'): string {
    if (this.t < OFF_WORK + 10 && (mode === 'bye' || mode === 'pack')) return '칼퇴 완료';
    switch (mode) {
      case 'pass':
        return 'PASS 확인, 퇴근';
      case 'sneak':
        return '몰래 퇴근';
      case 'taxi':
        return '택시 타고 퇴근';
      case 'server':
        return 'P4 다운, 퇴근';
      case 'dinner':
        return '회식 후 바로 귀가';
      case 'blackout':
        return '정전 틈타 퇴근';
      default:
        return this.rng.pick(MEMO_GENERIC);
    }
  }

  private leave(p: Person, mode: AttemptId | 'server' | 'dinner' | 'blackout'): GameEvent {
    const memo = this.memoFor(mode);
    p.state = 'gone';
    p.goneAt = this.t;
    p.memo = memo;
    p.packMode = null;
    const n = p.name;
    let log: string;
    let say = '먼저 가보겠습니다~';
    let quiet = false;
    switch (mode) {
      case 'pass':
        log = `${n}, 야간 regression 전부 PASS. 칼같이 퇴장`;
        say = 'PASS! 퇴근!';
        break;
      case 'sneak':
        log = `${n}, 아무도 모르게 사라졌다`;
        say = '…';
        break;
      case 'taxi':
        log = `${n}, 택시 타고 퇴근`;
        say = '택시 기다려요!';
        break;
      case 'blackout':
        log = `${n}, 정전 틈에 사라졌다`;
        quiet = true;
        break;
      case 'dinner':
        log = `${n}, 회식 끝나고 바로 집으로`;
        quiet = true;
        break;
      case 'server':
        log = `${n}, Perforce가 죽어서 퇴근`;
        say = 'p4 sync가 안 돼요~';
        break;
      case 'bye':
        log = `${n}, "먼저 가보겠습니다~" 외치고 문 앞 도착`;
        break;
      default:
        log = `${n}, "${memo}" 메모 남기고 퇴근`;
        say = this.rng.pick(['먼저 가보겠습니다~', '내일 봬요~', '수고하셨습니다!']);
    }
    return { type: 'leave', t: this.t, who: p.id, memo, say, log, quiet };
  }

  private applyOffice(def: OfficeDef): GameEvent[] {
    const t = this.t;
    const rng = this.rng;
    const left = this.remaining;
    const out: GameEvent[] = [];
    let affected: number[] = [];
    let log = `${def.title} — ${def.desc}`;
    const leaveAll = (ps: Person[], mode: 'server' | 'blackout') => {
      for (const p of ps) out.push(this.leave(p, mode));
    };
    switch (def.id) {
      case 'meeting': {
        const d = rng.int(20, 35);
        for (const p of left) {
          p.delayUntil = Math.max(p.delayUntil, t + d);
          if (p.state === 'packing') {
            p.state = 'seated';
            p.packMode = null;
          }
        }
        affected = left.map((p) => p.id);
        log = `회의 연장 — 남은 전원 ${d}분 지연`;
        break;
      }
      case 'food': {
        const ps = rng.shuffle(left).slice(0, 2);
        for (const p of ps) p.delayUntil = Math.max(p.delayUntil, t + rng.int(50, 70));
        affected = ps.map((p) => p.id);
        log = `야식 도착 — ${josa(ps[0].name, '과/와')} ${josa(ps[1].name, '이/가')} 야식 앞에 붙잡혔다`;
        break;
      }
      case 'rain':
        this.rainUntil = t + 60;
        log = '비가 온다 — 1시간 동안 모두의 퇴근 속도 절반';
        break;
      case 'server': {
        const ps = rng.shuffle(left).slice(0, 3);
        affected = ps.map((p) => p.id);
        log = `Perforce 서버 다운 — 일을 못 하는 ${ps.map((p) => p.name).join(', ')} 즉시 퇴근`;
        out.push({ type: 'office', t, id: def.id, title: def.title, affected, log });
        leaveAll(ps, 'server');
        return out;
      }
      case 'blackout': {
        const ps = rng.shuffle(left).slice(0, 2);
        affected = ps.map((p) => p.id);
        log = `정전! — 불이 다시 켜지자 ${josa(ps[0].name, '과/와')} ${josa(ps[1].name, '이/가')} 사라졌다`;
        out.push({ type: 'office', t, id: def.id, title: def.title, affected, log });
        leaveAll(ps, 'blackout');
        return out;
      }
    }
    out.push({ type: 'office', t, id: def.id, title: def.title, affected, log });
    return out;
  }

  private checkEnd(out: GameEvent[]): boolean {
    if (this.remaining.length > 1) return false;
    const w = this.remaining[0];
    this.finish(w, out);
    return true;
  }

  private forceEnd(out: GameEvent[]) {
    // 03:00 and still more than one person: draw the winner uniformly among those left.
    const w = this.rng.pick(this.remaining);
    for (const p of this.rng.shuffle(this.remaining)) if (p !== w) out.push(this.leave(p, 'pack'));
    this.finish(w, out);
  }

  private finish(w: Person, out: GameEvent[]) {
    this.done = true;
    this.winner = w.id;
    w.state = 'seated';
    this.endTime = this.t + this.rng.int(12, 40);
    out.push({ type: 'end', t: this.t, winner: w.id, endTime: this.endTime });
  }
}

const CATCH_PHRASE: Record<CatchDef['id'], string> = {
  hold: '"이것만 보고 가" 메일이 도착했다',
  call: '"잠깐만요!" 하는 목소리가 들렸다',
  fail: '"야간 regression FAIL" 알림이 도착했다',
  timing: 'timing violation이 발견됐다',
  pr: 'JIRA 긴급 확인 요청이 도착했다',
  elevator: '엘리베이터 앞에서 호출이 왔다',
};

/** One-line "결정적 순간" for the result screen. */
export function decisiveMoment(g: Game): string {
  if (g.winner == null) return '';
  const w = g.people[g.winner];
  const rank = g.ranking;
  const runnerUp = rank[rank.length - 2];
  if (w.lastCatch) {
    const c = w.lastCatch;
    if (c.by != null) {
      const by = g.people[c.by].name;
      return `${fmt(c.t)}, 퇴근하려던 ${josa(w.name, '을/를')} ${josa(by, '이/가')} "잠깐만요!" 하고 불러 세웠다.`;
    }
    const phrase = CATCH_PHRASE[c.kind];
    if (runnerUp && runnerUp.goneAt! >= c.t && runnerUp.goneAt! - c.t <= 45) {
      return `${fmt(c.t)}, ${runnerUp.name}마저 퇴근하려는 순간 ${w.name}에게 ${phrase}.`;
    }
    return `${fmt(c.t)}, 가방을 챙기던 ${w.name}에게 ${phrase}.`;
  }
  if (runnerUp) {
    return `${fmt(runnerUp.goneAt!)}, ${josa(runnerUp.name, '이/가')} "${runnerUp.memo}" 메모를 남기고 떠났다. ${josa(w.name, '은/는')} ${w.attempts ? '끝내 자리를 뜨지 못했다' : '한 번도 일어서지 못했다'}.`;
  }
  return `${josa(w.name, '은/는')} 끝까지 모니터를 지켰다.`;
}
