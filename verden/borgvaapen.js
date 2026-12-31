// Våpnene i Build to survive slik de ser ut når du har gjort dem bedre på arbeidsbenken: tre sverd som er smidd av skrap, og det du surrer på buen.
// Hva hvert nivå koster og gjør, står i LEVELS. Selve buen er i bambusbue.js, og klubba du begynner med, i villsanking.js.
import * as THREE from 'three';
import { rich } from './dagslys.js';
import { CLAY, CLOTH, CORD, IRON, BONE, BLOOD, DARK, RUST, STEEL, rag, shade } from './raavirke.js';
import { Pile, grit } from './ruinlys.js';

// more er hvor mye hardere det slår enn det forrige. through er hvor mange pila går gjennom, side hvor mange piler som følger med, og burns sekunder de brenner.
export const LEVELS = {
  sword: [
    { name: 'IRON SWORD', note: 'Longer and harder', price: 25, more: 0.8 },
    { name: 'SAW SWORD', note: 'Hits two at once', price: 45, more: 0.7, wide: true },
    { name: 'FIRE SWORD', note: 'Sets them on fire', price: 65, more: 0.8, wide: true, burns: 3 },
  ],
  bow: [
    { name: 'STRONG BOW', note: 'Arrows hurt more', price: 25, more: 1 },
    { name: 'LONG BOW', note: 'Shoots through two', price: 45, more: 0.7, through: 1 },
    { name: 'TRIPLE BOW', note: 'Three arrows at once', price: 65, more: 0.7, through: 1, side: 2 },
  ],
};
export const LONG = [0.52, 0.72, 0.84, 0.92]; // fra neven til enden, først klubba og så sverdene
const EMBER = [9, 2.6, 0.35];
const EDGE = [1.5, 1.5, 1.56];
const FACE = 1.05;
const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

// Et blad: rows er [høyde, bakkant, egg], og egget peker mot x. Det er tykkest langs ryggen og slipt på begge sider.
function blade(p, rows, thick, tint, edge = EDGE) {
  const q = p.as(IRON);
  for (let i = 1; i < rows.length; i++) {
    const [[y0, a0, b0], [y1, a1, b1]] = [rows[i - 1], rows[i]];
    const [g0, g1] = [b0 - 0.3 * (b0 - a0), b1 - 0.3 * (b1 - a1)];
    for (const s of [1, -1]) {
      const face = (a, b, c, d, t) => q.quad(...(s > 0 ? [a, b, c, d] : [b, a, d, c]), t, null, 2);
      face([a0, y0, s * thick], [g0, y0, s * thick * 0.8], [g1, y1, s * thick * 0.8], [a1, y1, s * thick], shade(tint, 0.85 + 0.25 * ((i * 7) % 3)));
      face([g0, y0, s * thick * 0.8], [b0, y0, 0], [b1, y1, 0], [g1, y1, s * thick * 0.8], edge);
    }
    q.quad([a0, y0, -thick], [a0, y0, thick], [a1, y1, thick], [a1, y1, -thick], shade(tint, 0.6), null, 2);
  }
  const [y, a, b] = rows.at(-1);
  q.quad([a, y, thick], [b, y, 0], [b, y, 0], [a, y, -thick], shade(tint, 0.8), null, 2);
}

// Skaftet: tre med lær og tau rundt, og en vernebøyle av bøyd jern.
function hilt(p, level) {
  p.tube([0, -0.13, 0], [0, 0.075, 0], 0.017, DARK, 10);
  for (let i = 0; i < 9; i++) p.as(CLOTH).tube([0, -0.105 + i * 0.0185, 0], [0, -0.09 + i * 0.0185, 0], 0.0205 + 0.001 * (i % 2), shade(i % 3 ? [0.5, 0.33, 0.22] : CORD, 0.9), 10);
  p.as(IRON).add(new THREE.IcosahedronGeometry(0.029, 1), at(0, -0.14, 0), RUST, 0.6);
  const guard = [[-0.075, 0.066], [-0.045, 0.084], [0, 0.09], [0.05, 0.083], [0.088, 0.055], [0.1, 0.01]];
  for (let i = 1; i < guard.length; i++) p.as(IRON).tube([guard[i - 1][0], guard[i - 1][1], 0], [guard[i][0], guard[i][1], 0], 0.0125, i % 2 ? RUST : shade(RUST, 1.3), 7, 0.0115);
  // En fille i enden, rød når sverdet er blitt farlig.
  rag(p, (u, v) => [-0.012 + 0.03 * u + 0.02 * v, -0.15 - (0.09 + 0.03 * level) * v, 0.012 * Math.sin(v * 5 + u * 3)], level > 1 ? BLOOD : [0.62, 0.72, 0.42], { wide: 2, tall: 4, torn: 0.35, seed: level });
}

