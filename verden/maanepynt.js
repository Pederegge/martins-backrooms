// Det apene har bygd på månen: landeren i gullfolie, månebilen, veksthuset med bananer, og en liten robot som kjører rundt og hilser på deg.
// Hvor tingene står, er i maane.js.
import * as THREE from 'three';
import { SHADE, shading } from './dagslys.js';
import * as look from './flater.js';
import { DUSTY, Pile, air } from './ruinlys.js';
import { clamp, rollB as roll, wrap } from './smaatt.js';
import { leaf } from './tretopp.js';
import { rounded } from './treklosser.js';

const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const [turnX, turnY, turnZ] = ['X', 'Y', 'Z'].map((k) => (a) => new THREE.Matrix4()[`makeRotation${k}`](a));
const lathe = (points, sides = 32) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);
const [GOLD, WHITE, DARK, ORANGE, STEEL, RUBBER] = [[1.15, 0.7, 0.2], [0.95, 0.95, 0.95], [0.12, 0.12, 0.14], [1, 0.36, 0.08], [0.8, 0.83, 0.88], [0.09, 0.09, 0.1]];

// Folie og blankt metall. Det speiler svart himmel, grå bakke, sola og jorda. crinkle er hvor krøllet det er.
export function foil(crinkle = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, ...shading, uNoise: look.shared.uNoise }, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 tint; varying vec3 vN, vP, vTint; void main() { vP = position; vN = normal; vTint = tint; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vN, vP, vTint;
      ${DUSTY}
      ${SHADE}
      // Folien er en haug små, skjeve flater. Den nærmeste bestemmer helningen.
      vec3 fold(vec2 q) {
        vec2 c = floor(q), f = fract(q); float near = 9.0; vec3 way = vec3(0.0);
        for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) {
          vec2 o = vec2(i, j), r = fract(sin(vec2(dot(c + o, vec2(127.1, 311.7)), dot(c + o, vec2(269.5, 183.3)))) * 43758.5);
          float d = length(o + r - f); if (d < near) { near = d; way = vec3(r, fract(r.x * 17.0 + r.y * 5.0)) - 0.5; }
        }
        return way;
      }
      vec3 around(vec3 r) {
        vec3 c = mix(vec3(0.22, 0.215, 0.2), vec3(0.015, 0.018, 0.03), smoothstep(-0.12, 0.1, r.y));
        c += vec3(0.5, 0.49, 0.46) * smoothstep(0.16, 0.0, abs(r.y - 0.02)) * (0.4 + 0.6 * max(dot(normalize(r.xz), normalize(uWay.xz)), 0.0));
        c += vec3(0.1, 0.25, 0.6) * smoothstep(0.93, 0.97, dot(r, normalize(vec3(-0.25, 0.5, -0.83))));
        return c;
      }
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP); if (!gl_FrontFacing) n = -n;
        vec3 a = abs(n); vec2 q = a.y > a.x && a.y > a.z ? vP.xz : a.x > a.z ? vP.zy : vP.xy;
        float open = mix(0.05, 1.0, reaches(vP, n)), far = distance(vP, cameraPosition);
        vec3 b = (fold(q * 5.0) * 0.55 + fold(q * 11.0 + 3.0) * 0.4 * smoothstep(14.0, 5.0, far)) * ${crinkle.toFixed(2)} + (texture2D(uNoise, q * 0.9).rgb - 0.5) * 0.1;
        n = normalize(n + b);
        vec3 r = reflect(-v, n);
        vec3 c = vTint * (around(r) * 1.25 + uSoft * 0.5 + uSunny * open * (0.2 * max(dot(n, uWay), 0.0) + 1.5 * pow(max(dot(r, uWay), 0.0), 14.0)));
        gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Ting som lyser av seg selv: vinduer, lykter og skjermer. De tegnes i ett.
