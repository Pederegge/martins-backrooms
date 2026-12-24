// Ledetrådene på husbanen. Kjernen ligger i ett av husene, og lappene i de andre husene forteller hvilket.
// Noen har skrevet ned hvordan huset ser ut utenfra. Fargene synes bare om dagen, så det lønner seg å se seg rundt først.
import * as THREE from 'three';
import { HOUSE_COLOURS } from './ute.js';

const leans = (h) => h.lean > 0;
// I denne rekkefølgen, fra vidt til smalt. short er det som blir stående på hånda.
export const CLUES = [
  { of: leans, tells: (h) => (leans(h) ? 'It is a crooked house.\nIt leans to one side.' : 'The house stands straight.\nIt does not lean.'), short: (h) => (leans(h) ? 'crooked' : 'straight') },
  { of: (h) => h.floors, tells: (h) => `The house has ${h.floors} floor${h.floors > 1 ? 's' : ''}.\nCount the windows!`, short: (h) => `${h.floors} floor${h.floors > 1 ? 's' : ''}` },
  { of: (h) => h.colour, tells: (h) => `The house is ${h.colour}.\nColours fade at night!`, short: (h) => h.colour },
];

export class Clues {
  // houses er husene kjernen kan ligge i, og secrets sier hva som er i hvert av dem: kjerne, prank eller tomt.
  constructor(bane, houses, pranks) {
    bane.things.filter((t) => t.type === 'hus').forEach((h, i) => { h.colour = HOUSE_COLOURS[i % 4]; });
    const order = [...houses].sort(() => Math.random() - 0.5);
    this.secrets = new Map(order.map((h, i) => [h, i === 0 ? 'kjerne' : i <= pranks ? 'prank' : 'tomt']));
    this.reset();
  }

  reset() { this.known = 0; this.warned = new Set(); }

  get house() { return [...this.secrets].find(([, what]) => what === 'kjerne')[0]; }

  get words() { return CLUES.slice(0, this.known).map((c) => c.short(this.house)); }

  get lines() {
    const [a, b, c] = this.words;
    return !a ? ['Read the', 'notes'] : c ? [`${a}, ${b}`, `${c} house`] : b ? [a, b] : ['The house is', a];
  }

  next() { return this.known < CLUES.length ? CLUES[this.known++].tells(this.house) : null; }

  // Er du heldig og går rett til kjernen, flytter den seg til et annet hus som passer med det du allerede vet.
  // Slik er det lappene som avgjør, og ikke flaksen. Finnes det ikke noe slikt hus, er du i mål.
  dodge(visited) {
    const { secrets, house, known, warned } = this;
    if (known >= CLUES.length) return false;
    const fits = [...secrets.keys()].filter((h) => h !== house && !visited.has(h) && !warned.has(h) && CLUES.slice(0, known).every((c) => c.of(h) === c.of(house)));
    if (!fits.length) return false;
    const to = fits[Math.floor(Math.random() * fits.length)];
    const what = secrets.get(to);
    // Der det skulle vært noe som venter på deg, må det flytte til et hus du ikke har vært i.
    const free = what === 'prank' && [...secrets.keys()].find((h) => h !== house && h !== to && !visited.has(h));
    if (what === 'prank' && !free) return false;
    if (free) secrets.set(free, 'prank');
    secrets.set(to, 'kjerne');
    secrets.set(house, 'tomt');
    return true;
  }
}

// En lapp på gulvet, med noen streker på.
export function note() {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [128, 160];
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#cfc4a0';
  pen.fillRect(0, 0, 128, 160);
  pen.fillStyle = 'rgba(90, 60, 20, .25)';
  pen.beginPath(); pen.arc(98, 122, 26, 0, 7); pen.fill();
  pen.strokeStyle = '#2b2620';
  pen.lineWidth = 3;
  // Et hus tegnet for hånd, og noen linjer under.
  pen.stroke(new Path2D('M34 78V46L62 22L92 48V79ZM54 78V60H70V78'));
  for (let y = 98; y < 146; y += 13) { pen.beginPath(); pen.moveTo(16, y); for (let x = 22; x < 74 + (y * 37) % 38; x += 6) pen.lineTo(x, y + 3 * Math.sin(x * y)); pen.stroke(); }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42), new THREE.MeshBasicMaterial({ map, color: 0xb0b0b0, side: THREE.DoubleSide }));
  sheet.rotation.set(-Math.PI / 2, 0, Math.random() * 6);
  return sheet;
}
