// Det du ser langt der nede fra de hemmelige verdenene: skogbunnen under tretoppene, klosselandet under øyene, katten på kjøkkengulvet
// og de små kratrene på månen. Ingenting av dette kan man nå, så det stopper deg aldri.
import * as THREE from 'three';
import { SmallPet, loadPet } from '../monstre/smaadyr.js';
import { shared } from './flater.js';
import { DUSTY, Pile, air } from './ruinlys.js';
import { rollB as roll } from './smaatt.js';
import { outside } from './vakter.js';

const HASH = 'float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }';
const plain = (geometry, head, body) => {
  const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise },
    vertexShader: `${geometry.attributes.tint ? 'attribute vec3 tint;' : ''} varying vec3 vP, vN, vTint; void main() { vP = position; vN = normal; vTint = ${geometry.attributes.tint ? 'tint' : 'vec3(1.0)'}; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D uNoise; varying vec3 vP, vN, vTint;\n${DUSTY}\n${HASH}\n${head}\nvoid main() { vec3 n = normalize(vN), c = vTint, own = vec3(0.0); vec2 p = vP.xz; ${body}\n#include <colorspace_fragment>\n}`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 2; // etter det som er nært, for det meste er skjult
  return m;
};
const field = (x, y, z, wide) => new THREE.PlaneGeometry(wide, wide).rotateX(-Math.PI / 2).translate(x, y, z);

// --- Skogbunnen ---

const FLOOR = -58;
// Elva renner fra fossen under apekongen og ut mellom trærne.
const bend = (z) => 43 - (z - 11) * 0.12 + 7 * Math.sin((z - 11) * 0.055);
const BEND = '(43.0 - (p.y - 11.0) * 0.12 + 7.0 * sin((p.y - 11.0) * 0.055))';

