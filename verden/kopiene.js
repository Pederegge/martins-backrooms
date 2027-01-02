// Kopiene: avdelingen på romskipet der romvesenene lager kopier av apene de har fanget. Den ligger mellom øya og arenaen.
// I hvert av de tre rommene sitter det fire som ser ut som Bo, bak glass. Én er ekte, og resten er kopier. Slipper du ut en kopi, jager den deg.
// Velger du riktig, blir Bo dratt videre til neste rom rett foran deg. I det siste rommet slår Pip av strålen, og da er Bo fri.
// De andre kopiene i rommet bryter seg ut, og Bo brøler dem i stykker. Så viser han vei til Kiki, se kikirom.js.
// På veien mellom rommene skanner kameraer gulvet, og går alarmen, kommer vaktene, se kopikameraer.js.
// Rommene åpner seg etter hverandre, og det blir vanskeligere å se forskjell. Porten står midt i hallen hele tiden.
import * as THREE from 'three';
import * as look from './flater.js';
import { Bane, CELL, HEIGHT, SHIP, cellIndex, edgeIndex } from './bane.js';
import { Chimp, PLAIN, SUBTLE, bodyOf, loadApes } from './ape.js';
import { COPIES } from './lett.js';
import { addSecrets } from './skjult.js';
import { mouse, plate, pressed } from './plate.js';
import { FRIENDS } from './apeliv.js';
import { wear } from './pynt.js';
import { dressShip } from './innredning.js';
import { Beam, Friends } from './venner.js';
import { PUSH, prepare } from './arrest.js';
import { CELLS as KIKIS, HALL, KikiRoom, NOOK, ROOM } from './kikirom.js';
import { readyVoices, talk } from './venneprat.js';
import { load } from './lyd.js';
import { BORROWED, Mimic, TRAPPED, WORDS } from './mimic.js';
import { LAMP } from './teknikk.js';
import { Hunter, CHOICES } from '../monstre/jeger.js';
import { Voice } from '../monstre/stemme.js';
import { keepApart } from '../monstre/avstand.js';
import { shuffled } from './smaatt.js';
import { RICH } from './svake.js';
import { cloneHall } from './kopihall.js';
import { Grapple } from './brytetak.js';
import { Blackout } from './kopimorke.js';
import { CopyClock } from './kopiklokke.js';
import { Cameras } from './kopikameraer.js';
import { CloneGlass } from './kloneglass.js';
import { HandMarks, along, trail } from './haandmerker.js';
import { route } from './etterlatt.js';
import { BoFilm } from './gjensyn.js';

const HALLS = [[1, 17, 8, 7, 3], [22, 5, 8, 9, 3], [11, 3, 9, 6, 3]]; // de tre rommene med kopier: ruter, og etasjer med tanker
const GATE = { x: 16, y: 21 };
const START = { x: 16, y: 27, turn: 0 };
// Rommene. cells er rutene apene sitter i, face er veien de ser, og door er strekene som er stengt til rommet før er løst.
const ROOMS = [
  { middle: [5, 20], cells: [1, 3, 5, 7].map((x) => [x, 16]), face: 's', hint: 'Four Bos. One is real.\nPick wrong, it attacks!', door: null, trail: [[31, 42], [26.4, 42]] },
  { middle: [26, 9], cells: [6, 8, 10, 12].map((y) => [30, y]), face: 'v', hint: 'Look closer.', door: ['v', 20, 20, 2], lock: { at: [39.96, 39.45], turn: -Math.PI / 2, long: 1.4, say: 'It is locked!\nHold the plate.' }, trail: [[35, 42], [39.4, 42]] },
  { middle: [15, 6], cells: [12, 14, 16, 18].map((x) => [x, 2]), face: 's', hint: 'Now they all\ncopy you!', door: ['h', 16, 18, 1], lock: { at: [34.45, 36.04], turn: 0, long: 3.4, say: 'A bigger lock!\nHold it longer.' }, trail: [[33, 40.4], [33, 36.6]] },
];
const TURNS = { s: 0, v: -Math.PI / 2 };   // veien apene ser, i radianer
const LEADS = { x: 33, z: 41 };   // hit løper vennen fra øya når du kommer, i meter
const MET = 6;           // og der venter den til du er så nær
const TALK = 2.6;        // så nær glasset må du være for at apen sier noe
const SHOWN = 19;        // rom lenger unna enn dette tegnes ikke, i meter
const LUNGE = [0.5, 1.45]; // sekunder den samler seg, og så langt den når
const TELLS = 1.5;       // sekunder fra glasset går opp til kopien viser hvem den er
const DAZED = 2.2;        // så lenge ligger den når du har slengt den av deg
const LEAPS = 0.75;       // slapp du den ut selv, hopper den på deg så fort
const STARTLED = 0.9;    // så lenge står den og skriker før den kommer, så du rekker å lese at du må løpe
const HEARD = 14;        // og så nær må du være for at den snakker til deg
const LOUD = 3.2;        // så høyt den snakker når den er ute
const COPY = { size: 0.9 }; // så stor er en kopi når de skal holde avstand til hverandre
const BO = FRIENDS[0];   // han sitter i alle rommene. Pip er med fra øya
const [CLUE, PUZZLED] = [18, 80]; // sekunder foran burene før Pip sier hva du kan se etter, og før Mango sier det tydeligere
const CLUES = ['Count arms and heads!', 'Count eyes and hands!', 'Move! Who is slow?']; // ett til hvert rom
const HELPS = ['Real Bo has\ntwo arms and one head.', 'Real Bo has\ntwo eyes and two hands.', 'Move your hands.\nReal Bo is slower.'];
const LAGS = [0.12, 0.2, 0.28, 0.85]; // sekunder etter deg de gjør det samme i det siste rommet. Den siste er Bo
const COSTS = 30;        // sekunder et feil valg koster
const STEPS = 4;         // ruter mellom hvert spor etter Bo
const OUT = 2.4;         // så langt foran cella står dere i filmen når han er fri, i meter
const JOY = 0.9;         // så lenge er han fri før strålen kommer
const [HIGH, GONE] = [0.75, 2.8]; // så høyt henger han mens Pip jobber, og så lenge varer det når ingen stopper strålen
const [WORKS, GIVES] = [1, 6]; // sekunder Pip bruker på platen, og så lenge venter vi på at han kommer dit
const [BURST, ROARS, LEADS_ON] = [0.9, 3, 5.6]; // sekunder etter at Bo er fri: kopiene bryter seg ut, han brøler, og han løper mot Kiki
const SAVED = 'fri';     // slik står det i lagringen hvilke rom du har løst
const ALIVE = 24;        // skrittene i gulvet høres så langt unna