const SWORDS = [
  (p) => { // en machete banket ut av en jernplate
    blade(p, [[0.08, -0.021, 0.023], [0.2, -0.022, 0.03], [0.4, -0.02, 0.044], [0.56, -0.016, 0.052], [0.66, -0.004, 0.046], [LONG[1], 0.02, 0.028]], 0.0055, shade(STEEL, 0.85));
    for (const y of [0.13, 0.17]) for (const s of [-1, 1]) p.as(IRON).add(new THREE.IcosahedronGeometry(0.007, 0), at(-0.004, y, s * 0.006), RUST, 0.4);
  },
  (p) => { // et sagblad, med tenner langs egget og jern surret nederst
    blade(p, [[0.08, -0.028, 0.026], [0.3, -0.03, 0.034], [0.6, -0.028, 0.04], [0.74, -0.02, 0.038], [LONG[2], 0.012, 0.022]], 0.0068, shade(STEEL, 0.7), shade(EDGE, 0.8));
    for (let i = 0; i < 11; i++) { const y = 0.17 + i * 0.053; const x = 0.028 + 0.01 * Math.min(1, i / 6); p.as(IRON).add(new THREE.ConeGeometry(0.021, 0.056, 4).rotateZ(-Math.PI / 2 - 0.35), new THREE.Matrix4().makeScale(1, 1, 0.34).setPosition(x + 0.017, y, 0), EDGE, 0.5); }
    for (const y of [0.115, 0.14]) p.as(IRON).add(new THREE.TorusGeometry(0.031, 0.006, 5, 14).rotateX(Math.PI / 2), new THREE.Matrix4().makeScale(1.05, 1, 0.5).setPosition(0, y, 0), RUST, 0.4);
    for (const y of [0.34, 0.5]) p.as(IRON).add(new THREE.CylinderGeometry(0.012, 0.012, 0.016, 10).rotateX(Math.PI / 2), at(-0.006, y, 0), DARK, 0.4);
  },
  (p) => { // et tungt, krumt blad med glo i sprekken, og bein og tråd rundt roten
    for (const s of [0, 1]) blade(p, [[0.08, s ? 0.008 : -0.036, s ? 0.036 : -0.007], [0.3, s ? 0.007 : -0.036, s ? 0.044 : -0.008], [0.55, s ? 0.012 : -0.026, s ? 0.056 : -0.003], [0.74, s ? 0.026 : -0.002, s ? 0.064 : 0.011], ...(s ? [[LONG[3], 0.066, 0.07]] : [[0.8, 0.016, 0.022]])], 0.0085, shade(DARK, s ? 1.1 : 0.9), s ? [1.7, 1.05, 0.7] : shade(STEEL, 0.7));
    for (let i = 0; i < 9; i++) { const t = i / 9; const x = (y) => 0.0005 + (y > 0.3 ? 0.075 * (y - 0.3) ** 1.6 : 0); const [y0, y1] = [0.1 + 0.66 * t, 0.1 + 0.66 * (t + 1 / 9)]; p.tube([x(y0), y0, 0], [x(y1), y1, 0], 0.0062, shade(EMBER, 0.75 + 0.35 * (i % 2)), 6); }
    for (const s of [-1, 1]) p.as(CLAY).tube([s * 0.05, 0.085, 0], [s * 0.115, 0.17, 0], 0.017, BONE, 8, 0.003);
    for (let i = 0; i < 3; i++) p.tube([-0.034, 0.1 + i * 0.022, 0], [0.034, 0.108 + i * 0.022, 0], 0.0125, shade(CORD, 0.8 + 0.1 * i), 7);
  },
];

export function swordShape(p, level) { hilt(p, level); SWORDS[level - 1](p); }

