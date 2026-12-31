// Det man samler for å bygge i den store jungelen: bambus, lianer og stein. Man slår det løs med klubba, og etter en stund har det vokst ut igjen.
// Klubba kommer fram i høyre hånd når det er noe å slå på. Den reparerer også deler som er skadet.
import * as THREE from 'three';
import { fistAt } from '../monstre/kropp.js';
import { rich } from './dagslys.js';
import { Marks } from './kokos.js';
import { did, play } from './oppgaver.js';
import { Pile, grit, gritMany } from './ruinlys.js';
import { gap, rollB as roll } from './smaatt.js';
import { TESTING } from './tester.js';
import { inWay as inSwing } from './svingkart.js';
import { CAMP, GLADE, HOMES, PALMS, TREES, WIDE, LONG, ground, taken, toPath } from './villmark.js';

const STORE = `chimps.stoff${TESTING ? '.test' : ''}`;
const NAMES = ['bamboo', 'vine', 'stone'];
const START = [30, 14, 6];
const MOST = 400;
const PILE = 10;         // så mye må du sanke før det gir poeng i dag
const BACK = 80;         // sekunder før det har vokst ut igjen
const FAST = 1.7;        // meter i sekundet før det blir et slag
const REST = 0.28;       // sekunder mellom to slag
const STROKE = 0.38;     // så lenge varer slaget på skjermen
const NEAR = 3.2;        // så nær må det være for at klubba kommer fram
const ARM = 2.7;         // så langt rekker slaget på skjermen
const HEAD = 0.52;       // fra neven til hodet på klubba
const POINT = 1.0;       // og til spissen på spydet
const TILT = 0.75;
const SEEN = 27;         // så langt unna tegnes det, og de siste meterne vokser det fram

// hits er slag før den er løs, gives hvor mye man får, r og tall hvor stor den er.
const KINDS = [
  { many: 40, hits: 3, gives: 5, r: 0.42, tall: 3.4, sound: 'kokos', rate: 0.95 },
  { many: 30, hits: 1, gives: 4, r: 0.3, tall: 5, sound: 'blader', rate: 1 },
  { many: 26, hits: 4, gives: 4, r: 0.5, tall: 0.75, sound: 'steinklakk', rate: 1 },
  // Den store bambusen velter når den er hogd over.
  { many: 13, hits: 6, gives: 20, r: 0.62, tall: 10, sound: 'kokos', rate: 0.72, of: 0, seen: 58 },
  // Stammene til trærne og palmene. De blir stående, men flisene kan man bygge med.
  { many: 0, hits: 4, gives: 3, r: 1, tall: 6, sound: 'kokos', rate: 0.6, of: 0 },
];
const [GIANT, TIMBER] = [3, 4];
const LOADS = 2;         // så mange ganger man får noe av en stamme før den er tom
const SLOW = 240;        // og sekunder før det er mer å ta der
const drained = new Map(); // de tomme stammene og når det skjedde. De er tomme også om du går ut og inn igjen
const FELL = 1.5;        // sekunder den store bruker på å velte
const LIE = 0.7;         // og så lenge den ligger
const CLOSE = 1.2;       // så nær en stamme må du være for at klubba kommer fram

const [TIP, SIDE] = [new THREE.Quaternion(), new THREE.Vector3()];
const CANE = [1.3, 1.2, 0.58];
const LEAF = [0.62, 1.08, 0.3];
const shade = (c, k) => c.map((v) => v * k);

function blade(p, at, a, long, wide, drop, tint) {
  const [cx, cz] = [Math.cos(a), Math.sin(a)];
  const point = (t, s) => [at[0] + cx * long * t - cz * s * wide * Math.sin(Math.PI * (0.12 + 0.88 * t)), at[1] + 0.12 * Math.sin(t * 3) - drop * t * t, at[2] + cz * long * t + cx * s * wide * Math.sin(Math.PI * (0.12 + 0.88 * t))];
  for (let i = 0; i < 2; i++) p.quad(point(i / 2, -1), point((i + 1) / 2, -1), point((i + 1) / 2, 1), point(i / 2, 1), tint);
}

