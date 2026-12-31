// Hugger ut apen av stein ved innsjøen (fjernsyn.js), og skriver den til fjernape.js. Kjør: node verden/verktoy/fjernape.mjs
import { writeFileSync } from 'node:fs';

// --- Apen, som avstander: hvor langt et sted er fra steinen. Under null er inne i den. ---
const { min, max, hypot, abs } = Math;
const blend = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const egg = (x, y, z, [cx, cy, cz, rx, ry, rz]) => { const [u, v, w] = [(x - cx) / rx, (y - cy) / ry, (z - cz) / rz]; const l = hypot(u, v, w); return (l - 1) * min(rx, ry, rz) * (l > 1 ? 1 : 0.9); };
const limb = (x, y, z, [ax, ay, az, bx, by, bz, r, s]) => {
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)));
  return hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - r - (s - r) * t;
};
const BODY = [[0, 0.2, -0.05, 0.27, 0.2, 0.22], [0, 0.4, 0, 0.235, 0.25, 0.21], [0, 0.6, -0.01, 0.27, 0.16, 0.18]];
const HEAD = [[0, 0.865, 0.05, 0.145, 0.15, 0.14], [0, 0.8, 0.18, 0.105, 0.066, 0.1]];
const LIMBS = [[0.24, 0.65, 0, 0.36, 0.41, 0.08, 0.095, 0.075], [0.36, 0.41, 0.08, 0.27, 0.29, 0.33, 0.075, 0.06], [0.14, 0.14, 0.05, 0.27, 0.23, 0.33, 0.115, 0.09], [0.27, 0.23, 0.33, 0.22, 0.02, 0.36, 0.085, 0.07]];
function body(x, y, z) {
  const s = abs(x);
  let d = 9;
  for (const e of BODY) d = blend(d, egg(x, y, z, e), 0.09);
  for (const l of LIMBS) d = blend(d, limb(s, y, z, l), 0.05);
  d = blend(d, egg(s, y, z, [0.22, 0.02, 0.44, 0.085, 0.05, 0.11]), 0.03);
  return d;
}
function head(x, y, z) {
  const s = abs(x);
  let h = 9;
  for (const e of HEAD) h = blend(h, egg(x, y, z, e), 0.05);
  h = blend(h, egg(s, y, z, [0.165, 0.87, 0.04, 0.05, 0.065, 0.03]), 0.02);           // ørene
  h = blend(h, limb(s, y, z, [0, 0.915, 0.18, 0.1, 0.905, 0.13, 0.028, 0.024]), 0.02);  // brynet
  h = max(h, -egg(s, y, z, [0.052, 0.869, 0.2, 0.026, 0.02, 0.03]));               // øyehulene
  h = max(h, -limb(s, y, z, [0, 0.775, 0.283, 0.082, 0.795, 0.235, 0.01, 0.009]));      // munnen, som smiler litt
  h = max(h, -egg(s, y, z, [0.024, 0.828, 0.272, 0.012, 0.01, 0.02]));                 // neseborene
  return h;
}

// Lager en flate av avstandene: ett punkt i hver rute flaten går gjennom, midt mellom der den krysser kantene.
function carve(f, [x0, x1, y0, y1, z0, z1], step) {
  const [nx, ny, nz] = [Math.ceil((x1 - x0) / step) + 1, Math.ceil((y1 - y0) / step) + 1, Math.ceil((z1 - z0) / step) + 1];
  const at = (i, j, k) => i + nx * (j + ny * k);
  const v = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(x0 + i * step, y0 + j * step, z0 + k * step);
  const [position, index, cell] = [[], [], new Int32Array(v.length).fill(-1)];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let [n, a, b, c] = [0, 0, 0, 0];
    for (let e = 0; e < 12; e++) {
      const axis = e >> 2;
      const o = [0, 0, 0];
      o[(axis + 1) % 3] = e & 1; o[(axis + 2) % 3] = (e >> 1) & 1;
      const p = v[at(i + o[0], j + o[1], k + o[2])];
      const q = v[at(i + o[0] + (axis === 0), j + o[1] + (axis === 1), k + o[2] + (axis === 2))];
      if (p < 0 === q < 0) continue;
      o[axis] += p / (p - q);
      n++; a += o[0]; b += o[1]; c += o[2];
    }
    if (!n) continue;
    cell[at(i, j, k)] = position.length / 3;
    position.push(x0 + (i + a / n) * step, y0 + (j + b / n) * step, z0 + (k + c / n) * step);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const here = v[at(i, j, k)] < 0;
    for (const [q, a, b, c, d] of [
      [at(i + 1, j, k), at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k)],
      [at(i, j + 1, k), at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1)],
      [at(i, j, k + 1), at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k)],
    ]) {
      if (here === v[q] < 0) continue;
      const [A, B, C, D] = [a, b, c, d].map((t) => cell[t]);
      if (here) index.push(A, B, C, A, C, D); else index.push(A, C, B, A, D, C);
    }
  }
  return { position, index };
}

const SCALE = 20000;
const [position, index] = [[], []];
for (const part of [carve(body, [-0.54, 0.54, -0.1, 0.84, -0.36, 0.66], 0.046), carve(head, [-0.26, 0.26, 0.66, 1.06, -0.13, 0.33], 0.0145)]) {
  const from = position.length / 3;
  position.push(...part.position.map((v) => Math.round(v * SCALE)));
  index.push(...part.index.map((i) => i + from));
}
const text = (list) => Buffer.from(Int16Array.from(list).buffer).toString('base64');
writeFileSync(new URL('../fjernape.js', import.meta.url), `// Laget av verktoy/fjernape.mjs. Ikke endre for hånd.\nexport const SCALE = ${SCALE};\nexport const CARVED = '${text(position)}';\nexport const CORNERS = '${text(index)}';\n`);
console.log(position.length / 3, 'punkter', index.length / 3, 'trekanter');
