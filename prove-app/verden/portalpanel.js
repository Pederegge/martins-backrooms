// Panelet som kommer når du går bort til en portal i lobbyen. Her velger du figur, vanskelighetsgrad, bane, tid og liv før du går inn.
// I brillene peker du og trykker av, eller trykker på det med hånden. PLAY lyser fra starten, så A går rett inn.
// På skjerm ser du på det og klikker. Enter er PLAY, og tallene 1 til 5 bytter i hver sin linje.
// Deler flere moduser portalen, står de øverst, og du velger en av dem der. Tab bytter på skjerm.
import * as THREE from 'three';
import { keysOf, choose as chooseGround, chosen as chosenGround, goalOf, nameOf as groundName } from './duellbaner.js';
import { beasts, choicesFor, chosenBeast, choose, chosen, giftOf, onChange, wishFor } from './figurer.js';
import { nameOf } from './slagene.js';
import { beGuard, guardKind, guardKinds } from './romningsvakt.js';
import { NAMES, askAll, crew } from './flokk.js';
import { hintOf, isOpen } from './laaser.js';
import { wasHome } from './lagret.js';
import { LEVELS, level, livesOf, onLevel, setLevel } from './nivaa.js';
import { fetchViews, view } from './banebilde.js';
import { MODES } from './moduser.js';
import { FOR_ALL, lobbyOpen, placesIn } from './rom.js';
import * as style from './tavlestil.js';
import { OPTIONS, counts, own, pick, put } from './valg.js';

const SIZE = [1.76, 1.1];               // meter
const DOTS = [1536, 960];               // og punkter
const PHOTO = { x: 44, y: 172, w: 556, h: 572 };   // bildet av banen, og der bytter du bane
const LINES = { x: 640, y: 172, w: 852, h: 572, most: 116 }; // linjene ved siden av, og så høy en av dem kan være
const VALUE = 240;                      // så langt inn på linja står verdien, med en pil på hver side
const ARROW = 88;
const BACK = { x: 44, y: 818, w: 300, h: 104 };
const PLAY = { x: 376, y: 814, w: 1116, h: 104 };
const TABS = { x: 44, y: 16, w: 1448, h: 96, gap: 24 }; // modusene som deler portalen, side om side der navnet ellers står
const HEART = '#ff5a4a';
const OUT = 0.36;                       // så langt fra veggen henger det
const CLEAR = 0.24;                     // og så langt til høyre når det henger en tavle på veggen rett til venstre
const [AWAY, ASIDE] = [2.7, 1.5];       // går du lenger unna enn dette, lukkes det
const TOUCH = 0.035;                    // så nær må fingeren være
const SHOWS = 0.16;                     // sekunder det bruker på å komme

// Det viktigste om hver modus, i noen få ord.
const ABOUT = {
  gladiator: 'How many waves can you beat?', duell: 'Bonk the other apes', overlev: 'Build walls and hold them', kokos: 'Hit as many targets as you can', ting: 'Stand still. Then find who is alive',
  monsteret: 'Catch the apes. Then hide', romning: 'Find two cards and run to the boat', uendelig: 'Find the stairs in time', bossjakt: 'All the bosses, one by one', sandbox: 'Toys, monsters and no rules',
};

// Fargen til en portal, lys nok til skrift og lister.
export const glassOf = (rgb) => `rgb(${rgb.map((v) => Math.round(255 * Math.min(1, 0.32 + 0.75 * v))).join()})`;
const middle = ({ x, y, w, h }) => [x + w / 2, y + h / 2];
const within = ({ x, y, w, h }, px, py) => px >= x && px < x + w && py >= y && py < y + h;

// Et hjerte med midten i x og y.
function heart(pen, x, y, r) {
  pen.fillStyle = HEART;
  pen.beginPath();
  pen.moveTo(x, y + r);
  pen.bezierCurveTo(x - 1.7 * r, y - 0.2 * r, x - 0.9 * r, y - 1.3 * r, x, y - 0.45 * r);
  pen.bezierCurveTo(x + 0.9 * r, y - 1.3 * r, x + 1.7 * r, y - 0.2 * r, x, y + r);
  pen.fill();
}