// Tungene av ild langs eggen på det siste sverdet. add(form, sted, farge) er haugen i forsvar.js, og hot er fargen som gjør dem til ild der.
export function licks(p, hot) {
  for (let i = 0; i < 17; i++) {
    const h = 0.14 + i * 0.045;
    const root = -0.004 + (h > 0.3 ? 0.075 * (h - 0.3) ** 1.6 : 0) + (i % 3 === 2 ? -0.018 : 0.026);
    const [long, r] = [0.075 + 0.05 * Math.abs(Math.sin(i * 2.7)), 0.017 + 0.006 * Math.abs(Math.sin(i * 1.3))];
    const g = new THREE.CylinderGeometry(1, 1, 1, 6, 4, true);
    const { position } = g.attributes;
    const tint = [];
    for (let k = 0; k < position.count; k++) {
      const t = position.getY(k) + 0.5;
      const wide = r * (t < 0.25 ? 0.6 + 1.6 * t : 1 - ((t - 0.25) / 0.75) ** 1.5) + 0.0006;
      position.setXYZ(k, root + position.getX(k) * wide + 0.42 * long * t, h + long * t * (0.75 + 0.3 * t), position.getZ(k) * wide * 0.62 + 0.012 * t * Math.sin(i * 2 + t * 4));
      tint.push(hot, 0, 0.12 + 0.88 * t);
    }
    g.computeVertexNormals();
    p.add(g, new THREE.Matrix4(), tint);
  }
}

// Det du har surret på midten av buen. Lemmene bøyer seg, så alt sitter på grepet.
function trim(p, level) {
  for (const y of [-0.098, 0.115]) for (let i = 0; i < 3; i++) p.tube([0, y - 0.011 + i * 0.011, 0], [0, y + i * 0.011, 0], 0.0235 + 0.001 * (i % 2), shade(CORD, 0.8 + 0.12 * i), 9);
  for (const s of [-1, 1]) p.as(IRON).box([0, 0.008 + s * 0.108, -0.027], [0.026, 0.07, 0.007], { tint: s > 0 ? RUST : STEEL, scale: 2 });
  rag(p, (u, v) => [-0.024 - 0.012 * u - 0.03 * v, -0.095 - (0.1 + 0.04 * level) * v, 0.015 * Math.sin(v * 5 + u * 2) + 0.02 * u], level > 1 ? BLOOD : [0.62, 0.72, 0.42], { wide: 2, tall: 4, torn: 0.35, seed: level });
  if (level < 2) return;
  // En pigg foran neven på hver side av pila.
  for (const s of [-1, 1]) {
    p.as(IRON).tube([0, 0.008 + s * 0.095, -0.028], [0, 0.008 + s * 0.14, -0.1], 0.011, STEEL, 7, 0.0015);
    p.as(IRON).add(new THREE.TorusGeometry(0.0245, 0.0045, 5, 14).rotateX(Math.PI / 2), at(0, 0.008 + s * 0.128, 0), RUST, 0.4);
  }
  if (level < 3) return;
  // Tre hakk til tre piler, med horn ved siden av og glo i dem.
  p.as(IRON).box([0, 0.068, -0.03], [0.115, 0.011, 0.02], { tint: RUST, scale: 2 });
  for (const x of [-0.045, 0, 0.045]) for (const s of [-1, 1]) p.as(IRON).tube([x + s * 0.011, 0.07, -0.03], [x + s * 0.015, 0.093, -0.034], 0.0042, STEEL, 5, 0.002);
  for (const s of [-1, 1]) { p.as(CLAY).tube([s * 0.055, 0.066, -0.03], [s * 0.092, 0.115, -0.05], 0.0125, BONE, 8, 0.002); p.tube([s * 0.05, 0.062, -0.03], [s * 0.063, 0.062, -0.03], 0.012, EMBER, 8); }
}

