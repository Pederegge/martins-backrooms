// Stilen på tavlene og menyene i modusene, så de hører sammen med butikken og resten av lobbyen: mørkt glass i metallramme, lyslister og knapper som ser ut som knapper.
// Slik brukes den: mounted() lager tavla, backdrop() maler glasset, og så headline(), panel(), button(), chip() og portrait() oppå. write() her har runde bokstaver.
// Gun Ape PvP er den første som bruker den, se Sign i duellting.js. Alt er malt på, så en tavle koster tre tegnekall uansett hvor mye som står der.
import * as THREE from 'three';
import { ICE, METAL, SUN, bar, halo, lights } from './lysramme.js';
import { figureOf, paint } from './figurer.js';

export { ICE, SUN };
export const PALE = '#f2fbff';           // det viktigste
export const SOFT = '#93b4c4';           // det som bare er greit å vite
export const RED = '#ff7a5c';            // låst, eller feil
export const LEAF = '#7dffb8';           // deg
export const INK = '#141006';                   // skrift på en lys knapp
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
const HEX = 26;                          // punkter fra midten av en sekskant til hjørnet

const rgba = (colour, much) => { const { r, g, b } = new THREE.Color(colour).getRGB({}, THREE.SRGBColorSpace); return `rgba(${[r, g, b].map((v) => Math.round(v * 255)).join()}, ${much})`; };
const mixed = (a, b, k) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;

// Tavla selv, med midten i null og bildet rett i null: { root, map, pen }. size er i meter og dots i punkter.
export function mounted([wide, high], [w, h], tone = SUN) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const root = new THREE.Group();
  const [x, y] = [wide / 2, high / 2];
  const light = mixed(tone, '#ffffff', 0.55);
  const parts = [bar(wide + 0.13, high + 0.13, 0.06, 0, 0, -0.036, METAL), bar(wide * 0.42, 0.07, 0.08, 0, y + 0.085, -0.03, METAL), bar(wide * 0.36, 0.018, 0.01, 0, y + 0.092, 0.014, light)];
  for (const s of [-1, 1]) {
    parts.push(bar(wide + 0.05, 0.014, 0.012, 0, s * (y + 0.02), 0, tone), bar(0.014, high + 0.05, 0.012, s * (x + 0.02), 0, 0, tone));
    parts.push(bar(0.06, high * 0.34, 0.09, s * (x + 0.075), 0, -0.035, METAL), bar(0.012, high * 0.26, 0.01, s * (x + 0.08), 0, 0.012, light)); // klossene på sidene
    for (const t of [-1, 1]) parts.push(bar(0.2, 0.034, 0.02, s * (x - 0.05), t * (y + 0.03), 0.002, light), bar(0.034, 0.2, 0.02, s * (x + 0.03), t * (y - 0.05), 0.002, light));
  }
  const glow = halo(wide + 0.13, high + 0.13, tone, 0.42, 0.34);
  glow.position.z = -0.075;
  root.add(glow, lights(parts), new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshBasicMaterial({ map })));
  return { root, map, pen: canvas.getContext('2d') };
}

// Glasset: mørkt, med sekskanter som i butikken, og lys i fargen til tavla ovenfra. Det males én gang for hver størrelse og farge.
const backs = new Map();
export function backdrop(pen, w, h, tone = SUN) {
  const key = `${w} ${h} ${tone}`;
  if (!backs.has(key)) {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ink = canvas.getContext('2d');
    const dark = ink.createLinearGradient(0, 0, 0, h);
    dark.addColorStop(0, '#0d2431');
    dark.addColorStop(0.45, '#07121b');
    dark.addColorStop(1, '#040a10');
    ink.fillStyle = dark;
    ink.fillRect(0, 0, w, h);
    ink.beginPath();
    const [across, down] = [HEX * Math.sqrt(3), HEX * 1.5];
    for (let j = 0; j * down < h + HEX; j++) {
      for (let i = 0; i * across < w + across; i++) {
        const [x, y] = [(i + (j % 2) / 2) * across, j * down];
        for (let k = 0; k < 4; k++) { const a = (k / 3 - 0.5) * Math.PI; ink[k ? 'lineTo' : 'moveTo'](x + HEX * Math.cos(a), y + HEX * Math.sin(a)); } // høyre halvdel, naboene tegner resten
      }
    }
    Object.assign(ink, { strokeStyle: 'rgba(84, 228, 255, .11)', lineWidth: 1.5 });
    ink.stroke();
    const lamp = ink.createRadialGradient(w / 2, -h * 0.1, 0, w / 2, -h * 0.1, h * 0.95);
    lamp.addColorStop(0, rgba(tone, 0.34));
    lamp.addColorStop(1, rgba(tone, 0));
    ink.fillStyle = lamp;
    ink.fillRect(0, 0, w, h);
    backs.set(key, canvas);
  }
  pen.globalAlpha = 1;
  pen.drawImage(backs.get(key), 0, 0);
}

