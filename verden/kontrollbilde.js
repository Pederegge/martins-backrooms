// Arket ved siden av pausemenyen: begge kontrollerne og hva hver knapp gjør. På skjerm er det et tastatur og en mus, der tastene du bruker, lyser i fargen til det de gjør.
// Bildet er kontrolleren til Quest 3 i ekte form, uten tekst. Teksten skrives her, så den alltid stemmer med knappene i spill.js.
import * as THREE from 'three';
import { named } from './handkontroll.js';
import { SIGNS } from './gester.js';
import { canvasTexture } from './kosmos.js';
import { glowing } from './lysramme.js';
import * as style from './tavlestil.js';

const [DOTS, TALL] = [1720, 860];   // i brillene
const WIDE = 1.5;                   // meter
const RIGHT = 110;                  // og så langt til høyre
const DOWN = 90;                    // så langt ned på arket ligger bildet, i punkter
// Knappen, hva den gjør, hvor teksten står og punktene på bildet den peker på.
const KEYS = [
  ['LEFT STICK', 'Walk', 'Click: swap weapon', 262, 215, 'right', [[402, 208]]],
  ['X', 'Next power', '', 262, 400, 'right', [[417, 252]]],
  ['RIGHT STICK', 'Turn', 'Click: reload', 1238, 215, 'left', [[1098, 208]]],
  ['A', 'Use power', '', 1238, 400, 'left', [[1083, 252]]],
  ['Y', 'PAUSE', '', 656, 200, 'center', [[472, 222]]],
  ['B', 'JUMP', '', 844, 200, 'center', [[1028, 222]]],
  ['POINTER FINGER', 'Hold on and climb', 'or use what you hold', 750, 370, 'center', [[540, 290], [960, 290]]],
  ['SIDE BUTTON', 'Always holds on', '', 750, 580, 'center', [[466, 412], [1034, 412]]],
];
const TYPED = [['W A S D', 'Walk. Tap W twice to run'], ['ARROWS', 'Look, or use the trackpad'], ['SPACE', 'Jump. Hold at a tree to climb'], ['CLICK', 'Shoot. Hold for a big shot'], ['E', 'Hit, hold and eat'], ['Q', 'Shield'], ['F', 'Use power'], ['G', 'Next power'], ['R', 'Reload'], ['B', 'Swap ammo'], ['C', 'Duck'], ['X', 'Turn around'], ['1 - 9', 'Wave, high five and more'], ['P', 'Pause or leave']];

const PADDED = { 'W A S D': 'Walk. Push it in to run', ARROWS: 'Look', '1 - 9': 'Wave', 'W W': 'Run' }; // og på håndkontrollen

// Tastaturet, rad for rad: [navn, bredde]. Tomme taster er med for formens skyld. Pilene står for seg selv.
const BOARD = [
  [['', 1], ...'1234567890'.split('').map((k) => [k, 1]), ['', 1.5]],
  [['TAB', 1.5], ...'QWERTYUIOP'.split('').map((k) => [k, 1]), ['', 1]],
  [['', 1.8], ...'ASDFGHJKL'.split('').map((k) => [k, 1]), ['ENTER', 1.7]],
  [['SHIFT', 2.3], ...'ZXCVBNM'.split('').map((k) => [k, 1]), ['', 1.2], ['\u25b2', 1], ['', 1]],
  [['', 1.15], ['', 1.15], ['SPACE', 6], ['', 1.2], ['\u25c0', 1], ['\u25bc', 1], ['\u25b6', 1]],
];
const [KEY, AIR, LEFT, UPPER] = [92, 9, 62, 178]; // en tast og lufta mellom dem, og hjørnet av tastaturet, i punkter
const LIST = [752, 700];             // der lista begynner, og hvor høy den er
// Hva tastene gjør, i farger: gå og se, hendene, evner, og hilse.
const [MOVES, HANDS, POWERS, SAYS] = [style.ICE, style.SUN, style.LEAF, '#ff9ed2'];
const TONES = { 'W A S D': MOVES, 'W W': MOVES, ARROWS: MOVES, SPACE: MOVES, MOUSE: MOVES, C: MOVES, X: MOVES, F: POWERS, G: POWERS, Z: POWERS, '1 - 9': SAYS, V: SAYS, P: style.PALE };
const LIT = { 'W A S D': [...'WASD'], 'W W': ['W', 'SHIFT'], ARROWS: ['\u25b2', '\u25c0', '\u25bc', '\u25b6'], '1 - 9': [...'123456789'], 'J K': ['J', 'K'] };
const toneOf = (key, does = '') => (does.includes('weapon') ? POWERS : TONES[key] ?? HANDS);

const MORE = ['ARROWS', 'C', 'X', '1 - 9', 'P']; // disse gjelder overalt, også når linja nederst ikke har plass til dem

