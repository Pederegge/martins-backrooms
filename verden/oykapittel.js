// Det som skjer på øya. Først kommer blekkspruten etter deg, og på stranden ligger en bazooka.
// Så må du snike deg til portalen forbi lyskastere, piggtråd og vakter. Blir du oppdaget, kommer alle sammen.
// Det koster ikke et liv å bli tatt. Du begynner på stranden igjen, og vaktene du har felt, blir liggende.
import * as THREE from 'three';
import * as look from './flater.js';
import { shared } from './flater.js';
import { Bazooka } from './bazooka.js';
import { FENCES, GRASS, LAMPS, PALMS, ROUTES, ground } from './oya.js';
import { Throwing } from './kast.js';
import { BURNS, GUARDS, ROCKETS, SEEN } from './lett.js';
import { beat } from './ror.js';
import { Puffs } from './ruinlys.js';
import { LEVEL } from './sjo.js';
import { Eye, Lamp, Watch } from './snik.js';
import { marker, sphere } from './storm.js';
import { Lightning } from './uvaer.js';
import { loadGuards, outside } from './vakter.js';

const BEACH = 43;                      // lenger inn enn dette rekker ikke blekkspruten deg
const OUT = { x: 33, z: 86 };          // der den kommer opp
const LOOSE = [[29.5, 49], [35, 46.5], [21, 40.6], [34, 36.8], [46, 36.6], [25, 31.6], [47, 28.6], [30, 25], [41.5, 21.4]]; // kokosnøtter på bakken
const EARS = 9;                        // så langt unna hører en vakt noe som faller
const ACID = { every: 5.2, spit: 0.8, hits: 2.6, wide: 2.1 };
const ARMS = 8;

const smooth = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;

