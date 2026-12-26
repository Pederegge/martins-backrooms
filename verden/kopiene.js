// Kopiene: avdelingen på romskipet der romvesenene lager kopier av apene de har fanget. Den ligger mellom de skeive husene og romskipet.
// I hvert av de tre rommene sitter det fire aper bak glass. Én er ekte, og resten er kopier. Slipper du ut en kopi, jager den deg.
// Rommene åpner seg etter hverandre, og det blir vanskeligere å se forskjell. Porten står midt i hallen hele tiden.
import * as THREE from 'three';
import * as look from './flater.js';
import { Bane, CELL, HEIGHT, SHIP, cellIndex, edgeIndex } from './bane.js';
import { Chimp, PLAIN, SUBTLE, loadApes } from './ape.js';
import { COPIES } from './lett.js';
import { load } from './lyd.js';
import { BORROWED, Mimic, TRAPPED, WORDS } from './mimic.js';
import { LAMP, blank, write } from './teknikk.js';
import { Hunter, CHOICES } from '../monstre/jeger.js';
import { Voice } from '../monstre/stemme.js';

const GATE = { x: 16, y: 21 };
const START = { x: 16, y: 27, turn: 0 };
// Rommene. cells er rutene apene sitter i, face er veien de ser, og door er strekene som er stengt til rommet før er løst.
const ROOMS = [
  { middle: [5, 20], cells: [1, 3, 5, 7].map((x) => [x, 16]), face: 's', hint: 'One is real.', door: null },
  { middle: [26, 9], cells: [6, 8, 10, 12].map((y) => [30, y]), face: 'v', hint: 'Look closer.', door: ['v', 20, 20, 2] },
  { middle: [15, 6], cells: [12, 14, 16, 18].map((x) => [x, 2]), face: 's', hint: 'Copies copy you.', door: ['h', 16, 18, 1] },
];
const TURNS = { s: 0, v: -Math.PI / 2 };   // veien apene ser, i radianer
const SEATS = [[14.1, 19.2], [18.4, 19.2], [18.4, 23.2]]; // her venter de du har reddet, i ruter
const HOLD = 0.9;        // sekunder hånda må ligge på platen
const NEAR = 0.24;       // så nær platen må hånda være
const CLOSE = 2.3;       // og så nær må du stå på skjermen
const TALK = 2.6;        // så nær glasset må du være for at apen sier noe
const SHOWN = 19;        // rom lenger unna enn dette tegnes ikke, i meter
const LUNGE = [0.5, 1.45]; // sekunder den samler seg, og så langt den når
const TELLS = 1.5;       // sekunder fra glasset går opp til kopien viser hvem den er
const HEARD = 14;        // og så nær må du være for at den snakker til deg
const LOUD = 3.2;        // så høyt den snakker når den er ute
const ALIVE = 24;        // skrittene i gulvet høres så langt unna

// Kopiene sier det samme høyt, i samme rekkefølge som i verktoy/mimic.py.
const SAYS = {
  real: ['Ooh ooh!', 'Ooh? Banana?', 'Ooh! Aah!'],
  copy: ['I am normal chimp.', 'Let out me. Please. Me.', 'Friend. Friend. Friend.', 'I have two arms. Yes.', 'Hello same as me.'],
};

const V = (...a) => new THREE.Vector3(...a);
const clamp = THREE.MathUtils.clamp;
const shuffled = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