const [spot, ray, tip] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const side = new THREE.Quaternion();

// Vil du spille med noen du ikke kjenner? Valget gjelder alle portalene, og det er der bare når de åpne stedene er åpne.
const WITH = 'chimps.medhvem';
let everyone = FOR_ALL; // det mest sosiale er det vanlige, men ikke før det er åpent for alle
try { everyone = (localStorage.getItem(WITH) ?? (FOR_ALL ? 'alle' : 'laget')) === 'alle'; } catch { /* da er det det vanlige */ }
export const playsWith = () => (lobbyOpen() && everyone ? 'alle' : 'laget');
function playWith(all) { everyone = all; try { localStorage.setItem(WITH, all ? 'alle' : 'laget'); } catch { /* da gjelder det til du lukker spillet */ } }

let current = null; // graden kan byttes i menyen også
onLevel(() => { if (current?.gate) current.draw(); });

export class GatePanel {
  constructor(hall, { size = SIZE, dots = DOTS, tone = style.ICE } = {}) {
    Object.assign(this, { hall, game: hall.game, gate: null, rows: [], at: null, held: {}, near: {}, age: 0, size, dots });
    const { root, pen, map } = style.mounted(size, dots, tone);
    Object.assign(this, { pen, map, mesh: root });
    root.children.at(-1).material.toneMapped = false;
    root.visible = false;
    root.traverse((o) => { o.userData.waits = true; }); // den slås av og på her, ikke av bakvegg.js
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.012, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    this.dot.position.z = 0.006;
    this.dot.renderOrder = 6;
    this.dot.userData.waits = true;
    this.mesh.add(this.dot);
    this.off = onChange(() => { if (this.gate) this.draw(); });
    current = this;
  }

  show(gate) {
    const { game, mesh } = this;
    this.gate = gate;
    this.age = 0;
    this.at = 'play';
    this.seen = undefined;
    this.held.fire = true; // det som er nede fra før, teller ikke
    this.near = {};
    this.who = null;
    this.layout();
    fetchViews(this.rows.some((r) => r.photo) ? keysOf(gate.key) : gate.games?.length > 1 ? gate.games : [this.place]);
    mesh.position.copy(gate.wall).addScaledVector(gate.out, OUT).addScaledVector(gate.right, gate.games?.length > 1 ? CLEAR : 0);
    mesh.position.y = THREE.MathUtils.clamp(game.head.y + 0.06, 0.86, 1.3);
    mesh.rotation.y = Math.atan2(gate.out.x, gate.out.z);
    mesh.visible = true;
    mesh.scale.setScalar(0.01);
    mesh.updateMatrixWorld(true);
    game.sound?.once('ping');
    this.draw();
  }

  layout() {
    const { gate } = this;
    this.rows = this.lines(gate.key);
    // Banen velges på bildet. De andre linjene deler plassen ved siden av, og med mange blir de litt lavere.
    const beside = this.rows.filter((r) => !r.photo);
    const high = Math.min(LINES.most, LINES.h / beside.length);
    beside.forEach((r, i) => { r.at = { ...LINES, y: LINES.y + (LINES.h - high * beside.length) / 2 + i * high, h: high - 14 }; });
    for (const r of this.rows) if (r.photo) r.at = PHOTO;
  }

  close() {
    this.keepFigure();
    this.gate = null;
    this.mesh.visible = false;
  }

  // Figuren byttes først når du går inn eller bort, så ikke alle du blar forbi, må lastes ned.
  keepFigure() {
    if (this.who && this.who !== chosen()) choose(this.game, this.who);
    this.who = null;
  }

