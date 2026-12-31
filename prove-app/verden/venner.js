// Vennene dine. Den første slipper du ut av buret på øya, resten finner du i kopiverdenen, og i arenaen må du passe på alle: monstrene går etter dem også.
// Den som får for mange slag, blir liggende litt, og reiser seg igjen. Ingen av dem kan dø. Til slutt klatrer alle opp på jageren og blir med hjem.
import * as THREE from 'three';
import { CELL } from './bane.js';
import * as look from './flater.js';
import { FRIENDS } from './apeliv.js';
import { loadApes } from './ape.js';
import { Cuddle } from './kos.js';
import { LIVES } from './lett.js';
import { livesOf } from './nivaa.js';
import { Brawl, Buddy } from './vennekamp.js';
import { Hunter } from '../monstre/jeger.js';
import { between, gap } from './smaatt.js';

const HEALTH = 2;            // så mange slag tåler de
const FIRST = 5;             // sekunder ut i en bølge før noen går etter dem
const PAUSE = [5, 9];        // og så lenge er det mellom hver gang
const REACH = 13;            // så langt unna kan den som velges være, i meter
const SHAKEN = 0.35;         // et slag fra deg får monsteret til å slippe den det er etter. Et dytt fra en av de andre er ikke nok
const RUNS = 3.2;            // så lenge løper den som blir jaget, før den gjemmer hodet i armene
const PATIENCE = 16;         // får ikke monsteret tak i den på så lenge, gir det opp
const SCARY = 3.4;           // kommer et monster nærmere enn dette, flytter de seg
const BEAMED = 2.2;            // sekunder i strålen
// Bo og Kiki løper inn i monsteret som er nærmest deg. first er når det skjer første gang i en bølge, again pausen etterpå, og far hvor langt unna deg det kan være.
// Bo velter det, så det lyser i brystet og du kan gi det et hardt slag. Kiki sparker det vekk fra deg.
const RAMS = {
  0: { first: 6, again: [14, 18], far: 9, speed: 6.2, force: 1, shove: 1.9, stun: 2.2, opens: true },
  1: { first: 9, again: [15, 20], far: 9, speed: 6.6, force: 0.7, shove: 2.6, stun: 1.6 },
};
const RUSHES = 3.5;           // kommer de ikke fram på så lenge, gir de opp
// Pip hacker arenaen, og lynet slår ned i dem som er nærmest deg. types er hvor lenge den taster først.
const ZAP = { first: 12, again: [18, 24], far: 10, most: 3, types: 1.1, stun: 2.8, force: 0.5 };
const BOSSY = 0.4;            // en boss blir stående bare så stor del av tida
const [BEHIND, WARNS] = [7, 9]; // så langt bak deg hører Pip et monster, og sekunder mellom hver gang den sier fra
const SEATS = [[0.75, 0.6], [-0.75, 0.2], [0.3, -1.5], [-0.3, -2.3]]; // der de sitter på jageren, til siden og framover, i meter
const LEAP = 0.7;
const [BESIDE, BEHIND_YOU] = [1.6, 0.1]; // nærmere enn dette tegnes de alltid. Ellers må de være foran deg, og det er cosinus til vinkelen
const [DOWN, LIES] = [2.2, 16]; // så lenge ligger den som ble slått over ende, og den som fikk for mye
const [HELPS, LIFTS] = [1.6, 0.8]; // står du så nær den, er den oppe igjen etter så mange sekunder
const CALLS = 3.2;            // og så ofte roper den på deg imens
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
  // thrown betyr at de kastes ned fra lufta, og fights at de har våpen og slåss sammen med deg.
  constructor(quest, spots, { home, ids = FRIENDS.map((f) => f.id), ways = null, light = null, perches = null, thrown = false, fights = false }) {
    this.quest = quest;
    this.game = quest.game;
    this.mates = [];
    this.wait = FIRST;
    this.clock = 0;
    this.ids = ids;           // de som er igjen
    this.helped = new Set();  // Kiki har lokket et monster vekk i denne bølgen
    this.turns = {};          // sekunder til hver av dem hjelper deg igjen
    this.shown = new Set();   // det du har fått vite at de gjør
    this.warn = 3;
    this.waiting = [];        // fiender som skal gå etter en bestemt av dem, se next
    this.cuddle = new Cuddle(quest.game, quest.claps);
    const { game } = this;
    const { bane } = quest;
    this.brawl = fights ? new Brawl(this) : null;
    Object.assign(this, { ways, light });
    this.refresh();
    this.place = {
      home, pals: [],
      ground: (x, z) => bane.groundAt?.(x, z) ?? 0,
      free: (x, z) => this.free(x, z),
      perches: perches ?? (game.world.arena?.bowls ?? []).map(({ x, z }) => ({ x, z, r: 0.33, top: 2.2 })),
      route: (mate, goal) => this.route(mate, goal),
      threat: (x, z) => (quest.fight ? Math.min(99, ...game.monsters.filter((m) => m.root.visible && m.sunk < 0.5 && m.tip === null && m.away <= 0).map((m) => Math.hypot(m.hunter.x - x, m.hunter.z - z))) : 99),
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
    const mate = new Buddy(this.brawl, this.file, this.light ?? this.game.figureLight, this.group, this.place, { x, z, who: FRIENDS[id], sound: this.game.sound, heading });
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
    const { forward } = game;
    const foes = fighting || this.scares?.().some((s) => gap(s, game.head) < 9);
    this.place.sight = foes && Math.hypot(forward.x, forward.z) > 0.2 ? { way: Math.atan2(forward.x, forward.z) } : null;
    this.place.yields = !this.caged && !this.ride && !this.gate;
    this.place.room = foes ? ROOM : CALM;
    if (fighting) { this.hunt(delta); this.help(delta); }
    else {
      this.wait = FIRST;
      this.calm();
      // Ingen klemmer mens kampen er i gang, heller ikke mellom bølgene.
      if (!this.caged && !this.ride && (this.quest.fight?.state ?? 'ferdig') === 'ferdig' && !this.scares?.().some((s) => gap(s, game.head) < 9)) this.cuddle.update(delta, this.left);
    }
    for (const mate of [...this.mates]) {
      if (mate.taken !== undefined) { this.beamed(delta, mate); continue; }
      if (mate.drop) { this.plummet(delta, mate); continue; }
      if (mate.led) { mate.led(delta); continue; } // noen andre flytter på den, se oykapittel.js
      if (this.ride && this.settle(delta, mate)) continue;
      if (mate.floored) this.nurse(delta, mate);
      mate.armed = Boolean(this.brawl?.on) && !this.ride && !this.caged;
      mate.chimp.root.visible = this.seen(mate);
      mate.update(delta, game.head, this.wish(mate, fighting));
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
    if (this.caged) return { x: this.place.home.x, z: this.place.home.z, close: 0.5 };
    if (this.ride) return { x: this.ride.x + 1.9 * Math.sign(SEATS[mate.id][0]), z: this.ride.z + SEATS[mate.id][1], close: 0.4, speed: 3 };
    if (mate.task) return this.doing(mate);
    if (mate.act?.name === 'knocked') return { x: mate.x, z: mate.z, act: 'knocked' };
    const post = this.post?.(mate);
    if (post) return { close: 0.3, ...post };
    if (mate.armed) return this.brawl.wish(mate);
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
      const struck = m.hunter.stun > SHAKEN && !m.frozen;
      if (mate.taken !== undefined || struck || m.sunk > 0.5 || m.away > 0 || !m.root.visible || mate.chased > PATIENCE) {
        this.release(m);
        continue;
      }
      busy++;
      m.prey.at.x = mate.x;
      m.prey.at.z = mate.z;
      m.prey.eye.set(mate.x, mate.chimp.ground + 0.62 * mate.size, mate.z);
    }
    const { left } = this;
    for (const w of [...this.waiting]) {
      const mate = left.find((f) => f.id === w.id && !f.hunter && !f.floored);
      const go = mate && this.able().includes(w.m);
      if (go) this.chase(w.m, mate);
      if (go || (w.left -= delta) < 0) this.waiting.splice(this.waiting.indexOf(w), 1);
    }
    if (this.wait > 0 || this.quest.fight?.last || busy >= (this.quest.fight.wave > 1 ? 2 : 1) || !left.length) return;
    const free = left.filter((f) => !f.hunter && !f.aloft && !f.floored && !f.task);
    const pairs = this.able().flatMap((m) => free.map((f) => [gap(m.hunter, f), m, f])).sort((a, b) => a[0] - b[0]);
    if (!pairs.length || pairs[0][0] > REACH) return;
    const [, m, mate] = pairs[0];
    this.wait = PAUSE[0] + Math.random() * (PAUSE[1] - PAUSE[0]);
    this.chase(m, mate);
    if (!this.told) { this.told = true; game.say('Protect your friends!', 4); }
  }

  // m går etter den vennen som har dette nummeret, så snart begge er klare til det. Etter left sekunder er det glemt.
  next(m, id, left = 2) { this.waiting.push({ m, id, left }); }

  // De som kan gå etter en av vennene nå.
  able() { return this.game.monsters.filter((m) => m.root.visible && m.sunk === 0 && m.away <= 0 && !m.prey && !m.attack && !m.kind.shoots && !m.kind.spits && m.hunter.stun <= 0 && m.hunter.state === 'jager'); }

  // m går etter mate.
  chase(m, mate) {
    mate.hunter = m;
    mate.chased = 0;
    m.prey = { mate, at: { x: mate.x, z: mate.z, running: true, hidden: false, sheltered: false, lifted: false }, eye: V(mate.x, 0.6, mate.z), hit: () => this.hurt(mate, m) };
    m.hunter.ring = null;
    mate.cry('sjimp-skrik', 1.6);
  }

  // Hver av dem hjelper deg på sin måte, om og om igjen så lenge bølgen varer.
  help(delta) {
    const { game } = this;
    const { head, forward } = game;
    const ready = (id) => this.left.find((m) => m.id === id && !m.hunter && !m.floored && !m.task && !m.aloft && m.act?.name !== 'knocked');
    const close = game.monsters.filter((m) => m.root.visible && m.sunk === 0 && m.away <= 0 && !m.prey && m.hunter.stun <= 0);
    const near = (far) => close.filter((m) => m.tip === null && !(m.opened > 0) && gap(m.hunter, head) < far).sort((a, b) => gap(a.hunter, head) - gap(b.hunter, head));
    // Bo og Kiki løper inn i det som er nærmest deg.
    for (const [id, how] of Object.entries(RAMS)) {
      if (!this.ids.includes(Number(id))) continue;
      const left = this.turns[id] = (this.turns[id] ?? how.first) - delta;
      const mate = left < 0 && ready(Number(id));
      const [foe] = mate ? near(how.far).filter((m) => !this.left.some((o) => o.task?.foe === m)) : [];
      if (!foe) continue;
      this.turns[id] = between(...how.again);
      mate.leave();
      mate.task = { how, foe, time: 0 };
      mate.cry(id === '0' ? 'sjimp-rop' : 'sjimp-glad', 1.6);
      this.tell(`ram-${id}`, `${mate.who.name} helps you!`);
    }
    // Pip taster, og så slår lynet ned i flere på en gang.
    const left = this.turns[2] = (this.turns[2] ?? ZAP.first) - delta;
    const hacker = left < 0 && ready(2);
    if (hacker && near(ZAP.far).length) {
      this.turns[2] = between(...ZAP.again);
      hacker.leave();
      hacker.task = { zap: true, time: 0 };
      this.tell('zap', 'Pip hacks them!');
    }
    for (const mate of this.left) if (mate.task) this.work(delta, mate, near);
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
    const kiki = !this.quest.fight?.hack && !this.helped.has(1) && ready(1);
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

  // Det sies bare første gang.
  tell(what, words) {
    if (this.shown.has(what)) return;
    this.shown.add(what);
    this.game.say(words, 2);
  }

  // Der den som hjelper deg, skal være nå.
  doing(mate) {
    const { how, foe, tapping } = mate.task;
    if (how) return { x: foe.hunter.x, z: foe.hunter.z, close: 0.1, speed: how.speed };
    const { x, z } = mate;
    return { x, z, act: 'type', more: { at: tapping, screen: tapping } };
  }

  // Den er i gang med å hjelpe deg.
  work(delta, mate, near) {
    const { game } = this;
    const { task } = mate;
    task.time += delta;
    if (task.zap) {
      // Tastene er et lite, usynlig brett foran den, og det piper når den trykker.
      task.tapping ??= mate.at(0, 0.5, 0.5);
      task.tick = (task.tick ?? 0) - delta;
      if (task.tick < 0) { task.tick = 0.1; game.sound.from('knapp', [mate.x, mate.chimp.ground + 0.5, mate.z], { level: 0.9, rate: 1.7 + 0.5 * Math.random(), reach: 6 }); }
      if (task.time < ZAP.types) return;
      this.stop(mate);
      for (const [i, m] of near(ZAP.far).slice(0, ZAP.most).entries()) {
        const { x, z } = m.hunter;
        game.might.strike(V(x, this.place.ground(x, z), z), 0.1 + 0.14 * i, () => this.strike(mate, m, ZAP));
      }
      game.flat('elyn', 0.5, 1.25);
      return;
    }
    const { how, foe } = task;
    if (task.time > RUSHES || !foe.root.visible || foe.away > 0 || foe.sunk > 0.5) { this.stop(mate); return; }
    if (gap(foe.hunter, mate) > 0.75 + 0.4 * foe.kind.size) return;
    this.stop(mate);
    mate.begin('swat', { length: 0.92, foe });    // og så slår den med det samme
    game.sound.from('stot', [mate.x, 0.7, mate.z], { level: 1.8, rate: how.opens ? 0.85 : 1.15, reach: 8 });
    if (gap(mate, game.head) < 5) game.shudder?.(0.4, 90);
    this.strike(mate, foe, how);
  }

  stop(mate) {
    mate.task = null;
    mate.leave();
  }

  // Slaget fra en av dem. Det siste slaget på en boss er alltid ditt.
  strike(mate, m, { force, stun, shove = 0, opens = false }) {
    const { game } = this;
    if (m.away > 0 || !m.root.visible) return;
    const boss = m.kind.health >= 10;
    const { x, z } = m.hunter;
    const at = V(x, m.root.position.y + 0.8 * m.kind.size, z);
    game.spark?.(at, 34);
    const dead = m.aid(mate.x, mate.z, game.sword.power, force);
    if (dead) { game.fell(m, V(x - mate.x, 0, z - mate.z).normalize(), false); return; }
    if (shove) m.shove(mate.x, mate.z, boss ? 0.5 : shove);
    if (opens && !(m.armour > 0) && !(m.shield > 0) && !(m.roar > 0)) game.throwOff(m);
    m.hunter.stun = Math.max(m.hunter.stun, stun * (boss ? BOSSY : 1));
    m.shaking = true;
    game.world.arena?.react('stor');
  }

  // Den ligger nede. Den reiser seg selv, og fortere hvis du kommer bort til den.
  nurse(delta, mate) {
    const { head } = this.game;
    mate.floored -= delta;
    mate.calls = (mate.calls ?? CALLS / 2) - delta;
    if (mate.calls < 0) { mate.calls = CALLS; mate.cry('sjimp-klynk2', 1.7); }
    mate.helped = gap(head, mate) < HELPS ? (mate.helped ?? 0) + delta : 0;
    if (mate.floored > 0 && mate.helped < LIFTS) return;
    if (mate.helped >= LIFTS && this.quest.fight) { this.turns[mate.id] = 1.5; this.game.say(`You saved ${mate.who.name}!`, 2); } // og så hjelper den deg med en gang
    this.lift(mate);
  }

  lift(mate) {
    Object.assign(mate, { floored: 0, helped: 0, health: HEALTH });
    mate.leave();
    mate.begin('hop', { length: 1.4 });
    mate.cry('sjimp-glad', 1.4);
  }

  release(m) {
    const { mate } = m.prey;
    mate.hunter = mate.flight = null;
    m.prey = null;
    this.game.crowd.stop(m);
    m.rest = Math.max(m.rest ?? 0, 1.5);
  }

  // Ingen er etter dem nå.
  calm() {
    for (const m of this.game.monsters ?? []) if (m.prey) this.release(m);
    for (const mate of this.mates) if (mate.task) this.stop(mate);
  }

  hurt(mate, m) {
    const { game } = this;
    mate.health--;
    this.release(m);
    game.spark?.(V(mate.x, mate.chimp.ground + 0.5, mate.z), 18);
    mate.cry('sjimp-skrik2', 1.8);
    game.world.arena?.react('stor');
    this.stop(mate);
    if (mate.health > 0) { mate.begin('knocked', { length: DOWN }); return; }
    mate.floored = LIES;
    mate.calls = CALLS / 2;
    mate.begin('knocked', { length: Infinity });
    game.say(`${mate.who.name} is down!${this.shown.has('hjelp') ? '' : '\nGo and help.'}`, 3);
    this.shown.add('hjelp');
  }

  beamed(delta, mate) {
    const t = mate.taken += delta;
    if (t < 0) { mate.chimp.update(delta, this.game.head, { look: this.game.head, mood: 'horror' }); return; } // den venter på tur
    const { chimp } = mate;
    chimp.ground += delta * (0.4 + 3 * t);
    chimp.heading += delta * 2;
    chimp.root.scale.setScalar(mate.size * Math.max(0.01, 1 - THREE.MathUtils.smoothstep(t, 1.2, BEAMED)));
    chimp.update(delta, this.game.head, { hands: { L: mate.at(0.3, 1.0 + 0.1 * Math.sin(t * 17), 0.15), R: mate.at(-0.3, 1.0 - 0.1 * Math.sin(t * 17), 0.15) }, mood: 'horror' });
    this.beam.set((this.soft ?? 1) * Math.min(1, t * 4) * Math.min(1, (BEAMED + 0.5 - t) * 2), chimp.x, this.place.ground(chimp.x, chimp.z), chimp.z);
    if (t < BEAMED + 0.5) return;
    this.remove(mate);
  }

  remove(mate) {
    this.beam.set(0);
    this.mates.splice(this.mates.indexOf(mate), 1);
    mate.dispose();
  }

  // Du klarte en bølge. De som ble slått, kommer seg.
  // Pip finner et liv til deg når du trenger det, én gang i hver kamp.
  rest() {
    const { quest } = this;
    this.helped.clear();
    this.turns = {};
    for (const mate of this.left) {
      if (mate.floored) { this.lift(mate); continue; }
      mate.health = HEALTH;
      if (!mate.aloft) mate.begin('hop');
    }
    const pip = this.left.find((m) => m.id === 2);
    if (!pip || this.gave || quest.lives >= livesOf(LIVES)) return;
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
  }
}