// Det som gjelder akkurat her, først, slik det står på linja nederst. rows er den linja.
function rowsFor(rows) {
  if (!rows?.length) return TYPED;
  const list = rows.map(([k, does]) => (k === 'W W' ? [k, 'Run. Or hold SHIFT'] : [k, does]));
  const arms = rows.some(([, does]) => does === 'Weapon before'); // i Gun Ape velger tallene våpen
  if (arms) list.push(['1 - 9', 'Pick a weapon']);
  for (const row of TYPED) if (MORE.includes(row[0]) && (row[0] !== '1 - 9' || !rows.some(([k]) => k === 'V')) && !list.some(([k]) => k === row[0] || named(k) === named(row[0]))) list.push(row);
  return list.slice(0, 14);
}

let picture = null;
export const fetchPicture = () => (picture ??= new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = new URL('./bilder/kontrollere.webp', import.meta.url).href; }));

export class KeySheet {
  constructor() {
    Object.assign(this, canvasTexture(DOTS, TALL), { wide: WIDE });
    this.map.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    this.mesh.renderOrder = 990;
    this.mesh.frustumCulled = false;
    this.shape(TALL);
  }

  // Så høyt er arket nå, i punkter. På skjerm står tastaturet over lista, så der er det høyere.
  shape(tall) {
    if (this.tall === tall) return;
    this.tall = tall;
    this.high = (WIDE * tall) / DOTS;
    if (this.pen.canvas.height !== tall) { this.pen.canvas.height = tall; this.map.dispose(); }
    const { position } = this.mesh.geometry.attributes;
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, y], i) => { position.setXY(i, (x * WIDE) / 2, (y * this.high) / 2); });
    position.needsUpdate = true;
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

  write(words, x, y, size, colour, align, room) { style.write(this.pen, words, x, y, size, colour, { align, room }); }

  draw(image) {
    const { pen } = this;
    const typed = this.drawn !== true;
    const pad = typed && named('E') !== 'E'; // håndkontroll på skjerm: bare lista
    const lines = typed ? Math.ceil(this.rows.length / 2) : 0;
    const step = Math.min(100, LIST[1] / lines);
    this.shape(typed ? (pad ? 150 : LIST[0]) + lines * step + 32 : TALL);
    const { tall } = this;
    const edge = () => { pen.beginPath(); pen.roundRect(18, 18, DOTS - 36, tall - 36, 48); };
    pen.clearRect(0, 0, DOTS, tall);
    pen.save();
    edge();
    pen.clip();
    style.backdrop(pen, DOTS, tall, style.SUN);
    pen.restore();
    glowing(pen, style.SUN, 18, () => { Object.assign(pen, { strokeStyle: style.SUN, lineWidth: 8 }); edge(); pen.stroke(); });
    style.headline(pen, 'CONTROLS', DOTS / 2, 92, 92, style.SUN);
    if (typed) {
      if (!pad) { this.keyboard(); this.mouse(1492, 196, 262, 440); }
      this.list(pad ? 150 : LIST[0], step, lines, pad);
    } else this.controllers(image);
    this.map.needsUpdate = true;
  }

  // En tast. Den som brukes, lyser i fargen til det den gjør.
  key(name, x, y, w, tone) {
    const { pen } = this;
    if (tone) style.cap(pen, x, y, w, KEY - 8, tone);
    else style.panel(pen, x, y, w, KEY - 2, { round: 20 });
    if (!name) return;
    const sign = tone === SAYS && this.waves ? SIGNS[name - 1] : null; // tallene viser hva hendene gjør
    if (sign) {
      this.write(name, x + 13, y + 23, 30, style.INK, 'left');
      pen.font = '46px system-ui, sans-serif';
      Object.assign(pen, { textAlign: 'center', textBaseline: 'middle', fillStyle: '#000' });
      pen.fillText(sign.icon, x + w * 0.58, y + KEY * 0.53);
      return;
    }
    this.write(name, x + w / 2, y + KEY * 0.47, name.length > 1 ? 34 : 50, tone ? style.INK : 'rgba(147, 180, 196, .45)', 'center', w - 16);
  }

  keyboard() {
    const { pen, rows } = this;
    const used = new Map();
    for (const [key, does] of rows) for (const k of LIT[key] ?? [key]) if (!used.has(k)) used.set(k, toneOf(key, does));
    this.waves = rows.some(([k, does]) => k === '1 - 9' && !does.includes('weapon'));
    const step = KEY + AIR;
    pen.beginPath();
    pen.roundRect(LEFT - 20, UPPER - 20, 12.5 * step + 31, BOARD.length * step + 33, 34);
    Object.assign(pen, { fillStyle: 'rgba(2, 8, 12, .62)', strokeStyle: 'rgba(84, 228, 255, .3)', lineWidth: 3 });
    pen.fill();
    pen.stroke();
    BOARD.forEach((row, j) => {
      let x = LEFT;
      for (const [name, wide] of row) { this.key(name, x, UPPER + j * step, wide * step - AIR, used.get(name)); x += wide * step; }
    });
  }

  // Musa: den venstre knappen er hendene dine, og resten er blikket. x er midten.
  mouse(x, y, w, h) {
    const { pen, rows } = this;
    const has = (k) => rows.some(([key]) => key === k);
    const left = x - w / 2;
    const [split, gap] = [y + h * 0.44, 7];
    const part = (x0, y0, wide, tall, round, tone) => {
      pen.beginPath();
      pen.roundRect(x0, y0, wide, tall, round);
      const down = pen.createLinearGradient(0, y0, 0, y0 + tall);
      if (tone) { down.addColorStop(0, '#fff3cf'); down.addColorStop(0.45, tone); down.addColorStop(1, '#d9a52e'); } else { down.addColorStop(0, 'rgba(96, 164, 196, .5)'); down.addColorStop(1, 'rgba(24, 58, 80, .6)'); }
      pen.fillStyle = down;
      if (tone) glowing(pen, tone, 34, () => pen.fill()); else { pen.fill(); Object.assign(pen, { strokeStyle: 'rgba(84, 228, 255, .5)', lineWidth: 3 }); pen.stroke(); }
    };
    Object.assign(pen, { strokeStyle: 'rgba(84, 228, 255, .45)', lineWidth: 9, lineCap: 'round' }); // ledningen
    pen.beginPath();
    pen.moveTo(x, y);
    pen.bezierCurveTo(x, y - 60, x + 70, y - 30, x + 92, y - 84);
    pen.stroke();
    const half = (w - gap) / 2;
    part(left, y, half, split - y, [w * 0.46, 16, 12, 12], has('CLICK') ? HANDS : null);
    part(x + gap / 2, y, half, split - y, [16, w * 0.46, 12, 12], null);
    part(left, split + gap, w, y + h - split - gap, [12, 12, w * 0.48, w * 0.48], null);
    pen.beginPath();
    pen.roundRect(x - 17, y + 46, 34, 84, 17); // hjulet
    Object.assign(pen, { fillStyle: has('SCROLL') ? HANDS : '#0b1c27', strokeStyle: 'rgba(84, 228, 255, .7)', lineWidth: 4 });
    pen.fill();
    pen.stroke();
    if (has('CLICK')) this.write('CLICK', left + half / 2 - 4, split - 40, 32, style.INK, 'center', half - 14);
    if (!has('MOUSE')) return;
    // Fire piler: flytt musa for å se deg rundt.
    const [cx, cy] = [x, split + 96];
    pen.fillStyle = MOVES;
    for (let k = 0; k < 4; k++) { pen.save(); pen.translate(cx, cy); pen.rotate((k * Math.PI) / 2); pen.beginPath(); pen.moveTo(0, -56); pen.lineTo(19, -30); pen.lineTo(-19, -30); pen.fill(); pen.restore(); }
    pen.beginPath();
    pen.arc(cx, cy, 11, 0, 7);
    pen.fill();
    this.write('LOOK', cx, split + 190, 36, MOVES, 'center');
  }

  // Lista i to spalter, med tasten i den samme fargen som på tastaturet.
  list(top, step, lines, pad) {
    const { pen, rows } = this;
    const wide = (DOTS - 2 * 48 - 24) / 2;
    const hold = pad ? 330 : 214;
    rows.forEach(([key, does], i) => {
      const [x, y] = [48 + Math.floor(i / lines) * (wide + 24), top + (i % lines) * step];
      const h = step - 12;
      style.panel(pen, x, y, wide, h, { round: 22 });
      style.cap(pen, x + 11, y + 9, hold, h - 24, toneOf(key, does));
      this.write(named(key), x + 11 + hold / 2, y + h / 2 - 1, 40, style.INK, 'center', hold - 24);
      this.write((pad && PADDED[key]) || does, x + hold + 36, y + h / 2 + 2, 42, style.PALE, 'left', wide - hold - 56);
    });
  }

  controllers(image) {
    const { pen } = this;
    if (image) pen.drawImage(image, RIGHT, DOWN);
    for (const [key, does, more, left, y, align, points] of KEYS) {
      const [x, top] = [left + RIGHT, y + DOWN];
      for (const [mx, py] of points) {
        const px = mx + RIGHT;
        // Streken går fra siden av teksten som vender mot knappen.
        const from = align === 'right' ? x + 16 : align === 'left' ? x - 16 : x + Math.sign(px - x) * (key.length > 1 ? 178 : 62);
        glowing(pen, style.SUN, 12, () => {
          Object.assign(pen, { strokeStyle: style.SUN, lineWidth: 5 });
          pen.beginPath();
          pen.moveTo(from, top);
          pen.lineTo(px, py + DOWN);
          pen.stroke();
          pen.beginPath();
          pen.arc(px, py + DOWN, 11, 0, 7);
          pen.stroke();
        });
      }
      const big = key.length === 1;
      this.write(key, x, top - (big ? 6 : 0), big ? 90 : 40, style.SUN, align);
      this.write(does, x, top + (big ? 58 : 46), align === 'center' && !big ? 38 : 44, style.PALE, align);
      if (more) this.write(more, x, top + 88, align === 'center' ? 38 : 34, align === 'center' ? style.PALE : style.SOFT, align);
    }
  }
}
