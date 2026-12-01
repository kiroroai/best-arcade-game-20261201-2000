// A small seeded random number generator (xorshift32 with a splitmix-style seed mix):
// the same seed gives the same game, which is what makes the screenshot scenes repeatable.

export function createRandom(seed) {
  let a = (seed | 0) ^ 0x9e3779b9;
  if (a === 0) a = 0x2545f491;
  return function random() {
    a ^= a << 13;
    a ^= a >>> 17;
    a ^= a << 5;
    return (a >>> 0) / 4294967296;
  };
}

/** A random value in [min, max) from `random`. */
export function range(random, min, max) {
  return min + random() * (max - min);
}