const SHAPES = [
  (p) => { // en klynge bambus
    for (let i = 0; i < 6; i++) {
      const [a, far] = [i * 2.4, i ? 0.16 + 0.12 * roll(i) : 0];
      const [x, z, tall] = [Math.cos(a) * far, Math.sin(a) * far, 2.7 + 1.9 * roll(i * 3)];
      const [dx, dz] = [Math.cos(a) * 0.12 * tall * 0.5, Math.sin(a) * 0.12 * tall * 0.5];
      const c = shade(i % 2 ? CANE : [0.95, 1.15, 0.45], 0.8 + 0.35 * roll(i * 7));
      p.tube([x, -0.25, z], [x + dx, tall, z + dz], 0.058, c, 7, 0.036);
      for (let y = 0.3; y < tall; y += 0.48) { const t = y / tall; p.rod([x + dx * t, y, z + dz * t], [x + dx * t, y + 0.03, z + dz * t], 0.066 - 0.02 * t, shade(c, 0.6), 6); }
      for (let k = 0; k < 7; k++) { const t = 0.5 + 0.5 * (k / 6); blade(p, [x + dx * t, tall * t, z + dz * t], a + k * 2.1, 0.5 + 0.3 * roll(i * 5 + k), 0.055, 0.3, shade(LEAF, 0.75 + 0.5 * roll(i + k * 3))); }
    }
  },
  (p) => { // lianer som henger ned en stamme
    for (let i = 0; i < 3; i++) {
      const at = (t) => [0.13 * (i - 1) + 0.09 * Math.sin(t * 5 + i * 2), 5 - t * (4.1 + 0.5 * roll(i)), 0.07 * Math.sin(t * 7 + i)];
      for (let k = 0; k < 7; k++) p.tube(at(k / 7), at((k + 1) / 7), 0.03, [0.72, 0.95, 0.38], 6);
      for (let k = 0; k < 9; k++) { const c = at((k + 0.5) / 9); blade(p, c, k * 2.3 + i, 0.24, 0.085, 0.14, shade([0.55, 1.15, 0.28], 0.8 + 0.5 * roll(k + i * 9))); }
    }
  },
  (p) => { // en stein med to små
    for (const [x, z, s, n] of [[0, 0, 1, 1], [0.52, 0.2, 0.42, 2], [-0.38, 0.42, 0.34, 3]]) {
      const g = new THREE.IcosahedronGeometry(0.5 * s, 2);
      const at = g.attributes.position;
      for (let i = 0; i < at.count; i++) { const k = 1 + 0.17 * Math.sin(at.getX(i) * 7 / s + n) * Math.cos(at.getZ(i) * 6 / s + n * 2) + 0.1 * Math.sin(at.getY(i) * 9 / s + n * 4); at.setXYZ(i, at.getX(i) * k, at.getY(i) * k * 0.85, at.getZ(i) * k); }
      g.computeVertexNormals();
      p.add(g, new THREE.Matrix4().makeTranslation(x, 0.22 * s, z), [0.72, 0.72, 0.68], 0.4);
    }
  },
  (p) => { // stor bambus: tykke, grønne rør med ringer, og løv langt oppe
    for (let i = 0; i < 6; i++) {
      const [a, far] = [i * 2.4, i ? 0.24 + 0.22 * roll(i * 5) : 0];
      const [x, z, tall] = [Math.cos(a) * far, Math.sin(a) * far, 8.2 + 3.2 * roll(i * 3 + 1)];
      const [dx, dz] = [Math.cos(a) * 0.075 * tall, Math.sin(a) * 0.075 * tall];
      const r = 0.105 + 0.03 * roll(i * 11);
      const c = shade(i % 3 ? [1.0, 1.75, 0.5] : [1.7, 1.8, 0.6], 0.85 + 0.3 * roll(i * 7));
      p.tube([x, -0.3, z], [x + dx, tall, z + dz], r, c, 8, r * 0.45);
      for (let y = 0.35; y < tall; y += 0.9) { const t = y / tall; p.rod([x + dx * t, y, z + dz * t], [x + dx * t, y + 0.045, z + dz * t], r * (1.14 - 0.6 * t), shade([1.4, 1.45, 0.9], 0.75), 6); }
      for (let k = 0; k < 13; k++) { const t = 0.5 + 0.5 * (k / 12); blade(p, [x + dx * t, tall * t, z + dz * t], a + k * 2.3, 1 + 0.5 * roll(i * 5 + k), 0.12, 0.7, shade(LEAF, 0.75 + 0.5 * roll(i + k * 3))); }
    }
  },
];

