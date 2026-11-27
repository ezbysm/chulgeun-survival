import { describe, expect, it } from 'vitest';
import { Game, decisiveMoment } from './engine';
import { FLAVORS } from './events';
import { createRng } from './rng';
import { josa } from './josa';

const names = (n: number) => Array.from({ length: n }, (_, i) => `P${i}`);

describe('Game', () => {
  it('is deterministic for the same seed', () => {
    const a = new Game(names(12), 'spicy', 1234).runToEnd();
    const b = new Game(names(12), 'spicy', 1234).runToEnd();
    expect(a).toEqual(b);
  });

  it('always ends with exactly one winner and everyone else gone', () => {
    for (const f of FLAVORS) {
      for (const n of [2, 3, 8, 20, 30]) {
        for (let seed = 0; seed < 40; seed++) {
          const g = new Game(names(n), f.id, seed);
          g.runToEnd();
          expect(g.done).toBe(true);
          expect(g.winner).not.toBeNull();
          expect(g.remaining.map((p) => p.id)).toEqual([g.winner]);
          expect(g.ranking).toHaveLength(n);
          expect(g.ranking[n - 1].id).toBe(g.winner);
          expect(decisiveMoment(g).length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('nobody leaves before 18:00 except via office events', () => {
    for (let seed = 0; seed < 50; seed++) {
      const g = new Game(names(20), 'spicy', seed);
      const ev = g.runToEnd();
      for (const e of ev) if (e.type === 'attempt') expect(e.t).toBeGreaterThanOrEqual(18 * 60);
    }
  });

  it('is roughly fair: every seat wins about equally often', () => {
    const n = 5;
    const wins = new Array(n).fill(0);
    const runs = 3000;
    for (let seed = 0; seed < runs; seed++) {
      const g = new Game(names(n), 'mild', seed * 7919 + 1);
      g.runToEnd();
      wins[g.winner!]++;
    }
    for (const w of wins) expect(Math.abs(w / runs - 1 / n)).toBeLessThan(0.035);
  });

  it('lands in the target play length (most games end between 20:00 and 01:30)', () => {
    for (const n of [4, 12, 20, 30]) {
      const ends: number[] = [];
      for (let seed = 0; seed < 300; seed++) {
        const g = new Game(names(n), 'spicy', seed);
        g.runToEnd();
        ends.push(g.t);
      }
      ends.sort((a, b) => a - b);
      const median = ends[Math.floor(ends.length / 2)];
      expect(median).toBeGreaterThan(20 * 60);
      expect(median).toBeLessThan(25.5 * 60);
      // long tail stays bounded: 99% of games are over by 01:00
      expect(ends[Math.floor(ends.length * 0.99)]).toBeLessThan(25 * 60);
    }
  });
});

describe('office events', () => {
  it('never extends a meeting from 18:00 on', () => {
    for (const f of ['mild', 'spicy'] as const) {
      for (let seed = 0; seed < 400; seed++) {
        const ev = new Game(names(20), f, seed).runToEnd();
        for (const e of ev) if (e.type === 'office' && e.id === 'meeting') expect(e.t).toBeLessThan(18 * 60);
      }
    }
  });
});

describe('team dinner', () => {
  const dinnerSeeds = (n: number, flavor: 'mild' | 'spicy', want: number) => {
    const out: number[] = [];
    for (let seed = 0; out.length < want && seed < 20000; seed++) if (new Game(names(n), flavor, seed).dinner) out.push(seed);
    return out;
  };

  it('is rare (a few percent of games)', () => {
    for (const f of ['mild', 'spicy'] as const) {
      let hits = 0;
      for (let seed = 0; seed < 4000; seed++) if (new Game(names(10), f, seed).dinner) hits++;
      expect(hits / 4000).toBeGreaterThan(0.01);
      expect(hits / 4000).toBeLessThan(0.1);
    }
  });

  it('nobody leaves between the announcement and 18:00; everyone goes; a few come back', () => {
    for (const n of [3, 8, 20]) {
      for (const seed of dinnerSeeds(n, 'spicy', 60)) {
        const g = new Game(names(n), 'spicy', seed);
        const { notice } = g.dinner!;
        let goneAtNotice = -1;
        while (g.t < 18 * 60 && !g.done) {
          g.step();
          if (g.t === notice) goneAtNotice = g.goneCount;
          if (g.t >= notice) expect(g.goneCount).toBe(goneAtNotice);
        }
        const here = g.remaining.length;
        expect(g.people.filter((p) => p.state === 'dinner').length).toBe(here);
        const ev = g.runToEnd();
        const back = ev.filter((e) => e.type === 'dinnerBack').map((e) => (e as { who: number }).who);
        expect(back.length).toBeGreaterThanOrEqual(Math.min(2, here));
        expect(back.length).toBeLessThanOrEqual(4);
        expect(back).toContain(g.winner);
      }
    }
  });
});

describe('lunch', () => {
  it('everyone leaves at 12:00 and returns (or escapes) by 13:45', () => {
    let escapes = 0;
    for (let seed = 0; seed < 200; seed++) {
      const g = new Game(names(10), 'spicy', seed);
      while (g.t < 12 * 60) g.step();
      expect(g.people.every((p) => p.state === 'lunch')).toBe(true);
      while (g.t < 13 * 60 + 45 && !g.done) g.step();
      expect(g.people.some((p) => p.state === 'lunch')).toBe(false);
      const gone = g.people.filter((p) => p.state === 'gone').length;
      expect(gone).toBeLessThanOrEqual(2);
      escapes += gone;
    }
    expect(escapes).toBeGreaterThan(0);
  });

  it('never lets lunch escapes decide the game', () => {
    for (let seed = 0; seed < 300; seed++) {
      const g = new Game(names(3), 'spicy', seed);
      while (g.t < 14 * 60) g.step();
      expect(g.remaining.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('rng', () => {
  it('produces values in [0,1)', () => {
    const r = createRng(42);
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('josa', () => {
  it('picks the right particle', () => {
    expect(josa('민준', '이/가')).toBe('민준이');
    expect(josa('서연', '은/는')).toBe('서연은');
    expect(josa('하은', '을/를')).toBe('하은을');
    expect(josa('지호', '이/가')).toBe('지호가');
    expect(josa('수아', '과/와')).toBe('수아와');
  });
});
