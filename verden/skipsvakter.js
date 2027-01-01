// Vaktene på romskipet. De oppdager at dere har stukket av, og kommer løpende mot deg gjennom gangene, én om gangen og siden to.
// Ett ordentlig slag med sverdet, en neve eller et skudd sender dem bakover så de blir liggende. Når de fram, dytter de med spydet. Tar de deg for ofte, koster det et liv.
import * as THREE from 'three';
import { Hunter } from '../monstre/jeger.js';
import { CELL, SIZE, cellIndex } from './bane.js';
import { rules } from './nivaa.js';
import { gap } from './smaatt.js';
import { Guard, loadGuards } from './vakter.js';

const FIRST = 3;              // sekunder fra du kan gå til den første kommer
const WAVES = [1, 1, 2, 1, 2, 2]; // så mange kommer om gangen. Etterpå kommer det én i ny og ne
const RESTS = [9, 26];        // sekunder fri mellom dem, og når rekken er ferdig
const ROOM = 1.15;             // så nær går to av dem hverandre, i meter
const APART = 1.6;            // sekunder mellom to som kommer sammen
const STEPS = [6, 14];        // så mange ruter å gå fra deg begynner de
const RUN = 2.5;              // meter i sekundet. Du er raskere
const NEAR = 2.6;             // herfra går den rett på deg og stikker
const HEADWAY = 10;           // så langt unna er de når filmen er slutt, i meter
const TELLS = 1.6;            // og så lenge etterpå får du vite hva du skal gjøre med dem
const HIDES = 9;              // er en så nær, gjemmer vennene dine seg bak deg
const LOST = 24;              // er den så langt unna, gir den opp
const FLUNG = 2.1;            // så mye hardere enn ellers flyr de
const CLEAN = 1.5;            // og enda så mye mer når slaget følger streken av lys
const FIST = 2.2;             // så fort må neven gå, i meter i sekundet
const [STABS, CALM] = [3, 25]; // så mange stikk på rad koster et liv, og så lenge uten stikk før de er glemt
const GENTLER = 3;            // har de tatt deg så mange ganger, lar de deg være. Før det kommer de sjeldnere for hver gang
const SPARED = 3.2;           // sekunder etter et stikk da ingen treffer deg

export class ShipGuards {
  constructor(quest) {
    const { game, bane } = quest;
    Object.assign(this, { quest, game, bane, crew: [], sent: 0, wait: FIRST, due: 0, stabbed: 0, falls: 0, spared: 0, calm: 0, lives: quest.lives, fists: {} });
    this.group = new THREE.Group();
    quest.group.add(this.group);
    // Kartet slik vakter.js vil ha det. Den er laget for steder uten vegger.
    this.floor = Object.assign(Object.create(bane), {
      trunks: [],
      floorFor: (x, z) => this.flat(x, z), // de går alltid på gulvet, også når du er oppe på dekkene
      clearAt: (x, z, r) => bane.isInside(x, z) && [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => !bane.wallsBetween(x, z, x + a, z + b)) && (!bane.furniture || bane.furniture.clear(x, z, x, z, r)),
    });
    game.sound.prepare?.('horn', 'kroppsfall');
    loadGuards().then((file) => {
      if (this.gone) return;
      this.paths = new Hunter(bane);
      for (let i = 0; i < 2; i++) {
        const g = new Guard(file, game, this.floor, this.group, { x: 0, y: 0, z: 0 }, { round: 0 });
        g.figure.light = game.figureLight;
        g.figure.samples = null;
        Object.assign(g, { hungry: true, state: 'borte', flung: FLUNG });
        g.root.visible = false;
        g.figure.uniforms.uTorch.value = 0.8; // gangene er mørke, og du skal se hva den gjør
        g.target = { position: g.position, radius: 0.5, hit: () => this.knock(g) };
        this.crew.push(g);
      }
      game.cold = true; // gjøres klare i skjermkortet mens det er rolig
    }).catch(console.error);
  }

  // Høyden på gulvet, uten bruene over. Kopirommene har ingen bruer.
  flat(x, z) { return this.bane.lofts?.solid(x, z) ?? this.bane.groundAt(x, z); }

  get up() { return this.crew.filter((g) => g.up && g.state !== 'fanget' && g.state !== 'flyr'); }

  // Så lenge er det rolig til den neste kommer.
  get rest() { return RESTS[this.sent < WAVES.length ? 0 : 1] * (1 + 1.5 * this.falls); }

  // Er noen av dem like ved?
  get close() { return this.crew.some((g) => g.up && gap(g, this.game.head) < 12); }

