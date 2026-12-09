/** Random source injected into the domain. */
export interface Random {
  /** Integer in [0, bound). */
  nextInt(bound: number): number;
}

export const systemRandom: Random = {
  nextInt: (bound) => Math.floor(Math.random() * bound),
};

/** Deterministic seeded generator (mulberry32). */
export function seededRandom(seed: number): Random {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { nextInt: (bound) => Math.floor(next() * bound) };
}
