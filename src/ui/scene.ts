import { win, deskSvg, door, walker, plant, corkBoard, SCENE, type Carry, type DeskLook, type Look } from '../render/pixel';
import type { Phase } from '../game/time';

export type BubbleKind = 'think' | 'go' | 'stop' | 'talk';
const KINDS: Record<BubbleKind, [string, string]> = {
  think: ['#ffffff', '#1d1b2e'],
  talk: ['#ffcf3d', '#1d1b2e'],
  stop: ['#e8574a', '#ffffff'],
  go: ['#5cc46b', '#0f2a15'],
};

export interface DeskModel extends DeskLook {
  name: string;
  memo?: { text: string; time: string } | null;
  dim?: boolean;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Grid columns by head-count (DESIGN.md §8). */
export const colsFor = (n: number) => (n <= 12 ? 4 : n <= 20 ? 5 : 6);

/**
 * The left 1040px office scene. Persistent DOM; screens just mutate it so phase
 * changes can cross-fade and desks can animate between states.
 */
export class Scene {
  readonly el: HTMLDivElement;
  private winEl!: HTMLDivElement;
  private clockEl!: HTMLDivElement;
  private captionEl!: HTMLDivElement;
  private doorEl!: HTMLDivElement;
  private extraEl!: HTMLDivElement;
  private gridEl!: HTMLDivElement;
  private walkersEl!: HTMLDivElement;
  private bannerEl!: HTMLDivElement;
  private blackoutEl!: HTMLDivElement;
  private lightsEl!: HTMLDivElement;
  private deskEls: HTMLDivElement[] = [];
  private models: DeskModel[] = [];
  private bubbleTimers = new Map<number, number>();
  private phase: Phase | null = null;
  private doorOpen = 0;
  private bannerTimer = 0;
  /** real-time multiplier for animations (game speed) */
  speed = 1;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'scene';
    this.el.innerHTML = `
      <div class="wall">
        <div class="wall-top"><div class="lamp"></div><div class="lamp"></div><div class="lamp"></div></div>
        <div class="wainscot"></div>
        <div class="window"></div>
        <div class="clock-wrap"><div class="clock">08:59</div><div class="caption"></div></div>
        <div class="wall-right"><div class="extra"></div><div class="exit-wrap"><div class="exit">EXIT</div><div class="door"></div></div></div>
      </div>
      <div class="floor"><div class="grid"></div></div>
      <div class="walkers"></div>
      <div class="banner"></div>
      <div class="lights-off"></div>
      <div class="blackout"></div>`;
    const q = <T extends HTMLElement>(s: string) => this.el.querySelector(s) as T;
    this.winEl = q('.window');
    this.clockEl = q('.clock');
    this.captionEl = q('.caption');
    this.doorEl = q('.door');
    this.extraEl = q('.extra');
    this.gridEl = q('.grid');
    this.walkersEl = q('.walkers');
    this.bannerEl = q('.banner');
    this.blackoutEl = q('.blackout');
    this.lightsEl = q('.lights-off');
  }

  // ── wall ────────────────────────────────────────────────
  setPhase(phase: Phase, instant = false) {
    if (phase === this.phase) return;
    const th = SCENE[phase];
    const st = this.el.style;
    st.setProperty('--wall', th.wall);
    st.setProperty('--trim', th.trim);
    st.setProperty('--top', th.top);
    st.setProperty('--floor', th.floor);
    st.setProperty('--clock-border', th.clockBorder);
    st.setProperty('--sub', th.sub);
    this.el.classList.toggle('night', th.night);
    // cross-fade window: new layer on top fades in, old one is removed afterwards
    const tmp = document.createElement('div');
    tmp.innerHTML = win(phase);
    const layer = tmp.firstElementChild as HTMLDivElement;
    const old = Array.from(this.winEl.children);
    if (instant || !this.phase) {
      this.winEl.replaceChildren(layer);
    } else {
      layer.style.opacity = '0';
      this.winEl.appendChild(layer);
      requestAnimationFrame(() => requestAnimationFrame(() => (layer.style.opacity = '1')));
      window.setTimeout(() => old.forEach((o) => o.remove()), 1700);
    }
    this.phase = phase;
    this.renderDoor();
    // at night, seated desks get a touch darker
    this.deskEls.forEach((el, i) => el.classList.toggle('night-dim', phase === 'late' && this.models[i]?.state === 'work'));
  }

  setClock(time: string, color: string, caption: string) {
    this.clockEl.textContent = time;
    this.clockEl.style.color = color;
    this.captionEl.textContent = caption;
  }