// Det som sitter på hver lem, og bøyer seg med den. m er 1 oppe og -1 nede, og stedene er målt som i alvebue.js.
const ROOT = 0.13;
function limb(p, level, m) {
  const y = (v) => m * (v - ROOT);
  for (const [v, z, r] of [[0.2, -0.042, 0.021], [0.345, -0.061, 0.0195]]) for (let i = 0; i < 4; i++) p.tube([0, y(v + i * 0.011), z], [0, y(v + 0.011 + i * 0.011), z], r + 0.0012 * (i % 2), shade(CORD, 0.78 + 0.1 * i), 9);
  p.as(IRON).tube([0, y(0.24), -0.066], [0, y(0.345), -0.076], 0.0075, RUST, 6);
  if (level < 2) return;
  // Kniver av jern foran på lemmen, så buen også er farlig å komme nær.
  const q = p.as(IRON);
  for (const [v, z, long] of [[0.215, -0.056, 0.075], [0.36, -0.072, 0.095]]) for (const s of [-1, 1]) {
    const [a, b, c] = [[0, y(v - 0.004), z + 0.012], [0, y(v + 0.05), z + 0.004], [0, y(v + 0.075), z - long]];
    const mid = [s * 0.007, y(v + 0.03), z - long * 0.25];
    for (const [d, e] of [[a, c], [c, b]]) { const t = s * m > 0 ? [d, e, mid, mid] : [e, d, mid, mid]; q.quad(...t, d === c ? shade(STEEL, 0.75) : EDGE, null, 2); }
  }
  if (level < 3) return;
  // Horn ytterst, og glo i surringen.
  const horn = [[0.45, -0.034, 0.0135], [0.52, -0.075, 0.011], [0.6, -0.088, 0.0075], [0.67, -0.07, 0.002]];
  for (let i = 1; i < horn.length; i++) p.as(CLAY).tube([0, y(horn[i - 1][0]), horn[i - 1][1]], [0, y(horn[i][0]), horn[i][1]], horn[i - 1][2], shade(BONE, 1 - 0.12 * i), 8, horn[i][2]);
  for (const v of [0.195, 0.248, 0.34, 0.393]) p.tube([0, y(v), v < 0.3 ? -0.046 : -0.058], [0, y(v + 0.005), v < 0.3 ? -0.046 : -0.058], 0.0225, EMBER, 10);
}

const mesh = (scenery, build) => {
  const p = new Pile();
  build(p);
  return p.mesh(rich(grit(scenery.plank, { pale: 0.86, bright: 2.7 }), { relief: 0.006, moss: 0, worn: 0.35, kinds: true }));
};

// Bytter det du har i hendene når nivået endres, og tegner flammene på det siste sverdet.
export class Armoury {
  constructor(chapter) { Object.assign(this, { chapter, sword: 0, bow: 0, worn: [] }); }

  // Slik det er nå, for hvert våpen.
  get blade() { return LEVELS.sword[this.sword - 1] ?? {}; }

  get string() { return LEVELS.bow[this.bow - 1] ?? {}; }

  fit({ sword = 0, bow = 0 }) {
    const { chapter } = this;
    const { gathering, archery, bane: { scenery } } = chapter;
    if (sword !== this.sword) {
      this.sword = sword;
      gathering.sharpen(false); // klubba tilbake
      if (sword) {
        this.drop(gathering.tool);
        gathering.tool = mesh(scenery, (p) => swordShape(p, sword));
        gathering.tool.visible = false;
        if (!chapter.game.inVR) gathering.tool.geometry.rotateY(FACE); // på skjerm ser du bladet fra siden, ikke bare ryggen
        chapter.group.add(gathering.tool);
      }
      gathering.long = LONG[sword];
      gathering.forged = sword;
    }
    if (bow !== this.bow) {
      this.bow = bow;
      for (const m of this.worn) this.drop(m);
      this.worn = [];
      if (!bow) return;
      const { root } = archery.bow.model;
      const wear = (on, build) => { const m = mesh(scenery, build); on.add(m); this.worn.push(m); };
      const [, up, down] = root.children; // grepet, og så de to lemmene
      wear(root, (p) => trim(p, bow));
      wear(up, (p) => limb(p, bow, 1));
      wear(down, (p) => limb(p, bow, -1));
    }
  }

  drop(m) { m.removeFromParent(); m.geometry.dispose(); }

  // Flammene langs eggen, tegnet sammen med dem i fellene.
  flames(put) {
    const { tool } = this.chapter.gathering;
    if (this.sword < 3 || !tool.visible) return;
    put('lick', ...tool.position.toArray(), turn.copy(tool.quaternion).multiply(this.chapter.game.inVR ? FRONT : SIDEWAYS), tool.scale.x, 1);
  }
}
const turn = new THREE.Quaternion();
const FRONT = new THREE.Quaternion();
const SIDEWAYS = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), FACE);
