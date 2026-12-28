// Dypet i havet: tre nivåer med hvert sitt stup imellom, som ned i en dyphavsgrop.
// Du begynner på den grunne sletta i sør. Midt på ligger en hylle, og i nord er bunnen av gropa, der porten står.
import * as THREE from 'three';

// z er omtrent der stupet er, drop er hvor langt det går ned, og wide er hvor bredt det er. Alt i meter.
const CLIFFS = [{ z: 42, drop: 12, wide: 6.4 }, { z: 19, drop: 14, wide: 7 }];
const { clamp } = THREE.MathUtils;
const swing = (x, i) => 1.1 * Math.sin(x * 0.13 + i * 2.1) + 0.6 * Math.sin(x * 0.37 + i * 4.3); // så mye kanten bukter seg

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

  // Stupene som trekanter, så de er like faste som steinene. depth er dybden i resten av havet.
  walls(depth, x0, x1) {
    const parts = [];
    for (const { z, wide } of CLIFFS) {
      const g = new THREE.PlaneGeometry(x1 - x0, wide + 5, Math.round(x1 - x0), Math.round(wide + 5)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, z);
      const { position } = g.attributes;
      for (let i = 0; i < position.count; i++) position.setY(i, -depth - this.extra(position.getX(i), position.getZ(i)));
      parts.push(new THREE.Mesh(g));
    }
    return parts;
  }
}