export async function map() {
  const bane = new Bane();
  Object.assign(bane, { name: 'The copies', key: 'kopiene' });
  const room = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) bane.floor[cellIndex(i, j)] = SHIP; };
  const across = (x, y, n, kind = 1) => { for (let i = 0; i < n; i++) bane.wallH[edgeIndex(x + i, y)] = kind; };
  const down = (x, y, n, kind = 1) => { for (let i = 0; i < n; i++) bane.wallV[edgeIndex(x, y + i)] = kind; };
  const put = (type, x, y, more = {}) => bane.things.push({ type, x, y, ...more });
  const lamp = (x, y, colour, mode = 'lyser') => put('lampe', x, y, { colour, mode });

  room(15, 25, 3, 4); across(15, 25, 1); across(17, 25, 1);      // der du kommer inn
  room(13, 18, 7, 7);                                            // hallen med porten
  room(9, 20, 4, 2); room(1, 17, 8, 7);                          // første rom, mot vest
  room(20, 20, 3, 2); room(23, 17, 7, 7); room(25, 14, 2, 3); room(22, 5, 8, 9); // tankene, og andre rom bak dem
  room(16, 13, 1, 5); room(13, 10, 7, 3); room(16, 9, 1, 1); room(11, 3, 9, 6);  // siste rom, mot nord
  for (const { cells } of ROOMS) for (const [x, y] of cells) room(x, y, 1, 1);
  // Halve vegger mellom tankene, så du ikke ser tvers gjennom.
  across(23, 20, 2); down(26, 18, 3); across(27, 21, 2); down(25, 21, 2);
  // Et hemmelig rom bak feil vegg, sør i det første rommet.
  room(3, 24, 1, 2); room(2, 26, 3, 3); across(3, 24, 1, 2);

  put('start', START.x, START.y, { turn: START.turn });
  put('portal', GATE.x, GATE.y, { colour: 'gronn', turn: 2, to: 'romskip', locked: true });
  put('evne', 3, 27); lamp(2, 26, 'gronn', 'flimrer');
  for (const { cells } of ROOMS) for (const [x, y] of cells) lamp(x, y, 'hvit');
  for (const [x, y] of [[14, 19], [18, 19], [14, 23], [18, 23], [3, 20], [6, 22], [24, 7], [27, 11], [13, 5], [17, 7]]) lamp(x, y, 'hvit');
  for (const [x, y, colour, mode] of [[16, 26, 'bla', 'flimrer'], [11, 20, 'bla', 'lyser'], [21, 21, 'bla', 'lyser'], [24, 18, 'lilla', 'lyser'], [28, 22, 'lilla', 'flimrer'], [28, 18, 'gronn', 'lyser'], [26, 15, 'bla', 'flimrer'], [16, 15, 'bla', 'flimrer'], [14, 11, 'lilla', 'lyser'], [18, 11, 'gronn', 'flimrer']]) lamp(x, y, colour, mode);
  for (const [x, y] of [[23, 17], [25, 19], [29, 17], [29, 20], [23, 23], [26, 23], [29, 23], [13, 10], [19, 10], [13, 12], [19, 12], [1, 23], [8, 23]]) put('tank', x, y);
  for (const [x, y] of [[15, 28], [27, 19], [22, 13], [11, 8]]) put('hologram', x, y);
  for (const [x, y] of [[24, 22], [28, 19], [15, 11], [16, 16]]) put('take', x, y);
  for (const [x, y, sound] of [[28, 21, 'hvisking'], [14, 12, 'pust'], [2, 22, 'banking'], [25, 15, 'drypp']]) put('lyd', x, y, { sound });
  bane.settings = { ...bane.settings, darkness: 0.2, fog: 0.16, fogColour: 'bla', music: 'romskip', surprises: 1, danger: 0 };
  bane.chapter = (quest) => new Copies(quest);
  return bane;
}

// Platen ved siden av hver celle: et mørkt håndavtrykk i stål. Den fylles mens du holder hånda der.
let face = null;
function plateFace() {
  if (face) return face;
  const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 160 });
  const pen = canvas.getContext('2d');
  blank(pen, 128, 160);
  pen.strokeStyle = pen.fillStyle = LAMP;
  pen.lineCap = 'round';
  pen.lineWidth = 11;
  for (const [x, y, a, b] of [[44, 74, 34, 36], [57, 68, 53, 22], [71, 68, 74, 22], [84, 74, 93, 36], [44, 94, 22, 76]]) { pen.beginPath(); pen.moveTo(x, y); pen.lineTo(a, b); pen.stroke(); }
  pen.beginPath(); pen.ellipse(64, 88, 25, 27, 0, 0, 7); pen.fill();
  write(pen, 'HOLD', 64, 143, 24, LAMP, { align: 'center', weight: 700 });
  face = new THREE.CanvasTexture(canvas);
  face.colorSpace = THREE.SRGBColorSpace;
  return face;
}

function plate(at, heading) {
  const group = new THREE.Group();
  group.position.copy(at);
  group.rotation.y = heading;
  const steel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.07), look.prop('#43484a', { light: [0.6, 0.66, 0.68], shine: 0.9 }));
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.3375), new THREE.MeshBasicMaterial({ map: plateFace(), fog: false }));
  front.position.z = 0.037;
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.018).translate(0.135, 0, 0), new THREE.MeshBasicMaterial({ color: LAMP }));
  bar.position.set(-0.135, -0.194, 0.038);
  bar.scale.x = 0.001;
  group.add(steel, front, bar);
  return { group, front, bar };
}

// En flat rute av kraftfelt langs en strek på kartet.
function pane(vertical, x, y, n, material) {
  const wide = n * CELL;
  const g = new THREE.PlaneGeometry(wide, HEIGHT);
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * wide);
  const m = new THREE.Mesh(g, material);
  m.position.set(x * CELL + (vertical ? 0 : wide / 2), HEIGHT / 2, y * CELL + (vertical ? wide / 2 : 0));
  if (vertical) m.rotation.y = Math.PI / 2;
  return m;
}