  setExtra(kind: 'plant' | 'board' | 'none') {
    this.extraEl.innerHTML = kind === 'plant' ? plant() : kind === 'board' ? `<div style="margin-bottom:60px">${corkBoard()}</div>` : '';
  }

  /** ceiling fluorescent lights */
  setLights(on: boolean) {
    this.el.classList.toggle('lights-out', !on);
  }

  private renderDoor() {
    this.doorEl.innerHTML = door(!!this.phase && SCENE[this.phase].night, this.doorOpen > 0);
  }

  // ── desks ───────────────────────────────────────────────
  setDesks(models: DeskModel[]) {
    this.clearBubbles();
    this.models = models.map((m) => ({ ...m }));
    const n = models.length;
    const cols = Math.min(colsFor(n), n);
    const rows = Math.ceil(n / cols);
    this.gridEl.style.gridTemplateColumns = `repeat(${cols}, 176px)`;
    const w = cols * 176 + (cols - 1) * 8;
    const h = rows * 172 + (rows - 1) * 14 + 10;
    const s = Math.min(1, 976 / w, 760 / h);
    this.gridEl.style.width = `${w}px`;
    this.gridEl.style.transform = `scale(${s})`;
    this.gridEl.style.setProperty('--fs', String(Math.min(s * 1.04, 1.06)));
    this.gridEl.style.marginLeft = `${(976 - w) / 2}px`;
    // few desks: sit them a bit lower instead of hugging the wall
    this.gridEl.style.marginTop = `${Math.max(0, (760 - h * s) / 3)}px`;
    this.deskEls = models.map(() => {
      const d = document.createElement('div');
      d.className = 'desk';
      return d;
    });
    this.gridEl.replaceChildren(...this.deskEls);
    this.deskEls.forEach((_, i) => this.renderDesk(i));
  }

  updateDesk(i: number, patch: Partial<DeskModel>) {
    const m = this.models[i];
    if (!m) return;
    let changed = false;
    for (const k of Object.keys(patch) as (keyof DeskModel)[]) {
      if (m[k] !== patch[k]) {
        (m as unknown as Record<string, unknown>)[k] = patch[k];
        changed = true;
      }
    }
    if (changed) this.renderDesk(i);
  }

  getDesk(i: number): DeskModel | undefined {
    return this.models[i];
  }

  private renderDesk(i: number) {
    const m = this.models[i];
    const el = this.deskEls[i];
    const prevMemo = el.querySelector('.memo')?.textContent;
    el.className = `desk ${m.state === 'work' ? '' : m.state} ${m.dim ? 'dim' : ''} ${m.standing ? 'standing' : ''}`;
    if (this.phase === 'late' && m.state === 'work') el.classList.add('night-dim');
    const bubble = el.querySelector('.bubble');
    const memoHtml = (m.state === 'gone' || m.state === 'away') && m.memo ? `<div class="memo"><span class="m1">${esc(m.memo.text)}</span><span class="m2">${esc(m.memo.time)}</span></div>` : '';
    el.innerHTML = `<div class="glow"></div><div class="art">${deskSvg(m)}${memoHtml}</div><div class="tag">${esc(m.name)}</div>`;
    // don't replay the memo pop animation on unrelated re-renders
    const memo = el.querySelector<HTMLElement>('.memo');
    if (memo && prevMemo && memo.textContent === prevMemo) memo.style.animation = 'none';
    if (bubble) el.prepend(bubble);
  }

  // ── bubbles ─────────────────────────────────────────────
  bubble(i: number, text: string, kind: BubbleKind, ms = 2500 + Math.random() * 1500) {
    const el = this.deskEls[i];
    if (!el) return;
    el.querySelector('.bubble')?.remove();
    const [bg, fg] = KINDS[kind];
    const b = document.createElement('div');
    b.className = 'bubble';
    const tail =
      kind === 'think'
        ? `<div class="dots"><span style="width:6px;height:6px;background:${bg}"></span><span style="width:4px;height:4px;background:${bg};margin-top:6px"></span></div>`
        : `<svg class="tail" width="12" height="8" viewBox="0 0 3 2"><rect width="3" height="1" fill="#1d1b2e"/><rect x="1" y="1" width="1" height="1" fill="#1d1b2e"/></svg>`;
    b.innerHTML = `<div class="b" style="background:${bg};color:${fg}">${esc(text)}</div>${tail}`;
    el.prepend(b);
    clearTimeout(this.bubbleTimers.get(i));
    if (ms > 0) {
      this.bubbleTimers.set(
        i,
        window.setTimeout(() => {
          b.classList.add('out');
          window.setTimeout(() => b.remove(), 260);
        }, ms),
      );
    }
  }

