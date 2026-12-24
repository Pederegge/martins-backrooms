// Måtene et monster kan ta deg på. Tallene er i sekunder og meter.
//
// strike er når det griper tak og biter. Før det er det bare uhygge.
// path(t, u) sier hvor munnen er: gap foran øynene dine, up over dem, around rundt deg (1 er bak), roll opp ned (1 er helt),
// Med floor står det på gulvet (minus er nede i det) til lift går fra 0 til 1. room er hvor langt det er til veggen foran deg.
// lit er hvor godt du ser det, fra 0 til 1.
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
      lit: u < 0 ? 0 : 1, dim: u < 0 ? smooth(t, 0, 0.12) : 1 - 0.75 * smooth(u, 0, 0.12), hidden: t < 0.7,
    }),
  },

  // Det faller ned fra mørket, opp ned, og stopper med øynene rett foran dine. Så snurrer det rundt og biter.
  taket: {
    strike: 2.1, scream: 'hyl3', before: [[0.1, 'knurr'], [0.75, 'dunk'], [1.2, 'pustnær']],
    path: (t, u) => ({
      gap: u < 0 ? mix(0.95, 0.7, smooth(t, 1.1, 2.1)) : bite(u, 0.7), up: 0.32 * (1 - smooth(u, 0.05, 0.4)) + 6 * (1 - smooth(t, 0.3, 0.8)) + 0.12 * Math.sin(t * 9) * Math.exp(-3 * Math.max(0, t - 0.8)) * (t > 0.8),
      roll: 1 - smooth(u, 0.05, 0.4) + (u < 0 ? 0.05 * Math.sin(t * 3) : 0), hidden: t < 0.3, dim: 0.35,
    }),
  },

  // Det henger opp ned langt borte og kommer mot deg slik, med armene ut til sidene.
  opned: {
    strike: 1.9, scream: 'hyl', before: [[0, 'hvisk'], [0.9, 'knurr']],
    path: (t, u, room) => ({ gap: u < 0 ? mix(Math.min(4.5, Math.max(1, room - 0.5)), 0.8, smooth(t, 0.7, 1.9) ** 2) : bite(u, 0.8), up: 0.34 * (1 - smooth(u, 0, 0.3)), roll: 1, move: 'Svøm', speed: 2.5, dim: 0.3 }),
  },

  // Det står langt borte. Så er det plutselig nærmere, uten at du ser det gå. Tre hopp, og så er det her.
  teleport: {
    strike: 2.6, scream: 'hyl2', before: [[0, 'dunk'], [0.8, 'dunk'], [1.5, 'dunk'], [2.1, 'pustnær']],
    path: (t, u, room) => {
      const far = Math.min(6, Math.max(1.6, room - 0.5));
      const [gap, around] = t < 0.7 ? [far, 0] : t < 1.4 ? [mix(1, far, 0.6), 0.09] : t < 2.0 ? [mix(1, far, 0.28), -0.09] : [0.95, 0];
      return {
        gap: u < 0 ? gap : bite(u, 0.95), around: u < 0 ? around : 0, floor: 0, lift: smooth(t, 1.95, 2.0),
        hidden: (t > 0.62 && t < 0.8) || (t > 1.32 && t < 1.5) || (t > 1.92 && t < 2.1), dim: 0.3, speed: 0.4,
      };
    },
  },

  // Det graver seg opp av bakken et stykke unna, blir stående, og kaster seg mot deg.
  grav: {
    strike: 3.0, scream: 'hyl2', before: [[0, 'dunk'], [0.4, 'knurr'], [1.7, 'pustnær'], [2.35, 'tramp'], [2.6, 'tramp']],
    path: (t, u, room) => {
      const far = Math.min(3, Math.max(1.1, room - 0.6));
      return {
        gap: u < 0 ? mix(far, 1, smooth(t, 2.35, 3.0)) : bite(u, 1), floor: -2.3 * (1 - smooth(t, 0.2, 1.7)) + 0.03 * Math.sin(t * 26) * (t < 1.7),
        lift: smooth(u, -0.2, 0.1), move: t > 2.3 ? 'Løp' : 'Stå', speed: t < 1.7 ? 2.5 : 1.2, dim: 0.25,
      };
    },
  },

  // Det skyter opp av gulvet rett foran deg.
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

  // Hånden til det kjempestore romvesenet har deg. Det løfter deg opp til ansiktet, og kjenner etter hva du er.
  fanget: {
    strike: 1.7, scream: 'uhyre', before: [[0, 'slag'], [0.5, 'pustnær']], swallow: true,
    path: (t, u) => ({ gap: u < 0 ? mix(7, 2.4, smooth(t, 0.1, 1.6)) : mix(2.4, 0.25, smooth(u, 0.35, 1.05)), up: u < 0 ? mix(-2.5, -0.5, smooth(t, 0.1, 1.5)) : mix(-0.5, 0, smooth(u, 0, 0.6)), dim: 0.35 * smooth(t, 0, 0.4) }),
  },

  // Bare monster 2: saga starter i mørket, og hodet kommer ned ovenfra på den lange tentakelen, på skakke.
  sag: {
    strike: 2.5, scream: 'hyl3', before: [[0.1, 'sag'], [1.0, 'pustnær'], [1.5, 'sag']], only: 'sag',
    path: (t, u) => ({
      gap: u < 0 ? mix(2.6, 0.95, smooth(t, 0.7, 2.4)) : bite(u, 0.95), up: u < 0 ? mix(1.1, 0.1, smooth(t, 0.9, 2.4)) : 0.1 * (1 - smooth(u, 0, 0.3)),
      roll: u < 0 ? 0.10 * Math.sin(t * 1.9) : 0, hidden: t < 0.6, lit: u < 0 ? smooth(t, 0.6, 1.6) : 1, dim: 0.45,
    }),
  },
};

// Aldri den samme to ganger på rad. Noen hører til ett bestemt slag, og det bruker sin egen annenhver gang.
export function pick(last, kind) {
  const own = Object.keys(SCARES).find((n) => SCARES[n].only && SCARES[n].only === kind);
  if (own && own !== last && Math.random() < 0.6) return own;
  const names = Object.keys(SCARES).filter((n) => n !== last && !SCARES[n].swallow && !SCARES[n].only);
  return names[Math.floor(Math.random() * names.length)];
}
