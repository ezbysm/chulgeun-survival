/**
 * 8-bit sound kit on WebAudio. No assets: every sound and the soundtrack are synthesized.
 *
 * Soundtrack intensity levels (set by the game as the day goes on):
 *   0 day      — relaxed C-major bounce
 *   1 lunch    — lazy, half-time version of the day tune
 *   2 build-up — 17:00, minor key creeps in: bass + hats
 *   3 tense    — after 18:00: driving bass, arpeggios, drums
 *   4 crunch   — 3 people left: lead melody, faster
 *   5 finale   — last two: four-on-the-floor, fastest, siren counter-line
 */
type Note = [freq: number, dur: number];
export type MusicLevel = 0 | 1 | 2 | 3 | 4 | 5;

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

// chord tables: [bass root midi, arp tones midi]
const DAY: [number, number[]][] = [
  [48, [60, 64, 67, 72]], // C
  [45, [57, 60, 64, 69]], // Am
  [41, [53, 57, 60, 65]], // F
  [43, [55, 59, 62, 67]], // G
];
const DAY_MELODY = [
  [72, 0, 74, 0, 76, 0, 0, 0, 79, 0, 76, 0, 74, 0, 72, 0],
  [69, 0, 0, 0, 72, 0, 76, 0, 74, 0, 72, 0, 69, 0, 0, 0],
  [65, 0, 69, 0, 72, 0, 0, 0, 77, 0, 76, 0, 74, 0, 72, 0],
  [71, 0, 0, 0, 74, 0, 0, 0, 79, 0, 0, 0, 77, 0, 74, 0],
];
const TENSE: [number, number[]][] = [
  [45, [57, 60, 64, 69]], // Am
  [41, [53, 57, 60, 65]], // F
  [43, [55, 59, 62, 67]], // G
  [40, [52, 56, 59, 64]], // E (harmonic minor — G#)
];
const TENSE_MELODY = [
  [76, 0, 0, 76, 0, 0, 77, 0, 76, 0, 74, 0, 72, 0, 71, 0],
  [72, 0, 0, 72, 0, 0, 74, 0, 72, 0, 69, 0, 0, 0, 65, 0],
  [74, 0, 0, 74, 0, 0, 76, 0, 74, 0, 71, 0, 67, 0, 71, 0],
  [68, 0, 71, 0, 74, 0, 77, 0, 76, 0, 74, 0, 71, 0, 68, 0],
];
const BPM: Record<MusicLevel, number> = { 0: 112, 1: 92, 2: 126, 3: 144, 4: 160, 5: 178 };

