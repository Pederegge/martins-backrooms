// Slik ser toppen av den store jungelen ut: dekkene og bruene, paviljongen, og havet av løv de ligger i. Kartet står i toppkart.js.
import * as THREE from 'three';
import { SHAPES } from './byggedeler.js';
import { Shade, trunk } from './dagslys.js';
import { Bits, Parrots, butterflies } from './dyr.js';
import * as look from './flater.js';
import { farCrowns, wondersFar } from './fjernsyn.js';
import { country, crowns, HAZE, farFalls, flock, heaven, lake, sky } from './kronehimmel.js';
import { CLOTH, DUSTY, Pile, ROCK, air, falling } from './ruinlys.js';
import { cosy } from './toppkrok.js';
import { lounge } from './sitteplass.js';
import { breathe, rollB as roll } from './smaatt.js';
import { MOON, NOON } from './toppdogn.js';
import { BRIDGES, CHIME, DECKS, FIRE, FLOORS, MAIN, MIDDLE, PLANK, RISE, ROPES, STAIRS, WELL, opening, rails, sea } from './toppkart.js';
import { leaf } from './tretopp.js';
import { TOWER } from './villferd.js';
import { bush, planks } from './villbygg.js';
import { fireflies, heavens } from './villstoff.js';
import { wonders } from './nattehimmel.js';

const SHIFT = new THREE.Vector3(-4, 20, -10); // så langt landskapet i kronehimmel.js flyttes for å passe hit

const line = (from, to, sag) => (t) => [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * t - (k === 1 ? sag * 4 * t * (1 - t) : 0));
function rope(pile, from, to, sag, r = 0.02, parts = 6, tint = [1.4, 1.12, 0.78]) {
  const at = line(from, to, sag);
  for (let i = 0; i < parts; i++) pile.rod(at(i / parts), at((i + 1) / parts), r, tint, 5);
}

// Rekkverk av tau mellom stolper, med blomster og løv langs kanten, og ranker som henger ned utenfor.
function fences(wood, bark, green, only = null) {
  for (const { p, q, m, h, n, i, many, at, side } of rails()) {
    if (only && !only.includes(n)) continue;
    const open = n === 4; // paviljongen har bare en lav kant, så løvet utenfor er det første du ser
    if (open) {
      bark.rod([p[0], h + 0.05, p[1]], [q[0], h + 0.05, q[1]], 0.075, [1.1, 0.92, 0.7], 7);
      for (let k = 0; k < 2; k++) { const [x, z] = at((i + roll(i * 5 + k + 2)) / many); bush(green, [x + side[0] * 0.42, h + 0.02 + 0.14 * roll(i * 3 + k), z + side[1] * 0.42], 0.62, 4, 6100 + i * 13 + k * 5, 1, warm(x * 9, z * 9, i + k)); }
    }
    for (const [x, z] of open ? [] : [p, q]) { bark.rod([x, h - 0.35, z], [x, h + 0.86, z], 0.055, [1, 0.86, 0.68], 6); bark.add(new THREE.SphereGeometry(0.075, 6, 4), new THREE.Matrix4().makeTranslation(x, h + 0.87, z), [1.3, 1.1, 0.82], 0.3); }
    for (const y of open ? [] : [0.42, 0.78]) rope(wood, [p[0], h + y, p[1]], [q[0], h + y, q[1]], 0.09, 0.02, 3);
    for (let k = 0; k < 3; k++) {
      const [x, z] = at((i + roll(n * 9 + i * 3 + k)) / many);
      const kind = roll(n + i * 5 + k * 7);
      leaf(green, kind > 0.55 ? 'flower' : 'fern', [x + side[0] * 0.16, h - 0.04, z + side[1] * 0.16], [side[0] * 0.5 + 0.7 * (roll(i + k) - 0.5), 1, side[1] * 0.5 + 0.7 * (roll(i * 3 + k) - 0.5)], 0.42 + 0.3 * roll(i * 7 + k), kind > 0.55 ? [1.25, 1.1, 1] : warm(x * 7, z * 7, i + k));
    }
    if (i % 2) leaf(green, 'vine', [m[0] + side[0] * 0.2, h - 0.05, m[1] + side[1] * 0.2], [side[0] * 0.1, -1, side[1] * 0.1], 1.4 + 1.2 * roll(n * 3 + i), [0.85, 1, 0.5], side[0] ? Math.PI / 2 : 0);
  }
}

function deckOf(n, [x0, x1, z0, z1, h], wood, bark, green) {
  const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  FLOORS.filter((p) => p.deck === n).forEach((p, i) => planks(wood, p, n * 23 + 5 + i, { board: 0.4, thick: 0.11 }));
  // Stammen, og armene som bærer dekket. Midtdekket ligger rundt kjempetreet, og der går trappa.
  if (n !== 1) {
    for (const s of [0.16, 0.84]) wood.box([x0 + w * s, h - 0.26, cz], [0.28, 0.3, d - 0.2], { tint: [0.5, 0.4, 0.3] });
    const r = Math.min(1.5, 0.5 + Math.min(w, d) * 0.07);
    trunk(bark, cx, cz, r, h - 9, h - 0.2, n * 11 + 3, { sides: 10 });
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bark.rod([cx + a * r * 0.6, h - 1.4 - r, cz + b * r * 0.6], [cx + a * w * 0.43, h - 0.3, cz + b * d * 0.43], 0.1 + r * 0.08, [0.95, 0.88, 0.78], 6);
  }
  // Løvet står opp rundt kanten, så dekket ligger nede i det.
  const around = Math.round((w + d) * 1.1);
  for (let i = 0; i < around; i++) {
    const t = (i / around) * 4;
    const [s, k] = [Math.floor(t), (t % 1) * 2 - 1];
    const [ex, ez] = [[k, -1], [1, k], [-k, 1], [-1, -k]][s];
    const [x, z] = [cx + ex * (w / 2 + 0.75) , cz + ez * (d / 2 + 0.75)];
    if (Math.hypot(x - WELL.x, z - WELL.z) < WELL.r) continue;
    const open = opening(x, z, h) || opening(x - Math.sign(ex) * 0.8, z - Math.sign(ez) * 0.8, h);
    bush(green, [x, h - (open ? 1.7 : 0.75) - 0.7 * roll(n * 3 + i), z], 1.55, 8, n * 50 + i * 9, 1, warm(x, z, i));
  }
}

// Blader som har falt ned på dekkene.
function fallen(wood) {
  for (const [n, many] of [[4, 190], [1, 150], [3, 40], [5, 40], [0, 30], [2, 30], [6, 30]]) {
    const [x0, x1, z0, z1, h] = DECKS[n];
    for (let i = 0; i < many; i++) {
      // De samler seg mot kantene.
      const push = (v) => 0.5 + Math.sign(v - 0.5) * 0.5 * Math.abs(v * 2 - 1) ** 0.55;
      const [u, v] = [roll(n * 91 + i * 3.1), roll(n * 57 + i * 5.7)];
      const [x, z] = [x0 + 0.25 + (x1 - x0 - 0.5) * (i % 2 ? push(u) : u), z0 + 0.25 + (z1 - z0 - 0.5) * (i % 2 ? v : push(v))];
      if (n === 1 && x > 52 && x < 61.8 && z > 60.4 && z < 62.6) continue;
      const [a, s, y] = [roll(i * 7 + n) * 6.28, 0.05 + 0.045 * roll(i * 11 + n), h + 0.012 + 0.02 * roll(i)];
      const p = (b, r, up) => [x + Math.cos(a + b) * s * r, y + up, z + Math.sin(a + b) * s * r];
      const c = AMBER[i % 5].map((w) => w * 4.6);
      wood.quad(p(0, 1.1, 0.02), p(-1.5, 0.5, 0), p(3.14, 0.9, 0.015), p(1.5, 0.5, 0.012), c);
    }
  }
}

