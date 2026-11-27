import { toBlob } from 'html-to-image';
import { Game, LOG_TAG, decisiveMoment, type GameEvent, type LogTag } from '../game/engine';
import { FLAVORS, THINKS, LUNCH_START, LUNCH_END, type Flavor } from '../game/events';
import { parseSeed, randomSeed, seedToString } from '../game/rng';
import { START, caption, fmt, phaseAt } from '../game/time';
import { lookFor, playIcon, speakerIcon } from '../render/pixel';
import { sound, type MusicLevel } from '../audio';
import { loadSettings, saveSettings, SAMPLE_NAMES, type Settings } from '../storage';
import { Scene, type DeskModel } from './scene';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const MAX_PEOPLE = 30;
const MAX_NAME = 8;

const TAG_STYLE: Record<LogTag, [string, string]> = {
  think: ['혼잣말', '#ffffff'],
  try: ['시도', '#5cc46b'],
  leave: ['퇴근', '#5cc46b'],
  catch: ['붙잡힘', '#e8574a'],
  event: ['이벤트', '#ffcf3d'],
};

/** Real milliseconds per game minute at 1x. The quiet daytime runs faster; lunch slows down a bit. */
const minuteMs = (t: number) => (t >= LUNCH_START - 2 && t < LUNCH_END + 20 ? 70 : t < 17 * 60 ? 40 : 130);
const DINNER_SAY = ['회식이다~', '고기 먹으러!', '오늘은 법카다', '내일 연차 낼까', '1차만 하고 갈게요'];
const LUNCH_SAY = ['밥 먹으러~', '점심 뭐 먹지?', '오늘은 국밥', '배고파…', '편의점 갑니다'];

export class App {
  private settings: Settings = loadSettings();
  private scene = new Scene();
  private panel = document.createElement('div');
  private game: Game | null = null;
  private raf = 0;
  private idleTimer = 0;
  private paused = false;
  private ff = false;
  private acc = 0;
  /** cut-scene: the game clock waits until this performance.now() */
  private holdUntil = 0;
  private last = 0;
  private steamUntil: number[] = [];
  private tiredUntil: number[] = [];
  private nextSeed: number | null = null;
  private dinnerBackShown = false;

