// Døgnet over tretoppene: fargene på himmelen og lyset, og hvor lenge hver del varer.
import { MOODS } from './ruinlys.js';

// Sola kommer opp til høyre for fjellet, står høyest bak deg, og går ned over innsjøen til venstre.
export const [RISE, NOON, SET, MOON] = [[0.86, 0.1, -0.5], [0.25, 0.86, 0.42], [-0.46, 0.075, -0.88], [0.42, 0.42, -0.8]];
const mood = (name, more) => { MOODS[`krone-${name}`] = { thick: 0.0022, ...more }; return `krone-${name}`; };
const DAWN = mood('gry', { low: [0.42, 0.36, 0.44], glow: [1.35, 0.68, 0.4], high: [0.16, 0.24, 0.5], sun: [2.3, 1.2, 0.66], soft: [0.25, 0.26, 0.35], way: RISE });
export const MORNING = mood('morgen', { low: [0.46, 0.55, 0.6], glow: [1.1, 0.86, 0.6], high: [0.12, 0.33, 0.7], sun: [2.7, 2.0, 1.25], soft: [0.33, 0.38, 0.42], way: [0.8, 0.5, -0.1] });
const DAY = mood('dag', { low: [0.42, 0.58, 0.68], glow: [0.95, 0.9, 0.74], high: [0.07, 0.29, 0.72], sun: [2.8, 2.35, 1.6], soft: [0.36, 0.43, 0.46], way: NOON });
const GOLD = mood('gull', { low: [0.34, 0.39, 0.46], glow: [1.2, 0.66, 0.28], high: [0.09, 0.24, 0.54], sun: [2.8, 1.6, 0.7], soft: [0.31, 0.3, 0.34], way: [-0.6, 0.34, -0.6] });
const SUNSET = mood('kveld', { low: [0.33, 0.27, 0.38], glow: [1.5, 0.52, 0.17], high: [0.1, 0.14, 0.42], sun: [2.7, 1.05, 0.36], soft: [0.26, 0.2, 0.3], way: SET });
const DUSK = mood('skumring', { low: [0.17, 0.12, 0.24], glow: [0.62, 0.24, 0.26], high: [0.03, 0.04, 0.16], sun: [0, 0, 0], soft: [0.13, 0.14, 0.25], way: [-0.46, 0.02, -0.88] });
const DARK = mood('mork', { low: [0.05, 0.075, 0.14], glow: [0.09, 0.12, 0.2], high: [0.008, 0.014, 0.05], sun: [0, 0, 0], soft: [0.09, 0.12, 0.2], way: MOON });
const NIGHT = mood('natt', { low: [0.035, 0.065, 0.11], glow: [0.08, 0.14, 0.2], high: [0.005, 0.01, 0.038], sun: [0.34, 0.48, 0.7], soft: [0.085, 0.12, 0.185], way: MOON });
const EARLY = mood('for-gry', { low: [0.17, 0.16, 0.26], glow: [0.6, 0.3, 0.26], high: [0.03, 0.05, 0.18], sun: [0, 0, 0], soft: [0.13, 0.15, 0.24], way: [0.86, 0.02, -0.5] });

// [sekunder, fra, til, natt fra og til, dis fra og til, nordlys fra og til]
export const HOURS = [
  [35, DAWN, MORNING, 0, 0, 1, 0.7, 0, 0],
  [50, MORNING, DAY, 0, 0, 0.7, 0.2, 0, 0],
  [80, DAY, DAY, 0, 0, 0.2, 0.2, 0, 0],
  [45, DAY, GOLD, 0, 0, 0.2, 0.4, 0, 0],
  [45, GOLD, SUNSET, 0, 0, 0.4, 0.75, 0, 0],
  [40, SUNSET, DUSK, 0, 0.35, 0.75, 0.6, 0, 0],
  [28, DUSK, DARK, 0.35, 0.9, 0.6, 0.5, 0, 0],
  [28, DARK, NIGHT, 0.9, 1, 0.5, 0.45, 0, 0.8],
  [220, NIGHT, NIGHT, 1, 1, 0.45, 0.45, 0.8, 1],
  [22, NIGHT, DARK, 1, 0.9, 0.45, 0.7, 1, 0.2],
  [24, DARK, EARLY, 0.9, 0.35, 0.7, 1, 0.2, 0],
  [30, EARLY, DAWN, 0.35, 0, 1, 1, 0, 0],
];
export const STOPS = [0, 2, 4, 8];  // gry, dag, solnedgang og natt: dit går tiden når du slår på klokkespillet
export const HASTE = 16;
