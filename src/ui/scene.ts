import { win, deskSvg, doorLobby, doorPanel, doorFrame, elevatorDoor, walker, skLogo, plant, corkBoard, SCENE, type Carry, type DeskLook, type Look } from '../render/pixel';
import type { Phase } from '../game/time';

type Pt = { x: number; y: number; z?: number; k?: number };
interface Mover {
  stop(): { pos: Pt; seg: number };
}
interface Actor {
  i: number;
  look: Look;
  carry: Carry;
  where: 'floor' | 'lobby' | 'riding';
  goal: 'wait' | 'board' | 'back';
  pending: 'wait' | 'board' | null;
  pendingSay: string;
  el: HTMLDivElement;
  mover: Mover | null;
  F: Pt[];
  doorHeld: boolean;
  waiting: boolean;
  anim: number;
  frames: string[];
  onSeated: (() => void) | null;
  onDoor: (() => void) | null;
  /** the last one out: stays in the open, lit elevator */
  final: (() => void) | null;
}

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
  private bannerEl!: HTMLDivElement;
  private blackoutEl!: HTMLDivElement;
  private lightsEl!: HTMLDivElement;
  private deskEls: HTMLDivElement[] = [];
  private models: DeskModel[] = [];
  private bubbleTimers = new Map<number, number>();
  private phase: Phase | null = null;
  private cols = 5;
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
        <div class="clock-wrap"><div class="logo-sign">${skLogo()}</div><div class="clock">08:59</div><div class="caption"></div></div>
        <div class="wall-right"><div class="extra"></div><div class="exit-wrap"><div class="exit">EXIT</div><div class="door"></div></div></div>
      </div>
      <div class="floor"><div class="grid"></div></div>
      <div class="banner"></div>
      <div class="lights-off"></div>
      <div class="blackout"></div>`;
    const q = <T extends HTMLElement>(s: string) => this.el.querySelector(s) as T;
    this.winEl = q('.window');
    this.clockEl = q('.clock');
    this.captionEl = q('.caption');
    this.doorEl = q('.door');
    this.doorEl.innerHTML = `<div class="lobby"></div><div class="opening"><div class="cab"><div class="riders"></div><div class="edoor l">${elevatorDoor('l')}</div><div class="edoor r">${elevatorDoor('r')}</div></div><div class="inside"></div><div class="gpanel l">${doorPanel('l')}</div><div class="gpanel r">${doorPanel('r')}</div></div><div class="frame"></div>`;
    this.extraEl = q('.extra');
    this.gridEl = q('.grid');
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

  private doorNight: boolean | null = null;
  private renderDoor() {
    const night = !!this.phase && SCENE[this.phase].night;
    if (night !== this.doorNight) {
      this.doorNight = night;
      this.doorEl.querySelector('.lobby')!.innerHTML = doorLobby(night);
      this.doorEl.querySelector('.frame')!.innerHTML = doorFrame(night);
    }
    this.doorEl.classList.toggle('open', this.doorOpen > 0);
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
    // leave a clear corridor on the right (under the door) for people walking in and out
    this.gridEl.style.marginLeft = `${Math.max(0, Math.min((976 - w * s) / 2, 976 - w * s - 64))}px`;
    // few desks: sit them a bit lower instead of hugging the wall
    this.gridEl.style.marginTop = `${Math.max(0, (760 - h * s) / 3)}px`;
    this.deskEls = models.map(() => {
      const d = document.createElement('div');
      d.className = 'desk';
      return d;
    });
    this.cols = cols;
    // rows further down the room sit in front: higher z, so walkers in an aisle pass behind them
    this.deskEls.forEach((d, i) => (d.style.zIndex = String((Math.floor(i / cols) + 1) * 10)));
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
  // Walkers live inside the desk grid (same stacking context as the desks), so they can
  // walk along the aisle *behind* their own row — only head and shoulders show above the
  // monitors — then take the clear corridor on the right up to the door.

  /** client coords → grid's own (unscaled) coords */
  private toGrid(cx: number, cy: number): [number, number] {
    const g = this.gridEl.getBoundingClientRect();
    const k = g.width / this.gridEl.offsetWidth || 1;
    return [(cx - g.left) / k, (cy - g.top) / k];
  }

  private route(i: number): { x: number; y: number; z: number }[] | null {
    const deskEl = this.deskEls[i];
    if (!deskEl) return null;
    const row = Math.floor(i / this.cols);
    const aisleZ = (row + 1) * 10 - 5;
    // feet just behind the desk top: the desk itself hides the walker's legs
    const deskX = deskEl.offsetLeft + deskEl.offsetWidth / 2 - 28;
    const aisleY = deskEl.offsetTop + 4;
    const g = this.gridEl.getBoundingClientRect();
    const floor = (this.gridEl.parentElement as HTMLElement).getBoundingClientRect();
    const [corrX] = this.toGrid((g.right + floor.right) / 2, 0);
    const door = this.doorEl.getBoundingClientRect();
    const [doorX, doorY] = this.toGrid(door.left + door.width / 2, door.bottom);
    const k = g.width / this.gridEl.offsetWidth || 1;
    // floor in front of the door (feet just below it), then the threshold itself
    const frontY = doorY + 12 / k - 96;
    const sillY = doorY - 8 / k - 96;
    return [
      { x: deskX, y: aisleY, z: aisleZ },
      { x: corrX - 28, y: aisleY, z: aisleZ },
      { x: corrX - 28, y: frontY, z: 200 },
      { x: doorX - 28, y: frontY, z: 200 },
      { x: doorX - 28, y: sillY, z: 200 },
    ];
  }

  private walk(points: { x: number; y: number; z: number }[], look: Look, say: string, carry: Carry, onEnd: (w: HTMLDivElement, stop: () => void) => void, onSegment?: (n: number, ms: number) => void) {
    const w = document.createElement('div');
    w.className = 'walker';
    w.innerHTML = `${say ? `<div class="say">${esc(say)}</div>` : ''}<div class="spr">${walker(look, 0, carry)}</div>`;
    const at = (p: { x: number; y: number; z: number }) => {
      w.style.transform = `translate(${p.x}px, ${p.y}px)`;
      w.style.zIndex = String(p.z);
    };
    at(points[0]);
    this.gridEl.appendChild(w);
    const spr = w.querySelector('.spr')!;
    // pre-render the four walk frames once, then just swap them
    const frames = ([0, 1, 2, 3] as const).map((f) => walker(look, f, carry));
    let f = 0;
    const anim = window.setInterval(() => {
      f = (f + 1) % 4;
      spr.innerHTML = frames[f];
    }, 95);
    const segs = points.slice(1).map((p, n) => Math.hypot(p.x - points[n].x, p.y - points[n].y));
    const total = segs.reduce((a, b) => a + b, 0) || 1;
    const dur = Math.max(700, Math.min(2600, (total * 1.7) / this.speed));
    const stop = () => {
      clearInterval(anim);
      w.remove();
    };
    let n = 1;
    const next = () => {
      if (!w.isConnected) return clearInterval(anim);
      if (n >= points.length) return onEnd(w, stop);
      const p = points[n];
      const ms = Math.max(1, (dur * segs[n - 1]) / total);
      onSegment?.(n, ms);
      // going deeper into the room (lower z) switch layer before moving, otherwise after
      if (p.z < points[n - 1].z) w.style.zIndex = String(p.z);
      w.style.transitionDuration = `${ms}ms`;
      w.style.transform = `translate(${p.x}px, ${p.y}px)`;
      n++;
      window.setTimeout(() => {
        w.style.zIndex = String(p.z);
        next();
      }, ms);
    };
    requestAnimationFrame(() => requestAnimationFrame(next));
  }

  private openDoor() {
    this.doorOpen++;
    this.renderDoor();
  }
  private closeDoor(after: number) {
    window.setTimeout(() => {
      this.doorOpen = Math.max(0, this.doorOpen - 1);
      this.renderDoor();
    }, after);
  }
  private elevOpen = 0;
  private openElevator() {
    this.elevOpen++;
    this.doorEl.classList.add('elev-open');
  }
  private closeElevator(after: number) {
    window.setTimeout(() => {
      this.elevOpen = Math.max(0, this.elevOpen - 1);
      this.doorEl.classList.toggle('elev-open', this.elevOpen > 0);
    }, after);
  }

  // Lobby geometry, in door-opening px (88×136): the elevator cab opening and where people stand.
  private static CAB = { x: 22, y: 28, w: 44, h: 80 };
  private static DEPTH = 0.68; // walker scale at the elevator, relative to the doorway

  /** walker scale inside the doorway, in door px */
  private doorScale(): number {
    const inside = this.doorEl.querySelector('.inside') as HTMLElement;
    const unit = inside.getBoundingClientRect().width / 88 || 1;
    const gb = this.gridEl.getBoundingClientRect();
    return gb.width / this.gridEl.offsetWidth / unit || 1;
  }

  /** A small animated sprite that lives in one of the door's layers. */
  private sprite(layer: HTMLElement, look: Look, carry: Carry, x: number, y: number, k: number) {
    const el = document.createElement('div');
    el.className = 'in-walker';
    const frames = ([0, 1, 2, 3] as const).map((f) => walker(look, f, carry));
    el.innerHTML = frames[0];
    el.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    layer.appendChild(el);
    let f = 0;
    const anim = window.setInterval(() => (el.innerHTML = frames[(f = (f + 1) % 4)]), 95);
    const moveTo = (nx: number, ny: number, nk: number, ms: number) => {
      el.style.transitionDuration = `${ms}ms`;
      el.style.transform = `translate(${nx}px, ${ny}px) scale(${nk})`;
    };
    const stop = () => {
      clearInterval(anim);
      el.remove();
    };
    const still = () => {
      clearInterval(anim);
      el.innerHTML = frames[0];
    };
    return { el, moveTo, stop, still };
  }

  // ── people out of their seat ─────────────────────────────
  // Someone who gets up is an "actor" that can be redirected mid-walk: heading out along
  // the corridor, waiting at the elevator, boarding it, or being called back to the desk.
  private actors = new Map<number, Actor>();
  private gen = 0;

  private tf(p: Pt) {
    return `translate(${p.x}px, ${p.y}px)` + (p.k != null ? ` scale(${p.k})` : '');
  }

  /** Walk an element along points; can be stopped mid-segment, returning where it got to. */
  private follow(el: HTMLElement, pts: Pt[], msPerPx: number, onSeg: (n: number) => void, onDone: () => void): Mover {
    const gen = this.gen;
    let n = 1;
    let timer = 0;
    let cancelled = false;
    const step = () => {
      if (cancelled || gen !== this.gen || !el.isConnected) return;
      if (n >= pts.length) return onDone();
      const a = pts[n - 1];
      const b = pts[n];
      // distance at the feet, so walking "into the depth" (scale change) takes time too
      const dist = Math.hypot(b.x - a.x, b.y - a.y) + (a.k != null && b.k != null ? Math.abs(b.k - a.k) * 96 : 0);
      const ms = Math.max(40, dist * msPerPx);
      if (b.z != null && a.z != null && b.z < a.z) el.style.zIndex = String(b.z);
      onSeg(n);
      el.style.transitionDuration = `${ms}ms`;
      el.style.transform = this.tf(b);
      n++;
      timer = window.setTimeout(() => {
        if (b.z != null) el.style.zIndex = String(b.z);
        step();
      }, ms);
    };
    requestAnimationFrame(() => requestAnimationFrame(step));
    return {
      stop: () => {
        cancelled = true;
        clearTimeout(timer);
        const t = getComputedStyle(el).transform;
        const m = new DOMMatrix(t && t !== 'none' ? t : undefined);
        const pos: Pt = { x: m.e, y: m.f, k: pts[0].k != null ? m.a : undefined, z: el.style.zIndex ? Number(el.style.zIndex) : undefined };
        el.style.transitionDuration = '0ms';
        el.style.transform = this.tf(pos);
        return { pos, seg: Math.min(n - 1, pts.length - 1) };
      },
    };
  }

  private floorRate() {
    return 1.8 / this.speed;
  }
  private lobbyRate() {
    return 26 / this.speed;
  }
  private lobbyPts() {
    const k = this.doorScale();
    const kw = k * 0.8;
    const kd = k * Scene.DEPTH;
    const { y: cy, h: ch } = Scene.CAB;
    const off = (Math.random() - 0.5) * 22;
    return {
      sill: { x: 44 - 28 * k, y: 136 - 96 * k, k },
      wait: { x: 44 + off - 28 * kw, y: cy + ch + 8 - 96 * kw, k: kw },
      cab: { x: 44 - 28 * kd, y: cy + ch - 2 - 96 * kd, k: kd },
      kd,
    };
  }

  private floorWalker(look: Look, carry: Carry, say: string, p: Pt): HTMLDivElement {
    const w = document.createElement('div');
    w.className = 'walker';
    w.innerHTML = `<div class="say"${say ? '' : ' hidden'}>${esc(say)}</div><div class="spr">${walker(look, 0, carry)}</div>`;
    w.style.transform = this.tf(p);
    if (p.z != null) w.style.zIndex = String(p.z);
    this.gridEl.appendChild(w);
    return w;
  }

  private startAnim(a: Actor) {
    clearInterval(a.anim);
    const target = (a.where === 'floor' ? a.el.querySelector('.spr') : a.el) as HTMLElement;
    let f = 0;
    a.anim = window.setInterval(() => (target.innerHTML = a.frames[(f = (f + 1) % 4)]), 95);
  }
  private stopAnim(a: Actor) {
    clearInterval(a.anim);
    const target = (a.where === 'floor' ? a.el.querySelector('.spr') : a.el) as HTMLElement | null;
    if (target) target.innerHTML = a.frames[0];
  }

  /** Change what a walking person is saying (floor only — the lobby is behind glass). */
  say(i: number, text: string): boolean {
    const a = this.actors.get(i);
    if (!a || a.where !== 'floor') return false;
    const sayEl = a.el.querySelector('.say') as HTMLElement;
    sayEl.textContent = text;
    sayEl.hidden = !text;
    return true;
  }

  isOut(i: number) {
    return this.actors.has(i);
  }

  /** Get up and head for the elevator: wait there, or board straight away. */
  goOut(i: number, look: Look, say: string, carry: Carry = 'bag', board = false, onDoor?: () => void) {
    const existing = this.actors.get(i);
    if (existing) {
      if (existing.goal === 'back') {
        // called back but already off again: go once they've sat down
        existing.pending = board ? 'board' : 'wait';
        existing.pendingSay = say;
      } else if (board) this.board(i);
      if (onDoor) existing.onDoor = onDoor;
      return;
    }
    const F = this.route(i);
    if (!F) return;
    if (this.models[i]?.state === 'work') this.updateDesk(i, { state: 'out', standing: false });
    const a: Actor = {
      i, look, carry, where: 'floor', goal: board ? 'board' : 'wait', pending: null, pendingSay: '',
      el: this.floorWalker(look, carry, say, F[0]), mover: null, F, doorHeld: false, waiting: false,
      anim: 0, frames: ([0, 1, 2, 3] as const).map((f) => walker(look, f, carry)), onSeated: null, onDoor: onDoor ?? null, final: null,
    };
    this.actors.set(i, a);
    this.startAnim(a);
    a.mover = this.follow(a.el, F, this.floorRate(), (n) => {
      // the door sensor sees them lining up in front of it
      if (n >= F.length - 2 && !a.doorHeld) {
        a.doorHeld = true;
        this.openDoor();
      }
    }, () => this.enterLobby(a));
  }

  private enterLobby(a: Actor) {
    const inside = this.doorEl.querySelector('.inside') as HTMLElement;
    const L = this.lobbyPts();
    clearInterval(a.anim);
    a.el.remove();
    a.el = document.createElement('div');
    a.el.className = 'in-walker';
    a.el.innerHTML = a.frames[0];
    a.el.style.transform = this.tf(L.sill);
    inside.appendChild(a.el);
    a.where = 'lobby';
    a.onDoor?.();
    if (a.doorHeld) {
      a.doorHeld = false;
      this.closeDoor(Math.max(300, 700 / this.speed));
    }
    this.startAnim(a);
    if (a.goal === 'board') {
      this.openElevator();
      a.mover = this.follow(a.el, [L.sill, L.cab], this.lobbyRate(), () => {}, () => this.stepIntoCab(a, L.kd));
    } else {
      a.mover = this.follow(a.el, [L.sill, L.wait], this.lobbyRate(), () => {}, () => {
        a.waiting = true;
        this.stopAnim(a);
        if (a.goal === 'board') this.boardNow(a);
      });
    }
  }

  /** The person's leave is confirmed: board the elevator (now, or when they get there). */
  board(i: number) {
    const a = this.actors.get(i);
    if (!a) return;
    a.goal = 'board';
    a.pending = null;
    if (a.where === 'lobby' && a.waiting) this.boardNow(a);
  }

  private boardNow(a: Actor) {
    a.where = 'riding';
    a.waiting = false;
    const L = this.lobbyPts();
    this.openElevator();
    const gen = this.gen;
    // let the cab doors slide open first
    window.setTimeout(() => {
      if (gen !== this.gen) return;
      a.where = 'lobby';
      this.startAnim(a);
      a.where = 'riding';
      const t = getComputedStyle(a.el).transform;
      const m = new DOMMatrix(t && t !== 'none' ? t : undefined);
      a.mover = this.follow(a.el, [{ x: m.e, y: m.f, k: m.a }, L.cab], this.lobbyRate(), () => {}, () => this.stepIntoCab(a, L.kd));
    }, Math.max(200, 420 / this.speed));
  }

  private stepIntoCab(a: Actor, kd: number) {
    const riders = this.doorEl.querySelector('.riders') as HTMLElement;
    const { w: cw, h: ch } = Scene.CAB;
    clearInterval(a.anim);
    a.el.remove();
    a.where = 'riding';
    const rd = this.sprite(riders, a.look, a.carry, cw / 2 - 28 * kd, ch - 2 - 96 * kd, kd);
    requestAnimationFrame(() => requestAnimationFrame(() => rd.moveTo(cw / 2 - 28 * kd, ch - 5 - 96 * kd, kd, 180)));
    const gen = this.gen;
    window.setTimeout(() => {
      if (gen !== this.gen) return;
      rd.still();
      if (a.final) {
        // the last one out: doors stay open, the cab lights up around them
        rd.el.classList.add('hero');
        this.doorEl.classList.add('hero');
        if (this.actors.get(a.i) === a) this.actors.delete(a.i);
        a.final();
        return;
      }
      this.closeElevator(0);
      window.setTimeout(() => {
        rd.stop();
        if (this.actors.get(a.i) === a) this.actors.delete(a.i);
      }, Math.max(260, 500 / this.speed) + 450);
    }, 200);
  }

  /** Caught: turn around from wherever they are and walk back to the desk. */
  comeBack(i: number, say: string, onSeated: () => void) {
    const a = this.actors.get(i);
    if (!a) return onSeated();
    if (a.goal === 'back' || a.where === 'riding') return;
    a.goal = 'back';
    a.waiting = false;
    a.onSeated = onSeated;
    const { pos, seg } = a.mover ? a.mover.stop() : { pos: a.F[0], seg: 0 };
    if (a.where === 'floor') {
      this.say(i, say);
      if (a.doorHeld) {
        a.doorHeld = false;
        this.closeDoor(250);
      }
      const back = [pos, ...a.F.slice(0, seg).reverse()];
      this.startAnim(a);
      a.mover = this.follow(a.el, back, this.floorRate(), () => {}, () => this.seated(a));
      return;
    }
    // in the lobby: walk back out through the glass door, then retrace the corridor
    const L = this.lobbyPts();
    this.openDoor();
    a.doorHeld = true;
    this.startAnim(a);
    a.mover = this.follow(a.el, [pos, L.sill], this.lobbyRate(), () => {}, () => {
      clearInterval(a.anim);
      a.el.remove();
      a.where = 'floor';
      const F = a.F;
      a.el = this.floorWalker(a.look, a.carry, say, F[F.length - 1]);
      a.doorHeld = false;
      this.closeDoor(Math.max(300, 600 / this.speed));
      this.startAnim(a);
      a.mover = this.follow(a.el, [...F].reverse(), this.floorRate(), () => {}, () => this.seated(a));
    });
  }

  private seated(a: Actor) {
    clearInterval(a.anim);
    a.el.remove();
    if (this.actors.get(a.i) === a) this.actors.delete(a.i);
    if (this.models[a.i]?.state === 'out') this.updateDesk(a.i, { state: 'work' });
    a.onSeated?.();
    if (a.pending) {
      const board = a.pending === 'board';
      window.setTimeout(() => this.goOut(a.i, a.look, a.pendingSay, a.carry, board, a.onDoor ?? undefined), 60);
    }
  }

  /** The winner leaves last: walk out, switch off the lights at the door, and stop in the open elevator. */
  finalExit(i: number, look: Look, say: string, onDoor: () => void, onInCab: () => void) {
    this.speed = 1.5;
    this.vanish(i); // if they were mid-walk when they won, start the final walk fresh from the desk
    if (this.models[i]) this.models[i].state = 'work';
    this.goOut(i, look, say, 'bag', true, onDoor);
    const a = this.actors.get(i);
    if (a) a.final = onInCab;
    else onInCab();
  }

  /** Gone without a walk (e.g. during a blackout). */
  vanish(i: number) {
    const a = this.actors.get(i);
    if (!a) return;
    a.mover?.stop();
    clearInterval(a.anim);
    a.el.remove();
    if (a.doorHeld) this.closeDoor(200);
    this.actors.delete(i);
  }

  /** Leave for good: walk all the way out and ride the elevator down. */
  walkOut(i: number, look: Look, say: string, onDoor?: () => void, carry: Carry = 'bag') {
    if (this.actors.has(i)) {
      if (say) this.say(i, say);
      const a = this.actors.get(i)!;
      if (onDoor && a.goal !== 'back') a.onDoor = onDoor;
      if (a.goal === 'back') {
        a.pending = 'board';
        a.pendingSay = say;
        if (onDoor) a.onDoor = onDoor;
      } else this.board(i);
      return;
    }
    this.goOut(i, look, say, carry, true, onDoor);
  }

  walkIn(i: number, look: Look, say: string, onArrive?: () => void, carry: Carry = 'coffee') {
    const pts = this.route(i);
    if (!pts) return;
    const inside = this.doorEl.querySelector('.inside') as HTMLElement;
    const riders = this.doorEl.querySelector('.riders') as HTMLElement;
    const { y: cy, w: cw, h: ch } = Scene.CAB;
    const k = this.doorScale();
    const kd = k * Scene.DEPTH;
    // the elevator arrives with them inside
    const rd = this.sprite(riders, look, carry, cw / 2 - 28 * kd, ch - 5 - 96 * kd, kd);
    rd.still();
    this.openElevator();
    const openMs = Math.max(260, 500 / this.speed);
    window.setTimeout(() => {
      rd.stop();
      const walkMs = Math.max(420, 1100 / this.speed);
      const sp = this.sprite(inside, look, carry, 44 - 28 * kd, cy + ch - 2 - 96 * kd, kd);
      this.closeElevator(walkMs * 0.5);
      this.openDoor();
      requestAnimationFrame(() => requestAnimationFrame(() => sp.moveTo(44 - 28 * k, 136 - 96 * k, k, walkMs)));
      window.setTimeout(() => {
        sp.stop();
        this.walk(pts.reverse(), look, say, carry, (_w, stop) => {
          stop();
          onArrive?.();
        });
        this.closeDoor(Math.max(400, 800 / this.speed));
      }, walkMs);
    }, openMs);
  }

  /** A speech bubble beside the elevator door (result screen). */
  doorSay(text: string) {
    this.doorEl.querySelector('.hero-say')?.remove();
    const b = document.createElement('div');
    b.className = 'hero-say';
    b.textContent = text;
    this.doorEl.appendChild(b);
  }

  /** rain streaks on the window (비가 온다) */
  setRain(on: boolean) {
    this.winEl.classList.toggle('raining', on);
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

  /** @param keepHero keep the last one out standing in the open, lit elevator (result screen) */
  reset(keepHero = false) {
    this.clearBubbles();
    this.gridEl.querySelectorAll('.walker').forEach((w) => w.remove());
    this.setRain(false);
    this.doorOpen = keepHero ? 1 : 0;
    this.doorEl.querySelectorAll('.in-walker').forEach((w) => {
      if (!(keepHero && w.classList.contains('hero'))) w.remove();
    });
    this.elevOpen = keepHero ? 1 : 0;
    this.doorEl.classList.toggle('elev-open', keepHero);
    this.doorEl.classList.toggle('hero', keepHero);
    this.doorEl.querySelector('.hero-say')?.remove();
    this.gen++;
    this.actors.forEach((a) => {
      clearInterval(a.anim);
      a.el.remove();
    });
    this.actors.clear();
    this.doorEl.querySelectorAll('.riders > *').forEach((w) => {
      if (!(keepHero && w.classList.contains('hero'))) w.remove();
    });
    this.renderDoor();
    this.setFinale(false);
    this.lightsOff(false);
    this.bannerEl.classList.remove('show');
  }
}
