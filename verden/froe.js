// Det som er tilfeldig, men likt hos alle: en bane som lages på nytt hver gang, har et tall med seg, som «uendelig:4711». Samme tall gir samme bane, så venner kan stå på den samme.
export const newSeed = () => 1 + Math.floor(Math.random() * 999999);

// Kjører make med tilfeldige tall som kommer fra seed. make må være ferdig med en gang, uten å vente på noe.
export function same(seed, make) {
  const { random } = Math;
  let n = seed;
  Math.random = () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return make(); } finally { Math.random = random; }
}
