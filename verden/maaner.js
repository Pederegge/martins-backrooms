// Hver boss i Boss rush og Gladiator har sin egen måne, bare på Quest 3. Når en boss slippes løs, blir det mørkt et øyeblikk. Så vokser månen over porten fram i fargen hans,
// og lyset i hele The Colosseum følger etter. Når han er slått, blir månen liten og hvit igjen. Alt er regnet i himmelen som er der fra før, så det koster ingen nye kall.
import { shared } from './flater.js';

// moon er fargen, size er hvor stor månen blir, dark er hvor formørket den er, og shade og bright er fargen i skyggene og i lyset på sanden og murene.
const warm = { shade: [1.28, 0.9, 0.72], bright: [1.12, 0.95, 0.8] }, red = { shade: [1.5, 0.68, 0.66], bright: [1.18, 0.84, 0.78] }, green = { shade: [0.78, 1.25, 0.72], bright: [0.9, 1.1, 0.8] };
const cold = { shade: [0.66, 1.08, 1.3], bright: [0.82, 1.03, 1.14] }, violet = { shade: [1.08, 0.72, 1.42], bright: [1.02, 0.86, 1.18] };
const OMENS = {
  golemboss: { moon: [1, 0.72, 0.4], size: 1.5, ...warm }, sagboss: { moon: [1, 0.42, 0.14], size: 1.6, ...warm }, bamseboss: { moon: [1, 0.4, 0.66], size: 1.7, shade: [1.25, 0.75, 1.05], bright: [1.1, 0.88, 0.98] },
  edderkoppboss: { moon: [0.5, 1, 0.3], size: 1.7, ...green }, krabbeboss: { moon: [1, 0.3, 0.1], size: 1.8, ...warm }, kraken: { moon: [0.25, 0.95, 0.9], size: 2.5, ...cold },
  bukkboss: { moon: [1, 0.76, 0.2], size: 1.9, ...warm }, skjoldboss: { moon: [1, 0.16, 0.08], size: 1.9, ...red }, sagmannboss: { moon: [1, 0.24, 0.08], size: 1.9, dark: 1, ...red },
  ormboss: { moon: [1, 0.86, 0.34], size: 2.1, ...warm }, flaggermusboss: { moon: [0.62, 0.3, 1], size: 2.1, dark: 1, ...violet }, mutantboss: { moon: [0.66, 1, 0.12], size: 2.2, ...green },
  romboss: { moon: [0.3, 0.75, 1], size: 2.3, dark: 1, ...cold }, kjempeboss: { moon: [1, 0.5, 0.14], size: 2.4, dark: 1, ...warm }, titan: { moon: [1, 0.1, 0.04], size: 2.8, ...red },
};
const OTHER = { moon: [1, 0.3, 0.14], size: 1.8, ...red }; // sjefene i Gladiator som ikke har sin egen
const HUSH = 0.9;  // sekunder det er mørkt før månen vokser fram

export function omens(atmosphere) {
  const { game, recipe } = atmosphere, { uOmen, uOmenMoon } = shared, dim = (v) => (v ?? [1, 1, 1]).map((n) => n * 0.5);
  let now = null, clock = 0;
  uOmen.value.set(1, 1, 1, 0); uOmenMoon.value.set(1, 0, 0, 0);
  return (delta) => {
    const c = game.quest?.chapter, who = c?.state === 'slag' ? c.boss?.kind ?? c.chief?.kind ?? null : null;
    if (who !== now) { now = who; clock = 0; }
    clock += delta;
    const omen = now && (OMENS[now] ?? OTHER), hush = omen && clock < HUSH, k = 1 - Math.exp(-delta * 1.5), m = uOmenMoon.value, o = uOmen.value;
    atmosphere.omen = !omen ? null : hush ? (omen.still ??= { shade: dim(recipe.shade), bright: dim(recipe.bright) }) : omen;
    if (omen && o.w < 0.05) { [o.x, o.y, o.z] = omen.moon; }
    else if (omen) { o.x += (omen.moon[0] - o.x) * k; o.y += (omen.moon[1] - o.y) * k; o.z += (omen.moon[2] - o.z) * k; }
    o.w += ((omen && !hush ? 1 : 0) - o.w) * k;
    m.x += ((omen && !hush ? omen.size : 1) - m.x) * k * 0.7;
    m.y += ((omen && !hush ? omen.dark ?? 0 : 0) - m.y) * k;
    const t = omen ? clock - HUSH : -1; m.z = t > 0 && t < 2.4 ? Math.sin(Math.min(1, t / 0.5) * Math.PI / 2) * (1 - t / 2.4) : 0; // ett glimt, aldri flere
  };
}
