// Trampolinen og kanonen i Sandbox. De settes ut fra lekeboksen, og alt som kommer borti dem, flyr: du, vennene dine, lekene og monstrene.
// Hver spiller regner ut det som er sitt. Lederen tar monstrene. Den som satte ut noe, sier fra om det til de andre av og til, så de som kommer senere, også får det.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { lightAt, lit } from './duellting.js';
import { boing } from './leker.js';
import { air, Pile } from './ruinlys.js';

export const GEAR = {
  tramp: { name: 'TRAMPOLINE', most: 4, wide: 0.78 },
  cannon: { name: 'CANNON', most: 2, wide: 0.5 },
};
const TOP = 0.3;          // høyden på duken
const [LOW, MORE, HIGH] = [5.6, 1.1, 10]; // farten opp i det første sprettet, hvor mye mer det neste gir, og det meste
const PAD = 0.95;         // ringen du stiller deg i, så langt foran kanonen
const COUNT = 1.5;        // sekunder fra du står der til det smeller
const AIM = [6.8, 8.6];   // farten bortover og oppover ut av kanonen
const REMINDS = 3;

const V = (...a) => new THREE.Vector3(...a);
const M = () => new THREE.Matrix4();
const put = (x, y, z) => M().makeTranslation(x, y, z);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const short = (x) => Math.round(x * 100) / 100;

const [IRON, BRASS, WOOD, DARK] = [[0.62, 0.68, 0.82], [2.3, 1.45, 0.4], [1.7, 1.08, 0.6], [0.12, 0.11, 0.13]];
const PLANK = 0.45;       // så stort er bildet av treverket
// Metall og tøy er glatt. Da tas fargen fra ett punkt i bildet, ellers får de årer.
const smooth = (g) => { const { uv } = g.attributes; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.31, 0.57); return g; };

const tramp = (p) => {
  const { wide } = GEAR.tramp;
  for (let i = 0; i < 6; i++) p.add(new THREE.CylinderGeometry(0.03, 0.045, TOP, 8).translate(0, TOP / 2, 0).rotateX(0.1), M().makeRotationY(i * 1.047).multiply(put(0, 0, wide - 0.05)), WOOD, PLANK);
  p.add(smooth(new THREE.TorusGeometry(wide - 0.04, 0.045, 10, 36).rotateX(Math.PI / 2)), put(0, TOP, 0), [2.6, 0.6, 1.25]);
  p.add(new THREE.TorusGeometry(wide - 0.02, 0.022, 7, 30).rotateX(Math.PI / 2), put(0, 0.1, 0), WOOD, PLANK);
  p.add(smooth(new THREE.CylinderGeometry(wide - 0.17, wide - 0.17, 0.012, 32)), put(0, TOP - 0.01, 0), [0.34, 0.44, 0.7]);
  p.add(smooth(new THREE.RingGeometry(0.2, 0.27, 28).rotateX(-Math.PI / 2)), put(0, TOP + 0.001, 0), [2.4, 1.7, 0.4]);
  // Fjærene mellom duken og ringen.
  for (let i = 0; i < 24; i++) p.add(smooth(new THREE.CylinderGeometry(0.009, 0.009, 0.14, 5).rotateX(Math.PI / 2)), M().makeRotationY((i * Math.PI) / 12).multiply(put(0, TOP - 0.004, wide - 0.12)), BRASS);
};

