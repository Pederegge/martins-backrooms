// Dyrene på gressbanen om natta. To svarte ulver går i ring rundt deg med lysende øyne, og den ene springer mot deg om gangen.
// Den hyler først, så legger den seg ned og knurrer, og så kommer den rett dit du sto. Går du til siden, løper den forbi.
// Blir du bitt, mister du litt av tiden. I gresset lenger borte er det flere øyne som ser på deg, og de slukker når du kommer nær.
import * as THREE from 'three';
import { Dog, loadMax } from '../monstre/hund.js';
import { CELL } from './bane.js';
import * as look from './flater.js';
import { sparks } from './hjelp.js';
import { gap, within as between } from './smaatt.js';

const [WAKES, SLEEPS] = [0.6, 0.35];      // så mørkt er det når de kommer, og når de går igjen
const WOLVES = 2;
const BIG = 1.65;                         // så mye større enn Max er de
const [FIRST, RESTS] = [5, [6, 11]];      // sekunder fra det er mørkt til den første springer, og mellom hver gang
const [COMES, RING] = [[15, 20], [8, 11]]; // så langt unna dukker de opp, og så langt fra deg går de i ring, i meter
const [CIRCLES, STALKS] = [[3, 5.5], 2.4]; // sekunder i ringen før den springer, og farten der, i meter i sekundet
const WARNS = 1.25;                       // så lenge ligger den og knurrer. Da må du flytte deg
const [CHARGE, BEYOND] = [7.6, 7];        // farten når den springer, og så langt forbi deg den løper
const [BITES, COSTS] = [0.72, 12];        // så nær må den komme, og så mange sekunder mister du
const GONE = 24;                          // så langt unna er den borte
const [PAIRS, SHY, SEEN] = [9, 6.5, [9, 24]]; // øynene i gresset: hvor mange par, så nær slukker de, og så langt fra deg er de
const TOLD = 5;                           // så mange sekunder etter det første hylet sier Mango hva du gjør
const DARK = 0.3;
const EYE = [2.6, 0.95, 0.12];
const APART = 0.085;

