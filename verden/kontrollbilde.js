// Arket ved siden av pausemenyen: begge kontrollerne og hva hver knapp gjør. På skjerm er det tastene.
// Bildet er kontrolleren til Quest 3 i ekte form, uten tekst. Teksten skrives her, så den alltid stemmer med knappene i spill.js.
import * as THREE from 'three';
import { named } from './handkontroll.js';
import { canvasTexture } from './kosmos.js';

const [DOTS, TALL] = [1720, 860];
const WIDE = 1.5;                   // meter
const RIGHT = 110;                  // og så langt til høyre
const DOWN = 90;                    // så langt ned på arket ligger bildet, i punkter
const GOLD = '#ffd257';
// Knappen, hva den gjør, hvor teksten står og punktene på bildet den peker på.
const KEYS = [
  ['LEFT STICK', 'Walk', 'Click: swap weapon', 262, 215, 'right', [[402, 208]]],
  ['X', 'Next power', '', 262, 400, 'right', [[417, 252]]],
  ['RIGHT STICK', 'Turn', 'Click: reload', 1238, 215, 'left', [[1098, 208]]],
  ['A', 'Use power', '', 1238, 400, 'left', [[1083, 252]]],
  ['Y', 'PAUSE', '', 640, 200, 'center', [[472, 222]]],
  ['B', 'JUMP', '', 860, 200, 'center', [[1028, 222]]],
  ['POINTER FINGER', 'Hold on and climb', 'or use what you hold', 750, 370, 'center', [[540, 290], [960, 290]]],
  ['SIDE BUTTON', 'Always holds on', '', 750, 580, 'center', [[466, 412], [1034, 412]]],
];
const TYPED = [['W A S D', 'Walk. Tap W twice to run'], ['ARROWS', 'Look, or use the trackpad'], ['SPACE', 'Jump. Hold at a tree to climb'], ['CLICK', 'Shoot. Hold for a big shot'], ['E', 'Hit, hold and eat'], ['Q', 'Shield'], ['F', 'Use power'], ['G', 'Next power'], ['R', 'Reload'], ['B', 'Swap ammo'], ['C', 'Duck'], ['X', 'Turn around'], ['1 - 9', 'Wave, high five and more'], ['P', 'Pause or leave']];

const PADDED = { 'W A S D': 'Walk. Push it in to run', ARROWS: 'Look', '1 - 9': 'Wave', 'W W': 'Run' }; // og på håndkontrollen

const MORE = ['ARROWS', 'C', 'X', '1 - 9', 'P']; // disse gjelder overalt, også når linja nederst ikke har plass til dem

// Det som gjelder akkurat her, først, slik det står på linja nederst. rows er den linja.
function rowsFor(rows) {
  if (!rows?.length) return TYPED;
  const list = rows.map(([k, does]) => (k === 'W W' ? [k, 'Run. Or hold SHIFT'] : [k, does]));
  for (const row of TYPED) if (MORE.includes(row[0]) && !list.some(([k]) => k === row[0] || named(k) === named(row[0]))) list.push(row);
  return list.slice(0, 14);
}

let picture = null;
export const fetchPicture = () => (picture ??= new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = new URL('./bilder/kontrollere.webp', import.meta.url).href; }));

export class KeySheet {
  constructor() {
    Object.assign(this, canvasTexture(DOTS, TALL), { wide: WIDE });
    this.map.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, (WIDE * TALL) / DOTS), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    this.mesh.renderOrder = 990;
    this.mesh.frustumCulled = false;
  }

  // Kalles når pausen begynner. rows er tastene som gjelder der du er.
  show(inVR, rows = null) {
    this.rows = inVR ? null : rowsFor(rows);
    const now = inVR || `${named('E')} ${this.rows}`; // på skjerm: tastene, eller knappene på håndkontrollen
    if (this.drawn === now) return;
    this.drawn = now;
    this.draw(null);
    if (inVR) fetchPicture().then((i) => this.draw(i)).catch(() => { picture = null; this.drawn = null; });
  }

  write(words, x, y, size, colour, align) {
    const { pen } = this;
    pen.font = `800 ${size}px ui-rounded, system-ui, sans-serif`;
    pen.textAlign = align;
    pen.fillStyle = colour;
    pen.fillText(words, x, y);
  }

  draw(image) {
    const { pen } = this;
    pen.clearRect(0, 0, DOTS, TALL);
    pen.fillStyle = 'rgba(18, 26, 20, 0.92)';
    pen.strokeStyle = GOLD;
    pen.lineWidth = 8;
    pen.beginPath();
    pen.roundRect(8, 8, DOTS - 16, TALL - 16, 44);
    pen.fill();
    pen.stroke();
    pen.textBaseline = 'middle';
    this.write('CONTROLS', DOTS / 2, 72, 64, GOLD, 'center');
    const now = this.drawn;
    if (now !== true) {
      const step = Math.min(66, 728 / this.rows.length);
      this.rows.forEach(([key, does], i) => { const y = 142 + i * step; this.write(named(key), 640, y, 40, GOLD, 'right'); this.write((named('E') !== 'E' && PADDED[key]) || does, 700, y, 40, '#ffffff', 'left'); });
      this.map.needsUpdate = true;
      return;
    }
    if (image) pen.drawImage(image, RIGHT, DOWN);
    for (const [key, does, more, left, y, align, points] of KEYS) {
      const [x, top] = [left + RIGHT, y + DOWN];
      for (const [mx, py] of points) {
        const px = mx + RIGHT;
        // Streken går fra siden av teksten som vender mot knappen.
        const from = align === 'right' ? x + 16 : align === 'left' ? x - 16 : x + Math.sign(px - x) * (key.length > 1 ? 178 : 62);
        pen.strokeStyle = GOLD;
        pen.lineWidth = 5;
        pen.beginPath();
        pen.moveTo(from, top);
        pen.lineTo(px, py + DOWN);
        pen.stroke();
        pen.beginPath();
        pen.arc(px, py + DOWN, 11, 0, 7);
        pen.stroke();
      }
      const big = key.length === 1;
      this.write(key, x, top - (big ? 6 : 0), big ? 90 : 40, GOLD, align);
      this.write(does, x, top + (big ? 58 : 46), align === 'center' && !big ? 38 : 44, '#ffffff', align);
      if (more) this.write(more, x, top + 88, align === 'center' ? 38 : 34, align === 'center' ? '#ffffff' : '#b9c4b6', align);
    }
    this.map.needsUpdate = true;
  }
}
