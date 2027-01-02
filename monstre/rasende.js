// Det siste en boss gjør: når den har en firedel av livet igjen, blir den rasende på ordentlig. Da slår den oftere, varsler kortere og løper fortere.
// Ved halv styrke har den alt brølt én gang og lært nye angrep, se rage i kampspill.js.
import { rules } from '../verden/nivaa.js';

export const LAST = 0.25;        // så mye av livet har den igjen da
const PAUSE = 0.6;               // ganger tiden mellom angrepene
const WARNING = 0.88;            // ganger varselet før et slag
const SHORTEST = 0.55;           // men varselet blir aldri kortere enn dette av denne grunn, så du alltid rekker å se slaget
const RUSH = 1.18;               // ganger farten når den jager
const BEAT = 1.1;                // så mange ganger i sekundet puster gløden. Den skal aldri blinke tre ganger eller mer
const GLOW = [0.075, 0.02, 0.0]; // oransje og svakere enn det røde varselet før et slag, så du ser forskjell

// På EASY blir den sint, men varselet er like langt som før.
const easy = () => rules().tough < 1;

// boss er et monster, kjempen eller blekkspruten.
export const pauseOf = (boss) => (!boss?.wild ? 1 : easy() ? 0.8 : PAUSE);
export const rushOf = (boss) => (boss?.wild ? (easy() ? 1.08 : RUSH) : 1);
// base er varselet ellers, der 1 er det vanlige.
export const warningOf = (boss, base = 1) => (!boss?.wild || easy() ? base : Math.min(base, Math.max(SHORTEST, base * WARNING)));

export const beatOf = (time) => 0.5 + 0.5 * Math.sin(time * BEAT * 2 * Math.PI);

// Gløden i kanten av kroppen.
export function glowOf(aura, time) {
  const k = 0.55 + 0.45 * beatOf(time);
  return aura.set(Math.max(aura.x, GLOW[0] * k), Math.max(aura.y, GLOW[1] * k), aura.z);
}
