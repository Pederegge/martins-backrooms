// Måtene et monster kan ta deg på. Tallene er i sekunder og meter.
//
// Alt i rommet blir stille med en gang. strike er når det griper tak. Før det er det bare uhygge, og like før
// kommer en pause som er ulik fra gang til gang, så man aldri vet når det smeller. hold er den lengste pausen.
// path(t, u) sier hvor munnen er: gap foran øynene dine, up over dem, around rundt deg (1 er bak), roll opp ned (1 er helt),
// Med floor står det på gulvet (minus er nede i det) til lift går fra 0 til 1. room er hvor langt det er til veggen foran deg.
// lit er hvor godt du ser det, fra 0 til 1. Med black er alt annet enn monsteret helt svart.
// size er hvor stort det er, og dim er hvor mørkt rommet er. u er tiden etter strike, og er under null før det.
// before er lydene på vei dit: når, hvilken, hvor sterk og i hvilket øre (-1 er venstre).
// Rommet blir mørkt og lyst igjen høyst to ganger i løpet av fem sekunder. Det skal aldri blinke mer enn tre ganger i sekundet.
import { MathUtils } from 'three';

const smooth = MathUtils.smoothstep;
const mix = MathUtils.lerp;

// Selve angrepet: på et øyeblikk er det helt oppi ansiktet. Så hugger det tre ganger, og den siste gangen blir det der.
export const BITES = [0.05, 0.62, 1.12];
const maul = (u, from) => {
  if (u < 0.34) return mix(from, 0.2, smooth(u, 0, 0.07));
  if (u < 0.66) return u < 0.55 ? mix(0.2, 0.55, smooth(u, 0.34, 0.52)) : mix(0.55, 0.15, smooth(u, 0.55, 0.62));
  return u < 1.03 ? mix(0.15, 0.42, smooth(u, 0.7, 0.95)) : mix(0.42, 0.13, smooth(u, 1.03, 1.12));
};
const still = (u) => (u < 0 ? { move: 'Stå', speed: 0 } : {});

