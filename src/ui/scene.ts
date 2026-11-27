import { win, deskSvg, doorLobby, doorPanel, doorFrame, elevatorDoor, walker, skLogo, plant, corkBoard, SCENE, type Carry, type DeskLook, type Look } from '../render/pixel';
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

  /** Lobby walk from the threshold into the elevator; the cab doors close on them. */
  private ride(look: Look, carry: Carry, done: () => void) {
    const inside = this.doorEl.querySelector('.inside') as HTMLElement;
    const riders = this.doorEl.querySelector('.riders') as HTMLElement;
    const { x: cx, y: cy, w: cw, h: ch } = Scene.CAB;
    const k = this.doorScale();
    const kd = k * Scene.DEPTH;
    const sp = this.sprite(inside, look, carry, 44 - 28 * k, 136 - 96 * k, k);
    const walkMs = Math.max(420, 1100 / this.speed);
    this.openElevator();
    requestAnimationFrame(() => requestAnimationFrame(() => sp.moveTo(44 - 28 * kd, cy + ch - 2 - 96 * kd, kd, walkMs)));
    window.setTimeout(() => {
      // step into the cab: hand over to the riders layer (behind the cab doors)
      sp.stop();
      const rd = this.sprite(riders, look, carry, cw / 2 - 28 * kd, ch - 2 - 96 * kd, kd);
      requestAnimationFrame(() => requestAnimationFrame(() => rd.moveTo(cw / 2 - 28 * kd, ch - 5 - 96 * kd, kd, 180)));
      window.setTimeout(() => {
        rd.still();
        const closeMs = Math.max(260, 500 / this.speed);
        this.closeElevator(0);
        window.setTimeout(() => {
          rd.stop();
          done();
        }, closeMs + 450);
      }, 200);
      void cx;
    }, walkMs);
  }

  walkOut(i: number, look: Look, say: string, onDoor?: () => void, carry: Carry = 'bag') {
    const pts = this.route(i);
    if (!pts) return;
    let opened = false;
    const open = () => {
      if (!opened) {
        opened = true;
        this.openDoor();
      }
    };
    const last = pts.length - 1;
    this.walk(
      pts,
      look,
      say,
      carry,
      (_w, stop) => {
        open();
        onDoor?.();
        stop();
        // the glass doors close behind them while they head for the elevator
        this.closeDoor(Math.max(450, 900 / this.speed));
        this.ride(look, carry, () => {});
      },
      // the sensor sees them coming: open while they line up in front of the door
      (n, ms) => {
        if (n >= last - 1) open();
        else if (n === last - 2) window.setTimeout(open, Math.max(0, ms - 300));
      },
    );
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

  reset() {
    this.clearBubbles();
    this.gridEl.querySelectorAll('.walker').forEach((w) => w.remove());
    this.setRain(false);
    this.doorOpen = 0;
    this.doorEl.querySelectorAll('.in-walker').forEach((w) => w.remove());
    this.elevOpen = 0;
    this.doorEl.classList.remove('elev-open');
    this.renderDoor();
    this.setFinale(false);
    this.lightsOff(false);
    this.bannerEl.classList.remove('show');
  }
}