  // Alle går, og det blir rolig en stund.
  clear() {
    for (const g of this.crew) { this.aim(g, false); g.state = 'borte'; g.root.visible = g.stars.visible = false; g.shadow.lay(g.x, g.y, g.z, 0, g.figure); }
    Object.assign(this, { wait: this.rest, due: 0, stabbed: 0 });
    this.shelter();
  }

  // Blasteren treffer bare dem som står.
  aim(g, on) {
    const { targets } = this.game;
    const i = targets.indexOf(g.target);
    if (on && i < 0) targets.push(g.target);
    if (!on && i >= 0) targets.splice(i, 1);
  }

  // Et sted ute av syne, helst på veien dit du skal.
  place() {
    const { game: { head }, bane, paths, quest } = this;
    const [cx, cy] = [Math.floor(head.x / CELL), Math.floor(head.z / CELL)];
    const from = paths.distances(cx, cy);
    const goal = quest.items.find((i) => i.kind === 'celle' && !i.taken)?.mesh.position ?? quest.pod?.position;
    const left = goal && paths.distances(Math.floor(goal.x / CELL), Math.floor(goal.z / CELL));
    const here = left?.[cellIndex(cx, cy)] ?? 0;
    let best = null;
    for (let i = 0; i < SIZE * SIZE; i++) {
      if (from[i] < STEPS[0] || from[i] > STEPS[1]) continue;
      const at = paths.spot(i % SIZE, Math.floor(i / SIZE));
      if (!this.floor.clearAt(at.x, at.z, 0.45) || this.up.some((g) => gap(g, at) < 2)) continue;
      const seen = !bane.wallsBetween(at.x, at.z, head.x, head.z);
      if (seen && gap(at, head) < 16) continue;
      const worth = (seen ? 0 : 6) + (left && left[i] >= 0 && left[i] < here ? 5 : 0) - 0.3 * Math.abs(from[i] - 9) + 2 * Math.random();
      if (!best || worth > best.worth) best = { at, worth };
    }
    return best?.at ?? null;
  }

  send() {
    const { game } = this;
    const g = this.crew.find((o) => o.state === 'borte');
    const at = g && this.place();
    if (!at) return false;
    g.home = { ...at, y: this.flat(at.x, at.z) };
    g.reset();
    g.state = 'jager';
    g.heading = Math.atan2(game.head.x - at.x, game.head.z - at.z);
    g.figure.play('Jakt', { speed: RUN / 3.08 });
    this.aim(g, true);
    game.sound.from('horn', [at.x, g.home.y + 1.5, at.z], { level: 1.1, reach: 14 });
    this.warn();
    return true;
  }

  // Rett etter filmen: vaktene du så komme, løper fortsatt mot deg, se mellomfilm.js. spots er der de var, og from er der du står.
  comes(spots, from) {
    if (this.sent || this.falls || !this.crew.length) return;
    const many = Math.min(spots.length, rules().tough < 1 ? 1 : 2);
    for (const [i, { x, z }] of spots.slice(0, many).entries()) {
      const g = this.crew[i];
      const far = Math.hypot(x - from.x, z - from.z) || 1;
      const back = Math.max(1, (HEADWAY + 1.6 * i) / far);
      const at = { x: from.x + (x - from.x) * back, z: from.z + (z - from.z) * back };
      if (!this.floor.clearAt(at.x, at.z, 0.3)) Object.assign(at, { x, z });
      g.home = { ...at, y: this.flat(at.x, at.z) };
      g.reset();
      g.state = 'jager';
      g.heading = Math.atan2(from.x - at.x, from.z - at.z);
      g.figure.play('Jakt', { speed: RUN / 3.08 });
      this.aim(g, true);
    }
    Object.assign(this, { sent: 1, due: 0, wait: this.rest, tells: TELLS });
  }

  // Under jakten kommer de på bestemte steder, se jakten.js. spots er [x, z], og de som ennå ligger, kommer ikke.
  chase(spots, apart = 0) {
    const many = rules().tough < 1 ? 1 : spots.length;
    for (const [i, [x, z]] of spots.slice(0, many).entries()) {
      const g = this.crew[i];
      if (!g || g.up) continue;
      this.start(g, x, z, i * apart);
      if (!i) this.game.sound.from('horn', [x, 1.5, z], { level: 1.1, reach: 14 });
    }
    this.warn();
  }

  start(g, x, z, late = 0) {
    const { head } = this.game;
    g.home = { x, z, y: this.flat(x, z) };
    g.reset();
    g.root.visible = true;
    Object.assign(g, { state: 'jager', heading: Math.atan2(head.x - x, head.z - z), late });
    g.figure.play('Jakt', { speed: RUN / 3.08 });
    this.aim(g, true);
    return g;
  }