  // Hvem som er med deg inn, og hvor mange det er plass til.
  team() {
    const { room } = this.game.together ?? {};
    if (!room || room.alone) return '';
    const inside = this.game.together.convoy.inside(this.gate.key);
    if (inside.length) return `${inside.join(' AND ').toUpperCase()} ${inside.length > 1 ? 'ARE' : 'IS'} IN HERE. YOU PLAY TOGETHER`;
    const mates = room.open ? room.mates : [...room.people.keys()];
    if (!mates.length) return '';
    const names = mates.map((seat) => room.nameOf(seat).toUpperCase());
    if (playsWith() === 'alle') return `YOU AND ${names.join(', ')} GO IN TOGETHER`;
    return `YOU AND ${names.join(', ')}. ${names.length + 1} OF ${this.gate.mode.seats ?? 4} PLAYERS`;
  }

  // Det du har valgt å gjøre i kokosnøttmodusen: kastingen, mesterskapet eller skytebanen.
  get play() { return this.gate?.key === 'kokos' ? pick('kokos', 'play') : null; }

  get practice() { return this.play === 'range'; }

  // Linjene for en modus. step går til den neste eller den forrige.
  lines(key) {
    const { mode } = this.gate;
    const rows = [];
    const cycle = (list, now, by) => list[(Math.max(0, list.indexOf(now)) + by + list.length) % list.length];
    const figures = key === 'duell' ? [] : choicesFor(key).filter((f) => f.open); // i Gun Ape PvP velger du i galleriet inne på banen
    if (figures.length > 1) {
      const now = () => figures.find((f) => f.id === (this.who ?? chosen())) ?? figures[0];
      rows.push({ name: 'PLAY AS', face: () => now().id, value: () => now().name, about: () => now().gift, step: (by) => { this.who = cycle(figures, now(), by).id; } });
    }
    if (key === 'monsteret') {
      const escapes = pick(key, 'play') === 'escape'; // der er monsteret det du er når det er din tur til å være vakt
      const list = escapes ? guardKinds() : beasts().map((f) => f.id);
      const now = () => (escapes ? guardKind() : list.includes(chosenBeast()) ? chosenBeast() : list[0]);
      rows.push({ name: escapes ? 'GUARD' : 'MONSTER', face: now, value: () => nameOf(now()).toUpperCase(), about: () => (escapes ? 'WHEN IT IS YOUR TURN' : giftOf(now())), step: (by) => (escapes ? beGuard : wishFor)(cycle(list, now(), by)) });
    }
    if (lobbyOpen()) {
      const { room } = this.game.together;
      const team = room.open ? room.mates.length : room.people.size;
      rows.push({ name: 'PLAY WITH', value: () => (everyone ? 'EVERYONE' : team ? 'MY TEAM' : 'JUST ME'), about: () => (everyone ? `UP TO ${placesIn(key)} APES` : ''), step: () => { playWith(!everyone); this.layout(); } });
      if (everyone) return rows; // da er det de vanlige valgene som gjelder, så alle spiller det samme
    }
    // Vennene dine fra historien. Uten dem er det de tilfeldige apene som er med.
    if (wasHome() && key !== 'overlev') { // der er det ingen andre aper å bytte ut
      const teams = [[], [0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]];
      const now = () => teams.find((t) => String(t) === String(crew())) ?? teams[0];
      rows.push({ name: 'TEAM UP', value: () => now().map((id) => NAMES[id]).join(' + ').toUpperCase() || 'ANYONE', about: () => '', step: (by) => askAll(cycle(teams, now(), by)) });
    }
    const grade = () => LEVELS.find((l) => l.id === level());
    if (mode?.level !== false) rows.push({ name: 'LEVEL', value: () => grade().name, about: () => grade().about.toUpperCase(), step: (by) => setLevel(cycle(LEVELS, grade(), by).id) });
    if (['duell', 'sandbox'].includes(key)) rows.push({ name: 'MAP', photo: () => chosenGround(key), many: keysOf(key).length, value: () => groundName(chosenGround(key)), about: () => { const goal = key === 'duell' && !pick('duell', 'lives') && goalOf(chosenGround(key)); return goal ? `FIRST TO ${goal} WINS` : ''; }, step: (by) => chooseGround(cycle(keysOf(key), chosenGround(key), by)) });
    for (const o of OPTIONS[key]) {
      const usual = () => (o.level ? livesOf(o.usual) : o.usual);
      const list = () => (typeof o.usual === 'number' ? [...new Set([...o.of, usual()])].sort((a, b) => a - b) : o.of); // ord står i den rekkefølgen de er skrevet
      const now = () => own(key, o.key) ?? usual();
      const off = () => this.play && this.play !== 'throw' && !o.aside; // skytebanen har ingen klokke, og mesterskapet har sin egen
      rows.push({
        name: o.name, hearts: o.key === 'lives' ? now : null, value: () => (o.say ? o.say(now()) : String(now())), about: () => (off() ? 'ONLY FOR COCONUTS' : o.idle?.() || now() === usual() ? 'THE USUAL' : ''),
        step: (by) => { const next = cycle(list(), now(), by); put(key, o.key, next === usual() ? undefined : next); if (o.key === 'play' && key === 'monsteret') this.turned(); },
      });
    }
    return rows;
  }