  constructor(private root: HTMLElement) {
    this.panel.className = 'panel';
    root.replaceChildren(this.scene.el, this.panel);
    sound.enabled = this.settings.sound;
    const urlSeed = new URLSearchParams(location.search).get('seed');
    if (urlSeed) this.nextSeed = parseSeed(urlSeed);
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && this.game && !this.game.done && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        this.togglePause();
      }
    });
    this.showStart();
  }

  private save() {
    saveSettings(this.settings);
  }

  // ════════════════════════════════════════════════════════
  // 시작 화면
  // ════════════════════════════════════════════════════════
  private showStart() {
    this.stopLoop();
    this.game = null;
    sound.bgmStop();
    this.scene.reset();
    this.scene.speed = 1;
    this.scene.setPhase('morning', true);
    this.scene.setClock('08:59', '#5cf08a', caption(START - 1));
    this.scene.setExtra('plant');
    this.scene.setLights(true);
    this.renderStartDesks();
    this.renderStartPanel();
    this.startIdleChatter();
  }

  private renderStartDesks() {
    this.scene.setDesks(this.settings.names.map((name, i) => ({ name, ...lookFor(i), state: 'work' })));
  }

  private startIdleChatter() {
    clearTimeout(this.idleTimer);
    const lines = THINKS.filter((d) => d.before != null || d.text === '벌써 피곤해' || d.text === '아 집에 가고 싶다');
    const tick = () => {
      const n = this.settings.names.length;
      if (n && !this.game) {
        const i = Math.floor(Math.random() * n);
        const d = lines[Math.floor(Math.random() * lines.length)];
        this.scene.updateDesk(i, { tired: !!d.tired });
        this.scene.bubble(i, d.text, 'think', 3000);
        window.setTimeout(() => !this.game && this.scene.updateDesk(i, { tired: false }), 3000);
      }
      this.idleTimer = window.setTimeout(tick, 1200 + Math.random() * 1600);
    };
    this.idleTimer = window.setTimeout(tick, 600);
  }

  private renderStartPanel() {
    const s = this.settings;
    const n = s.names.length;
    const flavorCls: Record<Flavor, string> = { mild: 'on-green', spicy: 'on-red' };
    this.panel.innerHTML = `
      <button class="icon-btn" data-act="sound" title="소리 ${s.sound ? '끄기' : '켜기'}" aria-label="소리 ${s.sound ? '끄기' : '켜기'}">${speakerIcon(s.sound)}</button>
      <div style="display:flex;flex-direction:column;gap:8px">
        <div class="title-kicker">LAST ONE OUT</div>
        <div class="title">퇴근 서바이벌</div>
        <div class="label">오늘 사무실 불을 끄고 나갈 사람은?</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;min-height:0">
        <div style="display:flex;justify-content:space-between;align-items:baseline">
          <div class="label">참가자 ${n}명</div>
          <div style="display:flex;gap:12px">
            ${n === 0 ? `<button class="linkbtn" data-act="sample">예시 이름 넣기</button>` : `<button class="linkbtn" data-act="shuffle">자리 섞기</button><button class="linkbtn" data-act="clear">모두 지우기</button>`}
          </div>
        </div>
        <div class="chips">${s.names
          .map(
            (name, i) =>
              `<div class="chip"><span class="sw" style="background:${lookFor(i).shirt}"></span><span class="nm" title="${esc(name)}">${esc(name)}</span><button class="x" data-del="${i}" aria-label="${esc(name)} 빼기">×</button></div>`,
          )
          .join('')}</div>
        <form class="add-row" data-act="add">
          <input name="n" autocomplete="off" placeholder="${n >= MAX_PEOPLE ? `최대 ${MAX_PEOPLE}명이에요` : '이름 추가 (쉼표로 여러 명)'}" ${n >= MAX_PEOPLE ? 'disabled' : ''} maxlength="200">
          <button type="submit" ${n >= MAX_PEOPLE ? 'disabled' : ''}>+</button>
        </form>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px">
        <div class="label">이벤트 맛</div>
        <div class="seg">${FLAVORS.map((f) => `<button data-flavor="${f.id}" class="${s.flavor === f.id ? flavorCls[f.id] : ''}">${f.label}</button>`).join('')}</div>
        <div class="label" style="margin-top:4px">게임 속도</div>
        <div class="seg">${([1, 2, 4] as const).map((v) => `<button class="ps ${s.speed === v ? 'on-gold' : ''}" data-speed="${v}">${v}x</button>`).join('')}</div>
      </div>
      <button class="start-btn" data-act="start" ${n < 2 ? 'disabled' : ''}>${playIcon()}업무 시작</button>
      <div class="hint" style="text-align:center;margin-top:-10px">${n < 2 ? '참가자를 2명 이상 넣어주세요' : '시작하면 09:00부터 사무실 시계가 흘러가요'}</div>`;

    const form = this.panel.querySelector('form')!;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = form.querySelector('input')!;
      this.addNames(input.value);
      const again = this.panel.querySelector<HTMLInputElement>('form input');
      again?.focus();
    });
    this.panel.querySelectorAll<HTMLButtonElement>('[data-del]').forEach((b) =>
      b.addEventListener('click', () => {
        this.settings.names.splice(Number(b.dataset.del), 1);
        this.afterNamesChanged();
      }),
    );
    this.panel.querySelectorAll<HTMLButtonElement>('[data-flavor]').forEach((b) =>
      b.addEventListener('click', () => {
        this.settings.flavor = b.dataset.flavor as Flavor;
        this.save();
        this.renderStartPanel();
      }),
    );
    this.panel.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) =>
      b.addEventListener('click', () => {
        this.settings.speed = Number(b.dataset.speed) as 1 | 2 | 4;
        this.save();
        this.renderStartPanel();
      }),
    );
    this.on('[data-act="sound"]', () => {
      this.settings.sound = !this.settings.sound;
      sound.enabled = this.settings.sound;
      if (this.settings.sound) {
        sound.unlock();
        sound.blip();
      }
      this.save();
      this.renderStartPanel();
    });
    this.on('[data-act="clear"]', () => {
      this.settings.names = [];
      this.afterNamesChanged();
    });
    this.on('[data-act="sample"]', () => {
      this.settings.names = SAMPLE_NAMES.slice();
      this.afterNamesChanged();
    });
    this.on('[data-act="shuffle"]', () => {
      const a = this.settings.names;
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      this.afterNamesChanged();
    });
    this.on('[data-act="start"]', () => this.startGame());
  }

  private on(sel: string, fn: () => void) {
    this.panel.querySelector(sel)?.addEventListener('click', fn);
  }

  private addNames(raw: string) {
    const parts = raw
      .split(/[,\n\t，、]/)
      .map((x) => x.trim().slice(0, MAX_NAME))
      .filter(Boolean);
    for (const p of parts) {
      if (this.settings.names.length >= MAX_PEOPLE) break;
      if (!this.settings.names.includes(p)) this.settings.names.push(p);
    }
    this.afterNamesChanged();
  }

  private afterNamesChanged() {
    this.save();
    this.renderStartDesks();
    this.renderStartPanel();
  }

  // ════════════════════════════════════════════════════════
  // 진행 화면
  // ════════════════════════════════════════════════════════
  private startGame() {
    if (this.settings.names.length < 2) return;
    sound.unlock();
    clearTimeout(this.idleTimer);
    const seed = this.nextSeed ?? randomSeed();
    this.nextSeed = null;
    this.game = new Game(this.settings.names, this.settings.flavor, seed);
    const n = this.settings.names.length;
    this.steamUntil = new Array(n).fill(14 * 60);
    this.tiredUntil = new Array(n).fill(0);
    this.paused = false;
    this.ff = false;
    this.holdUntil = 0;
    this.dinnerBackShown = false;
    this.scene.reset();
    this.scene.setExtra('board');
    this.scene.setLights(true);
    this.scene.setDesks(this.settings.names.map((name, i) => ({ name, ...lookFor(i), state: 'work' })));
    this.renderPlayPanel();
    this.applyClock();
    this.scene.banner('업무 시작!', '마지막까지 남는 사람이 오늘의 막퇴자', 1600);
    sound.door();
    sound.setLevel(0);
    sound.bgmStart();
    this.updateSpeed();
    this.last = performance.now();
    this.acc = 0;
    this.raf = requestAnimationFrame(this.loop);
  }

  private get speedMul() {
    return this.settings.speed * (this.ff ? 4 : 1);
  }
  private updateSpeed() {
    this.scene.speed = this.speedMul;
    const sp = this.panel.querySelector('.speed');
    if (sp) sp.textContent = `${this.speedMul}x`;
  }

  private loop = (now: number) => {
    const g = this.game;
    if (!g) return;
    const dt = Math.min(250, now - this.last);
    this.last = now;
    if (!this.paused && now >= this.holdUntil) {
      this.acc += dt * this.speedMul;
      let guard = 0;
      while (!g.done && this.acc >= minuteMs(g.t) && guard++ < 200) {
        this.acc -= minuteMs(g.t);
        const events = g.step();
        this.handle(events);
        this.minuteTick();
      }
    }
    if (!g.done) this.raf = requestAnimationFrame(this.loop);
  };

  private stopLoop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private applyClock() {
    const g = this.game!;
    const color = g.t < 18 * 60 ? '#5cf08a' : g.t < 22 * 60 ? '#ffcf3d' : '#ff8a7a';
    this.scene.setClock(fmt(g.t), color, caption(g.t));
    this.scene.setPhase(phaseAt(g.t));
  }

  /** visual bookkeeping that depends on the clock, not on events */
  private minuteTick() {
    const g = this.game!;
    this.applyClock();
    sound.setLevel(this.musicLevel());
    const raining = g.t < g.rainUntil;
    this.scene.setRain(raining);
    sound.setRain(raining && !g.done);
    g.people.forEach((p, i) => {
      if (p.state === 'gone') return;
      this.scene.updateDesk(i, {
        steam: g.t < this.steamUntil[i],
        tired: g.t < this.tiredUntil[i] || g.t >= 21 * 60,
        standing: false,
      });
    });
  }

  private musicLevel(): MusicLevel {
    const g = this.game!;
    const t = g.t;
    const left = g.remaining.length;
    if (t >= 18 * 60 && left <= 2) return 5;
    if (t >= 18 * 60 && left <= 3) return 4;
    if (t >= 18 * 60) return 3;
    if (t >= 17 * 60) return 2;
    if (t >= LUNCH_START && t < LUNCH_END) return 1;
    if (g.people.some((p) => p.state === 'dinner')) return 1;
    return 0;
  }

  private handle(events: GameEvent[]) {
    const g = this.game!;
    const look = (i: number) => lookFor(i);
    for (const e of events) {
      if (e.type !== 'end' && e.log) this.log(e);
      switch (e.type) {
        case 'think':
          if (e.tired) this.tiredUntil[e.who] = e.t + 25;
          if (e.coffee) this.steamUntil[e.who] = e.t + 90;
          this.scene.bubble(e.who, e.text, 'think');
          break;
        case 'attempt':
          if (e.mode === 'pack' || e.mode === 'sneak' || e.mode === 'taxi') {
            // actually get up and head for the elevator; the engine decides later whether they make it
            this.scene.goOut(e.who, look(e.who), e.text, 'bag');
          } else if (e.mode === 'laptop') this.scene.bubble(e.who, e.text, 'go');
          if (e.mode !== 'laptop') sound.blip();
          break;
        case 'dodge':
          if (!this.scene.say(e.who, e.text)) this.scene.bubble(e.who, e.text, 'go', 1800);
          break;
        case 'catch':
        {
          const line = e.by != null ? '네...?' : e.kind === 'hold' ? '이것만 보고 가...' : e.text;
          if (e.by != null) this.scene.bubble(e.by, '잠깐만요!', 'talk');
          // turn around — from the corridor, the door or the elevator — and walk back to the desk
          const who = e.who;
          const out = this.scene.isOut(who);
          if (!out) this.scene.bubble(who, line, 'stop');
          this.scene.comeBack(who, line, () => {
            if (this.game === g && out) this.scene.bubble(who, e.by != null ? '…' : line, 'stop', 1600);
          });
          sound.boing();
          break;
        }
        case 'leave': {
          this.scene.updateDesk(e.who, { state: 'gone', standing: false, memo: { text: e.memo, time: fmt(e.t) } });
          if (e.quiet) this.scene.vanish(e.who);
          else this.scene.walkOut(e.who, look(e.who), e.say, () => sound.door());
          break;
        }
        case 'office':
          if (e.id === 'blackout') {
            this.scene.blackout(1000);
            sound.tick();
            window.setTimeout(() => this.scene.banner('정전!', '불이 다시 켜졌다… 누가 사라졌지?', 2200, true), 1000);
          } else {
            const sub = e.log.split(' — ')[1] ?? '';
            this.scene.banner(e.title, sub, 2600);
            sound.alert();
          }
          if (e.id === 'food' || e.id === 'meeting') {
            for (const i of e.affected) {
              if (g.people[i].state === 'gone') continue;
              if (this.scene.isOut(i)) {
                if (e.id === 'meeting') this.scene.comeBack(i, '회의라니…', () => {});
                continue;
              }
              if (e.affected.indexOf(i) < 6) this.scene.bubble(i, e.id === 'food' ? '야식이다!' : '회의라니…', e.id === 'food' ? 'talk' : 'stop', 2200);
            }
          }
          break;
        case 'lunchOut': {
          this.scene.banner('점심시간!', '전원 식사하러 출발 · 13:00 복귀', 2200);
          sound.chime();
          const gap = 70;
          // hold the clock while the whole office files out
          this.holdUntil = performance.now() + e.who.length * gap + Math.min(2600, 2600 / this.speedMul) + 300;
          this.acc = 0;
          e.who.forEach((i, k) => {
            window.setTimeout(() => {
              if (g.people[i].state !== 'lunch') return;
              this.scene.updateDesk(i, { state: 'away', standing: false, memo: { text: '점심 식사 중', time: '~13:00' } });
              this.scene.walkOut(i, look(i), k % 4 === 0 ? LUNCH_SAY[k % LUNCH_SAY.length] : '', undefined, 'none');
            }, k * gap);
          });
          break;
        }
        case 'lunchBack':
          this.scene.walkIn(e.who, look(e.who), e.say, () => {
            // at high speed the walk can finish after the clock moved on (e.g. dinner already started)
            const st = g.people[e.who].state;
            if (this.game !== g || (st !== 'seated' && st !== 'packing')) return;
            this.scene.updateDesk(e.who, { state: 'work', memo: null });
            this.steamUntil[e.who] = g.t + 60;
            if (e.late) this.scene.bubble(e.who, e.say, 'think');
          });
          break;
        case 'dinnerNotice':
          this.scene.banner('팀 회식 공지!', '오늘 18시 전원 회식 · 그 전엔 아무도 못 가요', 3200);
          sound.chime();
          break;
        case 'dinnerOut': {
          this.scene.banner('회식 출발!', '…몇 명은 다시 돌아온대요', 2600);
          sound.chime();
          const gap = 70;
          this.holdUntil = performance.now() + e.who.length * gap + Math.min(3200, 3200 / this.speedMul) + 300;
          this.acc = 0;
          e.who.forEach((i, k) => {
            window.setTimeout(() => {
              if (this.game !== g || g.people[i].state !== 'dinner') return;
              this.scene.updateDesk(i, { state: 'away', standing: false, memo: { text: '회식 중', time: '18:00~' } });
              this.scene.walkOut(i, look(i), k % 3 === 0 ? DINNER_SAY[k % DINNER_SAY.length] : '', undefined, 'bag');
            }, k * gap);
          });
          break;
        }
        case 'dinnerBack':
          if (!this.dinnerBackShown) {
            this.dinnerBackShown = true;
            this.scene.banner('회식 끝', '…그런데 몇 명이 사무실로 돌아왔다', 2400);
          }
          this.scene.walkIn(e.who, look(e.who), e.say, () => {
            // at high speed the walk can finish after the clock moved on (e.g. dinner already started)
            const st = g.people[e.who].state;
            if (this.game !== g || (st !== 'seated' && st !== 'packing')) return;
            this.scene.updateDesk(e.who, { state: 'work', memo: null });
            this.tiredUntil[e.who] = g.t + 60;
            this.scene.bubble(e.who, e.say, 'think');
          }, 'none');
          break;
        case 'lunchEnd':
          // let the returning crowd reach their desks before the clock moves on
          this.holdUntil = performance.now() + Math.min(2600, 2600 / this.speedMul) + 200;
          this.acc = 0;
          this.scene.banner('오후 업무 시작', '…근데 누가 안 보이는데?', 1800);
          break;
        case 'escape':
          this.scene.updateDesk(e.who, { state: 'gone', standing: false, memo: { text: e.memo, time: fmt(e.t) } });
          this.scene.banner('점심 도망자 발생!', e.log, 2800, true);
          sound.alert();
          break;
        case 'finale':
          this.scene.setFinale(true);
          this.scene.banner('결승전', e.log.replace('결승전! ', ''), 2600, true);
          break;
        case 'end':
          this.updateStats();
          this.endSequence();
          return;
      }
    }
    this.updateStats();
  }

  private renderPlayPanel() {
    const chip = (t: string, bg: string, fg: string) => `<span style="background:${bg};color:${fg}">${t}</span>`;
    const flavor = FLAVORS.find((f) => f.id === this.settings.flavor)!.label;
    this.panel.innerHTML = `
      <div style="display:flex;align-items:baseline;justify-content:space-between">
        <div style="font-size:36px">사무실 현황</div>
        <div style="display:flex;gap:14px;align-items:center"><span class="label" style="font-size:17px">${flavor}</span><span class="ps speed" style="font-size:12px;color:#ffcf3d">${this.speedMul}x</span><button class="mini-icon" data-act="sound" aria-label="소리 켜기/끄기">${speakerIcon(this.settings.sound)}</button></div>
      </div>
      <div class="stats" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        <div class="stat"><div class="l">남은 사람</div><div class="v" data-s="left" style="color:#ffb3a8">0</div></div>
        <div class="stat"><div class="l">퇴근</div><div class="v" data-s="gone" style="color:#a8f0b4">0</div></div>
        <div class="stat"><div class="l">붙잡힘</div><div class="v" data-s="caught" style="color:#ffcf3d">0</div></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px">
        <div class="label">말풍선 종류</div>
        <div class="legend">${chip('혼잣말', '#fff', '#1d1b2e') + chip('퇴근 시도', '#5cc46b', '#0f2a15') + chip('붙잡힘', '#e8574a', '#fff') + chip('부르는 사람', '#ffcf3d', '#1d1b2e')}</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;flex:1;min-height:0">
        <div class="label">이벤트 로그</div>
        <div class="log"></div>
      </div>
      <div class="ctrl">
        <button data-act="pause">일시정지</button>
        <button class="ff" data-act="ff">빨리감기</button>
      </div>`;
    this.on('[data-act="pause"]', () => this.togglePause());
    this.on('[data-act="sound"]', () => {
      this.settings.sound = !this.settings.sound;
      sound.enabled = this.settings.sound;
      this.save();
      const b = this.panel.querySelector('[data-act="sound"]');
      if (b) b.innerHTML = speakerIcon(this.settings.sound);
    });
    this.on('[data-act="ff"]', () => {
      this.ff = !this.ff;
      const b = this.panel.querySelector('[data-act="ff"]')!;
      b.classList.toggle('on', this.ff);
      b.textContent = this.ff ? '보통 속도' : '빨리감기';
      this.updateSpeed();
    });
    this.updateStats();
  }

  private togglePause() {
    this.paused = !this.paused;
    const b = this.panel.querySelector('[data-act="pause"]');
    if (b) b.textContent = this.paused ? '계속하기' : '일시정지';
    if (this.paused) {
      sound.bgmStop();
      sound.setRain(false);
      this.scene.banner('일시정지', '스페이스바로 계속', 60_000);
    } else {
      sound.bgmStart();
      this.scene.banner('계속!', '', 600);
    }
  }

  private updateStats() {
    const g = this.game;
    if (!g) return;
    const set = (k: string, v: number) => {
      const el = this.panel.querySelector(`[data-s="${k}"]`);
      if (el) el.textContent = String(v);
    };
    set('left', g.remaining.length);
    set('gone', g.goneCount);
    set('caught', g.totalCaught);
  }

  private log(e: Exclude<GameEvent, { type: 'end' }>) {
    const box = this.panel.querySelector('.log');
    if (!box) return;
    const [label, color] = TAG_STYLE[LOG_TAG[e.type]];
    const row = document.createElement('div');
    row.className = 'e';
    row.innerHTML = `<span class="tm">${fmt(e.t)}</span><span class="tg" style="background:${color}">${label}</span><span>${esc(e.log)}</span>`;
    box.prepend(row);
    while (box.children.length > 40) box.lastElementChild!.remove();
  }

  // ════════════════════════════════════════════════════════
  // 결과 화면
  // ════════════════════════════════════════════════════════
  private endSequence() {
    const g = this.game!;
    const w = g.winner!;
    this.stopLoop();
    sound.bgmStop();
    sound.setRain(false);
    this.scene.setFinale(false);
    this.scene.bubble(w, '…나만 남았네?', 'think', 1500);
    const ctrl = this.panel.querySelector('.ctrl');
    if (ctrl) ctrl.innerHTML = `<div class="label" style="flex:1;text-align:center;padding:12px 0">퇴근 정산 중…</div>`;
    window.setTimeout(() => {
      if (this.game !== g) return;
      // the last one out gets up, switches the lights off at the door and takes the elevator
      this.scene.finalExit(
        w,
        lookFor(w),
        '불 끄고 갈게요…',
        () => {
          sound.tick();
          this.scene.setLights(false);
          this.scene.lightsOff(true);
        },
        () => reveal(350),
      );
      // safety net: never get stuck without a result screen
      window.setTimeout(() => reveal(0), 12000);
    }, 1500);
    let revealed = false;
    const reveal = (ms: number) => {
      if (revealed || this.game !== g) return;
      revealed = true;
      window.setTimeout(() => {
        this.showResult();
        sound.fanfare();
      }, ms);
    };
  }

  private showResult() {
    const g = this.game!;
    const w = g.winner!;
    const winner = g.people[w];
    this.scene.reset(true);
    this.scene.setLights(false);
    this.scene.setPhase('late');
    this.scene.setClock(fmt(g.endTime!), '#e8574a', '경비 아저씨 순찰 중 · 심야');
    g.people.forEach((p, i) => {
      const patch: Partial<DeskModel> =
        i === w
          ? { state: 'gone', dim: false, standing: false, memo: { text: '불 끄고 퇴근', time: fmt(g.endTime!) } }
          : { state: 'gone', dim: true, standing: false, memo: { text: '퇴근', time: fmt(p.goneAt!) } };
      this.scene.updateDesk(i, patch);
    });
    this.scene.doorSay('드디어 퇴근…!');

    const rank = g.ranking;
    const n = rank.length;
    const rows: { label: string; time: string; me: boolean }[] = [];
    const row = (idx: number) => ({ label: `${idx + 1}등  ${rank[idx].name}`, time: idx === n - 1 ? fmt(g.endTime!) : fmt(rank[idx].goneAt!), me: idx === n - 1 });
    if (n <= 6) for (let i = 0; i < n; i++) rows.push(row(i));
    else {
      for (let i = 0; i < 3; i++) rows.push(row(i));
      rows.push({ label: '…', time: '', me: false });
      rows.push(row(n - 2), row(n - 1));
    }
    const flavor = FLAVORS.find((f) => f.id === g.flavor)!.label;
    const nameSize = winner.name.length <= 3 ? 72 : winner.name.length <= 5 ? 56 : 40;
    this.panel.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px">
        <div class="ps" style="font-size:12px;color:#ff8a7a">GAME OVER</div>
        <div style="font-size:26px;color:#b9b2d6">오늘의 막퇴자는</div>
        <div class="winner-card" style="font-size:${nameSize}px">${esc(winner.name)}</div>
        <div style="font-size:22px;margin-top:8px">${fmt(g.endTime!)}, 마지막으로 불을 끄고 퇴근</div>
      </div>
      <div class="stats" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
        <div class="stat"><div class="l">퇴근 시도</div><div class="v" style="color:#f6f1e4">${winner.attempts}회</div></div>
        <div class="stat"><div class="l">붙잡힌 횟수</div><div class="v" style="color:#ff8a7a">${winner.caught}회</div></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px">
        <div class="label">결정적 순간</div>
        <div class="moment">${esc(decisiveMoment(g))}</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px">
        <div class="label">퇴근 순위</div>
        ${rows.map((x) => `<div class="rank-row ${x.me ? 'me' : ''}"><span>${esc(x.label)}</span><span class="tm">${x.time}</span></div>`).join('')}
      </div>
      <div class="result-btns">
        <button class="again" data-act="again">한 판 더</button>
        <button data-act="capture">결과 캡처</button>
      </div>
      <div class="seed" title="같은 참가자 순서와 이벤트 맛으로 ?seed=${seedToString(g.seed)} 를 붙여 열면 같은 결과가 재현돼요"><span class="ps">SEED ${seedToString(g.seed)}</span> · ${flavor} · ${n}명</div>`;
    this.on('[data-act="again"]', () => this.showStart());
    this.on('[data-act="capture"]', () => void this.capture());
  }

  private async capture() {
    const btn = this.panel.querySelector<HTMLButtonElement>('[data-act="capture"]');
    if (btn) {
      btn.disabled = true;
      btn.textContent = '캡처 중…';
    }
    try {
      const blob = await toBlob(this.root, {
        width: 1440,
        height: 1024,
        pixelRatio: 1,
        style: { transform: 'none', position: 'static', left: '0px', top: '0px', margin: '0' },
        filter: (node) => !(node instanceof HTMLElement && (node.classList.contains('result-btns') || node.classList.contains('toast'))),
      });
      if (!blob) throw new Error('empty capture');
      let copied = false;
      try {
        if (navigator.clipboard && 'ClipboardItem' in window) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          copied = true;
        }
      } catch {
        /* clipboard not permitted — fall through to download */
      }
      const a = document.createElement('a');
      const d = new Date();
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
      a.download = `chulgeun-survival-${stamp}.png`;
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      this.toast(copied ? '클립보드에 복사하고 이미지도 저장했어요' : '이미지를 저장했어요');
    } catch (err) {
      console.error(err);
      this.toast('캡처에 실패했어요. 화면 캡처를 이용해 주세요');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '결과 캡처';
      }
    }
  }

  private toast(msg: string) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    this.root.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }
}