// Kanonen peker mot pluss z, og ringen ligger foran den.
const cannon = (p) => {
  const tilt = put(0, 0.46, -0.05).multiply(M().makeRotationX(-0.75));
  const add = (g, z, tint) => p.add(smooth(g.rotateX(Math.PI / 2)), tilt.clone().multiply(put(0, 0, z)), tint);
  add(new THREE.CylinderGeometry(0.25, 0.29, 0.86, 26, 1, true), 0.1, IRON);
  add(new THREE.CylinderGeometry(0.19, 0.19, 0.5, 24, 1, true), 0.28, DARK);
  add(new THREE.CylinderGeometry(0.19, 0.19, 0.01, 24), 0.12, DARK);
  p.add(smooth(new THREE.SphereGeometry(0.29, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2)), tilt.clone().multiply(put(0, 0, -0.32)), IRON);
  p.add(smooth(new THREE.SphereGeometry(0.07, 14, 10)), tilt.clone().multiply(put(0, 0, -0.64)), BRASS);
  for (const [z, r] of [[-0.3, 0.295], [0.05, 0.28], [0.52, 0.235]]) p.add(smooth(new THREE.TorusGeometry(r, 0.028, 9, 30)), tilt.clone().multiply(put(0, 0, z)), BRASS);
  for (const s of [-1, 1]) {
    p.add(new THREE.TorusGeometry(0.25, 0.04, 9, 28).rotateY(Math.PI / 2), put(s * 0.4, 0.29, -0.05), WOOD, PLANK);
    for (let i = 0; i < 4; i++) p.add(new THREE.CylinderGeometry(0.02, 0.02, 0.48, 6), put(s * 0.4, 0.29, -0.05).multiply(M().makeRotationX(i * 0.785)), WOOD, PLANK);
    p.add(smooth(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 14).rotateZ(Math.PI / 2)), put(s * 0.4, 0.29, -0.05), BRASS);
    p.box([s * 0.28, 0.26, -0.2], [0.07, 0.16, 0.8], { tint: WOOD });
  }
  p.add(smooth(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8).rotateZ(Math.PI / 2)), put(0, 0.29, -0.05), IRON);
};
const SHAPES = { tramp, cannon };
const made = new Map(); // formene brukes om igjen