export class Island {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, world: game.world, time: 0, stage: 'sjø', guards: [], level: 0, alarm: false, wire: 0 });
    this.far = game.camera.far;
    game.camera.far = 320;
    game.camera.updateProjectionMatrix();
    bane.eyes = () => game.head.y;
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.hello = 'It followed you!\nFind something to fight it with!';
    this.again = 'The guards you hit stay down.';
    this.usual = game.me?.figure.light;
    if (game.me) { game.me.figure.light = outside; game.me.figure.samples = null; }
    this.spray = new Puffs(shared.uNoise, 110, [0.75, 0.82, 0.86]);
    this.group.add(this.spray.mesh);
    this.bolts = new Lightning(this.group, game.sound);
    this.eye = new Eye(game);
    this.hidden = (head) => head.y - ground.at(head.x, head.z) < 1.05 && GRASS.some(([x, z, r]) => Math.hypot(head.x - x, head.z - z) < r);
    this.lamps = LAMPS.map((l) => new Lamp(this.group, ground.at, l));
    this.nuts();
    this.monster();
    loadGuards().then((file) => {
      if (this.gone) return;
      this.guards = ROUTES.slice(0, GUARDS).map((route) => new Watch(file, game, bane, this.group, route, { ground: ground.at, hidden: this.hidden, pass }));
      game.cold = true;
      this.aims();
    }).catch(console.error);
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

  // --- Blekkspruten ute i vannet ---

  monster() {
    const { game } = this;
    this.kraken = this.world.kraken;
    this.arms = Array.from({ length: ARMS }, () => ({ tip: new THREE.Vector3(), power: 0, spit: 0 }));
    this.beast = { health: ROCKETS, up: 0, x: OUT.x, wait: 5, roar: 0, burns: 0, dive: 0, time: 0, acid: null, hurt: 0 };
    this.ring = marker(true, [0.35, 0.95, 0.05]);
    this.glob = sphere(0.5, look.prop('#8dff3a', { glow: 0.9, light: [0.4, 0.5, 0.4], shine: 1 }));
    this.group.add(this.ring, this.glob);
    const [x, z] = [31.6, 53.4];
    this.target = { position: new THREE.Vector3(), radius: 6, hit: (at) => this.wound(at) };
    this.gun = new Bazooka(game, this.group, this.world.mats, new THREE.Vector3(x, ground.at(x, z), z), {
      targets: () => (this.stage === 'sjø' && this.beast.up > 0.55 ? [this.target] : []), puffs: this.spray, ground: ground.at,
    });
  }

  wound(at) {
    const { beast: b, game } = this;
    if (this.stage !== 'sjø') return;
    b.health--;
    b.hurt = 1;
    b.roar = 1.6;
    b.acid = null;
    b.wait = 4.2;
    this.ring.visible = this.glob.visible = false;
    game.sound.from('blekkbrol', at.toArray(), { level: 3, rate: 1.05, reach: 26 });
    if (b.health > 0) { b.dive = 2.8; game.say(b.health === 1 ? 'One more!' : 'Hit! Again!', 2); return; }
    this.stage = 'synker';
    this.time = 0;
    game.say('You sank the monster!', 3.5);
    game.sound.once('jubel');
  }

  sea(delta) {
    const { beast: b, game, kraken, arms } = this;
    const { head } = game;
    const dying = this.stage === 'synker';
    if (this.stage === 'snik') return;
    b.time += delta;
    if (!kraken.root.visible) {
      if (b.time < 1.6) return;
      kraken.root.visible = true;
      this.say = 1.6;
      b.roar = 2.6;
      game.sound.from('blekkbrol', [b.x, 12, OUT.z], { level: 3, reach: 30 });
      game.shudder(0.8, 600);
    }
    b.dive = Math.max(0, b.dive - delta);
    b.roar = Math.max(0, b.roar - delta);
    b.hurt = Math.max(0, b.hurt - delta);
    const down = dying ? this.time > 1.3 : b.dive > 0 && b.dive < 2.3;
    b.up += ((down ? 0 : 1) - b.up) * Math.min(1, delta * (dying ? 0.9 : down ? 2.6 : 1.5));
    if (b.dive > 0 && b.up < 0.12 && !b.moved) { b.moved = true; b.x = OUT.x + (b.x > OUT.x ? -11 : 11); }
    if (!b.dive) b.moved = false;
    const shake = b.hurt * 0.7 * Math.sin(b.time * 34);
    const at = new THREE.Vector3(b.x + shake, LEVEL - 27 * (1 - b.up) + 0.6 * Math.sin(b.time * 0.9), OUT.z);
    if (b.up < 0.95 && b.up > 0.04 && Math.random() < delta * 14) this.spray.puff(at.x + (Math.random() - 0.5) * 9, 0.6, at.z - 3, 5, 1.6, 0, 3.4, 0);
    this.target.position.copy(kraken.head).add(new THREE.Vector3(0, -2, 0));

    // Syren: en grønn ring viser hvor den lander, og du har tid til å gå unna.
    b.wait -= delta;
    if (!dying && !b.acid && b.wait < 0 && b.up > 0.9 && head.z > BEACH) {
      b.acid = { x: head.x, z: head.z, time: 0 };
      game.sound.from('syre', [at.x, 12, at.z - 12], { level: 2.4, reach: 18 });
      if (!this.warned) { this.warned = true; game.say('Acid! Get out of the ring!', 2.5); }
    }
    const { acid } = b;
    arms.forEach((arm, i) => {
      const turn = ((i + 0.5) / ARMS) * Math.PI * 2 + 0.25 * Math.sin(b.time * 0.6 + i);
      const r = 8 + 3 * Math.sin(b.time * 0.8 + i * 1.7);
      let high = i % 3 ? 1 + 5 * Math.max(0, Math.sin(b.time * 0.9 + i * 2.1)) : 12 + 4 * Math.sin(b.time * 1.1 + i);
      if (dying || b.hurt) high = 15 + 6 * Math.sin(b.time * 5 + i * 2);
      const want = new THREE.Vector3(at.x + Math.sin(turn) * r, at.y + high, at.z + Math.cos(turn) * r);
      const spits = acid && i === 0;
      if (spits) want.set(at.x + 6, at.y + 13, at.z - 13);
      if (arm.tip.distanceTo(at) > 45) arm.tip.copy(want);
      arm.tip.lerp(want, Math.min(1, delta * (spits ? 6 : 4)));
      arm.power += ((spits || dying ? 0.6 : 0.25) - arm.power) * Math.min(1, delta * 3);
      arm.spit = spits ? smooth(acid.time, 0.1, ACID.spit) * (1 - smooth(acid.time, ACID.spit, ACID.spit + 0.4)) : Math.max(0, arm.spit - delta * 2);
    });
    kraken.update(delta, { at, heading: Math.atan2(head.x - at.x, head.z - at.z), look: head, mouth: Math.min(1, dying ? 1 : b.roar), arms });
    if (acid) this.acid(delta, acid);
  }

  acid(delta, a) {
    const { beast: b, game, ring, glob } = this;
    a.time += delta;
    const low = Math.max(ground.at(a.x, a.z), 0);
    ring.visible = a.time < ACID.hits;
    ring.position.set(a.x, low + 0.12, a.z);
    ring.scale.set(ACID.wide * 2, 1, ACID.wide * 2);
    ring.material.uniforms.uMuch.value = smooth(a.time, 0.1, 0.5);
    const k = clamp((a.time - ACID.spit) / (ACID.hits - ACID.spit), 0, 1);
    glob.visible = k > 0 && k < 1;
    glob.position.lerpVectors(this.arms[0].tip, new THREE.Vector3(a.x, low, a.z), k).y += 8 * Math.sin(Math.PI * k);
    if (a.time < ACID.hits) return;
    b.acid = null;
    b.wait = ACID.every - ACID.hits;
    game.sound.from('syretreff', [a.x, low + 0.3, a.z], { level: 1.8, reach: 5 });
    for (let i = 0; i < 6; i++) this.spray.puff(a.x + (Math.random() - 0.5) * 2, low + 0.3, a.z + (Math.random() - 0.5) * 2, 1.6, 1.2, 0, 1.6, 0);
    if (Math.hypot(game.head.x - a.x, game.head.z - a.z) > ACID.wide) return;
    game.shudder(1, 300);
    game.flat('sjokk', 0.5);
    b.burns++;
    if (b.burns < BURNS) game.say(b.burns === BURNS - 1 ? 'That burns!\nOne more and you are done!' : 'That burns! Keep moving!', 2.5);
    else this.taken('The acid got you.\nTry again!');
  }

  // --- Snikingen ---

  sneak() {
    if (this.stage === 'snik') return;
    const { game } = this;
    this.stage = 'snik';
    this.time = 0;
    this.bane.arrival = null; // fra nå av begynner du med ryggen mot sjøen
    this.kraken.root.visible = this.ring.visible = this.glob.visible = false;
    this.gun.empty();
    this.throwing.busy = null;
    this.throwing.clicked = false;
    game.unlock();
    game.say('Out of rockets!\nSneak to the portal. Stay out of the light!', 6);
  }

  // Noe bråker. Vaktene i nærheten går dit og ser etter.
  noise(at, far = EARS) { if (!this.alarm) for (const g of this.guards) if (g.up && Math.hypot(g.x - at.x, g.z - at.z) < far) g.hear(at); }

  // Har du sverdet med, virker det på vaktene her også. Bazookaen går foran.
  armed(delta, hands, camera) {
    const { game, gun, throwing } = this;
    if (!gun.spent && this.stage === 'sjø') {
      const what = gun.carry(delta, hands, camera, throwing.clicked && !throwing.holding);
      if (what === 'tatt') { game.sound.once('metall'); game.shudder(0.8, 140); game.say(game.inVR ? 'A bazooka!\nAim and pull the trigger.' : 'A bazooka!\nAim and click to fire.', 4); }
      if (gun.owned) {
        throwing.busy = game.inVR ? 'R' : null;
        if (!throwing.holding) throwing.clicked = false;
        if (game.sword) game.sword.root.visible = false;
        return;
      }
    }
    if (game.sword?.owned && beat(game, game.sword, this.guards)) this.aims();
  }

  // Skjermen er mørk, eller noe annet tar over bildet.
  sheathe() {
    this.gun.sheathe();
    this.eye.mesh.visible = false;
    if (this.back && this.game.trip?.moved) this.restart();
  }

  aims() { this.throwing.targets = this.guards.filter((g) => g.up); }

  get lines() {
    if (this.stage !== 'snik') return this.gun.owned ? ['Shoot the', 'monster'] : ['Find the', 'bazooka'];
    return this.alarm ? ['They saw', 'you! RUN'] : ['Sneak to', 'the portal'];
  }

  get mood() {
    if (this.stage === 'sjø') return { tension: this.kraken.root.visible ? 1 : 0.5, hunted: this.kraken.root.visible };
    return { tension: this.alarm ? 1 : 0.35 + 0.6 * this.level, hunted: this.alarm };
  }

  update(delta) {
    const { game, throwing } = this;
    const { head } = game;
    this.time += delta;
    this.bolts.update(delta, { every: 14, strong: 0.26, at: head, ahead: 0 });
    this.sea(delta);
    this.gun.fly(delta);
    if (this.say) { this.say -= delta; if (this.say <= 0) { this.say = 0; if (!this.gun.owned) game.say('Grab the bazooka!', 3); } }
    if (this.stage === 'synker' && this.time > 5) this.sneak();
    if (this.stage === 'sjø' && head.z < BEACH - 1) this.sneak(); // du løp fra den
    if (this.stage === 'synker' && head.z < BEACH - 1) this.sneak();
    this.watch(delta, head);
    throwing.update(delta);
  }

  watch(delta, head) {
    const { game, throwing } = this;
    const quiet = this.stage !== 'snik';
    const blind = Boolean(game.skills?.active('usynlig'));
    const nowhere = { x: 0, y: 0, z: 999 }; // ingen ser deg mens du slåss på stranden
    const you = quiet || blind ? nowhere : head;
    let much = 0;
    for (const l of this.lamps) much = Math.max(much, l.update(delta, you, { bane: this.bane, hidden: this.hidden, alarm: this.alarm && !blind }));
    for (const g of this.guards) {
      if (g.update(delta, this.alarm ? head : you, { alarm: this.alarm }) === 'tatt') {
        if (game.skills?.use?.('sjokk')) { g.hit({ x: g.x - head.x, z: g.z - head.z }); game.say('Your shock saved you!', 2.5); continue; }
        this.taken('They got you.\nTry again!');
        return;
      }
      much = Math.max(much, g.strength ?? 0);
    }
    if (throwing.targets.some((g) => !g.up)) {
      this.aims();
      const left = throwing.targets.length;
      if (!left) { this.calm(); game.say('All guards are down!\nThe portal is yours.', 4); } else if (!this.alarm) game.say('Bonk! Nobody noticed.', 2);
    }
    if (quiet) { this.level = 0; this.eye.update(delta, 0, false); return; }

    // Piggtråden rasler når du kommer borti den.
    this.wire = Math.max(0, this.wire - delta);
    if (!this.wire && head.y - ground.at(head.x, head.z) < 1.6) for (const f of FENCES) {
      if (Math.abs(head.z - f.z) > 0.42 || f.gaps.some(([a, b]) => head.x > a && head.x < b)) continue;
      this.wire = 2.6;
      game.sound.from('piggtraad', [head.x, ground.at(head.x, f.z) + 0.7, f.z], { level: 1.8, reach: 3 });
      game.shudder(0.6, 160);
      this.noise({ x: head.x, z: f.z }, 12);
      if (!this.stung) { this.stung = true; game.say('Barbed wire! They heard that.\nFind the gap.', 3.5); }
    }

    if (!this.alarm) {
      const before = this.level;
      this.level = clamp(this.level + (much ? much * SEEN * 0.75 : -0.45) * delta, 0, 1);
      if (before < 0.12 && this.level >= 0.12) { game.sound.once('ping'); game.shudder(0.35, 80); if (!this.spotted) { this.spotted = true; game.say('The eye fills up when they see you.\nHide in the tall grass!', 4); } }
      if (this.level >= 1) this.raise();
    }
    this.eye.update(delta, this.level, this.alarm);
    if (!this.told && this.time > 14 && !this.alarm) { this.told = true; game.say(game.inVR ? 'Throw a coconut to lure them,\nor hit one to knock it out.' : 'Click to pick up a coconut.\nClick again to throw it!', 5); }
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
    game.say('They saw you! RUN!', 3);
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
    this.game.say(why, 4);
    this.wire = 1;
    for (const g of this.guards) if (g.up) g.reset();
    for (const l of this.lamps) l.reset();
    this.aims();
    if (this.stage !== 'sjø') return;
    this.gun.clear();
    this.ring.visible = this.glob.visible = false;
    Object.assign(this.beast, { health: ROCKETS, burns: 0, acid: null, wait: 4, dive: 0 });
  }

  // Banen begynner på nytt, for eksempel etter et fall.
  reset() {
    this.throwing.drop();
    this.back = '';
    this.restart();
    if (this.stage === 'snik') this.game.unlock();
  }

  leave() {
    const { game } = this;
    this.gone = true;
    this.calm();
    this.gun.clear();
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