// Der det vokser. Noe av hvert er alltid nær byggeplassen.
const OUTSIDE = (x, z) => x < GLADE.x - 0.8 || z < GLADE.z - 0.8 || x > GLADE.x + 24.8 || z > GLADE.z + 24.8;
export function growths() {
  const wide = (kind) => (kind === GIANT ? 1.5 : 1.1);
  const list = [];
  const good = (x, z, far, kind) => x > 11 && z > 9 && x < WIDE - 11 && z < LONG - 11 && ground.at(x, z) > 0.35 && toPath(x, z) > 1.7 && OUTSIDE(x, z) && !taken(x, z, 0.9)
    && Math.hypot(x - CAMP.x, z - CAMP.z) > 8 && !TREES.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + wide(kind)) && !list.some((n) => Math.hypot(n.x - x, n.z - z) < far);
  for (const kind of [GIANT, 0, 2]) {
    let many = 0;
    const lost = [];
    for (let i = 0; i < 4000 && many < KINDS[kind].many; i++) {
      const close = many < KINDS[kind].many * 0.3;
      const [a, b] = [roll(i * 1.7 + kind * 40 + 3), roll(i * 2.9 + kind * 70 + 11)];
      const [x, z] = close ? [12 + 40 * a, 52 + 42 * b] : [11 + (WIDE - 22) * a, 9 + (LONG - 18) * b];
      if (!good(x, z, kind === GIANT ? 8 : close ? 3 : 6, kind)) {
        // Det svingløypa tar plassen til, flyttes ikke til et sted der det er tett fra før.
        if (inSwing(x, z) && toPath(x, z) > 1.7 && !lost.some((n) => Math.hypot(n.x - x, n.z - z) < (kind === GIANT ? 8 : close ? 3 : 6))) { lost.push({ x, z }); many++; }
        continue;
      }
      list.push({ kind, x, z, y: ground.at(x, z), turn: roll(i) * 6.28, size: 0.85 + 0.35 * roll(i + 9) });
      many++;
    }
  }
  // Lianene henger på trærne, med de nærmeste først.
  const trees = TREES.filter((t) => !t.ring).map((t, i) => ({ t, far: Math.hypot(t.x - 32, t.z - 72) + 60 * roll(i * 3.3) })).sort((a, b) => a.far - b.far).slice(0, KINDS[1].many);
  trees.forEach(({ t }, i) => {
    const a = Math.atan2(72 - t.z, 40 - t.x) + 1.6 * (roll(i) - 0.5);
    const [x, z] = [t.x + Math.cos(a) * (t.r + 0.1), t.z + Math.sin(a) * (t.r + 0.1)];
    list.push({ kind: 1, x, z, y: ground.at(x, z), turn: -a + Math.PI / 2, size: 1 });
  });
  return list;
}

const spot = (n) => `${n.x.toFixed(1)} ${n.z.toFixed(1)}`;
const timber = () => [...TREES.filter((t) => !t.ring), ...PALMS.map((p) => ({ ...p, r: 0.2 })), ...HOMES.map(([i, j, r]) => ({ x: GLADE.x + i * GLADE.tile, z: GLADE.z + j * GLADE.tile, r }))]
  .map(({ x, z, r }) => ({ kind: TIMBER, x, z, y: ground.at(x, z), size: r * 1.3, left: KINDS[TIMBER].hits, loads: LOADS, up: 1, shaken: -9, gone: 0 }));

// Klubba og spydet, med neven i origo og spissen oppover y. Vennene ser dem også, se ihaanden.js.
export function clubShape(p) {
  p.tube([0, -0.12, 0], [0, 0.62, 0], 0.021, [1.25, 1.1, 0.6], 9);
  for (const y of [0.02, 0.24, 0.4]) p.rod([0, y, 0], [0, y + 0.02, 0], 0.025, [0.7, 0.6, 0.3], 8);
  const g = new THREE.IcosahedronGeometry(0.1, 2);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) { const k = 1 + 0.12 * Math.sin(at.getX(i) * 31) * Math.cos(at.getY(i) * 27); at.setXYZ(i, at.getX(i) * k * 1.45, at.getY(i) * k * 0.8, at.getZ(i) * k * 0.72); }
  g.computeVertexNormals();
  p.add(g, new THREE.Matrix4().makeTranslation(0, HEAD, 0), [0.62, 0.66, 0.7], 0.6);
  for (const s of [-1, 1]) p.tube([s * 0.045, HEAD - 0.075, 0.05 * s], [s * -0.045, HEAD + 0.085, 0.055 * s], 0.014, [1.6, 1.25, 0.7], 6);
  for (const y of [HEAD - 0.1, HEAD + 0.085]) p.tube([0, y, 0], [0, y + 0.03, 0], 0.034, [1.6, 1.25, 0.7], 8);
}

