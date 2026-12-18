/* Deterministic seeded PRNG helpers. The simulation never calls Math.random(). */

/** Fast, well-distributed 32-bit PRNG with a stateful closure. */
export function mulberry32(seed: number): () => number {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash a seed and counter into a well-mixed 32-bit unsigned integer. */
function hash32(seed: number, counter: number): number {
  let h = (seed ^ Math.imul(counter + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Advance a deterministic RNG slot on a state-like object.
 * Mutates `holder.rngCounter` and returns a float in [0, 1).
 */
export function rand(holder: { seed: number; rngCounter: number }): number {
  const value = hash32(holder.seed, holder.rngCounter) / 4294967296;
  holder.rngCounter = (holder.rngCounter + 1) >>> 0;
  return value;
}

/** Random chance helper using the stateful counter. */
export function chance(holder: { seed: number; rngCounter: number }, probability: number): boolean {
  if (probability <= 0) return false;
  if (probability >= 1) {
    holder.rngCounter = (holder.rngCounter + 1) >>> 0;
    return true;
  }
  return rand(holder) < probability;
}

/** Integer in [min, max] inclusive. */
export function randInt(holder: { seed: number; rngCounter: number }, min: number, max: number): number {
  if (max <= min) {
    holder.rngCounter = (holder.rngCounter + 1) >>> 0;
    return min;
  }
  return min + Math.floor(rand(holder) * (max - min + 1));
}

/** Pick one item from a non-empty list. */
export function pick<T>(holder: { seed: number; rngCounter: number }, items: readonly T[]): T {
  return items[Math.min(items.length - 1, Math.floor(rand(holder) * items.length))];
}