export function forestFloor() {
  const group = new THREE.Group();
  group.add(plain(field(34, FLOOR, 36, 300), '', /* glsl */`
    float off = abs(p.x - ${BEND}) + 1.6 * (texture2D(uNoise, p * 0.05).r - 0.5), wide = 5.0 + 6.0 * smoothstep(26.0, 6.0, length(p - vec2(43.0, 11.0)));
    vec4 a = texture2D(uNoise, p * 0.021), b = texture2D(uNoise, p * 0.09), e = texture2D(uNoise, p * 0.37);
    c = mix(vec3(0.075, 0.12, 0.03), vec3(0.17, 0.2, 0.05), smoothstep(0.35, 0.65, a.r)) * (0.5 + 0.6 * b.g + 0.5 * e.r);
    c = mix(c, vec3(0.2, 0.13, 0.065) * (0.6 + 0.7 * e.g), smoothstep(0.55, 0.68, a.g)); // løv og jord
    float path_ = smoothstep(1.6, 0.9, abs(p.x - 21.0 - 9.0 * sin(p.y * 0.05)) + e.b - 0.5); c = mix(c, vec3(0.3, 0.2, 0.1), path_ * 0.8);
    c = mix(c, vec3(0.32, 0.25, 0.15), smoothstep(wide + 2.4, wide + 0.4, off));
    // Lyset som slipper ned gjennom løvet, i flekker.
    float hole = smoothstep(0.52, 0.66, texture2D(uNoise, p * 0.028 + uTime * 0.0007 + 0.4).b * 0.75 + e.b * 0.25);
    vec3 light = uSoft * 1.0 + uSunny * (0.1 + 0.75 * hole);
    if (off < wide) {
      vec3 v = normalize(vP - cameraPosition); float way = p.y * 0.9;
      vec4 w = texture2D(uNoise, vec2(p.x * 0.11, p.y * 0.035 - uTime * 0.03)), f = texture2D(uNoise, vec2(p.x * 0.3, p.y * 0.1 - uTime * 0.07));
      vec3 r = normalize(vec3(v.x + (w.r - 0.5) * 0.3, abs(v.y), v.z + (w.g - 0.5) * 0.3));
      c = mix(vec3(0.05, 0.15, 0.13), vec3(0.1, 0.3, 0.25), smoothstep(wide - 4.0, wide, off));
      own = uSunny * 0.45 * pow(max(dot(r, normalize(vec3(uWay.x, 0.9, uWay.z))), 0.0), 26.0) + airAt(r) * 0.16;
      float foam = smoothstep(0.56, 0.7, f.r * 0.6 + f.g * 0.4 + 0.22 * smoothstep(1.2, 0.0, wide - off) + 0.4 * smoothstep(12.0, 2.0, length(p - vec2(43.0, 11.0)))); c = mix(c, vec3(0.75, 0.82, 0.76), foam);
    }
    gl_FragColor = vec4(tone(throughAir(c * light * 1.5 + own, vP)), 1.0);`));
  // Undervegetasjonen: runde kroner, bregner sett ovenfra, og steiner langs elva.
  const pile = new Pile();
  const ball = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 150; i++) {
    const [x, z] = [-40 + 150 * roll(i * 1.3), -40 + 152 * roll(i * 2.1 + 5)];
    const wet = Math.abs(x - bend(z));
    if (wet < 13 - (i % 3)) continue;
    const s = 2.2 + 4.4 * roll(i * 3.7) ** 1.5, k = 0.65 + 0.6 * roll(i * 5.1);
    for (const [dx, dz, r, up] of [[0, 0, 1, 0.9], [0.8, 0.3, 0.62, 0.55], [-0.6, 0.7, 0.66, 0.5]]) pile.add(ball.clone(), new THREE.Matrix4().makeRotationY(i + r * 5).scale(new THREE.Vector3(s * r, s * r * 0.75, s * r)).setPosition(x + dx * s, FLOOR + s * up, z + dz * s), [0.13 * k, 0.24 * k, 0.05 * k]);
  }
  for (let i = 0; i < 46; i++) {
    const z = 2 + 96 * roll(i * 2.7), x = bend(z) + (i % 2 ? 1 : -1) * (5.2 + 2 * roll(i)), s = 0.7 + 1.5 * roll(i * 4.3);
    pile.add(new THREE.DodecahedronGeometry(1, 0), new THREE.Matrix4().makeRotationY(i).scale(new THREE.Vector3(s, s * 0.6, s * 0.9)).setPosition(x, FLOOR + 0.2, z), [0.3, 0.3, 0.26]);
  }
  const low = pile.geometry();
  group.add(plain(low, '', /* glsl */`
    vec4 a = texture2D(uNoise, p * 0.16 + vP.yy * 0.07), e = texture2D(uNoise, p * 0.62 + vP.yy * 0.21);
    float leaf_ = a.r * 0.45 + e.g * 0.55; c *= 0.35 + 1.5 * smoothstep(0.3, 0.7, leaf_);
    n = normalize(n + (e.rgb - 0.5) * 0.9);
    float hole = smoothstep(0.42, 0.62, texture2D(uNoise, p * 0.028 + uTime * 0.0007 + 0.4).b);
    gl_FragColor = vec4(tone(throughAir(c * (uSoft * (0.8 + 0.5 * n.y) + uSunny * max(dot(n, uWay), 0.0) * (0.25 + 1.0 * hole)) * 1.5, vP)), 1.0);`));
  return group;
}

// --- Klosselandet ---

const PLAY = -86;
const CELL = 5;
// Hva slags land det er i en rute: 0 hav, 1 strand, 2 gress, 3 åker, 4 skog og 5 fjell.
const lay_ = (x, z) => Math.sin(x * 0.021 + 1.2) + Math.cos(z * 0.024 - 0.6) + 0.55 * Math.sin((x + z) * 0.043) + 0.3 * Math.sin(x * 0.09) * Math.cos(z * 0.08);
const landAt = (i, j) => { const h = lay_((i + 0.5) * CELL, (j + 0.5) * CELL); return h < -0.35 ? 0 : h < -0.12 ? 1 : h > 1.35 ? 5 : roll(Math.floor(i / 3) * 7.1 + Math.floor(j / 3) * 3.3) < 0.3 ? 3 : roll(Math.floor(i / 4) * 5.3 + Math.floor(j / 4) * 9.7) < 0.35 ? 4 : 2; };
const HUES = [[[0.05, 0.3, 0.62], [0.07, 0.38, 0.7]], [[0.86, 0.7, 0.36], [0.92, 0.77, 0.45]], [[0.16, 0.5, 0.14], [0.24, 0.58, 0.16]], [[0.85, 0.6, 0.1], [0.62, 0.66, 0.14]], [[0.09, 0.36, 0.14], [0.12, 0.42, 0.13]], [[0.5, 0.5, 0.56], [0.6, 0.6, 0.66]]];