  clearBubbles() {
    this.bubbleTimers.forEach((t) => clearTimeout(t));
    this.bubbleTimers.clear();
    this.deskEls.forEach((el) => el.querySelector('.bubble')?.remove());
  }

  // ── walking between a desk and the door ────────────────
  private deskPoint(i: number): [number, number] | null {
    const deskEl = this.deskEls[i];
    if (!deskEl) return null;
    const sceneBox = this.el.getBoundingClientRect();
    const scale = sceneBox.width / 1040 || 1;
    const d = deskEl.getBoundingClientRect();
    return [(d.left - sceneBox.left) / scale + d.width / scale / 2 - 28, (d.top - sceneBox.top) / scale - 20];
  }
  private doorPoint(): [number, number] {
    const sceneBox = this.el.getBoundingClientRect();
    const scale = sceneBox.width / 1040 || 1;
    const b = this.doorEl.getBoundingClientRect();
    return [(b.left - sceneBox.left) / scale + 24, (b.bottom - sceneBox.top) / scale - 126];
  }

  private walk(from: [number, number], to: [number, number], look: Look, say: string, carry: Carry, onEnd: (w: HTMLDivElement, stop: () => void) => void) {
    const w = document.createElement('div');
    w.className = 'walker';
    w.innerHTML = `${say ? `<div class="say">${esc(say)}</div>` : ''}<div class="spr">${walker(look, 0, carry)}</div>`;
    w.style.transform = `translate(${from[0]}px, ${from[1]}px)`;
    this.walkersEl.appendChild(w);
    const spr = w.querySelector('.spr')!;
    // pre-render the four walk frames once, then just swap them
    const frames = ([0, 1, 2, 3] as const).map((f) => walker(look, f, carry));
    let f = 0;
    const anim = window.setInterval(() => {
      f = (f + 1) % 4;
      spr.innerHTML = frames[f];
    }, 95);
    const dist = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const dur = Math.max(450, Math.min(1800, (dist * 2.2) / this.speed));
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        w.style.transitionDuration = `${dur}ms`;
        w.style.transform = `translate(${to[0]}px, ${to[1]}px)`;
      }),
    );
    window.setTimeout(() => onEnd(w, () => { clearInterval(anim); w.remove(); }), dur);
  }

  private pulseDoor(ms: number) {
    this.doorOpen++;
    this.renderDoor();
    window.setTimeout(() => {
      this.doorOpen = Math.max(0, this.doorOpen - 1);
      this.renderDoor();
    }, ms);
  }

  walkOut(i: number, look: Look, say: string, onDoor?: () => void, carry: Carry = 'bag') {
    const from = this.deskPoint(i);
    if (!from) return;
    this.walk(from, this.doorPoint(), look, say, carry, (w, stop) => {
      const ms = Math.max(350, 700 / this.speed);
      this.pulseDoor(ms);
      onDoor?.();
      w.style.transitionDuration = '250ms';
      w.style.opacity = '0';
      window.setTimeout(stop, ms);
    });
  }

  walkIn(i: number, look: Look, say: string, onArrive?: () => void, carry: Carry = 'coffee') {
    const to = this.deskPoint(i);
    if (!to) return;
    this.pulseDoor(Math.max(350, 600 / this.speed));
    this.walk(this.doorPoint(), to, look, say, carry, (_w, stop) => {
      stop();
      onArrive?.();
    });
  }

  // ── overlays ────────────────────────────────────────────
  banner(title: string, sub: string, ms = 2400, red = false) {
    this.bannerEl.innerHTML = `<div class="t1">${esc(title)}</div>${sub ? `<div class="t2">${esc(sub)}</div>` : ''}`;
    this.bannerEl.classList.toggle('red', red);
    this.bannerEl.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => this.bannerEl.classList.remove('show'), ms);
  }

  blackout(ms = 900) {
    this.blackoutEl.classList.add('on');
    window.setTimeout(() => this.blackoutEl.classList.remove('on'), ms);
  }

  lightsOff(on: boolean) {
    this.lightsEl.classList.toggle('on', on);
  }

  setFinale(on: boolean) {
    this.el.classList.toggle('finale', on);
  }

  reset() {
    this.clearBubbles();
    this.walkersEl.replaceChildren();
    this.doorOpen = 0;
    this.renderDoor();
    this.setFinale(false);
    this.lightsOff(false);
    this.bannerEl.classList.remove('show');
  }
}
