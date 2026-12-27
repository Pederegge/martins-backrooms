// Spillmodusene ved siden av historien, og rekordene.
// Hver modus er et kart i MAPS i bane.js med et eget kapittel, og har sin egen portal i lobbyen, se portalhall.js.
import * as THREE from 'three';
import { PLACES, readTrip } from './lagret.js';
import { DUEL_NAME, ORDER } from './lett.js';
import { Buttons } from './knapper.js';
import { anyLocked, firstVisit, isGift, letGuestIn } from './laaser.js';
import { LAMP, ON, blank, piece, write } from './teknikk.js';
import { counts } from './valg.js';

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
// Har du stilt om på tid eller liv ved portalen, teller den ikke.
export function beat(key, now, less = []) {
  if (!counts(key)) return false;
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

// Linja under navnet på forsiden: rekorden, eller stedet du er kommet til i en tur som ikke er over.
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

// Kommer du tilbake fra en modus, er det portalen til den du kommer ut av.
export const leadsBack = (portal, key) => portal.to === key;

// --- Skiltet for gjester i lobbyen ---

const [WIDE, HIGH] = [1.3, 0.42]; // meter
const DOTS = 512;            // punkter i bredden
const NEAR = 2.2;            // så nær må du stå for å trykke
const SURE = 5;              // sekunder du har på deg til å trykke en gang til

// Gjester får slippe å spille seg fram. Henger bare der så lenge noe er låst, og ikke første gang, for da er det en snarvei forbi historien.
export const guestsWelcome = () => anyLocked() && !firstVisit();

export class GuestSign {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(quest, parent) {
    Object.assign(this, { quest, game: quest.game, root: parent, spot: new THREE.Vector3() });
    const canvas = Object.assign(document.createElement('canvas'), { width: DOTS, height: Math.round((DOTS * HIGH) / WIDE) });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    const back = new THREE.Mesh(new THREE.BoxGeometry(WIDE + 0.08, HIGH + 0.08, 0.05), new THREE.MeshBasicMaterial({ color: 0x0b0d0e }));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map }));
    back.position.set(0, 0.95, 0.11);
    face.position.set(0, 0.95, 0.137);
    const mesh = piece('kontroll', 'knapp', { colour: LAMP, glow: 0.5, lit: 0, light: [0.4, 0.42, 0.4] });
    const place = new THREE.Vector3(WIDE / 2 - 0.15, 0.95, 0.155);
    mesh.position.copy(place);
    mesh.rotation.x = Math.PI / 2;
    mesh.scale.setScalar(1.6);
    parent.add(back, face, mesh);
    this.button = { mesh, material: mesh.material, place, down: 0, wall: true };
    this.buttons = new Buttons(this.game, [this.button]);
    this.draw();
  }

  update(delta) {
    const { game, buttons, button } = this;
    this.root.getWorldPosition(this.spot);
    const near = Math.hypot(game.head.x - this.spot.x, game.head.z - this.spot.z) < NEAR;
    if (near && buttons.read() === 0) this.press();
    if (!near) buttons.clicked = false;
    buttons.spring(delta);
    button.material.uniforms.uGlow.value = (this.sure > 0 ? 1.3 : 0.4) + button.down;
    if (this.sure > 0 && (this.sure -= delta) <= 0) this.draw();
  }

  // Man må trykke to ganger, så ingen gjør det ved et uhell.
  press() {
    const { game } = this;
    this.button.down = 1;
    game.sound.once('knapp');
    if (!anyLocked()) return;
    if (!(this.sure > 0)) { this.sure = SURE; this.draw(); return; }
    this.sure = 0;
    letGuestIn();
    game.sound.once('nokkel');
    game.say('Everything is open!', 4);
    this.draw();
  }

  draw() {
    const { pen, map } = this;
    blank(pen, DOTS, map.image.height);
    const [big, small] = !anyLocked() ? ['WELCOME!', 'EVERYTHING IS OPEN'] : this.sure > 0 ? ['SURE?', 'PRESS ONE MORE TIME'] : ['JUST VISITING?', 'OPEN EVERYTHING FOR NOW'];
    write(pen, big, 26, 62, 42, ON, { weight: 800 });
    write(pen, small, 26, 114, 25, '#c79a55', { weight: 700 });
    map.needsUpdate = true;
  }

  dispose() {
    this.buttons.dispose();
    this.map.dispose();
  }
}