export function blockLand() {
  const pile = new Pile();
  const REACH = 48;
  const box = (x, y, z, w, h, d, tint) => pile.box([x, y + h / 2, z], [w, h, d], { tint, under: false });
  for (let i = -REACH; i < REACH; i++) for (let j = -REACH; j < REACH; j++) {
    const [gi, gj] = [i + 6, j + 7];
    const [x, z] = [(gi + 0.5) * CELL, (gj + 0.5) * CELL];
    if (Math.hypot(i, j) > REACH) continue;
    const [kind, luck] = [landAt(gi, gj), roll(gi * 3.17 + gj * 7.31)];
    const top = [0, 1, 2, 2, 2.4, 3][kind] + (kind === 5 ? Math.floor(luck * 5 + (lay_(x, z) - 1.35) * 14) * 2.5 : 0);
    const hue = HUES[kind][(gi + gj) & 1].map((c) => c * (0.9 + 0.2 * luck));
    const snow = kind === 5 && top > 19 ? [0.95, 0.96, 1] : hue;
    if (kind) box(x, PLAY, z, CELL - 0.12, top, CELL - 0.12, snow);
    if (kind === 4 && luck > 0.25) { box(x, PLAY + top, z, 0.9, 1.6, 0.9, [0.4, 0.22, 0.1]); box(x, PLAY + top + 1.6, z, 3.4, 2.2, 3.4, [0.1, 0.42, 0.16]); box(x, PLAY + top + 3.8, z, 2, 1.7, 2, [0.16, 0.52, 0.18]); }
    if (kind === 2 && luck > 0.86) { // et hus med tak i to trinn
      const wall = [[0.94, 0.9, 0.8], [0.9, 0.5, 0.35], [0.5, 0.7, 0.8]][Math.floor(luck * 91) % 3], roof = [[0.8, 0.14, 0.1], [0.1, 0.3, 0.65], [0.95, 0.55, 0.08]][Math.floor(luck * 57) % 3];
      box(x, PLAY + top, z, 3.4, 2.4, 3, wall); box(x, PLAY + top + 2.4, z, 3.9, 0.9, 3.5, roof); box(x, PLAY + top + 3.3, z, 2.4, 0.9, 2.2, roof);
    }
    if (kind === 0 && luck > 0.975) { box(x, PLAY + 0.1, z, 3.8, 0.8, 1.6, [0.8, 0.16, 0.1]); box(x, PLAY + 0.9, z, 0.2, 3.4, 0.2, [0.4, 0.22, 0.1]); box(x + 0.7, PLAY + 1.4, z, 1.3, 2.4, 0.12, [0.95, 0.94, 0.88]); }
  }
  const group = new THREE.Group();
  group.add(plain(pile.geometry(), '', /* glsl */`
    // En tynn, mørk fuge rundt hver kloss, årer i treet, og litt lys på kanten.
    vec4 e = texture2D(uNoise, vec2(p.x * 0.5, p.y * 0.06) + vP.yy * 0.1);
    c *= 0.86 + 0.28 * e.r;
    vec3 light = uSoft * (0.62 + 0.45 * n.y) + uSunny * max(dot(n, uWay), 0.0) * (0.55 + 0.45 * smoothstep(0.35, 0.6, texture2D(uNoise, p * 0.006 + uTime * 0.0015).r)); // skyene kaster skygge
    gl_FragColor = vec4(tone(throughAir(c * light, vP)), 1.0);`));
  group.add(plain(field(30, PLAY + 0.05, 36, 640), '', /* glsl */`
    vec2 q = floor(p / 5.0), f = fract(p / 5.0); float wave = sin(q.x * 0.9 + uTime * 0.7 + sin(q.y * 0.7)) * cos(q.y * 0.8 - uTime * 0.5);
    c = mix(vec3(0.035, 0.24, 0.55), vec3(0.08, 0.42, 0.74), 0.5 + 0.35 * wave + 0.25 * (hash(q) - 0.5)) * (0.86 + 0.14 * step(0.03, min(f.x, f.y)));
    vec3 v = normalize(vP - cameraPosition), r = reflect(v, normalize(vec3(wave * 0.12, 1.0, (hash(q) - 0.5) * 0.16)));
    own = uSunny * 0.5 * pow(max(dot(r, uWay), 0.0), 30.0);
    gl_FragColor = vec4(tone(throughAir(c * (uSoft + uSunny * 0.6) + own, vP)), 1.0);`));
  return group;
}

