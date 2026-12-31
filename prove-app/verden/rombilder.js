// Bildene i den store butikken, se butikkrom.js. De ligger på ett ark, bilder/butikkrom-5.webp, i denne rekkefølgen. Arket lages av verktoy/rombilder.cjs.
import { APES, PALS } from '../monstre/valgt.js';
import { METALS } from './pokaler.js';
import { GOODS } from './varer.js';

const GOLD = '#ffc94d';

export const [CELL, ACROSS] = [160, 10];
export const TILES = [
  ...GOODS.filter((g) => !['medal', 'build', 'dog', 'mark'].includes(g.slot)).map((g) => g.id),
  ...['party', 'propeller', 'cowboy', 'coconut', 'top', 'pirate', 'wizard', 'viking'].map((kind) => `hat-${kind}`),
  ...[...APES, ...PALS].map((id) => `ape-${id}`),
  ...['stripes', 'spots', 'socks', 'rainbow', 'glow', 'zebra', 'frost', 'lava', 'alien'].map((id) => `mark-${id}`),
  ...['warrior', 'hearts', 'star', 'bandit', 'clown', 'cat'].map((id) => `paint-${id}`),
  ...['big', 'huge', 'tiny'].map((id) => `head-${id}`),
];

let sheet = null;
// Arket hentes første gang noen spør. ready kalles når det er kommet.
export function sheetOf(ready) {
  if (!sheet) { sheet = new Image(); sheet.src = new URL('bilder/butikkrom-5.webp', import.meta.url).href; }
  if (!sheet.complete) sheet.addEventListener('load', ready, { once: true });
  return sheet;
}

// Tegner bildet av en ting. Svarer nei når det ikke finnes eller ikke er kommet.
export function picture(pen, id, x, y, size) {
  const at = TILES.indexOf(id);
  if (at < 0 || !sheet?.naturalWidth) return false;
  pen.drawImage(sheet, (at % ACROSS) * CELL, Math.floor(at / ACROSS) * CELL, CELL, CELL, x, y, size, size);
  return true;
}

// En liten skattekiste, i stedet for bildet av det som ligger i en av dem. Den er åpen når du har tatt skatten.
export function chest(pen, x, y, r, open) {
  const part = (colour, ...box) => { pen.fillStyle = colour; pen.beginPath(); pen.roundRect(...box); pen.fill(); };
  const lift = open ? r * 0.5 : 0;
  part('#8a2f1c', x - r, y, 2 * r, r * 0.9, 5);
  part('#a03a22', x - r, y - r * 0.75 - lift, 2 * r, r * 0.7, [r * 0.5, r * 0.5, 4, 4]);
  if (open) part('#ffd65c', x - r * 0.85, y - r * 0.42, 1.7 * r, r * 0.42, 6);
  for (const s of [-0.72, 0.52]) { part(GOLD, x + s * r, y, r * 0.2, r * 0.9, 2); part(GOLD, x + s * r, y - r * 0.75 - lift, r * 0.2, r * 0.7, 2); }
  part(GOLD, x - r * 0.17, y - r * 0.2 - lift, r * 0.34, r * 0.42, 4);
}
// Medaljen på hylla. Den du ikke har, er grå.
export function medal(pen, tint, x, y, size, mine, metal = METALS[2]) {
  const r = size * 0.24;
  pen.save();
  if (!mine) pen.globalAlpha = 0.45;
  pen.strokeStyle = mine ? tint : '#6b7f8a';
  pen.lineWidth = size * 0.12;
  pen.beginPath(); pen.moveTo(x - size * 0.26, y - size * 0.42); pen.lineTo(x, y + size * 0.08); pen.lineTo(x + size * 0.26, y - size * 0.42); pen.stroke();
  pen.fillStyle = mine ? metal.tint : '#8fa1ab';
  pen.beginPath(); pen.arc(x, y + size * 0.18, r, 0, 7); pen.fill();
  pen.fillStyle = mine ? metal.light : '#c3cdd3';
  pen.beginPath();
  for (let i = 0; i < 10; i++) { const [a, k] = [(i * Math.PI) / 5, (i % 2 ? 0.34 : 0.72) * r]; pen.lineTo(x + k * Math.sin(a), y + size * 0.18 - k * Math.cos(a)); }
  pen.fill();
  pen.restore();
}