  // Kiki har fått den inn i buret. Der står den og raser.
  lock(g, { x, z }) {
    if (!g.up) return;
    this.aim(g, false);
    Object.assign(g, { state: 'fanget', x: x + (g === this.crew[0] ? -0.35 : 0.55), z: z + (g === this.crew[0] ? 0.4 : -0.4) });
  }

  warn() { if (this.told) return; this.told = true; this.game.say(this.game.inVR ? 'Guards!\nKnock them away!' : 'Guards!\nClick to hit them!', 4); }

  // Bort med den. way er veien den flyr, og uten den flyr den rett vekk fra deg.
  knock(g, at = null, hand = null, much = 1) {
    if (!g.up) return;
    const { game } = this;
    this.aim(g, false);
    g.hit({ x: 12 * much * (g.x - game.head.x), z: 12 * much * (g.z - game.head.z) }, at);
    const spot = at ?? g.position.clone();
    game.marks?.mark('hardt', spot, { big: 1.2 });
    game.shine(spot, 26);
    game.slow(0.12, 0.3);
    game.hitVoice(spot)?.once('slag', 1, undefined, 0.85);
    game.shudder?.(1, 160, hand ?? undefined);
  }

  // Vennene går bak deg, så de ikke står i veien for slaget.
  shelter() {
    const { game: { head }, quest: { friends } } = this;
    if (!friends) return;
    const g = this.up.sort((a, b) => gap(a, head) - gap(b, head))[0];
    const far = g ? gap(g, head) : Infinity;
    if (far > HIDES) { if (friends.post === this.post) friends.post = null; return; }
    const [dx, dz] = [(head.x - g.x) / (far || 1), (head.z - g.z) / (far || 1)];
    this.post ??= (mate) => {
      const { back: [bx, bz], side } = this;
      const out = side[mate.id % side.length];
      const at = { x: head.x + 1.7 * bx - out * bz, z: head.z + 1.7 * bz + out * bx };
      return this.floor.clearAt(at.x, at.z, 0.3) && !this.bane.wallsBetween(head.x, head.z, at.x, at.z) ? { ...at, act: 'cower', speed: 3.4 } : null;
    };
    this.back = [dx, dz];
    this.side ??= [-1.1, 0, 1.1];
    friends.post = this.post;
  }

  // Sverdet og nevene.
  struck(g, delta) {
    const { game } = this;
    const { sword } = game;
    if (sword?.owned && !game.laidDown && !(game.dazed > 0) && sword.strikes(g, g.x, g.z, g.y + 0.1, g.y + 1.75, 0.42)) {
      if (sword.clean) {
        const at = sword.contact(g.x, g.z, g.y + 0.1, g.y + 1.75);
        const { along, finish } = game.slice(g.cut, at);
        this.knock(g, at, 'R', along || finish ? CLEAN : 1);
        return;
      }
      if (sword.rested) { sword.hits.delete(g); sword.struck = false; } // buen er for kort ennå, og slaget får gå videre
      else { const at = sword.contact(g.x, g.z, g.y + 0.1, g.y + 1.75); game.spark(at, 6); game.marks?.mark('matt', at); game.hitVoice(at)?.once('dunk', 0.3, undefined, 1.5); }
    }
    if (!game.inVR || !delta) return;
    for (const [side, h] of Object.entries(game.hands())) {
      if (!h || (side === 'R' && sword?.owned && !game.laidDown)) continue;
      const was = this.fists[side];
      if (was && h.position.distanceTo(was) / delta > FIST && gap(h.position, g) < 0.6 && h.position.y < g.y + 1.9) { this.knock(g, h.position.clone(), side); return; }
    }
  }

  stab(g, first = 'Ouch!\nHit the guard!') {
    const { game, quest } = this;
    g.state = 'brøl'; // den står og brøler etterpå, så du rekker å ta den
    g.time = 0;
    if (this.spared > 0) return;
    this.spared = SPARED;
    this.calm = CALM;
    game.shudder?.(1, 300);
    game.flat('sjokk', 0.7);
    if (++this.stabbed < STABS) { game.say(this.stabbed === 1 ? first : 'Watch out!\nOne more and he gets you!', 2.5); return; }
    this.falls++;
    this.clear();
    game.startTrip('hull', quest.bane.start(), 'The guards got you!');
  }