// --- Tannhjulene i lavaen ---

// To svære tannhjul av jern som griper i hverandre og går sakte rundt, halvt nede i lavaen. De henger på veggen, utenfor det du når.
export function gears(material, [x, y, z] = [57.5, 5.5, 49]) {
  const teeth = [22, 14], size = 0.42;
  const wheels = teeth.map((many, n) => {
    const [pile, r] = [new Pile(), many * size], tint = n ? [0.75, 0.5, 0.36] : [0.5, 0.42, 0.4];
    const turned = (a) => new THREE.Matrix4().makeRotationX(a);
    const at = (a, far) => [0, Math.cos(a) * far, Math.sin(a) * far];
    pile.add(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 2.4, 20).rotateZ(Math.PI / 2), new THREE.Matrix4(), tint);
    for (let k = 0; k < many * 2; k++) { const a = (k / many) * Math.PI; pile.box(at(a, r * 0.86), [1.3, r * 0.2, (r * 6.2832) / many / 2 + 0.06], { tint: tint.map((c) => c * (0.9 + 0.2 * roll(k + n))), turn: turned(a) }); }
    for (let k = 0; k < many; k++) { const a = (k / many) * 6.2832; pile.box(at(a, r * 0.96 + 0.55), [1.2, 1.35, size * 2.7], { tint, turn: turned(a) }); }
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.2832; pile.box(at(a, r * 0.46), [0.8, r * 0.66, r * 0.13], { tint, turn: turned(a) }); pile.add(new THREE.SphereGeometry(0.28, 8, 6), new THREE.Matrix4().setPosition(-0.66, Math.cos(a + 0.52) * r * 0.86, Math.sin(a + 0.52) * r * 0.86), tint); }
    return pile.mesh(material);
  });
  const lean = 0.72, apart = (teeth[0] + teeth[1]) * size + 1.3;
  wheels[0].position.set(x, y, z);
  wheels[1].position.set(x, y + Math.sin(lean) * apart, z - Math.cos(lean) * apart);
  let turn = 0;
  return { wheels, update: (delta) => { turn += delta * 0.09; wheels[0].rotation.x = turn; wheels[1].rotation.x = -turn * (teeth[0] / teeth[1]) + 0.13; } };
}

// --- Katten på kjøkkengulvet ---

