// A small seeded random number generator (mulberry32): the same seed gives the same
// stars, waves and gull hops, which is what makes the screenshot scenes repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fixed set of star positions for one seed, so the sky never re-rolls mid-game. */
export function makeStars(random, count, width, height) {
  const stars = [];
  for (let index = 0; index < count; index += 1) {
    stars.push({
      x: random() * width,
      y: random() * height,
      r: 0.6 + random() * 1.4,
      twinkle: random() * Math.PI * 2,
    });
  }
  return stars;
}

/** A fixed set of wave crest offsets, so the sea moves without changing shape. */
export function makeWaves(random, count, width) {
  const waves = [];
  for (let index = 0; index < count; index += 1) {
    waves.push({ x: random() * width, y: 0.15 + random() * 0.7, len: 26 + random() * 60, speed: 6 + random() * 14, phase: random() * Math.PI * 2 });
  }
  return waves;
}
