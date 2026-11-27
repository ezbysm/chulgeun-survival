// Tuning helper: npx vite-node scripts/sim.ts
import { Game } from '../src/game/engine';
import { fmt } from '../src/game/time';
import type { Flavor } from '../src/game/events';
for (const f of ['mild', 'spicy', 'rtl'] as Flavor[]) {
  for (const n of [2, 4, 8, 12, 20, 30]) {
    const ends: number[] = [];
    let caught = 0, office = 0;
    for (let s = 0; s < 400; s++) {
      const g = new Game(Array.from({ length: n }, (_, i) => `P${i}`), f, s);
      const ev = g.runToEnd();
      ends.push(g.t);
      caught += g.totalCaught;
      office += ev.filter((e) => e.type === 'office').length;
    }
    ends.sort((a, b) => a - b);
    const q = (x: number) => fmt(ends[Math.floor(x * (ends.length - 1))]);
    console.log(f.padEnd(6), String(n).padStart(2), 'p10', q(0.1), 'med', q(0.5), 'p90', q(0.9), 'catch/g', (caught / 400).toFixed(1), 'office/g', (office / 400).toFixed(1));
  }
}
