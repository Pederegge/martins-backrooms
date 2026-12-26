// Vennene dine. Den første slipper du ut av buret på øya, resten finner du i kopiverdenen, og i arenaen må du passe på alle: monstrene går etter dem også.
// Den som blir tatt, hentes opp i en stråle og er borte. De som er igjen, klatrer opp på jageren og blir med hjem.
import * as THREE from 'three';
import { CELL } from './bane.js';
import * as look from './flater.js';
import { FRIENDS, Mate } from './apeliv.js';
import { loadApes } from './ape.js';
import { Hunter } from '../monstre/jeger.js';

const HEALTH = 2;            // så mange slag tåler de
const FIRST = 7;             // sekunder ut i en bølge før noen går etter dem
const PAUSE = [9, 14];       // og så lenge er det mellom hver gang
const REACH = 13;            // så langt unna kan den som velges være, i meter
const RUNS = 3.2;            // så lenge løper den som blir jaget, før den gjemmer hodet i armene
const PATIENCE = 16;         // får ikke monsteret tak i den på så lenge, gir det opp
const SCARY = 3.4;           // kommer et monster nærmere enn dette, flytter de seg
const BEAMED = 2.2;          // sekunder i strålen
const SEATS = [[0.75, 0.6], [-0.75, 0.2], [0.3, -1.5], [-0.3, -2.3]]; // der de sitter på jageren, til siden og framover, i meter
const LEAP = 0.7;
const LEAPS = 7;             // så nær porten må du være før de hopper gjennom

