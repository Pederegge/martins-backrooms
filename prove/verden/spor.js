// Ledetrådene på husbanen. Kjernen ligger i ett av husene, og lappene i de andre husene forteller hvilket.
// Noen har skrevet ned hvordan huset ser ut utenfra. Fargene synes bare om dagen, så det lønner seg å se seg rundt først.
import * as THREE from 'three';
import { HOUSE_COLOURS } from './ute.js';

const floors = (h) => `${h.floors} floor${h.floors > 1 ? 's' : ''}`;
// I denne rekkefølgen, fra vidt til smalt. Hver av dem får huset kjernen ligger i, og gir teksten på lappen,
// det korte som blir stående på hånda, og om et annet hus også passer.
// Bare spøkelseshuset heller så det synes, så lappene sier aldri noe om skjeve hus.
const notThis = (house, said) => {
  const others = HOUSE_COLOURS.filter((c) => c !== house.colour && said.every((s) => s.fits({ ...house, colour: c })));
  const not = others[Math.floor(Math.random() * others.length)];
  return { text: `Not a ${not} house`, short: `not ${not}`, fits: (h) => h.colour !== not };
};
const CLUES = [
  notThis,
  notThis,
  (house) => ({ text: floors(house), short: floors(house), fits: (h) => h.floors === house.floors }),
  (house) => ({ text: `The house is ${house.colour}`, short: `${house.colour} house`, fits: (h) => h.colour === house.colour }),
];

export class Clues {
  // houses er husene kjernen kan ligge i, og secrets sier hva som er i hvert av dem: kjerne, prank eller tomt.
  constructor(bane, houses, pranks) {
    bane.things.filter((t) => t.type === 'hus').forEach((h, i) => { h.colour = HOUSE_COLOURS[i % 4]; });
    const order = [...houses].sort(() => Math.random() - 0.5);
    this.secrets = new Map(order.map((h, i) => [h, i === 0 ? 'kjerne' : i <= pranks ? 'prank' : 'tomt']));
    this.reset();
  }

  reset() { this.said = []; this.warned = new Set(); }

  get known() { return this.said.length; }

  get house() { return [...this.secrets].find(([, what]) => what === 'kjerne')[0]; }

  get lines() {
    const [a, b, c, d] = this.said.map((s) => s.short);
    return !a ? ['Look inside', 'the houses'] : d ? [`${b}, ${c}`, d] : c ? [`${a}, ${b}`, c] : b ? [a, b] : ['The house is', a];
  }

  // Teksten på den neste lappen, eller ingenting når alle er lest.
  next() {
    if (this.known >= CLUES.length) return null;
    this.said.push(CLUES[this.known](this.house, this.said));
    return this.said.at(-1).text;
  }

  // Er du heldig og går rett til kjernen, flytter den seg til et annet hus som passer med det du allerede vet.
  // Slik er det lappene som avgjør, og ikke flaksen. Finnes det ikke noe slikt hus, er du i mål.
  dodge(visited) {
    const { secrets, house, said, warned } = this;
    if (said.length >= CLUES.length) return false;
    const fits = [...secrets.keys()].filter((h) => h !== house && !visited.has(h) && !warned.has(h) && said.every((c) => c.fits(h)));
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