// Kopiene sier det samme høyt, i samme rekkefølge som i verktoy/mimic.py.
const SAYS = {
  real: ['Another one of you?', 'Hmpf.', 'Go away.'],
  copy: ['Let out me. Please. Me.', 'Friend. Friend. Friend.', 'I have two arms. Yes.', 'Hello same as me.'],
};

const V = (...a) => new THREE.Vector3(...a);
const clamp = THREE.MathUtils.clamp;

const inside = (x, y, w, h) => Array.from({ length: w * h }, (_, i) => [x + (i % w), y + Math.floor(i / w)]);
const NOOKS = [[NOOK[0], NOOK[1]], ...KIKIS];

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
  for (const part of [ROOM, HALL, NOOK]) room(...part);           // der Kiki er, vest for det siste rommet
  for (const [x, y] of KIKIS) room(x, y, 1, 1);
  // Halve vegger mellom tankene, så du ikke ser tvers gjennom.
  across(23, 20, 2); down(26, 18, 3); across(27, 21, 2); down(25, 21, 2);
  // Et hemmelig rom bak feil vegg, sør i det første rommet.
  room(3, 24, 1, 2); room(2, 26, 3, 3); across(3, 24, 1, 2);

  put('start', START.x, START.y, { turn: START.turn });
  put('portal', GATE.x, GATE.y, { colour: 'gronn', turn: 2, to: 'arena', locked: true });
  put('evne', 3, 27); lamp(2, 26, 'gronn', 'flimrer');
  for (const { cells } of ROOMS) for (const [x, y] of cells) lamp(x, y, 'hvit');
  for (const [x, y] of KIKIS) lamp(x, y, 'hvit');
  for (const [x, y] of [[7, 7], [4, 5]]) lamp(x, y, 'rod', 'flimrer');
  lamp(10, 6, 'rod');
  for (const [x, y] of [[3, 9], [8, 9], [8, 3]]) put('tank', x, y);
  for (const [x, y] of [[16, 28], [16, 24], [14, 19], [18, 19], [14, 23], [18, 23], [3, 20], [6, 22], [24, 7], [27, 11], [13, 5], [17, 7]]) lamp(x, y, 'hvit');
  for (const [x, y, colour, mode] of [[16, 26, 'bla', 'flimrer'], [11, 20, 'bla', 'lyser'], [21, 21, 'bla', 'lyser'], [24, 18, 'lilla', 'lyser'], [28, 22, 'lilla', 'flimrer'], [28, 18, 'gronn', 'lyser'], [26, 15, 'bla', 'flimrer'], [16, 15, 'bla', 'flimrer'], [14, 11, 'lilla', 'lyser'], [18, 11, 'gronn', 'flimrer']]) lamp(x, y, colour, mode);
  for (const [x, y] of [[23, 17], [23, 19], [29, 17], [29, 20], [23, 23], [26, 23], [29, 23], [13, 10], [19, 10], [13, 12], [19, 12], [1, 23], [8, 23]]) put('tank', x, y);
  for (const [x, y] of [[15, 28], [27, 19], [22, 13], [11, 8]]) put('hologram', x, y);
  for (const [x, y] of [[24, 22], [28, 19], [15, 11], [16, 16]]) put('take', x, y);
  for (const [x, y, sound] of [[28, 21, 'hvisking'], [14, 12, 'pust'], [2, 22, 'banking'], [25, 15, 'drypp']]) put('lyd', x, y, { sound });
  addSecrets(bane);
  bane.settings = { ...bane.settings, darkness: 0.1, fog: 0.14, fogColour: 'bla', music: 'romskip', surprises: 1, danger: 0 };
  // Foran cellene, i dørene og ved porten står det ingenting.
  const front = ROOMS.flatMap(({ cells, face }) => cells.flatMap(([x, y]) => (face === 's' ? [[x, y], [x - 1, y], [x + 1, y], [x, y + 1], [x - 1, y + 1], [x + 1, y + 1]] : [[x, y], [x, y - 1], [x, y + 1], [x - 1, y], [x - 1, y - 1], [x - 1, y + 1]])));
  // To av rommene er høye, med tanker i etasjer over deg. Der er det ingen bjelker i taket.
  const tall = (x, y) => RICH && HALLS.some(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h);
  bane.tallRoom = tall;
  bane.above = () => HALLS.flatMap(([x, y, w, h, floors]) => cloneHall({ x0: x * CELL, x1: (x + w) * CELL, z0: y * CELL, z1: (y + h) * CELL, floors }));
  dressShip(bane, { open: tall, keep: [...front, [19, 19], [19, 18], [18, 19], [17, 18], [17, 19], [16, 18], [16, 19] /* låsene på dørene */, ...inside(3, 3, 6, 7), ...inside(9, 5, 4, 3), ...NOOKS, [16, 13], [16, 14], [16, 15], [16, 16], [16, 17], [16, 9], [25, 14], [26, 14], [3, 23], [3, 24], [3, 25], [GATE.x, GATE.y], [15, 27], [17, 27]], watched: 0.85 });
  bane.furniture.add([-1.18, 1.18].map((s) => ({ x: (GATE.x + 0.5) * CELL + s, z: (GATE.y + 0.5) * CELL, turn: 0, wide: 0.13, deep: 0.13, high: 3, slim: true }))); // stolpene rundt porten, se bar()
  bane.chapter = (quest) => new Copies(quest);
  return bane;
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

