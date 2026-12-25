// Det som skjer på øya. Du må snike deg til portalen forbi lyskastere, piggtråd og vakter. Blir du oppdaget, kommer alle sammen.
// Det koster ikke et liv å bli tatt. Du begynner på stranden igjen, og vaktene du har felt, blir liggende.
import * as THREE from 'three';
import * as look from './flater.js';
import { CELL } from './bane.js';
import { FENCES, GRASS, LAMPS, PALMS, ROUTES, ground } from './oya.js';
import { Throwing } from './kast.js';
import { GUARDS, RUNES, SEEN } from './lett.js';
import { beat } from './ror.js';
import { Pile } from './ruinlys.js';
import { shapes } from './storm.js';
import { Eye, Lamp, Watch } from './snik.js';
import { Lightning } from './uvaer.js';
import { loadGuards, outside } from './vakter.js';

const LOOSE = [[29.5, 49], [35, 46.5], [21, 40.6], [34, 36.8], [46, 36.6], [25, 31.6], [47, 28.6], [30, 25], [41.5, 21.4]]; // kokosnøtter på bakken
// Runesteinene porten mangler ligger ett sted i hvert av disse områdene, alltid nær en vakt eller et lys.
const HOLDS = [[[19, 37], [46, 37.5], [38, 36.5]], [[47, 28], [22, 26.5], [39, 27]], [[24, 14.5], [40, 14.5], [46, 18]]];
const EARS = 9;                        // så langt unna hører en vakt noe som faller

const clamp = THREE.MathUtils.clamp;

