// Dypet i havet: tre nivåer med hvert sitt stup imellom, som ned i en dyphavsgrop.
// Du begynner på den grunne sletta i sør. Midt på ligger en hylle, og i nord er bunnen av gropa, der porten står.
import * as THREE from 'three';
import { rollC as roll } from './smaatt.js';

// z er omtrent der stupet er, drop er hvor langt det går ned, og wide er hvor bredt det er. Alt i meter.
const CLIFFS = [{ z: 42, drop: 12, wide: 6.4 }, { z: 19, drop: 14, wide: 7 }];
const [OUTSIDE, ROWS] = [44, 17]; // så langt utenfor kartet fjellet går, og hvor mange rader det har
const { clamp, smoothstep } = THREE.MathUtils;
const smooth = (n, a, b) => (a < b ? smoothstep(n, a, b) : 1 - smoothstep(n, b, a));
const swing = (x, i) => 1.1 * Math.sin(x * 0.13 + i * 2.1) + 0.6 * Math.sin(x * 0.37 + i * 4.3); // så mye kanten bukter seg

// Myke klumper mellom 0 og 1.
function lumps(u, v, i) {
  const [a, b] = [Math.floor(u), Math.floor(v)];
  const [s, t] = [smoothstep(u - a, 0, 1), smoothstep(v - b, 0, 1)];
  const spot = (p, q) => roll(p * 0.731 + q * 5.137 + i * 17.3);
  return (spot(a, b) * (1 - s) + spot(a + 1, b) * s) * (1 - t) + (spot(a, b + 1) * (1 - s) + spot(a + 1, b + 1) * s) * t;
}

export class Abyss {
  // Så mye dypere enn resten av havet er det her.
  extra(x, z) {
    let deep = 0;
    CLIFFS.forEach(({ z: edge, drop, wide }, i) => {
      const t = clamp((edge + swing(x, i) + wide / 2 - z) / wide, 0, 1);
      // Små hyller nedover i stupet, så det ser ut som fjell og ikke som en sklie.
      const rough = t + 0.07 * Math.sin(t * Math.PI * 6) + 0.05 * Math.sin(x * 0.9 + i) * Math.sin(t * Math.PI);
      deep += drop * clamp(rough, 0, 1);
    });
    return deep;
  }

  // Er bunnen flat her, så noe kan stå på den? r er hvor mye plass det trenger.
  flat(x, z, r = 1) {
    const here = this.extra(x, z);
    return [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => Math.abs(this.extra(x + a, z + b) - here) < 0.25);
  }

  // Fjellet i stupene. Det ligger utenpå bunnen og er knudrete, med hyller og sprekker. Samme form er fast og synlig.
  // depth er dybden i resten av havet, og x0 til x1 er kartet. Utenfor det er fjellet grovere.
  cliffs(depth, x0, x1) {
    const across = [];
    for (let x = x0 - OUTSIDE; x <= x1 + OUTSIDE; x += x < x0 || x >= x1 ? 4 : 0.8) across.push(x);
    return CLIFFS.map(({ z: edge, wide }, i) => {
      const g = new THREE.PlaneGeometry(1, 1, across.length - 1, ROWS);
      const { position } = g.attributes;
      const made = new Float32Array(position.count * 4);
      const [at, out] = [new THREE.Vector3(), new THREE.Vector3()];
      for (let j = 0; j <= ROWS; j++) across.forEach((x, k) => {
        const t = -0.07 + 1.14 * (j / ROWS);
        const z = edge + swing(x, i) + wide / 2 - t * wide;
        out.set((this.extra(x + 0.3, z) - this.extra(x - 0.3, z)) / 0.6, 1, (this.extra(x, z + 0.3) - this.extra(x, z - 0.3)) / 0.6).normalize();
        const y = -depth - this.extra(x, z);
        // Store klumper, og så lag på lag. Øverst og nederst går fjellet ned i sanden.
        const lump = lumps(x * 0.42, y * 0.36, i), crack = lumps(x * 1.1 + 40, y * 0.8, i);
        const rough = 0.15 + 0.85 * lump + 0.3 * crack + 0.16 * Math.sin(y * 2.3 + 5 * lump);
        const ends = smooth(t, -0.07, 0.08) * smooth(t, 1.07, 0.92);
        at.set(x, y, z).addScaledVector(out, -0.3 + (0.35 + rough) * ends);
        const n = j * across.length + k;
        position.setXYZ(n, at.x, at.y, at.z);
        made.set([0.75 + 0.35 * crack, 0.45 + 0.55 * smooth(rough, 0.2, 0.9), 0, 0], n * 4); // sprekkene er mørke
      });
      g.setAttribute('color', new THREE.BufferAttribute(made, 4));
      g.computeVertexNormals();
      return g;
    });
  }
}
