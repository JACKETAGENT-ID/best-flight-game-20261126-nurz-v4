// Seeded deterministic random numbers (mulberry32) for the Monsoon Lifeline delta.
// Every run with the same seed builds the same river, villages and weather.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickRng(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function rangeRng(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

// Deterministic 1-D value noise used for the delta's banks and cloud shapes.
export function makeNoise1D(seed) {
  const rng = makeRng(seed);
  const table = new Float64Array(256);
  for (let i = 0; i < 256; i++) table[i] = rng();
  function at(x) {
    const xi = Math.floor(x);
    const xf = x - xi;
    const a = table[((xi % 256) + 256) % 256];
    const b = table[(((xi + 1) % 256) + 256) % 256];
    const u = xf * xf * (3 - 2 * xf);
    return a + (b - a) * u;
  }
  return at;
}
