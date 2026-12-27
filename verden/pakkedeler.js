// Byggedelene i pakkene fra butikken. De virker akkurat som de vanlige i byggedeler.js og er like sterke, men ser annerledes ut.
// pack er pakken de hører til, se varer.js. like er den vanlige delen den oppfører seg som, og solid er bredden og høyden på det man ikke går gjennom.
// light er lyset den gir, og hvor høyt det sitter.
// Midten av flisa er null, og høyden er gulvet den står på. Vegger står langs x.
import * as THREE from 'three';

const { PI, cos, sin, max, sqrt, floor, abs } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const shade = (c, k) => c.map((v) => v * k);
const put = (x, y, z, turn = [0, 0, 0], size = [1, 1, 1]) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(...size));
const ball = (p, x, y, z, r, tint, size = [1, 1, 1], n = 12) => p.add(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), put(x, y, z, [0, 0, 0], size), tint, 0.3);
const ring = (p, x, y, z, r, thick, tint, turn = [0, 0, 0], n = 24) => p.add(new THREE.TorusGeometry(r, thick, 8, n), put(x, y, z, turn), tint, 0.3);
const line = (p, points, r, tint, n = 40) => p.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((q) => V(...q))), n, r, 7), put(0, 0, 0), tint, 0.3);

// En vegg av liggende bord med et rundt hull i midten. tint(i) er fargen på bord nummer i.
const [MID, OPEN] = [1.16, 0.38];
function planked(p, rows, thick, tint) {
  const high = 2 / rows;
  for (let i = 0; i < rows; i++) {
    const y = (i + 0.5) * high;
    if (abs(y - MID) - high / 2 >= OPEN) { p.box([0, y, 0], [2, high, thick], { tint: tint(i) }); continue; }
    // Rundt hullet er bordet delt i smale lister, så kanten blir rund bak karmen.
    // Listene er bare flater foran og bak, og hele bordet blir litt mørkere nederst, slik boksene er.
    const many = Math.ceil(high / 0.06);
    const [w, tone] = [thick / 2, (k) => tint(i).map((c) => c * (0.72 + 0.28 * k))];
    const strip = (from, to, n, h, y0) => { const [lo, hi, a, b] = [y0 + n * h, y0 + (n + 1) * h, tone(n / many), tone((n + 1) / many)]; p.quad([from, lo, w], [to, lo, w], [to, hi, w], [from, hi, w], [a, a, b, b]); p.quad([to, lo, -w], [from, lo, -w], [from, hi, -w], [to, hi, -w], [a, a, b, b]); };
    const y0 = y - high / 2;
    for (const s of [-1, 1]) p.quad(...[[s, y0, s * w], [s, y0, -s * w], [s, y0 + high, -s * w], [s, y0 + high, s * w]], tone(0.5));
    for (let n = 0; n < many; n++) {
      const [h, at] = [high / many, y0 + ((n + 0.5) * high) / many];
      const near = abs(at - MID);
      const gap = near < OPEN ? sqrt(OPEN ** 2 - near ** 2) + 0.01 : 0;
      if (gap) { strip(-1, -gap, n, h, y0); strip(gap, 1, n, h, y0); } else strip(-1, 1, n, h, y0);
    }
  }
}

const [OAK, HULL, GOLD, IRON, ROPE] = [[1.6, 0.9, 0.44], [1.1, 0.55, 0.3], [3.4, 2.1, 0.3], [0.3, 0.32, 0.38], [2.2, 1.7, 1.0]];
const [COOKIE, TOAST, PINK, MINT, CREAM, CHOCO, CHERRY, LEMON] = [[2.6, 1.6, 0.78], [2.3, 1.3, 0.62], [3.6, 1.2, 1.9], [0.9, 2.9, 2.0], [3.8, 3.6, 3.2], [0.42, 0.2, 0.12], [2.6, 0.2, 0.3], [2.9, 2.2, 0.5]];
const [METAL, DARK, NEON, HOT, ORANGE] = [[0.95, 1.05, 1.2], [0.24, 0.28, 0.36], [0.8, 8.5, 8], [9, 1.2, 4.6], [2.9, 1.05, 0.15]];