  // Modusene som deler portalen, og hvor de står på bildet.
  get siblings() {
    const { games = [] } = this.gate;
    if (games.length < 2) return [];
    const wide = (TABS.w - TABS.gap * (games.length - 1)) / games.length;
    return games.map((key, i) => ({ key, at: { ...TABS, x: TABS.x + i * (wide + TABS.gap), w: wide } }));
  }

  // Bytter til en av de andre modusene i den samme portalen.
  swap(key) {
    const { game, gate } = this;
    if (key === gate.key) return;
    if (!isOpen(key)) { game.say(`${MODES.find((m) => m.key === key).name}\n${hintOf(key)}.`, 4); return; }
    this.hall.prefer(gate, key);
    this.layout();
  }

  // PLAY er byttet i Be the monster. Da er det en annen figur du velger, og et annet sted på bildet.
  turned() { this.layout(); fetchViews([this.place]); }

  // Stedet på bildet når det ikke er et kart å velge.
  get place() { const { key } = this.gate; return key === 'monsteret' && pick(key, 'play') === 'escape' ? 'romning' : key; }

  // Hva som er på et punkt på bildet: 'play', 'back', navnet på en av modusene øverst, eller [linje, -1 eller 1].
  find(x, y) {
    const tab = this.siblings.find((t) => within(t.at, x, y));
    if (tab) return tab.key;
    const i = this.rows.findIndex((r) => within(r.at, x, y));
    if (i >= 0) {
      const { photo, at } = this.rows[i];
      const left = photo ? at.x : at.x + VALUE;
      return x > left - 20 ? [i, x < (left + at.x + at.w) / 2 ? -1 : 1] : null;
    }
    return within(BACK, x, y) ? 'back' : within(PLAY, x, y) ? 'play' : null;
  }

  // Midten av noe man kan trykke på, i punkter. Prøvene bruker den.
  where(it) {
    if (it === 'play') return middle(PLAY);
    if (it === 'back') return middle(BACK);
    if (typeof it === 'string') return middle(this.siblings.find((t) => t.key === it).at);
    const { at, photo } = this.rows[it[0]];
    const left = photo ? at.x : at.x + VALUE;
    return [it[1] < 0 ? left + ARROW / 2 : at.x + at.w - ARROW / 2, at.y + at.h / 2];
  }

  // Et punkt på bildet fra et sted på tavla, i meter fra midten.
  dotAt(p) { return this.find((0.5 + p.x / this.size[0]) * this.dots[0], (0.5 - p.y / this.size[1]) * this.dots[1]); }

  over(p) { return Math.abs(p.x) <= this.size[0] / 2 && Math.abs(p.y) <= this.size[1] / 2; }

  // Det en stråle treffer. Prikken viser hvor.
  aim(from, way) {
    const { mesh, dot } = this;
    side.copy(mesh.quaternion).invert();
    const p = spot.copy(from).sub(mesh.position).applyQuaternion(side);
    const d = ray.copy(way).applyQuaternion(side);
    if (d.z > -0.05 || p.z < 0) return null;
    p.addScaledVector(d, -p.z / d.z);
    if (!this.over(p)) return null;
    dot.visible = true;
    dot.position.x = p.x;
    dot.position.y = p.y;
    return this.dotAt(p);
  }

