/** Tiny 8-bit sound kit on WebAudio. No assets. */
type Note = [freq: number, dur: number];

class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  enabled = true;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmNext = 0;
  private tempo = 1;

  /** must be called from a user gesture */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType = 'square', vol = 0.12, slideTo?: number) {
    if (!this.ctx || !this.master || !this.enabled) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(this.master);
    o.start(start);
    o.stop(start + dur + 0.02);
  }
  private seq(notes: Note[], type: OscillatorType = 'square', vol = 0.12) {
    if (!this.ctx) return;
    let t = this.ctx.currentTime + 0.01;
    for (const [f, d] of notes) {
      if (f > 0) this.tone(f, t, d * 0.95, type, vol);
      t += d;
    }
  }

  door() { this.seq([[392, 0.06], [523, 0.06], [659, 0.06], [784, 0.12]], 'square', 0.08); }
  boing() { if (this.ctx) this.tone(620, this.ctx.currentTime, 0.28, 'square', 0.1, 140); }
  blip() { if (this.ctx) this.tone(880, this.ctx.currentTime, 0.05, 'square', 0.05); }
  alert() { this.seq([[988, 0.08], [0, 0.04], [988, 0.08], [0, 0.04], [988, 0.12]], 'square', 0.07); }
  tick() {
    if (!this.ctx || !this.master || !this.enabled) return;
    const len = Math.floor(this.ctx.sampleRate * 0.03);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    g.gain.value = 0.5;
    src.buffer = buf;
    src.connect(g).connect(this.master);
    src.start();
  }
  fanfare() {
    this.seq([[523, 0.12], [523, 0.12], [523, 0.12], [523, 0.36], [415, 0.36], [466, 0.36], [523, 0.24], [466, 0.12], [523, 0.6]], 'square', 0.09);
    this.seq([[262, 0.48], [0, 0.0], [208, 0.36], [233, 0.36], [262, 0.84]], 'triangle', 0.12);
  }

  // ── simple looping chiptune bass line ──
  private static BGM = [131, 0, 196, 0, 165, 0, 196, 0, 147, 0, 220, 0, 175, 0, 220, 196];
  bgmStart() {
    if (!this.ctx || this.bgmTimer != null) return;
    this.bgmNext = this.ctx.currentTime + 0.05;
    this.bgmStep = 0;
    this.bgmTimer = window.setInterval(() => this.bgmPump(), 50);
  }
  setTempo(fast: boolean) { this.tempo = fast ? 1.6 : 1; }
  private bgmPump() {
    if (!this.ctx) return;
    const stepDur = 0.2 / this.tempo;
    while (this.bgmNext < this.ctx.currentTime + 0.15) {
      const f = Sound.BGM[this.bgmStep % Sound.BGM.length];
      if (f) this.tone(f, this.bgmNext, stepDur * 0.8, 'triangle', 0.09);
      if (this.tempo > 1 && this.bgmStep % 2 === 0) this.tone(f ? f * 4 : 784, this.bgmNext, stepDur * 0.3, 'square', 0.025);
      this.bgmNext += stepDur;
      this.bgmStep++;
    }
  }
  bgmStop() {
    if (this.bgmTimer != null) clearInterval(this.bgmTimer);
    this.bgmTimer = null;
    this.tempo = 1;
  }
}
export const sound = new Sound();