export function spearShape(p) {
  p.tube([0, -0.55, 0], [0, POINT - 0.14, 0], 0.019, [1.25, 1.1, 0.6], 9);
  for (const y of [-0.4, -0.1, 0.2, 0.5]) p.rod([0, y, 0], [0, y + 0.02, 0], 0.023, [0.7, 0.6, 0.3], 8);
  p.add(new THREE.ConeGeometry(0.052, 0.3, 4), new THREE.Matrix4().makeScale(1, 1, 0.42).setPosition(0, POINT, 0), [0.62, 0.66, 0.7], 0.6);
  for (const y of [POINT - 0.22, POINT - 0.17]) p.tube([0, y, 0], [0, y + 0.035, 0], 0.03, [1.6, 1.25, 0.7], 8);
  // Fjærene ved spissen.
  for (const [a, c] of [[0.5, [2.2, 0.5, 0.25]], [2.6, [0.35, 1.2, 1.9]], [4.7, [2.4, 1.8, 0.35]]]) p.add(new THREE.ConeGeometry(0.02, 0.17, 5).rotateX(Math.PI), new THREE.Matrix4().makeTranslation(Math.cos(a) * 0.035, POINT - 0.3, Math.sin(a) * 0.035), c, 0.05);
}

// --- Det man har ---

export class Stuff {
  // kept: false betyr at det ikke lagres, og start er det man begynner med.
  constructor({ kept = true, start = START } = {}) {
    let old = null;
    try { old = kept && JSON.parse(localStorage.getItem(STORE)); } catch { /* da begynner man på nytt */ }
    this.kept = kept;
    this.stock = start.map((v, i) => (Array.isArray(old) && Number.isFinite(old[i]) ? Math.min(MOST, Math.max(0, Math.floor(old[i]))) : v));
    this.onChange = () => {};
  }

  has(cost) { return cost.every((c, i) => c <= this.stock[i]); }

  pay(cost) {
    if (!this.has(cost)) return false;
    this.give(cost.map((c) => -c));
    return true;
  }

  give(what) {
    if (!what.some(Boolean)) return;
    what.forEach((v, i) => { this.stock[i] = Math.min(MOST, Math.max(0, this.stock[i] + v)); });
    if (this.kept) try { localStorage.setItem(STORE, JSON.stringify(this.stock)); } catch { /* da huskes det bare til siden lukkes */ }
    this.onChange();
  }

  // Noe man ikke har nok av.
  lacks(cost) { this.onLack?.(cost.findIndex((c, i) => c > this.stock[i])); }
}

