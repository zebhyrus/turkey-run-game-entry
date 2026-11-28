// Seeded random: the same seed stages the same run, so screenshots are repeatable.
export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function pick(rand, list) {
  return list[Math.floor(rand() * list.length)];
}

export function range(rand, low, high) {
  return low + rand() * (high - low);
}

export function chance(rand, p) {
  return rand() < p;
}