export const SCARES = {
  // Det stopper midt i steget. Helt stille. Så er det over deg.
  bitt: { strike: 0.55, hold: 0.7, scream: 'skrik', path: (t, u) => ({ gap: maul(u, 1.1), rush: smooth(u, 0, 0.06), dim: 0.75 * smooth(t, 0, 0.1), front: u >= 0, ...still(u) }) },

  // Lyset går. Du hører det i det ene øret, så i det andre. Så ser du øynene.
  morket: {
    strike: 3.0, hold: 1.2, scream: 'skrik2', before: [[0, 'dunk', 0.8], [0.7, 'mumle', 0.5, -1], [1.7, 'pustnær', 1, 1], [2.3, 'pustnær', 0.8, 0.3]],
    path: (t, u) => ({ gap: u < 0 ? mix(3, 0.7, smooth(t, 1.9, 2.9)) : maul(u, 0.7), up: 0.1 * (1 - smooth(u, 0, 0.1)), roll: u < 0 ? 0.06 * Math.sin(t * 1.7) : 0, lit: u < 0 ? 0 : 1, black: t > 0.1, hidden: t < 1.8, ...still(u) }),
  },

  // Mørkt. Når du ser igjen, er ansiktet rett foran ditt. Det gjør ingenting. Det bare ser.
  stirr: {
    strike: 3.1, hold: 1.4, scream: 'skrik3', before: [[0, 'dunk', 0.9], [0.5, 'negler', 0.7, -0.8]],
    path: (t, u) => ({ gap: u < 0 ? 0.46 : maul(u, 0.46), roll: u < 0 ? 0.13 * smooth(t, 2.0, 3.1) : 0, black: t > 0.1, hidden: t < 1.55, lit: u < 0 ? 0.32 * smooth(t, 1.55, 1.8) : 1, ...still(u) }),
  },

  // Det høres ut som det går over. Alt er som før. Så faller det over deg ovenfra.
  falsk: {
    strike: 3.0, hold: 1.3, scream: 'skrik', before: [[0, 'dunk', 0.8], [0.3, 'mumle', 0.6, 1], [1.1, 'pustnær', 1, -1]],
    path: (t, u) => ({ gap: maul(u, 0.35), up: 3 * (1 - smooth(u, 0, 0.09)), roll: 1 - smooth(u, 0.36, 0.52), hidden: u < 0, dim: u < 0 ? smooth(t, 0, 0.12) - 0.85 * smooth(t, 1.9, 2.3) : 1 }),
  },

  // Det faller ned fra mørket, opp ned, og blir hengende med øynene rett foran dine.
  taket: {
    strike: 2.2, hold: 1.0, scream: 'skrik3', before: [[0.1, 'negler', 0.8], [0.75, 'dunk', 0.9], [1.3, 'pustnær', 0.9]],
    path: (t, u) => ({
      gap: u < 0 ? mix(0.95, 0.5, smooth(t, 1.1, 2.1)) : maul(u, 0.5), up: 0.2 * (1 - smooth(u, 0.36, 0.5)) + 6 * (1 - smooth(t, 0.55, 0.78)) + 0.12 * Math.sin(t * 9) * Math.exp(-3 * Math.max(0, t - 0.8)) * (t > 0.8),
      roll: 1 - smooth(u, 0.36, 0.52) + (u < 0 ? 0.04 * Math.sin(t * 2) : 0), hidden: t < 0.5, dim: 0.92, lit: u < 0 ? 0.45 : 1,
    }),
  },

  // Det henger opp ned langt borte og kommer mot deg slik, med armene ut til sidene.
  opned: {
    strike: 2.0, hold: 0.5, scream: 'skrik', before: [[0, 'mumle', 0.6, -0.6], [0.4, 'sug', 1]],
    path: (t, u, room) => ({ gap: u < 0 ? mix(Math.min(5, Math.max(1, room - 0.5)), 0.6, smooth(t, 1.0, 2.0) ** 3) : maul(u, 0.6), up: 0.3 * (1 - smooth(u, 0, 0.1)), roll: 1 - smooth(u, 0.36, 0.5), move: 'Svøm', speed: 3.5, dim: 0.85, lit: u < 0 ? 0.6 : 1 }),
  },

  // Det står langt borte. Så er det plutselig nærmere, uten at du ser det gå. Tre hopp, og så er det borte.
  teleport: {
    strike: 3.1, hold: 1.2, scream: 'skrik2', before: [[0, 'dunk', 0.7], [0.8, 'dunk', 0.85], [1.5, 'dunk', 1], [2.2, 'pustnær', 1, -1]],
    path: (t, u, room) => {
      const far = Math.min(6, Math.max(1.6, room - 0.5));
      const [gap, around] = t < 0.7 ? [far, 0] : t < 1.4 ? [mix(1, far, 0.6), 0.09] : [mix(1, far, 0.2), -0.07];
      return {
        gap: u < 0 ? gap : maul(u, 0.3), around: u < 0 ? around : 0, floor: 0, lift: u < 0 ? 0 : 1,
        hidden: (t > 0.62 && t < 0.8) || (t > 1.32 && t < 1.5) || (t > 2.1 && u < 0), dim: 0.7, ...still(u),
      };
    },
  },

  // Det graver seg opp av bakken et stykke unna, blir stående, og kaster seg mot deg.
  grav: {
    strike: 3.0, hold: 0.15, scream: 'skrik2', before: [[0, 'dunk', 0.9], [0.3, 'knurr', 1], [1.5, 'negler', 0.7], [2.45, 'tramp', 1], [2.65, 'tramp', 1], [2.82, 'tramp', 1]],
    path: (t, u, room) => {
      const far = Math.min(3.5, Math.max(1.1, room - 0.6));
      return {
        gap: u < 0 ? mix(far, 0.8, smooth(t, 2.45, 3.0) ** 2) : maul(u, 0.8), floor: -2.3 * (1 - smooth(t, 0.2, 1.5)) + 0.03 * Math.sin(t * 26) * (t < 1.5),
        lift: smooth(u, -0.12, 0.04), move: t > 2.4 ? 'Løp' : 'Stå', speed: t < 1.5 ? 2.5 : t < 2.4 ? 0 : 1.7, dim: 0.7,
      };
    },
  },

  // Det skyter opp av gulvet rett foran deg.
  gulvet: {
    strike: 1.5, hold: 1.3, scream: 'skrik3', before: [[0, 'dunk', 1], [0.35, 'negler', 0.9]],
    path: (t, u) => ({ gap: maul(u, 0.3), up: mix(-2.4, 0, smooth(u, 0, 0.09)), hidden: u < 0, dim: 0.88 }),
  },

  // Du hører at noen hvisker bak deg. I det ene øret, så i det andre.
  bak: {
    strike: 3.2, hold: 1.4, scream: 'skrik', before: [[0.1, 'mumle', 0.8, 1], [1.7, 'mumle', 0.9, -1], [2.7, 'pustnær', 1, -1]],
    path: (t, u) => ({ gap: u < 0 ? 0.7 : maul(u, 0.35), hidden: u < 0, around: 0.5 * (1 - smooth(u, 0, 0.07)), dim: 0.9 * smooth(t, 0, 0.5) }),
  },

  // Prank-husene: det er så stort at det svelger deg hel.
  slukt: {
    strike: 0.8, hold: 0.8, scream: 'skrik2', before: [[0, 'dunk', 1]], swallow: true,
    path: (t, u) => ({ gap: u < 0 ? 2.4 : mix(mix(2.4, 0.6, smooth(u, 0, 0.12)), -0.35, smooth(u, 0.8, 1.15)), size: mix(1.3, 2.4, smooth(u, 0, 0.9)), hidden: u < 0, black: true }),
  },

  // Hånden til det kjempestore romvesenet har deg. Det løfter deg opp til ansiktet, og kjenner etter hva du er.
  fanget: {
    strike: 1.9, hold: 0.8, scream: 'skrik2', before: [[0, 'slag', 1], [0.2, 'uhyre', 0.9], [1.3, 'pustnær', 1]], swallow: true, calm: true,
    path: (t, u) => ({ gap: u < 0 ? mix(7, 2.0, smooth(t, 0.1, 1.6)) : mix(2.0, 0.2, smooth(u, 0.02, 0.16) * 0.55 + 0.45 * smooth(u, 0.7, 1.1)), up: u < 0 ? mix(-2.5, -0.5, smooth(t, 0.1, 1.5)) : mix(-0.5, 0, smooth(u, 0, 0.3)), dim: 0.9 * smooth(t, 0, 0.4) }),
  },

  // Ålen stuper rett over deg med kjeften på vidt gap. Så blir det svart, for du er inni den.
  svelget: {
    strike: 0.5, hold: 0.3, scream: 'skrik2', before: [[0, 'sug', 1], [0.1, 'dyp', 1]], swallow: true,
    path: (t, u) => ({ gap: u < 0 ? mix(3.4, 1.1, smooth(t, 0, 0.5)) : mix(1.1, 0.42, smooth(u, 0, 0.09)) - 0.95 * smooth(u, 1.02, 1.25), up: -0.04, roll: u < 0 ? 0 : 0.05 * Math.sin(u * 9), dim: 0.8 * smooth(t, 0, 0.1), rush: smooth(t, 0, 0.12), front: true }),
  },

  // Bare monster 2: saga starter i mørket, og hodet kommer ned ovenfra på den lange tentakelen, på skakke.
  sag: {
    strike: 2.9, hold: 0.9, scream: 'skrik3', before: [[0.1, 'sag', 0.8, 1], [1.2, 'mumle', 0.6, -1], [1.7, 'sag', 1, 0.4]], only: 'sag',
    path: (t, u) => ({
      gap: u < 0 ? mix(2.6, 0.6, smooth(t, 1.0, 2.7)) : maul(u, 0.6), up: u < 0 ? mix(1.1, 0.08, smooth(t, 1.2, 2.7)) : 0.08 * (1 - smooth(u, 0, 0.2)),
      roll: u < 0 ? 0.10 * Math.sin(t * 1.9) : 0, hidden: t < 0.9, lit: u < 0 ? 0.4 * smooth(t, 0.9, 2.2) : 1, black: t > 0.1,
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