export const lit = () => new THREE.ShaderMaterial({
  vertexShader: 'attribute vec3 tint; varying vec3 vTint; varying vec2 vUv; void main() { vTint = tint; vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'varying vec3 vTint; void main() { gl_FragColor = vec4(vTint, 1.0); \n#include <colorspace_fragment>\n }',
});

// Basen til apene på fjellet mot sør: kupler med lys i vinduene, solceller, og en rakett klar i utskytningstårnet. Utenfor det du når.
// Gir radaren tilbake, for den svinger rundt.
export function base({ kit, gold, glow }, ground, material) {
  const WARM = [1.25, 0.72, 0.26], low = (x, z, r) => Math.max(...[-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => ground(x + i * r, z + k * r))));
  const rod = (a, b, w, tint = STEEL) => kit.tube(a, b, w, tint, 7);
  // Kuplene står på hver sin sokkel, med ribber, to rader vinduer og en sluse mot dalen.
  const domes = [[14, 101, 6.2], [26, 104, 4.2], [4.5, 104, 3.8]].map(([x, z, r]) => {
    const y = low(x, z, r * 0.6) - 0.4, m = at(x, y, z);
    kit.add(lathe([[r * 1.12, -9], [r * 1.12, 0], [r * 1.02, 0.35], [r, 0.4], [r, 1.5], [r * 1.04, 1.55], [r * 1.04, 1.8], [r * 0.98, 1.85]], 36), m, [0.5, 0.5, 0.53]);
    kit.add(lathe(Array.from({ length: 9 }, (_, i) => [Math.max(0.001, r * 0.98 * Math.cos(i * 0.1963)), 1.85 + r * 0.8 * Math.sin(i * 0.1963)]), 36), m, WHITE);
    for (let k = 0; k < 12; k++) kit.add(new THREE.TorusGeometry(r * 0.985, 0.09, 4, 9, Math.PI / 2).scale(1, 0.81, 1).translate(0, 1.85, 0), m.clone().multiply(turnY(k * 0.5236)), k % 3 ? STEEL : ORANGE);
    for (let k = 0; k < 24; k++) if (roll(k * 3.1 + x) > 0.22) glow.add(new THREE.PlaneGeometry(r * 0.13, 0.62), m.clone().multiply(turnY(k * 0.2618)).multiply(at(0, 0.98, r + 0.03)), WARM.map((c) => c * (0.6 + 0.5 * roll(k + z))));
    for (let k = 0; k < 12; k++) if (roll(k * 5.3 + z) > 0.4) glow.add(new THREE.CircleGeometry(r * 0.075, 12), m.clone().multiply(turnY(k * 0.5236 + 0.26)).multiply(at(0, 1.85 + r * 0.8 * 0.5 + 0.02, r * 0.86)).multiply(turnX(-0.62)), WARM);
    kit.add(lathe([[r * 0.24, 0], [r * 0.24, 0.3], [r * 0.12, 0.6], [0.001, 0.65]], 16), m.clone().multiply(at(0, 1.8 + r * 0.8, 0)), ORANGE);
    return [x, y, z, r];
  });
  // Gangene mellom kuplene.
  for (const [a, b] of [[0, 1], [0, 2]]) {
    const [p, q] = [domes[a], domes[b]].map(([x, y, z]) => new THREE.Vector3(x, y + 1.2, z));
    kit.tube(p.toArray(), q.toArray(), 0.95, [0.78, 0.79, 0.83], 14);
    for (let k = 0.42; k < 0.8; k += 0.09) { const c = p.clone().lerp(q, k), d = p.clone().lerp(q, k + 0.025); kit.tube(c.toArray(), d.toArray(), 1.08, STEEL, 14); }
  }
  // Solcellene, i tre rekker på skrå mot sola.
  for (let k = 0; k < 6; k++) {
    const [x, z] = [34 + (k % 3) * 4.4, 99.5 + (k > 2 ? 4 : 0)], y = low(x, z, 1.2), m = at(x, y + 1.7, z).multiply(turnY(1.1)).multiply(turnX(0.75));
    rod([x, y - 3, z], [x, y + 1.7, z], 0.12);
    kit.add(rounded(3.5, 0.12, 2.4, { round: 0.04 }), m, STEEL);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) gold.add(new THREE.PlaneGeometry(0.78, 1.08).rotateX(-Math.PI / 2), m.clone().multiply(at(-1.26 + i * 0.84, 0.075, -0.57 + j * 1.14)), [0.1, 0.2, 0.6]);
  }
  // Raketten på plattformen. Hvit og oransje, med banan på siden, fire finner og tre dyser.
  const [x, z] = [58, 102], y = low(x, z, 4) + 0.6, m = at(x, y, z);
  kit.add(lathe([[6.4, -10], [6.4, -0.3], [6.1, 0], [2.4, 0], [2.2, -0.6], [0.001, -0.6]], 28), m, [0.46, 0.46, 0.49]);
  for (let k = 0; k < 16; k++) glow.add(new THREE.SphereGeometry(0.13, 8, 6), m.clone().multiply(turnY(k * 0.3927)).multiply(at(0, 0.12, 5.7)), k % 2 ? WARM : [1.2, 0.3, 0.08]);
  const hull = [[1.55, 2.1], [2.0, 3.4], [2.2, 6], [2.2, 14], [2.05, 16.5], [1.65, 19], [1.05, 21.2], [0.4, 22.8], [0.001, 23.3]];
  for (const [from, to, tint] of [[0, 2, ORANGE], [2, 3, WHITE], [3, 5, [0.9, 0.9, 0.92]], [5, 8, ORANGE]]) kit.add(lathe(hull.slice(from, to + 1), 30), m, tint);
  for (const h of [6, 9, 12, 14]) kit.add(new THREE.TorusGeometry(2.21, 0.07, 5, 30).rotateX(Math.PI / 2), m.clone().multiply(at(0, h, 0)), h === 9 ? GOLD : [0.3, 0.3, 0.34]);
  for (let k = 0; k < 4; k++) {
    const fin = new THREE.ExtrudeGeometry(new THREE.Shape([[1.8, 2.6], [4.1, 0.2], [4.3, 0.2], [4.3, 3], [2.1, 7.4]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.26, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
    kit.add(fin.translate(0, 0, -0.13), m.clone().multiply(turnY(k * 1.5708 + 0.78)), k % 2 ? ORANGE : WHITE);
  }
  for (let k = 0; k < 3; k++) kit.add(lathe([[0.3, 2.3], [0.42, 1.8], [0.78, 0.9], [0.7, 0.9], [0.3, 1.9]], 16), m.clone().multiply(turnY(k * 2.094)).multiply(at(0, 0, 0.85)), DARK);
  const face = m.clone().multiply(turnY(Math.PI + 0.5)); // siden som vender mot deg
  for (const [h, r] of [[16.2, 0.62], [12.9, 0.4], [11.4, 0.4]]) {
    const out = h > 14 ? 2.06 : 2.18;
    glow.add(new THREE.CircleGeometry(r, 20), face.clone().multiply(at(0, h, out + 0.06)), WARM);
    kit.add(new THREE.TorusGeometry(r + 0.05, 0.12, 7, 22), face.clone().multiply(at(0, h, out + 0.02)), STEEL);
  }
  // Tårnet ved siden av, med trapp av stag, to broer inn til raketten og en kran øverst.
  const [tx, tz, half] = [x - 6.2, z + 0.6, 1.25], tall = 24, corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [tx + a * half, tz + b * half]);
  for (const [a, b] of corner) rod([a, y - 9, b], [a, y + tall, b], 0.16, ORANGE);
  for (let h = 0; h < tall; h += 3) for (let k = 0; k < 4; k++) {
    const [[a, b], [c, d]] = [corner[k], corner[(k + 1) % 4]];
    rod([a, y + h, b], [c, y + h + 3, d], 0.075); rod([a, y + h + 3, b], [c, y + h + 3, d], 0.1);
    if (k === 0 && h % 6 === 0) glow.add(new THREE.SphereGeometry(0.2, 8, 6), at(tx, y + h + 2.6, tz - half), WARM);
  }
  for (const h of [9.2, 17.6]) { kit.add(rounded(3.6, 0.3, 1.3, { round: 0.06 }), at(x - 3.7, y + h, z + 0.4), STEEL); for (const s of [-0.62, 0.62]) rod([x - 5.4, y + h + 1.1, z + 0.4 + s], [x - 2, y + h + 1.1, z + 0.4 + s], 0.05, ORANGE); }
  rod([tx - 3, y + tall + 0.6, tz], [x + 0.6, y + tall + 0.6, tz - 0.4], 0.2, ORANGE); rod([tx, y + tall, tz], [tx, y + tall + 3, tz], 0.14, ORANGE);
  for (const end of [tx - 3, x + 0.6]) rod([tx, y + tall + 3, tz], [end, y + tall + 0.7, tz - (end > tx ? 0.4 : 0)], 0.05);
  glow.add(new THREE.SphereGeometry(0.3, 10, 8), at(tx, y + tall + 3.2, tz), [1.4, 0.16, 0.06]);
  // Radaren på den største kuplen.
  const pile = new Pile(), [dx, dy, dz, dr] = domes[0];
  pile.tube([0, 0, 0], [0, 2, 0], 0.2, STEEL, 10);
  const tip = at(0, 2.6, 0).multiply(turnX(1.05)), bowl = [[0.001, 0], [1.2, 0.18], [2.2, 0.62], [2.9, 1.25]];
  pile.add(lathe(bowl, 30), tip, [0.8, 0.8, 0.84]);
  pile.add(lathe([...bowl].reverse().map(([r, h]) => [r, h + 0.09]), 30), tip, WHITE);
  pile.add(new THREE.TorusGeometry(2.92, 0.09, 6, 34).rotateX(Math.PI / 2), tip.clone().multiply(at(0, 1.29, 0)), ORANGE);
  for (let k = 0; k < 3; k++) pile.add(new THREE.CylinderGeometry(0.035, 0.035, 3, 5), tip.clone().multiply(turnY(k * 2.094)).multiply(at(0, 1.7, 1)).multiply(turnX(-0.72)), STEEL);
  pile.add(new THREE.SphereGeometry(0.2, 12, 8), tip.clone().multiply(at(0, 2.75, 0)), ORANGE);
  const radar = pile.mesh(material);
  radar.position.set(dx, dy + 1.9 + dr * 0.8, dz);
  return radar;
}

// Månelanderen. dekket er 5,2 bredt med toppen i 3,4, og kapselen går opp til 6,4. ground gir høyden på bakken.
export function lander({ kit, gold, glow }, { x: lx, z: lz }, ground, signs) {
  const deck = rounded(5.2, 1.36, 5.2, { round: 0.5 });
  gold.add(deck, at(lx, 2.68, lz), GOLD);
  for (const y of [2.12, 3.22]) for (const [a, b, w, d] of [[0, 1, 4.4, 0.1], [0, -1, 4.4, 0.1], [1, 0, 0.1, 4.4], [-1, 0, 0.1, 4.4]]) kit.box([lx + a * 2.6, y, lz + b * 2.6], [w, 0.07, d], { tint: STEEL });
  kit.add(rounded(5.3, 0.12, 5.3, { round: 0.05 }), at(lx, 3.41, lz), WHITE);
  // Luker, bokser og en tank på hver side av dekket.
  for (const s of [-1, 1]) { kit.add(rounded(1.3, 0.8, 0.12, { round: 0.05 }), at(lx + s * 1.55, 2.68, lz - 2.62), WHITE); kit.add(rounded(1.05, 0.55, 0.12, { round: 0.05 }), at(lx + s * 1.55, 2.68, lz - 2.67), [0.7, 0.72, 0.76]); gold.add(new THREE.SphereGeometry(0.62, 26, 18), at(lx + s * 2.7, 2.6, lz + 0.9), [1, 0.95, 0.85]); kit.add(new THREE.TorusGeometry(0.63, 0.05, 8, 30).rotateY(Math.PI / 2), at(lx + s * 2.7, 2.6, lz + 0.9), DARK); }
  // Kapselen, i plater med fuger mellom.
  const shell = [[1.75, 0], [1.93, 0.3], [1.95, 0.6], [1.88, 1.6], [1.8, 2.0], [1.5, 2.5], [1.2, 2.86], [0.6, 2.97], [0, 2.98]];
  kit.add(lathe(shell.map(([r, y]) => [Math.max(0, r - 0.03), y]), 40), at(lx, 3.45, lz), [0.25, 0.26, 0.3]);
  for (let k = 0; k < 10; k++) for (const [i, j] of [[0, 3], [3, 5], [5, 7]]) {
    const g = new THREE.LatheGeometry(shell.slice(i, j + 1).map(([r, y], n, l) => new THREE.Vector2(r, y + (n === 0 ? 0.025 : n === l.length - 1 ? -0.025 : 0))), 4, (k / 10) * 6.283 + 0.015, 0.6283 - 0.03);
    kit.add(g, at(lx, 3.45, lz), WHITE.map((c) => c * (0.86 + 0.16 * roll(k * 3 + i))));
  }
  kit.add(lathe([[0.62, 2.95], [0.62, 3.0], [0.5, 3.0], [0.5, 2.94]], 30), at(lx, 3.44, lz), ORANGE);
  for (const y of [0.72, 2.02]) kit.add(new THREE.TorusGeometry(y < 1 ? 1.96 : 1.83, 0.045, 8, 44).rotateX(Math.PI / 2), at(lx, 3.45 + y, lz), y < 1 ? ORANGE : STEEL);
  // To runde vinduer med lys inne, og døra mellom dem.
  for (const s of [-1, 1]) {
    const m = at(lx, 5.1, lz).multiply(turnY(Math.PI + s * 0.52));
    glow.add(new THREE.CircleGeometry(0.42, 28), m.clone().multiply(at(0, 0, 1.915)), [1.0, 0.62, 0.26]);
    glow.add(new THREE.CircleGeometry(0.2, 20).scale(1.25, 0.7, 1), m.clone().multiply(at(0.1, 0.17, 1.92)), [1.5, 1.1, 0.6]);
    kit.add(new THREE.TorusGeometry(0.46, 0.075, 12, 34), m.clone().multiply(at(0, 0, 1.91)), STEEL);
    for (let k = 0; k < 8; k++) kit.add(new THREE.SphereGeometry(0.028, 8, 6), m.clone().multiply(at(0.46 * Math.cos(k * 0.785), 0.46 * Math.sin(k * 0.785), 1.985)), DARK);
  }
  kit.add(rounded(0.8, 1.1, 0.12, { round: 0.05 }), at(lx, 4.18, lz - 1.95), [0.74, 0.76, 0.8]);
  kit.add(new THREE.TorusGeometry(0.13, 0.025, 8, 20), at(lx + 0.2, 4.2, lz - 2.03), ORANGE);
  // Små styremotorer i fire hjørner, antenner og en parabol.
  for (let k = 0; k < 4; k++) { const m = at(lx, 5.35, lz).multiply(turnY(k * 1.571 + 0.785)); kit.add(rounded(0.3, 0.3, 0.3, { round: 0.05 }), m.clone().multiply(at(0, 0, 1.95)), [0.5, 0.52, 0.56]); for (const [a, b, r] of [[0, 1, turnX(0)], [0, -1, turnX(Math.PI)], [1, 0, turnZ(-1.571)], [-1, 0, turnZ(1.571)]]) kit.add(lathe([[0.03, 0], [0.05, 0.08], [0.1, 0.22], [0.085, 0.22], [0.03, 0.06]], 16), m.clone().multiply(at(a * 0.15, b * 0.15, 2)).multiply(r), DARK); }
  kit.tube([lx + 1.2, 6, lz + 0.9], [lx + 1.9, 8.6, lz + 1.4], 0.03, WHITE, 10);
  glow.add(new THREE.SphereGeometry(0.1, 14, 10), at(lx + 1.9, 8.62, lz + 1.4), [1.6, 0.25, 0.08]);
  kit.tube([lx - 1.5, 5.8, lz + 0.8], [lx - 2.1, 6.7, lz + 1.1], 0.05, STEEL, 10);
  kit.add(lathe([[0, 0], [0.35, 0.05], [0.7, 0.24], [0.68, 0.27], [0.34, 0.09], [0, 0.04]], 32), at(lx - 2.1, 6.75, lz + 1.1).multiply(turnX(-0.9)), WHITE);
  // Motoren under, og beina med støtdempere og store fotplater.
  gold.add(lathe([[0.42, 0], [0.5, -0.3], [0.78, -0.9], [1.12, -1.4], [1.06, -1.4], [0.7, -0.88], [0.4, -0.2]], 36), at(lx, 2.05, lz), [0.42, 0.4, 0.42]);
  for (let k = 0; k < 4; k++) kit.add(new THREE.TorusGeometry(0.56 + 0.15 * k, 0.025, 6, 32).rotateX(Math.PI / 2), at(lx, 1.68 - 0.26 * k, lz), [0.5, 0.42, 0.36]);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const [x, z] = [lx + a * 3.7, lz + b * 3.7];
    const y = ground(x, z);
    const [top, foot] = [[lx + a * 2.4, 3, lz + b * 2.4], [x, y + 0.2, z]];
    const mid = top.map((v, i) => v + (foot[i] - v) * 0.5);
    gold.tube(top, mid, 0.17, GOLD, 16); kit.tube(mid, foot, 0.1, STEEL, 16);
    kit.add(new THREE.SphereGeometry(0.19, 16, 12), at(...mid), DARK);
    for (const s of [0, 1]) kit.tube(s ? [lx + a * 1.4, 2.1, lz + b * 2.4] : [lx + a * 2.4, 2.1, lz + b * 1.4], [x, y + 0.75, z], 0.06, STEEL, 12);
    gold.add(lathe([[0, 0.12], [0.2, 0.13], [0.55, 0.1], [0.74, 0.2], [0.78, 0.17], [0.6, 0], [0, 0]], 30), at(x, y + 0.03, z), GOLD);
    kit.add(new THREE.SphereGeometry(0.17, 16, 12), at(x, y + 0.22, z), DARK);
  }
  // Stigen, med et rekkverk på dekket.
  for (let y = 0.5; y < 3.4; y += 0.42) kit.tube([lx - 0.45, y, lz - 2.95], [lx + 0.45, y, lz - 2.95], 0.04, ORANGE, 10);
  for (const s of [-1, 1]) kit.tube([lx + s * 0.45, 0, lz - 3], [lx + s * 0.45, 3.5, lz - 2.82], 0.045, STEEL, 12);
  // Lyskastere foran, og skiltet.
  for (const s of [-1, 1]) { const m = at(lx + s * 2.15, 3.7, lz - 2.4).multiply(turnX(0.35)); kit.add(lathe([[0, 0.22], [0.13, 0.2], [0.2, 0], [0.17, 0]], 22).rotateX(Math.PI / 2), m, DARK); glow.add(new THREE.CircleGeometry(0.16, 20).rotateY(Math.PI), m, [1.8, 1.7, 1.4]); kit.tube([lx + s * 2.15, 3.45, lz - 2.35], [lx + s * 2.15, 3.62, lz - 2.35], 0.04, DARK, 8); }
  signs.push([['APE ONE'], { kind: 'metall', wide: 1.5, high: 0.42, board: '#d2501c', ink: '#fff0d8', bright: 0.95 }, [lx, 3.02, lz - 2.7], Math.PI]);
}