// Stripene som snor seg rundt en stang. Hver rad er vridd litt, så stripene følger formen.
function twisted(p, r, from, to, first, second, sides = 16, rows = 14) {
  const at = (i, k) => { const a = (i / sides) * 2 * PI + k * 0.36; return [cos(a) * r, from + ((to - from) * k) / rows, sin(a) * r]; };
  for (let k = 0; k < rows; k++) for (let i = 0; i < sides; i++) p.quad(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), floor(i / 4) % 2 ? first : second);
}

export const SHAPES = {
  // --- Piratene ---
  skipsvegg(p) { // skutesiden, med et koøye av gull og tau langs kanten
    planked(p, 7, 0.16, (i) => shade(i % 3 ? HULL : OAK, 0.85 + 0.2 * abs(sin(i * 5))));
    for (const s of [-1, 1]) {
      ring(p, 0, MID, s * 0.09, OPEN + 0.03, 0.055, GOLD);
      for (let i = 0; i < 8; i++) { const a = i * PI / 4 + 0.39; ball(p, cos(a) * (OPEN + 0.03), MID + sin(a) * (OPEN + 0.03), s * 0.145, 0.022, shade(GOLD, 0.7), [1, 1, 0.6], 8); }
      for (const x of [-0.92, 0.92]) p.box([x, 1, s * 0.1], [0.14, 2, 0.07], { tint: OAK });
      for (const x of [-0.92, 0.92]) for (const y of [0.2, 0.75, 1.3, 1.85]) ball(p, x, y, s * 0.137, 0.026, IRON, [1, 1, 0.6], 8);
      line(p, Array.from({ length: 9 }, (_, i) => [-0.98 + i * 0.245, 0.34 + (i % 2 ? -0.05 : 0.03), s * 0.115]), 0.026, ROPE, 32);
    }
    for (let i = 0; i < 24; i++) { const at = (k, z) => [cos(k * PI / 12) * OPEN, MID + sin(k * PI / 12) * OPEN, z]; p.quad(at(i, 0.09), at(i, -0.09), at(i + 1, -0.09), at(i + 1, 0.09), shade(GOLD, 0.5)); }
    p.tube([-1, 1.98, 0], [1, 1.98, 0], 0.1, OAK, 10);
  },
  skipsror(p) { // rattet på en skute
    p.box([0, 0.06, 0], [0.7, 0.12, 0.5], { tint: HULL });
    p.tube([0, 0.1, -0.12], [0, 1.02, -0.12], 0.13, OAK, 10, 0.1);
    p.tube([0, 0.98, -0.26], [0, 0.98, 0.14], 0.075, IRON, 12);
    ring(p, 0, 0.98, 0.06, 0.44, 0.045, OAK, [0, 0, 0], 32);
    ring(p, 0, 0.98, 0.1, 0.44, 0.013, GOLD, [0, 0, 0], 32);
    ring(p, 0, 0.98, 0.06, 0.2, 0.026, HULL);
    for (let i = 0; i < 8; i++) {
      const [c, s] = [cos(i * PI / 4), sin(i * PI / 4)];
      p.tube([c * 0.08, 0.98 + s * 0.08, 0.06], [c * 0.5, 0.98 + s * 0.5, 0.06], 0.021, OAK, 7);
      p.tube([c * 0.49, 0.98 + s * 0.49, 0.06], [c * 0.63, 0.98 + s * 0.63, 0.06], 0.032, i ? HULL : CHERRY, 8, 0.024);
    }
    ball(p, 0, 0.98, 0.13, 0.085, GOLD, [1, 1, 0.6]);
  },
  skattekiste(p) { // åpen kiste med gull og edelstener
    p.box([0, 0.26, 0], [1.1, 0.5, 0.68], { tint: OAK });
    for (const x of [-0.46, 0, 0.46]) p.box([x, 0.26, 0], [0.09, 0.53, 0.72], { tint: IRON });
    for (const y of [0.05, 0.49]) p.box([0, y, 0], [1.14, 0.06, 0.72], { tint: shade(GOLD, 0.75) });
    p.box([0, 0.37, 0.37], [0.18, 0.2, 0.05], { tint: GOLD });
    ball(p, 0, 0.35, 0.4, 0.025, [0.1, 0.08, 0.06], [1, 1.6, 0.4], 8);
    // Lokket ligger bakover og er rundt.
    const lid = new THREE.CylinderGeometry(0.34, 0.34, 1.1, 14, 1, false, 0, PI).rotateZ(PI / 2);
    p.add(lid.clone(), put(0, 0.56, -0.38, [-1.25, 0, 0]), OAK, 0.3);
    for (const x of [-0.46, 0, 0.46]) p.add(new THREE.CylinderGeometry(0.36, 0.36, 0.09, 14, 1, false, 0, PI).rotateZ(PI / 2), put(x, 0.56, -0.38, [-1.25, 0, 0]), IRON, 0.3);
    ball(p, 0, 0.46, 0, 0.44, GOLD, [1.12, 0.42, 0.68], 18);
    for (let i = 0; i < 26; i++) {
      const [a, r] = [i * 2.4, 0.09 + 0.33 * sqrt(i / 26)];
      const [x, z] = [cos(a) * r * 1.15, sin(a) * r * 0.68];
      p.add(new THREE.CylinderGeometry(0.052, 0.052, 0.014, 10), put(x, 0.65 - 0.3 * (r / 0.46) ** 2, z, [0.7 * sin(i * 3), i, 0.7 * cos(i * 5)]), i % 3 ? GOLD : shade(GOLD, 1.35), 0.1);
    }
    [[-0.22, 0.6, 0.1, CHERRY], [0.2, 0.62, 0.06, [0.3, 1.0, 3]], [0.02, 0.66, 0.14, [0.35, 2.4, 0.7]]].forEach(([x, y, z, c], i) => p.add(new THREE.OctahedronGeometry(0.085), put(x, y, z, [0.3, i, 0.4]), c, 0.1));
    line(p, [[0.3, 0.6, 0.1], [0.42, 0.62, 0.28], [0.44, 0.5, 0.39], [0.36, 0.3, 0.42], [0.26, 0.42, 0.41], [0.24, 0.58, 0.3]], 0.018, CREAM, 36);
  },
  kanon(p) { // en kanon med kokosnøtter ved siden av
    const [y, tilt] = [0.56, 0.2];
    const barrel = new THREE.LatheGeometry([[0, -0.62], [0.11, -0.6], [0.13, -0.5], [0.23, -0.46], [0.24, -0.36], [0.2, -0.3], [0.185, 0.3], [0.215, 0.33], [0.215, 0.4], [0.17, 0.44], [0.165, 0.68], [0.2, 0.71], [0.21, 0.8], [0.14, 0.81], [0.125, 0.5]].map(([r, h]) => new THREE.Vector2(r, h)), 20).rotateX(PI / 2);
    p.add(barrel, put(0, y, 0, [-tilt, 0, 0]), IRON, 0.3);
    for (const z of [-0.41, 0.365, 0.755]) ring(p, 0, y + z * sin(tilt), z * cos(tilt), z > 0.7 ? 0.205 : z > 0 ? 0.212 : 0.236, 0.022, GOLD, [-tilt, 0, 0], 20);
    ball(p, 0, y - 0.65 * sin(tilt), -0.65 * cos(tilt), 0.085, GOLD);
    for (const s of [-1, 1]) {
      p.box([s * 0.27, 0.36, -0.08], [0.09, 0.3, 0.86], { tint: OAK });
      p.box([s * 0.27, 0.54, -0.2], [0.09, 0.12, 0.5], { tint: OAK });
      p.tube([s * 0.2, y, 0], [s * 0.36, y, 0], 0.055, IRON, 10);
      for (const z of [-0.38, 0.24]) {
        p.tube([s * 0.33, 0.17, z], [s * 0.43, 0.17, z], 0.17, HULL, 16);
        ring(p, s * 0.38, 0.17, z, 0.165, 0.022, IRON, [0, PI / 2, 0], 18);
        ball(p, s * 0.435, 0.17, z, 0.045, GOLD, [0.6, 1, 1], 8);
      }
    }
    for (const z of [-0.38, 0.24]) p.tube([-0.38, 0.17, z], [0.38, 0.17, z], 0.035, IRON, 7);
    [[0.7, 0.11, 0.28], [0.7, 0.11, 0.05], [0.88, 0.11, 0.17], [0.76, 0.27, 0.17]].forEach(([x, h, z]) => { ball(p, x, h, z, 0.115, [0.72, 0.42, 0.22]); for (const a of [-0.03, 0, 0.03]) ball(p, x + a, h + 0.03 + (a ? 0 : -0.035), z + 0.108, 0.014, [0.12, 0.07, 0.05], [1, 1, 0.5], 6); });
  },

  // --- Godteriet ---
  kjeksgulv(p) { // fire sjokoladekjeks med glasur imellom
    p.box([0, -0.1, 0], [1.94, 0.1, 1.94], { tint: PINK });
    for (const [x, z, n] of [[-0.5, -0.5, 0], [0.5, -0.5, 1], [-0.5, 0.5, 2], [0.5, 0.5, 3]]) {
      p.add(new THREE.CylinderGeometry(0.49, 0.5, 0.07, 26), put(x, -0.033, z), n % 3 ? COOKIE : shade(COOKIE, 0.86), 0.4);
      ring(p, x, -0.034, z, 0.475, 0.035, TOAST, [PI / 2, 0, 0], 26);
      for (let i = 0; i < 9; i++) { const [a, r] = [i * 2.4 + n, 0.4 * sqrt((i + 0.4) / 9)]; ball(p, x + cos(a) * r, 0, z + sin(a) * r, 0.045 + 0.018 * abs(sin(i * 7)), CHOCO, [1, 0.35, 1], 8); }
    }
    ball(p, 0, -0.03, 0, 0.13, CREAM, [1, 0.32, 1]);
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ball(p, x * 0.88, -0.03, z * 0.88, 0.1, MINT, [1, 0.32, 1]);
    for (const z of [-0.78, 0.78]) { p.tube([-0.99, -0.21, z], [0.99, -0.21, z], 0.07, CREAM, 9); for (let i = 0; i < 6; i++) p.tube([-0.85 + i * 0.32, -0.21, z], [-0.74 + i * 0.32, -0.21, z], 0.074, CHERRY, 9); }
  },
  pepperkake(p) { // pepperkakevegg med melisglasur, seigmenn og et rundt vindu
    planked(p, 4, 0.18, (i) => shade(TOAST, 0.96 + 0.07 * (i % 2)));
    for (const s of [-1, 1]) {
      ring(p, 0, MID, s * 0.1, OPEN + 0.02, 0.055, CREAM);
      for (let i = 0; i < 10; i++) { const a = i * PI / 5; ball(p, cos(a) * (OPEN + 0.13), MID + sin(a) * (OPEN + 0.13), s * 0.105, 0.05, [CHERRY, MINT, LEMON, PINK, [1.4, 0.8, 2.8]][i % 5], [1, 1, 0.75], 9); }
      const icing = (y, deep) => line(p, Array.from({ length: 17 }, (_, i) => [-0.97 + i * 0.1213, y + (i % 2 ? -deep : deep), s * 0.105]), 0.026, CREAM, 80);
      icing(0.2, 0.06);
      icing(1.86, 0.05);
      for (const x of [-0.82, 0.82]) for (const y of [0.5, 0.8, 1.1, 1.4, 1.68]) ball(p, x, y, s * 0.1, 0.045, y % 0.6 < 0.3 ? PINK : MINT, [1, 1, 0.7], 8);
      for (const x of [-0.42, 0, 0.42]) { // små hjerter
        for (const k of [-1, 1]) ball(p, x + k * 0.04, 0.49, s * 0.1, 0.055, CHERRY, [1, 1, 0.5], 9);
        p.add(new THREE.ConeGeometry(0.084, 0.12, 12), put(x, 0.425, s * 0.1, [PI, 0, 0], [1, 1, 0.4]), CHERRY, 0.3);
      }
    }
    for (let i = 0; i < 24; i++) { const at = (k, z) => [cos(k * PI / 12) * OPEN, MID + sin(k * PI / 12) * OPEN, z]; p.quad(at(i, 0.1), at(i, -0.1), at(i + 1, -0.1), at(i + 1, 0.1), CREAM); }
    for (let i = 0; i < 9; i++) ball(p, -0.92 + i * 0.23, 1.99, 0, 0.125, i % 2 ? CREAM : PINK, [1, 0.62, 1], 10); // krem på toppen
  },
  sukkerstang(p) {
    twisted(p, 0.115, -0.05, 2, CHERRY, CREAM);
    for (const y of [0.03, 1.94]) ball(p, 0, y, 0, 0.17, y < 1 ? MINT : PINK, [1, 0.5, 1], 14);
  },
  slikkepinne(p) { // et tre av kjærligheter
    ball(p, 0, 0.02, 0, 0.42, MINT, [1, 0.32, 1], 16);
    for (let i = 0; i < 9; i++) ball(p, cos(i * 0.7) * 0.32, 0.1, sin(i * 0.7) * 0.32, 0.05, [PINK, LEMON, CREAM][i % 3], [1, 1, 1], 8);
    const pop = (x, y, z, r, a, b, turn = 0) => { // en skive der stripene går i spiral
      const [sides, rows] = [24, 7];
      const m = put(x, y, z, [0, turn, 0]);
      const at = (i, k, s) => { const [w, h] = [(i / sides) * 2 * PI + k * 0.3, (r * k) / rows]; return V(cos(w) * h, sin(w) * h, s * 0.22 * r * sqrt(1 - 0.94 * (k / rows) ** 2)).applyMatrix4(m).toArray(); };
      for (const s of [-1, 1]) for (let k = 0; k < rows; k++) for (let i = 0; i < sides; i++) {
        const q = [at(i, k + 1, s), at(i + 1, k + 1, s), at(i + 1, k, s), at(i, k, s)]; // begynner ytterst, for innerst er to av hjørnene samme punkt
        p.quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), floor(i / 3) % 2 ? a : b);
      }
      p.add(new THREE.TorusGeometry(r * 0.985, r * 0.1, 8, 28), m, a, 0.3);
    };
    p.tube([0, 0, 0], [0, 1.6, 0], 0.045, CREAM, 9);
    p.tube([0, 0.72, 0], [0.5, 1.2, 0.05], 0.032, CREAM, 8);
    p.tube([0, 0.52, 0], [-0.47, 0.88, 0.05], 0.028, CREAM, 8);
    pop(0, 1.95, 0, 0.42, CHERRY, CREAM);
    pop(0.58, 1.33, 0.06, 0.25, [1.0, 2.0, 0.5], LEMON, 0.35);
    pop(-0.54, 0.98, 0.06, 0.21, [1.4, 0.8, 2.8], PINK, -0.35);
  },

  // --- Robotene ---
  neongulv(p) { // metallplate med lysende striper
    p.box([0, -0.07, 0], [1.96, 0.12, 1.96], { tint: DARK });
    for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) {
      p.box([x, -0.004, z], [0.84, 0.02, 0.84], { tint: shade(METAL, x * z > 0 ? 0.62 : 0.5) });
      for (const a of [-0.36, 0.36]) for (const b of [-0.36, 0.36]) ball(p, x + a, 0.006, z + b, 0.024, METAL, [1, 0.4, 1], 7);
    }
    for (const at of [-0.945, 0, 0.945]) { p.box([at, -0.004, 0], [0.032, 0.02, 1.92], { tint: NEON }); p.box([0, -0.004, at], [1.92, 0.02, 0.032], { tint: NEON }); }
    ring(p, 0, 0.004, 0, 0.17, 0.02, HOT, [PI / 2, 0, 0], 20);
    p.add(new THREE.CylinderGeometry(0.15, 0.15, 0.025, 20), put(0, -0.002, 0), DARK, 0.3);
    for (const z of [-0.78, 0.78]) p.box([0, -0.18, z], [1.96, 0.12, 0.12], { tint: shade(METAL, 0.6) });
  },
  stalvegg(p) { // plater med bolter, og et vindu med lysende kant
    planked(p, 5, 0.14, (i) => shade(METAL, i % 2 ? 0.62 : 0.74));
    for (const s of [-1, 1]) {
      ring(p, 0, MID, s * 0.08, OPEN + 0.06, 0.06, DARK);
      ring(p, 0, MID, s * 0.115, OPEN + 0.01, 0.018, NEON, [0, 0, 0], 32);
      for (const x of [-0.92, 0.92]) { p.box([x, 1, s * 0.09], [0.16, 2, 0.08], { tint: DARK }); p.box([x, 1.05, s * 0.133], [0.03, 1.5, 0.02], { tint: x > 0 ? NEON : HOT }); }
      for (const y of [0.4, 1.96]) for (let i = 0; i < 8; i++) ball(p, -0.72 + i * 0.206, y + (y > 1 ? -0.07 : 0.06), s * 0.073, 0.024, METAL, [1, 1, 0.6], 7);
      // Varselstriper nederst.
      for (let i = 0; i < 12; i++) { const x = -0.84 + i * 0.14; const q = [[x, 0.07, s * 0.0745], [x + 0.14, 0.07, s * 0.0745], [x + 0.2 > 0.84 ? 0.84 : x + 0.2, 0.25, s * 0.0745], [x + 0.06, 0.25, s * 0.0745]]; p.quad(...(s > 0 ? q : q.reverse()), i % 2 ? ORANGE : [0.1, 0.1, 0.12]); }
    }
    for (let i = 0; i < 24; i++) { const at = (k, z) => [cos(k * PI / 12) * OPEN, MID + sin(k * PI / 12) * OPEN, z]; p.quad(at(i, 0.09), at(i, -0.09), at(i + 1, -0.09), at(i + 1, 0.09), DARK); }
    p.box([0, 1.98, 0], [2, 0.07, 0.22], { tint: DARK });
  },
  robotape(p) { // en robotape som vinker
    p.tube([0, 0, 0], [0, 0.12, 0], 0.46, DARK, 20, 0.42);
    ring(p, 0, 0.12, 0, 0.41, 0.02, NEON, [PI / 2, 0, 0], 28);
    for (const s of [-1, 1]) { p.tube([s * 0.17, 0.12, 0], [s * 0.17, 0.5, 0], 0.085, DARK, 9); p.box([s * 0.19, 0.18, 0.06], [0.24, 0.14, 0.36], { tint: ORANGE }); }
    p.box([0, 0.82, 0], [0.62, 0.62, 0.42], { tint: METAL });
    p.box([0, 0.86, 0.22], [0.42, 0.36, 0.03], { tint: DARK });
    [[-0.12, 0.94, HOT], [0, 0.94, LEMON], [0.12, 0.94, NEON]].forEach(([x, y, c]) => ball(p, x, y, 0.24, 0.035, c, [1, 1, 0.5], 9));
    for (let i = 0; i < 5; i++) p.box([-0.14 + i * 0.07, 0.79 + 0.012 * (i % 3), 0.24], [0.04, 0.07 + 0.04 * (i % 3), 0.02], { tint: NEON });
    p.tube([0, 1.1, 0], [0, 1.22, 0], 0.1, DARK, 10);
    p.box([0, 1.45, 0], [0.62, 0.46, 0.46], { tint: METAL });
    p.box([0, 1.36, 0.25], [0.5, 0.22, 0.06], { tint: [2.0, 1.5, 1.0] });
    p.box([0, 1.52, 0.24], [0.52, 0.2, 0.05], { tint: [0.08, 0.1, 0.14] });
    for (const s of [-1, 1]) {
      ball(p, s * 0.13, 1.52, 0.265, 0.068, NEON, [1, 1, 0.5], 12);
      p.tube([s * 0.31, 1.46, 0], [s * 0.4, 1.46, 0], 0.13, ORANGE, 14);
      p.tube([s * 0.4, 1.46, 0], [s * 0.42, 1.46, 0], 0.07, DARK, 10);
    }
    for (let i = 0; i < 6; i++) p.box([-0.15 + i * 0.06, 1.34, 0.284], [0.045, 0.06, 0.012], { tint: DARK });
    p.tube([0, 1.66, 0], [0, 1.84, 0], 0.02, DARK, 7);
    ball(p, 0, 1.88, 0, 0.06, HOT);
    // Den ene armen henger, og den andre vinker.
    for (const [s, elbow, hand] of [[-1, [-0.5, 0.72, 0.05], [-0.48, 0.42, 0.18]], [1, [0.6, 1.06, 0.05], [0.68, 1.46, 0.12]]]) {
      ball(p, s * 0.37, 1.02, 0, 0.115, ORANGE);
      p.tube([s * 0.37, 1.02, 0], elbow, 0.055, DARK, 9);
      ball(p, ...elbow, 0.075, METAL);
      p.tube(elbow, hand, 0.065, METAL, 10, 0.085);
      for (const k of [-1, 0, 1]) { const up = s > 0 ? 1 : -1; p.tube([hand[0] + k * 0.055, hand[1], hand[2]], [hand[0] + k * 0.085, hand[1] + up * 0.14, hand[2]], 0.026, ORANGE, 7); }
    }
  },
  plasmalampe(p) { // en glasskule med lyn i
    p.tube([0, 0, 0], [0, 0.1, 0], 0.26, DARK, 18, 0.22);
    p.tube([0, 0.1, 0], [0, 0.62, 0], 0.1, METAL, 12, 0.075);
    for (const y of [0.2, 0.32, 0.44]) ring(p, 0, y, 0, 0.105, 0.02, NEON, [PI / 2, 0, 0], 18);
    p.tube([0, 0.6, 0], [0, 0.72, 0], 0.1, DARK, 14, 0.17);
    ball(p, 0, 0.92, 0, 0.075, [9, 7, 9]);
    for (let i = 0; i < 9; i++) { // lynene ut mot glasset
      const [a, b] = [i * 2.4, -0.8 + 1.7 * (i / 8)];
      const at = (r, k) => [cos(a + 0.35 * sin(k * 9 + i)) * cos(b) * r, 0.92 + sin(b + 0.25 * cos(k * 7 + i)) * r, sin(a + 0.35 * sin(k * 9 + i)) * cos(b) * r];
      for (let k = 0; k < 3; k++) p.rod(at(0.06 + k * 0.055, k), at(0.06 + (k + 1) * 0.055, k + 1), 0.009, i % 2 ? HOT : NEON, 4);
    }
    // Buene rundt kula. Glasset selv er bare antydet, for alt her er tett.
    for (let i = 0; i < 3; i++) ring(p, 0, 0.92, 0, 0.235, 0.011, shade(METAL, 0.9), [0, i * PI / 3, 0], 26);
    ring(p, 0, 0.92, 0, 0.235, 0.011, shade(METAL, 0.9), [PI / 2, 0, 0], 26);
    ball(p, 0, 1.17, 0, 0.045, ORANGE);
  },
};

