// Bildene av banene man kan velge, til panelet ved portalen og tavla inne på banen. De er tatt i spillet av verktoy/banebilder.cjs.
// Et nytt bilde av en bane: node verden/verktoy/banebilder.cjs <banen>
import { PLACES, nameOf } from './portalbilde.js';

// Nummeret på bildet av hver bane. En bane uten bilde her får det som står i portalen til modusen med det samme navnet.
const FILES = { bunker: 1, betong: 1, gule: 1, romskip: 1, kopiene: 1, bum: 2, arena: 1, jungelen: 2, ruinbyen: 1, oya: 1, basseng: 1, villmark: 1, romning: 1 };

const got = new Map();
function image(key) {
  if (!got.has(key)) {
    const name = FILES[key] ? `bane-${key}-${FILES[key]}` : PLACES[key] ? nameOf(key) : null;
    got.set(key, name && Object.assign(new Image(), { src: new URL(`./bilder/${name}.webp`, import.meta.url).href }));
  }
  return got.get(key);
}

// Henter bildene på forhånd, så de er der når du blar.
export const fetchViews = (keys) => { for (const key of keys) image(key); };

// Maler bildet så det fyller feltet. Svarer nei når det ikke er kommet ennå, så du kan male på nytt.
export function view(pen, key, x, y, w, h, round = 22) {
  const it = image(key);
  pen.save();
  pen.beginPath();
  pen.roundRect(x, y, w, h, round);
  pen.clip();
  pen.fillStyle = '#0a1a24';
  pen.fillRect(x, y, w, h);
  const here = Boolean(it?.complete && it.naturalWidth);
  if (here) {
    const k = Math.max(w / it.naturalWidth, h / it.naturalHeight);
    pen.drawImage(it, x + (w - it.naturalWidth * k) / 2, y + (h - it.naturalHeight * k) / 2, it.naturalWidth * k, it.naturalHeight * k);
  }
  pen.restore();
  return here || !it || it.complete; // et bilde som ikke lar seg hente, venter vi ikke på
}