// Månebilen: planet, seks hjul med trådnett, seter, styrespak, parabol og lykter.
export function rover({ kit, gold, glow }, { x, z }, y) {
  const m = at(x, y, z);
  const put = (pile, g, px, py, pz, tint, turn = null) => pile.add(g, m.clone().multiply(at(px, py, pz)).multiply(turn ?? new THREE.Matrix4()), tint);
  const bar = (a, b, r, tint) => kit.tube([x + a[0], y + a[1], z + a[2]], [x + b[0], y + b[1], z + b[2]], r, tint, 12);
  put(kit, rounded(1.7, 0.14, 3.2, { round: 0.05 }), 0, 0.76, 0, WHITE);
  put(gold, rounded(1.3, 0.24, 2.7, { round: 0.08 }), 0, 0.6, 0, GOLD);
  for (const s of [-1, 1]) {
    bar([s * 0.86, 0.66, -1.5], [s * 0.86, 0.66, 1.5], 0.05, STEEL);
    for (const b of [-1.2, 0, 1.2]) {
      // Hjulet: en åpen felg, eiker, og et dekk med knaster.
      put(kit, new THREE.TorusGeometry(0.38, 0.11, 12, 34).scale(1, 1, 1.35).rotateY(Math.PI / 2), s * 1.05, 0.5, b, RUBBER);
      for (let k = 0; k < 14; k++) put(kit, rounded(0.3, 0.05, 0.07, { round: 0.02, steps: 1 }), s * 1.05, 0.5, b, [0.2, 0.2, 0.22], turnX((k / 14) * 6.283).multiply(at(0, 0.485, 0)));
      for (let k = 0; k < 6; k++) put(gold, new THREE.CylinderGeometry(0.022, 0.03, 0.27, 8), s * 1.09, 0.5, b, GOLD, turnX((k / 6) * 6.283).multiply(at(0, 0.15, 0)));
      put(kit, new THREE.CylinderGeometry(0.1, 0.1, 0.18, 18).rotateZ(Math.PI / 2), s * 1.08, 0.5, b, ORANGE);
      bar([s * 0.62, 0.6, b], [s * 1.02, 0.5, b], 0.045, STEEL);
      put(kit, new THREE.CylinderGeometry(0.6, 0.6, 0.34, 16, 1, true, -0.8, 1.6).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), s * 1.05, 0.47, b, WHITE, turnX(Math.PI / 2 * 0));
    }
    // Setene er av vevde bånd i en ramme.
    put(kit, rounded(0.6, 0.1, 0.56, { round: 0.04 }), s * 0.38, 1.05, 0.22, ORANGE);
    put(kit, rounded(0.6, 0.72, 0.1, { round: 0.04 }), s * 0.38, 1.42, 0.52, ORANGE);
    for (let k = 0; k < 3; k++) put(kit, rounded(0.5, 0.03, 0.03, { round: 0.01, steps: 1 }), s * 0.38, 1.2 + k * 0.2, 0.46, [0.6, 0.18, 0.04]);
    for (const q of [-0.27, 0.27]) { bar([s * 0.38 + q, 0.82, 0.5], [s * 0.38 + q, 1.8, 0.56], 0.022, STEEL); bar([s * 0.38 + q, 0.82, -0.02], [s * 0.38 + q, 1.03, -0.02], 0.022, STEEL); }
    // Lykter foran.
    put(kit, lathe([[0, 0.16], [0.1, 0.15], [0.15, 0], [0.12, 0]], 20).rotateX(Math.PI / 2), s * 0.55, 0.92, -1.62, DARK);
    put(glow, new THREE.CircleGeometry(0.12, 18).rotateY(Math.PI), s * 0.55, 0.92, -1.625, [1.8, 1.7, 1.4]);
  }
  bar([0, 0.82, -0.35], [0, 1.25, -0.28], 0.03, DARK);
  put(kit, new THREE.SphereGeometry(0.06, 14, 10), 0, 1.28, -0.27, ORANGE);
  put(kit, rounded(0.5, 0.3, 0.14, { round: 0.04 }), 0, 1.02, -0.62, [0.5, 0.52, 0.56], turnX(-0.4));
  put(glow, new THREE.PlaneGeometry(0.36, 0.18), 0, 1.04, -0.54, [0.12, 0.75, 0.62], turnX(-0.4));
  // Lasten: steinprøver i en kasse, og en bunt med bananer.
  put(kit, rounded(1.4, 0.36, 0.7, { round: 0.05 }), 0, 1.0, 1.15, [0.62, 0.64, 0.68]);
  for (let k = 0; k < 5; k++) put(kit, new THREE.IcosahedronGeometry(0.13 + 0.05 * roll(k), 1), -0.45 + k * 0.2, 1.2, 1.1 + 0.2 * (roll(k * 3) - 0.5), [0.5, 0.49, 0.47]);
  put(gold, lathe([[0, 0], [0.5, 0.08], [0.85, 0.36], [0.83, 0.4], [0.47, 0.13], [0, 0.05]], 36), 0, 2.12, -1.2, [1.05, 0.95, 0.75], turnX(-0.7));
  for (let k = 0; k < 3; k++) { const a = k * 2.094; const p = new THREE.Vector3(Math.sin(a) * 0.6, 0.2, Math.cos(a) * 0.6).applyMatrix4(turnX(-0.7)); const q = new THREE.Vector3(0, 0.62, 0).applyMatrix4(turnX(-0.7)); bar([p.x, 2.12 + p.y, -1.2 + p.z], [q.x, 2.12 + q.y, -1.2 + q.z], 0.014, DARK); }
  put(kit, new THREE.SphereGeometry(0.07, 14, 10), 0, 2.12 + 0.47, -1.2 - 0.4, ORANGE);
  bar([0, 0.8, -1.2], [0, 2.15, -1.2], 0.045, STEEL);
}

