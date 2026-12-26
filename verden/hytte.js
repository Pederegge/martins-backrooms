// Basen du bygger selv i den store jungelen. Delene klikker på plass i et rutenett av fliser på to meter, i seks høyder.
// A (F på skjerm) tar fram byggetavla. Høyre avtrekker setter ned, og venstre tar bort. Alt lagres i nettleseren, og ingenting raser.
import * as THREE from 'three';
import { rich } from './dagslys.js';
import { Pile, gritMany } from './ruinlys.js';
import { TESTING } from './tester.js';
import { GLADE, HOMES } from './villmark.js';

const own = (key) => (TESTING ? `${key}.test` : key);
const STORE = own('chimps.base');
const { x: X0, z: Z0, n: N, tile: T, base: BASE } = GLADE;
export const LEVELS = 6;
const HIGH = 2;          // meter mellom etasjene
const MOST = 260;        // så mange deler er det plass til
const REACH = 9;         // så langt unna kan du bygge
const RISE = 0.22;       // sekunder en ny del bruker på å komme på plass

const read = () => { try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; } };
const heightOf = (k) => (k ? BASE + k * HIGH : BASE + 0.12);

// --- Formene. Midten av flisa er null, og høyden er gulvet den står på. Vegger står langs x. ---

const WOOD = [0.95, 0.82, 0.64];
const DARK = [0.55, 0.44, 0.33];
const STRAW = [1.7, 1.35, 0.6];
const shade = (c, k) => c.map((v) => v * k);
const wob = (n) => { const s = Math.sin(n * 91.7) * 43758.5453; return s - Math.floor(s); };

// En banan av gull.
function golden(p, matrix) {
  const line = new THREE.CatmullRomCurve3([[-0.2, 0.42], [0.08, 0.58], [0.2, 0.9], [0.12, 1.25], [-0.12, 1.5]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const g = new THREE.TubeGeometry(line, 18, 1, 10);
  const at = g.attributes.position;
  for (let k = 0; k < at.count; k++) { const t = Math.floor(k / 11) / 18; const c = line.getPointAt(t); const r = 0.03 + 0.13 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.88)) ** 0.6; at.setXYZ(k, c.x + (at.getX(k) - c.x) * r, c.y + (at.getY(k) - c.y) * r, at.getZ(k) * r); }
  g.computeVertexNormals();
  p.add(g, matrix, [4.2, 2.9, 0.45], 0.02);
}

