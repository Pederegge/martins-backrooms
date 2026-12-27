// Vennene dine. Den første slipper du ut av buret på øya, resten finner du i kopiverdenen, og i arenaen må du passe på alle: monstrene går etter dem også.
// Den som blir tatt, hentes opp i en stråle og er borte. De som er igjen, klatrer opp på jageren og blir med hjem.
import * as THREE from 'three';
import { CELL } from './bane.js';
import * as look from './flater.js';
import { FRIENDS, Mate } from './apeliv.js';
import { loadApes } from './ape.js';
import { Cuddle } from './kos.js';
import { LIVES } from './lett.js';
import { keepsake } from './pynt.js';
import { Hunter } from '../monstre/jeger.js';
import { gap } from './smaatt.js';

const HEALTH = 2;            // så mange slag tåler de
const FIRST = 7;             // sekunder ut i en bølge før noen går etter dem
const PAUSE = [9, 14];       // og så lenge er det mellom hver gang
const REACH = 13;            // så langt unna kan den som velges være, i meter
const RUNS = 3.2;            // så lenge løper den som blir jaget, før den gjemmer hodet i armene
const PATIENCE = 16;         // får ikke monsteret tak i den på så lenge, gir det opp
const SCARY = 3.4;           // kommer et monster nærmere enn dette, flytter de seg
const [BEAMED, TORN] = [2.2, 4.4]; // sekunder i strålen, i fella og når en av dem blir tatt i kampen
const HUSH = 4.5;             // så lenge stopper alt opp når det skjer
const [NEAR, STUNS] = [2.6, 2]; // når et monster er så nær deg, brøler Bo det i senk så mange sekunder
const [BEHIND, WARNS] = [7, 9]; // så langt bak deg hører Pip et monster, og sekunder mellom hver gang den sier fra
const SEATS = [[0.75, 0.6], [-0.75, 0.2], [0.3, -1.5], [-0.3, -2.3]]; // der de sitter på jageren, til siden og framover, i meter
const LEAP = 0.7;
const [BESIDE, BEHIND_YOU] = [1.6, 0.1]; // nærmere enn dette tegnes de alltid. Ellers må de være foran deg, og det er cosinus til vinkelen
const DOWN = 2.2;             // så lenge ligger den som ble slått over ende
const [ROOM, CALM] = [2.2, 1.6]; // så langt unna deg holder de seg når det er fare, så du kan svinge sverdet og rygge, og ellers

const V = (...a) => new THREE.Vector3(...a);
const down = V(0, -1, 0);