// Veksthuset: en kuppel av glass i sekskantede ruter, med bananplanter i rosa lys. Det er det varmeste stedet på månen.
export function greenhouse({ kit, gold, glow, green }, group, { x, z, r }, y) {
  const wall = 1.05;
  gold.add(lathe([[r + 0.06, -0.6], [r + 0.06, wall - 0.1], [r - 0.12, wall - 0.05], [r - 0.12, 0]], 48), at(x, y, z), [0.9, 0.9, 0.95]);
  kit.add(new THREE.TorusGeometry(r, 0.09, 10, 60).rotateX(Math.PI / 2), at(x, y + wall, z), ORANGE);
  kit.add(new THREE.TorusGeometry(r + 0.05, 0.08, 10, 60).rotateX(Math.PI / 2), at(x, y + 0.08, z), STEEL);
  kit.add(new THREE.CircleGeometry(r - 0.1, 40).rotateX(-Math.PI / 2), at(x, y + 0.55, z), [0.16, 0.09, 0.05]);
  const high = r * 0.84;
  const dome = (a, b, s = 1) => [x + Math.cos(a) * Math.cos(b) * r * s, y + wall + Math.sin(b) * high * s, z + Math.sin(a) * Math.cos(b) * r * s];
  const [around, up] = [12, 4];
  for (let k = 0; k < around; k++) for (let j = 0; j < up; j++) {
    const [a, b] = [((k + (j % 2) * 0.5) / around) * 6.283, (j / up) * 1.4];
    const b2 = ((j + 1) / up) * 1.4;
    for (const s of [-0.5, 0.5]) kit.tube(dome(a, b), dome(a + (s / around) * 6.283, b2), 0.034, WHITE, 8);
    kit.tube(dome(a - (0.5 / around) * 6.283, b2), dome(a + (0.5 / around) * 6.283, b2), 0.034, WHITE, 8);
    kit.add(new THREE.SphereGeometry(0.06, 10, 8), at(...dome(a, b)), STEEL);
  }
  kit.add(lathe([[0, 0.16], [0.3, 0.14], [0.52, 0.02], [0.52, -0.1], [0, -0.1]], 30), at(x, y + wall + high, z), WHITE);
  // Lampene inne, og plantene under dem.
  for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.4; const p = [x + Math.cos(a) * r * 0.4, y + wall + high * 0.72, z + Math.sin(a) * r * 0.4]; kit.tube([p[0], p[1] + 0.05, p[2]], [p[0], p[1] + 0.38, p[2]], 0.015, DARK, 6); glow.add(new THREE.CapsuleGeometry(0.06, 0.8, 4, 12).rotateZ(Math.PI / 2).rotateY(a), at(...p), [1.7, 0.62, 1.05]); }
  for (let k = 0; k < 9; k++) {
    const [a, far, tall] = [k * 2.4, k ? r * (0.32 + 0.42 * roll(k * 3)) : 0, k % 3 === 0 ? 1.15 + 0.3 * roll(k) : 0];
    const [px, pz] = [x + Math.cos(a) * far, z + Math.sin(a) * far];
    if (tall) {
      kit.tube([px, y + 0.5, pz], [px, y + 0.6 + tall, pz], 0.09, [0.4, 0.5, 0.2], 12, 0.06);
      // En klase bananer under bladene.
      for (let i = 0; i < 7; i++) { const g = new THREE.TorusGeometry(0.2, 0.042, 8, 10, 1.5); kit.add(g, at(px + 0.08, y + 0.32 + tall, pz).multiply(turnY(i * 0.9)).multiply(at(0.12, 0, 0)).multiply(turnZ(-1.2)), [1, 0.72, 0.08]); }
    }
    for (let i = 0; i < 10; i++) { const b = i * 0.628 + k; const t = 0.85 + 0.4 * roll(i * 7 + k); leaf(green, tall ? 'broad' : 'fern', [px, y + 0.58 + tall - 0.05 * (i % 3), pz], [Math.cos(b), tall ? 0.9 - 0.45 * (i % 3) : 0.8, Math.sin(b)], tall ? 0.95 : 0.6, [1.05 * t, 1.05 * t, 0.85 * t], (roll(i + k * 3) - 0.5) * 0.7); }
  }
  // Slusen inn, med en lampe over døra.
  const m = at(x, y, z).multiply(turnY(0.75));
  kit.add(new THREE.CylinderGeometry(0.8, 0.8, 1.1, 30, 1, false).rotateX(Math.PI / 2), m.clone().multiply(at(0, 0.75, r + 0.3)), WHITE);
  kit.add(new THREE.TorusGeometry(0.78, 0.09, 10, 36), m.clone().multiply(at(0, 0.75, r + 0.86)), ORANGE);
  kit.add(new THREE.CylinderGeometry(0.64, 0.64, 0.06, 30).rotateX(Math.PI / 2), m.clone().multiply(at(0, 0.75, r + 0.86)), [0.62, 0.65, 0.7]);
  kit.add(new THREE.TorusGeometry(0.2, 0.03, 8, 24), m.clone().multiply(at(0, 0.7, r + 0.95)), ORANGE);
  for (let k = 0; k < 3; k++) kit.add(new THREE.CylinderGeometry(0.018, 0.018, 0.4, 8), m.clone().multiply(at(0, 0.7, r + 0.95)).multiply(turnZ(k * 1.047)), ORANGE);
  glow.add(new THREE.CircleGeometry(0.16, 20), m.clone().multiply(at(0, 1.12, r + 0.9)), [1, 0.6, 0.85]);
  for (const s of [-1, 1]) gold.add(new THREE.CapsuleGeometry(0.28, 1, 6, 18).rotateZ(Math.PI / 2), at(x, y, z).multiply(turnY(2.6 + s * 0.35)).multiply(at(0, 0.35, r + 0.42)), s > 0 ? GOLD : [0.95, 0.95, 1]);
  // Glasset: blankt langs kanten, med dugg nederst.
  const g = new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(r - 0.02, high - 0.02, r - 0.02).translate(x, y + wall, z);
  const glass = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: look.shared.uNoise, uFoot: { value: y + wall } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN, vP; void main() { vN = normal; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uFoot; varying vec3 vN, vP;
      ${DUSTY}
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP); if (dot(n, v) < 0.0) n = -n;
        float edge = pow(1.0 - dot(n, v), 2.5), spark = pow(max(dot(reflect(-v, n), uWay), 0.0), 90.0);
        float dew = smoothstep(1.3, 0.0, vP.y - uFoot) * (0.25 + 0.5 * texture2D(uNoise, vec2(atan(vN.x, vN.z) * 1.2, vP.y * 0.3)).r);
        gl_FragColor = vec4(vec3(0.95, 0.62, 0.82) * (0.3 + 0.5 * dew) + vec3(0.35, 0.5, 0.75) * edge * 0.6 + spark * 2.0, clamp(0.08 + 0.42 * edge + 0.5 * dew + spark, 0.0, 0.9));
        #include <colorspace_fragment>
      }`,
  }));
  glass.renderOrder = 2;
  const shine = look.billboards([{ place: [x, y + wall + 0.7, z, 0], size: [r * 4.2, r * 3.2], tint: [0.34, 0.12, 0.24, 0] }], look.halo());
  group.add(glass, shine);
}

// Plantene i veksthuset lever av lampene, ikke av sola. Derfor er de like lyse hele tiden.
export const grown = (map) => new THREE.ShaderMaterial({
  uniforms: { ...air, uMap: { value: map } }, side: THREE.DoubleSide, alphaToCoverage: true,
  vertexShader: 'uniform float uTime; attribute vec3 tint; varying vec2 vUv; varying vec3 vTint; varying float vUp; void main() { vUv = uv; vTint = tint; vUp = normal.y; vec3 p = position + 0.015 * vec3(sin(uTime + position.x * 3.0), 0.0, cos(uTime * 0.8 + position.z * 3.0)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
  fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; varying vec3 vTint; varying float vUp; void main() { vec4 t = texture2D(uMap, vUv); float a = (t.a - 0.4) / max(fwidth(t.a), 0.0001) + 0.5; if (a < 0.05) discard; gl_FragColor = vec4(t.rgb * vTint * vec3(2.6, 2.0, 1.9) * (0.7 + 0.35 * abs(vUp)), min(a, 1.0)); \n#include <colorspace_fragment>\n }',
});

const NEAR = 6;          // så nær må du være før roboten stopper og ser på deg
const PACE = 0.9;        // meter i sekundet

// Roboten som steller i veksthuset. Den kjører en runde, stopper når du kommer, nikker og piper.
export class Helper {
  // way er punktene den kjører innom, [x, z], og ground gir høyden på bakken.
  constructor(way, ground, mats) {
    this.way = new THREE.CatmullRomCurve3(way.map(([x, z]) => new THREE.Vector3(x, 0, z)), true);
    this.long = this.way.getLength();
    Object.assign(this, { ground, at: 0, pace: 0, glee: 0, met: false, rest: 0, time: 0 });
    this.group = new THREE.Group();
    this.head = new THREE.Group();
    this.arm = new THREE.Group();
    const [body, head, arm] = [new Pile(), new Pile(), new Pile()];
    body.add(rounded(0.62, 0.5, 0.56, { round: 0.14 }), at(0, 0.62, 0), WHITE);
    body.add(rounded(0.64, 0.12, 0.58, { round: 0.05 }), at(0, 0.5, 0), ORANGE);
    body.add(rounded(0.3, 0.2, 0.05, { round: 0.03 }), at(0, 0.7, 0.28), [0.5, 0.52, 0.56]);
    body.add(new THREE.SphereGeometry(0.035, 12, 8), at(-0.07, 0.7, 0.31), ORANGE);
    body.add(new THREE.SphereGeometry(0.035, 12, 8), at(0.07, 0.7, 0.31), [0.2, 0.6, 0.55]);
    body.add(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 20), at(0, 0.92, 0), DARK);
    for (const s of [-1, 1]) {
      body.add(rounded(0.13, 0.12, 0.7, { round: 0.05 }), at(s * 0.37, 0.27, 0), STEEL);
      for (const z of [-0.26, 0, 0.26]) { body.add(new THREE.TorusGeometry(0.115, 0.055, 10, 24).rotateY(Math.PI / 2), at(s * 0.44, 0.17, z), RUBBER); body.add(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 16).rotateZ(Math.PI / 2), at(s * 0.44, 0.17, z), ORANGE); }
    }
    // En krukke med en liten bananplante på ryggen.
    body.add(lathe([[0, 0], [0.12, 0], [0.16, 0.2], [0.13, 0.2], [0, 0.17]], 22), at(0, 0.86, -0.17), ORANGE);
    for (let k = 0; k < 7; k++) body.add(new THREE.SphereGeometry(0.16, 10, 6).scale(0.28, 0.06, 1).translate(0, 0, 0.13).rotateX(-0.65), at(0, 1.06, -0.17).multiply(turnY(k * 0.9)), [0.3, 0.62, 0.16]);
    head.add(rounded(0.5, 0.38, 0.36, { round: 0.13 }), at(0, 0.19, 0), WHITE);
    head.add(rounded(0.4, 0.27, 0.06, { round: 0.03 }), at(0, 0.19, 0.17), [0.03, 0.035, 0.05]);
    for (const s of [-1, 1]) head.add(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 22).rotateZ(Math.PI / 2), at(s * 0.28, 0.19, 0), ORANGE); // runde ører, som på en ape
    head.tube([0.1, 0.36, -0.05], [0.16, 0.62, -0.08], 0.012, DARK, 8);
    head.add(new THREE.SphereGeometry(0.035, 12, 8), at(0.16, 0.63, -0.08), ORANGE);
    arm.tube([0, 0, 0], [0, 0.32, 0.04], 0.035, STEEL, 12);
    arm.add(new THREE.SphereGeometry(0.055, 14, 10), at(0, 0, 0), DARK);
    for (const s of [-1, 1]) arm.add(rounded(0.03, 0.12, 0.06, { round: 0.012 }), at(s * 0.04, 0.37, 0.04).multiply(turnZ(s * -0.2)), ORANGE);
    this.eyes = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.05, 4, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.5, 1.25), fog: false })); m.position.set(s * 0.09, 0.2, 0.19); return m; });
    this.head.position.y = 0.98;
    this.head.add(head.mesh(mats), ...this.eyes);
    this.arm.position.set(0.36, 0.72, 0);
    this.arm.add(arm.mesh(mats));
    this.group.add(body.mesh(mats), this.head, this.arm);
    this.update(0, null, null);
  }

  update(delta, you, sound) {
    this.time += delta;
    const { position, rotation } = this.group;
    const far = you ? Math.hypot(you.x - position.x, you.z - position.z) : 99;
    const near = far < NEAR && Math.abs(you.y - position.y) < 5;
    if (near && !this.met) { this.met = true; this.glee = 2.6; sound?.from('ping', [position.x, position.y + 1, position.z], { level: 0.5, rate: 1.5, reach: 4 }); }
    if (far > NEAR * 1.7) this.met = false;
    this.glee = Math.max(0, this.glee - delta);
    this.pace += ((near ? 0 : PACE) - this.pace) * Math.min(1, delta * 3);
    this.at = (this.at + (this.pace * delta) / this.long) % 1;
    const p = this.way.getPointAt(this.at);
    const way = this.way.getTangentAt(this.at);
    const face = near ? Math.atan2(you.x - position.x, you.z - position.z) : Math.atan2(way.x, way.z);
    rotation.order = 'YXZ';
    rotation.y += clamp(wrap(face - rotation.y), -delta * 2.2, delta * 2.2) + (delta ? 0 : face);
    const [sin, cos] = [Math.sin(rotation.y), Math.cos(rotation.y)];
    const [f, b, l, r] = [[sin, cos], [-sin, -cos], [cos, -sin], [-cos, sin]].map(([x, z]) => this.ground(p.x + x * 0.35, p.z + z * 0.35));
    position.set(p.x, (f + b + l + r) / 4 + 0.01 * Math.sin(this.time * 19) * (this.pace / PACE), p.z);
    rotation.x = Math.atan2(b - f, 0.7);
    rotation.z = Math.atan2(l - r, 0.7);
    // Hodet følger deg, nikker når dere møtes, og ser seg rundt ellers.
    const happy = Math.min(1, this.glee);
    const [turn, tilt] = near ? [clamp(wrap(face - rotation.y), -1.2, 1.2), clamp(-Math.atan2(you.y - position.y - 1.2, far), -0.7, 0.4)] : [0.5 * Math.sin(this.time * 0.6), 0.08];
    this.head.rotation.y += (turn - this.head.rotation.y) * Math.min(1, delta * 5);
    this.head.rotation.x += (tilt + happy * 0.22 * Math.sin(this.time * 9) - this.head.rotation.x) * Math.min(1, delta * 9);
    this.head.rotation.z = happy * 0.14 * Math.sin(this.time * 4.5);
    this.arm.rotation.set(near && happy ? 0 : 2.4, 0, happy * (0.2 + 0.45 * Math.sin(this.time * 8)) - 0.25);
    const shut = this.time % 3.7 < 0.13 ? 0.12 : 1;
    for (const e of this.eyes) e.scale.set(1 + 0.25 * happy, shut * (happy > 0.2 ? 0.62 : 1), 1);
  }
}