export const SHAPES = {
  gulv(p) {
    for (let i = 0; i < 6; i++) p.box([(i - 2.5) * 0.333, -0.05, 0.02 * (wob(i) - 0.5)], [0.322, 0.1, 1.98], { tint: shade(WOOD, 0.82 + 0.3 * wob(i)) });
    for (const z of [-0.8, 0.8]) p.box([0, -0.16, z], [1.98, 0.12, 0.14], { tint: DARK });
  },
  vegg(p) {
    // Stokker med et vindu i midten.
    for (let i = 0; i < 8; i++) {
      const y = 0.125 + i * 0.25;
      const c = shade(WOOD, 0.75 + 0.3 * wob(i + 4));
      if (i > 2 && i < 6) for (const s of [-1, 1]) p.tube([s, y, 0], [s * 0.42, y, 0], 0.125, c, 9); else p.tube([-1, y, 0], [1, y, 0], 0.125, c, 9);
    }
    for (const s of [-1, 1]) p.box([s * 0.42, 1.125, 0], [0.08, 0.8, 0.3], { tint: DARK });
    for (const y of [0.74, 1.51]) p.box([0, y, 0], [0.94, 0.07, 0.34], { tint: DARK });
  },
  dor(p) {
    for (let i = 0; i < 8; i++) {
      const y = 0.125 + i * 0.25;
      const c = shade(WOOD, 0.75 + 0.3 * wob(i + 14));
      if (i < 6) for (const s of [-1, 1]) p.tube([s, y, 0], [s * 0.64, y, 0], 0.125, c, 9); else p.tube([-1, y, 0], [1, y, 0], 0.125, c, 9);
    }
    for (const s of [-1, 1]) p.box([s * 0.62, 0.76, 0], [0.08, 1.52, 0.32], { tint: DARK });
    p.box([0, 1.54, 0], [1.34, 0.08, 0.34], { tint: DARK });
  },
  rekkverk(p) {
    for (const x of [-0.95, 0, 0.95]) p.tube([x, -0.1, 0], [x, 0.62, 0], 0.05, DARK, 8);
    for (const y of [0.3, 0.56]) p.tube([-1, y, 0], [1, y, 0], 0.035, [1.3, 1.05, 0.72], 7);
  },
  stige(p) {
    for (const s of [-1, 1]) p.tube([s * 0.36, -0.02, 0], [s * 0.36, 2.35, 0], 0.045, DARK, 8);
    for (let i = 0; i < 8; i++) p.tube([-0.42, 0.2 + i * 0.27, 0], [0.42, 0.2 + i * 0.27, 0], 0.035, WOOD, 7);
  },
  trapp(p) { // opp mot minus z
    for (let i = 0; i < 8; i++) p.box([0, 0.22 + i * 0.25, 0.875 - i * 0.25], [1.5, 0.07, 0.3], { tint: shade(WOOD, 0.8 + 0.3 * wob(i)) });
    for (const s of [-1, 1]) p.box([s * 0.76, 1, 0], [0.09, 0.2, 2.86], { turn: new THREE.Matrix4().makeRotationX(Math.PI / 4), tint: DARK });
  },
  tak(p) { // stiger mot minus z
    const turn = new THREE.Matrix4().makeRotationX(Math.atan2(1.2, 2));
    for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) {
      const t = (i + 0.5) / 7;
      p.box([(j - 2.5) * 0.345 + 0.05 * (i % 2 - 0.5), 1.2 * t + 0.035 * (j % 2) - 0.05, 1.04 - 2.08 * t], [0.36, 0.05, 0.46], { turn, tint: shade(STRAW, 0.6 + 0.5 * wob(i * 7 + j)) });
    }
    for (const s of [-0.8, 0.8]) p.box([s, 0.48, 0], [0.1, 0.1, 2.3], { turn, tint: DARK });
  },
  huske(p) {
    for (const s of [-1, 1]) { p.tube([s * 0.92, -0.05, 0.5], [s * 0.92, 3.5, 0], 0.07, DARK, 8); p.tube([s * 0.92, -0.05, -0.5], [s * 0.92, 3.5, 0], 0.07, DARK, 8); }
    p.tube([-1.05, 3.5, 0], [1.05, 3.5, 0], 0.08, WOOD, 9);
  },
  sprett(p) {
    p.add(new THREE.CylinderGeometry(0.86, 0.86, 0.04, 26), new THREE.Matrix4().makeTranslation(0, 0.26, 0), [0.4, 0.95, 1.5], 0.3);
    p.add(new THREE.CylinderGeometry(0.42, 0.42, 0.045, 22), new THREE.Matrix4().makeTranslation(0, 0.262, 0), [1.9, 1.7, 1.3], 0.3);
    p.add(new THREE.TorusGeometry(0.9, 0.055, 8, 28).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 0.25, 0), [2, 0.45, 0.25], 0.3);
    for (let i = 0; i < 6; i++) { const a = i * 1.047; p.tube([Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9], [Math.cos(a) * 0.9, 0.26, Math.sin(a) * 0.9], 0.045, DARK, 7); }
  },
  lykt(p) {
    p.tube([0, 0, 0], [0, 1.25, 0], 0.045, DARK, 8);
    p.tube([0, 1.22, 0], [0.3, 1.22, 0], 0.03, DARK, 7);
    p.box([0.3, 1.14, 0], [0.17, 0.025, 0.17], { tint: DARK });
    p.box([0.3, 0.86, 0], [0.17, 0.025, 0.17], { tint: DARK });
    for (const a of [-1, 1]) for (const b of [-1, 1]) p.box([0.3 + a * 0.07, 1, b * 0.07], [0.015, 0.28, 0.015], { tint: DARK });
    p.add(new THREE.SphereGeometry(0.055, 10, 8), new THREE.Matrix4().makeTranslation(0.3, 0.98, 0), [16, 11, 5], 0.02);
  },
  flagg(p) {
    p.tube([0, 0, 0], [0, 2.6, 0], 0.04, WOOD, 8);
    p.add(new THREE.SphereGeometry(0.07, 10, 8), new THREE.Matrix4().makeTranslation(0, 2.64, 0), [2.6, 1.9, 0.4], 0.02);
    for (let i = 0; i < 6; i++) { // duken bølger
      const at = (t) => [0.04 + t * 0.95, 0, 0.09 * Math.sin(t * 6)];
      const [a, b] = [at(i / 6), at((i + 1) / 6)];
      const [ha, hb] = [0.33 * (1 - (i / 6) * 0.75), 0.33 * (1 - ((i + 1) / 6) * 0.75)];
      const q = [[a[0], 2.2 - ha, a[2]], [b[0], 2.2 - hb, b[2]], [b[0], 2.2 + hb, b[2]], [a[0], 2.2 + ha, a[2]]];
      p.quad(...q, i % 2 ? [2.6, 1.8, 0.35] : [2.2, 0.5, 0.25], null, 0.04);
    }
  },
  krystall(p) {
    for (let i = 0; i < 7; i++) {
      const [a, h] = [i * 2.4, 0.4 + 0.55 * wob(i * 3)];
      const r = i ? 0.2 : 0;
      p.add(new THREE.CylinderGeometry(0.001, h * 0.17, h, 6).toNonIndexed(), new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * r, h * 0.42, Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(a) * 0.5 * (i ? 1 : 0), 0, -Math.cos(a) * 0.5 * (i ? 1 : 0))), new THREE.Vector3(1, 1, 1)), [1.2, 6, 7.5], 0.05);
    }
  },
  banan(p) {
    p.box([0, 0.15, 0], [0.8, 0.3, 0.8], { tint: [0.7, 0.68, 0.62] });
    p.box([0, 0.34, 0], [0.6, 0.1, 0.6], { tint: [0.85, 0.82, 0.74] });
    golden(p, new THREE.Matrix4());
  },
  // Den man finner i jungelen, i håndstørrelse og med midten i null.
  gull(p) { golden(p, new THREE.Matrix4().makeScale(0.32, 0.32, 0.32).multiply(new THREE.Matrix4().makeTranslation(0, -0.95, 0))); },
  konge(p) {
    // En apekonge skåret i tre, med krone.
    const ball = (x, y, z, sx, sy, sz, c) => p.add(new THREE.SphereGeometry(1, 14, 10), new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z), c, 0.4);
    p.box([0, 0.12, 0], [1.1, 0.24, 1.1], { tint: [0.7, 0.68, 0.62] });
    ball(0, 0.75, 0, 0.42, 0.52, 0.36, WOOD);
    ball(0, 1.42, 0.04, 0.34, 0.33, 0.32, WOOD);
    ball(0, 1.36, 0.26, 0.24, 0.2, 0.16, [1.6, 1.3, 0.95]);
    for (const s of [-1, 1]) {
      ball(s * 0.36, 1.46, 0, 0.11, 0.13, 0.06, [1.5, 1.2, 0.9]);
      ball(s * 0.12, 1.5, 0.3, 0.05, 0.065, 0.05, [0.1, 0.09, 0.08]);
      p.tube([s * 0.4, 1.0, 0.05], [s * 0.52, 0.45, 0.28], 0.12, WOOD, 9);
      ball(s * 0.3, 0.34, 0.28, 0.2, 0.14, 0.26, WOOD);
    }
    p.add(new THREE.CylinderGeometry(0.27, 0.24, 0.12, 12), new THREE.Matrix4().makeTranslation(0, 1.76, 0.02), [4.2, 2.9, 0.45], 0.02);
    for (let i = 0; i < 6; i++) p.add(new THREE.ConeGeometry(0.07, 0.2, 5), new THREE.Matrix4().makeTranslation(Math.cos(i * 1.047) * 0.22, 1.9, 0.02 + Math.sin(i * 1.047) * 0.22), [4.2, 2.9, 0.45], 0.02);
  },
};