  // Det en finger trykker på.
  touch(h, name) {
    side.copy(this.mesh.quaternion).invert();
    tip.copy(h.position).addScaledVector(h.direction, 0.09);
    for (const p of [tip, h.position]) {
      const l = spot.copy(p).sub(this.mesh.position).applyQuaternion(side);
      if (!this.over(l) || Math.abs(l.z) > TOUCH) continue;
      if (this.near[name]) return null;
      this.near[name] = true;
      if (this.calm > 0) return null; // avtrekkeren tok det alt
      return this.dotAt(l);
    }
    const back = spot.copy(tip).sub(this.mesh.position).applyQuaternion(side).z;
    if (back > TOUCH * 2) this.near[name] = false;
    return null;
  }

  update(delta) {
    const { game, gate, mesh, held } = this;
    if (!gate) return;
    this.age += delta;
    this.calm = Math.max(0, (this.calm ?? 0) - delta);
    const grown = Math.min(1, this.age / SHOWS);
    mesh.scale.setScalar(Math.max(0.01, 1 - (1 - grown) ** 3));
    if (this.late && (this.wait -= delta) < 0) this.draw(); // et bilde var ikke kommet
    if (game.light || game.trip) { if (game.trip) this.close(); return; }
    const [x, z] = [game.head.x - gate.wall.x, game.head.z - gate.wall.z];
    if (x * gate.out.x + z * gate.out.z > AWAY || Math.abs(x * gate.right.x + z * gate.right.z) > ASIDE) { this.close(); return; }
    this.dot.visible = false;
    if (!game.inVR) {
      this.look(this.aim(game.head, game.forward));
      return;
    }
    const hands = game.hands();
    let [fire, seen] = [false, null];
    for (const s of game.renderer.xr.getSession?.()?.inputSources ?? []) {
      const h = hands[s.handedness === 'left' ? 'L' : 'R'];
      const down = Boolean(s.gamepad?.buttons[0]?.pressed || s.gamepad?.buttons[4]?.pressed);
      if (h) {
        const pressed = this.touch(h, s.handedness);
        if (pressed) { game.shudder?.(0.5, 40, s.handedness === 'left' ? 'L' : 'R'); this.press(pressed); return; }
        const it = this.aim(h.position, h.direction);
        if (it && (!seen || down)) seen = it;
      }
      fire ||= down && !this.near[s.handedness]; // trykker du med fingeren og avtrekkeren på likt, teller det én gang
    }
    this.look(seen);
    if (fire && !held.fire) { held.fire = true; this.calm = 0.4; this.press(this.at); return; }
    held.fire = fire;
  }

  // Det du peker på, lyser. Peker du på ingenting, er det PLAY.
  look(it) {
    const at = it ?? 'play';
    if (String(at) === String(this.at)) return;
    this.at = at;
    this.draw();
  }

  press(it) {
    const { game, gate } = this;
    if (!gate || !it) return;
    game.sound?.once('knapp');
    if (it === 'back') { this.close(); return; }
    if (it === 'play') { this.close(); this.hall.go(gate); return; }
    if (typeof it === 'string') this.swap(it); else this.rows[it[0]].step(it[1]);
    this.draw();
  }

  // Et klikk på skjerm. Er musa fri, gjelder stedet du klikket.
  click(e) {
    if (!this.gate) return false;
    if (e) {
      const { left, top, width, height } = this.game.renderer.domElement.getBoundingClientRect();
      const way = new THREE.Vector3(((e.clientX - left) / width) * 2 - 1, 1 - ((e.clientY - top) / height) * 2, 0.5).unproject(this.game.camera).sub(this.game.head).normalize();
      this.press(this.aim(this.game.head, way));
    } else this.press(this.dot.visible ? this.aim(this.game.head, this.game.forward) : null);
    return true;
  }