// Bruene henger litt, med tau å holde i på hver side.
function bridges(wood, only = null) {
  if (!only) planks(wood, PLANK, 777, { board: 0.4, thick: 0.1 });
  for (const [n, b] of BRIDGES.entries()) {
    if (only && !only.includes(b)) continue;
    planks(wood, b, n * 17 + 80, { board: 0.36, thick: 0.07 });
    for (const s of [0, 1]) {
      const a = b.along === 'x' ? [b.x0, b.h0, s ? b.z1 : b.z0] : [s ? b.x1 : b.x0, b.h0, b.z0];
      const c = b.along === 'x' ? [b.x1, b.h1, s ? b.z1 : b.z0] : [s ? b.x1 : b.x0, b.h1, b.z1];
      const long = Math.hypot(c[0] - a[0], c[2] - a[2]);
      const lift = (y) => [[a[0], a[1] + y, a[2]], [c[0], c[1] + y, c[2]]];
      rope(wood, ...lift(0.84), 0.16, 0.026, 10);
      rope(wood, ...lift(0.44), 0.1, 0.017, 8);
      const many = Math.round(long / 1.3);
      for (let i = 0; i <= many; i++) { const t = i / many; const p = a.map((k, j) => k + (c[j] - k) * t); wood.rod([p[0], p[1] - 0.06, p[2]], [p[0], p[1] + 0.85 - 0.64 * t * (1 - t), p[2]], i % many ? 0.013 : 0.065, [1.15, 0.94, 0.68], 5); }
    }
  }
}

// Det lianene og taubanene henger i: et tre ved siden av med en grein ut over, og stolper med en kabel.
function hangers(bark, green) {
  for (const [n, s] of ROPES.entries()) {
    if (s.rail) {
      const [ex, ey, ez] = s.rail;
      const way = new THREE.Vector3(ex - s.x, 0, ez - s.z).normalize();
      const ends = [[s.x - way.x * 2.2, s.y + 0.45, s.z - way.z * 2.2], [ex + way.x * 1.6, ey - 0.15, ez + way.z * 1.6]];
      bark.rod(...ends, 0.034, [0.8, 0.75, 0.6], 5);
      for (const [x, y, z] of ends) for (const k of [-1, 1]) bark.rod([x + way.z * 0.9 * k, y - 3.9, z - way.x * 0.9 * k], [x - way.z * 0.1 * k, y + 0.35, z + way.x * 0.1 * k], 0.085, [1, 0.88, 0.7], 7);
      continue;
    }
    const z = s.z + 4.6;
    trunk(bark, s.x, z, 0.62, s.y - 14, s.y + 1.6, 300 + n, { sides: 9 });
    const at = [[s.x, s.y - 1.4, z], [s.x, s.y + 0.4, z - 2], [s.x, s.y + 0.55, z - 3.8], [s.x, s.y + 0.1, z - 5.6]];
    for (let i = 0; i < 3; i++) bark.rod(at[i], at[i + 1], 0.24 - i * 0.05, [0.98, 0.9, 0.78], 8);
    for (let i = 0; i < 6; i++) bush(green, [s.x + 2.2 * (roll(n + i) - 0.5), s.y + 1.1 + roll(n * 3 + i), z - i * 1.05], 1.9, 11, n * 70 + i * 13, 1, [0.95, 1.1, 0.5]);
  }
}

// Fargene i løvet: grønt i mange toner, og store drag av trær som blomstrer i rav og rosa.
const GREENS = [[0.12, 0.2, 0.045], [0.17, 0.23, 0.045], [0.08, 0.18, 0.06], [0.24, 0.23, 0.045], [0.09, 0.16, 0.04]];
const AMBER = [[0.46, 0.23, 0.03], [0.5, 0.16, 0.025], [0.4, 0.27, 0.05], [0.36, 0.1, 0.025], [0.52, 0.3, 0.05]];
const ROSE = [[0.5, 0.15, 0.17], [0.52, 0.22, 0.2], [0.38, 0.09, 0.11]];
const drift = (x, z, k) => Math.sin(x * 0.047 + k) * Math.cos(z * 0.041 - k * 1.3) + 0.6 * Math.sin((x + z) * 0.083 + k * 2.1);
function hue(x, z, seed) {
  const off = 0.9 * (roll(seed * 3 + 1) - 0.5);
  const list = drift(x, z, 1) + off > 0.02 ? AMBER : drift(x, z, 4.2) + off > 0.72 ? ROSE : GREENS;
  return list[Math.floor(roll(seed * 7 + 2) * list.length)];
}
const LIFT = [5.2, 4.6, 7]; // løvet i bildet er grønt, så fargen må løftes for å bli den samme som på kronene
const warm = (x, z, seed) => hue(x, z, seed).map((v, k) => v * LIFT[k]);

const inside = (x, z, r) => DECKS.some(([a, b, c, d]) => x > a + r && x < b - r && z > c + r && z < d - r);
const near = (x, z) => Math.min(...DECKS.map(([a, b, c, d]) => Math.hypot(Math.max(a - x, 0, x - b), Math.max(c - z, 0, z - d))), ...BRIDGES.map((b) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1))));

// Kronene rundt: tett i tett rett under dekkene, og videre utover til landskapet tar over. De nærmeste har mest form.
function forest() {
  const list = [];
  const COUNT = 1500;
  for (let i = 0; i < COUNT; i++) {
    const r = 5 + 225 * Math.sqrt((i + 0.5) / COUNT);
    const a = i * 2.39996;
    const [x, z] = [MIDDLE.x + Math.sin(a) * r + 2 * (roll(i) - 0.5), MIDDLE.z - Math.cos(a) * r + 2 * (roll(i * 3) - 0.5)];
    const size = 4.2 + 2.6 * roll(i * 5 + 1) + Math.max(0, r - 60) * 0.012;
    if (inside(x, z, size * 0.7) || Math.hypot(x - TOWER.x, z - TOWER.z) < size * 0.8 + 6.4 || Math.hypot(x - WELL.x, z - WELL.z) < WELL.r + size * 0.95) continue;
    const y = sea(x, z) - size * 0.74 - 1.5 * roll(i * 7 + 2) + 0.4 + Math.min(1, near(x, z) / 12) * 1.7 * Math.sin(x * 0.07) * Math.cos(z * 0.06);
    list.push({ x, y, z, r: size, tint: hue(x, z, i), seed: roll(i * 13), far: near(x, z) });
  }
  // Ringen av kroner rundt hullet i løvet.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.28 + 0.35;
    const [x, z, r] = [WELL.x + Math.sin(a) * (WELL.r + 2.9), WELL.z + Math.cos(a) * (WELL.r + 2.9), 3.1];
    if (!inside(x, z, 0)) list.push({ x, y: Math.min(38, sea(x, z) + 1) - r * 0.74, z, r, tint: hue(x, z, i + 90), seed: roll(i), far: 0 });
  }
  // Noen høye trær stikker opp over de andre, men aldri høyere enn at de står i løvet. Ellers henger de i lufta.
  for (const [x, z, up, r] of [[-6, 40, 9, 7], [36, 44, 3.5, 4.5], [73, 46, 3, 4.6], [112, 44, 8, 7], [14, -2, 7, 6], [112, 2, 6, 6.4], [2, 86, 7, 6.5], [108, 90, 7, 6.5], [56, 106, 6, 6], [40, 98, 3, 5], [73, 97, 3, 5]]) { const y = sea(x, z) + Math.min(up, r * 0.55) - r * 0.74; list.push({ x, y, z, r, tint: hue(x, z, x + z), seed: roll(x + z), far: near(x, z) }); }
  return list;
}

