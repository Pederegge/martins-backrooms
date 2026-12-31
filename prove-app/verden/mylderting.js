// Tingene apene i byen holder på med: trommer, hammere, gryter, kurver og en diger ball. De er små og enkle, for det er mange av dem.
// Hver form er en liste med [slag, mål, sted, vridning, farge], og ligger rundt det punktet hånden holder i.
import * as THREE from 'three';

const [WOOD, PALE, DARK, IRON] = ['#8a5a30', '#c99a5c', '#5a3820', '#5b6470'];
const [YELLOW, RED, ORANGE, GREEN, BLUE, PURPLE, WHITE] = ['#ffcf2e', '#e8482e', '#ff8a26', '#5fae3a', '#2f8fe0', '#8d4fd0', '#f6ead0'];
const cyl = (a, b, h, n = 9) => ['cyl', [a, b, h, n]];
const box = (...m) => ['box', m];
const ico = (r, d = 1) => ['ico', [r, d]];
const bend = (r, t, arc = Math.PI, n = 7) => ['tor', [r, t, 5, n, arc]];
const banana = (x, y, z, r = [0, 0, 0]) => [...bend(0.09, 0.028, 2.1, 5), [x, y, z], r, YELLOW];

export const SHAPES = {
  tromme: [[...cyl(0.21, 0.16, 0.36), [0, 0.18, 0], [0, 0, 0], RED], [...cyl(0.215, 0.215, 0.05), [0, 0.37, 0], [0, 0, 0], WHITE], [...cyl(0.225, 0.225, 0.035), [0, 0.32, 0], [0, 0, 0], YELLOW], [...cyl(0.185, 0.18, 0.035), [0, 0.04, 0], [0, 0, 0], YELLOW]],
  hammer: [[...cyl(0.02, 0.022, 0.34, 6), [0, 0, 0.12], [Math.PI / 2, 0, 0], PALE], [...box(0.075, 0.19, 0.085), [0, 0, 0.3], [0, 0, 0], IRON]],
  sag: [[...box(0.012, 0.12, 0.62), [0, -0.02, 0.06], [0.06, 0, 0], '#c9d2da'], [...box(0.035, 0.15, 0.1), [0, 0.02, -0.28], [0, 0, 0], RED]],
  bukk: [[...cyl(0.085, 0.09, 1.1, 8), [0, 0.42, 0], [0, 0, Math.PI / 2], WOOD], ...[-0.36, 0.36].flatMap((x) => [-1, 1].map((s) => [...cyl(0.028, 0.028, 0.62, 5), [x, 0.27, 0.02 * s], [0.62 * s, 0, 0], PALE]))],
  nott: [[...ico(0.075), [0, 0, 0], [0, 0, 0], '#7a4a26'], [...ico(0.03, 0), [0, 0.055, 0.02], [0, 0, 0], WHITE]],
  skje: [[...cyl(0.022, 0.024, 0.92, 6), [0, -0.12, 0.12], [-0.28, 0, 0], PALE]],
  gryte: [[...cyl(0.37, 0.27, 0.42, 12), [0, 0.33, 0], [0, 0, 0], '#3c4149'], [...cyl(0.33, 0.33, 0.03, 12), [0, 0.53, 0], [0, 0, 0], ORANGE], [...ico(0.06), [0.12, 0.55, 0.05], [0, 0, 0], YELLOW], [...ico(0.05), [-0.13, 0.55, -0.08], [0, 0, 0], GREEN], [...ico(0.05), [-0.02, 0.55, 0.16], [0, 0, 0], RED], ...[0, 2.1, 4.2].map((a) => [...cyl(0.05, 0.05, 0.42, 5), [0.17 * Math.sin(a), 0.06, 0.17 * Math.cos(a)], [Math.PI / 2, a, 0, 'YXZ'], DARK])],
  kurv: [[...cyl(0.26, 0.18, 0.17, 10), [0, 0.09, 0], [0, 0, 0], PALE], ...[[0, 0.2, 0, ORANGE, 0.11], [0.14, 0.2, 0.05, RED, 0.09], [-0.13, 0.2, 0.06, GREEN, 0.1], [0, 0.2, -0.13, PURPLE, 0.09], [0.04, 0.34, 0.02, YELLOW, 0.1], [-0.05, 0.35, -0.05, RED, 0.08], [0, 0.48, 0, ORANGE, 0.09]].map(([x, y, z, c, r]) => [...ico(r), [x, y, z], [0, 0, 0], c]), banana(0.1, 0.3, 0.12, [0.3, 0.4, 0.2])],
  ball: [['ball', [0.44], [0, 0, 0], [0, 0, 0], [RED, WHITE, BLUE, YELLOW]]],
  stang: [[...cyl(0.018, 0.018, 2.3, 5), [0, 0, 0], [0, 0, Math.PI / 2], PALE], [...ico(0.07), [1.15, -0.05, 0], [0, 0, 0], RED], [...ico(0.07), [-1.15, -0.05, 0], [0, 0, 0], BLUE]],
  fiskestang: [[...cyl(0.008, 0.02, 1.7, 5), [0, 0.42, 0.7], [1.03, 0, 0], PALE], [...box(0.006, 1.5, 0.006), [0, 0.08, 1.43], [0, 0, 0], WHITE], [...ico(0.05), [0, -0.68, 1.43], [0, 0, 0], RED]],
  kost: [[...cyl(0.02, 0.02, 0.9, 5), [0, 0, 0], [0, 0, 0], PALE], [...cyl(0.05, 0.13, 0.24, 7), [0, -0.52, 0], [0, 0, 0], YELLOW], [...cyl(0.058, 0.058, 0.05, 7), [0, -0.42, 0], [0, 0, 0], RED]],
  pensel: [[...cyl(0.018, 0.018, 0.24, 5), [0, 0, 0], [Math.PI / 2, 0, 0], PALE], [...box(0.17, 0.05, 0.12), [0, 0, 0.16], [0, 0, 0], BLUE]],
  spann: [[...cyl(0.12, 0.1, 0.22), [0, 0.11, 0], [0, 0, 0], IRON], [...cyl(0.108, 0.108, 0.02), [0, 0.215, 0], [0, 0, 0], BLUE]],
  tau: [[...cyl(0.018, 0.018, 3.4, 5), [0, 1.75, 0], [0, 0, 0], '#c8a468'], [...cyl(0.15, 0.17, 0.09), [0.12, 0.05, 0.1], [0, 0, 0], '#c8a468']],
  kar: [[...cyl(0.5, 0.4, 0.5, 12), [0, 0.25, 0], [0, 0, 0], PALE], [...cyl(0.515, 0.505, 0.05, 12), [0, 0.42, 0], [0, 0, 0], IRON], [...cyl(0.46, 0.46, 0.03, 12), [0, 0.49, 0], [0, 0, 0], '#dff4ff'], ...[[0.36, 0.52, 0.12, 0.13], [0.24, 0.55, 0.32, 0.12], [-0.3, 0.53, 0.26, 0.14], [-0.38, 0.52, -0.05, 0.12], [0.02, 0.53, 0.4, 0.12], [0.3, 0.52, -0.24, 0.12]].map(([x, y, z, r]) => [...ico(r), [x, y, z], [0, 0, 0], WHITE])],
  banan: [banana(0, 0, 0, [0, Math.PI / 2, 0])],
  taarn: [...[0, 1, 2, 3].map((i) => [...ico([0.13, 0.115, 0.1, 0.085][i]), [0.015 * (i % 2 ? 1 : -1), 0.1 + i * 0.185, 0], [0, i, 0], [ORANGE, GREEN, RED, YELLOW][i]])],
};

