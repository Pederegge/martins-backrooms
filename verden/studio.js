// Kontrollrommet på romskipet, som dere løper gjennom på vei til romjageren. Her har de sittet og sett på hele tiden.
// En vegg av skjermer viser alle stedene du har vært, og jungelen, og på den største er gongen. Innenfor er fabrikken, og beina deres står på en hylle ved utgangen.
// Ingen forklarer noe. Peder 30.12.2026: man skal kunne ane det.
import * as THREE from 'three';
import { CELL, SHIP, SIZE, cellIndex } from './bane.js';
import { gap } from './smaatt.js';
import { talk } from './venneprat.js';
import { buildStudio, readyStudio } from './studioting.js';

const EDGES = SIZE + 1;
const STUDIO = [8, 18, 12, 24];  // rutene i kontrollrommet, fra og med og til og med
const NECK = [10, 17, 11, 17];   // døra inn fra den lange gangen
const PLANT = [5, 20, 7, 24];    // fabrikken, mellom kontrollrommet og romjageren
const GONE = [5, 26, 10, 27];    // gangen i sør som gikk utenom, er borte
const SEEN = { x: [7, 30], z: [29, 56] }; // herfra kan du se noe av det, i meter
const LAMPS = [[10, 17, 'kald'], [9, 20, 'bla'], [11, 22, 'kald'], [6, 21, 'syk'], [6, 24, 'syk'], [5, 22, 'rust']];
// Pultene står under den store skjermen, for du ser rommet fra lavt nede: navn, x, z og vridning.
const DESKS = [['konsoll', 18.35, 49.8, Math.PI], ['konsoll', 20, 49.8, Math.PI], ['konsoll', 21.65, 49.8, Math.PI], ['skap', 16.5, 36.55, 0], ['kasser', 15.1, 40.5, 0]];
const SOLID = { konsoll: [1.55, 0.6, 1.2], skap: [0.76, 0.54, 2.1], kasser: [1.3, 0.7, 1] };
// Glassene med de forrige: nummer 1 til 6. Du er nummer 7, det står på armen din.
export const TUBES = [[17.9, 37], [19.1, 37], [25, 37.2], [11.1, 48.9], [12.9, 49.1], [14.7, 48.9]];
export const SHELF = { x: 10.45, z: 42.2, long: 2.9 };   // beina
export const BELT = { x: [11.8, 15.8], z: 40.9 };        // båndet i fabrikken
const WHO = { bo: 0, kiki: 1, pip: 2 };
const [NOTICE, LEAVES] = [3.1, 4.2];  // så nær hylla begynner det, og sekunder før vaktene kommer

const within = ([ax, ay, bx, by], f) => { for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) f(x, y); };

// Hugger rommene ut av skipet. Kalles før noe annet leser kartet.
export function carve(bane) {
  for (const box of [STUDIO, NECK, PLANT]) within(box, (x, y) => { bane.floor[cellIndex(x, y)] = SHIP; });
  within(GONE, (x, y) => { bane.floor[cellIndex(x, y)] = 0; });
  bane.things = bane.things.filter((t) => bane.floorAt(t.x, t.y));
  const wall = (vertical, x, y, on) => { (vertical ? bane.wallV : bane.wallH)[y * EDGES + x] = on ? 1 : 0; };
  // Vegger rundt alt det nye, og så åpningene.
  for (const [ax, ay, bx, by] of [STUDIO, PLANT]) {
    for (let x = ax; x <= bx; x++) { wall(false, x, ay, true); wall(false, x, by + 1, true); }
    for (let y = ay; y <= by; y++) { wall(true, ax, y, true); wall(true, bx + 1, y, true); }
  }
  for (const x of [10, 12]) wall(true, x, 17, true);
  for (const x of [10, 11]) { wall(false, x, 17, false); wall(false, x, 18, false); }
  wall(false, 12, 25, false);                                 // fra hallen i sør
  for (const y of [22, 23]) { wall(true, 8, y, false); wall(true, 5, y, false); }
  for (const x of [3, 4]) wall(false, x, 19, true);           // den gamle veien til romjageren
  for (const y of [26, 27]) wall(true, 11, y, true);
  for (const [x, y, colour] of LAMPS) bane.things.push({ type: 'lampe', x, y, colour });
}

export const KEEP = [STUDIO, NECK, PLANT].flatMap((box) => { const all = []; within(box, (x, y) => all.push([x, y])); return all; });