// at er hvor delen hører til: et gulv, en kant mellom to fliser, eller midt på en flis. need er hvor mange gullbananer den koster å låse opp.
export const PARTS = [
  { kind: 'gulv', name: 'Floor', at: 'gulv' }, { kind: 'vegg', name: 'Wall', at: 'kant' }, { kind: 'dor', name: 'Door', at: 'kant' }, { kind: 'rekkverk', name: 'Fence', at: 'kant' }, { kind: 'stige', name: 'Ladder', at: 'kant' },
  { kind: 'trapp', name: 'Stairs', at: 'flis' }, { kind: 'tak', name: 'Roof', at: 'flis' }, { kind: 'huske', name: 'Swing', at: 'flis' }, { kind: 'sprett', name: 'Trampoline', at: 'flis' }, { kind: 'lykt', name: 'Lantern', at: 'flis' },
  { kind: 'flagg', name: 'Flag', at: 'flis' }, { kind: 'krystall', name: 'Crystal', at: 'flis', need: 3 }, { kind: 'banan', name: 'Gold banana', at: 'flis', need: 6 }, { kind: 'konge', name: 'Ape king', at: 'flis', need: 9 },
];
const PART = Object.fromEntries(PARTS.map((p) => [p.kind, p]));
const COLS = 5;

// Slik er basen første gang: et lite dekk rundt et tre, med stige og lykt.
const FIRST = [['gulv', 2, 2, 1, 0], ['gulv', 3, 2, 1, 0], ['gulv', 2, 3, 1, 0], ['gulv', 3, 3, 1, 0], ['stige', 4, 3, 0, 1], ['rekkverk', 2, 2, 1, 0], ['rekkverk', 2, 2, 1, 1], ['lykt', 2, 2, 1, 0]];

// En kant med d = 0 ligger langs x på nordsiden av flisa, og med d = 1 langs z på vestsiden. For fliser er d hvilken vei delen vender, 0 til 3.
const slotOf = ([kind, i, j, k, d]) => `${PART[kind].at === 'kant' ? `kant${d}` : PART[kind].at} ${i} ${j} ${k}`;

const up = new THREE.Vector3(0, 1, 0);