export class Gathering {
  // idle betyr at det bare vokser der, og at klubba er til å slåss med.
  constructor(chapter, stuff, { idle = false } = {}) {
    const { game, bane } = chapter;
    Object.assign(this, { chapter, game, bane, stuff, idle, time: 0, rest: 0, swing: 0, out: 0, speed: new THREE.Vector3(), last: null, told: {} });
    const { plank, bark } = bane.scenery;
    const green = rich(gritMany(plank, { pale: 0.88, bright: 2.7 }), { relief: 0.015, moss: 0, worn: 0.2 });
    const rock = rich(gritMany(bark, { pale: 0.92, bright: 3.4 }), { relief: 0.07, moss: 0.55, worn: 0.35 });
    this.nodes = growths();
    this.timber = timber();
    for (const n of this.timber) if (drained.has(spot(n))) n.left = n.loads = 0;
    this.kinds = KINDS.slice(0, TIMBER).map((k, kind) => {
      const list = this.nodes.filter((n) => n.kind === kind);
      const pile = new Pile();
      SHAPES[kind](pile);
      const base = pile.geometry();
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index;
      for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
      for (const [name, size] of [['place', 4], ['turn', 4], ['tone', 1]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.length * size), size));
      const mesh = new THREE.Mesh(g, kind === 2 ? rock : green);
      mesh.frustumCulled = false;
      const cast = new THREE.InstancedMesh(base, new THREE.MeshBasicMaterial(), list.length);
      bane.castToo(cast);
      chapter.group.add(mesh);
      return { mesh, cast, list };
    });
    for (const n of this.nodes) { Object.assign(n, { left: KINDS[n.kind].hits, up: 1, shaken: -9, gone: 0, trunk: this.trunkOf(n) }); if (n.trunk) bane.plant(n.trunk); }
    this.place();
    this.tool = this.club();
    this.long = HEAD;
    chapter.group.add(this.tool);
    this.marks = new Marks(chapter.group);
    stuff.onLack = (i) => this.marks.show(this.front(1.6), `Need ${NAMES[i]}`, '#ff9a7a', game.head);
  }

  // Bambus og stein er i veien, og steinen kan man stå på.
  trunkOf(n) {
    if (n.kind === 1) return null;
    if (n.kind === GIANT) return { x: n.x, z: n.z, r: 0.44 * n.size, top: n.y + 9 * n.size, low: n.y - 1 };
    return n.kind ? { x: n.x, z: n.z, r: 0.42 * n.size, top: n.y + 0.6 * n.size, low: n.y - 1, stand: true } : { x: n.x, z: n.z, r: 0.26 * n.size, top: n.y + 2.8 * n.size, low: n.y - 1 };
  }

  club() {
    const p = new Pile();
    clubShape(p);
    const mesh = p.mesh(rich(grit(this.bane.scenery.plank, { pale: 0.9, bright: 2.5 }), { relief: 0.015, moss: 0, worn: 0.3 }));
    mesh.visible = false;
    return mesh;
  }

  // Spydet er lengre, slår hardere og hogger fortere enn klubba.
  sharpen(on = true) {
    this.tool.removeFromParent();
    this.tool.geometry?.dispose();
    this.sharp = on;
    this.long = on ? POINT : HEAD;
    this.tool = on ? this.spear() : this.club();
    this.chapter.group.add(this.tool);
  }

  // Noe annet å slå med, som sverdet i Build to survive. Den som ga det fra seg, rydder det bort selv.
  hold(tool) {
    this.tool.removeFromParent();
    this.tool.geometry?.dispose();
    this.tool = tool;
    this.chapter.group.add(tool);
  }

  spear() {
    const p = new Pile();
    spearShape(p);
    const mesh = p.mesh(rich(grit(this.bane.scenery.plank, { pale: 0.9, bright: 2.5 }), { relief: 0.015, moss: 0, worn: 0.3 }));
    mesh.visible = false;
    return mesh;
  }

  // Setter alt der det er nå. Det som er tatt, er lite. Det som er langt unna, synes ikke gjennom løvet og tegnes ikke.
  place() {
    const { head } = this.game;
    this.seen = { x: head.x, z: head.z };
    const spin = new THREE.Quaternion();
    const matrix = new THREE.Matrix4();
    const [y, at, big] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3()];
    for (const { mesh, cast, list } of this.kinds) {
      const { place, turn, tone } = mesh.geometry.attributes;
      let many = 0;
      list.forEach((n, i) => {
        cast.setMatrixAt(i, matrix.compose(at.set(n.x, n.y, n.z), spin.setFromAxisAngle(y, n.turn).premultiply(this.lean(n)), big.setScalar(Math.max(0.001, n.size * n.up))));
        const near = Math.min(1, ((KINDS[n.kind].seen ?? SEEN) - gap(n, head)) / 6);
        if (near <= 0 || n.up <= 0) return;
        spin.setFromAxisAngle(y, n.turn).premultiply(this.lean(n));
        const t = (this.time - n.shaken) / 0.4;
        const off = t < 1 ? 0.06 * (1 - t) * Math.sin(t * 24) : 0;
        const size = n.size * n.up * near;
        place.setXYZW(many, n.x + off, n.y + (n.kind === 1 ? 5 * (1 - n.up) : 0), n.z + off * 0.6, size);
        turn.setXYZW(many, spin.x, spin.y, spin.z, spin.w);
        tone.setX(many++, 0.85 + 0.3 * roll(i * 3));
      });
      mesh.geometry.instanceCount = many;
      place.needsUpdate = turn.needsUpdate = tone.needsUpdate = cast.instanceMatrix.needsUpdate = true;
    }
  }

  // Hvor langt over den store bambusen har veltet.
  lean(n) {
    const t = n.fell === undefined ? 0 : Math.min(1, (this.time - n.fell) / FELL);
    return TIP.setFromAxisAngle(SIDE.set(Math.cos(n.way ?? 0), 0, -Math.sin(n.way ?? 0)), 1.5 * t * t * t);
  }

  front(far) { const { head, forward } = this.game; return head.clone().addScaledVector(forward, far); }

  // Det nærmeste å slå på: fra et punkt, innen far, og helst dit way peker.
  nearest(from, far, way = null) {
    if (this.idle) return null;
    let best = null;
    for (const n of [this.nodes, this.timber].flat()) {
      if (n.left <= 0 || Math.abs(n.x - from.x) > far + 1 || Math.abs(n.z - from.z) > far + 1) continue;
      const k = KINDS[n.kind];
      if (from.y < n.y - 0.4 || from.y > n.y + k.tall + (way ? 1.6 : 0.3)) continue;
      const off = Math.max(0, Math.hypot(n.x - from.x, n.z - from.z) - k.r * n.size);
      if (off > (n.kind === TIMBER && !way ? Math.min(far, CLOSE) : far)) continue;
      if (way && off > 0.3 && ((n.x - from.x) * way.x + (n.z - from.z) * way.z) / (Math.hypot(n.x - from.x, n.z - from.z) * (Math.hypot(way.x, way.z) || 1)) < 0.75) continue;
      if (!best || off < best.off) best = { n, off };
    }
    return best?.n ?? null;
  }

  // Suset når du slår. Sverdet skjærer gjennom lufta, og klubba er bare et kast.
  whoosh() {
    const { game, forged } = this;
    if (forged) game.sound?.from('fsus', game.head.clone().addScaledVector(game.forward, 0.6).toArray(), { level: 1, rate: 1.12 - 0.05 * forged, reach: 3 }); else game.sound?.once('kast');
  }

  // Slår på skjermen. Svarer ja når det var noe å slå på.
  click() {
    const { game } = this;
    const ready = this.wanted || Boolean(this.chapter.wary);
    if (game.inVR || !ready || this.swing || this.chapter.armedWith?.() || this.chapter.use?.resting) return ready;
    this.swing = STROKE;
    this.struck = false;
    this.whoosh();
    return true;
  }

  hit(n, at, force = 0.7) {
    const { game, bane } = this;
    const k = KINDS[n.kind];
    n.left -= this.sharp ? 2 : 1;
    n.shaken = this.time;
    this.rest = REST;
    game.sound?.from(k.sound, at.toArray(), { level: 0.7 + 0.4 * force, rate: k.rate * (0.9 + 0.2 * Math.random()), reach: 4 });
    game.shudder?.(0.5 + 0.4 * force, 60, 'R');
    if (n.kind === 2) game.spark?.(at, 8); else bane.shed?.(at, n.kind ? 14 : 6, 0.3);
    game.world.puffs?.ring(at.x, at.y, at.z, 0.3, { many: 3, size: 0.25, seconds: 0.6, up: 0.2 });
    if (n.left > 0) return;
    // Løs: alt er ditt med en gang.
    const what = [0, 0, 0];
    const of = k.of ?? n.kind;
    what[of] = k.gives;
    this.stuff.give(what);
    did('sanket', k.gives);
    if ((this.gathered = (this.gathered ?? 0) + k.gives) >= PILE) play('sanke', at);
    if (n.kind === GIANT) n.way = Math.atan2(n.x - game.head.x, n.z - game.head.z); // den velter bort fra deg
    this.onTaken?.([...this.nodes, ...this.timber].indexOf(n), n.way ?? 0);
    this.marks.show(at, `+${k.gives} ${NAMES[of]}`, ['#e9e27a', '#9df07c', '#e4e6de'][of], game.head);
    game.sound?.once('ping');
    this.takes(n);
    if (n.kind === TIMBER) { if (n.left <= 0) this.marks.show(at.clone().setY(at.y + 0.35), 'Empty!', '#ffd08a', game.head); return; }
    this.chapter.tag?.life.cheer(n, 7);
  }

  // En venn slo den løs. Den er borte her også, men det er vennen som får den.
  taken(i, way) {
    const n = this.nodes[i] ?? this.timber[i - this.nodes.length];
    if (!n || n.left <= 0 || !Number.isFinite(way)) return;
    n.left = 0;
    n.way = way;
    n.shaken = this.time;
    this.game.sound?.from(KINDS[n.kind].sound, [n.x, n.y + 1, n.z], { level: 0.9, rate: KINDS[n.kind].rate, reach: 4 });
    this.takes(n);
  }

  takes(n) {
    const { game, bane } = this;
    n.gone = this.time;
    if (n.kind === TIMBER) {
      n.loads--;
      if (n.loads > 0) n.left = KINDS[TIMBER].hits; else drained.set(spot(n), Date.now());
      return;
    }
    if (n.trunk) { bane.plant(n.trunk, true); this.chapter.rebuilt?.(n.x, n.z); }
    if (n.kind === GIANT) {
      n.fell = this.time;
      game.sound?.from('knirk', [n.x, n.y + 1, n.z], { level: 1.1, rate: 0.7, reach: 9 });
    }
    if (n.kind === 0) bane.shed?.({ x: n.x, y: n.y + 2.2, z: n.z }, 16, 0.6);
  }

  // Slår på noe som er bygget og har fått skade.
  fix(from, way, far) {
    if (this.idle) return false;
    const part = this.chapter.hut?.struck(from, way, far);
    if (!part || !this.chapter.hut.mend(part)) return false;
    this.rest = REST;
    this.game.shudder?.(0.7, 60, 'R');
    return true;
  }

  // Klubba i hånden. building er om byggetavla er framme.
  carry(delta, hands, camera, building) {
    const { game, tool } = this;
    this.rest = Math.max(0, this.rest - delta);
    const { head } = game;
    this.look = (this.look ?? 0) - delta;
    if (this.look < 0) {
      this.look = 0.15;
      const worn = !this.idle && this.chapter.hut?.worn(head);
      this.wanted = !building && Boolean(this.nearest(head, NEAR) || (worn && worn.far < NEAR));
      if (this.wanted && !this.told.chop) { this.told.chop = true; if (this.stuff.kept) game.say(game.inVR ? 'Hit bamboo, vines and rocks.\nThen press A to build!' : 'Click bamboo, vines and rocks.\nThen press F to build!', 5); }
    }
    const busy = game.trip || game.scare || game.slings?.hanging || this.chapter.use?.resting || this.chapter.armedWith?.();
    const show = (this.wanted || this.chapter.wary || building || this.swing > 0) && !busy && !(game.inVR && (!hands.R || game.arms.hands.R.hung));
    this.out += ((show ? 1 : 0) - this.out) * Math.min(1, delta * 12);
    tool.visible = this.out > 0.05 && (!game.inVR || Boolean(hands.R));
    if (!tool.visible) { this.last = null; return; }
    tool.scale.setScalar(this.out);
    if (game.inVR) this.grip(hands.R); else this.wield(delta, camera);
    if (building || !show) { this.last = null; return; }
    // Farten til hodet måles mot kroppen, så det ikke slår bare fordi du går.
    const at = new THREE.Vector3(0, this.long, 0).applyQuaternion(tool.quaternion).add(tool.position);
    const own = at.clone().sub(head);
    if (this.last) this.speed.lerp(own.clone().sub(this.last).divideScalar(Math.max(delta, 0.001)), 0.6);
    this.last = own;
    if (this.rest) return;
    if (game.inVR) {
      const quick = this.speed.length();
      if (quick < FAST * 0.6) this.heard = false;
      else if (this.forged && quick > FAST * 1.2 && !this.heard) { this.heard = true; this.whoosh(); }
      if (quick < FAST || quick > 30) return;
      // Hele den ytterste delen av skaftet treffer, ikke bare tuppen.
      for (const part of [0, 0.3, 0.55]) if (this.chapter.smite?.(at.clone().lerp(tool.position, part), this.speed, 0.22, Math.min(1.4, quick / 5))) { this.rest = REST; return; }
      const n = this.nearest(at, 0.16);
      if (n) this.hit(n, at, Math.min(1, quick / 6)); else this.fix(at.clone().addScaledVector(this.speed, -0.04), this.speed.clone().normalize(), 0.4);
    } else if (this.swing && !this.struck && this.swing < STROKE * 0.55) {
      this.struck = true;
      if (this.chapter.smite?.(head.clone().addScaledVector(game.forward, 1.1), game.forward, this.sharp ? 1.6 : 1.1, 1)) return;
      const n = this.nearest(head, ARM, game.forward);
      if (n) this.hit(n, new THREE.Vector3(n.x, Math.min(n.y + KINDS[n.kind].tall * 0.7, Math.max(n.y + 0.3, head.y - 0.2)), n.z).lerp(head, 0.12)); else this.fix(head.clone(), game.forward.clone(), ARM);
    }
  }

  grip(hand) {
    const lift = hand.up ?? new THREE.Vector3(0, 1, 0);
    hand.thumb = hand.direction.clone().multiplyScalar(Math.cos(TILT)).addScaledVector(lift, Math.sin(TILT)).normalize();
    hand.fingers = hand.direction.clone().addScaledVector(hand.thumb, -hand.direction.dot(hand.thumb)).normalize();
    hand.hold = 1;
    this.tool.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(hand.fingers, hand.thumb, new THREE.Vector3().crossVectors(hand.fingers, hand.thumb)));
    fistAt('R', hand, hand.fingers, hand.thumb, 1, this.tool.position);
  }

  wield(delta, camera) {
    this.swing = Math.max(0, this.swing - delta);
    const t = this.swing ? 1 - this.swing / STROKE : 0;
    const lean = t < 0.3 ? 0.7 * (t / 0.3) : t < 0.55 ? 0.7 - 2 * ((t - 0.3) / 0.25) : -1.3 * (1 - (t - 0.55) / 0.45);
    this.tool.position.set(0.32, -0.42 + 0.12 * Math.sin(Math.PI * t), -0.52).applyMatrix4(camera.matrixWorld);
    const q = camera.getWorldQuaternion(new THREE.Quaternion());
    this.tool.quaternion.setFromEuler(new THREE.Euler(-0.4 + lean, 0, 0.14)).premultiply(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2));
  }

  update(delta) {
    this.time += delta;
    this.marks.update(delta);
    const { head } = this.game;
    let moved = false;
    for (const [key, when] of drained) {
      if (Date.now() - when < SLOW * 1000) continue;
      drained.delete(key);
      const n = this.timber.find((t) => spot(t) === key);
      if (n) Object.assign(n, { left: KINDS[TIMBER].hits, loads: LOADS });
    }
    for (const n of this.nodes) {
      if (this.time - n.shaken < 0.45) moved = true;
      if (n.left <= 0) {
        const lying = n.fell === undefined ? 1 : this.time - n.fell - FELL;
        if (lying < LIE) {
          moved = true;
          if (lying > 0 && !n.landed) this.landed(n);
        } else if (n.up > 0) { n.up = Math.max(0, n.up - delta * 5); moved = true; } else if (this.time - n.gone > BACK && gap(n, head) > 4) this.regrow(n);
      } else if (n.up < 1) { n.up = Math.min(1, n.up + delta * 0.5); moved = true; }
    }
    if (moved || gap(this.seen, head) > 1) this.place();
    if (!moved && this.moved) this.chapter.hut.redraw ||= this.chapter.hut.time + 0.3; // skyggene, når alt er rolig igjen
    this.moved = moved;
  }

  landed(n) {
    n.landed = true;
    const { game, bane } = this;
    for (const far of [2.5, 5, 7.5]) {
      const [x, z] = [n.x + Math.sin(n.way) * far, n.z + Math.cos(n.way) * far];
      const y = bane.groundAt(x, z);
      game.world.puffs?.ring(x, y + 0.2, z, 0.6, { many: 4, size: 0.5, seconds: 1, up: 0.3 });
      bane.shed?.({ x, y: y + 0.6, z }, 12, 0.9);
    }
    game.sound?.from('kroppsfall', [n.x + Math.sin(n.way) * 4, n.y + 0.5, n.z + Math.cos(n.way) * 4], { level: 1.2, rate: 0.75, reach: 9 });
    if (gap(n, game.head) < 9) game.shudder?.(0.8, 180);
  }

  // På en plass der det er bygget, vokser det ikke ut igjen.
  regrow(n) {
    if (this.chapter.hut?.covers(n.x, n.z)) { n.gone = this.time; return; }
    n.left = KINDS[n.kind].hits;
    n.fell = n.landed = undefined;
    if (n.trunk) { this.bane.plant(n.trunk); this.chapter.rebuilt?.(n.x, n.z); }
  }

  dispose() { for (const { mesh } of this.kinds) { mesh.removeFromParent(); mesh.geometry.dispose(); } this.tool.removeFromParent(); }
}