const V = (...a) => new THREE.Vector3(...a);
const { clamp, smoothstep: smooth } = THREE.MathUtils;
const turned = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class NightBeasts {
  constructor(quest) {
    Object.assign(this, { quest, game: quest.game, on: false, wait: FIRST, wolves: [], told: false });
    this.group = new THREE.Group();
    quest.group.add(this.group);
    const eyes = Array.from({ length: 2 * (WOLVES + PAIRS) }, () => ({ place: [0, -50, 0, 0], size: [0.2, 0.2], tint: [...EYE, 0] }));
    this.eyes = look.billboards(eyes, sparks());
    this.eyes.visible = false;
    this.group.add(this.eyes);
    this.pairs = Array.from({ length: PAIRS }, () => ({ x: 0, z: 0, y: 0, lit: 0, left: 0, blink: Math.random() * 4 }));
    this.game.sound.prepare?.('natt-ulv', 'max-knurr', 'max-bitt');
  }

  // Figuren hentes først når det begynner å mørkne.
  fetch() {
    if (this.asked) return;
    this.asked = true;
    loadMax().then((file) => {
      if (this.gone) return;
      for (let i = 0; i < WOLVES; i++) {
        const dog = new Dog(file, this.game.figureLight, this.group);
        for (const m of dog.figure.meshes) m.material.color?.multiplyScalar(DARK);
        dog.figure.uniforms.uRim.value = 3;
        dog.root.visible = false;
        this.wolves.push({ dog, state: 'borte', time: 0, side: i ? 1 : -1, shine: 0 });
      }
      this.game.cold = true;
    }).catch((error) => { console.error(error); });
  }

  grass(x, z) { return this.quest.bane.outdoorsAt(Math.floor(x / CELL), Math.floor(z / CELL)); }

  // Er det gress hele veien, uten vegger?
  clear(a, b) {
    if (this.quest.bane.wallsBetween(a.x, a.z, b.x, b.z)) return false;
    for (let t = 0; t <= 1; t += 0.1) if (!this.grass(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
    return true;
  }

  // Et sted på gresset rundt deg.
  spot(far, front = Math.PI) {
    const { head, forward: f } = this.game;
    const way = Math.atan2(f.x, f.z) + (Math.random() - 0.5) * 2 * front;
    const long = between(far);
    const at = { x: head.x + Math.sin(way) * long, z: head.z + Math.cos(way) * long };
    return this.grass(at.x, at.z) ? at : null;
  }

  update(delta) {
    const { game, quest } = this;
    const { night } = game;
    if (night > 0.2) this.fetch();
    if (this.on ? night < SLEEPS : night > WAKES) { this.on = !this.on; this.wait = FIRST; }
    const busy = Boolean(game.trip || game.scare || quest.finale || game.light);
    if (game.scare || game.light) for (const w of this.wolves) if (w.state !== 'borte') { this.next(w, 'borte'); w.stuck = w.shine = 0; } // du begynner på nytt et annet sted
    this.eyes.visible = this.on;
    const { head } = game;
    const out = this.grass(head.x, head.z);
    if (!busy) {
      this.wait -= this.on && out ? delta : 0;
      const hunted = (game.hunters ?? []).some((h) => h.state === 'jager' && gap(h, head) < 9); // én ting om gangen
      if (this.wait <= 0 && !hunted && !this.wolves.some((w) => ['ring', 'varsel', 'springer'].includes(w.state))) this.send();
    }
    for (const w of this.wolves) this.move(busy ? 0 : delta, w, out);
    if (this.on) this.stare(delta);
    if (this.telling > 0 && !busy && (this.telling -= delta) <= 0) game.say('Wolves! When one charges,\njump aside!', 4);
  }

  next(w, state) { Object.assign(w, { state, time: 0 }); }

  // Den neste kommer fram av mørket.
  send() {
    const { game, quest: { bane } } = this;
    const rest = this.wolves.filter((w) => w.state === 'borte');
    const w = rest[Math.floor(Math.random() * rest.length)];
    const at = w && this.spot(COMES, 1.2);
    if (!at || !this.clear(at, game.head)) { this.wait = 0.4; return; }
    const { dog } = w;
    Object.assign(dog, { x: at.x, z: at.z, ground: bane.groundAt(at.x, at.z), heading: Math.atan2(game.head.x - at.x, game.head.z - at.z) });
    dog.root.visible = true;
    w.long = between(CIRCLES);
    w.far = between(RING);
    w.side = Math.random() < 0.5 ? -1 : 1;
    this.next(w, 'ring');
    this.wait = between(RESTS);
    if (!this.howled || Math.random() < 0.4) game.sound.from('natt-ulv', [at.x, dog.ground + 1, at.z], { level: 1.5, rate: 0.94 + 0.1 * Math.random(), reach: 12 });
    this.howled = true;
    if (!this.told) { this.told = true; this.telling = Math.min(TOLD, w.long * 0.5); }
  }

  // Et steg framover. Svarer nei hvis det står noe i veien.
  step(dog, way, pace, delta) {
    const [x, z] = [dog.x + Math.sin(way) * pace * delta, dog.z + Math.cos(way) * pace * delta];
    const [fx, fz] = [x + Math.sin(way) * 0.5, z + Math.cos(way) * 0.5];
    if (!this.grass(fx, fz) || this.quest.bane.wallsBetween(dog.x, dog.z, fx, fz)) return false;
    Object.assign(dog, { x, z, ground: this.quest.bane.groundAt(x, z) });
    return true;
  }

  move(delta, w, out) {
    const { game } = this;
    const { head } = game;
    const { dog } = w;
    w.time += delta;
    let [shine, pose, angry] = [0, 'stand', 0.5];
    const far = gap(dog, head);
    const to = Math.atan2(head.x - dog.x, head.z - dog.z);
    const face = (way, fast) => { dog.heading += turned(way - dog.heading) * Math.min(1, delta * fast); };
    if (w.state === 'borte') { dog.root.visible = false; } else if (w.state === 'ring') {
      shine = 0.8;
      // Den går rundt deg, litt nærmere hele tiden.
      const way = to + w.side * (Math.PI / 2) * clamp(1 - (far - w.far) / 5, -0.2, 1.15);
      face(way, 5);
      if (!this.step(dog, dog.heading, far > w.far + 3 ? STALKS * 1.8 : STALKS, delta)) { w.side = -w.side; dog.heading = turned(dog.heading + Math.PI * 0.6); w.stuck = (w.stuck ?? 0) + 1; }
      if (!out || !this.on || w.stuck > 6) this.leave(w);
      else if (w.time > w.long && far < w.far + 3 && this.clear(dog, head)) {
        this.next(w, 'varsel');
        game.sound.from('max-knurr', [dog.x, dog.ground + 0.6, dog.z], { level: 2.4, rate: 0.62, reach: 7 });
      }
    } else if (!this.on && w.state === 'varsel') this.leave(w); else if (w.state === 'varsel') {
      [shine, pose, angry] = [1 + 0.5 * Math.sin(w.time * 30), 'bow', 1];
      face(to, 9);
      if (w.time > WARNS) {
        // Herfra går den rett fram, samme hvor du går.
        dog.heading = to;
        w.left = far + BEYOND;
        w.bit = false;
        this.next(w, 'springer');
        game.sound.from('max-bjeff', [dog.x, dog.ground + 0.6, dog.z], { level: 2, rate: 0.7, reach: 8 });
      }
    } else if (w.state === 'springer') {
      [shine, angry] = [1.4, 1];
      const go = CHARGE * smooth(w.time, 0, 0.25);
      w.left -= go * delta;
      dog.high = far < 3 && !w.bit && w.left > BEYOND - 1.5 ? 0.22 * smooth(3 - far, 0, 1.6) : Math.max(0, dog.high - delta * 1.4);
      if (!w.bit && far < BITES) this.bite(w);
      if ((!this.step(dog, dog.heading, go, delta) && delta) || w.left <= 0) this.leave(w);
    } else if (w.state === 'flykter') {
      shine = 0.5 * (1 - smooth(w.time, 1.5, 3.5));
      dog.high = Math.max(0, dog.high - delta * 1.4);
      face(to + Math.PI + 0.4 * w.side, 4);
      if (!this.step(dog, dog.heading, 5, delta)) dog.heading += 2.2 * w.side * delta * 3;
      if (far > GONE || w.time > 5) { this.next(w, 'borte'); w.stuck = 0; }
    }
    w.shine += (shine - w.shine) * Math.min(1, delta * 8);
    if (!dog.root.visible) return;
    dog.update(delta, head, { pose, look: head, happy: 0, angry });
    dog.root.scale.setScalar(BIG);
  }

  leave(w) { this.next(w, 'flykter'); }

  bite(w) {
    const { game, quest } = this;
    w.bit = true;
    w.dog.snap();
    game.sound.from('max-bitt', [w.dog.x, game.head.y - 0.4, w.dog.z], { level: 2, rate: 0.75, reach: 5 });
    game.shudder?.(1, 320);
    quest.spend(COSTS);
    if (!game.note.visible) game.say('Ouch! Jump aside!', 2.4);
  }

  // Øynene i gresset, og de på ulvene.
  stare(delta) {
    const { game: { head, camera }, quest: { bane } } = this;
    const { array } = this.eyes.geometry.attributes.place;
    const right = V(1, 0, 0).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
    let k = 0;
    const put = (x, y, z, wide, lit) => { for (const s of [-1, 1]) { array.set([x + right.x * s * wide, y, z + right.z * s * wide, lit], k * 4); k++; } };
    for (const w of this.wolves) {
      const { dog } = w;
      const at = dog.root.visible ? dog.head : null;
      const towards = at && Math.cos(turned(Math.atan2(head.x - dog.x, head.z - dog.z) - dog.heading - dog.yaw)) > 0.2;
      if (!at) { put(0, -50, 0, 0, 0); continue; }
      const long = gap(at, head) || 1;
      const ahead = 0.17 * BIG;
      put(at.x + ((head.x - at.x) / long) * ahead, at.y + 0.05 * BIG, at.z + ((head.z - at.z) / long) * ahead, APART * 0.62 * BIG, towards ? w.shine : 0);
    }
    while (k < WOLVES * 2) put(0, -50, 0, 0, 0);
    for (const p of this.pairs) {
      p.left -= delta;
      p.blink -= delta;
      const far = gap(p, head);
      if (p.left <= 0 && p.lit < 0.02) {
        const at = this.spot(SEEN);
        if (at && !bane.wallsBetween(head.x, head.z, at.x, at.z)) Object.assign(p, at, { y: bane.groundAt(at.x, at.z) + 0.3 + 0.35 * Math.random(), left: 6 + 12 * Math.random(), wide: APART * (0.55 + 0.5 * Math.random()) });
      }
      const open = p.left > 0 && far > SHY && far < SEEN[1] + 6;
      if (!open) p.left = Math.min(p.left, 0);
      p.lit += ((open ? 0.75 : 0) - p.lit) * Math.min(1, delta * (open ? 1.5 : 7));
      if (p.blink < -0.13) p.blink = 1.5 + 5 * Math.random();
      put(p.x, p.y, p.z, p.wide ?? APART, p.blink < 0 ? 0 : p.lit);
    }
    this.eyes.geometry.attributes.place.needsUpdate = true;
  }

  dispose() {
    this.gone = true;
    for (const w of this.wolves) w.dog.dispose();
    this.eyes.geometry.dispose();
    this.eyes.material.dispose();
    this.group.removeFromParent();
  }
}
