// Seeded randomness for Gloamvault: one mulberry32 stream per run, so a seed
// rebuilds the same map, the same shuffles and the same enemy whims — which is
// what lets the screenshot scenes be staged exactly, run after run.

export function createRandom(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;

  function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function nextInt(min, max) {
    return min + Math.floor(nextFloat() * (max - min + 1));
  }

  function pick(list) {
    return list[Math.floor(nextFloat() * list.length)];
  }

  function shuffle(list) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(nextFloat() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // Weighted pick: entries are [value, weight] pairs.
  function weighted(pairs) {
    const total = pairs.reduce((sum, [, w]) => sum + w, 0);
    let roll = nextFloat() * total;
    for (const [value, w] of pairs) {
      roll -= w;
      if (roll <= 0) return value;
    }
    return pairs[pairs.length - 1][0];
  }

  return { nextFloat, nextInt, pick, shuffle, weighted };
}