const V = (...a) => new THREE.Vector3(...a);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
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
  // spots er der de sitter når du kommer, som [x, z] i meter, eller null når de er rundt deg. ids er hvem av dem som er med.
  // ways er veien rundt murene på kart som ikke har ruter, light lyset på dem, og perches stammene de kan klatre i.
  constructor(quest, spots, { home, ids = FRIENDS.map((f) => f.id), ways = null, light = null, perches = null }) {
    this.quest = quest;
    this.game = quest.game;
    this.mates = [];
    this.wait = FIRST;
    this.clock = 0;
    this.ids = ids;           // de som er igjen
    const { game, group } = this;
    const { bane } = quest;
    Object.assign(this, { ways, light });
    this.refresh();
    this.place = {
      home, pals: [],
      ground: (x, z) => bane.groundAt?.(x, z) ?? 0,
      free: (x, z) => this.free(x, z),
      perches: perches ?? (game.world.arena?.bowls ?? []).map(({ x, z }) => ({ x, z, r: 0.33, top: 2.2 })),
      route: (mate, goal) => this.route(mate, goal),
    };
    this.beam = new Beam(quest.group);
    game.sound.prepare?.('sjimp-klynk2', 'sjimp-glad', 'sjimp-rop', 'sjimp-skrik', 'sjimp-skrik2', 'straale', 'loft');
    loadApes().then((file) => {
      if (this.gone) return;
      this.file = file;
      for (const id of this.ids) if (!spots || spots[id]) this.add(id, ...(spots?.[id] ?? [home.x, home.z]));
      if (!spots) this.gather(home);
      game.cold = true;
    }).catch((error) => { console.error(error); game.onTrouble?.(error); });
  }

  add(id, x, z, heading = Math.atan2(this.game.head.x - x, this.game.head.z - z)) {
    const mate = new Mate(this.file, this.light ?? this.game.figureLight, this.group, this.place, { x, z, size: FRIENDS[id].size, sound: this.game.sound, heading });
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
  gather({ x, z }, beyond = 0) {
    for (const [i, mate] of this.mates.entries()) {
      if (gap(mate, { x, z }) < beyond) continue;
      mate.leave();
      for (let k = 0; k < 16; k++) {
        const [a, r] = [i * 1.7 + k * 0.8, 1.4 + 0.1 * k];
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
    if (this.guide.shut(cx, cy) || bane.waterAt(cx, cy) > 1) return false;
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
    if (this.gate) this.pass();
    const fighting = this.quest.fight?.state === 'slag';
    if (fighting) this.hunt(delta);
    else { this.wait = FIRST; this.calm(); }
    for (const mate of [...this.mates]) {
      if (mate.taken !== undefined) { this.lift(delta, mate); continue; }
      if (this.ride && this.settle(delta, mate)) continue;
      mate.update(delta, game.head, this.wish(mate, fighting));
      const far = gap(mate, game.head);
      mate.chimp.root.visible = far < 30;
    }
  }

  // Hva vil den nå?
  wish(mate, fighting) {
    const { game } = this;
    if (this.caged) return { x: this.place.home.x, z: this.place.home.z, close: 0.5 };
    if (this.ride) return { x: this.ride.x + 1.9 * Math.sign(SEATS[mate.id][0]), z: this.ride.z + SEATS[mate.id][1], close: 0.4, speed: 3 };
    if (mate.hunter && mate.chased > RUNS) return { x: mate.x, z: mate.z, act: 'cower' };
    const near = fighting ? game.monsters.filter((m) => m.root.visible && m.sunk < 0.5 && m.away <= 0 && !m.prey).sort((a, b) => gap(a.hunter, mate) - gap(b.hunter, mate))[0] : null;
    const threat = mate.hunter ?? (near && gap(near.hunter, mate) < SCARY ? near : null);
    if (threat) return this.away(mate, threat.hunter);
    const danger = this.scares?.().filter((s) => gap(s, mate) < SCARY).sort((a, b) => gap(a, mate) - gap(b, mate))[0];
    if (danger) return this.away(mate, danger);
    // I kampen holder de seg i nærheten av deg. Ellers gjør de som de vil, og kommer etter når du går langt.
    if (fighting) return { x: game.head.x, z: game.head.z, close: 4.5 };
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
        if (struck && mate.taken === undefined) mate.begin('hop');
        continue;
      }
      busy++;
      m.prey.at.x = mate.x;
      m.prey.at.z = mate.z;
      m.prey.eye.set(mate.x, mate.chimp.ground + 0.62 * mate.size, mate.z);
    }
    const { left } = this;
    if (this.wait > 0 || busy >= (this.quest.fight.wave > 4 ? 2 : 1) || !left.length) return;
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
    if (mate.health > 0) return;
    // Romvesenene henter den.
    mate.leave();
    mate.taken = 0;
    this.ids = this.ids.filter((id) => id !== mate.id);
    game.sound.from('straale', [mate.x, 1.5, mate.z], { level: 1.4, reach: 8 });
    game.sound.from('loft', [mate.x, 1.5, mate.z], { level: 1.2, reach: 8 });
    const n = this.ids.length;
    game.say(n ? `They took one!\n${n} left` : 'They took them all!', 4);
  }

  lift(delta, mate) {
    const t = mate.taken += delta;
    const { chimp } = mate;
    chimp.ground += delta * (0.4 + 3 * t);
    chimp.heading += delta * 2;
    chimp.root.scale.setScalar(mate.size * Math.max(0.01, 1 - THREE.MathUtils.smoothstep(t, 1.2, BEAMED)));
    chimp.update(delta, this.game.head, { hands: { L: mate.at(0.3, 1.0 + 0.1 * Math.sin(t * 17), 0.15), R: mate.at(-0.3, 1.0 - 0.1 * Math.sin(t * 17), 0.15) } });
    this.beam.set(Math.min(1, t * 4) * Math.min(1, (BEAMED + 0.5 - t) * 2), chimp.x, this.place.ground(chimp.x, chimp.z), chimp.z);
    if (t < BEAMED + 0.5) return;
    this.beam.set(0);
    this.mates.splice(this.mates.indexOf(mate), 1);
    mate.dispose();
  }

  // Du klarte en bølge. De som ble slått, kommer seg.
  rest() { for (const mate of this.left) { mate.health = HEALTH; if (!mate.aloft) mate.begin('hop'); } }

  // Ut porten: de løper dit og venter på deg, og hopper gjennom når du kommer.
  leave(gate) {
    this.stay = { x: gate.x, z: gate.z + (gate.z < this.game.head.z ? 1.6 : -1.6) };
    this.place.home.r = 0.8;
    this.gate = gate;
  }

  pass() {
    const { gate, game } = this;
    if (gap(game.head, gate) > LEAPS) return;
    for (const mate of [...this.left]) {
      if (gap(mate, gate) > 5 || (this.passed ?? -9) > this.clock - 0.35) continue;
      this.passed = this.clock;
      this.mates.splice(this.mates.indexOf(mate), 1);
      mate.dispose();
      game.sound.from('gjennom', [gate.x, 1.2, gate.z], { level: 0.7, rate: 1.3, reach: 5 });
    }
  }

  // Alle sammen er i strålen, også du.
  snatch() { for (const mate of this.left) { mate.leave(); mate.taken = 0.3 * mate.id; } }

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
      chimp.update(delta, this.game.head, { hands: { L: mate.at(0.25, 1.0, 0.2), R: mate.at(-0.25, 1.0, 0.2) } });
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
    chimp.update(delta, this.game.head, pose ?? {});
    return true;
  }

  dispose() {
    this.gone = true;
    this.calm();
    for (const mate of [...this.mates]) mate.dispose();
    this.mates.length = 0;
    this.beam.dispose();
  }
}