const ring = () => new THREE.ShaderMaterial({
  uniforms: { uMuch: { value: 0 }, uTime: air.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`uniform float uMuch, uTime; varying vec2 vAt;
    void main() {
      float r = length(vAt), a = atan(vAt.x, -vAt.y) / 6.2832 + 0.5;
      float line = smoothstep(0.07, 0.0, abs(r - 0.88)), fill = step(a, uMuch) * smoothstep(0.84, 0.8, r) * smoothstep(0.55, 0.6, r);
      vec3 c = vec3(1.0, 0.55, 0.16) * line * (0.55 + 0.25 * sin(uTime * 4.0)) + vec3(1.0, 0.3, 0.12) * fill * 0.9 + vec3(1.0, 0.5, 0.15) * 0.08 * step(r, 0.88);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

export class Gear {
  constructor(range) { Object.assign(this, { range, game: range.game, bane: range.bane, list: [], made: 0, sink: 0, streak: 0, aloft: 9, remind: 0 }); }

  get seat() { return this.game.together.room.seat ?? 0; }

  // Er det flatt og fritt rundt her?
  level(p, y, wide) {
    const { bane } = this;
    return Array.from({ length: 8 }, (_, i) => [Math.sin(i * 0.785) * wide, Math.cos(i * 0.785) * wide]).every(([dx, dz]) => {
      const [x, z] = [p.x + dx, p.z + dz];
      return bane.isInside(x, z) && !bane.wallsBetween(p.x, p.z, x, z) && !bane.furniture.touches(x, y + 0.4, z, 0.1) && Math.abs(bane.floorFor(x, z, y + 0.3) - y) < 0.12 && !this.range.sunk(x, z);
    });
  }

  // Så langt det er fritt fra p i denne retningen.
  room(p, turn) {
    let far = 0;
    for (const { x, z } = p; far < 14; far += 0.5) if (this.bane.wallsBetween(x, z, x + Math.sin(turn) * far, z + Math.cos(turn) * far)) break;
    return far;
  }

  // Du tok en ut av lekeboksen. Den kommer foran deg. Kanonen står på tvers mot den siden der det er mest plass, så du ser ringen.
  place(kind) {
    const { head, forward } = this.game;
    const way = Math.atan2(forward.x, forward.z);
    const wide = kind === 'cannon' ? 1.35 : 0.8;
    const low = this.bane.floorFor(head.x, head.z, head.y - 0.45);
    let at = null;
    for (const far of [2.6, 2.1, 3.3, 4.2, 5.4]) for (const off of [0, 0.4, -0.4, 0.9, -0.9, 1.6, -1.6, 2.4, -2.4, 3.1]) {
      const p = { x: head.x + Math.sin(way + off) * far, z: head.z + Math.cos(way + off) * far };
      if (at || !this.bane.isInside(p.x, p.z) || this.bane.wallsBetween(head.x, head.z, p.x, p.z)) continue;
      p.y = this.bane.floorFor(p.x, p.z, low + 0.6);
      if (this.level(p, p.y, wide) && !this.list.some((g) => gap(g.at, p) < (g.kind === kind && kind === 'tramp' ? 1.7 : 2.5)) && !this.bane.things.some((t) => t.type === 'portal' && gap({ x: (t.x + 0.5) * CELL, z: (t.y + 0.5) * CELL }, p) < 2.6)) at = p;
    }
    if (!at) { this.game.say('No room here!', 1.6); return; }
    const sides = [way + Math.PI / 2, way - Math.PI / 2];
    const turn = kind === 'cannon' ? sides.sort((a, b) => this.room(at, b) - this.room(at, a))[0] : way;
    const g = this.add(kind, { ...at, turn });
    if (g) this.say(g);
  }

  add(kind, at, id = `${this.seat}-${kind}-${this.made++}-${Math.floor(Math.random() * 1e4)}`, owner = this.seat) {
    const { range } = this;
    if (!range.arms || !range.light) return null; // banen er ikke ferdig ennå
    const same = this.list.filter((g) => g.kind === kind);
    if (same.length >= GEAR[kind].most) this.remove(same[0].id, owner === this.seat);
    if (!made.has(kind)) { const pile = new Pile(); SHAPES[kind](pile); made.set(kind, pile.geometry()); }
    const paint = lit(range.arms.mats.thing.uniforms.uMap.value, { pale: 0.9, bright: 1.9, shine: 0.5 });
    paint.uniforms.uLit.value.fromArray(lightAt(range.light, at.x, at.y + 0.6, at.z)).multiplyScalar(1.25).max(V(0.55, 0.55, 0.6));
    const mesh = new THREE.Mesh(made.get(kind), paint);
    mesh.position.set(at.x, at.y, at.z);
    mesh.rotation.y = at.turn;
    range.group.add(mesh);
    const g = { id, kind, owner, mesh, at: V(at.x, at.y, at.z), turn: at.turn, age: 0, hit: 0, load: 0, wait: 0, on: V(at.x, at.y, at.z) };
    if (kind === 'cannon') {
      g.on.add(V(Math.sin(at.turn) * PAD, 0, Math.cos(at.turn) * PAD));
      g.pad = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2).translate(0, 0.02, PAD), ring());
      mesh.add(g.pad);
    }
    this.list.push(g);
    range.puffs.puff(at.x, at.y + 0.3, at.z, 0.6, 0.7, 0, 0.4, 0);
    this.game.sound.from('gjennom', [at.x, at.y + 0.5, at.z], { level: 0.5, rate: 1.3 });
    return g;
  }

  remove(id, tell = false) {
    const i = this.list.findIndex((g) => g.id === id);
    this.range.toys.gone.add(id);
    if (i >= 0) {
      const [g] = this.list.splice(i, 1);
      this.range.puffs.puff(g.at.x, g.at.y + 0.3, g.at.z, 0.6, 0.7, 0, 0.4, 0);
      this.drop(g);
    }
    if (tell) this.range.net.tell('borte', { i: id });
  }

  drop(g) {
    g.mesh.removeFromParent();
    g.mesh.material.dispose();
    if (g.pad) { g.pad.geometry.dispose(); g.pad.material.dispose(); }
  }

  clear() { for (const g of [...this.list]) this.remove(g.id); }

  say(g) { this.range.net.tell('sett', { i: g.id, k: g.kind, p: [g.at.x, g.at.y, g.at.z, g.turn].map(short) }); }

  heard(d, seat) {
    if (typeof d.i !== 'string' || d.i.length > 28 || !Object.hasOwn(GEAR, d.k) || !Array.isArray(d.p) || d.p.length !== 4 || !d.p.every((x) => Number.isFinite(x) && Math.abs(x) < 500)) return;
    if (this.range.toys.gone.has(d.i) || !this.bane.isInside(d.p[0], d.p[2])) return;
    const g = this.list.find((o) => o.id === d.i);
    if (g) g.owner = seat; else this.add(d.k, { x: d.p[0], y: d.p[1], z: d.p[2], turn: d.p[3] }, d.i, seat);
  }

  shot(d) { const g = this.list.find((o) => o.id === d.i && o.kind === 'cannon'); if (g && g.wait < 0.3) this.boom(g); }

  // --- Hvert bilde ---

  update(delta) {
    const { game, range } = this;
    const dt = Math.min(delta, 0.05);
    const { head, arms } = game;
    // Farten du lander med, er borte når du står. Derfor huskes den fra lufta.
    const on = game.low <= game.baseAt(head.x, head.z) + 0.06;
    const free = !game.trip && !game.scare && !arms.climbing && !game.slings?.hanging && range.me.down <= 0;
    this.sink = Math.max(game.inVR ? -arms.velocity.y : game.fallSpeed || 0, this.sink - 25 * dt);
    this.aloft = on ? this.aloft : 0;
    if (on && (this.aloft += dt) > 0.5) this.streak = 0;
    if ((this.remind -= dt) < 0) {
      this.remind = REMINDS;
      for (const g of this.list) {
        if (g.owner !== this.seat && range.net.leads && !range.net.pals.some((p) => p.seat === g.owner)) g.owner = this.seat;
        if (g.owner === this.seat) this.say(g);
      }
    }
    const feet = on ? this.bane.floorFor(head.x, head.z, head.y - 0.45) : 99; // game.low er ikke det samme i brillene
    for (const g of this.list) {
      g.age += dt;
      g.hit = Math.max(0, g.hit - dt * 2.4);
      g.wait = Math.max(0, g.wait - dt);
      const pop = Math.min(1, g.age * 4);
      const bend = g.hit * Math.sin(g.hit * 22);
      const you = free && on && Math.abs(feet - g.at.y) < 0.45;
      if (g.kind === 'tramp') {
        g.mesh.scale.set(pop, pop * (1 - 0.35 * bend), pop);
        if (g.age > 0.6) this.springs(g, you && gap(head, g.at) < GEAR.tramp.wide);
      } else {
        g.mesh.scale.setScalar(pop * (1 + 0.12 * bend));
        this.loads(g, you && gap(head, g.on) < GEAR.cannon.wide, dt);
        g.pad.material.uniforms.uMuch.value = Math.min(1, g.load / COUNT);
      }
    }
  }

  // Kaster deg av gårde. way er farten i alle tre retningene. På månen må du ikke fly ut av banen.
  fling(way) {
    const { game } = this;
    const { arms } = game;
    const ease = Math.sqrt(arms.pull ?? 1) * ((arms.pull ?? 1) < 1 ? 1.35 : 1);
    const up = way.y * Math.min(1, ease);
    game.low += 0.08;
    if (game.inVR) { arms.velocity.set(way.x, up, way.z); arms.flung = Math.max(0.01, Math.hypot(way.x, way.z)); arms.propped = false; } else { game.fallSpeed = -up; game.gliding = { x: way.x, z: way.z }; }
    this.sink = 0;
    this.aloft = 0;
  }

  springs(g, you) {
    const { game, range } = this;
    const { wide } = GEAR.tramp;
    if (you) {
      const { drift } = range;
      const up = Math.min(HIGH, Math.max(LOW + MORE * this.streak, 0.85 * this.sink));
      this.streak = Math.min(5, this.streak + 1);
      // Du holder deg omtrent over duken. Vil du bort, styrer du i lufta.
      const time = (2 * up) / (9.8 * (game.arms.pull ?? 1));
      const slow = Math.min(1, 1.2 / Math.max(0.01, Math.hypot(drift.x, drift.z))) * 0.3;
      this.fling(V((0.7 * (g.at.x - game.head.x)) / time + slow * drift.x, up, (0.7 * (g.at.z - game.head.z)) / time + slow * drift.z));
      game.shudder(0.6, 110);
      this.boing(g, up / HIGH);
    }
    for (const t of range.toys.toys) {
      if (t.owner !== this.seat || t.holder || t.tie || t.lifts || t.speed.y > 0.5 || gap(t.at, g.at) > wide || Math.abs(t.at.y - t.r - g.at.y - 0.12) > 0.3) continue;
      t.speed.y = Math.min(9, Math.max(5.5, 1.5 - t.speed.y));
      t.speed.x += Math.random() - 0.5;
      t.speed.z += Math.random() - 0.5;
      Object.assign(t, { rest: false, by: null });
      t.at.y = g.at.y + TOP + t.r;
      range.toys.say(t);
      this.boing(g, 0.5);
    }
    this.beasts(g.at, wide, (b, { hunter }) => { range.beasts.fling(b, V(Math.sin(hunter.turn) * 1.6, 7.6, Math.cos(hunter.turn) * 1.6)); this.boing(g, 0.8); });
    // Vennene og de andre apene spretter hos seg selv. Her høres og synes det bare.
    if (g.wait <= 0 && range.fighters.some((f) => f.id !== 'you' && !f.down && gap(f.at, g.at) < wide && Math.abs(f.low - g.at.y) < 0.3)) { g.wait = 0.5; this.boing(g, 0.5); }
  }

  boing(g, hard) {
    g.hit = 1;
    boing(this.game.sound, [g.at.x, g.at.y + 0.3, g.at.z], 0.6 + 0.5 * hard, 0.32 - 0.12 * hard);
  }

  // Alle monstrene som står her. Bare lederen flytter dem.
  beasts(at, wide, then) {
    if (!this.range.net.leads) return;
    for (const b of this.range.beasts.list) if (this.range.beasts.stands(b) && !b.fly && gap(b.monster.hunter, at) < wide && Math.abs(b.monster.hunter.y - at.y) < 0.4) then(b, b.monster);
  }

  loads(g, you, dt) {
    const { range, game } = this;
    const { wide } = GEAR.cannon;
    const toys = range.toys.toys.filter((t) => t.owner === this.seat && !t.holder && !t.tie && gap(t.at, g.on) < wide && t.at.y - t.r < g.at.y + 0.5 && t.speed.length() < 2.5);
    const beasts = [];
    this.beasts(g.on, wide, (b) => beasts.push(b));
    const any = you || toys.length || beasts.length;
    const before = g.load;
    g.load = any && g.wait <= 0 ? g.load + dt : Math.max(0, g.load - 3 * dt);
    if (any && Math.floor(before / (COUNT / 3)) < Math.floor(g.load / (COUNT / 3)) && g.load < COUNT) game.sound.from('ping', g.on.toArray(), { level: 0.6, rate: 0.8 + 0.3 * (g.load / COUNT), reach: 5 });
    if (g.load < COUNT) return;
    const way = V(Math.sin(g.turn) * AIM[0], AIM[1], Math.cos(g.turn) * AIM[0]);
    if (you) { this.fling(way); game.shudder(1, 260); }
    for (const t of toys) { t.speed.copy(way).multiplyScalar(1.15); Object.assign(t, { rest: false, by: null }); range.toys.say(t); }
    for (const b of beasts) range.beasts.fling(b, way.clone());
    this.boom(g);
    range.net.tell('skyt', { i: g.id });
  }

  boom(g) {
    const { range, game } = this;
    g.load = 0;
    g.wait = 0.8;
    g.hit = 1;
    const mouth = V(Math.sin(g.turn) * 0.4, 0.95, Math.cos(g.turn) * 0.4).add(g.at);
    range.arms.rockets.blasts.burst(mouth, 0.8, false);
    for (let i = 0; i < 6; i++) range.puffs.puff(mouth.x, mouth.y, mouth.z, 0.35, 1, Math.sin(g.turn + (i - 2.5) * 0.25) * 2.2, 1.2, Math.cos(g.turn + (i - 2.5) * 0.25) * 2.2);
    game.sound.from('bazooka', mouth.toArray(), { level: 1, rate: 0.8, reach: 8 });
  }

  dispose() { for (const g of this.list) this.drop(g); this.list = []; }
}