export class Hut {
  constructor(chapter, bananas) {
    const { game, bane } = chapter;
    Object.assign(this, { chapter, game, bane, bananas, parts: new Map(), on: false, chosen: 0, swings: [], lights: [], time: 0, wait: 0 });
    this.group = new THREE.Group();
    chapter.group.add(this.group);
    this.material = rich(gritMany(bane.scenery.plank, { pale: 0.5, bright: 2.3 }), { relief: 0.02, moss: 0.05, worn: 0.25 });
    this.kinds = {};
    for (const { kind } of PARTS) {
      const pile = new Pile();
      SHAPES[kind](pile);
      const base = pile.geometry();
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index;
      for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
      for (const [name, size] of [['place', 4], ['turn', 4], ['tone', 1]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(MOST * size), size));
      g.instanceCount = 0;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(X0 + N, BASE + 6, Z0 + N), 21);
      const mesh = new THREE.Mesh(g, this.material);
      const cast = new THREE.InstancedMesh(base, new THREE.MeshBasicMaterial(), MOST);
      cast.count = 0;
      this.group.add(mesh);
      bane.castToo(cast);
      this.kinds[kind] = { base, mesh, cast, list: [] };
    }
    // Stolpene som bærer gulv i løse lufta.
    this.posts = this.pole();
    this.ghost = this.phantom();
    this.board = this.palette();
    const kept = read();
    const list = Array.isArray(kept?.parts) ? kept.parts.filter((p) => this.sound(p)) : FIRST;
    for (const p of list.slice(0, MOST)) this.put(p);
    this.settle();
    if (!game.inVR) addEventListener('wheel', this.wheel = (e) => { if (this.on) this.step(Math.sign(e.deltaY)); }, { passive: true });
  }

  // Er det en del vi kjenner, på et sted som finnes? Fila kan være skrevet av en eldre utgave.
  sound(p) {
    if (!Array.isArray(p) || p.length !== 5 || !Object.hasOwn(PART, p[0]) || !p.slice(1).every(Number.isInteger)) return false;
    const [kind, i, j, k, d] = p;
    const edge = PART[kind].at === 'kant';
    const [ex, ez] = edge ? [d === 1 ? 1 : 0, d === 0 ? 1 : 0] : [0, 0];
    return i >= 0 && j >= 0 && i < N + ex && j < N + ez && k >= 0 && k < LEVELS && d >= 0 && d < (edge ? 2 : 4);
  }

  pole() {
    const p = new Pile();
    p.tube([0, 0, 0], [0, 1, 0], 0.08, DARK, 8);
    const base = p.geometry();
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
    for (const [name, size] of [['place', 4], ['turn', 4], ['tone', 1]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(400 * size), size));
    g.instanceCount = 0;
    const material = rich(gritMany(this.bane.scenery.plank, { pale: 0.5, bright: 2.3 }), { relief: 0.02, moss: 0.3, worn: 0.3 });
    // Her er place.w hvor lang stolpen er, og ikke hvor stor.
    material.vertexShader = material.vertexShader.replace('position * place.w', 'position * vec3(1.0, place.w, 1.0)');
    const mesh = new THREE.Mesh(g, material);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  // --- Hvor delene står ---

  pose([kind, i, j, k, d]) {
    const { at } = PART[kind];
    const y = heightOf(k);
    if (at === 'kant') return { at: [X0 + (i + (d ? 0 : 0.5)) * T, k ? y : BASE, Z0 + (j + (d ? 0.5 : 0)) * T], turn: d ? Math.PI / 2 : 0 };
    return { at: [X0 + (i + 0.5) * T, at === 'gulv' ? y : this.parts.has(`gulv ${i} ${j} ${k}`) || k ? y : BASE, Z0 + (j + 0.5) * T], turn: -d * (Math.PI / 2) };
  }

  // Det man kan stå på, gå i og klatre på.
  body(part, gone = false) {
    const [kind, i, j, k, d] = part;
    const { bane } = this;
    const { at: [x, y, z] } = part.pose ?? this.pose(part);
    if (!gone) {
      const flat = (h, more = {}) => ({ x0: x - 1, x1: x + 1, z0: z - 1, z1: z + 1, h0: h, h1: h, along: 'x', solid: false, ...more });
      const slope = (rise) => ({ ...flat(y), ...(d % 2 ? { along: 'x', h0: d === 1 ? y : y + rise, h1: d === 1 ? y + rise : y } : { along: 'z', h0: d === 0 ? y + rise : y, h1: d === 0 ? y : y + rise }) });
      const panel = (from, to, lo, hi, more = {}) => ({ ax: d ? x : x + from, bx: d ? x : x + to, az: d ? z + from : z, bz: d ? z + to : z, lo, hi, ...more });
      part.held = {
        gulv: () => [['lay', flat(y)]],
        trapp: () => [['lay', slope(HIGH)]],
        tak: () => [['lay', slope(1.2)]],
        sprett: () => [['lay', { ...flat(y + 0.28), x0: x - 0.8, x1: x + 0.8, z0: z - 0.8, z1: z + 0.8, bounce: true }]],
        vegg: () => [['raise', panel(-1, 1, y, y + HIGH)]],
        dor: () => [['raise', panel(-1, -0.66, y, y + HIGH)], ['raise', panel(0.66, 1, y, y + HIGH)]],
        rekkverk: () => [['raise', panel(-1, 1, y, y + 0.6)]],
        stige: () => [['raise', panel(-0.42, 0.42, y, y + HIGH, { ladder: true, more: 0.4 })]],
        konge: () => [['plant', { x, z, r: 0.45, top: y + 1.8, low: y - 0.1, stand: true }]],
        banan: () => [['plant', { x, z, r: 0.35, top: y + 0.42, low: y - 0.1, stand: true }]],
      }[kind]?.() ?? [];
    }
    for (const [how, thing] of part.held) bane[how](thing, gone);
  }

  put(part, fresh = false) {
    const key = slotOf(part);
    if (this.parts.has(key) || this.parts.size >= MOST) return false;
    part.pose = this.pose(part);
    this.parts.set(key, part);
    part.born = fresh ? this.time : -9;
    this.body(part);
    return true;
  }

  drop(part) {
    this.body(part, true);
    this.parts.delete(slotOf(part));
  }

  // Tegner alt på nytt etter en endring, og lagrer. Skyggene kommer litt etter.
  settle(save = false) {
    const spin = new THREE.Quaternion();
    const matrix = new THREE.Matrix4();
    for (const k of Object.values(this.kinds)) k.list = [];
    for (const p of this.parts.values()) this.kinds[p[0]].list.push(p);
    for (const { mesh, cast, list } of Object.values(this.kinds)) {
      const { place, turn, tone } = mesh.geometry.attributes;
      list.forEach((p, n) => {
        spin.setFromAxisAngle(up, p.pose.turn);
        place.setXYZW(n, ...p.pose.at, 1);
        turn.setXYZW(n, spin.x, spin.y, spin.z, spin.w);
        tone.setX(n, 0.88 + 0.24 * wob(p[1] * 3 + p[2] * 7 + p[3]));
        cast.setMatrixAt(n, matrix.makeRotationFromQuaternion(spin).setPosition(...p.pose.at));
      });
      mesh.geometry.instanceCount = cast.count = list.length;
      mesh.visible = list.length > 0;
      for (const a of [place, turn, tone, cast.instanceMatrix]) a.needsUpdate = true;
    }
    this.prop();
    this.lights = [...this.parts.values()].filter((p) => p[0] === 'lykt' || p[0] === 'krystall').map((p) => {
      const [x, y, z] = p.pose.at;
      const lamp = p[0] === 'lykt';
      const out = lamp ? 0.3 : 0;
      return { at: [x + Math.cos(p.pose.turn) * out, y + (lamp ? 0.98 : 0.6), z - Math.sin(p.pose.turn) * out], tint: lamp ? [2.3, 1.25, 0.5] : [0.3, 1.5, 1.8], reach: 7 };
    });
    const swings = [...this.parts.values()].filter((p) => p[0] === 'huske').map((p) => ({ x: p.pose.at[0], y: p.pose.at[1] + 3.46, z: p.pose.at[2], long: 2.6, wide: 0.5, way: p[4] % 2 ? [1, 0] : [0, 1], phase: p[1] }));
    const same = swings.length === this.swings.length && swings.every((s, i) => s.x === this.swings[i].x && s.y === this.swings[i].y && s.z === this.swings[i].z);
    this.swings = swings;
    if (!same) this.chapter.hang(swings);
    this.chapter.relamp();
    this.redraw = this.time + 0.35;
    if (!save) return;
    this.chapter.rebuilt();
    try { localStorage.setItem(STORE, JSON.stringify({ parts: [...this.parts.values()].map((p) => p.slice(0, 5)) })); } catch { /* da er basen borte neste gang, men du kan bygge videre nå */ }
  }

  // Stolper under gulv der det ikke er noe under hjørnet.
  prop() {
    const { place, turn, tone } = this.posts.geometry.attributes;
    const done = new Set();
    let n = 0;
    const floor = (i, j, k) => this.parts.has(`gulv ${i} ${j} ${k}`);
    const around = (i, j, k) => floor(i, j, k) || floor(i - 1, j, k) || floor(i, j - 1, k) || floor(i - 1, j - 1, k);
    const tree = (i, j) => HOMES.some(([a, b]) => a === i && b === j);
    for (const [kind, i, j, k] of this.parts.values()) {
      if (kind !== 'gulv' || !k) continue;
      for (const [a, b] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) {
        const key = `${a} ${b} ${k}`;
        if (done.has(key) || tree(a, b) || n >= 400) continue;
        done.add(key);
        let low = k - 1;
        while (low > 0 && !around(a, b, low)) low--;
        const y = low ? heightOf(low) : BASE - 0.3;
        place.setXYZW(n, X0 + a * T, y, Z0 + b * T, heightOf(k) - 0.1 - y);
        turn.setXYZW(n, 0, 0, 0, 1);
        tone.setX(n++, 1);
      }
    }
    this.posts.geometry.instanceCount = n;
    this.posts.visible = n > 0;
    for (const a of [place, turn, tone]) a.needsUpdate = true;
  }

  // --- Å finne plassen du sikter på ---

  // Kan delen stå her? Den må henge sammen med noe, men i første etasje holder stolpene den oppe.
  fits(part) {
    if (!this.sound(part) || this.parts.has(slotOf(part))) return false;
    const [kind, i, j, k, d] = part;
    const { at } = PART[kind];
    const floor = (a, b, c) => this.parts.has(`gulv ${a} ${b} ${c}`);
    const edge = (e, a, b, c) => ['vegg', 'dor'].includes(this.parts.get(`kant${e} ${a} ${b} ${c}`)?.[0]);
    if (at === 'gulv') {
      if (k < 2) return true;
      return floor(i + 1, j, k) || floor(i - 1, j, k) || floor(i, j + 1, k) || floor(i, j - 1, k) || edge(0, i, j, k - 1) || edge(0, i, j + 1, k - 1) || edge(1, i, j, k - 1) || edge(1, i + 1, j, k - 1)
        || HOMES.some(([a, b]) => (a === i || a === i + 1) && (b === j || b === j + 1)) || [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => this.parts.get(`flis ${i + a} ${j + b} ${k - 1}`)?.[0] === 'trapp');
    }
    if (at === 'kant') return !k || floor(i, j, k) || floor(i - (d ? 1 : 0), j - (d ? 0 : 1), k) || edge(d, i, j, k - 1);
    const tree = HOMES.some(([a, b]) => (a === i || a === i + 1) && (b === j || b === j + 1));
    if (kind === 'huske' && tree) return false;
    if (kind === 'tak') return !k || floor(i, j, k) || edge(0, i, j, k - 1) || edge(0, i, j + 1, k - 1) || edge(1, i, j, k - 1) || edge(1, i + 1, j, k - 1) || floor(i, j, k - 1);
    return !k || floor(i, j, k);
  }

  // Midten av plassen, der siktet måles.
  middle(part) {
    const { at: [x, y, z] } = this.pose(part);
    return [x, y + { gulv: 0, kant: part[0] === 'rekkverk' ? 0.3 : 0.9, flis: 0.35 }[PART[part[0]].at], z];
  }

  // Den ledige plassen som er nærmest det du peker på.
  aimed(from, way) {
    const { kind, at } = PARTS[this.chosen];
    // Trapper og tak stiger bort fra deg.
    const facing = Math.abs(way.x) > Math.abs(way.z) ? (way.x > 0 ? 1 : 3) : way.z > 0 ? 2 : 0;
    const [ci, cj, r] = [Math.floor((from.x - X0) / T), Math.floor((from.z - Z0) / T), Math.ceil(REACH / T)];
    let best = null;
    for (let k = 0; k < LEVELS; k++) {
      if (Math.abs(heightOf(k) - from.y) > REACH) continue;
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) for (const d of at === 'kant' ? [0, 1] : [at === 'gulv' ? 0 : facing]) {
        const part = [kind, i, j, k, d];
        if (!this.sound(part)) continue;
        const [x, y, z] = this.middle(part);
        const [dx, dy, dz] = [x - from.x, y - from.y, z - from.z];
        const far = Math.hypot(dx, dy, dz);
        if (far > REACH || far < 0.5) continue;
        const along = (dx * way.x + dy * way.y + dz * way.z) / far;
        if (along < 0.86) continue;
        // Avstanden fra siktelinjen teller mest. Er to plasser like gode, vinner den nærmeste.
        const score = Math.acos(Math.min(1, along)) * (1 + 0.12 * far) + 0.022 * far;
        if (best && score >= best.score) continue;
        if (!this.fits(part)) continue;
        best = { part, score };
      }
    }
    return best?.part ?? null;
  }

  // Delen strålen treffer først.
  struck(from, way) {
    const ray = new THREE.Ray(from.clone(), way.clone().normalize());
    const box = new THREE.Box3();
    const hit = new THREE.Vector3();
    let best = null;
    for (const p of this.parts.values()) {
      const [x, y, z] = p.pose.at;
      const { at } = PART[p[0]];
      const wide = at === 'kant' ? [p[4] ? 0.14 : 1, p[4] ? 1 : 0.14] : at === 'gulv' || ['trapp', 'tak', 'sprett', 'huske'].includes(p[0]) ? [1, 1] : [0.42, 0.42];
      const [lo, hi] = { gulv: [-0.15, 0.02], rekkverk: [0, 0.65], trapp: [0, 1.6], tak: [0, 1.1], sprett: [0, 0.3], lykt: [0, 1.3], krystall: [0, 0.9], huske: [0, 3.5], flagg: [0, 2.6] }[p[0]] ?? [0, 1.9];
      box.min.set(x - wide[0], y + lo, z - wide[1]);
      box.max.set(x + wide[0], y + hi, z + wide[1]);
      if (!ray.intersectBox(box, hit)) continue;
      const far = hit.distanceTo(from) + (box.containsPoint(from) ? 3 : 0);
      if (far < REACH && far < (best?.far ?? Infinity)) best = { p, far };
    }
    if (best) return best.p;
    // Traff den ingen, tas den som er nærmest siktet.
    for (const p of this.parts.values()) {
      const [dx, dy, dz] = this.middle(p).map((v, i) => v - from.getComponent(i));
      const far = Math.hypot(dx, dy, dz);
      const off = Math.acos(Math.min(1, (dx * way.x + dy * way.y + dz * way.z) / far));
      if (far < REACH && off < 0.22 && off < (best?.far ?? Infinity)) best = { p, far: off };
    }
    return best?.p ?? null;
  }

  // --- Tavla og skyggen av det du skal sette ned ---

  phantom() {
    const g = new THREE.Group();
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uTint: { value: new THREE.Vector3(0.25, 0.9, 0.35) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN, vV; varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * normal; vV = cameraPosition - w.xyz; vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec3 uTint; uniform float uTime; varying vec3 vN, vV; varying float vY; void main() { float rim = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uTint * (0.2 + 0.7 * rim * rim + 0.08 * sin(vY * 9.0 - uTime * 3.0)), 1.0); }',
    });
    const mesh = new THREE.Mesh(this.kinds.gulv.base, material);
    mesh.renderOrder = 15;
    g.add(mesh);
    g.visible = false;
    this.group.add(g);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.006, 1, 6).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: '#8dffa0', transparent: true, opacity: 0.55, depthWrite: false }));
    this.beam.renderOrder = 15;
    this.beam.visible = false;
    this.group.add(this.beam);
    return Object.assign(g, { mesh, material });
  }

  palette() {
    const { renderer } = this.bane.scenery;
    const rows = Math.ceil(PARTS.length / COLS);
    const [W, H] = [640, 128 * rows + 90];
    // Små bilder av hver del, tegnet én gang.
    const shots = [];
    const target = new THREE.WebGLRenderTarget(112, 112);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
    const lit = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 tint; varying vec3 vN, vT; void main() { vN = normal; vT = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vN, vT; void main() { float l = 0.42 + 0.58 * max(dot(normalize(vN), normalize(vec3(0.5, 0.8, 0.6))), 0.0); vec3 c = vT * l * 0.62; gl_FragColor = vec4(pow(c / (1.0 + 0.35 * c), vec3(0.6)), 1.0); }',
    });
    const [before, xr, clear, alpha] = [renderer.getRenderTarget(), renderer.xr.enabled, renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha()];
    renderer.xr.enabled = false;
    renderer.setClearColor(0, 0);
    const pixels = new Uint8Array(112 * 112 * 4);
    for (const { kind } of PARTS) {
      const mesh = new THREE.Mesh(this.kinds[kind].base, lit);
      scene.add(mesh);
      mesh.geometry.computeBoundingBox();
      const { min, max } = mesh.geometry.boundingBox;
      const mid = min.clone().add(max).multiplyScalar(0.5);
      const size = max.distanceTo(min);
      camera.position.copy(mid).add(new THREE.Vector3(0.55, 0.5, 0.85).normalize().multiplyScalar(size * 1.75));
      camera.lookAt(mid);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, 112, 112, pixels);
      const c = Object.assign(document.createElement('canvas'), { width: 112, height: 112 });
      const data = new ImageData(112, 112);
      for (let y = 0; y < 112; y++) data.data.set(pixels.subarray((111 - y) * 448, (112 - y) * 448), y * 448);
      c.getContext('2d').putImageData(data, 0, 0);
      shots.push(c);
      scene.remove(mesh);
    }
    renderer.setRenderTarget(before);
    renderer.xr.enabled = xr;
    renderer.setClearColor(clear, alpha);
    target.dispose();
    lit.dispose();
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const [w, h] = [0.36, (0.36 * H) / W];
    const wood = new THREE.MeshBasicMaterial({ color: '#3a2a1a' });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.014), [wood, wood, wood, wood, new THREE.MeshBasicMaterial({ map }), wood]);
    mesh.visible = false;
    this.group.add(mesh);
    return Object.assign(mesh, { canvas, map, shots, w, h, W, H, rows });
  }

  drawBoard() {
    const { canvas, map, shots, W, H } = this.board;
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#5b4028';
    pen.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { pen.fillStyle = `rgba(${i % 2 ? '0,0,0' : '255,230,190'},.05)`; pen.fillRect(0, (i * 53) % H, W, 2 + (i % 5)); }
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    PARTS.forEach((p, n) => {
      const [x, y] = [(n % COLS) * 128, Math.floor(n / COLS) * 128];
      const open = this.open(n);
      pen.fillStyle = n === this.chosen ? '#ffcf4a' : 'rgba(0,0,0,.28)';
      pen.beginPath();
      pen.roundRect(x + 5, y + 5, 118, 118, 16);
      pen.fill();
      pen.globalAlpha = open ? 1 : 0.25;
      pen.drawImage(shots[n], x + 8, y + 8);
      pen.globalAlpha = 1;
      if (open) return;
      // Låst: så mange gullbananer må du finne.
      pen.fillStyle = '#ffd84a';
      pen.font = '900 52px ui-rounded, system-ui, sans-serif';
      pen.fillText(String(p.need), x + 50, y + 66);
      pen.strokeStyle = '#ffd84a';
      pen.lineWidth = 11;
      pen.lineCap = 'round';
      pen.beginPath();
      pen.arc(x + 74, y + 54, 22, -0.1, 1.5);
      pen.stroke();
    });
    pen.fillStyle = '#ffeec4';
    pen.font = '800 50px ui-rounded, system-ui, sans-serif';
    const p = PARTS[this.chosen];
    pen.fillText(this.open(this.chosen) ? p.name : `Find ${p.need} bananas`, W / 2, H - 44, W - 40);
    map.needsUpdate = true;
  }

  open(n) { return (PARTS[n].need ?? 0) <= this.bananas.size; }

  choose(n) {
    if (n === this.chosen) return;
    this.chosen = n;
    this.spot = null;
    this.drawBoard();
    this.game.sound?.once('knapp');
    this.game.shudder?.(0.3, 25, 'R');
  }

  step(by) { this.choose((this.chosen + by + PARTS.length) % PARTS.length); }

  // --- Knappene ---

  get close() { const { head } = this.game; return head.x > X0 - 7 && head.x < X0 + N * T + 7 && head.z > Z0 - 7 && head.z < Z0 + N * T + 7; }

  toggle(on = !this.on) {
    if (on && !this.close) { this.game.say('Build at the BUILD HERE sign!', 3); return; }
    if (on === this.on) return;
    this.on = on;
    this.board.visible = on;
    this.ghost.visible = this.beam.visible = false;
    if (on) {
      this.drawBoard();
      if (!this.taught) { this.taught = true; this.game.say(this.game.inVR ? 'Touch a part to pick it.\nRight trigger: place. Left: remove.' : 'Scroll to pick a part.\nClick: place. Right click: remove.', 6); }
    }
    this.game.sound?.once('knapp');
  }

  place() {
    if (!this.on) return false;
    const { game, spot } = this;
    if (!this.open(this.chosen)) { game.say(`Find ${PARTS[this.chosen].need} golden bananas first!`, 2.5); return true; }
    if (this.parts.size >= MOST) { game.say('Your base is full!', 2.5); return true; }
    if (!spot || !this.fits(spot)) return true;
    const part = [...spot];
    const fine = Boolean(PARTS[this.chosen].need); // noe du har funnet bananer for
    this.put(part, true);
    this.settle(true);
    const [x, y, z] = this.middle(part);
    game.sound?.from('kokos', [x, y, z], { level: 0.9, rate: 0.7 + 0.2 * Math.random(), reach: 4 });
    game.shudder?.(0.6, 60, 'R');
    game.world.puffs?.ring(x, y - 0.2, z, 0.9, { many: 7, size: 0.5, seconds: 0.9, up: 0.3 });
    if (Math.random() < 0.4 || fine) this.chapter.tag.life.cheer({ x, z });
    this.spot = null;
    this.wait = 0;
    return true;
  }

  remove() {
    if (!this.on) return false;
    const { game } = this;
    const [from, way] = this.sight();
    const part = from && this.struck(from, way);
    if (!part) return true;
    const [x, y, z] = this.middle(part);
    this.drop(part);
    this.settle(true);
    game.sound?.from('knirk', [x, y, z], { level: 0.7, rate: 1.4, reach: 4 });
    game.shudder?.(0.4, 40, game.inVR ? 'L' : undefined);
    game.world.puffs?.ring(x, y, z, 0.6, { many: 5, size: 0.4, seconds: 0.7, up: 0.2 });
    this.wait = 0;
    return true;
  }

  // Der du sikter fra, og veien du sikter.
  sight() {
    const { game } = this;
    if (!game.inVR) return [game.head.clone(), game.forward.clone()];
    const hand = game.hands().R;
    return hand ? [hand.position, hand.direction] : [null, null];
  }

  update(delta, hands, camera) {
    this.time += delta;
    const { game } = this;
    this.grow();
    if (this.redraw && this.time > this.redraw) { this.redraw = 0; this.bane.reshade(); }
    if (!this.on) return;
    if (!this.close || game.trip) { this.toggle(false); return; }
    this.hold(hands, camera);
    const [from, way] = this.sight();
    this.wait -= delta;
    if (this.wait < 0 && from) { this.wait = 0.08; this.spot = this.aimed(from, way); }
    const { ghost, beam, spot } = this;
    ghost.visible = Boolean(spot && from);
    beam.visible = game.inVR && Boolean(from);
    if (beam.visible) {
      const to = spot ? new THREE.Vector3(...this.middle(spot)) : from.clone().addScaledVector(way, 4);
      const line = to.sub(from);
      beam.position.copy(from);
      beam.scale.set(1, line.length(), 1);
      beam.quaternion.setFromUnitVectors(up, line.normalize());
    }
    if (!ghost.visible) return;
    const pose = this.pose(spot);
    ghost.mesh.geometry = this.kinds[spot[0]].base;
    ghost.position.set(...pose.at);
    ghost.rotation.y = pose.turn;
    ghost.material.uniforms.uTime.value = this.time;
    if (this.open(this.chosen)) ghost.material.uniforms.uTint.value.set(0.25, 0.9, 0.35); else ghost.material.uniforms.uTint.value.set(0.9, 0.3, 0.15);
  }

  // Nye deler spretter på plass.
  grow() {
    for (const { mesh, list } of Object.values(this.kinds)) list.forEach((p, n) => {
      if (p.born < 0) return;
      const t = Math.min(1, (this.time - p.born) / RISE);
      mesh.geometry.attributes.place.setW(n, t < 1 ? 0.55 + 0.45 * t + 0.18 * Math.sin(Math.PI * t) : 1);
      mesh.geometry.attributes.place.needsUpdate = true;
      if (t === 1) p.born = -9;
    });
  }

  // Tavla ligger i venstre hånd. Ta på en del med høyre hånd for å velge den.
  hold(hands, camera) {
    const { board, game } = this;
    if (!game.inVR) {
      board.position.set(-0.36, 0.03, -0.62).applyMatrix4(camera.matrixWorld);
      board.quaternion.setFromRotationMatrix(camera.matrixWorld).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.35, 0)));
      board.scale.setScalar(0.82);
      return;
    }
    const left = hands.L;
    board.visible = Boolean(left);
    if (!left) return;
    // Den svever litt over hånden og vender mot øynene.
    board.position.copy(left.position).addScaledVector(left.direction, 0.1);
    board.position.y += 0.13;
    board.lookAt(game.head);
    board.scale.setScalar(0.75);
    board.updateMatrixWorld(true);
    const { R } = hands;
    if (!R) return;
    const tip = board.worldToLocal(R.position.clone().addScaledVector(R.direction, 0.07));
    const inside = Math.abs(tip.z) < 0.06 && Math.abs(tip.x) < board.w / 2 && Math.abs(tip.y) < board.h / 2;
    this.touching = inside;
    if (!inside) return;
    const [u, v] = [(tip.x / board.w + 0.5) * board.W, (0.5 - tip.y / board.h) * board.H];
    const n = Math.floor(v / 128) * COLS + Math.floor(u / 128);
    if (v < 128 * board.rows && n < PARTS.length) this.choose(n);
  }

  dispose() {
    if (this.wheel) removeEventListener('wheel', this.wheel);
    this.board.map.dispose();
    this.group.removeFromParent();
  }
}