export class Copies {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, freed: 0, time: 0, loose: [], friends: [], steps: 0 });
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.hello = 'Free 3 real chimps.\nDo not trust the copies!';
    this.mouse = (e) => { if (e.button === 0) game.mouseDown = e.type === 'mousedown'; };
    addEventListener('mousedown', this.mouse);
    addEventListener('mouseup', this.mouse);
    this.rooms = ROOMS.map((r, i) => this.build(r, i));
    this.bar();
    if (Math.random() < 0.3) quest.addItem('liv', V(27 * CELL + 1, 0.55, 19 * CELL + 1));
    game.sound.prepare('sjimp-klynk', 'sjimp-klynk2', 'sjimp-glad', 'sjimp-rop', 'sjimp-skrik2', 'skriklangt', 'feltav', 'knapp', 'steg', ...WORDS); // så de er klare
    bane.freeze();
    loadApes().then((file) => { if (!this.gone) this.fill(file); }).catch((error) => { console.error(error); game.onTrouble(error); });
  }

  edge([kind, x, y, n], shut) {
    for (let i = 0; i < n; i++) (kind === 'v' ? this.bane.wallV : this.bane.wallH)[kind === 'v' ? edgeIndex(x, y + i) : edgeIndex(x + i, y)] = shut ? 1 : 0;
    this.bane.freeze();
  }

  // Et rom med fire celler. Hvem som er ekte, trekkes hver gang.
  build(r, i) {
    const real = Math.floor(Math.random() * 4);
    const tells = shuffled([PLAIN, SUBTLE, [null, null, null]][i]);
    const room = { ...r, i, centre: V((r.middle[0] + 0.5) * CELL, 0.8, (r.middle[1] + 0.5) * CELL), group: new THREE.Group(), done: false };
    this.group.add(room.group);
    const heading = TURNS[r.face];
    room.booths = r.cells.map(([x, y], n) => {
      const line = r.face === 's' ? ['h', x, y + 1, 1] : ['v', x, y, 1];
      this.edge(line, true);
      const glass = look.field([0.35, 0.75, 1], 0.13);
      const mesh = pane(line[0] === 'v', line[1], line[2], 1, glass);
      const at = r.face === 's' ? V((x + 1) * CELL + 0.45, 0.82, (y + 1) * CELL + 0.04) : V(x * CELL - 0.04, 0.82, (y + 1) * CELL + 0.45);
      const button = plate(at, heading);
      room.group.add(mesh, button.group);
      return { line, mesh, glass, at, heading, ...button, middle: V((x + 0.5) * CELL, 0, (y + 0.5) * CELL), real: n === real, extra: n === real ? null : tells.pop() ?? null, cast: n % 2 ? 'b' : 'a', stood: 0, held: 0, open: false };
    });
    if (r.door) {
      this.edge(r.door, true);
      room.gate = pane(r.door[0] === 'v', r.door[1], r.door[2], r.door[3], look.field([1, 0.42, 0.16], 0.4));
      this.group.add(room.gate);
    }
    return room;
  }

  fill(file) {
    const { game } = this;
    for (const room of this.rooms) for (const b of room.booths) {
      const { x, z } = b.middle;
      b.ape = new Chimp(file, game.figureLight, room.group, { x, z, heading: b.heading, extra: b.extra });
      b.ape.home = { x, z, heading: b.heading };
      b.offset = Math.random() * 9;
    }
    game.cold = true;
  }

  // Tre lamper over porten, én for hver du redder.
  bar() {
    const [x, z] = [(GATE.x + 0.5) * CELL, (GATE.y + 0.5) * CELL];
    const steel = new THREE.Mesh(look.join([
      new THREE.BoxGeometry(2.5, 0.16, 0.2).translate(x, 2.98, z),
      ...[-1.18, 1.18].map((s) => new THREE.CylinderGeometry(0.06, 0.09, 3, 10).translate(x + s, 1.5, z)),
    ]), look.prop('#4a5052', { light: [0.6, 0.66, 0.68], shine: 1 }));
    this.lamps = ROOMS.map((_, i) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10).translate(x + (i - 1) * 0.55, 2.98, z), new THREE.MeshBasicMaterial({ color: '#24282a' }));
      this.group.add(m);
      return m;
    });
    this.group.add(steel);
  }

  get found() { return this.freed >= ROOMS.length; }

  get done() { return this.freed / ROOMS.length; }

  get shut() { const n = ROOMS.length - this.freed; return `${n} chimp${n > 1 ? 's' : ''} left`; }

  get overtime() { return 'They know where you are!'; }

  get lines() { return this.found ? ['The gate', 'is open'] : ['Real chimps', `${this.freed} of ${ROOMS.length}`]; }

  get hunters() { return this.loose.filter((c) => c.up); }

  get mood() {
    const { head } = this.game;
    let tension = 0.2 + 0.1 * this.freed + (this.found ? 0.25 : 0);
    let hunted = false;
    for (const c of this.hunters) {
      if (c.hunter.state === 'jager') hunted = true;
      tension = Math.max(tension, 1 - Math.hypot(c.hunter.x - head.x, c.hunter.z - head.z) / 16);
    }
    return { tension: Math.min(1, tension), hunted };
  }

  update(delta) {
    const { game } = this;
    const { head } = game;
    this.time += delta;
    // Lyset er pause, og det har en pris her også: kopiene står nærmere når det slukkes.
    if (this.blinked !== game.shifted) {
      if (this.blinked !== undefined) for (const c of this.hunters) c.hunter.approach({ x: head.x, z: head.z });
      this.blinked = game.shifted;
    }
    const hands = game.hands();
    for (const room of this.rooms) {
      if (room.gate && !room.opening && room.i <= this.freed) this.open(room); // også når du er langt unna
      const far = Math.hypot(room.centre.x - head.x, room.centre.z - head.z);
      room.group.visible = far < SHOWN;
      if (room.group.visible || room.booths.some((b) => b.open && !b.loose && !b.friend)) this.watch(delta, room, hands, far);
    }
    for (const f of this.friends) this.guide(delta, f);
    for (const c of this.loose) this.chase(delta, c);
    if (this.found) this.breakout(delta);
  }

  // Er du i dette rommet, ser apene på deg, og du kan bruke platene.
  watch(delta, room, hands, far) {
    const { game } = this;
    const { head } = game;
    if (far < 8.5 && !room.met && !this.bane.wallsBetween(head.x, head.z, room.centre.x, room.centre.z)) { room.met = true; game.say(room.hint, 4); }
    // Bare den du står nærmest, snakker. Ellers sier de alt i munnen på hverandre.
    const gap = (b) => Math.hypot(b.middle.x - head.x, b.middle.z - head.z);
    const nearest = room.booths.reduce((a, b) => (gap(b) < gap(a) ? b : a));
    for (const b of room.booths) {
      const { ape } = b;
      if (b.fade > 0) { b.fade = Math.max(0, b.fade - delta * 1.6); b.glass.uniforms.uPower.value = b.fade; if (!b.fade) b.mesh.visible = false; }
      if (!ape || b.loose || b.friend) continue;
      if (b.open) { this.reveal(delta, b); continue; }
      if (far < 15) this.sit(delta, room, b, hands);
      if (!room.done) this.press(delta, room, b, hands);
      if (b !== nearest || room.done || gap(b) > TALK + 0.6 || far > 12) continue;
      if (!b.said) this.speak(room, b);
      if (!b.real) this.slip(delta, room, b);
    }
  }

  // Slik sitter de bak glasset. De ekte rører seg som de vil. I det siste rommet gjør kopiene det samme som deg.
  sit(delta, room, b, hands) {
    const { game } = this;
    const { head } = game;
    const { ape, middle } = b;
    const near = Math.hypot(middle.x - head.x, middle.z - head.z);
    const t = this.time + b.offset;
    if (room.i === 2 && !b.real) {
      // Som i et speil: hodet, hendene og stedet du står.
      const side = clamp((head.x - middle.x) * 0.16, -0.38, 0.38);
      ape.x += (middle.x + side - ape.x) * Math.min(1, delta * 5);
      const yaw = Math.atan2(game.forward.x, -game.forward.z);
      const nod = V(clamp(-game.forward.y, -0.6, 0.6), clamp(-yaw, -1.1, 1.1), 0);
      const up = game.camera.getWorldQuaternion(new THREE.Quaternion());
      nod.z = clamp(V(1, 0, 0).applyQuaternion(up).y, -0.5, 0.5);
      let mirrored = null;
      for (const [s, h] of Object.entries(hands)) {
        const at = V(ape.x + clamp(h.position.x - head.x, -0.6, 0.6), clamp(h.position.y, 0.1, 1.7), ape.z + clamp(head.z - h.position.z, 0.05, 0.62));
        (mirrored ??= {})[s === 'L' ? 'R' : 'L'] = at;
      }
      ape.update(delta, head, { nod, hands: mirrored });
      return;
    }
    // De ekte ser seg rundt og legger av og til en hånd på glasset. Kopiene slipper deg aldri med blikket.
    const restless = b.real ? Math.sin(t * 0.7) + Math.sin(t * 0.43 + 1) : 2;
    const seen = near < 9 && restless > -0.5;
    const wave = b.real && near < 6 && Math.sin(t * 0.9) > 0.1;
    const palms = wave ? { L: ape.spot(0.2 + 0.05 * Math.sin(t * 7), 0.95, 0.42) } : null;
    const target = seen ? head : V(middle.x + 3 * Math.sin(t * 0.6), 0.6, middle.z).add(ape.spot(0, 0, 2).sub(middle));
    ape.update(delta, head, { look: target, hands: palms, roll: b.real ? 0.12 * Math.sin(t * 1.1) : 0.28 * Math.sin(t * 0.25) });
  }

  speak(room, b) {
    const { game } = this;
    b.said = true;
    const at = [b.middle.x, 0.9, b.middle.z];
    const copy = !b.real;
    const odd = copy && room.i < 2;
    game.sound.from(Math.random() < 0.5 ? 'sjimp-klynk' : 'sjimp-klynk2', at, { level: 1.3, rate: odd ? 0.58 : 1, reach: 3 });
    if (odd && room.i) game.sound.from('hvisking', at, { level: 0.8, rate: 0.8, reach: 2 });
    if (room.i) return;
    if (copy) { this.pretend(b); return; }
    if (!game.note.visible) game.say(`“${SAYS.real[Math.floor(Math.random() * SAYS.real.length)]}”`, 2.6);
  }

  // Kopien prøver seg med stemmen den har stjålet.
  pretend(b) {
    const { game } = this;
    if (!this.talk?.length) this.talk = shuffled(SAYS.copy.map((_, i) => i));
    const i = this.talk.pop();
    b.again = 4 + Math.random() * 1.5;
    game.sound.from(`mimic-glass${i + 1}-${b.cast}`, [b.middle.x, 0.9, b.middle.z], { level: 1.5, reach: 3 });
    if (!game.note.visible) game.say(`“${SAYS.copy[i]}”`, 2.6);
  }

  // Blir du stående lenge nok foran en kopi, klarer den ikke å holde på stemmen. Da kan du høre hva den er, i alle rommene.
  slip(delta, room, b) {
    const { game } = this;
    const before = b.stood;
    b.stood += delta;
    b.again = (b.again ?? 0) - delta;
    if (before < BORROWED && b.stood >= BORROWED) {
      game.sound.from(`mimic-fanget${1 + Math.floor(Math.random() * TRAPPED)}`, [b.middle.x, 0.9, b.middle.z], { level: 1.7, reach: 3 });
      game.shudder(0.4, 200);
    } else if (!room.i && b.again <= 0 && b.stood < BORROWED - 2.5) this.pretend(b);
  }

  // Hånda må ligge på platen litt, så du ikke åpner en celle ved et uhell mens du drar deg fram.
  press(delta, room, b, hands) {
    const { game } = this;
    let on = null;
    if (game.inVR) {
      for (const [side, h] of Object.entries(hands)) if (Math.min(h.position.distanceTo(b.at), V().copy(h.position).addScaledVector(h.direction, 0.09).distanceTo(b.at)) < NEAR) on = side;
    } else if (b.at.distanceTo(game.head) < CLOSE && (game.mouseDown || game.keys.has('Enter') || game.keys.has('Space'))) {
      const ray = new THREE.Ray(game.head.clone(), game.forward.clone());
      if (ray.distanceToPoint(b.at) < 0.3) on = 'R';
    }
    const before = b.held;
    b.held = clamp(b.held + (on ? delta / HOLD : -delta * 2.5), 0, 1);
    b.bar.scale.x = Math.max(0.001, b.held);
    if (on && !before) game.sound.from('knapp', b.at.toArray(), { level: 0.8, reach: 2 });
    if (on && Math.floor(b.held * 6) > Math.floor(before * 6)) game.shudder(0.2 + 0.4 * b.held, 30, on);
    if (b.held >= 1) this.release(room, b);
  }

  lift(b) {
    b.open = true;
    b.fade = 1;
    b.since = 0;
    if (!b.real) b.mimic = new Mimic(b.cast);
    b.front.material.color.setScalar(0.18);
    b.bar.visible = false;
    this.edge(b.line, false);
    this.game.sound.from('feltav', b.at.toArray(), { level: 1, rate: 1.2, reach: 4 });
  }

  release(room, b) {
    this.lift(b);
    this.game.shudder(0.8, 120);
    if (!b.real) return;
    room.done = true;
    // Resten av platene i rommet slukker.
    for (const o of room.booths) { o.front.material.color.setScalar(0.18); o.bar.visible = false; }
  }

  // Glasset er borte. Nå viser det seg hvem du slapp ut.
  reveal(delta, b) {
    const { game } = this;
    const { ape } = b;
    b.since += delta;
    if (b.real) {
      ape.update(delta, game.head, { look: game.head, hands: { L: ape.spot(0.3, 1.25 + 0.1 * Math.sin(this.time * 14), 0.15), R: ape.spot(-0.3, 1.25 - 0.1 * Math.sin(this.time * 14), 0.15) } });
      if (b.since < 0.5 || b.friend) return;
      b.friend = true;
      this.save(b);
      return;
    }
    // Først ser den bare på deg.
    ape.update(delta, game.head, { look: game.head, roll: 0.6 * Math.min(1, b.since) });
    const words = b.mimic.next(delta);
    if (words) game.sound.from(words, [ape.x, 1, ape.z], { level: 1.6, reach: 3 });
    if (b.since > TELLS) this.unleash(b);
  }

  save(b) {
    const { game } = this;
    const n = this.freed++;
    game.sound.from('sjimp-glad', [b.middle.x, 1, b.middle.z], { level: 1.6, reach: 5 });
    game.sound.once('bit');
    this.lamps[n].material.color.set(LAMP);
    const hunter = this.walker(b.ape, 2.4);
    const [sx, sz] = SEATS[n];
    this.friends.push({ ape: b.ape, hunter, seat: { x: sx * CELL, z: sz * CELL }, state: 'går' });
    this.group.add(b.ape.root);
    game.say(this.found ? 'All 3! To the gate!' : `${ROOMS.length - this.freed} left`, 3.5);
    if (this.found) { game.unlock(); this.free = 0; }
  }

  // Dørene mellom rommene.
  open(room) {
    if (room.opening) return;
    room.opening = true;
    room.gate.visible = false;
    this.edge(room.door, false);
    this.game.sound.from('port', room.gate.position.toArray(), { level: 1.5, reach: 8 });
    for (const f of this.friends) f.hunter = this.walker(f.ape, 2.4);
    for (const c of this.loose) c.hunter = Object.assign(this.walker(c.ape, c.hunter.choices.chase), { state: c.hunter.state, choices: c.hunter.choices, lair: c.hunter.lair, wait: c.hunter.wait });
  }

  // Den som finner veien. Den må lages på nytt når en dør har åpnet seg.
  walker(ape, chase) {
    const h = new Hunter(this.bane, { ...CHOICES, ...COPIES, chase }, null);
    Object.assign(h, { x: ape.x, z: ape.z, turn: ape.heading, state: 'lusker', wait: 0, lair: { x: ape.x, z: ape.z }, goal: null, lost: 0 });
    return h;
  }

  // En du har reddet, går til hallen og venter på deg der. Når porten er åpen og du er nær, går den først.
  guide(delta, f) {
    const { ape, hunter, seat } = f;
    const { head } = this.game;
    if (f.state === 'hjemme') return;
    const gate = { x: (GATE.x + 0.5) * CELL, z: (GATE.y + 0.5) * CELL };
    if (f.state === 'venter' && this.found && Math.hypot(head.x - gate.x, head.z - gate.z) < 9) f.state = 'hjem';
    const goal = f.state === 'hjem' ? gate : seat;
    const left = Math.hypot(goal.x - ape.x, goal.z - ape.z);
    if (f.state === 'går' && left < 0.3) f.state = 'venter';
    if (f.state === 'hjem' && left < 0.6) {
      f.state = 'hjemme';
      ape.root.visible = false;
      this.game.sound.from('gjennom', [gate.x, 1.2, gate.z], { level: 0.7, rate: 1.4, reach: 4 });
      return;
    }
    const moving = f.state !== 'venter';
    if (moving) {
      Object.assign(hunter, { x: ape.x, z: ape.z });
      this.think(delta, f, goal);
      const to = f.spot ?? goal;
      const [dx, dz] = [to.x - ape.x, to.z - ape.z];
      const far = Math.hypot(dx, dz) || 1;
      const go = Math.min(far, 2.5 * delta);
      ape.x += (dx / far) * go;
      ape.z += (dz / far) * go;
      const by = Math.atan2(dx, dz) - ape.heading;
      ape.heading += Math.atan2(Math.sin(by), Math.cos(by)) * Math.min(1, delta * 8);
    } else {
      const by = Math.atan2(head.x - ape.x, head.z - ape.z) - ape.heading;
      ape.heading += Math.atan2(Math.sin(by), Math.cos(by)) * Math.min(1, delta * 2);
    }
    const near = Math.hypot(head.x - ape.x, head.z - ape.z);
    ape.root.visible = near < 26;
    if (!ape.root.visible) { ape.place(); return; }
    const cheer = !moving && near < 7 && Math.sin(this.time * 0.8 + ape.x) > 0.3;
    ape.update(delta, head, { look: head, moving, hands: cheer ? { R: ape.spot(-0.32, 1.2 + 0.12 * Math.sin(this.time * 9), 0.2) } : null });
  }

  think(delta, f, goal) {
    f.wait = (f.wait ?? 0) - delta;
    if (f.wait > 0 && f.spot && Math.hypot(f.spot.x - f.ape.x, f.spot.z - f.ape.z) > 0.06) return;
    f.wait = 0.15;
    // Porten er stengt for monstre, så det siste stykket går de rett fram.
    f.spot = Math.hypot(goal.x - f.ape.x, goal.z - f.ape.z) < 6 && !this.bane.wallsBetween(f.ape.x, f.ape.z, goal.x, goal.z) ? goal : f.hunter.next(goal);
  }

  // --- Kopien som er sluppet ut ---

  unleash(b) {
    const { game, bane } = this;
    const { ape } = b;
    b.loose = true;
    if (!b.extra) ape.burst();
    ape.unmask();
    this.group.add(ape.root);
    const hunter = this.walker(ape, COPIES.chase);
    const c = {
      ape, booth: b, hunter, mimic: b.mimic, health: COPIES.health, up: true, fall: 0, act: null, position: V(ape.x, 0.7, ape.z), radius: 0.45,
      voice: new Voice(game.context, bane, game.sound.master, 1.25),
      hit: (power) => this.wound(c, power),
    };
    ape.onStep = (at) => { if (at.distanceTo(game.head) < ALIVE) game.sound.from('steg', at.toArray(), { level: 0.35, rate: 1.7, reach: 3 }); };
    this.loose.push(c);
    game.targets.push(c);
    game.sound.from('sjimp-skrik2', [ape.x, 1, ape.z], { level: 1.8, rate: 0.62, reach: 6 });
    game.shudder(0.9, 400);
    if (!this.found) game.say('That is a copy! RUN!', 3);
  }

  chase(delta, c) {
    const { game } = this;
    const { head, skills } = game;
    const { ape, hunter } = c;
    if (!c.up) {
      c.fall += delta;
      if (c.fall < 1.6) { ape.root.scale.set(1 + 0.25 * c.fall, Math.max(0.02, 1 - c.fall / 1.3), 1 + 0.25 * c.fall); ape.figure.update(delta, head); } else ape.root.visible = false;
      return;
    }
    hunter.hungry = this.quest.late || this.found;
    hunter.choices.chase = COPIES.chase * game.fierce; // går livene tom, blir de litt tregere
    if (skills?.active('frys')) hunter.stun = Math.max(hunter.stun, 0.2);
    if (skills?.active('brol') && hunter.fear <= 0 && Math.hypot(hunter.x - head.x, hunter.z - head.z) < 12) hunter.fear = 5;
    const speed = this.was ? Math.hypot(head.x - this.was.x, head.z - this.was.z) / Math.max(delta, 0.001) : 0;
    this.was = { x: head.x, z: head.z };
    const you = { x: head.x, z: head.z, running: speed > 2.7, hidden: Boolean(skills?.active('usynlig')), sheltered: false };
    const gap = () => Math.hypot(hunter.x - head.x, hunter.z - head.z);
    if (c.act) {
      // Den reiser seg og samler alle armene før den griper. Da rekker du å komme deg unna.
      c.act.time += delta;
      const t = c.act.time / LUNGE[0];
      if (hunter.stun > 0) { c.act = null; hunter.held = false; } else if (t >= 1) {
        c.act = null;
        hunter.held = false;
        hunter.stun = 0.9;
        c.voice.once('sving', 0.9);
        if (gap() < LUNGE[1] && !you.hidden && !this.bane.wallsBetween(hunter.x, hunter.z, head.x, head.z)) { this.caught(c); return; }
      }
      hunter.update(delta, you);
    } else if (hunter.update(delta, you)) {
      c.act = { time: 0 };
      hunter.held = true;
      c.voice.once('hyl2', 0.7, undefined, 1.6);
    }
    Object.assign(ape, { x: hunter.x, z: hunter.z, heading: hunter.turn });
    c.position.set(hunter.x, 0.75, hunter.z);
    ape.root.visible = gap() < SHOWN + 3;
    const reach = c.act ? { L: ape.spot(0.35, 1.45, 0.3), R: ape.spot(-0.35, 1.45, 0.3) } : null;
    ape.update(delta, head, { look: head, moving: !c.act && hunter.speed > 0.2, hands: reach });
    c.voice.update(ape.root.position, head, { present: true, chasing: hunter.state === 'jager' });
    // De ti sekundene går bare når du er nær nok til å høre den.
    const words = gap() < HEARD ? c.mimic.next(delta, hunter.stun <= 0) : null;
    if (words) this.talkTo(c, words);
    this.strike(c);
  }

  // Stemmen følger den som snakker, og blir dempet bak vegger.
  async talkTo(c, name) {
    const buffer = await load(this.game.context, name).catch(() => null);
    if (!c.up || this.gone) return;
    c.words = c.voice.play(buffer, LOUD);
    if (c.words) this.game.sound.listen(buffer.duration);
  }

  hush(c) {
    c.words?.stop();
    c.words = null;
    c.mimic.pause();
  }

  // Sverdet og kjempearmene virker på dem.
  strike(c) {
    const { game } = this;
    const { hunter } = c;
    const { sword } = game;
    if (sword?.owned && sword.strikes(c, hunter.x, hunter.z, 0.1, 1.4, 0.36)) { this.wound(c, sword.force * (1 + 0.25 * sword.power)); return; }
    if (!game.skills?.active('armer') || hunter.stun > 0.6) return;
    const near = game.inVR ? Object.values(game.hands()).some((h) => h.position.distanceTo(c.position) < 0.7) : c.position.distanceTo(game.head) < 1.9 && c.position.clone().sub(game.head).dot(game.forward) > 0;
    if (near) { hunter.stun = 3; this.wound(c, 1); }
  }

  wound(c, power) {
    const { game } = this;
    if (!c.up) return;
    const { hunter } = c;
    c.health -= power;
    hunter.knock(game.head.x, game.head.z, 1);
    hunter.stun = Math.max(hunter.stun, 0.7);
    hunter.wait = 0;
    c.act = null;
    hunter.held = false;
    this.hush(c);
    c.voice.once('slag', 1);
    game.shudder(1, 150);
    game.spark(c.position, 24);
    if (c.health > 0) { game.sound.from('sjimp-skrik2', c.position.toArray(), { level: 1, rate: 0.8, reach: 4 }); return; }
    // Den klapper sammen og blir borte.
    c.up = false;
    c.voice.stop();
    game.targets.splice(game.targets.indexOf(c), 1);
    game.sound.from('sjimp-skrik2', c.position.toArray(), { level: 1.6, rate: 0.45, reach: 5 });
    game.spark(c.position, 60);
    if (!this.found) game.say('Copy gone!', 2);
  }

  caught(c) {
    const { game } = this;
    if (game.skills?.use?.('sjokk')) { c.hunter.stun = 4; game.spark(c.position, 40); game.say('Shock!', 2.5); return; }
    this.back = c;
    this.hush(c);
    game.shudder(1, 500);
    game.flat('sjokk', 0.9);
    game.flat('skrik2', 0.6);
    game.startTrip('tatt', { ...START, again: true });
  }

  // Bildet er mørkt. Du begynner i gangen igjen, og kopien har gått tilbake.
  sheathe() {
    if (!this.back || !this.game.trip?.moved) return;
    this.back = null;
    this.quest.lose();
  }

  // Når den siste er fri, slipper noen av kopiene seg løs selv. Aldri mer enn to om gangen.
  breakout(delta) {
    const { game } = this;
    const before = this.free;
    this.free += delta;
    if (before < 2.2 && this.free >= 2.2) { game.world.setAlarm(true); game.sound.once('alarm'); }
    for (const [i, when] of COPIES.loose.entries()) {
      if (before >= when || this.free < when || this.hunters.length >= 2) continue;
      // Den første kommer fra rommet bak deg, og den neste fra det første rommet.
      const b = this.rooms[i ? 0 : 2].booths.find((o) => !o.real && !o.open && o.ape);
      if (!b) continue;
      this.lift(b);
      this.unleash(b);
      if (!i) game.say('They are loose!', 3);
    }
  }

  // Du mistet et liv. De du har reddet, er fortsatt fri. Kopiene går hjem, og du får litt fred.
  reset() {
    const { hunters } = this;
    for (const c of hunters) {
      const { home } = c.ape;
      c.act = null;
      this.hush(c);
      c.mimic = new Mimic(c.booth.cast); // neste gang prøver den seg som venn igjen
      Object.assign(c.hunter, { x: home.x, z: home.z, state: 'lusker', goal: null, spotted: null, held: false, stun: 0, chased: 0, wait: COPIES.calm });
      Object.assign(c.ape, { x: home.x, z: home.z });
      for (const arm of c.ape.own) arm.foot = null;
    }
  }

  leave() {
    this.gone = true;
    const { game } = this;
    removeEventListener('mousedown', this.mouse);
    removeEventListener('mouseup', this.mouse);
    game.mouseDown = false;
    if (game.targets) game.targets.length = 0;
    for (const c of this.loose) if (c.up) c.voice.stop();
    for (const room of this.rooms) for (const b of room.booths) b.ape?.dispose();
  }
}