const made = { cyl: (m) => new THREE.CylinderGeometry(m[0], m[1], m[2], m[3]), box: (m) => new THREE.BoxGeometry(...m), ico: (m) => new THREE.IcosahedronGeometry(...m), tor: (m) => new THREE.TorusGeometry(...m), ball: (m) => new THREE.SphereGeometry(m[0], 14, 9) };
const [m4, eul, one] = [new THREE.Matrix4(), new THREE.Euler(), new THREE.Vector3(1, 1, 1)];

// Alle trekantene i en form, uten indeks: steder, retninger og farger.
export function shape(name) {
  const out = { position: [], normal: [], colour: [] };
  for (const [kind, size, at, turn, tint] of SHAPES[name]) {
    let g = made[kind](size);
    if (g.index) g = g.toNonIndexed();
    g.applyMatrix4(m4.compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(eul.set(turn[0], turn[1], turn[2], turn[3] ?? 'XYZ')), one));
    const { position, normal, uv } = g.attributes;
    for (let i = 0; i < position.count; i++) {
      out.position.push(position.getX(i), position.getY(i), position.getZ(i));
      out.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      const first = i - (i % 3);
      const c = new THREE.Color(Array.isArray(tint) ? tint[Math.floor(((uv.getX(first) + uv.getX(first + 1) + uv.getX(first + 2)) / 3) * 8) % tint.length] : tint);
      out.colour.push(c.r, c.g, c.b);
    }
    g.dispose();
  }
  return out;
}
