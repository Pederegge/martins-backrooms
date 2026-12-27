// Spillmodusene ved siden av historien, tavla i lobbyen der du velger, og rekordene.
// Hver modus er et kart i MAPS i bane.js med et eget kapittel. Portalen ved tavla fører dit du har valgt.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { PLACES, readTrip } from './lagret.js';
import { DUEL_NAME, ORDER } from './lett.js';
import { Buttons } from './knapper.js';
import { anyLocked, firstVisit, hintOf, isGift, isOpen, letGuestIn } from './laaser.js';
import { BAD, DIM, LAMP, ON, blank, piece, write } from './teknikk.js';

const STORE = 'chimps.rekorder';
const OLD = 'martins-backrooms.gladiator'; // rekorden i Gladiator ligger der den alltid har ligget

export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// best gjør rekorden om til noen få ord. Er det ingen, svarer den med ingenting.
export const MODES = [
  { key: 'gladiator', name: 'Gladiator', best: (r) => r.wave && `wave ${r.wave}` },
  { key: 'duell', name: DUEL_NAME, best: (r) => r.score && `${r.score} bonks` },
  { key: 'overlev', name: 'Build to survive', best: (r) => r.night && `${r.night} ${r.night === 1 ? 'wave' : 'waves'}` },
  { key: 'kokos', name: 'Coconut throw', best: (r) => r.score && `${r.score} points` },
  { key: 'ting', name: 'Be a thing', best: (r) => r.score && `${r.score} points` },
  { key: 'monsteret', name: 'Be the monster', best: (r) => (r.score ? `${r.score} points` : r.caught && `${r.caught} apes`) },
  { key: 'uendelig', name: 'Endless halls', best: (r) => (r.score ? `${r.score} points` : r.floor && `floor ${r.floor}`) },
  { key: 'bossjakt', record: 'bossjakt15', name: 'Boss rush', best: (r) => (r.time ? clock(r.time) : r.beaten && `${r.beaten} bosses`) },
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
  return best ? `Best: ${best}` : isGift(mode.key) ? 'New! Try it' : '';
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

// En liten hengelås, midt på x og y.
function padlock(pen, x, y, colour) {
  pen.fillStyle = pen.strokeStyle = colour;
  pen.lineWidth = 5;
  pen.beginPath();
  pen.arc(x, y - 6, 9, Math.PI, 0);
  pen.lineTo(x + 9, y + 1);
  pen.moveTo(x - 9, y - 6);
  pen.lineTo(x - 9, y + 1);
  pen.stroke();
  pen.fillRect(x - 15, y - 1, 30, 20);
}

// --- Tavla i lobbyen ---

let chosen = isOpen('gladiator') ? 'gladiator' : 'monsteret';
const [WIDE, ROW, TOP] = [1.5, 0.183, 0.3]; // meter
const HIGHEST = 2.47;        // så høyt når tavla. Over den går det en bjelke
const DOTS = 512;            // punkter i bredden
const NEAR = 2.6;            // så nær må du stå for å velge
const SURE = 5;              // sekunder du har på deg til å trykke en gang til på skiltet for gjester

// Portalen ved tavla. Kommer du tilbake fra en modus, er det den du kommer ut av.
export const leadsBack = (portal, key) => portal.to === key || (isMode(portal.to) && isMode(key));

// Hva som er åpent akkurat nå, så tavla vet når den må tegnes på nytt.
const opened = () => [...MODES.map((m) => m.key), 'jungel'].filter(isOpen).join();

export class ModeBoard {
  constructor(quest, portal) {
    Object.assign(this, { quest, game: quest.game, portal });
    portal.to = chosen;
    // Nederst står skiltet for gjester, så lenge noe er låst.
    this.guests = anyLocked() && !firstVisit(); // første gang skal ikke det være en snarvei forbi historien
    const rows = MODES.length + (this.guests ? 1 : 0);
    const high = TOP + rows * ROW + 0.04;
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
    this.mesh.position.set((portal.x + 0.5) * CELL + 2.05, HIGHEST - high / 2, portal.y * CELL + 0.08);
    this.list = Array.from({ length: rows }, (_, i) => {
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
    MODES.forEach((m, n) => { this.list[n].material.uniforms.uGlow.value = (m.key === chosen ? 1.3 : isOpen(m.key) ? 0.25 : 0) + this.list[n].down; });
    if (this.guests) this.list.at(-1).material.uniforms.uGlow.value = (this.sure > 0 ? 1.3 : 0.25) + this.list.at(-1).down;
    if (this.sure > 0 && (this.sure -= delta) <= 0) this.draw();
    if (this.open !== opened()) {
      const before = this.open.includes('jungel');
      this.draw();
      if (!before && isOpen('jungel')) this.showJungle();
    }
  }

  choose(i) {
    this.list[i].down = 1;
    this.game.sound.once('knapp');
    if (i === MODES.length) { this.welcome(); return; }
    const { key, name } = MODES[i];
    this.onLook?.(key); // topplista for det du ser på, også når det er låst
    if (!isOpen(key)) { this.game.say(`${name} is locked.\n${hintOf(key)}.`, 5); return; }
    chosen = this.portal.to = key;
    this.draw();
    if (firstVisit()) { this.game.say('Find Kiki first!', 3); return; }
    this.game.say(`${name}\nWalk into the red portal.`, 4);
  }

  // Gjester får slippe å spille seg fram. Man må trykke to ganger, så ingen gjør det ved et uhell.
  welcome() {
    const { game } = this;
    if (!anyLocked()) return;
    if (!(this.sure > 0)) { this.sure = SURE; this.draw(); return; }
    this.sure = 0;
    letGuestIn();
    game.sound.once('nokkel');
    game.say('Everything is open!', 4);
    this.draw();
  }

  // Det grønne lyset i skapet, når det åpnes mens du er her.
  showJungle() {
    for (const t of this.game.bane.things) if (t.type === 'portal' && t.to === 'jungel') this.game.showOpen(t);
    this.quest.lobby?.jungleSign();
  }

  draw() {
    const { pen, map } = this;
    this.locked = anyLocked();
    this.open = opened();
    const s = DOTS / WIDE;
    blank(pen, DOTS, map.image.height, '255, 122, 90');
    write(pen, 'GAME MODES', DOTS / 2, 0.15 * s, 62, BAD, { align: 'center', weight: 800 });
    pen.fillStyle = DIM;
    pen.fillRect(28, (TOP - 0.03) * s, DOTS - 56, 3);
    MODES.forEach((m, i) => {
      const y = (TOP + (i + 0.5) * ROW) * s;
      const on = m.key === chosen;
      const open = isOpen(m.key);
      const note = open ? noteOf(m) : hintOf(m.key);
      if (on) { pen.fillStyle = '#123524'; pen.fillRect(14, y - 0.43 * ROW * s, DOTS - 28, 0.86 * ROW * s); }
      write(pen, m.name.toUpperCase(), 30, note ? y - 11 : y, note ? 32 : 35, on ? ON : open ? '#58b486' : '#7d8583', { weight: 700 });
      if (note) write(pen, note.toUpperCase(), 30, y + 17, open ? 23 : 21, on ? '#ffc46a' : open ? '#a07c46' : '#e0b45c');
      if (!open) padlock(pen, DOTS - 104, y - 12, '#7d8583');
    });
    if (this.guests) {
      const y = (TOP + (MODES.length + 0.5) * ROW) * s;
      pen.fillStyle = DIM;
      pen.fillRect(28, y - 0.5 * ROW * s, DOTS - 56, 3);
      const [big, small] = !this.locked ? ['WELCOME!', 'EVERYTHING IS OPEN'] : this.sure > 0 ? ['SURE?', 'PRESS ONE MORE TIME'] : ['JUST VISITING?', 'OPEN EVERYTHING FOR NOW'];
      write(pen, big, 30, y - 8, 32, ON, { weight: 700 });
      write(pen, small, 30, y + 20, 23, '#a07c46');
    }
    map.needsUpdate = true;
  }

  dispose() {
    this.buttons.dispose();
    this.map.dispose();
  }
}