  move(g, delta) {
    const { game: { head }, paths, bane } = this;
    if (g.state === 'borte' || g.state === 'flyr') return; // flyr: skutt til værs, se jakten.js
    if (!g.up) { g.update(delta, head); return; }
    if (g.state === 'fanget') { // den snur seg etter deg, og kommer ingen vei
      g.heading += Math.sin(Math.atan2(head.x - g.x, head.z - g.z) - g.heading) * Math.min(1, 4 * delta);
      g.time += delta;
      g.place(delta);
      if (gap(g, head) > 16) { g.state = 'borte'; g.root.visible = false; g.shadow.lay(g.x, g.y, g.z, 0, g.figure); }
      return;
    }
    const { flight } = this.quest;
    const grab = flight?.grab?.guard === g ? flight.grab : null; // den som går etter en venn, bryr seg ikke om deg
    const bait = flight?.bait ? flight.mate('kiki') : grab?.mate;
    const quick = delta * rules().fierce;
    const goal = bait ?? head;
    const far = gap(g, goal);
    if (far > LOST || (flight?.high && !bait && (g.late = (g.late ?? 0) + delta) > 5 && far > 6)) { this.aim(g, false); g.state = 'borte'; g.root.visible = false; g.shadow.lay(g.x, g.y, g.z, 0, g.figure); return; }
    if (g.state === 'jager' && (bait || flight?.high || far > NEAR || bane.wallsBetween(g.x, g.z, head.x, head.z))) {
      g.time += delta;
      Object.assign(paths, { x: g.x, z: g.z });
      const to = bait && far < 4.5 ? bait.chimp : paths.next(goal);
      if (to && far > (bait ? 0.9 : 1.2)) g.go(quick, to, RUN * (bait ? 1.25 : 1));
      const { uRed, uMuch } = g.sign.material.uniforms;
      uRed.value = 1;
      uMuch.value += (1 - uMuch.value) * Math.min(1, delta * 6);
      g.place(delta);
    } else if (g.update(quick, head) === 'tatt') this.stab(g);
  }

  // To vakter går ikke inni hverandre. Den som er lengst fra deg, viker.
  part(delta) {
    const { game: { head }, paths, up } = this;
    if (up.length < 2) return;
    const [front, back] = [...up].sort((a, b) => gap(a, head) - gap(b, head));
    const off = gap(front, back) || 0.01;
    if (off >= ROOM) return;
    const go = Math.min(ROOM - off, 2.5 * delta) / off;
    const [x, z] = [back.x + (back.x - front.x) * go, back.z + (back.z - front.z) * go];
    Object.assign(paths, { x: back.x, z: back.z });
    if (paths.clear(x, z)) Object.assign(back, { x, z });
  }

  update(delta) {
    const { game, quest, crew } = this;
    if (!crew.length) return;
    if (quest.lives !== this.lives) { this.lives = quest.lives; this.clear(); }
    if (this.tells > 0 && (this.tells -= delta) <= 0 && this.up.length) this.warn();
    this.spared = Math.max(0, this.spared - delta);
    if (this.stabbed && (this.calm -= delta) <= 0) this.stabbed = 0;
    for (const g of crew) { if (g.up && g.state !== 'fanget' && g.state !== 'flyr') { game.finesse.offer(g, g.x, g.y + 1.25, g.z); this.struck(g, delta); } this.move(g, delta); if (game.trip) return; }
    this.part(delta);
    if (game.inVR) for (const [side, h] of Object.entries(game.hands())) if (h) (this.fists[side] ??= new THREE.Vector3()).copy(h.position);
    if (!this.quest.flight || this.quest.flight.over) this.shelter();
    const { up } = this;
    if (up.length) for (const m of game.monsters) if (m.hunter.state !== 'jager') m.hunter.wait = Math.max(m.hunter.wait, 3); // én ting om gangen
    if (this.quest.flight && !this.quest.flight.over) return; // under jakten bestemmer den når de kommer
    if (this.due > 0) {
      this.wait -= delta;
      if (this.wait > 0) return;
      this.wait = this.send() ? APART : 1;
      if (this.wait === APART && !--this.due) { this.sent++; this.wait = this.rest; }
      return;
    }
    if (this.falls >= GENTLER || up.length || game.monsters.some((m) => m.hunter.state === 'jager') || (this.wait -= delta) > 0) return;
    this.due = Math.min(rules().tough < 1 || this.falls ? 1 : 2, WAVES[this.sent] ?? 1);
    this.wait = 0;
  }

  dispose() {
    this.gone = true;
    for (const g of this.crew) { this.aim(g, false); g.dispose(); }
    this.group.removeFromParent();
  }
}