// Vanlig skrift med runde bokstaver. room er plassen det er til den. Er den for lang, blir den mindre.
export function write(pen, words, x, y, size, colour = PALE, { align = 'left', weight = 800, room = Infinity } = {}) {
  pen.font = `${weight} ${size}px ${FONT}`;
  const wide = pen.measureText(words).width;
  if (wide > room) pen.font = `${weight} ${Math.floor((size * room) / wide)}px ${FONT}`;
  Object.assign(pen, { fillStyle: colour, textAlign: align, textBaseline: 'middle' });
  pen.fillText(words, x, y);
  return Math.min(wide, room);
}

// Overskriften: lys øverst, mørkere nederst, og med skinn rundt.
export function headline(pen, words, x, y, size, tone = SUN, { align = 'center', room = Infinity } = {}) {
  const down = pen.createLinearGradient(0, y - size * 0.4, 0, y + size * 0.4);
  down.addColorStop(0, mixed(tone, '#ffffff', 0.75));
  down.addColorStop(0.55, tone);
  down.addColorStop(1, mixed(tone, '#5a2000', tone === SUN ? 0.35 : 0));
  Object.assign(pen, { shadowColor: rgba(tone, 0.75), shadowBlur: size * 0.32 });
  const wide = write(pen, words, x, y, size, down, { align, weight: 900, room });
  pen.shadowBlur = 0;
  return wide;
}

const box = (pen, x, y, w, h, round) => { pen.beginPath(); pen.roundRect(x, y, w, h, round); };

// En flate til å legge noe på. lit er den du peker på eller som er din.
export function panel(pen, x, y, w, h, { tone = ICE, lit = false, round = 16, edge = lit ? 5 : 2 } = {}) {
  const down = pen.createLinearGradient(0, y, 0, y + h);
  down.addColorStop(0, lit ? rgba(tone, 0.34) : 'rgba(70, 130, 160, .26)');
  down.addColorStop(1, lit ? rgba(tone, 0.12) : 'rgba(20, 50, 70, .3)');
  box(pen, x, y, w, h, round);
  pen.fillStyle = down;
  pen.fill();
  Object.assign(pen, { strokeStyle: lit ? tone : rgba(tone, 0.34), lineWidth: edge });
  pen.stroke();
}

// Selve knappen, uten skrift.
export function cap(pen, x, y, w, h, tone = SUN) {
  box(pen, x, y + h * 0.09, w, h, h * 0.28);
  Object.assign(pen, { shadowColor: rgba(tone, 0.6), shadowBlur: h * 0.4, fillStyle: mixed(tone, '#000000', 0.62) });
  pen.fill();
  pen.shadowBlur = 0;
  const down = pen.createLinearGradient(0, y, 0, y + h);
  down.addColorStop(0, mixed(tone, '#ffffff', 0.55));
  down.addColorStop(0.5, tone);
  down.addColorStop(1, mixed(tone, '#000000', 0.12));
  box(pen, x, y, w, h, h * 0.28);
  pen.fillStyle = down;
  pen.fill();
}

// En knapp: lys, med mørk skrift, en kant under og en siktering foran. Den sier hva som skjer når du skyter på den.
export function button(pen, words, x, y, w, h, { tone = SUN, mark = true } = {}) {
  cap(pen, x, y, w, h, tone);
  const r = mark ? h * 0.24 : 0;
  const [size, gap] = [h * 0.5, mark ? h * 0.28 : 0];
  pen.font = `900 ${size}px ${FONT}`;
  const room = w - 2 * r - gap - h * 0.6;
  const wide = Math.min(room, pen.measureText(words).width);
  const left = x + (w - wide - 2 * r - gap) / 2;
  if (mark) aim(pen, left + r, y + h / 2, r, INK);
  write(pen, words, left + 2 * r + gap, y + h / 2 + size * 0.04, size, INK, { weight: 900, room });
}

