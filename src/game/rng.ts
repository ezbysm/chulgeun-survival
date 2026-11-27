/** mulberry32: small, fast, deterministic PRNG. Same seed => same game. */
export function createRng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng = {
    next,
    /** integer in [min, max] inclusive */
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    chance: (p: number) => next() < p,
    pick: <T>(arr: readonly T[]): T => arr[Math.floor(next() * arr.length)],
    weighted: <T>(items: readonly T[], weight: (x: T) => number): T => {
      const total = items.reduce((s, x) => s + weight(x), 0);
      let r = next() * total;
      for (const x of items) {
        r -= weight(x);
        if (r < 0) return x;
      }
      return items[items.length - 1];
    },
    shuffle: <T>(arr: readonly T[]): T[] => {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
  return rng;
}
export type Rng = ReturnType<typeof createRng>;

export function randomSeed(): number {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    return crypto.getRandomValues(new Uint32Array(1))[0];
  }
  return Math.floor(Math.random() * 2 ** 32);
}

export const seedToString = (seed: number) => (seed >>> 0).toString(16).toUpperCase().padStart(8, '0');
export const parseSeed = (s: string): number | null => (/^[0-9a-fA-F]{1,8}$/.test(s) ? parseInt(s, 16) >>> 0 : null);