  // Tastene på skjerm. Svarer ja når panelet tok den.
  key(code) {
    if (!this.gate) return false;
    if (code === 'Enter' || code === 'Space') { this.press('play'); return true; }
    if (code === 'Backspace') { this.press('back'); return true; }
    if (code === 'Tab' && this.siblings.length) { const { games, key } = this.gate; this.press(games[(games.indexOf(key) + 1) % games.length]); return true; }
    if (/^Digit[1-9]$/.test(code) && this.rows[+code.at(-1) - 1]) { this.press([+code.at(-1) - 1, 1]); return true; }
    return false;
  }

  draw() {
    const { pen, map, gate, rows, at } = this;
    const { css, mode, key } = gate;
    // Bytter du grad, kan det vanlige bli det samme som du hadde valgt. Da er det ikke noe eget valg lenger.
    for (const o of OPTIONS[key]) if (o.level && own(key, o.key) === livesOf(o.usual)) put(key, o.key, undefined);
    const [w, h] = this.dots;
    style.backdrop(pen, w, h, css);
    const tabs = this.siblings;
    if (tabs.length) tabs.forEach((t) => this.drawTab(t));
    else style.headline(pen, mode.name.toUpperCase(), w / 2, 66, 96, css, { room: w - 120 });
    style.write(pen, ABOUT[this.place] ?? ABOUT[key], w / 2, tabs.length ? 145 : 134, 36, style.SOFT, { align: 'center', room: w - 120 });
    const ground = rows.find((r) => r.photo);
    const { x, y } = PHOTO;
    const here = view(pen, ground?.photo() ?? this.place, x, y, PHOTO.w, PHOTO.h);
    Object.assign(pen, { strokeStyle: css, lineWidth: 4 });
    pen.beginPath(); pen.roundRect(x, y, PHOTO.w, PHOTO.h, 22); pen.stroke();
    rows.forEach((row, i) => { if (row.photo) this.drawMap(row, i); else this.drawRow(row, i); });
    const ranked = (this.play === 'cup' || counts(key)) && !this.practice;
    const note = this.team() || (key === 'sandbox' ? 'PRESS X INSIDE FOR THE TOY BOX' : this.practice ? 'JUST PRACTICE. NO SCORE' : ranked ? 'COUNTS FOR THE HIGH SCORE' : 'JUST FOR FUN. NO POINTS OR HIGH SCORE');
    style.write(pen, note, w / 2, 781, 30, ranked ? style.SOFT : style.SUN, { align: 'center', room: w - 120 });
    style.panel(pen, BACK.x, BACK.y, BACK.w, BACK.h, { tone: at === 'back' ? style.SUN : style.ICE, lit: at === 'back', round: 28 });
    style.write(pen, 'BACK', ...middle(BACK), 50, at === 'back' ? style.SUN : style.PALE, { align: 'center', weight: 900 });
    style.button(pen, this.game.together?.convoy?.inside(key).length ? 'JOIN' : 'PLAY', PLAY.x, PLAY.y, PLAY.w, PLAY.h, { tone: at === 'play' ? style.SUN : '#a58a45', mark: false });
    this.late = !here;
    this.wait = 0.25;
    map.needsUpdate = true;
  }

  // En av modusene som deler portalen. Den valgte er fylt med farge, og de andre er glass.
  drawTab({ key, at: { x, y, w, h } }) {
    const { pen, gate, at } = this;
    const [name, mid, on] = [MODES.find((m) => m.key === key).name.toUpperCase(), y + h / 2 + 3, at === key];
    const tone = glassOf(gate.rgbs[key]);
    if (key === gate.key) { style.button(pen, name, x, y, w, h - 8, { tone, mark: false }); return; }
    style.panel(pen, x, y, w, h, { tone: on ? style.SUN : tone, lit: on, round: 26, edge: on ? 5 : 3 });
    const open = isOpen(key);
    if (!open) style.lock(pen, x + 60, mid - 4, 50);
    style.write(pen, name, x + w / 2, mid, 48, !open ? style.SOFT : on ? style.SUN : style.PALE, { align: 'center', weight: 900, room: w - 180 });
  }

