// Måtene et monster kan ta deg på. Tallene er i sekunder og meter.
//
// strike er når det griper tak og biter. Før det er det bare uhygge.
// path(t, u) sier hvor munnen er: gap foran øynene dine, up over dem, around rundt deg (1 er bak), roll opp ned (1 er helt),
// size er hvor stort det er, og dim er hvor mørkt rommet er. u er tiden etter strike, og er under null før det.
// Rommet blir mørkt og lyst igjen høyst to ganger i løpet av fem sekunder. Det skal aldri blinke mer enn tre ganger i sekundet.
import { MathUtils } from 'three';

const smooth = MathUtils.smoothstep;
const mix = MathUtils.lerp;

// Selve angrepet: opp i ansiktet, tak i hodet, og så biter det på 1,08.
const bite = (u, from, last = 0.11) => mix(mix(from, 0.42, smooth(u, 0.05, 0.3)), last, smooth(u, 0.88, 1.08));

export const SCARES = {
  // Rett på.
  bitt: { strike: 0, scream: 'hyl', path: (t, u) => ({ gap: bite(u, 0.8), rush: smooth(t, 0, 0.25) }) },

  // Lyset går. Bare øynene synes, og de kommer nærmere.
  morket: {
    strike: 2.3, scream: 'hyl2', before: [[0, 'dunk'], [0.5, 'pustnær'], [1.3, 'pustnær']],
    path: (t, u) => ({
      gap: u < 0 ? mix(5, 1.5, smooth(t, 0.7, 2.2)) : bite(u, 1.5),
      up: u < 0 ? 0.25 : mix(0.25, 0, smooth(u, 0, 0.2)), roll: u < 0 ? 0.09 * Math.sin(t * 2.4) : 0,
      dim: u < 0 ? smooth(t, 0, 0.12) : 1 - 0.75 * smooth(u, 0, 0.12), hidden: t < 0.7,
    }),
  },

  // Det blir helt stille. Så kommer det ned fra taket, opp ned.
  taket: {
    strike: 1.5, scream: 'hyl3', before: [[0.15, 'knurr']],
    path: (t, u) => ({ gap: u < 0 ? 0.85 : bite(u, 0.85), up: mix(1.7, 0, smooth(t, 0.35, 1.35)), roll: 1, hidden: t < 0.35, dim: 0.35 }),
  },

  // Det reiser seg opp av gulvet rett foran deg.
  gulvet: {
    strike: 1.25, scream: 'hyl2', before: [[0, 'dunk'], [0.3, 'knurr']],
    path: (t, u) => ({ gap: u < 0 ? 0.95 : bite(u, 0.95), up: mix(-2.1, 0, smooth(t, 0.2, 1.2)), hidden: t < 0.2, dim: 0.3 }),
  },

  // Du hører at det puster bak deg.
  bak: {
    strike: 1.9, scream: 'hyl3', before: [[0.1, 'hvisk'], [1.0, 'pustnær']],
    path: (t, u) => ({ gap: u < 0 ? 0.7 : bite(u, 0.7), around: 1 - smooth(u, -0.3, 0.08), up: 0.1 * (1 - smooth(u, -0.3, 0)), dim: 0.45 * smooth(t, 0, 0.5) }),
  },

  // Prank-husene: det er så stort at det svelger deg hel.
  slukt: {
    strike: 0.35, scream: 'hyl2', before: [[0, 'dunk']], swallow: true,
    path: (t, u) => ({ gap: u < 0 ? 2.4 : mix(mix(2.4, 0.7, smooth(u, 0, 0.35)), -0.35, smooth(u, 0.7, 1.05)), size: mix(1.2, 2.3, smooth(u, 0, 0.9)), hidden: t < 0.12, dim: 0.2 }),
  },
};

// Aldri den samme to ganger på rad.
export function pick(last) {
  const names = Object.keys(SCARES).filter((n) => n !== last && !SCARES[n].swallow);
  return names[Math.floor(Math.random() * names.length)];
}
