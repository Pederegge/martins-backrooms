// Plassen foran tempelet og kanten rundt det: heller i mosen, to apehoder som vokter trappen, ildskåler oppover trinnene, kar med vann som renner, veltede søyler og et belte av store planter der muren møter bakken.
// Selve tempelet er i villbygg.js. Alt her hviler når du er langt unna.
import * as THREE from 'three';
import { idol, loadBeasts } from './dyr.js';
import { water } from './landsby.js';
import { coarse } from './grovt.js';
import { Lamps } from './lyktebyen.js';
import { Pile, air } from './ruinlys.js';
import { broad, ferns, flowers } from './skogrom.js';
import { leaf } from './tretopp.js';
import { bush, stone } from './villbygg.js';
import { RUIN, STORY, TREES, ground, roll, toPath } from './villmark.js';

const { cos, sin, hypot, abs, PI } = Math;
const [X, Z, Y] = [RUIN.x, RUIN.z, RUIN.base];
const [SIDE, STAIR] = [13, Z - 15.6];
const [PALE, MOSS, DARK] = [[0.86, 0.84, 0.72], [0.7, 0.74, 0.55], [0.6, 0.58, 0.5]];
const GREEN = [0.8, 0.98, 0.5];
const WARM = [1.5, 0.75, 0.25];
const free = (x, z, room = 0.3) => toPath(x, z) > 1.15 && !TREES.some((t) => hypot(t.x - x, t.z - z) < t.r + room);