// Hun sover på et rundt teppe og er svær som et hus for den som er så liten som deg. Svarer med det som skal kalles hvert bilde.
export async function sleepingCat(group, { gloss, matt }, shadows, [x, z] = [11, 40]) {
  const [rust, sand, blue] = [[0.7, 0.24, 0.12], [0.95, 0.82, 0.6], [0.16, 0.36, 0.42]];
  for (const [r, tint] of [[8.2, rust], [7.3, sand], [6.6, blue], [5.2, sand], [4.6, rust]]) matt.add(new THREE.CylinderGeometry(r, r, 0.1, 56), new THREE.Matrix4().makeTranslation(x, 0.06 + (8.2 - r) * 0.012, z), tint);
  for (let i = 0; i < 72; i++) { const a = (i / 72) * 6.283; matt.box([x + Math.cos(a) * 8.5, 0.06, z + Math.sin(a) * 8.5], [0.7, 0.05, 0.14], { tint: sand, turn: new THREE.Matrix4().makeRotationY(-a) }); }
  // Matskålen hennes, og et garnnøste som har rullet bort.
  const [bx, bz] = [x + 9.6, z + 9];
  gloss.add(new THREE.LatheGeometry([[0, 0.3], [1.5, 0.35], [2, 1.5], [2.2, 1.5], [2.5, 0], [0, 0]].map((q) => new THREE.Vector2(...q)), 40), new THREE.Matrix4().makeTranslation(bx, 0.02, bz), [0.2, 0.42, 0.6]);
  for (let i = 0; i < 46; i++) { const [a, r] = [i * 2.4, 1.6 * Math.sqrt(roll(i * 3.1))]; matt.add(new THREE.SphereGeometry(0.27, 8, 6), new THREE.Matrix4().makeTranslation(bx + Math.cos(a) * r, 1.05 + 0.35 * (1 - r / 1.6), bz + Math.sin(a) * r), [0.42, 0.22, 0.1]); }
  const [yx, yz] = [x - 3.5, z - 12];
  for (let i = 0; i < 13; i++) matt.add(new THREE.TorusGeometry(1.5, 0.16, 6, 40), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i * 1.9, i * 2.7, i)).setPosition(yx, 1.6, yz), [0.85, 0.2, 0.28].map((c) => c * (0.8 + 0.3 * roll(i))));
  matt.add(new THREE.SphereGeometry(1.48, 24, 16), new THREE.Matrix4().makeTranslation(yx, 1.6, yz), [0.5, 0.1, 0.15]);
  shadows.push({ at: [x, 0.02, z], wide: [8, 8], round: 1, soft: 1, much: 0.5 }, { at: [bx, 0.02, bz], wide: [2.3, 2.3], round: 1, soft: 0.9, much: 0.7 }, { at: [yx, 0.02, yz], wide: [1, 1], round: 1, soft: 1.2, much: 0.7 });
  const cat = new SmallPet(await loadPet('katt'), 'katt', outside, group, { x, z, heading: 0.9, ground: 0.14, size: 15 });
  const eye = new THREE.Vector3(x, 12, z);
  return (delta) => cat.update(delta * 0.45, eye, { pose: 'lie', closed: true, happy: 0.2, tilt: 0.3 });
}

// --- Små kratre på månen ---

// Tre størrelser strødd ut i hver sin rute, med lys kant mot sola og mørk bunn. Settes inn i rich() som more.
export const POCKED = {
  head: `${HASH}
    vec3 pocks(vec2 p, float size, float many) { // rgb: hvor mye flaten heller i x og z, og hvor dypt det er
      vec2 q = p / size, k = floor(q), f = fract(q); vec2 luck = vec2(hash(k), hash(k + 7.3)); if (hash(k + 3.1) > many) return vec3(0.0);
      float r = 0.18 + 0.2 * hash(k + 5.7); vec2 d = f - (r + 0.04 + (0.92 - 2.0 * r) * luck); float l = length(d) / r; if (l > 1.35) return vec3(0.0);
      float slope = l < 0.85 ? 0.95 * l : l < 1.0 ? 0.8 * (1.0 - (l - 0.85) / 0.075) : -0.8 * (1.35 - l) / 0.35;
      return vec3(-d / max(length(d), 1e-4) * slope, smoothstep(1.0, 0.3, l));
    }`,
  skin: `if (flat_.y > 0.4) {
      vec3 dent_ = pocks(vP.xz, 11.0, 0.34) + pocks(vP.xz + 31.7, 4.6, 0.3) * smoothstep(90.0, 30.0, far) + pocks(vP.xz + 11.3, 1.5, 0.3) * 0.6 * smoothstep(32.0, 10.0, far);
      n = normalize(n - vec3(dent_.x, 0.0, dent_.y) * 0.5); c *= 1.0 - 0.25 * dent_.z;
    }`,
};