// Hvor Bo sitter i hvert rom. Aldri på samme plass i to rom, og ikke der han satt sist du var her.
let sat = [];
function seats() {
  let next;
  do next = shuffled([0, 1, 2, 3]).slice(0, ROOMS.length); while (next.some((n, i) => n === sat[i]));
  return (sat = next);
}

const SURE = 0.8; // så tydelig må hjelpen være før den viser hvem som er ekte
const ACROSS = new THREE.Vector3(1, 0, 0);
const tipped = new THREE.Quaternion();

export class Copies {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, freed: 0, time: 0, loose: [], steps: 0 });
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.unmouse = mouse(game);
    const places = seats();
    this.rooms = ROOMS.map((r, i) => this.build(r, i, places[i]));
    // Med «Continue» er de du alt har reddet, med deg.
    this.saved = ROOMS.map((_, i) => i).filter((i) => quest.stage?.startsWith(SAVED) && quest.stage.includes(i)).slice(0, ROOMS.length - 1);
    this.hello = 'Find Bo.\nDo not trust the copies!';
    this.bar();
    // Håndmerkene til Bo på gulvet mot døra til hvert rom. De neste kommer når han er flyttet dit.
    this.hands = ROOMS.map((r) => new HandMarks(game, this.group, trail(...r.trail)));
    this.hands.forEach((h, i) => { h.mesh.visible = i === 0; });
    this.track(0, bane.start());
    this.beam = new Beam(this.group, 0.8);
    // Vennen fra øya kom hit rett før deg, og løper foran inn i hallen.
    const friends = this.friends = quest.friends = new Friends(quest, { 2: [33.9, 49] }, { home: { ...LEADS, r: 2.6 }, ids: [2] });
    friends.cuddle.quiet = () => this.rooms?.some((r) => r.booths.some((b) => Math.hypot(b.middle.x - game.head.x, b.middle.z - game.head.z) < 5)); // ellers ser navnet ut til å gjelde den i cella
    friends.stay = LEADS;
    friends.scares = () => this.hunters.map((c) => c.hunter);
    if (Math.random() < 0.3) quest.addItem('liv', V(27.5 * CELL, 0.55, 22.5 * CELL));
    game.sound.prepare('sjimp-klynk', 'sjimp-klynk2', 'sjimp-glad', 'sjimp-rop', 'sjimp-skrik2', 'skriklangt', 'feltav', 'knapp', 'steg', 'straale', 'loft', 'kroppsfall', ...WORDS); // så de er klare
    readyVoices(game);
    game.sound.prepare('apeop-kiki', 'metall', 'horn', 'alarm');
    this.kiki = new KikiRoom(this);
    this.dusk = new Blackout(this);
    this.clock = new CopyClock(this);
    this.cameras = new Cameras(this);
    this.tiny = new CloneGlass(this); // den lille klonen av deg, helt frivillig
    prepare().catch(() => {}); // sier fra selv hvis den mangler
    bane.freeze();
    loadApes().then((file) => { if (!this.gone) this.fill(file); }).catch((error) => { console.error(error); game.onTrouble(error); });
  }

  edge([kind, x, y, n], shut) {
    for (let i = 0; i < n; i++) (kind === 'v' ? this.bane.wallV : this.bane.wallH)[kind === 'v' ? edgeIndex(x, y + i) : edgeIndex(x + i, y)] = shut ? 1 : 0;
    this.bane.freeze();
  }

  // Et rom med fire celler. Hvem som er ekte, trekkes hver gang.
  build(r, i, real) {
    const tells = shuffled([PLAIN, SUBTLE, [null, null, null]][i]);
    const room = { ...r, i, centre: V((r.middle[0] + 0.5) * CELL, 0.8, (r.middle[1] + 0.5) * CELL), group: new THREE.Group(), done: false, lockSays: r.lock?.say };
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
      return { line, mesh, glass, at, heading, ...button, middle: V((x + 0.5) * CELL, 0, (y + 0.5) * CELL), real: n === real, extra: n === real ? null : tells.pop() ?? null, cast: n % 2 ? 'b' : 'a', lag: n === real ? LAGS[3] : LAGS[(n + i) % 3], stood: 0, held: 0, open: false };
    });
    if (r.door) {
      this.edge(r.door, true);
      room.gate = pane(r.door[0] === 'v', r.door[1], r.door[2], r.door[3], look.field([1, 0.42, 0.16], 0.4));
      this.group.add(room.gate);
      const at = V(r.lock.at[0], 0.82, r.lock.at[1]);
      room.lock = { at, heading: r.lock.turn, held: 0, long: r.lock.long, keeps: true, wide: 0.5, ...plate(at, r.lock.turn) };
      room.lock.group.visible = false;
      this.group.add(room.lock.group);
    }
    return room;
  }

  fill(file) {
    const { game } = this;
    for (const room of this.rooms) for (const b of room.booths) {
      const { x, z } = b.middle;
      const who = BO;
      b.ape = new Chimp(bodyOf(file, who), game.figureLight, room.group, { x, z, heading: b.heading, extra: b.extra, whole: true });
      if (!this.quest.keeps?.has(who.wears)) wear(b.ape, who.wears); // kopiene har kopiert det også. Har du skjerfet hans, mangler det på dem alle
      b.ape.root.scale.setScalar(who.size); // så den er like stor når den blir med deg
      b.ape.home = { x, z, heading: b.heading };
      b.offset = Math.random() * 9;
    }
    this.kiki.fill(file);
    for (const i of this.saved) {
      const room = this.rooms[i];
      const b = room.booths.find((o) => o.real);
      this.edge(b.line, false);
      Object.assign(b, { open: true, friend: true });
      b.mesh.visible = false;
      room.met = true;
      this.solve(room);
      b.ape.root.visible = false;
      this.empty(room);
      this.count();
    }
    game.cold = true;
  }

  // Tre lamper over porten, én for hvert rom du løser.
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

  // Er Bo fri?
  get free() { return this.freed >= ROOMS.length; }

  // Porten åpner seg ikke før de har tatt dere, og da er det dit dere skal.
  get found() { return Boolean(this.taken); }

  get done() { return this.freed / ROOMS.length; }

  // Rommene du ikke har løst. Har du lett lenge nok, er det den ekte lysene går til.
  get wanted() {
    if (this.free) return this.bold === undefined ? [this.kiki.goal] : [];
    const sure = this.quest.help.much > SURE;
    const next = this.rooms.find((r) => !r.done);
    if (!next) return []; // den siste er funnet, men Bo er ikke ute ennå
    if (next.gate && !next.opening) return [next.lock.at];
    return [sure ? next.booths.find((b) => b.real).at : next.centre];
  }

  get shut() { return this.free ? 'Not without Kiki!' : 'Not without Bo!'; }

  get overtime() { return 'The copies get out!'; }

  get lines() { return this.free ? this.kiki.lines : ['Find Bo', `${this.freed} of ${ROOMS.length}`]; }

  get hunters() { return this.loose.filter((c) => c.up); }

  get mood() {
    if (this.taken?.time > PUSH) return { tension: 0, heat: 0, hunted: false, theme: 'innmarsj' }; // marsjen går videre inn i arenaen
    const { head } = this.game;
    let tension = 0.2 + 0.1 * this.freed + (this.free ? 0.25 : 0);
    let hunted = false;
    for (const c of this.hunters) {
      if (c.hunter.state === 'jager') hunted = true;
      tension = Math.max(tension, 1 - Math.hypot(c.hunter.x - head.x, c.hunter.z - head.z) / 16);
    }
    const guards = this.cameras.guards.up.length > 0;
    return { tension: guards ? 1 : Math.min(1, tension), hunted: hunted || guards, alarm: this.cameras.alarm ? 0.6 : 0 };
  }

  update(delta) {
    const { game } = this;
    const { head } = game;
    this.time += delta;
    if (this.free) game.glimt = Math.max(game.glimt, 30); // ingen ansikter som spretter fram mens Kiki snakker og vaktene kommer
    // Lyset er pause, og det har en pris her også: kopiene står nærmere når det slukkes.
    if (this.blinked !== game.shifted) {
      if (this.blinked !== undefined) for (const c of this.hunters) c.hunter.approach({ x: head.x, z: head.z });
      this.blinked = game.shifted;
    }
    const hands = game.hands();
    for (const room of this.rooms) {
      if (room.gate && !room.opening && room.i <= this.freed) { if (room.done) this.open(room); else this.unlock(delta, room, hands); }
      // Feltet i døra skal ikke skinne gjennom porten når det står bak den.
      if (room.gate) room.gate.renderOrder = Math.hypot(room.gate.position.x - head.x, room.gate.position.z - head.z) > Math.hypot((GATE.x + 0.5) * CELL - head.x, (GATE.y + 0.5) * CELL - head.z) ? -1 : 1;
      const far = Math.hypot(room.centre.x - head.x, room.centre.z - head.z);
      room.group.visible = far < SHOWN;
      if (room.group.visible || room.booths.some((b) => b.open && !b.loose && !b.friend)) this.watch(delta, room, hands, far);
    }
    this.dusk.update(delta);
    this.clock.update(delta);
    if (this.wrestle) { // ingen andre kommer mens den har tak i deg
      for (const c of this.hunters) c.hunter.stun = Math.max(c.hunter.stun, 1);
      this.wrestle.update(delta);
      return;
    }
    this.cameras.update(delta);
    this.tiny.update(delta);
    if (this.taken) { this.kiki.update(delta); this.taken.update(delta); return; }
    if (this.bold !== undefined) this.stand(delta);
    this.kiki.update(delta);
    if (!this.free && this.friends.stay && Math.hypot(LEADS.x - head.x, LEADS.z - head.z) < MET) this.friends.stay = null; // nå blir den med deg
    for (const c of this.loose) this.chase(delta, c);
    keepApart(delta, this.hunters.map((c) => Object.assign(c.body ??= { kind: COPY }, { hunter: c.hunter })), head);
  }

  // Kopiene i rommet bryter seg ut alle på en gang. Bo stiller seg mellom, og brøler dem i stykker.
  stand(delta) {
    const { game } = this;
    const before = this.bold;
    const t = this.bold += delta;
    const now = (when) => before <= when && t > when;
    const bo = this.friends.mates.find((m) => m.id === BO.id);
    if (now(BURST)) {
      for (const b of this.brood.booths) {
        if (b.real || b.loose || !b.ape) continue;
        this.lift(b);
        this.unleash(b);
        game.spark(V(b.middle.x, 1, b.middle.z + 1), 20);
      }
      this.friends.refresh();
      game.say('They all got out!', 2);
      game.flat('sjokk', 0.6);
      // Bo går mellom deg og dem.
      const { x, z } = this.brood.booths[0].middle;
      const from = V((x + this.brood.booths[3].middle.x) / 2, 0.8, z);
      this.friends.post = (mate) => {
        const { head } = game;
        const far = Math.hypot(from.x - head.x, from.z - head.z) || 1;
        const side = mate.id === BO.id ? 1.7 : -1.3;
        return { x: head.x + ((from.x - head.x) / far) * side, z: head.z + ((from.z - head.z) / far) * side, speed: 4, ...(mate.id === BO.id ? { act: this.bold > ROARS - 0.4 ? 'beat' : 'shield', more: { from } } : { act: 'cower' }) };
      };
    }
    for (const c of this.hunters) c.hunter.stun = Math.max(c.hunter.stun, 0.3 + 0.25 * Math.sin(t * 7)); // de sjangler og får ikke tatt deg nå
    if (now(ROARS)) {
      talk(game, bo, 'LEAVE US ALONE!', 'jubel');
      game.sound.from('sjimp-rop', [bo.x, 1, bo.z], { level: 2, rate: 0.62, reach: 12 });
      game.shudder(1, 500);
      for (const c of this.hunters) this.wound(c, 99);
    }
    if (t < LEADS_ON) return;
    this.bold = undefined;
    this.kiki.begin();
  }

  // Er du i dette rommet, ser apene på deg, og du kan bruke platene.
  watch(delta, room, hands, far) {
    const { game } = this;
    const { head } = game;
    if (far < 8.5 && !room.met && !this.bane.wallsBetween(head.x, head.z, room.centre.x, room.centre.z)) { room.met = true; game.say(room.hint, 4); }
    // Finner du ikke ut hvem som er ekte, sier Pip hva du kan se etter, og så sier Mango det en gang til.
    if (room.met && !room.done && far < 8.5) room.puzzled = (room.puzzled ?? 0) + delta;
    if (room.puzzled > CLUE && !room.clued && !game.note.visible) { room.clued = true; talk(game, this.friends.mates[0], CLUES[room.i], 'undring'); }
    if (room.puzzled > PUZZLED && !game.note.visible) { room.puzzled = CLUE; game.say(HELPS[room.i], 5); }
    // Bare den du står nærmest, snakker. Ellers sier de alt i munnen på hverandre.
    const gap = (b) => Math.hypot(b.middle.x - head.x, b.middle.z - head.z);
    const nearest = room.booths.reduce((a, b) => (gap(b) < gap(a) ? b : a));
    for (const b of room.booths) {
      const { ape } = b;
      if (b.fade > 0) { b.fade = Math.max(0, b.fade - delta * 1.6); b.glass.uniforms.uPower.value = b.fade; if (!b.fade) b.mesh.visible = false; }
      if (!ape || b.loose || b.friend) continue;
      if (b.open) { this.reveal(delta, room, b); continue; }
      if (far < 15) this.sit(delta, room, b, hands);
      if (!room.done && !b.known && pressed(delta, game, b, hands)) this.release(room, b);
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
    if (!ape) return; // ikke lastet ennå
    const near = Math.hypot(middle.x - head.x, middle.z - head.z);
    const t = this.time + b.offset;
    const press = this.dusk.press(room, b);
    if (press > 0.02 || b.pressed) {
      // Helt inntil glasset, med hendene på det.
      b.pressed = press > 0.02;
      const [ox, oz] = [Math.sin(b.heading), Math.cos(b.heading)];
      Object.assign(ape, { x: middle.x + 0.42 * press * ox, z: middle.z + 0.42 * press * oz });
      const s = BO.size;
      ape.update(delta, head, { look: head, mood: 'grin', roll: 0.3 * press * Math.sin(b.offset), hands: press > 0.3 ? { L: ape.spot(0.34 * s, 0.95 * s, 0.4 * s), R: ape.spot(-0.34 * s, 0.95 * s, 0.4 * s) } : null });
      return;
    }
    if (room.i === 2) {
      // Som i et speil: hodet, hendene og stedet du står. Alle fire gjør det, og Bo også, men litt for sent (Peder 31.12.2026).
      const seen = (b.seen ??= []);
      seen.push({ t: this.time, x: head.x, z: head.z, yaw: Math.atan2(game.forward.x, -game.forward.z), dip: game.forward.y, tip: ACROSS.clone().applyQuaternion(game.camera.getWorldQuaternion(tipped)).y, hands: Object.entries(hands).map(([s, h]) => [s, h.position.x - head.x, h.position.y, h.position.z - head.z]) });
      while (seen.length > 1 && seen[1].t <= this.time - b.lag) seen.shift();
      const [was] = seen;
      const side = clamp((was.x - middle.x) * 0.16, -0.38, 0.38);
      ape.x += (middle.x + side - ape.x) * Math.min(1, delta * 5);
      const nod = V(clamp(-was.dip, -0.6, 0.6), clamp(-was.yaw, -1.1, 1.1), clamp(was.tip, -0.5, 0.5));
      let mirrored = null;
      for (const [s, x, y, z] of was.hands) (mirrored ??= {})[s === 'L' ? 'R' : 'L'] = V(ape.x + clamp(x, -0.6, 0.6), clamp(y, 0.1, 1.7), ape.z + clamp(-z, 0.05, 0.62));
      ape.update(delta, head, { nod, hands: mirrored });
      return;
    }
    // I det første rommet har Bo gitt opp og ser stort sett en annen vei, mens kopiene aldri slipper deg med blikket. I det andre oppfører alle seg likt, og da må du se på kroppen.
    const tells = b.real && !room.i;
    const restless = tells ? Math.sin(t * 0.7) + Math.sin(t * 0.43 + 1) : 2;
    const seen = near < 9 && restless > (tells ? 0.9 : -0.5);
    const target = seen ? head : V(middle.x + 3 * Math.sin(t * 0.6), 0.6, middle.z).add(ape.spot(0, 0, 2).sub(middle));
    ape.update(delta, head, { look: target, mood: tells ? 'sad' : 'calm', roll: tells ? 0.12 * Math.sin(t * 1.1) : 0.28 * Math.sin(t * 0.25) });
  }

  speak(room, b) {
    const { game } = this;
    b.said = true;
    const at = [b.middle.x, 0.9, b.middle.z];
    const copy = !b.real;
    const odd = copy && room.i < 2;
    game.sound.from('apeop-bo', at, { level: 0.7, rate: odd ? 0.72 : 1, reach: 3 });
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
    game.sound.from(`mimic-bak${i + 1}-${b.cast}`, [b.middle.x, 0.9, b.middle.z], { level: 1.5, reach: 3 });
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
    if (!b.real) { b.chosen = true; this.wrong(); return; }
    this.game.say('That is Bo!', 2.2); // platen er ved siden av glasset, så du ser ham ikke alltid selv
    this.solve(room);
  }

  // Feil valg: alarmen går, klokka på veggen viser hva du tapte, og kopien hopper på deg.
  wrong() {
    const { game, quest } = this;
    game.sound.once('alarm');
    game.shudder(1, 400);
    const loses = quest.timed && quest.left > COSTS + 15;
    if (loses) quest.left -= COSTS;
    this.clock.angry = 4;
  }

  solve(room) {
    room.done = true;
    // Resten av platene i rommet slukker.
    for (const o of room.booths) { o.front.material.color.setScalar(0.18); o.bar.visible = false; }
  }

  // Glasset er borte. Nå viser det seg hvem du slapp ut.
  reveal(delta, room, b) {
    const { game } = this;
    const { ape } = b;
    b.since += delta;
    if (b.real) {
      if (b.since < JOY) ape.update(delta, game.head, { look: game.head, mood: 'laugh', hands: { L: ape.spot(0.4, 1.3 + 0.1 * Math.sin(this.time * 14), 0.15), R: ape.spot(-0.4, 1.3 - 0.1 * Math.sin(this.time * 14), 0.15) } });
      else this.drag(delta, room, b, b.since - JOY);
      return;
    }
    // Først ser den bare på deg.
    ape.update(delta, game.head, { look: game.head, mood: 'grin', roll: 0.6 * Math.min(1, b.since) });
    const words = b.mimic.next(delta);
    if (words) game.sound.from(words, [ape.x, 1, ape.z], { level: 1.6, reach: 3 });
    if (b.chosen && b.since > LEAPS) { this.grapple(b); return; }
    if (b.since > TELLS) this.unleash(b).hunter.stun = STARTLED;
  }

  // Den tar tak i deg. Bryter du deg løs, må du løpe. Klarer du det ikke, mister du et liv.
  grapple(b) {
    const { game } = this;
    if (game.scare || game.trip || this.wrestle) return;
    b.chosen = false;
    b.loose = true;
    this.group.add(b.ape.root);
    this.wrestle = new Grapple(game, b.ape, (free) => {
      this.wrestle = null;
      const c = this.unleash(b, !free);
      if (free) c.hunter.stun = DAZED; else this.caught(c);
    });
  }

  // Strålen kommer ned i cella og tar ham. t er sekunder siden den kom.
  drag(delta, room, b, t) {
    const { game } = this;
    const { head } = game;
    const { ape, middle } = b;
    const last = room.i === ROOMS.length - 1;
    if (!b.beamed) {
      b.beamed = true;
      b.floor = ape.ground;
      for (const name of ['straale', 'loft']) game.sound.from(name, [middle.x, 1.5, middle.z], { level: 1.5, reach: 7 });
      game.sound.from('sjimp-skrik', [middle.x, 1, middle.z], { level: 1.6, rate: 0.8, reach: 6 });
      game.shudder(0.6, 500);
      if (last) this.fetch(b);
      else game.say('“Next room! Find me!”', 2.6);
    }
    if (b.falls) { this.plump(delta, room, b); return; }
    this.beam.set(Math.min(1, t * 4) * (last ? 1 : Math.min(1, Math.max(0, GONE - t) * 3)), ape.x, b.floor, ape.z);
    if (last) ape.ground += (b.floor + HIGH + 0.05 * Math.sin(t * 3) - ape.ground) * Math.min(1, delta * 1.3);
    else ape.ground += delta * (0.25 + 2.2 * Math.max(0, t - 1.2));
    // Han rekker hånda ut mot deg så lenge han kan.
    const s = BO.size;
    ape.root.scale.setScalar(s * (last ? 1 : Math.max(0.01, 1 - THREE.MathUtils.smoothstep(t, GONE - 0.9, GONE - 0.2))));
    ape.update(delta, head, { look: head, mood: 'horror', hands: { L: ape.spot(0.2 * s, 0.85 * s, 0.62 * s), R: ape.spot(-0.4 * s, (0.9 + 0.08 * Math.sin(t * 15)) * s, 0.2 * s) } });
    if (!last && t > GONE) { this.moved(b); return; }
    if (!last) return;
    // Pip slår av strålen fra platen. Kommer han ikke fram, går det likevel.
    const pip = this.friends.mates.find((m) => m.id === 2);
    if (t < GIVES && !(pip?.act?.name === 'unpick' && pip.act.time > WORKS)) return;
    b.falls = 0.01;
    this.beam.set(0);
    game.sound.from('feltav', b.at.toArray(), { level: 1.8, rate: 0.7, reach: 7 });
    game.spark(b.at, 30);
    pip?.cry('sjimp-glad', 1.6);
  }

  // Pip løper til platen ved cella.
  fetch(b) {
    const { friends, game } = this;
    friends.stay = null;
    friends.gather(game.head, 7);
    const s = b.at.clone().add(V(Math.sin(b.heading), 0, Math.cos(b.heading)).multiplyScalar(0.55));
    friends.post = () => ({ x: s.x, z: s.z, act: 'unpick', more: { at: b.at }, speed: 3.4 });
  }

  // Han faller ned på gulvet, og er fri.
  plump(delta, room, b) {
    const { game } = this;
    const { ape } = b;
    b.falls += 9.8 * delta;
    ape.ground = Math.max(b.floor, ape.ground - b.falls * delta);
    ape.update(delta, game.head, { look: game.head, mood: 'horror', hands: { L: ape.spot(0.5, 1.2, 0.1), R: ape.spot(-0.5, 1.2, 0.1) } });
    if (ape.ground > b.floor) return;
    game.sound.from('kroppsfall', [ape.x, 0.3, ape.z], { level: 1.8, rate: 0.8, reach: 7 });
    game.shudder(0.7, 160);
    b.friend = true;
    this.count();
    this.friends.gather(game.head, 9);
    this.friends.post = this.friends.stay = null;
    this.friends.join(BO.id, ape);
    this.bold = 0;
    this.brood = room;
    ape.root.visible = false;
    this.friends.cuddle.known.add(BO.id);
    game.sound.once('bit');
    // Du gir ham skjerfet, om du fant det, og så en high five, se gjensyn.js.
    const { mates } = this.friends;
    this.quest.finale = new BoFilm(game, { spot: { x: b.middle.x + OUT * Math.sin(b.heading), z: b.middle.z + OUT * Math.cos(b.heading) }, from: { x: game.head.x, z: game.head.z }, mates }, Boolean(this.quest.keeps?.has(BO.wears)), () => {
      game.arrive(true);
      const bo = mates.find((m) => m.id === BO.id);
      bo.begin('beat', { length: 1.8 });
      talk(game, bo, 'Get behind me!', 'redd');
    });
  }

  // Et rom til er løst.
  count() { this.lamps[this.freed++].material.color.set(LAMP); }

  // De har flyttet ham til neste rom, og døra dit går opp.
  moved(b) {
    const { game, quest } = this;
    b.friend = true;
    b.ape.root.visible = false;
    this.beam.set(0);
    this.empty(this.rooms.find((r) => r.booths.includes(b)));
    this.count();
    quest.stage = SAVED + this.rooms.filter((r) => r.done).map((r) => r.i).join('');
    quest.save();
    game.say("Bo is in the next room.\nOpen the door!", 3.5);
  }

  // Rommet er ferdig. Cellene blir tomme, ellers står man og prøver platene der inne en gang til.
  empty(room) {
    for (const o of room.booths) {
      if (o.loose || o.open) continue;
      o.known = true;
      o.fade = Math.min(o.fade || 1, 1);
      if (o.ape) o.ape.root.visible = false;
    }
  }

  // Sporene etter Bo går hele veien fra der du er, og fram til rommet han sitter i.
  track(i, from) {
    const [x, y] = ROOMS[i].middle;
    const way = route(this.bane, { x: from.x, y: from.y }, { x, y });
    if (way.length) this.hands[i].show([...trail(...ROOMS[i].trail), ...along(this.bane, way, ['bo', 'bo'], STEPS)]);
  }

  // Døra videre har en lås ved siden av seg. Den første går fort. Den neste må holdes lenge, og et kamera sveiper over den, så du må slippe og komme tilbake.
  unlock(delta, room, hands) {
    const { game, game: { head } } = this;
    const { lock } = room;
    if (!lock.group.visible) {
      lock.group.visible = true;
      // Sporene etter Bo viser vei dit, også mens døra er stengt.
      this.edge(room.door, false);
      const [x, y] = ROOMS[room.i - 1].middle;
      this.track(room.i, { x, y });
      this.edge(room.door, true);
      this.hands[room.i].mesh.visible = true;
    }
    if (game.trip || game.scare || Math.hypot(lock.at.x - head.x, lock.at.z - head.z) > 6) return;
    if (!lock.told && !game.note.visible && Math.hypot(lock.at.x - head.x, lock.at.z - head.z) < 4) { lock.told = true; game.say(room.lockSays, 3); }
    if (pressed(delta, game, lock, hands)) this.open(room);
  }

  // Dørene mellom rommene.
  open(room) {
    if (room.opening) return;
    room.opening = true;
    room.gate.visible = false;
    room.lock.front.material.color.setScalar(0.18);
    room.lock.bar.visible = false;
    this.edge(room.door, false);
    this.game.sound.from('port', room.gate.position.toArray(), { level: 0.8, reach: 8 });
    this.friends.refresh();
    for (const c of this.loose) c.hunter = Object.assign(this.walker(c.ape, c.hunter.choices.chase), { state: c.hunter.state, choices: c.hunter.choices, lair: c.hunter.lair, wait: c.hunter.wait });
  }

  // Den som finner veien. Den må lages på nytt når en dør har åpnet seg.
  walker(ape, chase) {
    const h = new Hunter(this.bane, { ...CHOICES, ...COPIES, chase }, null);
    Object.assign(h, { x: ape.x, z: ape.z, turn: ape.heading, state: 'lusker', wait: 0, lair: { x: ape.x, z: ape.z }, goal: null, lost: 0 });
    return h;
  }

  // --- Kopien som er sluppet ut ---

  unleash(b, quiet = false) {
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
    if (quiet) return c;
    game.sound.from('sjimp-skrik2', [ape.x, 1, ape.z], { level: 1.8, rate: 0.62, reach: 6 });
    game.shudder(0.9, 400);
    if (!this.free && !game.note.visible) game.say('That is a copy! RUN!', 3);
    return c;
  }

  chase(delta, c) {
    const { game } = this;
    const { head, skills } = game;
    const { ape, hunter } = c;
    if (!c.up) {
      c.fall += delta;
      // Den velter bakover og går i oppløsning i lys.
      if (c.fall < 1.7) {
        const t = Math.min(1, c.fall / 0.55);
        c.lay ??= ape.root.quaternion.clone();
        ape.root.quaternion.copy(c.lay).multiply(tipped.setFromAxisAngle(ACROSS, -1.45 * t * t * (1 + 0.12 * Math.sin(Math.min(1, Math.max(0, c.fall - 0.55) / 0.3) * Math.PI))));
        ape.root.position.y = ape.ground + 0.12 * t;
        ape.figure.uniforms.uFade.value = THREE.MathUtils.smoothstep(c.fall, 0.45, 1.65);
        ape.figure.update(delta, head);
        if (ape.worn) ape.worn.visible = c.fall < 0.9;
      } else ape.root.visible = false;
      return;
    }
    hunter.hungry = this.quest.late;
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
    ape.update(delta, head, { look: head, mood: 'grin', moving: !c.act && hunter.speed > 0.2, hands: reach });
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
    if (sword?.owned && c.up) game.finesse?.offer(c, hunter.x, 0.85, hunter.z, { size: 0.8 });
    if (sword?.owned && sword.strikes(c, hunter.x, hunter.z, 0.1, 1.4, 0.36)) {
      const much = sword.clean && c.cut ? game.slice(c.cut, sword.contact(hunter.x, hunter.z, 0.1, 1.4)).much : 1;
      this.wound(c, sword.force * (1 + 0.25 * sword.power) * much);
      return;
    }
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
    game.onFell?.({ health: 3, size: 2, name: 'kopi' }, c.position);
    if (!this.free) game.say('Copy gone!', 2);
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

  // Du mistet et liv. De du har reddet, er fortsatt fri. Kopiene er tilbake bak glasset, og nå vet du hvem de er.
  // Uten sverd kan de ikke slås, så ellers kunne et feil valg jage deg resten av banen.
  reset() {
    const { hunters } = this;
    this.loose = this.loose.filter((c) => !c.up);
    for (const c of hunters) this.lock(c);
    this.friends.gather({ x: (START.x + 0.5) * CELL, z: (START.y + 0.5) * CELL });
  }

  lock(c) {
    const { game } = this;
    const { ape, booth: b } = c;
    this.hush(c);
    c.up = false;
    c.voice.stop();
    game.targets.splice(game.targets.indexOf(c), 1);
    Object.assign(ape, ape.home);
    for (const arm of ape.own) arm.foot = null;
    ape.root.visible = true;
    this.rooms.find((room) => room.booths.includes(b)).group.add(ape.root);
    Object.assign(b, { open: false, loose: false, known: true, said: true, stood: BORROWED, fade: 0 });
    b.glass.uniforms.uPower.value = 1;
    b.mesh.visible = true;
    this.edge(b.line, true);
  }

  // Kulene til vaktene, se kampspill.js.
  impact(bolt, from) { return this.cameras.guards.impact(bolt, from); }

  leave() {
    this.gone = true;
    this.wrestle?.dispose();
    this.taken?.dispose();
    this.kiki.dispose();
    this.dusk.dispose();
    this.clock.dispose();
    this.cameras.dispose();
    this.tiny.dispose();
    this.beam.dispose();
    const { game } = this;
    this.quest.stage = undefined;
    this.unmouse();
    if (game.targets) game.targets.length = 0;
    for (const c of this.loose) if (c.up) c.voice.stop();
    for (const room of this.rooms) for (const b of room.booths) b.ape?.dispose();
  }
}