// Setter inn det som står fast, etter at resten av skipet er møblert.
export function furnish(bane) {
  const boxes = DESKS.map(([name, x, z, turn]) => { const [wide, deep, high] = SOLID[name]; return { x: x + Math.sin(turn) * deep / 2, z: z + Math.cos(turn) * deep / 2, turn, wide, deep, high }; });
  bane.fittings.places.push(...DESKS.map(([name, x, z, turn]) => ({ name, x, z, turn })));
  for (const [x, z] of TUBES) boxes.push({ x, z, turn: 0, wide: 1.2, deep: 1.2, high: 2.6, own: true });
  boxes.push({ x: SHELF.x, z: SHELF.z, turn: 0, wide: 0.6, deep: SHELF.long, high: 1.45, own: true });
  boxes.push({ x: (BELT.x[0] + BELT.x[1]) / 2, z: BELT.z, turn: 0, wide: BELT.x[1] - BELT.x[0], deep: 0.8, high: 0.95, own: true });
  bane.fittings.boxes.push(...boxes);
  bane.furniture.add(boxes);
}

export class Studio {
  constructor(quest) {
    const { game } = quest;
    Object.assign(this, { quest, game, time: 0, part: 0, wait: 0, group: new THREE.Group(), legs: null, tugged: 0 });
    this.group.visible = false;
    quest.group.add(this.group);
    this.ready = readyStudio().then((files) => { // turen hit venter på dette, se travel i spill.js
      if (this.gone) return;
      this.set = buildStudio(this.group, files, game.world.light);
    }).catch((error) => { console.error(error); });
    game.sound?.prepare('publikum-bra', 'alarm');
  }

  // Så lenge dere ser på beina, venter kopiene av Bo.
  get busy() { return this.legs !== 'gikk' || this.lines?.length > 0; }

  mate(id) { return this.quest.friends?.mates.find((m) => m.who?.id === WHO[id] && m.taken === undefined && m.chimp); } // er de utenfor synsfeltet, er de skjult, men fortsatt med

  // En venn sier det hvis de er med, ellers sier ingen noe.
  says(id, text, what) { const m = this.mate(id); if (m && gap(m, this.game.head) < 12) talk(this.game, m, text, what); }

  update(delta) {
    const { game, group } = this;
    const { head } = game;
    group.visible = head.x > SEEN.x[0] && head.x < SEEN.x[1] && head.z > SEEN.z[0] && head.z < SEEN.z[1];
    if (!group.visible || !this.set) return;
    this.time += delta;
    this.set.update(delta, this.time, head, { tug: this.tugged });
    if (game.trip || game.asleep || this.quest.finale) return;
    this.tell(delta);
  }

  tell(delta) {
    const { game, quest } = this;
    const { head } = game;
    const inside = head.x > 16 && head.x < 26 && head.z > 36 && head.z < 50;
    const plant = head.x > 10 && head.x < 16 && head.z > 40 && head.z < 50;
    this.wait -= delta;
    if (!this.came && inside) {
      this.came = true;
      this.wait = 0.9;
      this.lines = [['pip', 'That is us.'], ['kiki', 'The gong!\nThat was them?', 2.6], ['bo', 'Keep moving!', 3]];
    }
    if (!this.saw && plant) {
      this.saw = true;
      this.lines = [['bo', 'Is that ... me?'], ['kiki', 'Aww. No legs.', 2.2]];
      this.wait = 0.7;
    }
    const away = Math.hypot(head.x - SHELF.x, head.z - SHELF.z);
    if (!this.legs && plant && (away < NOTICE || quest.clones?.gate.visible)) {
      this.legs = 'ser';
      this.at = 0;
      this.lines = [['pip', 'Our legs!'], ['bo', 'Grab them!', 1.5], ['kiki', 'Too heavy!', 1.6]];
      this.wait = 0;
    }
    if (this.legs === 'ser') {
      this.at += delta;
      this.tugged = Math.min(1, Math.max(0, this.at - 1.3) * 2) * (this.at < LEAVES + 1.5 ? 1 : 0);
      this.feel();
      if (this.at > LEAVES && !this.lines.length) {
        this.legs = 'gikk';
        this.tugged = 0;
        game.sound?.once('alarm');
        const shut = quest.clones?.gate.visible; // da er det ingen vei ut, og ingen vakter
        this.lines = [['pip', shut ? 'They saw us!\nLeave the legs!' : 'Guards! Leave them!\nRUN!']];
        this.wait = 0.6;
        const { patrol } = quest;
        if (!shut && patrol?.crew.length) { patrol.send(); patrol.told = true; }
      }
    }
    if (this.lines?.length && this.wait <= 0) {
      const [who, text] = this.lines.shift();
      this.says(who, text, /!/.test(text) ? 'redd' : 'undring');
      this.wait = this.lines[0]?.[2] ?? 0;
    }
  }

  // Tar du i glassene, kjenner du at de ikke lar seg flytte.
  feel() {
    const { game } = this;
    const hands = game.hands();
    for (const side of ['L', 'R']) {
      const hand = hands[side]?.position;
      if (!hand || Math.abs(hand.x - SHELF.x) > 0.5 || Math.abs(hand.z - SHELF.z) > SHELF.long / 2) continue;
      game.shudder?.(0.35, 60, side);
    }
  }

  dispose() { this.gone = true; this.set?.dispose(); this.group.removeFromParent(); }
}