export class Island {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, world: game.world, time: 0, guards: [], level: 0, alarm: false, wire: 0 });
    this.far = game.camera.far;
    game.camera.far = 320;
    game.camera.updateProjectionMatrix();
    bane.eyes = () => game.head.y;
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.hello = `Find the ${RUNES} rune stones.\nStay out of the light.`;
    this.usual = game.me?.figure.light;
    if (game.me) { game.me.figure.light = outside; game.me.figure.samples = null; }
    this.bolts = new Lightning(this.group, game.sound);
    this.eye = new Eye(game);
    this.hidden = (head) => head.y - ground.at(head.x, head.z) < 1.05 && GRASS.some(([x, z, r]) => Math.hypot(head.x - x, head.z - z) < r);
    this.lamps = LAMPS.map((l) => new Lamp(this.group, ground.at, l));
    this.nuts();
    this.runes();
    if (game.wrecked) this.wake();
    loadGuards().then((file) => {
      if (this.gone) return;
      this.guards = ROUTES.slice(0, GUARDS).map((route) => new Watch(file, game, bane, this.group, route, { ground: ground.at, hidden: this.hidden, pass }));
      game.cold = true;
      this.aims();
    }).catch(console.error);
  }

  // Du våkner på stranden ved siden av båten, som er slått i stykker.
  wake() {
    const { game } = this;
    const [px, pz] = [this.bane.first.x * CELL + 1, this.bane.first.y * CELL + 1];
    const { mats } = this.world;
    const wreck = new THREE.Mesh(shapes()[1].g, mats.iron);
    wreck.position.set(px - 4.6, ground.at(px - 4.6, pz - 1.5) - 0.5, pz - 1.5);
    wreck.rotation.set(0.1, 0.9, 0.5);
    wreck.scale.setScalar(0.62);
    const planks = new Pile();
    for (let i = 0; i < 9; i++) {
      const [a, b] = [px + 5.5 * Math.sin(i * 2.4), pz + 2.6 * Math.cos(i * 1.7)];
      if (Math.hypot(a - px, b - pz) < 1) continue;
      planks.box([a, ground.at(a, b) + 0.05, b], [0.2, 0.05, 1 + 0.6 * Math.sin(i * 5) ** 2], { turn: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.12 * Math.sin(i * 3), i * 1.9, 0.1)), tint: [0.62, 0.5, 0.4], skew: 0.05, seed: i });
    }
    this.group.add(wreck, planks.mesh(mats.iron));
    game.wrecked = false;
    this.waking = 0;
    this.after = this.hello;
    this.hello = '';
  }

  // Øynene går opp to ganger før du er helt våken.
  blink(delta) {
    const { game } = this;
    if (game.trip) return;
    const t = this.waking += delta;
    const shut = t < 0.6 ? 1 : t < 1.7 ? 1 - 0.55 * Math.sin((t - 0.6) / 1.1 * Math.PI) : Math.max(0, 1 - (t - 1.7) / 1.8);
    game.veil.visible = shut > 0;
    game.veil.material.opacity = shut;
    if (t < 3.6) return;
    this.waking = null;
    game.say(this.after, 6);
  }

  // Kokosnøttene henger i en krans under bladene, og noen har falt ned.
  nuts() {
    const { game, bane } = this;
    const shell = look.prop('#5b3a20', { light: [0.8, 0.62, 0.46], shine: 0.35, glow: 0.03 });
    const nut = new THREE.SphereGeometry(0.115, 14, 10).scale(1, 1.12, 1);
    const spots = [];
    const hang = (at) => {
      spots.push(at);
      const m = new THREE.Mesh(nut, shell);
      m.position.copy(at);
      this.group.add(m);
    };
    for (const [i, [x, z, h]] of PALMS.entries()) for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + i;
      hang(new THREE.Vector3(x + Math.sin(a) * 0.36, ground.at(x, z) + h - 0.08, z + Math.cos(a) * 0.36));
    }
    for (const [x, z] of LOOSE) hang(new THREE.Vector3(x, ground.at(x, z) + 0.09, z));
    this.group.add(look.billboards([
      ...PALMS.map(([x, z, h]) => ({ place: [x, ground.at(x, z) + h, z, 0], size: [1.9, 1.9], tint: [0.5, 0.36, 0.16, 0] })),
      ...LOOSE.map(([x, z]) => ({ place: [x, ground.at(x, z) + 0.15, z, 0], size: [0.9, 0.9], tint: [0.5, 0.36, 0.16, 0] })),
    ], look.halo()));
    this.throwing = new Throwing(game, this.group, {
      make: () => new THREE.Mesh(nut, shell), spots, floor: (x, z, eyes) => bane.floorFor(x, z, eyes), sound: 'kokos',
      onLand: (at) => { this.world.puffs.puff(at.x, at.y + 0.05, at.z, 0.6, 0.8, 0, 0.6, 0); this.noise(at); },
    });
  }

  // Porten åpner seg først når alle steinene er funnet, så det hjelper ikke å løpe rett dit.
  runes() {
    this.got = 0;
    for (const [i, spots] of HOLDS.slice(0, RUNES).entries()) {
      const [x, z] = spots[Math.floor(Math.random() * spots.length)];
      this.quest.addItem('rune', new THREE.Vector3(x, ground.at(x, z) + 0.5, z), i);
    }
  }

  take() {
    this.got++;
    const left = RUNES - this.got;
    this.game.say(left ? `${left} left` : 'The gate is open!', 4);
  }

  get found() { return this.got >= RUNES; }

  get done() { return this.got / RUNES; }

  // Noe bråker. Vaktene i nærheten går dit og ser etter.
  noise(at, far = EARS) { if (!this.alarm) for (const g of this.guards) if (g.up && Math.hypot(g.x - at.x, g.z - at.z) < far) g.hear(at); }

  // Har du sverdet med, virker det på vaktene her også.
  armed() { if (this.game.sword?.owned && beat(this.game, this.game.sword, this.guards)) this.aims(); }

  // Skjermen er mørk, eller noe annet tar over bildet.
  sheathe() {
    this.eye.mesh.visible = false;
    if (this.back && this.game.trip?.moved) this.restart();
  }

  aims() { this.throwing.targets = this.guards.filter((g) => g.up); }

  // Det porten sier når den er stengt.
  get shut() { const left = RUNES - this.got; return `${left} rune ${left > 1 ? 'stones' : 'stone'} left`; }

  get lines() { return this.alarm ? ['They saw', 'you! RUN'] : this.found ? ['The gate', 'is open'] : ['Rune stones', `${this.got} of ${RUNES}`]; }

  get mood() { return { tension: this.alarm ? 1 : 0.35 + 0.6 * this.level, hunted: this.alarm }; }

  update(delta) {
    const { game, throwing } = this;
    const { head } = game;
    this.time += delta;
    if (this.waking != null) this.blink(delta);
    this.bolts.update(delta, { every: 14, strong: 0.26, at: head, ahead: 0 });
    if (!this.unlocked && this.found) { this.unlocked = true; game.unlock(); }
    if (this.quest.late && !this.alarm) this.raise(); // tiden er ute, og alle leter etter deg
    this.watch(delta, head);
    throwing.update(delta);
  }

  watch(delta, head) {
    const { game, throwing } = this;
    const blind = Boolean(game.skills?.active('usynlig'));
    const nowhere = { x: 0, y: 0, z: 999 };
    const you = blind ? nowhere : head;
    let much = 0;
    for (const l of this.lamps) much = Math.max(much, l.update(delta, you, { bane: this.bane, hidden: this.hidden, alarm: this.alarm && !blind }));
    for (const g of this.guards) {
      if (g.update(delta, this.alarm ? head : you, { alarm: this.alarm }) === 'tatt') {
        if (game.skills?.use?.('sjokk')) { g.hit({ x: g.x - head.x, z: g.z - head.z }); game.say('Shock!', 2.5); continue; }
        this.taken('They got you.');
        return;
      }
      much = Math.max(much, g.strength ?? 0);
    }
    if (throwing.targets.some((g) => !g.up)) {
      this.aims();
      const left = throwing.targets.length;
      if (!left) { this.calm(); game.say('All guards are down!', 4); } else if (!this.alarm) game.say('Bonk!', 2);
    }

    // Piggtråden rasler når du kommer borti den.
    this.wire = Math.max(0, this.wire - delta);
    if (!this.wire && head.y - ground.at(head.x, head.z) < 1.6) for (const f of FENCES) {
      if (Math.abs(head.z - f.z) > 0.42 || f.gaps.some(([a, b]) => head.x > a && head.x < b)) continue;
      this.wire = 2.6;
      game.sound.from('piggtraad', [head.x, ground.at(head.x, f.z) + 0.7, f.z], { level: 1.8, reach: 3 });
      game.shudder(0.6, 160);
      this.noise({ x: head.x, z: f.z }, 12);
      if (!this.stung) { this.stung = true; game.say('They heard that!', 3.5); }
    }

    if (!this.alarm) {
      const before = this.level;
      this.level = clamp(this.level + (much ? much * SEEN * 0.75 : -0.45) * delta, 0, 1);
      if (before < 0.12 && this.level >= 0.12) { game.sound.once('ping'); game.shudder(0.35, 80); if (!this.spotted) { this.spotted = true; game.say('Hide in the tall grass!', 4); } }
      if (this.level >= 1) this.raise();
    }
    this.eye.update(delta, this.level, this.alarm);
    if (!this.told && this.time > 14 && !this.alarm) { this.told = true; game.say(game.inVR ? 'Throw coconuts\nat the guards!' : 'Click to throw coconuts\nat the guards', 5); }
  }

  // Oppdaget. Sirenen går, og alle kommer.
  raise() {
    const { game } = this;
    this.alarm = true;
    this.level = 1;
    if (!this.guards.some((g) => g.up)) { this.calm(); return; }
    this.siren = game.sound.hold('sirene', [32, 6, 30], { reach: 30 });
    this.siren.set({ level: 0.5 });
    game.sound.from('horn', [32, 6, 30], { level: 1.6, reach: 20 });
    game.shudder(1, 400);
    game.say('RUN!', 3);
  }

  calm() {
    this.alarm = false;
    this.level = 0;
    this.siren?.stop();
    this.siren = null;
  }

  // Tatt. Det blir mørkt et øyeblikk, og så er du på stranden igjen.
  taken(why) {
    const { game } = this;
    this.back = why;
    this.throwing.drop();
    game.shudder(1, 500);
    game.flat('sjokk', 0.9);
    game.startTrip('tatt', { ...this.bane.start(), again: true });
  }

  restart() {
    const why = this.back;
    this.back = null;
    this.calm();
    if (why) { this.game.say(why, 4); this.quest.extend(); }
    this.wire = 1;
    for (const g of this.guards) if (g.up) g.reset();
    for (const l of this.lamps) l.reset();
    this.aims();
  }

  // Banen begynner på nytt, for eksempel etter et fall.
  reset() {
    this.got = this.quest.items.filter((i) => i.kind === 'rune' && i.taken).length;
    this.throwing.drop();
    this.restart();
    this.unlocked = false; // portalen åpnes igjen med en gang
  }

  leave() {
    const { game } = this;
    this.gone = true;
    this.calm();
    this.bolts.dispose();
    this.eye.dispose();
    this.throwing.dispose();
    for (const l of this.lamps) l.dispose();
    for (const g of this.guards) g.dispose();
    if (this.usual && game.me) { game.me.figure.light = this.usual; game.me.figure.samples = null; }
    game.camera.far = this.far;
    game.camera.updateProjectionMatrix();
  }
}

// Vaktene går gjennom åpningene i piggtråden. Svarer med det neste stedet på veien.
function pass(from, to) {
  const way = Math.sign(to.z - from.z);
  const between = FENCES.filter((f) => (f.z - from.z) * way > 0 && (to.z - f.z) * way > 0).sort((a, b) => (a.z - b.z) * way);
  const f = between[0];
  if (!f) return to;
  const cost = ([a, b]) => { const x = clamp(from.x, a + 0.8, b - 0.8); return Math.abs(x - from.x) + Math.abs(to.x - x); };
  const [a, b] = [...f.gaps].sort((p, q) => cost(p) - cost(q))[0];
  if (from.x > a + 0.5 && from.x < b - 0.5) return { x: clamp(from.x, a + 0.8, b - 0.8), z: f.z + way };
  // Ved siden av åpningen: gå langs tråden først, så den ikke går rett i den.
  return { x: clamp(from.x, a + 0.9, b - 0.9), z: Math.abs(f.z - from.z) < 1.4 ? from.z : f.z - way * 1.2 };
}