export const PARTS = [
  { kind: 'skipsvegg', tab: 'pakker', pack: 'pirat', like: 'vegg', name: 'Ship wall', at: 'kant', cost: [3, 0, 0], tough: 8, box: [1, 0, 2], paint: true },
  { kind: 'skattekiste', tab: 'pakker', pack: 'pirat', solid: [0.5, 0.75], name: 'Treasure chest', at: 'flis', cost: [2, 1, 1], tough: 7, box: [0.6, 0, 0.9] },
  { kind: 'kanon', tab: 'pakker', pack: 'pirat', solid: [0.45, 0.8], name: 'Coconut cannon', at: 'flis', cost: [2, 1, 2], tough: 9, box: [0.6, 0, 0.9] },
  { kind: 'skipsror', tab: 'pakker', pack: 'pirat', solid: [0.28, 1.1], name: "Ship's wheel", at: 'flis', cost: [2, 1, 0], tough: 5, box: [0.6, 0, 1.6] },
  { kind: 'kjeksgulv', tab: 'pakker', pack: 'godteri', like: 'gulv', name: 'Cookie floor', at: 'gulv', cost: [2, 0, 0], tough: 5, box: [1, -0.15, 0.02], paint: true },
  { kind: 'pepperkake', tab: 'pakker', pack: 'godteri', like: 'vegg', name: 'Gingerbread wall', at: 'kant', cost: [3, 0, 0], tough: 8, box: [1, 0, 2], paint: true },
  { kind: 'sukkerstang', tab: 'pakker', pack: 'godteri', like: 'stolpe', name: 'Candy pole', at: 'hjorne', cost: [1, 0, 0], tough: 6, box: [0.14, 0, 2], paint: true },
  { kind: 'slikkepinne', tab: 'pakker', pack: 'godteri', solid: [0.12, 1.6], name: 'Lollipop tree', at: 'flis', cost: [2, 1, 0], tough: 5, box: [0.6, 0, 2.3] },
  { kind: 'neongulv', tab: 'pakker', pack: 'robot', like: 'gulv', name: 'Neon floor', at: 'gulv', cost: [1, 0, 1], tough: 5, box: [1, -0.15, 0.02], paint: true },
  { kind: 'stalvegg', tab: 'pakker', pack: 'robot', like: 'vegg', name: 'Steel wall', at: 'kant', cost: [2, 0, 1], tough: 8, box: [1, 0, 2], paint: true },
  { kind: 'robotape', tab: 'pakker', pack: 'robot', solid: [0.42, 1.7], name: 'Robot ape', at: 'flis', cost: [2, 0, 3], tough: 14, box: [0.5, 0, 1.9] },
  { kind: 'plasmalampe', tab: 'pakker', pack: 'robot', solid: [0.22, 1.15], name: 'Plasma lamp', at: 'flis', cost: [1, 1, 1], tough: 3, box: [0.4, 0, 1.2], light: { high: 0.92, tint: [1.3, 1.5, 2.6] } },
];
