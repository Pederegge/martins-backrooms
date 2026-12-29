// Hva du er når du er vakt i ESCAPE: vakten på øya, eller et av monstrene du har låst opp. Du velger det ved portalen.
// Alle er like raske, kaster det samme nettet og har det samme hornet, så valget er bare for moro og endrer ikke hvor vanskelig det er for apene.
// Valget er ditt eget. Det sendes ikke til vennene slik valgene i valg.js gjør, for alle er vakt etter tur.
import { beasts } from './figurer.js';
import { onFresh } from './friskt.js';
import { TESTING } from './tester.js';

const STORE = `chimps.romningsvakt${TESTING ? '.test' : ''}`;
const USUAL = 'vakt';

const read = () => { try { return localStorage.getItem(STORE); } catch { return null; } };
let mine = read();
onFresh(() => { mine = null; });

export const guardKinds = () => [USUAL, ...beasts().map((f) => f.id).filter((id) => id !== USUAL)];
export const guardKind = () => (guardKinds().includes(mine) ? mine : USUAL);
export function beGuard(id) {
  mine = id;
  try { localStorage.setItem(STORE, id); } catch { /* da gjelder det til siden lukkes */ }
}
