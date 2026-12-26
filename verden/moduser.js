// Spillmodusene ved siden av historien, tavla i lobbyen der du velger, og rekordene.
// Hver modus er et kart i MAPS i bane.js med et eget kapittel. Portalen ved tavla fører dit du har valgt.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { PLACES, readTrip } from './lagret.js';
import { ORDER } from './lett.js';
import { Buttons } from './knapper.js';
import { BAD, DIM, LAMP, ON, blank, piece, write } from './teknikk.js';

const STORE = 'chimps.rekorder';
const OLD = 'martins-backrooms.gladiator'; // rekorden i Gladiator ligger der den alltid har ligget

export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// best gjør rekorden om til noen få ord. Er det ingen, svarer den med ingenting.
export const MODES = [
  { key: 'gladiator', name: 'Gladiator', best: (r) => r.wave && `wave ${r.wave}` },
  { key: 'duell', name: 'Golden Ape', best: (r) => r.score && `${r.score} bonks` },
  { key: 'overlev', name: 'Build to survive', best: (r) => r.night && `${r.night} ${r.night === 1 ? 'night' : 'nights'}` },
  { key: 'kokos', name: 'Coconut throw', best: (r) => r.score && `${r.score} points` },
  { key: 'ting', name: 'Be a thing', best: (r) => r.score && `${r.score} points` },
  { key: 'monsteret', name: 'Be the monster', best: (r) => r.caught && `${r.caught} apes` },
  { key: 'uendelig', name: 'Endless halls', best: (r) => r.floor && `floor ${r.floor}` },
  { key: 'bossjakt', record: 'bossjakt13', name: 'Boss rush', best: (r) => (r.time ? clock(r.time) : r.beaten && `${r.beaten} bosses`) },
  { key: 'gjemsel', name: 'Hide and seek', best: (r) => r.night && `night ${r.night}` },
  { key: 'ettliv', name: 'One life', best: (r) => (r.time ? clock(r.time) : r.place && PLACES[ORDER[r.place]]) },
];

export const isMode = (key) => MODES.some((m) => m.key === key);

// --- Rekordene. De ligger bare på enheten. ---

const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) ?? {}; } catch { return {}; } };
const numbers = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => Number.isFinite(v)));

export const recordOf = (key) => numbers(key === 'gladiator' ? read(OLD) : read(STORE)[key]);

// Lagrer det som er bedre enn før. less er feltene der et lavt tall er best. Svarer ja når noe er det.
export function beat(key, now, less = []) {
  const all = read(STORE);
  const best = numbers(all[key]);
  let better = false;
  for (const [k, v] of Object.entries(now)) {
    if (!(v > 0) || (best[k] !== undefined && (less.includes(k) ? v >= best[k] : v <= best[k]))) continue;
    best[k] = v;
    better = true;
  }
  if (!better) return false;
  try { localStorage.setItem(STORE, JSON.stringify({ ...all, [key]: best })); } catch { /* da huskes den bare til siden lukkes */ }
  return true;
}

// Linja under navnet: rekorden, eller stedet du er kommet til i en tur som ikke er over.
export function noteOf(mode) {
  const going = mode.key === 'ettliv' && PLACES[readTrip(true)?.map];
  if (going) return `Continue: ${going}`;
  const best = mode.best(recordOf(mode.record ?? mode.key));
  return best ? `Best: ${best}` : '';
}

// --- Det du hadde med deg fra historien ---

// I en modus begynner alle likt. Livene, sverdet og evnene legges til side her og gis tilbake av giveBack.
export function setAside(quest) {
  const { game } = quest;
  const { sword, skills, bracelet, blaster } = game;
  quest.aside ??= quest.fresh
    ? { lives: quest.lives, sword: { owned: false, power: 0, blaster: false, shield: 0 }, skills: [], waiting: [] }
    : { lives: quest.lives, sword: { owned: sword.owned, power: sword.power, blaster: blaster.owned, shield: game.kite?.level ?? 0 }, skills: [...skills.owned.keys()], waiting: [...bracelet.waiting] };
  game.loseSkills();
  game.resetSword({ owned: false, power: 0 });
}

// Går du videre til neste etasje i den samme modusen, ligger alt der fortsatt.
export function giveBack(quest) {
  const { game, aside } = quest;
  if (!aside || isMode(game.travelling?.target.to)) return;
  quest.lives = aside.lives;
  game.resetSword(aside.sword);
  game.loseSkills();
  game.keepSkills(aside.skills, aside.waiting);
  quest.aside = null;
}