// Løvet utenpå kronene: små greiner tett i tett, alle i én tegning. De nærmeste kronene har flest.
function fluff(list, map) {
  const [place, out, tone] = [[], [], []];
  for (const [i, c] of list.entries()) {
    const many = c.far < 10 ? 120 : c.far < 24 ? 80 : c.far < 45 ? 46 : 26;
    const size = c.far < 10 ? 0.4 : c.far < 24 ? 0.46 : 0.6;
    for (let k = 0; k < many; k++) {
      const up = 1 - 1.15 * ((k + 0.5) / many);
      const a = k * 2.39996 + i;
      const flat = Math.sqrt(1 - up * up);
      const n = [Math.cos(a) * flat, up, Math.sin(a) * flat];
      const [x, y, z] = [c.x + n[0] * c.r * 0.97, c.y + n[1] * c.r * 0.76, c.z + n[2] * c.r * 0.97];
      if (DECKS.some(([x0, x1, z0, z1, h]) => x > x0 - 0.7 && x < x1 + 0.7 && z > z0 - 0.7 && z < z1 + 0.7 && y > h - 2.4)) continue;
      if (BRIDGES.some((b) => x > b.x0 - 0.9 && x < b.x1 + 0.9 && z > b.z0 - 0.9 && z < b.z1 + 0.9 && y > (b.along === 'x' ? b.h0 + (b.h1 - b.h0) * (x - b.x0) / (b.x1 - b.x0) : b.h0 + (b.h1 - b.h0) * (z - b.z0) / (b.z1 - b.z0)) - 1.4)) continue;
      place.push(x, y, z, c.r * size * (0.75 + 0.5 * roll(i * 3 + k)));
      out.push(...n, roll(i * 7 + k * 3));
      tone.push(...c.tint);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
  g.setAttribute('out', new THREE.InstancedBufferAttribute(new Float32Array(out), 4));
  g.setAttribute('tone', new THREE.InstancedBufferAttribute(new Float32Array(tone), 3));
  g.instanceCount = place.length / 4;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, ...sky, uNoise: look.shared.uNoise, uMap: { value: map } }, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: /* glsl */`
      attribute vec4 place, out_; attribute vec3 tone; uniform float uTime; varying vec3 vP, vN, vC; varying vec2 vUv;
      void main() {
        vec3 n = out_.xyz, side = normalize(cross(vec3(0.0, 1.0, 0.0) + 0.01, n)), up = cross(n, side);
        float a = out_.w * 6.2832, lean = 0.55 + 0.5 * fract(out_.w * 7.3);
        vec3 t = side * cos(a) + up * sin(a), b = normalize((up * cos(a) - side * sin(a)) + n * lean);
        float wind = sin(uTime * 1.1 + place.x * 0.35 + place.z * 0.27 + out_.w * 4.0);
        vP = place.xyz + (t * position.x + b * (position.y - 0.42) + n * 0.1 * wind * position.y * 0.5) * place.w;
        vN = normalize(n + b * 0.35 * position.y + t * position.x * 0.5);
        vUv = vec2(0.5 * (position.x + 0.5), 0.5 + 0.5 * position.y);
        vC = tone * (0.75 + 0.6 * fract(out_.w * 13.7)) * (0.55 + 0.6 * position.y) * (0.62 + 0.38 * smoothstep(-0.2, 0.7, n.y));
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`.replaceAll('out_', 'outward'),
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uMap; varying vec3 vP, vN, vC; varying vec2 vUv;
      ${DUSTY}
      ${HAZE}
      void main() {
        vec4 m = texture2D(uMap, vUv);
        if (m.a < 0.3) discard;
        vec3 n = normalize(vN), to = normalize(vP - cameraPosition);
        vec3 c = vC * (0.35 + 3.2 * m.g);
        vec3 light = uSoft * (0.75 + 0.45 * n.y) + uSunny * (0.12 + 0.9 * max(dot(n, uWay) * 0.75 + 0.25, 0.0)) + firesOn(vP, n);
        c = c * light + c * vec3(1.2, 1.05, 0.4) * uSunny * pow(max(dot(to, uWay), 0.0), 3.0) * 1.1; // sola skinner gjennom løvet når du ser mot den
        gl_FragColor = vec4(tone(hazed(c, vP)), smoothstep(0.3, 0.6, m.a));
        #include <colorspace_fragment>
      }`,
  }));
  g.setAttribute('outward', g.getAttribute('out'));
  g.deleteAttribute('out');
  mesh.frustumCulled = false;
  return mesh;
}

// Trappa, og løvet den går gjennom. Dette synes både nedenfra og ovenfra, og er så tett at man ikke ser at bildet bytter.
function stairs() {
  const [wood, green] = [new Pile(), new Pile()];
  const { x, z } = TOWER;
  for (const [n, s] of STAIRS.entries()) {
    planks(wood, s, 900 + n * 7, { board: 0.34, thick: 0.09, tone: 1.1 });
    if (s.landing) { // rekkverk på de to sidene som vender ut
      const [a, b] = [s.x0 < x ? s.x0 : s.x1, s.z0 < z ? s.z0 : s.z1];
      const [c, d] = [s.x0 < x ? s.x1 : s.x0, s.z0 < z ? s.z1 : s.z0];
      for (const [p, q] of [[[a, d], [a, b]], [[a, b], [c, b]]]) {
        rope(wood, [p[0], s.h0 + 0.84, p[1]], [q[0], s.h0 + 0.84, q[1]], 0.05, 0.026, 6);
        wood.rod([p[0], s.h0 + 0.42, p[1]], [q[0], s.h0 + 0.42, q[1]], 0.03, [0.9, 0.72, 0.5], 5);
      }
      wood.rod([a, s.h0 - 0.1, b], [a, s.h0 + 0.95, b], 0.055, [1.15, 0.94, 0.68], 6);
      continue;
    }
    const across = s.along === 'x';
    for (const k of [0, 1]) {
      const [p, q] = across ? [[s.x0, s.h0, k ? s.z1 : s.z0], [s.x1, s.h1, k ? s.z1 : s.z0]] : [[k ? s.x1 : s.x0, s.h0, s.z0], [k ? s.x1 : s.x0, s.h1, s.z1]];
      const up = (e, y) => [e[0], e[1] + y, e[2]];
      rope(wood, up(p, 0.84), up(q, 0.84), 0.05, 0.026, 6);
      wood.rod(up(p, -0.12), up(q, -0.12), 0.07, [0.6, 0.48, 0.34], 6);
      for (let i = 0; i <= 4; i++) { const at = p.map((v, j) => v + (q[j] - v) * (i / 4)); wood.rod(up(at, -0.1), up(at, 0.86), 0.04, [1.15, 0.94, 0.68], 5); }
    }
  }
  // Løvet står aldri inn over trinnene, og ved avsatsene er det åpent i øyehøyde, så du ser hvor trappa svinger.
  const crowds = (px, y, pz, size) => STAIRS.some((s) => y > Math.min(s.h0, s.h1) - size && y < Math.max(s.h0, s.h1) + 2 + 0.6 * size
    && Math.hypot(Math.max(s.x0 - px, 0, px - s.x1), Math.max(s.z0 - pz, 0, pz - s.z1)) < size * 1.2 + (s.landing ? 1.6 : 0.1));
  const clear = (a, out, y, dz, size) => {
    for (; out < 15; out += 0.3) {
      const [px, pz] = [x + 0.8 + Math.sin(a) * out, z + dz + Math.cos(a) * out];
      if (!crowds(px, y, pz, size)) break;
    }
    return out;
  };
  for (let i = 0; i < 150; i++) {
    const a = i * 2.39996;
    const y = 25.6 + 6.6 * (i / 150);
    const thick = 1 - Math.min(1, Math.abs(y - RISE) / 4);
    const out = i % 4 === 0 ? 1.6 + 0.9 * roll(i) : clear(a, 6.3 + 1.7 * roll(i * 3), y, 0.6, 1.9);
    const at = [x + 0.8 + Math.sin(a) * out, y, z + 0.6 + Math.cos(a) * out];
    if (out < 3 && crowds(...at, 0.7)) continue;
    if (at[2] < 52 && Math.abs(at[0] - x) < 2.4 && y < 27) continue; // over planken er det åpent
    bush(green, at, out < 3 ? 0.7 : 1.9, 5 + Math.round(4 * thick), 8000 + i * 11, 0.9, GREENS[i % 5].map((v, k) => v * LIFT[k] * 0.95));
  }
  // En vegg av løv utenfor trappa, akkurat der bildet bytter.
  for (let i = 0; i < 96; i++) {
    const a = i * 2.39996;
    const y = RISE - 1.6 + 4 * roll(i * 3 + 9);
    const out = clear(a, 7.6 + 1.2 * roll(i * 5 + 2), y, 0.8, 2.5);
    bush(green, [x + 0.8 + Math.sin(a) * out, y, z + 0.8 + Math.cos(a) * out], 2.5, 5, 9900 + i * 11, 0.85, GREENS[i % 5].map((v, k) => v * LIFT[k] * 0.9));
  }
  // Det siste stykket: løv tett inntil på begge sider og over deg, i alle farger, helt til hodet er ute.
  const [low, high] = [STAIRS[6].h1, STAIRS[6].h0];
  for (let i = 0; i < 138; i++) {
    const s = (i + 0.5) / 138;
    const px = E1 - (E1 - W1) * s;
    const foot = low + (high - low) * s;
    const over = i % 3 === 2; // taket er borte det siste stykket, så det åpner seg
    if (s < 0.12 || (over && s > 0.62)) continue;
    if (!over && s > 0.6 && !(i % 2)) continue; // ved det øverste trinnet ser du rett inn på dekket
    const at = over ? [px, foot + 2.5 + 0.5 * roll(i), 61.5 + 1.4 * (roll(i * 3) - 0.5)] : [px, Math.min(DECKS[1][4] + 0.25 * roll(i * 9), foot + 0.3 + (1.15 - 0.85 * Math.min(1, s * 1.6)) * roll(i * 7)), 61.5 + (i % 2 ? 1 : -1) * (1.5 + 0.45 * roll(i * 5))];
    bush(green, at, over ? 0.95 : 0.85, 5, 12000 + i * 11, 0.95, warm(i * 13, i * 7, i));
  }
  return { wood, green };
}

// Det man ser av dekkene og bruene nede fra jungelen.
function undersides() {
  const [wood, green] = [new Pile(), new Pile()];
  for (const [n, [x0, x1, z0, z1, h]] of DECKS.entries()) {
    wood.box([(x0 + x1) / 2, h - 0.2, (z0 + z1) / 2], [x1 - x0, 0.35, z1 - z0], { tint: [6, 4.6, 3] }); // lyst, for det er undersiden man ser, langt oppe
    if (n === 1) continue;
    for (let i = 0; i < 9; i++) { const a = i * 0.7; bush(green, [(x0 + x1) / 2 + Math.cos(a) * (x1 - x0) * 0.46, h - 1.2, (z0 + z1) / 2 + Math.sin(a) * (z1 - z0) * 0.46], 3.2, 5, n * 70 + i * 9, 0.85); }
    for (let i = 0; i < 4; i++) bush(green, [x0 + (x1 - x0) * (0.3 + 0.4 * (i % 2)), h - 1, z0 + (z1 - z0) * (0.3 + 0.4 * (i >> 1))], 3, 5, n * 70 + i * 13 + 5, 0.8);
  }
  for (const b of [...BRIDGES, PLANK]) {
    const [p, q] = b.along === 'x' ? [[b.x0, b.h0, (b.z0 + b.z1) / 2], [b.x1, b.h1, (b.z0 + b.z1) / 2]] : [[(b.x0 + b.x1) / 2, b.h0, b.z0], [(b.x0 + b.x1) / 2, b.h1, b.z1]];
    wood.rod(p, q, 0.5, [1.6, 1.25, 0.85], 4);
  }
  return { wood, green };
}

// Det som gjør det til et sted å være: bålet med stokker rundt, hengekøyer, flagg, og en kikkert øverst.
function camp(wood, bark, green) {
  const h = DECKS[1][4];
  for (let i = 0; i < 13; i++) { const a = (i / 13) * 6.28; wood.as(ROCK).add(new THREE.IcosahedronGeometry(0.17 + 0.05 * roll(i), 1), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i, i * 2, i)).setPosition(FIRE.x + Math.cos(a) * 0.72, h + 0.08, FIRE.z + Math.sin(a) * 0.72), [1.25, 1.22, 1.16], 0.5); }
  for (let i = 0; i < 5; i++) { const a = i * 1.26; bark.rod([FIRE.x + Math.cos(a) * 0.46, h + 0.04, FIRE.z + Math.sin(a) * 0.46], [FIRE.x - Math.cos(a) * 0.06, h + 0.36, FIRE.z - Math.sin(a) * 0.06], 0.055, [0.45, 0.36, 0.28], 7); }
  for (const a of [0.5, 2.1, 3.7, 5.2]) {
    const [x, z] = [FIRE.x + Math.cos(a) * 2.5, FIRE.z + Math.sin(a) * 2.5];
    const [dx, dz] = [-Math.sin(a) * 0.75, Math.cos(a) * 0.75];
    bark.tube([x - dx, h + 0.2, z - dz], [x + dx, h + 0.2, z + dz], 0.21, [1.1, 0.98, 0.8], 12);
  }
  // Hengekøyer mellom to stolper.
  for (const [x, z, y, turn] of [[50.6, 63.4, h, 0], [23.4, 30, 37.5, 1], [88.8, 30, 37.5, 1]]) {
    const [ux, uz] = turn ? [0, 1] : [1, 0];
    const long = 1.6;
    for (const s of [-1, 1]) bark.rod([x + ux * long * s * 1.1, y - 0.1, z + uz * long * s * 1.1], [x + ux * long * s * 1.2, y + 1.7, z + uz * long * s * 1.2], 0.075, [1, 0.88, 0.7], 8);
    const at = (t, s) => [x + ux * long * (t * 2 - 1) * 1.1 + uz * s * 0.42 * Math.sin(Math.PI * t), y + 1.4 - 0.95 * Math.sin(Math.PI * t) ** 0.8 + 0.17 * s * s, z + uz * long * (t * 2 - 1) * 1.1 + ux * s * 0.42 * Math.sin(Math.PI * t)];
    for (let i = 0; i < 12; i++) for (let k = -2; k < 2; k++) {
      const c = i % 4 < 2 ? [3, 0.8, 0.42] : [3, 2.4, 1.6];
      wood.as(CLOTH).quad(at(i / 12, k / 2), at((i + 1) / 12, k / 2), at((i + 1) / 12, (k + 1) / 2), at(i / 12, (k + 1) / 2), c);
    }
  }
  // Flagg i tau over dekkene.
  const flags = (from, to, sag, seed) => {
    const at = line(from, to, sag);
    rope(wood, from, to, sag, 0.013, 12);
    const many = Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / 0.6);
    for (let i = 1; i < many; i++) {
      const [p, q, m] = [at((i - 0.32) / many), at((i + 0.32) / many), at(i / many)];
      const c = [[2.4, 0.6, 0.35], [2.5, 1.7, 0.4], [0.5, 1.3, 1.6], [2.2, 2, 1.7], [0.8, 1.6, 0.6]][Math.floor(roll(seed + i) * 5)];
      const low = [m[0], m[1] - 0.34, m[2]];
      wood.as(CLOTH).quad(p, q, low, low, c.map((e) => e * 1.35));
    }
  };
  for (const [x, z] of [[48.3, 49.3], [63.7, 49.3], [48.3, 64.7], [63.7, 64.7]]) bark.rod([x, h - 0.3, z], [x, h + 3.7, z], 0.07, [1, 0.88, 0.7], 8);
  flags([48.3, h + 3.6, 49.3], [63.7, h + 3.6, 49.3], 0.9, 1);
  flags([48.3, h + 3.6, 64.7], [63.7, h + 3.6, 64.7], 0.9, 30);
  // Kikkerten i reiret, og en krans av greiner rundt det.
  const [[x0, x1, z0, z1, ny]] = [DECKS[7]];
  const [nx, nz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.5; bark.rod([nx + Math.cos(a) * 0.36, ny, nz - 1.4 + Math.sin(a) * 0.36], [nx, ny + 0.72, nz - 1.4], 0.028, [1.1, 0.95, 0.7], 6); }
  wood.tube([nx + 0.04, ny + 0.74, nz - 1], [nx - 0.03, ny + 0.86, nz - 1.8], 0.062, [2.2, 1.5, 0.5], 12, 0.088);
  for (let i = 0; i < 70; i++) { const a = roll(i) * 6.28; const e = 3.2 + 0.35 * roll(i * 3); const p = (b, y) => [nx + Math.cos(b) * e, y, nz + Math.sin(b) * e]; if (Math.sin(a) > 0.72 || Math.abs(Math.cos(a)) > 0.93) continue; bark.rod(p(a, ny - 0.42 + 0.4 * roll(i * 5)), p(a + 0.45, ny - 0.4 + 0.45 * roll(i * 7)), 0.03, [1.05, 0.9, 0.68], 4); }
  for (const [n, [x, y, z]] of [[89.8, 42, 13.8], [62, h, 63], [22, 35, 54]].entries()) for (let i = 0; i < 26; i++) { const a = roll(i * 1.7 + n) * 6.28; const e = 0.4 + 0.3 * roll(i * 3 + n); leaf(green, i % 5 ? 'fern' : 'flower', [x + Math.cos(a) * e, y + 0.04 + 0.1 * roll(i), z + Math.sin(a) * e], [-Math.sin(a) + 0.4 * (roll(i * 5) - 0.5), 0.3 * roll(i * 7), Math.cos(a)], 0.6, [1.05, 1, 0.55], Math.PI / 2 + roll(i) * 0.8); }
}


// Paviljongen: åtte utskårne søyler i ring, et bredt tak av spon som er åpent mot himmelen i midten, og blomster som henger ned fra kanten.
const [W1, E1] = [STAIRS[6].x0, STAIRS[6].x1];
export const PAVILION = { x: 56, z: 25.4, rx: 6.7, rz: 5.3, high: 40 };
function pavilion(wood, bark, green) {
  const { x, z, rx, rz, high: h } = PAVILION;
  const at = (a, k, y) => [x + Math.sin(a) * rx * k, h + y, z - Math.cos(a) * rz * k];
  const GOLD = [2.5, 1.6, 0.5];
  const lamps = [];
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    // Søylen er smal på midten, med ringer, og deler seg i to armer som bærer taket.
    const [foot, top] = [at(a, 0.94, 0), at(a, 0.94, 2.7)];
    bark.tube(at(a, 0.94, -0.1), at(a, 0.94, 0.35), 0.26, [0.95, 0.8, 0.6], 12, 0.2);
    bark.tube(at(a, 0.94, 0.3), top, 0.17, [1.1, 0.95, 0.74], 12, 0.14);
    for (const y of [0.36, 1.45, 2.3]) wood.tube(at(a, 0.94, y), at(a, 0.94, y + 0.09), 0.205, GOLD, 12);
    for (const s of [-1, 1]) { bark.rod(at(a, 0.94, 2.1), at(a + s * 0.2, 0.98, 2.95), 0.075, [1, 0.86, 0.66], 7); bark.rod(at(a, 0.94, 2.4), at(a + s * 0.1, 0.62, 4), 0.07, [1, 0.86, 0.66], 7); }
    // En ranke rundt søylen, og en lykt på innsiden.
    for (let k = 0; k < 9; k++) { const b = k * 1.5; leaf(green, k % 3 ? 'fern' : 'flower', [foot[0] + Math.cos(b) * 0.17, h + 0.2 + k * 0.29, foot[2] + Math.sin(b) * 0.17], [Math.cos(b), 0.7, Math.sin(b)], 0.34, k % 3 ? [0.9, 1.1, 0.55] : [1.3, 1.1, 1]); }
    const lamp = at(a, 0.8, 2.02);
    wood.rod([lamp[0], h + 2.9, lamp[2]], [lamp[0], h + 2.2, lamp[2]], 0.014, [0.9, 0.8, 0.6], 4);
    wood.tube([lamp[0], h + 1.9, lamp[2]], [lamp[0], h + 2.2, lamp[2]], 0.1, [2.6, 1.7, 0.7], 8, 0.05);
    lamps.push([lamp[0], h + 2.0, lamp[2]]);
  }
  // Ringene: en ved kanten av taket og en rundt åpningen.
  const RINGS = 32;
  const eave = (i) => 2.92 + 0.34 * Math.abs(Math.cos((i / RINGS) * Math.PI * 8)) ** 6; // hjørnene løfter seg
  for (let i = 0; i < RINGS; i++) {
    const [a, b] = [(i / RINGS) * 6.2832, ((i + 1) / RINGS) * 6.2832];
    bark.rod(at(a, 0.98, 2.93), at(b, 0.98, 2.93), 0.085, [1, 0.85, 0.65], 7);
    bark.rod(at(a, 0.55, 4.32), at(b, 0.55, 4.32), 0.075, [1.1, 0.92, 0.7], 7);
    if (i % 2 === 0) wood.rod(at(a, 0.55, 4.3), at(a, 0.47, 5.15), 0.035, GOLD, 6, 0.012);
    // Ribbene fra kanten og opp til ringen, og spon i to lag ytterst. Lenger inn er det åpent, med ranker mellom ribbene.
    const slope = (r, e) => e + (4.4 - e) * ((1.13 - r) / 0.58) ** 1.25;
    if (i % 2 === 0) for (let k = 0; k < 4; k++) { const [r, q] = [1.1 - k * 0.1375, 1.1 - (k + 1) * 0.1375]; bark.rod(at(a, r, slope(r, eave(i)) - 0.06), at(a, q, slope(q, eave(i)) - 0.06), 0.055, [1.25, 1.02, 0.76], 6); }
    for (const r of [0.8, 0.67]) bark.rod(at(a, r, slope(r, eave(i)) - 0.02), at(b, r, slope(r, eave(i + 1)) - 0.02), 0.028, [1.2, 1, 0.74], 4);
    for (let k = 0; k < 2; k++) {
      const [out, inn] = [1.13 - k * 0.13, 0.96 - k * 0.13];
      for (let j = 0; j < 2; j++) {
        const [s, t] = [a + (b - a) * (j / 2), a + (b - a) * ((j + 1) / 2)];
        const lift = 0.05 * k + 0.02 * roll(i * 7 + j + k);
        const c = 0.8 + 0.55 * roll(i * 13 + j * 5 + k * 3);
        const tint = [1.7 * c, 1.02 * c, 0.54 * c];
        const [p0, p1, p2, p3] = [at(s, out, slope(out, eave(i)) + lift), at(t, out, slope(out, eave(i + 1)) + lift), at(t, inn, slope(inn, eave(i + 1)) + lift + 0.05), at(s, inn, slope(inn, eave(i)) + lift + 0.05)];
        wood.quad(p0, p1, p2, p3, tint);
        wood.quad(p3, p2, p1, p0, tint);
      }
    }
    for (let k = 0; k < 3; k++) { const r = 0.6 + 0.24 * roll(i * 11 + k); bush(green, at(a + 0.1 * roll(k + i), r, slope(r, eave(i)) + 0.05), 0.75, 3, 5300 + i * 7 + k, 1, k ? warm(i * 31, k * 17, i) : [1.3, 1.1, 1]); if (roll(i * 5 + k) > 0.45) leaf(green, 'vine', at(a, r, slope(r, eave(i))), [0.05, -1, 0.05], 0.7 + 0.9 * roll(i + k * 3), [1, 1.1, 0.6], a + k); }
    // Blomster og ranker fra kanten.
    const edge = at(a, 1.12, eave(i) - 0.02);
    const gate = Math.min(...[0, 1, 2, 3].map((q) => Math.abs(((a - q * Math.PI / 2 + Math.PI * 3) % (Math.PI * 2)) - Math.PI))) < 0.24;
    leaf(green, 'vine', edge, [Math.sin(a) * 0.12, -1, -Math.cos(a) * 0.12], gate ? 0.5 : 0.9 + 0.8 * roll(i * 3), [1, 1.05, 0.6], a);
    leaf(green, 'flower', edge, [Math.sin(a), 0.1, -Math.cos(a)], 0.55, [1.35, 1.1, 1.05], a);
    bush(green, at(a, 1.0 - 0.3 * roll(i), 3.55 + 0.5 * roll(i * 5)), 0.6, 2, 5200 + i * 5, 1, warm(a * 40, i * 9, i));
  }
  lounge(wood);
  // Benkene langs kanten (der den fjerde skulle stått, henger gongen, se storgong.js), og en sol lagt inn i gulvet.
  for (const q of [3, 5, 7]) for (let k = -3; k < 3; k++) {
    const [a, b] = [q * Math.PI / 4 + k * 0.075, q * Math.PI / 4 + (k + 1) * 0.075];
    wood.quad(at(a, 0.88, 0.42), at(b, 0.88, 0.42), at(b, 0.8, 0.42), at(a, 0.8, 0.42), [1.4, 1.1, 0.74]);
    wood.quad(at(b, 0.8, 0), at(a, 0.8, 0), at(a, 0.8, 0.42), at(b, 0.8, 0.42), [0.8, 0.62, 0.42]);
  }
  for (let i = 0; i < 24; i++) {
    const [a, b, m] = [(i / 24) * 6.2832, ((i + 1) / 24) * 6.2832, ((i + 0.5) / 24) * 6.2832];
    const p = (t, r) => [x + Math.sin(t) * r, h + 0.012, z - Math.cos(t) * r];
    wood.quad(p(a, 1.5), p(b, 1.5), p(b, 1.72), p(a, 1.72), GOLD);
    if (i % 2) wood.quad(p(a, 0.62), p(m, 0.62), p(m, 1.42), p(m, 1.42), [2.4, 1.2, 0.4]);
    wood.quad(p(a, 0.05), p(b, 0.05), p(b, 0.5), p(a, 0.5), [2.6, 1.9, 0.8]);
  }
  return lamps;
}

// Blader og kronblader som driver med vinden rundt deg.
function adrift(count = 170) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0.42, 0.12, -0.1, 0, 0, 1, 0, 0, 1, -0.42, 0.12, -0.1, 0, 0, -1], 3));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => roll(i * 1.7 + 3)), 4));
  g.instanceCount = count;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, ...sky, uNoise: look.shared.uNoise }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 seed; uniform float uTime; varying vec3 vP, vC;
      void main() {
        const float W = 30.0;
        vec3 at = seed.xyz * W + uTime * vec3(0.9, -0.12 + 0.2 * (seed.w - 0.5), 0.45) * (0.7 + 0.6 * seed.w) + 0.7 * sin(uTime * vec3(0.5, 0.8, 0.6) + seed.wxy * 40.0);
        at = cameraPosition + mod(at - cameraPosition, W) - 0.5 * W;
        float d = distance(at, cameraPosition), size = (0.045 + 0.055 * seed.w) * smoothstep(0.5 * W, 0.38 * W, d) * smoothstep(0.3, 1.0, d);
        vec3 t = uTime * vec3(1.3, 0.9, 1.7) * (0.5 + seed.w) + seed.zxy * 30.0, c = cos(t), s = sin(t), p = position * size;
        p.yz = vec2(p.y * c.x - p.z * s.x, p.y * s.x + p.z * c.x); p.xz = vec2(p.x * c.y + p.z * s.y, p.z * c.y - p.x * s.y); p.xy = vec2(p.x * c.z - p.y * s.z, p.x * s.z + p.y * c.z);
        vP = at + p;
        vC = seed.x < 0.62 ? vec3(0.8, 0.32, 0.04) : seed.x < 0.82 ? vec3(0.62, 0.14, 0.05) : vec3(0.45, 0.48, 0.08);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vP, vC; uniform sampler2D uNoise;
      ${DUSTY}
      void main() {
        vec3 n = normalize(cross(dFdx(vP), dFdy(vP))), to = normalize(vP - cameraPosition);
        vec3 light = uSoft + uSunny * (0.25 + 0.5 * abs(dot(n, uWay)) + 0.8 * pow(max(dot(to, uWay), 0.0), 3.0)) + firesOn(vP, n);
        gl_FragColor = vec4(tone(vC * light), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// Sommerfuglene som satt i løvet, og som letter alle sammen når du stikker hodet opp. uStart er når det skjer.
function takeoff(count = 70) {
  const g = new THREE.InstancedBufferGeometry();
  const wing = [];
  for (const s of [-1, 1]) wing.push(0, 0, 0.05, s, 0, 0.09, s * 0.75, 0, 0, 0, 0, 0.05, s * 0.75, 0, 0, 0, 0, -0.03, 0, 0, -0.01, s * 0.7, 0, 0, s * 0.62, 0, -0.08);
  g.setAttribute('position', new THREE.Float32BufferAttribute(wing, 3));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => roll(i * 2.3 + 11)), 4));
  g.instanceCount = count;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uStart: { value: -99 }, uFrom: { value: new THREE.Vector3() } }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 seed; uniform float uTime, uStart; uniform vec3 uFrom; varying vec3 vP, vC; varying vec2 vW;
      void main() {
        float t = max(0.0, uTime - uStart - seed.w * 0.9), a = seed.x * 6.2832, turn = a + t * (0.5 + 0.7 * seed.y) * (seed.z > 0.5 ? 1.0 : -1.0);
        float r = 1.1 + 1.1 * seed.y + t * (0.7 + 0.9 * seed.z);
        vec3 c = uFrom + vec3(cos(turn) * r, -0.5 + 0.5 * seed.z + t * (0.42 + 0.5 * seed.y) + 0.14 * sin(t * 6.0 + seed.x * 30.0), sin(turn) * r);
        float yaw = -turn + (seed.z > 0.5 ? 0.0 : 3.1416), flap = 0.15 + abs(sin(uTime * (12.0 + 5.0 * seed.y) + seed.x * 60.0)) * 1.2;
        vec3 p = position * vec3(0.06, 1.0, 0.8);
        p.y = abs(p.x) * sin(flap); p.x *= cos(flap);
        p.xz = vec2(p.x * cos(yaw) + p.z * sin(yaw), p.z * cos(yaw) - p.x * sin(yaw));
        vP = c + p * 1.5 * smoothstep(0.0, 0.15, t) * smoothstep(9.0, 6.0, t); vW = position.xz;
        vC = seed.y < 0.62 ? vec3(0.05, 0.42, 0.95) : vec3(0.95, 0.5, 0.06);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vP, vC; varying vec2 vW;
      ${DUSTY}
      void main() {
        vec3 c = mix(vC, vec3(0.02), smoothstep(0.62, 0.8, abs(vW.x)) + smoothstep(0.1, 0.02, abs(vW.x)));
        gl_FragColor = vec4(tone(c * (uSoft * 1.7 + uSunny * 0.5)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

// Klokkespillet: rør av bambus som henger i en ring, og en stein som slår mot dem.
function chimes(group, mats) {
  const stand = new THREE.Group();
  const p = new Pile();
  for (const s of [-1, 1]) p.tube([s * 0.8, -0.2, 0], [s * 0.7, 2.35, 0], 0.06, [1, 0.88, 0.7], 10);
  p.tube([-1, 2.28, 0], [1, 2.28, 0], 0.065, [1.05, 0.9, 0.7], 10);
  stand.add(p.mesh(mats.bark));
  const pipes = [];
  const shine = look.prop('#e0a347', { glow: 0.12, light: [0.8, 0.66, 0.4], shine: 1.6 });
  for (let i = 0; i < 6; i++) {
    const q = new Pile();
    const long = 1.12 - i * 0.12;
    q.rod([0, 0, 0], [0, -0.26, 0], 0.007, [1.6, 1.4, 1], 4);
    q.tube([0, -0.26 - long, 0], [0, -0.26, 0], 0.042, [2.4, 1.75, 0.75], 12);
    for (const k of [0.1, 0.9]) q.rod([0, -0.26 - long * k, 0], [0, -0.29 - long * k, 0], 0.046, [1.2, 0.8, 0.35], 10);
    const mesh = q.mesh(shine);
    mesh.position.set((i - 2.5) * 0.2, 2.24, 0);
    stand.add(mesh);
    pipes.push(mesh);
  }
  stand.position.set(CHIME.x, DECKS[1][4], CHIME.z);
  stand.rotation.y = -0.75;
  group.add(stand);
  return pipes;
}

// Bunnen av hullet i løvet: lagunen langt der nede.
function deep() {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(30, 40).rotateX(-Math.PI / 2).translate(WELL.x + 4, 0, WELL.z + 4), new THREE.ShaderMaterial({
    uniforms: { ...air, ...sky, uNoise: look.shared.uNoise },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vP;
      ${DUSTY}
      void main() {
        float a = texture2D(uNoise, vP.xz * 0.043 + uTime * 0.006).r, b = texture2D(uNoise, vP.zx * 0.117 - uTime * 0.009).g;
        vec3 c = mix(vec3(0.02, 0.2, 0.24), vec3(0.05, 0.42, 0.42), a) * (uSoft * 1.6 + uSunny * 0.35) + (uSunny * 0.5 + uSoft) * 0.5 * smoothstep(0.075, 0.0, abs(a - b)) * smoothstep(0.35, 0.6, a);
        gl_FragColor = vec4(tone(c), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  return mesh;
}

// Kronene deles i kakestykker, så det som er bak deg, ikke tegnes.
const SLICES = 6;
function sliced(list, make) {
  const cut = Array.from({ length: SLICES }, () => []);
  for (const c of list) cut[Math.floor((Math.atan2(c.x - MIDDLE.x, c.z - MIDDLE.z) / (Math.PI * 2) + 0.5) * SLICES) % SLICES].push(c);
  return cut.filter((l) => l.length).map((l) => {
    const mesh = make(l);
    const box = new THREE.Box3();
    for (const c of l) box.expandByPoint(new THREE.Vector3(c.x, c.y, c.z));
    mesh.geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    mesh.geometry.boundingSphere.radius += 9;
    mesh.frustumCulled = true;
    return mesh;
  });
}

// Skyggen langt nede i løvet, så man aldri ser tvers gjennom skogen. Den har et hull der stupet er.
const HOLED = 8;
function gloom() {
  // Ringer ut fra hullet. Bunnen følger løvet nedover, så den alltid ligger skjult under kronene.
  const [position, index, AROUND, OUT] = [[], [], 48, 16];
  for (let k = 0; k <= OUT; k++) for (let i = 0; i <= AROUND; i++) {
    const r = HOLED * (125 / HOLED) ** (k / OUT);
    const a = ((i % AROUND) / AROUND) * Math.PI * 2;
    const [x, z] = [WELL.x + Math.sin(a) * r, WELL.z + Math.cos(a) * r];
    position.push(x, k ? Math.min(23.6, sea(x, z) - 6.5) : 23.6, z);
    if (k < OUT && i < AROUND) { const n = k * (AROUND + 1) + i; index.push(n, n + 1, n + AROUND + 2, n, n + AROUND + 2, n + AROUND + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  // Veggene i sjakten ned mot lagunen.
  const tube = new THREE.CylinderGeometry(HOLED, 17, 23.6, 28, 1, true).translate(WELL.x, 11.8, WELL.z);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...air, ...sky, uNoise: look.shared.uNoise }, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vP;
      ${DUSTY}
      ${HAZE}
      void main() {
        float a = texture2D(uNoise, vP.xz * 0.11 + vP.y * 0.05).r, b = texture2D(uNoise, vP.xz * 0.4 + vP.y * 0.17).g;
        vec3 c = mix(vec3(0.012, 0.03, 0.012), vec3(0.06, 0.12, 0.03), smoothstep(0.4, 0.7, a * 0.6 + b * 0.4)) * (uSoft + uSunny * 0.2);
        gl_FragColor = vec4(tone(hazed(c, vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const [m, n] = [new THREE.Mesh(g, mat), new THREE.Mesh(tube, mat)];
  m.add(n);
  return m;
}

// Lyktene langs hovedbrua. Svarer med hvor de lyser.
function lanterns(wood, bark) {
  const lit = [];
  for (const t of [0.14, 0.38, 0.62, 0.86]) for (const s of [-1, 1]) {
    const [x, y, z] = [56 + s * 1.02, MAIN.h0 + (MAIN.h1 - MAIN.h0) * t, MAIN.z0 + (MAIN.z1 - MAIN.z0) * t];
    bark.rod([x, y - 0.2, z], [x, y + 1.25, z], 0.05, [1.05, 0.9, 0.68], 7);
    wood.tube([x, y + 1.25, z], [x, y + 1.5, z], 0.075, [2.6, 1.7, 0.7], 8, 0.1);
    lit.push([x, y + 1.36, z]);
  }
  return lit;
}

// below er haugen med det som bare synes nedenfra. Alt annet ligger i group, som er skjult til du er oppe.
export async function buildTop(renderer, { mats, leaves, beasts }) {
  const [group, always, below] = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
  const [bark, wood, green] = [new Pile(), new Pile(), new Pile()];
  trunk(bark, TOWER.x, TOWER.z, TOWER.r, 24, DECKS[1][4] - 0.2, 77, { sides: 14, flare: 0 });
  for (const [n, d] of DECKS.entries()) deckOf(n, d, wood, bark, green);
  await breathe();
  fences(wood, bark, green);
  bridges(wood);
  await breathe();
  hangers(bark, green);
  camp(wood, bark, green);
  fallen(wood);
  await breathe();
  const hung = pavilion(wood, bark, green);
  const bulbs = cosy(wood, bark, green);
  await breathe();
  const list = forest();
  await breathe();
  // Lykter på dekkene og langs hovedbrua. De lyser når det mørkner.
  const posts = [...DECKS.flatMap(([x0, x1, z0, z1, h], n) => (n === 4 ? [] : n === 0 || n === 7 ? [[x0 + 0.5, h, z0 + 0.6, 0]] : [[x0 + 0.5, h, z1 - 0.6, 0], [x1 - 0.5, h, z0 + 0.6, 2]]))];
  const lit = posts.map(([x, y, z, d]) => {
    const p = new Pile();
    SHAPES.lykt(p);
    const a = (d * Math.PI) / 2;
    wood.add(p.geometry(), new THREE.Matrix4().makeRotationY(a).scale(new THREE.Vector3(1.25, 1.25, 1.25)).setPosition(x, y, z), [1, 1, 1]);
    return [x + Math.cos(a) * 0.375, y + 1.225, z - Math.sin(a) * 0.375];
  });
  lit.push(...lanterns(wood, bark));
  lit.push(...hung);
  const meshes = [bark.mesh(mats.bark), wood.mesh(mats.wood), green.mesh(mats.leaf)];
  await breathe();
  const step = stairs();
  const steps = [step.wood.mesh(mats.wood), step.green.mesh(mats.leaf)];
  for (const m of steps) m.geometry.computeBoundingSphere();
  always.add(...steps);
  const under = undersides();
  below.add(under.wood.mesh(mats.wood), under.green.mesh(mats.leaf));
  await breathe();
  const flies = fireflies(120, 30);
  flies.material.vertexShader = flies.material.vertexShader.replace('0.3 + 3.2 * seed.y * seed.y', '-3.0 + 7.5 * seed.y');
  const stars = heavens(MOON, 1800);
  const planets = wonders();
  await breathe();
  stars.renderOrder = planets.renderOrder - 1;
  const pollen = falling(140, { speed: 0.1, wide: 18, size: 0.022, tint: [1, 0.92, 0.7], alpha: 0.75, wind: [1.1, 0.3] });
  const spots = [...DECKS.map(([x0, , z0, z1, h], n) => [x0 + 0.8, h, z0 + (z1 - z0) * roll(n + 3)]), ...Array.from({ length: 30 }, (_, i) => { const a = i * 2.4; const r = 6 + 24 * roll(i * 3); const [x, z] = [56 + Math.sin(a) * r, 40 + Math.cos(a) * r]; return [x, Math.max(sea(x, z), 30) + 0.4, z]; })];
  const { x: px, z: pz } = PAVILION;
  for (let i = 0; i < 18; i++) { const a = i * 0.349; spots.push([px + Math.sin(a) * 8.6, 39.6 + 1.2 * roll(i), pz - Math.cos(a) * 7.4]); } // rundt paviljongen er det flest
  for (let i = 0; i < 6; i++) spots.push([56 + (i % 2 ? 2 : -2), 34.5 + i, 47 - i * 2.6]);
  const flutter = butterflies(spots, 4);
  const birds = new Parrots(beasts, DECKS.flatMap(([x0, x1, z0, z1, h], n) => (n === 4 ? [] : [[x0 + 0.12, h + 0.93, z0 + 0.12], [x1 - 0.12, h + 0.93, z1 - 0.12]])), 8);
  const sets = [[(c) => c.far < 26, 2], [(c) => c.far >= 26 && c.far < 78, 1]];
  for (const make of [
    () => [country(98)], () => [lake(), farFalls()], () => [wondersFar()], ...sets.map(([f, detail]) => () => sliced(list.filter(f), (l) => crowns(l, detail))), () => [crowns([...list.filter((c) => c.far >= 78), ...farCrowns(roll).map((c) => ({ ...c, x: c.x + SHIFT.x, y: c.y + SHIFT.y, z: c.z + SHIFT.z }))], 0), ...meshes],
    () => sliced(list.filter((c) => c.far < 78), (l) => fluff(l, leaves)), () => [birds.group, flutter, flock(), flies, pollen, adrift(), deep(), gloom(), heaven(), stars, planets, bulbs],
  ]) { group.add(...make()); await breathe(); }
  const rise = takeoff();
  group.add(rise);
  const pipes = chimes(group, mats);
  const shade = new Shade(renderer, [...meshes, ...steps].map((m) => ({ geometry: m.geometry, ...((m === meshes[2] || m === steps[1]) && { map: leaves }) })), new THREE.Vector3(MIDDLE.x, 33, MIDDLE.z), NOON, 62);
  const bits = new Bits([[0.16, 0.3, 0.05], [0.8, 0.3, 0.04], [0.7, 0.14, 0.05]], { count: 90, size: 0.065 });
  always.add(bits.mesh);
  group.visible = false;
  return {
    group, always, below, shade, bits, rise, lit, pipes, mats, shift: SHIFT, daily: [pollen, flutter, birds.group], nightly: [flies, stars], planets,
    update(delta, time, game) { if (birds.group.visible) birds.update(delta, game); flies.material.uniforms.uLow.value = game.low; },
    dispose() { shade.dispose(); },
  };
}

// Bare det man ser fra paviljongen mot bålet: de to dekkene, brua mellom dem og kronene rundt. Til minnet i toppminne.js, der resten av jungelen ikke er lastet.
export function buildBridge({ mats, leaves }) {
  const [bark, wood, green] = [new Pile(), new Pile(), new Pile()];
  const both = [1, 4];
  trunk(bark, TOWER.x, TOWER.z, TOWER.r, 24, DECKS[1][4] - 0.2, 77, { sides: 14, flare: 0 });
  for (const n of both) deckOf(n, DECKS[n], wood, bark, green);
  fences(wood, bark, green, both);
  bridges(wood, [MAIN]);
  camp(wood, bark, green);
  pavilion(wood, bark, green);
  const lit = lanterns(wood, bark);
  const list = forest();
  const group = new THREE.Group();
  group.add(bark.mesh(mats.bark), wood.mesh(mats.wood), green.mesh(mats.leaf), crowns(list.filter((c) => c.far < 20), 1), crowns(list.filter((c) => c.far >= 20), 0), fluff(list.filter((c) => c.far < 9 && c.z > 24), leaves), gloom(), heaven(), heavens(MOON, 700));
  return { group, lit };
}