  // Bildet av banen, med navnet nederst og en pil på hver side.
  drawMap(row, i) {
    const { pen, at, gate } = this;
    const { x, y, w, h } = PHOTO;
    const shade = pen.createLinearGradient(0, y + h - 190, 0, y + h);
    shade.addColorStop(0, 'rgba(3, 8, 12, 0)');
    shade.addColorStop(0.55, 'rgba(3, 8, 12, .78)');
    shade.addColorStop(1, 'rgba(3, 8, 12, .92)');
    pen.fillStyle = shade;
    pen.beginPath(); pen.roundRect(x + 2, y + h - 190, w - 4, 188, [0, 0, 20, 20]); pen.fill();
    const about = row.about();
    style.headline(pen, row.value(), x + w / 2, y + h - (about ? 92 : 74), 56, style.SUN, { room: w - 40 });
    if (about) style.write(pen, about, x + w / 2, y + h - 50, 27, style.PALE, { align: 'center', room: w - 40 });
    style.pages(pen, keysOf(gate.key).indexOf(row.photo()), row.many, x + w / 2, y + h - 20);
    style.chip(pen, 'PICK A MAP', x + w / 2, y + 40, 28, style.ICE);
    for (const way of [-1, 1]) this.drawArrow(way < 0 ? x + 12 : x + w - 12 - ARROW, y + h / 2 - 70, 120, way, at?.[0] === i && at[1] === way, true);
  }

  drawArrow(x, y, h, way, on, solid = false) {
    const { pen } = this;
    if (solid) { pen.fillStyle = 'rgba(4, 12, 18, .72)'; pen.beginPath(); pen.roundRect(x, y, ARROW, h, 20); pen.fill(); }
    style.panel(pen, x, y, ARROW, h, { tone: on ? style.SUN : style.ICE, lit: on, round: 20 });
    this.arrow(x + ARROW / 2, y + h / 2, way, on ? style.SUN : style.PALE);
  }

  // En linje: navnet på valget, og verdien mellom to piler.
  drawRow(row, i) {
    const { pen, at } = this;
    const { x, y, w, h } = row.at;
    const [left, wide, mid] = [x + VALUE, w - VALUE, y + h / 2];
    style.write(pen, row.name, x, mid, 38, style.SOFT, { weight: 800, room: VALUE - 24 });
    style.panel(pen, left, y, wide, h, { round: 20 });
    for (const way of [-1, 1]) this.drawArrow(way < 0 ? left : left + wide - ARROW, y, h, way, at?.[0] === i && at[1] === way);
    const face = row.face?.();
    const [size, room] = [h - 8, wide - 2 * ARROW - 30 - (face ? h : 0)];
    const middle = left + wide / 2 + (face ? size / 2 : 0);
    if (face) style.portrait(pen, face, left + ARROW + 10, y + 4, size, style.ICE);
    const about = row.about();
    const line = about ? mid - h * 0.15 : mid;
    const many = row.hearts?.();
    if (many > 5) { heart(pen, middle - 44, line, 22); style.write(pen, `x${many}`, middle - 10, line, 48, style.PALE, { weight: 900 }); }
    else if (many) for (let k = 0; k < many; k++) heart(pen, middle + (k - (many - 1) / 2) * 56, line, about ? 20 : 23);
    else style.write(pen, row.value(), middle, line, Math.min(48, h * 0.56), style.PALE, { align: 'center', weight: 900, room });
    if (about) style.write(pen, about, middle, mid + h * 0.3, Math.min(25, h * 0.32), style.SUN, { align: 'center', weight: 700, room });
  }

  arrow(x, y, way, colour) {
    const { pen } = this;
    pen.fillStyle = colour;
    pen.beginPath();
    pen.moveTo(x + way * 18, y);
    pen.lineTo(x - way * 14, y - 24);
    pen.lineTo(x - way * 14, y + 24);
    pen.fill();
  }

  dispose() {
    this.off();
    this.gate = null;
    this.map.dispose();
    this.mesh.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }
}
