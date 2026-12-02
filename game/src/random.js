// A small seeded random number generator (mulberry32). The garden's weather and market
// prices come from one of these, so a seed always grows the same season: the screenshot
// scenes in shots.js replay exactly, and a player who restarts with the same seed can
// learn the season and plan around it.

export function makeRng(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** A float in [min, max). */
    range: (min, max) => min + next() * (max - min),
    /** An integer in [min, max], both ends included. */
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    /** One element of the list. */
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}