class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  enabled = true;
  private timer: number | null = null;
  private step = 0;
  private next = 0;
  level: MusicLevel = 0;

  /** must be called from a user gesture */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.8;
      this.musicBus.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType = 'square', vol = 0.12, slideTo?: number, bus?: GainNode | null) {
    if (!this.ctx || !this.master || !this.enabled) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(bus ?? this.master);
    o.start(start);
    o.stop(start + dur + 0.02);
  }
  private hit(start: number, dur: number, vol: number, highpass: number, bus?: GainNode | null) {
    if (!this.ctx || !this.noise || !this.enabled) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = highpass;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f).connect(g).connect(bus ?? this.master!);
    src.start(start, Math.random() * 0.5);
    src.stop(start + dur + 0.02);
  }
  private seq(notes: Note[], type: OscillatorType = 'square', vol = 0.12) {
    if (!this.ctx) return;
    let t = this.ctx.currentTime + 0.01;
    for (const [f, d] of notes) {
      if (f > 0) this.tone(f, t, d * 0.95, type, vol);
      t += d;
    }
  }

  // ── sound effects ──
  door() { this.seq([[392, 0.06], [523, 0.06], [659, 0.06], [784, 0.12]], 'square', 0.08); }
  boing() { if (this.ctx) this.tone(620, this.ctx.currentTime, 0.28, 'square', 0.1, 140); }
  blip() { if (this.ctx) this.tone(880, this.ctx.currentTime, 0.05, 'square', 0.05); }
  alert() { this.seq([[988, 0.08], [0, 0.04], [988, 0.08], [0, 0.04], [988, 0.12]], 'square', 0.07); }
  chime() { this.seq([[784, 0.1], [659, 0.1], [523, 0.1], [659, 0.1], [784, 0.25]], 'triangle', 0.12); }
  tick() { if (this.ctx) this.hit(this.ctx.currentTime, 0.04, 0.5, 2000); }
  fanfare() {
    this.seq([[523, 0.12], [523, 0.12], [523, 0.12], [523, 0.36], [415, 0.36], [466, 0.36], [523, 0.24], [466, 0.12], [523, 0.6]], 'square', 0.09);
    this.seq([[262, 0.48], [208, 0.36], [233, 0.36], [262, 0.84]], 'triangle', 0.12);
  }

  // ── rain ambience: looping filtered noise ──
  private rainNode: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  setRain(on: boolean) {
    if (!this.ctx || !this.noise || !this.master) return;
    if (on && this.enabled && !this.rainNode) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.06, this.ctx.currentTime + 1.2);
      src.connect(lp).connect(gain).connect(this.master);
      src.start();
      this.rainNode = { src, gain };
    } else if ((!on || !this.enabled) && this.rainNode) {
      const { src, gain } = this.rainNode;
      gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.3);
      src.stop(this.ctx.currentTime + 1.5);
      this.rainNode = null;
    }
  }

  // ── soundtrack ──
  setLevel(level: MusicLevel) {
    this.level = level;
  }
  bgmStart() {
    if (!this.ctx || this.timer != null) return;
    this.next = this.ctx.currentTime + 0.05;
    this.timer = window.setInterval(() => this.pump(), 40);
  }
  bgmStop() {
    if (this.timer != null) clearInterval(this.timer);
    this.timer = null;
  }
  get playing() {
    return this.timer != null;
  }

  private pump() {
    if (!this.ctx) return;
    while (this.next < this.ctx.currentTime + 0.12) {
      this.playStep(this.step, this.next);
      this.next += 60 / BPM[this.level] / 4;
      this.step++;
    }
  }

  /** One 16th-note step. 16 steps per bar, 4 bars per loop. */
  private playStep(step: number, t: number) {
    const L = this.level;
    const bus = this.musicBus;
    const sd = 60 / BPM[L] / 4;
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;

    if (L <= 1) {
      const [root, arp] = DAY[bar];
      const half = L === 1;
      // bouncy bass on quarters (lunch: halves)
      if (s % (half ? 8 : 4) === 0) this.tone(mtof(root + (s % 8 === 4 ? 7 : 0)), t, sd * 3, 'triangle', 0.11, undefined, bus);
      // soft arpeggio on 8ths
      if (s % 2 === 0 && !half) this.tone(mtof(arp[(s / 2) % 4]), t, sd * 1.5, 'triangle', 0.035, undefined, bus);
      const m = DAY_MELODY[bar][s];
      if (m && (!half || s % 4 === 0)) this.tone(mtof(m), t, sd * (half ? 3 : 1.8), 'square', 0.03, undefined, bus);
      if (s % 4 === 2) this.hit(t, 0.02, 0.06, 7000, bus);
      return;
    }

    const [root, arp] = TENSE[bar];
    // bass: octave pump on 8ths (16ths in the finale)
    const pump = L >= 5 ? 1 : 2;
    if (s % pump === 0) this.tone(mtof(root + ((s / pump) % 2 ? 12 : 0)), t, sd * pump * 0.9, 'square', L >= 3 ? 0.07 : 0.06, undefined, bus);
    // hats
    const hatEvery = L >= 5 ? 1 : L >= 3 ? 2 : 4;
    if (s % hatEvery === 0) this.hit(t, 0.025, s % 4 === 2 ? 0.09 : 0.05, 8000, bus);
    if (L >= 3) {
      // kick + snare
      const kick = L >= 5 ? s % 4 === 0 : s === 0 || s === 8 || s === 10;
      if (kick) this.tone(150, t, 0.12, 'sine', 0.35, 40, bus);
      if (s === 4 || s === 12) this.hit(t, 0.1, 0.16, 1500, bus);
      // 16th arpeggio an octave up
      this.tone(mtof(arp[s % 4] + 12), t, sd * 0.8, 'square', 0.022, undefined, bus);
    } else if (s % 4 === 0) {
      // build-up: sparse ticking arp
      this.tone(mtof(arp[(s / 4) % 4] + 12), t, sd, 'triangle', 0.03, undefined, bus);
    }
    if (L >= 4) {
      const m = TENSE_MELODY[bar][s];
      if (m) this.tone(mtof(m), t, sd * 1.7, 'square', 0.045, undefined, bus);
    }
    if (L >= 5 && s % 8 === 0) {
      // siren counter-line
      this.tone(mtof(81), t, sd * 4, 'triangle', 0.035, mtof(bar % 2 ? 76 : 84), bus);
    }
  }
}
export const sound = new Sound();