// Vannet som renner fra munnen i muren og ned i karet.
function spout(x, top, z, low, out) {
  const g = new THREE.PlaneGeometry(0.34, 1, 4, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i); p.setXYZ(i, x + p.getX(i) * (1 + 0.5 * t), top - (top - low) * t * t, z - out * Math.sqrt(t) + 0.05 * cos(p.getX(i) * 12)); }
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime: air.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float uTime; varying vec2 vUv;
      void main() {
        float s = 0.5 + 0.5 * sin(vUv.x * 21.0 + 2.0 * sin(vUv.y * 5.0 + uTime * 9.0)), r = 0.5 + 0.5 * sin(vUv.x * 9.0 + vUv.y * 13.0 + uTime * 13.0);
        gl_FragColor = vec4(mix(vec3(0.16, 0.42, 0.45), vec3(0.85, 1.0, 0.98), s * r), (0.5 + 0.4 * s) * smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x) * smoothstep(0.0, 0.25, vUv.y));
        #include <colorspace_fragment>
      }`,
  }));
}

// En ildskål på en stolpe av stein.
function bowl(rock, lamps, x, y, z, tall, bane) {
  rock.box([x, y + 0.12, z], [0.66, 0.24, 0.66], { tint: DARK, skew: 0.06, seed: x });
  rock.box([x, y + tall / 2, z], [0.4, tall, 0.4], { tint: PALE, skew: 0.06, seed: z });
  rock.tube([x, y + tall - 0.02, z], [x, y + tall + 0.24, z], 0.2, PALE, 10, 0.4);
  for (let i = 0; i < 5; i++) lamps.add([x + 0.16 * cos(i * 2.4) * (i ? 1 : 0), y + tall + 0.27 + 0.04 * (i % 2), z + 0.16 * sin(i * 2.4) * (i ? 1 : 0)], i ? 0.09 : 0.15);
  bane.plant({ x, z, r: 0.34, top: y + tall + 0.2, low: y - 0.1, post: true });
}

export function buildTemple({ bane, group }) {
  const { mats } = bane.scenery;
  const lamps = new Lamps();
  const [rock, green] = [new Pile(), new Pile()];
  const extra = [];

  // Hellene fram til trappen, og en rad store steiner langs kanten.
  for (let j = 0; j < 7; j++) for (let i = -2; i <= 2; i++) {
    const [x, z] = [X + i * 1.02 + 0.22 * (roll(i * 7 + j) - 0.5) + (j % 2 ? 0.3 : 0), STAIR - 0.55 - j * 0.94];
    if (roll(i * 3.7 + j * 1.9 + 5) < 0.12 || TREES.some((t) => hypot(t.x - x, t.z - z) < t.r + 0.4)) continue;
    const turn = new THREE.Matrix4().makeRotationY(0.16 * (roll(i + j * 5) - 0.5));
    rock.box([x, ground.at(x, z) - 0.03, z], [0.94, 0.16, 0.86], { turn, tint: [PALE, MOSS, DARK][Math.floor(roll(i * 5 + j * 3) * 3)], skew: 0.12, seed: i * 9 + j, under: false });
  }

  // Ildskåler ved foten av trappen og på hvert trinn oppover.
  for (const s of [-1, 1]) {
    bowl(rock, lamps, X + s * 2.75, Y, STAIR - 0.3, 1.25, bane);
    [13, 10.4, 7.8, 5.4].forEach((r, i) => bowl(rock, lamps, X + s * 2.5, Y + STORY * (i + 1), Z - r + 0.55, 0.62, bane));
    // Sokkelen med apehodet.
    const [x, z] = [X + s * 4.2, STAIR + 0.9];
    rock.box([x, Y + 0.2, z], [2.1, 0.5, 2], { tint: DARK, skew: 0.05, seed: 4 + s });
    rock.box([x, Y + 0.85, z], [1.6, 0.95, 1.55], { tint: PALE, skew: 0.05, seed: 7 + s });
    rock.box([x, Y + 1.38, z], [1.9, 0.2, 1.8], { tint: MOSS, skew: 0.04, seed: 9 + s });
    for (let k = 0; k < 9; k++) leaf(green, 'vine', [x - 0.9 + k * 0.22, Y + 1.45, z - 0.93], [0.05 * sin(k * 3), -1, -0.04], 0.45 + 0.7 * roll(k * 3 + s), GREEN, k);
    bane.plant({ x, z, r: 1.05, top: Y + 1.48, low: Y - 0.1, post: true });
    bane.plant({ x, z: z + 0.1, r: 0.75, top: Y + 2.9, low: Y + 1.48, post: true });

    // Karet ved muren, med vann fra en munn i steinen.
    const [cx, cz] = [X + s * 9.1, Z - SIDE - 0.85];
    for (let k = 0; k <= 12; k++) { const a = -PI + (k / 12) * PI; stone(rock, [cx + cos(a) * 1.55, Y + 0.14, cz + 0.6 + sin(a) * 1.25], 0.34 + 0.1 * roll(k + s), k * 3 + s, PALE); }
    const pool = water(air.uTime, { x: cx, y: Y + 0.3, z: cz + 0.35, r: 1.35 });
    pool.scale.z = 0.8;
    extra.push(pool, spout(cx, Y + 1.72, cz + 0.72, Y + 0.3, 0.55));
    rock.box([cx, Y + 1.95, cz + 0.72], [0.9, 0.3, 0.5], { tint: PALE, skew: 0.06, seed: 21 + s });
    for (const k of [-1, 1]) rock.box([cx + k * 0.36, Y + 1.68, cz + 0.74], [0.22, 0.3, 0.42], { tint: DARK, skew: 0.06, seed: 23 + k });
    for (let k = 0; k < 4; k++) bane.plant({ x: cx - 1.2 + k * 0.8, z: cz - 0.15, r: 0.5, top: Y + 0.4, low: Y - 0.2, post: true });
  }

  // Søyler som har veltet, og to som fortsatt står.
  const drum = (a, b, r, tint) => rock.tube(a, b, r, tint, 11, r * 0.96);
  for (const [x, z, tall] of [[X - 7.6, STAIR - 3.4, 2.7], [X + 8.4, STAIR - 4.6, 1.5], [X - 12.6, STAIR - 0.6, 1.9], [X + 14.8, STAIR + 0.4, 3.1]]) {
    if (!free(x, z, 0.6)) continue;
    const y = ground.at(x, z);
    rock.box([x, y + 0.12, z], [1.1, 0.3, 1.1], { tint: DARK, skew: 0.06, seed: x });
    for (let k = 0; k * 0.62 < tall; k++) drum([x + 0.05 * sin(k * 4), y + 0.25 + k * 0.62, z], [x + 0.05 * sin(k * 4), y + 0.25 + Math.min(tall, (k + 0.97) * 0.62), z + 0.02], 0.4, k % 2 ? PALE : MOSS);
    for (let k = 0; k < 8; k++) { const a = k * 0.8; leaf(green, 'vine', [x + 0.42 * cos(a), y + tall + 0.2, z + 0.42 * sin(a)], [0.12 * cos(a), -1, 0.12 * sin(a)], 0.7 + 1.1 * roll(k + x), GREEN, a); }
    bush(green, [x, y + tall + 0.35, z], 0.9, 6, x, 0.95);
    bane.plant({ x, z, r: 0.5, top: y + tall + 0.2, low: y - 0.2, post: true });
    for (let k = 0; k < 2; k++) { const a = 1.9 * k + x; const [px, pz] = [x + 1.35 * cos(a), z + 1.35 * sin(a)]; if (free(px, pz)) { const h = ground.at(px, pz) + 0.3; drum([px - 0.33 * sin(a), h, pz + 0.33 * cos(a)], [px + 0.33 * sin(a), h, pz - 0.33 * cos(a)], 0.38, MOSS); } }
  }

  // Beltet av planter der muren møter bakken. Åpent ved trappen, karene og inngangene til gangen.
  const wall = (x, z, i, ox, oz) => {
    if ((abs(x - X) < 5.6 && z < Z) || (abs(abs(x - X) - 9.1) < 2.1 && z < Z) || abs(z - Z) < 2.8) return;
    const pick = roll(i * 2.3 + 1);
    const [px, pz] = [x + ox * (0.55 + 0.35 * roll(i)), z + oz * (0.55 + 0.35 * roll(i))];
    if (pick < 0.36) broad(green, px, pz, i, 1.5 + 0.9 * roll(i * 3));
    else if (pick < 0.58) bush(green, [px, ground.at(px, pz) + 0.5, pz], 1.3 + 0.5 * roll(i * 5), 8, i, 0.92, [0.8, 1, 0.5]);
    else if (pick < 0.8) ferns(green, px, pz, i, 1.2);
    else flowers(green, px, pz, i, 1);
    const [fx, fz] = [px + ox * 0.95 + oz * 0.5, pz + oz * 0.95 + ox * 0.5];
    if (free(fx, fz)) (i % 3 ? ferns : flowers)(green, fx, fz, i + 50, 0.75);
  };
  for (let i = 0; i < 24; i++) { const t = -SIDE + 0.5 + i * 1.09; wall(X + t, Z - SIDE, i, 0, -1); wall(X + t, Z + SIDE, i + 30, 0, 1); wall(X - SIDE, Z + t, i + 60, -1, 0); wall(X + SIDE, Z + t, i + 90, 1, 0); }
  // Blomster og bregner langs hellene.
  for (let i = 0; i < 14; i++) { const [x, z] = [X + (i % 2 ? 1 : -1) * (3.3 + 0.7 * roll(i)), STAIR - 1.5 - i * 0.42]; if (free(x, z)) (i % 3 ? flowers : broad)(green, x, z, i + 7, i % 3 ? 0.85 : 1.1); }

  // Bak tempelet ser du bare plantene langs muren. Resten hviler der.
  const [front, belt] = [new THREE.Group(), new THREE.Group()];
  front.name = 'tempelplassen';
  belt.name = 'plantene rundt tempelet';
  front.add(rock.mesh(mats.stone), ...extra, ...lamps.meshes());
  belt.add(green.mesh(mats.leaf));
  group.add(front, belt);
  bane.rests.add(front, X, STAIR - 4, 26);
  bane.rests.add(belt, X, Z, 34);
  loadBeasts().then((beasts) => {
    const made = [-1, 1].map((s) => idol(beasts, { at: [X + s * 4.2, Y + 2.1, STAIR + 1.05], size: 0.8, turn: PI, bright: 1.7 }));
    for (const head of made) { head.material = made[0].material; head.geometry = coarse(head.geometry); front.add(head); }
    made[0].material.uniforms.uAwake.value = 0.5;
    bane.rests.at = null; // hodene skal hvile når resten gjør det
    for (const r of bane.rests.list) if (r.object === front) r.near = !r.near;
  }).catch((error) => console.warn('apehodene', error)); // da står sokkelen tom
}