// En stråle ovenfra som tar med seg det den treffer.
export class Beam {
  constructor(group, radius = 0.75) {
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.7, radius, 9, 20, 1, true).translate(0, 4.5, 0), new THREE.ShaderMaterial({
      uniforms: { ...look.shared, uOn: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-v.xyz); gl_Position = projectionMatrix * v; }',
      fragmentShader: /* glsl */`
        uniform float uTime, uOn; varying vec2 vUv; varying vec3 vN, vV;
        void main() {
          float thin = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
          float rise = smoothstep(0.7, 1.0, fract(vUv.y * 7.0 - uTime * 1.4));
          gl_FragColor = vec4(vec3(0.3, 1.0, 0.75) * thin * (0.22 + 0.25 * rise) * (1.0 - 0.6 * vUv.y) * uOn, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    group.add(this.mesh);
  }

  set(on, x = 0, y = 0, z = 0) {
    this.mesh.visible = on > 0;
    this.mesh.material.uniforms.uOn.value = on;
    if (on) this.mesh.position.set(x, y, z);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

export class Friends {
  // spots er der de sitter når du kommer, som [x, z] i meter for hver id, eller null når de er rundt deg. ids er hvem av dem som er med.
  // ways er veien rundt murene på kart som ikke har ruter, light lyset på dem, og perches stammene de kan klatre i.
  // thrown betyr at de kastes ned fra lufta.
  constructor(quest, spots, { home, ids = FRIENDS.map((f) => f.id), ways = null, light = null, perches = null, thrown = false }) {
    this.quest = quest;
    this.game = quest.game;
    this.mates = [];
    this.wait = FIRST;
    this.clock = 0;
    this.ids = ids;           // de som er igjen
    this.lost = [];           // det som ligger igjen etter de andre
    this.helped = new Set();  // hvem som har hjulpet deg i denne bølgen
    this.warn = 3;
    this.cuddle = new Cuddle(quest.game, quest.claps);
    const { game } = this;
    const { bane } = quest;
    Object.assign(this, { ways, light });
    this.refresh();
    this.place = {
      home, pals: [],
      ground: (x, z) => bane.groundAt?.(x, z) ?? 0,
      free: (x, z) => this.free(x, z),
      perches: perches ?? (game.world.arena?.bowls ?? []).map(({ x, z }) => ({ x, z, r: 0.33, top: 2.2 })),
      route: (mate, goal) => this.route(mate, goal),
      threat: (x, z) => (quest.fight ? Math.min(99, ...game.monsters.filter((m) => m.root.visible && m.sunk < 0.5 && m.tip === null && m.away <= 0).map((m) => Math.hypot(m.hunter.x - x, m.hunter.z - z))) : 99),
      sad: () => Boolean(this.grief) || this.hush > 0,
    };
    this.beam = new Beam(quest.group);
    game.sound.prepare?.('sjimp-klynk2', 'sjimp-glad', 'sjimp-rop', 'sjimp-skrik', 'sjimp-skrik2', 'straale', 'loft');
    loadApes().then((file) => {
      if (this.gone) return;
      this.file = file;
      for (const id of this.ids) if (!spots || spots[id]) this.add(id, ...(spots?.[id] ?? [home.x, home.z]));
      if (!spots) this.gather(home);
      if (thrown) for (const [i, mate] of this.mates.entries()) mate.drop = { high: 9 + 2.5 * i, speed: 0 };
      game.cold = true;
    }).catch((error) => { console.error(error); game.onTrouble?.(error); });
  }

  add(id, x, z, heading = Math.atan2(this.game.head.x - x, this.game.head.z - z)) {
    const mate = new Mate(this.file, this.light ?? this.game.figureLight, this.group, this.place, { x, z, who: FRIENDS[id], sound: this.game.sound, heading });
    Object.assign(mate, { id, health: HEALTH, hunter: null });
    if (this.quest.fight) mate.chimp.figure.uniforms.uAura.value.set(0.012, 0.03, 0.05); // litt lys rundt dem, så du finner dem i mørket
    this.mates.push(mate);
    return mate;
  }

  // En til er blitt med. Den står der du fant den.
  join(id, { x, z, heading }) {
    this.ids = [...this.ids, id];
    return this.add(id, x, z, heading);
  }

  // Må gjøres når en dør har åpnet seg, for veien huskes.
  refresh() { this.guide = this.ways ? null : new Hunter(this.quest.bane); }

  // Du er flyttet, og de er med. De som er nærmere enn beyond, blir der de er.
  // De står ved siden av deg og bak, så du ser hvor du er.
  gather({ x, z }, beyond = 0) {
    const { forward } = this.game;
    const back = Math.atan2(-forward.x, -forward.z);
    for (const [i, mate] of this.mates.entries()) {
      if (gap(mate, { x, z }) < beyond) continue;
      mate.leave();
      for (let k = 0; k < 40; k++) {
        const [a, r] = [back + (i % 2 ? 1 : -1) * (1 + 0.7 * (i >> 1) + 0.25 * (k % 7)), 1.5 + 0.1 * k];
        const at = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r };
        if (!this.free(at.x, at.z)) continue;
        Object.assign(mate.chimp, at, { ground: this.place.ground(at.x, at.z) });
        break;
      }
    }
  }

  get group() { return this.quest.group; }

  // De det fortsatt går an å redde.
  get left() { return this.mates.filter((m) => m.taken === undefined); }

  free(x, z) {
    const { bane } = this.quest;
    if (!bane.isInside(x, z)) return false;
    if (this.ways) return bane.clearAt(x, z, 0.3) && !bane.trunks.some((t) => gap(t, { x, z }) < t.r + 0.12);
    const [cx, cy] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    if (this.guide.shut(cx, cy) || bane.waterAt(cx, cy) > 1 || bane.furniture?.touches(x, 0.1, z, 0.22)) return false;
    for (const [dx, dz] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) if (!bane.isInside(x + dx, z + dz) || bane.wallsBetween(x, z, x + dx, z + dz)) return false;
    return !this.place.perches.some((p) => gap(p, { x, z }) < p.r + 0.12);
  }

  // Veien rundt vegger og ild. Den regnes ut et par ganger i sekundet, for det er mange som skal gå.
  route(mate, goal) {
    const way = mate.way ??= {};
    if (way.until > this.clock && gap(way.goal, goal) < 0.6 && gap(way.to, mate) > 0.15) return way.to;
    if (this.ways) {
      way.field = this.ways.to(goal.x, goal.z, way.field);
      Object.assign(way, { until: this.clock + 0.3, goal: { x: goal.x, z: goal.z }, to: this.ways.next(mate, goal, way.field) });
      return way.to;
    }
    Object.assign(this.guide, { x: mate.x, z: mate.z });
    Object.assign(way, { until: this.clock + 0.3, goal: { x: goal.x, z: goal.z }, to: this.guide.next(goal) ?? goal });
    return way.to;
  }

  update(delta) {
    const { game } = this;
    if (!this.mates.length) return;
    this.clock += delta;
    const fighting = this.quest.fight?.state === 'slag';
    if (this.hush > 0) this.hush -= delta;
    const { forward } = game;
    const foes = fighting || this.scares?.().some((s) => gap(s, game.head) < 9);
    this.place.sight = foes && Math.hypot(forward.x, forward.z) > 0.2 ? { way: Math.atan2(forward.x, forward.z) } : null;
    this.place.yields = !this.caged && !this.ride && !this.gate;
    this.place.room = foes ? ROOM : CALM;
    if (fighting) { this.grief = null; this.hunt(delta); this.help(delta); }
    else {
      this.wait = FIRST;
      this.calm();
      if (!this.caged && !this.netted && !this.ride && !this.grief && !['konsoll', 'hack'].includes(this.quest.fight?.state) && !this.scares?.().some((s) => gap(s, game.head) < 9)) this.cuddle.update(delta, this.left);
    }
    for (const mate of [...this.mates]) {
      if (mate.taken !== undefined) { this.lift(delta, mate); continue; }
      if (mate.drop) { this.plummet(delta, mate); continue; }
      if (this.ride && this.settle(delta, mate)) continue;
      mate.update(delta, game.head, this.wish(mate, fighting));
      mate.chimp.root.visible = this.seen(mate);
    }
  }

  // Den som er langt unna eller bak deg, tegnes ikke. Ser du rett opp eller ned, tegnes alle.
  seen(mate) {
    const { head, forward } = this.game;
    const far = gap(mate, head);
    const flat = Math.hypot(forward.x, forward.z);
    if (far > 30) return false;
    return far < BESIDE || flat < 0.6 || ((mate.x - head.x) * forward.x + (mate.z - head.z) * forward.z) / (far * flat) > BEHIND_YOU;
  }

  // Hva vil den nå?
  wish(mate, fighting) {
    const { game } = this;
    if (this.netted) return { x: mate.x, z: mate.z, act: 'cower' }; // garnet i arenaen, se ofring.js
    if (this.caged) return { x: this.place.home.x, z: this.place.home.z, close: 0.5 };
    if (this.ride) return { x: this.ride.x + 1.9 * Math.sign(SEATS[mate.id][0]), z: this.ride.z + SEATS[mate.id][1], close: 0.4, speed: 3 };
    if (mate.act?.name === 'knocked') return { x: mate.x, z: mate.z, act: 'knocked' };
    if (this.hush > 0 && this.torn && !mate.hunter) return { x: mate.x, z: mate.z, act: 'reach', more: { to: this.torn } };
    if (mate.hunter && mate.chased > RUNS) return { x: mate.x, z: mate.z, act: 'cower' };
    if (this.post) return { close: 0.3, ...this.post(mate) };
    const near = fighting ? game.monsters.filter((m) => m.root.visible && m.sunk < 0.5 && m.away <= 0 && !m.prey).sort((a, b) => gap(a.hunter, mate) - gap(b.hunter, mate))[0] : null;
    const threat = mate.hunter ?? (near && gap(near.hunter, mate) < SCARY ? near : null);
    if (threat) return this.away(mate, threat.hunter);
    const danger = this.scares?.().filter((s) => gap(s, mate) < SCARY).sort((a, b) => gap(a, mate) - gap(b, mate))[0];
    if (danger) return this.away(mate, danger);
    // I kampen holder de seg i nærheten av deg. Ellers gjør de som de vil, og kommer etter når du går langt.
    if (fighting) return { x: game.head.x, z: game.head.z, close: 4.5 };
    if (this.grief) {
      // De som er igjen, samler seg rundt det som ligger der.
      this.grief.way ??= Math.atan2(this.grief.x - game.head.x, this.grief.z - game.head.z); // bort fra deg, så du ser det også
      const a = this.grief.way + 1.2 * (this.left.indexOf(mate) - (this.left.length - 1) / 2);
      return { x: this.grief.x + 0.62 * Math.sin(a), z: this.grief.z + 0.62 * Math.cos(a), close: 0.15, speed: 2, act: 'mourn', more: { at: this.grief } };
    }
    Object.assign(this.place.home, this.stay ?? { x: game.head.x, z: game.head.z });
    return gap(mate, this.place.home) > this.place.home.r + 3 || mate.coming ? { ...this.place.home, close: this.place.home.r * 0.6 } : null;
  }

  // Et sted lenger unna det som kommer. Det velges på nytt når den er framme.
  away(mate, from) {
    if (mate.flight && gap(mate.flight, mate) > 0.7 && gap(mate.flight, from) > 3) return { ...mate.flight, close: 0.4 };
    let best = null;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI;
      for (const far of [4, 2]) {
        const at = { x: mate.x + Math.sin(a) * far, z: mate.z + Math.cos(a) * far };
        if (!this.free(at.x, at.z)) continue;
        const good = gap(at, from) - 0.35 * gap(at, this.game.head);
        if (!best || good > best.good) best = { ...at, good };
      }
    }
    mate.flight = best ?? { x: mate.x, z: mate.z };
    return { ...mate.flight, close: 0.4 };
  }

  // Velger et monster som går etter en av dem, og slipper det når du treffer det.
  hunt(delta) {
    const { game } = this;
    this.wait -= delta;
    let busy = 0;
    for (const m of game.monsters) {
      if (!m.prey) continue;
      const { mate } = m.prey;
      mate.chased += delta;
      const struck = m.hunter.stun > 0 && !m.frozen;
      if (mate.taken !== undefined || struck || m.sunk > 0.5 || m.away > 0 || !m.root.visible || mate.chased > PATIENCE) {
        this.release(m);
        if (struck && mate.taken === undefined && !(this.hush > 0)) mate.begin('hop');
        continue;
      }
      busy++;
      m.prey.at.x = mate.x;
      m.prey.at.z = mate.z;
      m.prey.eye.set(mate.x, mate.chimp.ground + 0.62 * mate.size, mate.z);
    }
    const { left } = this;
    if (this.netted || this.wait > 0 || this.quest.fight?.last || busy >= (this.quest.fight.wave > 4 ? 2 : 1) || !left.length) return;
    const free = left.filter((f) => !f.hunter && !f.aloft);
    const able = game.monsters.filter((m) => m.root.visible && m.sunk === 0 && m.away <= 0 && !m.prey && !m.attack && !m.kind.shoots && !m.kind.spits && m.hunter.stun <= 0 && m.hunter.state === 'jager');
    const pairs = able.flatMap((m) => free.map((f) => [gap(m.hunter, f), m, f])).sort((a, b) => a[0] - b[0]);
    if (!pairs.length || pairs[0][0] > REACH) return;
    const [, m, mate] = pairs[0];
    this.wait = PAUSE[0] + Math.random() * (PAUSE[1] - PAUSE[0]);
    mate.hunter = m;
    mate.chased = 0;
    m.prey = { mate, at: { x: mate.x, z: mate.z, running: true, hidden: false, sheltered: false, lifted: false }, eye: V(mate.x, 0.6, mate.z), hit: () => this.hurt(mate, m) };
    m.hunter.ring = null;
    mate.cry('sjimp-skrik', 1.6);
    if (!this.told) { this.told = true; game.say('Protect your friends!', 4); }
  }

  // Hver av dem hjelper deg på sin måte. Blir de borte, er hjelpen også borte.
  help(delta) {
    const { game } = this;
    const { head, forward } = game;
    if (this.netted) return;
    const ready = (id) => this.left.find((m) => m.id === id && !m.hunter);
    const close = game.monsters.filter((m) => m.root.visible && m.sunk === 0 && m.away <= 0 && !m.prey && m.hunter.stun <= 0);
    // Bo brøler til det som er helt inntil deg. Bossen bryr seg ikke.
    const bo = !this.helped.has(0) && ready(0);
    const rude = bo && close.find((m) => gap(m.hunter, head) < NEAR && m.kind.health <= 3);
    if (rude) {
      this.helped.add(0);
      rude.hunter.stun = STUNS;
      rude.shaking = true;
      bo.begin('beat', { length: 2 });
      game.sound.from('sjimp-rop', [bo.x, bo.chimp.ground + 0.7, bo.z], { level: 1.5, rate: 0.8, reach: 8 });
      game.say('Bo helps you!', 2);
    }
    // Pip hører det som kommer bakfra.
    this.warn -= delta;
    const pip = this.warn < 0 && ready(2);
    const sneaks = pip && close.find((m) => { const [dx, dz] = [m.hunter.x - head.x, m.hunter.z - head.z]; const far = Math.hypot(dx, dz); return far < BEHIND && far > 2 && (dx * forward.x + dz * forward.z) / far < -0.35; });
    if (sneaks) {
      this.warn = WARNS;
      pip.begin('reach', { length: 1.2, said: true, to: V(sneaks.hunter.x, 0.8, sneaks.hunter.z) });
      game.sound.from('sjimp-skrik', [sneaks.hunter.x, 1, sneaks.hunter.z], { level: 1.5, rate: 1.25, reach: 6 }); // lyden kommer derfra faren er
    }
    // Kiki lokker monsteret etter seg når en venn ikke kommer unna.
    const kiki = !this.helped.has(1) && ready(1);
    const hunted = kiki && game.monsters.find((m) => m.prey && m.prey.mate.chased > RUNS && m.prey.mate !== kiki && gap(m.hunter, kiki) < 9);
    if (hunted) {
      this.helped.add(1);
      const { prey } = hunted;
      prey.mate.hunter = prey.mate.flight = null;
      Object.assign(kiki, { hunter: hunted, chased: 0, flight: null });
      prey.mate = kiki;
      prey.hit = () => this.hurt(kiki, hunted);
      kiki.cry('sjimp-glad', 2);
      game.say(`${FRIENDS[1].name} lures it away!`, 2);
    }
  }

  release(m) {
    const { mate } = m.prey;
    mate.hunter = mate.flight = null;
    m.prey = null;
    this.game.crowd.stop(m);
    m.rest = Math.max(m.rest ?? 0, 1.5);
  }

  // Ingen er etter dem nå.
  calm() { for (const m of this.game.monsters ?? []) if (m.prey) this.release(m); }

  hurt(mate, m) {
    const { game } = this;
    mate.health--;
    this.release(m);
    game.spark?.(V(mate.x, mate.chimp.ground + 0.5, mate.z), 18);
    mate.cry('sjimp-skrik2', 1.8);
    game.world.arena?.react('stor');
    if (mate.health > 0) { mate.begin('knocked', { length: DOWN }); game.say(`${mate.who.name} is hurt!`, 2.5); return; }
    this.lose(mate);
  }

  // Romvesenene henter den. Alt stopper opp så lenge, også monstrene, og det den hadde på seg, blir liggende.
  lose(mate) {
    const { game } = this;
    mate.leave();
    mate.taken = 0;
    mate.torn = true;
    this.hush = HUSH;
    this.torn = V(mate.x, mate.chimp.ground + 1, mate.z);
    this.calm();
    for (const m of game.monsters) if (m.root.visible && m.sunk === 0) m.hunter.stun = Math.max(m.hunter.stun, HUSH - 0.5);
    game.sound.listen?.(HUSH + 1.5);
    game.sound.from('sjimp-skrik2', [mate.x, 1, mate.z], { level: 2, rate: 0.9 * mate.rate, reach: 9 });
    const [x, z] = [mate.x, mate.z];
    const thing = { x, y: this.place.ground(x, z), z, id: mate.id, mesh: keepsake(mate.who.wears, 0.55), fresh: true };
    thing.mesh.position.set(x, thing.y, z);
    thing.mesh.visible = false; // den faller av litt opp i strålen
    this.group.add(thing.mesh);
    this.lost.push(thing);
    mate.thing = thing;
    this.ids = this.ids.filter((id) => id !== mate.id);
    game.sound.from('straale', [mate.x, 1.5, mate.z], { level: 1.4, reach: 8 });
    game.sound.from('loft', [mate.x, 1.5, mate.z], { level: 1.2, reach: 8 });
    game.say(`They took ${mate.who.name}.${this.ids.length ? '' : '\nYou are alone.'}`, 5);
  }

  lift(delta, mate) {
    const t = mate.taken += delta;
    if (t < 0) { mate.chimp.update(delta, this.game.head, { look: this.game.head, mood: 'horror' }); return; } // den venter på tur
    const { chimp } = mate;
    if (mate.torn) { this.tear(delta, mate, t); return; }
    chimp.ground += delta * (0.4 + 3 * t);
    chimp.heading += delta * 2;
    chimp.root.scale.setScalar(mate.size * Math.max(0.01, 1 - THREE.MathUtils.smoothstep(t, 1.2, BEAMED)));
    chimp.update(delta, this.game.head, { hands: { L: mate.at(0.3, 1.0 + 0.1 * Math.sin(t * 17), 0.15), R: mate.at(-0.3, 1.0 - 0.1 * Math.sin(t * 17), 0.15) }, mood: 'horror' });
    this.beam.set((this.soft ?? 1) * Math.min(1, t * 4) * Math.min(1, (BEAMED + 0.5 - t) * 2), chimp.x, this.place.ground(chimp.x, chimp.z), chimp.z);
    if (t < BEAMED + 0.5) return;
    this.remove(mate);
  }

  // Den løftes sakte, ser på deg og strekker ut hånda. Det den hadde på seg, faller ned igjen.
  tear(delta, mate, t) {
    const { chimp, thing } = mate;
    const { head } = this.game;
    chimp.ground += delta * (0.1 + 1.5 * Math.max(0, t - 1.6) ** 1.5);
    mate.turn(delta, head.x, head.z, 4);
    const out = THREE.MathUtils.smoothstep(t, 0.4, 1.4);
    chimp.root.scale.setScalar(mate.size * Math.max(0.01, 1 - THREE.MathUtils.smoothstep(t, 3.4, TORN)));
    const far = gap(mate, head) || 1;
    const long = Math.min(0.6, Math.max(0.1, far - 0.7)); // hånda stopper før den er i ansiktet ditt
    chimp.update(delta, head, { look: head, mood: t < 1 ? 'horror' : 'sad', hands: {
      L: mate.at(0.2, 0.5, 0.2).lerp(V(chimp.x + ((head.x - chimp.x) / far) * long, chimp.ground + 0.62 * mate.size, chimp.z + ((head.z - chimp.z) / far) * long), out),
      R: mate.at(-0.26, 0.9 + 0.05 * Math.sin(t * 9), 0.12),
    } });
    this.torn?.set(chimp.x, chimp.ground + 0.7, chimp.z);
    if (t > 1.7) {
      thing.fall ??= chimp.ground + 0.6 - thing.y;
      if (!thing.mesh.visible) { thing.mesh.visible = true; if (chimp.worn) chimp.worn.visible = false; }
      const drop = Math.max(0, thing.fall - 1.6 * (t - 1.7) ** 2);
      thing.mesh.position.y = thing.y + drop;
      if (drop) thing.mesh.rotation.y += delta * 2;
    }
    this.beam.set(Math.min(1, t * 3) * Math.min(1, (TORN + 0.6 - t) * 1.6), chimp.x, this.place.ground(chimp.x, chimp.z), chimp.z);
    if (t < TORN + 0.6) return;
    this.torn = null;
    this.remove(mate);
  }

  remove(mate) {
    this.beam.set(0);
    this.mates.splice(this.mates.indexOf(mate), 1);
    mate.dispose();
  }

  // Du klarte en bølge. De som ble slått, kommer seg.
  // Ble en av dem tatt, er det ingen som jubler. Og Pip finner et liv til deg når du trenger det, én gang i hver kamp.
  rest() {
    const { quest } = this;
    this.helped.clear();
    this.grief = this.lost.find((l) => l.fresh) ?? null;
    for (const l of this.lost) l.fresh = false;
    for (const mate of this.left) { mate.health = HEALTH; if (!mate.aloft && !this.grief) mate.begin('hop'); }
    const pip = this.left.find((m) => m.id === 2);
    if (!pip || this.gave || quest.lives >= LIVES) return;
    this.gave = true;
    const { x, z } = pip.chimp.spot(0, 0, 0.5);
    quest.addItem('liv', V(...(this.free(x, z) ? [x, this.place.ground(x, z) + 0.55, z] : [pip.x, this.place.ground(pip.x, pip.z) + 0.55, pip.z])));
    this.game.say(`${pip.who.name} found you a life!`, 3.5);
  }

  // Alle sammen er i strålen, også du.
  // Tar gap sekunder fra den ene til den neste, ellers går det nesten på likt.
  snatch(wait = 0) { this.soft = wait ? 0.55 : 1; for (const [i, mate] of this.left.entries()) { mate.leave(); mate.taken = wait ? -wait * i : 0.3 * mate.id; } }

  // De kastes ned i arenaen sammen med deg, og ruller når de lander.
  plummet(delta, mate) {
    const { chimp, drop } = mate;
    const floor = this.place.ground(chimp.x, chimp.z);
    drop.speed += 9.8 * delta;
    drop.high = Math.max(0, drop.high - drop.speed * delta);
    chimp.ground = floor + drop.high;
    const flap = 0.25 * Math.sin(this.clock * 19 + mate.id);
    chimp.update(delta, this.game.head, { hands: { L: mate.at(0.35, 1.0 + flap, 0.1), R: mate.at(-0.35, 1.0 - flap, 0.1) }, mood: 'horror' });
    if (drop.high) return;
    mate.drop = null;
    this.game.sound.from(`kroppsfall-${2 + mate.id % 2}`, [chimp.x, 0.3, chimp.z], { level: 1, rate: mate.rate, reach: 6 });
    mate.begin('tumble');
  }

  // Jageren er klar. pod er figuren de skal klatre opp på.
  aboard(pod) {
    this.ride = { x: pod.position.x, z: pod.position.z, pod };
    pod.updateMatrixWorld(true);
    for (const mate of this.left) {
      if (mate.aloft) mate.leave();
      const [x, z] = [pod.position.x + SEATS[mate.id][0], pod.position.z + SEATS[mate.id][1]];
      const [hit] = new THREE.Raycaster(V(x, 6, z), down, 0, 6).intersectObject(pod, true).filter((h) => h.object.material?.visible !== false);
      mate.seat = V(x, hit?.point.y ?? 1.2, z);
    }
  }

  // Hopper opp på jageren og blir der. Svarer ja når den er i lufta eller sitter.
  settle(delta, mate) {
    const { chimp, seat } = mate;
    if (!seat) return false;
    if (!mate.jump && Math.hypot(this.ride.x + 1.9 * Math.sign(SEATS[mate.id][0]) - mate.x, this.ride.z + SEATS[mate.id][1] - mate.z) > 0.7) return false;
    mate.jump ??= { from: V(mate.x, chimp.ground, mate.z), time: 0 };
    const { jump } = mate;
    jump.time += delta;
    const t = Math.min(1, jump.time / LEAP);
    if (t < 1) {
      chimp.x = THREE.MathUtils.lerp(jump.from.x, seat.x, t);
      chimp.z = THREE.MathUtils.lerp(jump.from.z, seat.z, t);
      chimp.ground = THREE.MathUtils.lerp(jump.from.y, seat.y, t) + 0.5 * Math.sin(Math.PI * t);
      chimp.update(delta, this.game.head, { hands: { L: mate.at(0.25, 1.0, 0.2), R: mate.at(-0.25, 1.0, 0.2) }, mood: 'laugh' });
      return true;
    }
    // Der oppe sitter de, klør seg og roper på deg.
    mate.act ??= null;
    if (!mate.act) mate.choose(true);
    if (mate.act.name === 'tumble') mate.begin('beat');
    const { act } = mate;
    act.time += delta;
    const pose = mate[act.name](delta, act, this.game.head);
    chimp.ground = seat.y + (act.high ?? 0);
    if (act.time > act.length) mate.leave();
    chimp.update(delta, this.game.head, { mood: mate.face(), ...pose });
    return true;
  }

  dispose() {
    this.gone = true;
    this.calm();
    for (const mate of [...this.mates]) mate.dispose();
    this.mates.length = 0;
    this.beam.dispose();
    for (const { mesh } of this.lost) { mesh.removeFromParent(); mesh.children[0].material.dispose(); }
  }
}