// Siktet, som tegn på at noe kan skytes på.
export function aim(pen, x, y, r, colour) {
  Object.assign(pen, { strokeStyle: colour, lineWidth: r * 0.26, lineCap: 'butt' });
  pen.beginPath();
  pen.arc(x, y, r * 0.72, 0, Math.PI * 2);
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { pen.moveTo(x + a * r * 0.4, y + b * r * 0.4); pen.lineTo(x + a * r * 1.15, y + b * r * 1.15); }
  pen.stroke();
}

// En liten merkelapp med midten i x. Svarer med bredden.
export function chip(pen, words, x, y, size, tone = ICE, { align = 'center', room = Infinity } = {}) {
  pen.font = `800 ${size}px ${FONT}`;
  const inner = Math.min(pen.measureText(words).width, room - size * 1.2);
  const wide = inner + size * 1.2;
  const left = align === 'left' ? x : align === 'right' ? x - wide : x - wide / 2;
  box(pen, left, y - size * 0.8, wide, size * 1.6, size * 0.8);
  Object.assign(pen, { fillStyle: rgba(tone, 0.16), strokeStyle: rgba(tone, 0.6), lineWidth: 2 });
  pen.fill();
  pen.stroke();
  write(pen, words, left + wide / 2, y + size * 0.05, size, tone, { align: 'center', room: inner });
  return wide;
}

// De datastyrte apene, i samme rekkefølge som i motaper.webp. Bildet lages av verktoy/venneaper.cjs.
const MATES = ['gibbon', 'orang', 'brole', 'tamarin', 'mandrill', 'saki'];
const mates = new Image();

// Bildet av en figur i en ramme med fargen til den som spiller den. secret er et spørsmålstegn i stedet, for en du ikke har møtt. Svarer nei når bildet ikke er kommet ennå, så du kan male på nytt.
export function portrait(pen, id, x, y, size, tone = ICE, { lit = false, secret = false } = {}) {
  const mate = MATES.indexOf(id);
  if (mate >= 0 && !mates.src) mates.src = new URL('../monstre/figurer/motaper.webp', import.meta.url).href;
  box(pen, x, y, size, size, size * 0.18);
  const down = pen.createLinearGradient(0, y, 0, y + size);
  down.addColorStop(0, mixed(tone, '#ffffff', 0.2));
  down.addColorStop(1, mixed(tone, '#04080c', 0.75));
  pen.fillStyle = down;
  pen.fill();
  pen.save();
  pen.clip();
  let here = true;
  if (secret) write(pen, '?', x + size / 2, y + size * 0.53, size * 0.78, PALE, { align: 'center', weight: 900 });
  else if (mate < 0) here = !figureOf(id) || paint(pen, id, x, y, size, { open: true });
  else if (mates.complete && mates.naturalWidth) pen.drawImage(mates, mate * 256, 0, 256, 256, x, y, size, size);
  else here = false;
  pen.restore();
  box(pen, x, y, size, size, size * 0.18);
  Object.assign(pen, { strokeStyle: tone, lineWidth: size * (lit ? 0.07 : 0.045) });
  pen.stroke();
  return here;
}

// Hengelåsen på det du ikke har ennå.
export function lock(pen, x, y, size, colour = SOFT) {
  Object.assign(pen, { strokeStyle: colour, fillStyle: colour, lineWidth: size * 0.14 });
  pen.beginPath();
  pen.arc(x, y - size * 0.12, size * 0.24, Math.PI, 0);
  pen.lineTo(x + size * 0.24, y + size * 0.05);
  pen.moveTo(x - size * 0.24, y - size * 0.12);
  pen.lineTo(x - size * 0.24, y + size * 0.05);
  pen.stroke();
  box(pen, x - size * 0.38, y, size * 0.76, size * 0.52, size * 0.1);
  pen.fill();
}

// Prikkene som viser hvor du er når du blar.
export function pages(pen, at, many, x, y, tone = ICE) {
  const step = 26;
  for (let i = 0; i < many; i++) {
    pen.beginPath();
    pen.arc(x + (i - (many - 1) / 2) * step, y, i === at ? 9 : 5, 0, Math.PI * 2);
    pen.fillStyle = i === at ? tone : rgba(tone, 0.4);
    pen.fill();
  }
}