// Hvor spent det er når det er vanlige monstre rundt deg. least er det roligste det blir.
export function tensionOf(game, least = 0.2) {
  let [tension, hunted] = [least, false];
  for (const h of game.hunters) {
    if (h.state === 'jager') hunted = true;
    tension = Math.max(tension, 1 - Math.hypot(h.x - game.head.x, h.z - game.head.z) / 16);
  }
  return { tension: Math.min(1, tension), hunted };
}

// --- Tavla i lobbyen ---

let chosen = 'gladiator';
const [WIDE, ROW, TOP] = [1.5, 0.206, 0.34]; // meter
const DOTS = 512;            // punkter i bredden
const NEAR = 2.6;            // så nær må du stå for å velge

// Portalen ved tavla. Kommer du tilbake fra en modus, er det den du kommer ut av.
export const leadsBack = (portal, key) => portal.to === key || (isMode(portal.to) && isMode(key));

export class ModeBoard {
  constructor(quest, portal) {
    Object.assign(this, { quest, game: quest.game, portal });
    portal.to = chosen;
    const high = TOP + MODES.length * ROW + 0.06;
    const canvas = Object.assign(document.createElement('canvas'), { width: DOTS, height: Math.round((DOTS * high) / WIDE) });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Group();
    this.high = high;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, high), new THREE.MeshBasicMaterial({ map: this.map }));
    const back = new THREE.Mesh(new THREE.BoxGeometry(WIDE + 0.1, high + 0.1, 0.05), new THREE.MeshBasicMaterial({ color: 0x0b0d0e }));
    back.position.z = -0.03;
    this.mesh.add(back, face);
    this.mesh.position.set((portal.x + 0.5) * CELL + 2.05, 0.42 + high / 2, portal.y * CELL + 0.08);
    this.list = MODES.map((_, i) => {
      const mesh = piece('kontroll', 'knapp', { colour: LAMP, glow: 0.5, lit: 0, light: [0.4, 0.42, 0.4] });
      const place = new THREE.Vector3(WIDE / 2 - 0.14, high / 2 - TOP - (i + 0.5) * ROW, 0.022);
      mesh.position.copy(place);
      mesh.rotation.x = Math.PI / 2;
      mesh.scale.setScalar(1.5);
      this.mesh.add(mesh);
      return { mesh, material: mesh.material, place, down: 0, wall: true };
    });
    this.buttons = new Buttons(this.game, this.list);
    this.draw();
  }

  update(delta) {
    const { game, buttons } = this;
    const near = this.mesh.position.distanceTo(game.head) < NEAR;
    const i = near ? buttons.read() : -1;
    if (!near) buttons.clicked = false;
    if (i >= 0) this.choose(i);
    buttons.spring(delta);
    MODES.forEach((m, n) => { this.list[n].material.uniforms.uGlow.value = (m.key === chosen ? 1.3 : 0.25) + this.list[n].down; });
  }

  choose(i) {
    this.list[i].down = 1;
    this.game.sound.once('knapp');
    chosen = this.portal.to = MODES[i].key;
    this.draw();
    this.game.say(`${MODES[i].name}\nWalk into the red portal.`, 4);
  }

  draw() {
    const { pen, map } = this;
    const s = DOTS / WIDE;
    blank(pen, DOTS, map.image.height, '255, 122, 90');
    write(pen, 'GAME MODES', DOTS / 2, 0.19 * s, 62, BAD, { align: 'center', weight: 800 });
    pen.fillStyle = DIM;
    pen.fillRect(28, (TOP - 0.03) * s, DOTS - 56, 3);
    MODES.forEach((m, i) => {
      const y = (TOP + (i + 0.5) * ROW) * s;
      const on = m.key === chosen;
      const note = noteOf(m);
      if (on) { pen.fillStyle = '#123524'; pen.fillRect(14, y - 0.43 * ROW * s, DOTS - 28, 0.86 * ROW * s); }
      write(pen, m.name.toUpperCase(), 30, note ? y - 14 : y, 35, on ? ON : '#58b486', { weight: 700 });
      if (note) write(pen, note.toUpperCase(), 30, y + 21, 23, on ? '#ffc46a' : '#a07c46');
    });
    map.needsUpdate = true;
  }

  dispose() {
    this.buttons.dispose();
    this.map.dispose();
  }
}
