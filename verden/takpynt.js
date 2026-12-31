// Det som gjør takene bebodd: takpapp i baner, takvinduer med lys i, kasser med bananplanter, lyslenker, solstoler og lufterør. Rutene i alle husene er også her.
// Hvor husene og tingene står, er i takene.js.
import * as THREE from 'three';
import * as look from './flater.js';
import { rollB as roll } from './smaatt.js';
import { leaf } from './tretopp.js';
import { rounded } from './treklosser.js';

const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const turned = (y) => new THREE.Matrix4().makeRotationY(y);
const lathe = (points, sides = 28) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);
const [CREAM, DARK, RED, TEAL, EARTH] = [[1, 0.92, 0.78], [0.2, 0.2, 0.24], [0.85, 0.2, 0.13], [0.24, 0.52, 0.52], [0.2, 0.12, 0.08]];

// Ruter: de mørke speiler himmelen, og de lyse har gardiner, en lampe og noen ganger en ape inne. tint er { hvor lyst, et tall fra 0 til 1, 0 }.
export function panes(way) {
  return new THREE.ShaderMaterial({
    uniforms: { uWay: { value: new THREE.Vector3(...way).normalize() } }, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 tint; varying vec2 vUv; varying vec3 vP, vN, vTint; void main() { vUv = uv; vP = position; vN = normal; vTint = tint; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform vec3 uWay; varying vec2 vUv; varying vec3 vP, vN, vTint;
      void main() {
        vec3 to = normalize(vP - cameraPosition), r = reflect(to, normalize(vN));
        float far = distance(vP, cameraPosition), sun = max(dot(r, uWay), 0.0), seed = vTint.y;
        vec3 sky = mix(vec3(0.62, 0.26, 0.24), vec3(0.13, 0.13, 0.32), smoothstep(-0.05, 0.6, r.y)) + vec3(1.0, 0.45, 0.12) * pow(sun, 5.0) + vec3(2.0, 1.4, 0.7) * pow(sun, 60.0);
        float edge = pow(1.0 - abs(dot(to, normalize(vN))), 3.0);
        vec3 inside = vec3(0.05, 0.045, 0.08);
        if (vTint.x > 0.5) {
          vec2 q = vUv;
          vec3 warm = mix(vec3(1.0, 0.56, 0.2), vec3(1.0, 0.72, 0.38), fract(seed * 7.0));
          inside = warm * (0.42 + 0.62 * exp(-6.0 * distance(q, vec2(0.3 + 0.4 * fract(seed * 13.0), 0.86)))) * (0.75 + 0.25 * q.y);
          float open = 0.12 + 0.2 * fract(seed * 5.0), side = min(q.x, 1.0 - q.x);
          float cloth = smoothstep(open + 0.02, open, side + 0.03 * sin(q.y * 5.0));
          inside = mix(inside, mix(vec3(0.7, 0.24, 0.12), vec3(0.55, 0.42, 0.22), step(0.5, fract(seed * 3.0))) * (0.7 + 0.3 * sin(side * 90.0)), cloth);
          if (fract(seed * 17.0) > 0.8) { // hodet og ørene til en ape som ser ut
            vec2 h = (q - vec2(0.5, 0.36)) * vec2(1.0, 1.5);
            float ape = min(min(length(h) - 0.17, length(vec2(abs(h.x) - 0.2, h.y)) - 0.065), length((h + vec2(0.0, 0.46)) * vec2(0.8, 1.0)) - 0.26);
            inside = mix(inside, vec3(0.1, 0.045, 0.02), smoothstep(0.02, 0.0, ape) * (1.0 - cloth));
          }
        }
        vec3 c = inside + sky * (0.24 + 0.6 * edge) * (vTint.x > 0.5 ? 0.4 : 1.0);
        // Rammen og sprossen, så lenge de er brede nok til å synes.
        vec2 e = min(vUv, 1.0 - vUv) * vec2(1.24, 1.9);
        float bar = min(min(e.x, e.y), min(abs(vUv.x - 0.5) * 1.24, abs(vUv.y - 0.62) * 1.9) + 0.02), w = fwidth(bar);
        c = mix(c, vec3(0.5, 0.36, 0.32), smoothstep(0.055 + w, 0.055 - w, bar) * smoothstep(70.0, 30.0, far));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Baner av takpapp med skjøter, og lapper der det har lekket. shadows får skjøtene.
export function felt(pile, shadows, [x0, x1, z0, z1, h], tint, seed) {
  const many = Math.round((x1 - x0) / 1.7);
  const wide = (x1 - x0) / many;
  for (let k = 0; k < many; k++) {
    const x = x0 + k * wide;
    const c = tint.map((v) => v * (0.9 + 0.2 * roll(seed * 9 + k * 3.1)));
    const away = roll(seed + k) * 7;
    pile.quad([x, h, z1], [x + wide, h, z1], [x + wide, h, z0], [x, h, z0], c, [[0, z1], [wide, z1], [wide, z0], [0, z0]].map(([u, v]) => [(u + away) * 0.3, (v + away) * 0.3]));
    if (k) shadows.push({ at: [x, h, (z0 + z1) / 2], wide: [0.02, (z1 - z0) / 2 - 0.1], soft: 0.1, much: 0.5 });
    if (k && k % 2 === seed % 2) shadows.push({ at: [x - wide / 2, h, z0 + (z1 - z0) * (0.2 + 0.6 * roll(k * 3 + seed))], wide: [wide / 2, 0.012], soft: 0.08, much: 0.45 });
  }
  for (let k = 0; k < 3; k++) {
    const [w, d] = [0.5 + 0.5 * roll(seed * 3 + k), 0.4 + 0.5 * roll(seed * 5 + k)];
    const [x, z] = [x0 + 1.5 + (x1 - x0 - 3) * roll(seed * 7 + k * 2.3), z0 + 1.5 + (z1 - z0 - 3) * roll(seed * 11 + k * 4.1)];
    const c = tint.map((v) => v * (k % 2 ? 0.72 : 1.16));
    pile.box([x, h + 0.008, z], [w * 2, 0.016, d * 2], { tint: c, under: false, scale: 0.4, turn: turned(0.2 * (roll(k + seed) - 0.5)) });
    shadows.push({ at: [x, h, z], wide: [w, d], soft: 0.07, much: 0.55 });
  }
}

// En kasse av bord, med lister og en skrå list på hver side.
export function crate(pile, shadows, [x0, x1, z0, z1, h, thick], seed) {
  const [cx, cy, cz, w, d] = [(x0 + x1) / 2, h - thick / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  const tone = (k) => [0.64, 0.56, 0.48].map((v) => v * (0.85 + 0.3 * roll(seed * 5 + k * 1.7)));
  const box = (x, y, z, a, b, c, t, more) => pile.box([x, y, z], [a, b, c], { tint: t, scale: 0.55, ...more });
  box(cx, cy, cz, w - 0.14, thick - 0.05, d - 0.14, [0.3, 0.2, 0.14]);
  const rows = Math.max(3, Math.round(thick / 0.3));
  for (let r = 0; r < rows; r++) { const y = h - thick + ((r + 0.5) * thick) / rows; for (const s of [-1, 1]) { box(cx, y, cz + s * (d / 2 - 0.05), w - 0.02, thick / rows - 0.02, 0.06, tone(r + s)); box(cx + s * (w / 2 - 0.05), y, cz, 0.06, thick / rows - 0.02, d - 0.02, tone(r + s * 3)); } }
  const boards = Math.round(w / 0.32);
  for (let k = 0; k < boards; k++) box(x0 + ((k + 0.5) * w) / boards, h - 0.03, cz, w / boards - 0.02, 0.06, d, tone(k + 20));
  const list = [0.8, 0.7, 0.58];
  for (const s of [-1, 1]) {
    for (const y of [h - 0.13, h - thick + 0.08]) { box(cx, y, cz + s * d / 2, w + 0.06, 0.15, 0.05, list); box(cx + s * w / 2, y, cz, 0.05, 0.15, d + 0.06, list); }
    for (const t of [-1, 1]) { box(cx + t * (w / 2 - 0.06), cy, cz + s * d / 2, 0.15, thick - 0.24, 0.05, list); box(cx + s * w / 2, cy, cz + t * (d / 2 - 0.06), 0.05, thick - 0.24, 0.15, list); }
    const long = Math.hypot(w - 0.2, thick - 0.3);
    box(cx, cy, cz + s * (d / 2 - 0.005), long, 0.13, 0.04, list, { turn: new THREE.Matrix4().makeRotationZ(Math.atan2(thick - 0.3, w - 0.2) * s) });
  }
  shadows.push({ at: [cx, h - thick, cz], wide: [w / 2, d / 2], soft: 0.35, much: 0.65 });
}

// Et takvindu på en lav karm. Det lyser innenfra.
export function skylight({ gloss, glass }, shadows, [x0, x1, z0, z1, h, thick], seed) {
  const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  gloss.box([cx, h - thick / 2 - 0.03, cz], [w, thick, d], { tint: CREAM, under: false });
  for (const [x, z, a, b] of [[cx, z0 + 0.06, w + 0.1, 0.16], [cx, z1 - 0.06, w + 0.1, 0.16], [x0 + 0.06, cz, 0.16, d + 0.1], [x1 - 0.06, cz, 0.16, d + 0.1], [cx, cz, 0.08, d], [cx, cz, w, 0.08]]) gloss.add(rounded(a, 0.12, b, { round: 0.04, steps: 1 }), at(x, h - 0.05, z), TEAL);
  for (const [k, [a, b]] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].entries()) {
    const [x, z] = [cx + (a * w) / 4, cz + (b * d) / 4];
    glass.quad([x - w / 4, h - 0.02, z + d / 4], [x + w / 4, h - 0.02, z + d / 4], [x + w / 4, h - 0.02, z - d / 4], [x - w / 4, h - 0.02, z - d / 4], [1, 0.02 + 0.045 * roll(seed + k), 0], [[0.36, 0.7], [0.62, 0.7], [0.62, 0.92], [0.36, 0.92]]);
  }
  shadows.push({ at: [cx, h - thick, cz], wide: [w / 2, d / 2], soft: 0.4, much: 0.6 });
}

// Bananplantene i en kasse: foten og hvor høye de er. Banen gjør stammene faste.
export function stems([x0, x1, z0, z1], seed) {
  const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0], long = Math.max(w, d), plants = Math.round(long / 0.95);
  return Array.from({ length: plants }, (_, k) => {
    const s = ((k + 0.5) / plants - 0.5) * (long - 0.5), off = 0.2 * (roll(k + seed) - 0.5);
    return { x: w > d ? cx + s : cx + off, z: w > d ? cz + off : cz + s, high: k % 2 ? 0 : 0.75 + 0.5 * roll(seed * 3 + k) };
  });
}

// En plantekasse med jord, bananplanter og bregner.
export function bed({ wood, gloss, green }, shadows, [x0, x1, z0, z1, h, thick], seed) {
  const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  const [rows, low] = [2, h - thick];
  for (let r = 0; r < rows; r++) for (const s of [-1, 1]) {
    const t = [0.6, 0.42, 0.3].map((v) => v * (0.9 + 0.25 * roll(seed + r * 3 + s)));
    const y = low + ((r + 0.5) * thick) / rows;
    wood.box([cx, y, cz + s * (d / 2 - 0.05)], [w, thick / rows - 0.02, 0.1], { tint: t, scale: 0.5 });
    wood.box([cx + s * (w / 2 - 0.05), y, cz], [0.1, thick / rows - 0.02, d - 0.18], { tint: t, scale: 0.5 });
  }
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) wood.box([cx + a * (w / 2 - 0.03), h - thick / 2 + 0.03, cz + b * (d / 2 - 0.03)], [0.14, thick + 0.06, 0.14], { tint: [0.75, 0.55, 0.4], scale: 0.5 });
  gloss.box([cx, h - 0.09, cz], [w - 0.18, 0.08, d - 0.18], { tint: EARTH, under: false });
  shadows.push({ at: [cx, low, cz], wide: [w / 2, d / 2], soft: 0.4, much: 0.65 });
  for (const [k, { x, z, high }] of stems([x0, x1, z0, z1], seed).entries()) {
    if (high) gloss.tube([x, h - 0.1, z], [x + 0.05, h + high, z], 0.075, [0.42, 0.5, 0.22], 10, 0.05);
    const many = high ? 9 : 11;
    for (let i = 0; i < many; i++) {
      const a = (i / many) * 6.283 + roll(seed + k * 5 + i) * 0.7;
      const up = high ? 0.95 - 1.1 * (i % 3) * 0.4 : 0.55 + 0.6 * roll(i * 3 + k);
      const tone = 0.85 + 0.4 * roll(i * 7 + k + seed);
      leaf(green, high ? 'broad' : i % 5 ? 'fern' : 'flower', [x, h + (high || -0.08) - (high ? 0.08 * (i % 3) : 0), z], [Math.cos(a), up, Math.sin(a)], high ? 0.95 + 0.4 * roll(i + k) : 0.5 + 0.35 * roll(i * 5 + k), [0.95 * tone, 1.05 * tone, 0.7 * tone], (roll(i * 11 + k) - 0.5) * 0.8);
    }
  }
}

// En lenke med lyspærer mellom to punkter. Svarer med plassene til pærene.
export function bulbs(gloss, a, b, sag = 0.7, each = 0.85) {
  const long = Math.hypot(...a.map((v, i) => b[i] - v));
  const many = Math.round(long / each);
  const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  const spots = [];
  for (let k = 0; k < many * 2; k++) gloss.rod(p(k / many / 2), p((k + 1) / many / 2), 0.014, DARK, 4);
  for (let k = 0; k < many; k++) { const [x, y, z] = p((k + 0.5) / many); gloss.tube([x, y, z], [x, y - 0.1, z], 0.035, DARK, 8); spots.push([x, y - 0.17, z]); }
  return spots;
}

// Pærene i lenkene, og skinnet rundt dem.
export function shine(group, spots) {
  const one = lathe([[0, -0.085], [0.05, -0.07], [0.075, -0.02], [0.066, 0.03], [0.034, 0.08], [0, 0.085]], 12);
  const mesh = new THREE.InstancedMesh(one, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.15, 0.6), fog: false }), spots.length);
  const m = new THREE.Matrix4();
  spots.forEach((p, i) => mesh.setMatrixAt(i, m.makeTranslation(...p)));
  mesh.frustumCulled = false;
  group.add(mesh, look.billboards(spots.map((p) => ({ place: [...p, 0], size: [0.62, 0.62], tint: [0.8, 0.42, 0.14, 0] })), look.halo()));
}

// En solstol av tre og duk, og en parasoll.
export function lounger({ wood, gloss }, shadows, [x, y, z], turn, stripe = RED) {
  const m = at(x, y, z).multiply(turned(turn));
  const box = (px, py, pz, w, h, d, tilt = 0) => wood.add(rounded(w, h, d, { round: 0.02, steps: 1 }), m.clone().multiply(at(px, py, pz)).multiply(new THREE.Matrix4().makeRotationX(tilt)), [0.85, 0.62, 0.42], 0.5);
  for (const s of [-1, 1]) { box(s * 0.34, 0.3, 0.1, 0.06, 0.06, 1.1, 0.12); box(s * 0.34, 0.62, -0.62, 0.06, 0.06, 0.95, 0.95); box(s * 0.38, 0.2, 0.5, 0.06, 0.42, 0.06); box(s * 0.38, 0.17, -0.4, 0.06, 0.36, 0.06); box(s * 0.4, 0.52, -0.02, 0.09, 0.04, 0.7); box(s * 0.4, 0.4, 0.26, 0.05, 0.24, 0.05); }
  // Duken henger litt i bue, med striper.
  const curve = [[0.6, 0.25], [0.35, 0.24], [0.05, 0.2], [-0.25, 0.22], [-0.42, 0.42], [-0.62, 0.7], [-0.86, 1.0]];
  for (let i = 0; i < curve.length - 1; i++) for (let k = 0; k < 6; k++) {
    const [[z0, y0], [z1, y1]] = [curve[i], curve[i + 1]];
    const q = (a, b, c) => new THREE.Vector3(a, b, c).applyMatrix4(m).toArray();
    const [a, b] = [-0.32 + (k * 0.64) / 6, -0.32 + ((k + 1) * 0.64) / 6];
    gloss.quad(q(a, y0, z0), q(b, y0, z0), q(b, y1, z1), q(a, y1, z1), k % 2 ? stripe : CREAM);
    gloss.quad(q(b, y0 - 0.01, z0), q(a, y0 - 0.01, z0), q(a, y1 - 0.01, z1), q(b, y1 - 0.01, z1), k % 2 ? stripe : CREAM);
  }
  shadows.push({ at: [x, y, z], wide: [0.3, 0.55], soft: 0.4, much: 0.5, turn });
}
export function parasol({ gloss }, shadows, [x, y, z], stripe = RED) {
  gloss.add(lathe([[0, 0.16], [0.1, 0.16], [0.3, 0.1], [0.36, 0], [0, 0]]), at(x, y, z), DARK);
  gloss.tube([x, y, z], [x + 0.12, y + 2.5, z], 0.028, CREAM, 10);
  for (let k = 0; k < 10; k++) {
    const [a, b] = [(k / 10) * 6.283, ((k + 1) / 10) * 6.283];
    const p = (t, r, h) => [x + 0.12 + Math.cos(t) * r, y + h, z + Math.sin(t) * r];
    for (const [r0, h0, r1, h1] of [[1.4, 2.02, 0.75, 2.36], [0.75, 2.36, 0.02, 2.52], [1.4, 1.88, 1.4, 2.02]]) { gloss.quad(p(b, r0, h0), p(a, r0, h0), p(a, r1, h1), p(b, r1, h1), k % 2 ? stripe : CREAM); gloss.quad(p(a, r0, h0 - 0.01), p(b, r0, h0 - 0.01), p(b, r1, h1 - 0.01), p(a, r1, h1 - 0.01), (k % 2 ? stripe : CREAM).map((v) => v * 0.6)); }
  }
  shadows.push({ at: [x, y, z], wide: [0.3, 0.3], round: 1, soft: 0.3 });
}

// Et lufterør med en hatt som snurrer rundt, og en parabol.
export function vent({ gloss }, shadows, [x, y, z], size = 1) {
  gloss.add(lathe([[0.34, 0], [0.3, 0.06], [0.2, 0.12], [0.19, 0.55], [0.25, 0.6], [0.25, 0.64], [0, 0.64]], 22).scale(size, size, size), at(x, y, z), [0.62, 0.65, 0.68]);
  for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283; gloss.add(new THREE.SphereGeometry(0.3, 5, 8, 0, 0.36, 0.25, 2.3).scale(size, size * 0.95, size), at(x, y + 0.88 * size, z).multiply(turned(a)), k % 2 ? [0.82, 0.85, 0.88] : [0.55, 0.58, 0.62]); }
  gloss.add(new THREE.SphereGeometry(0.1 * size, 12, 8), at(x, y + 1.16 * size, z), [0.82, 0.85, 0.88]);
  shadows.push({ at: [x, y, z], wide: [0.3 * size, 0.3 * size], round: 1, soft: 0.25, much: 0.7 });
}
export function dish({ gloss }, shadows, [x, y, z], turn) {
  gloss.tube([x, y, z], [x, y + 0.9, z], 0.05, DARK, 12);
  const m = at(x, y + 1, z).multiply(turned(turn)).multiply(new THREE.Matrix4().makeRotationX(0.95));
  gloss.add(lathe([[0, 0], [0.3, 0.04], [0.58, 0.16], [0.7, 0.27], [0.72, 0.25], [0.6, 0.12], [0.3, 0], [0, -0.03]], 36), m, [0.9, 0.9, 0.9]);
  gloss.add(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), m.clone().multiply(at(0, 0.3, 0)), DARK);
  gloss.add(new THREE.SphereGeometry(0.07, 14, 10), m.clone().multiply(at(0, 0.62, 0)), RED);
  shadows.push({ at: [x, y, z], wide: [0.12, 0.12], round: 1, soft: 0.25, much: 0.7 });
}

// Et vanntårn med staver, bånd og et tak av bly. low er høyden på gulvet i tønna.
export function tank({ wood, gloss }, [x, low, z], r, high, seed) {
  const many = 26;
  for (let k = 0; k < many; k++) {
    const g = new THREE.CylinderGeometry(r, r * 0.97, high, 2, 1, true, (k / many) * 6.283 + 0.012, 6.283 / many - 0.024);
    wood.add(g, at(x, low + high / 2, z), [0.6, 0.4, 0.28].map((v) => v * (0.85 + 0.32 * roll(k * 3 + seed))), 0.4);
  }
  wood.add(new THREE.CylinderGeometry(r - 0.04, r - 0.05, high - 0.05, 26), at(x, low + high / 2, z), [0.2, 0.13, 0.09], 0.4);
  for (const t of [0.1, 0.34, 0.6, 0.9]) gloss.add(new THREE.TorusGeometry(r + 0.01, 0.035, 8, 40).rotateX(Math.PI / 2), at(x, low + high * t, z), DARK);
  for (let k = 0; k < 12; k++) { // taket er lagt i flak
    const g = new THREE.ConeGeometry(r + 0.24, 1.5, 3, 1, true, (k / 12) * 6.283, 6.283 / 12);
    gloss.add(g, at(x, low + high + 0.72, z), RED.map((v) => v * (k % 2 ? 0.86 : 1.05)));
  }
  gloss.add(new THREE.SphereGeometry(0.16, 16, 12), at(x, low + high + 1.5, z), CREAM);
}

// Et gulv eller tak av bord med små sprekker mellom, og en list langs kanten.
export function boards(pile, [x0, x1, z0, z1, h, thick], tint, seed) {
  const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  const many = Math.round(w / 0.36);
  pile.box([cx, h - thick / 2 - 0.03, cz], [w - 0.06, thick - 0.06, d - 0.06], { tint: tint.map((v) => v * 0.4), scale: 0.5 });
  for (let k = 0; k < many; k++) pile.box([x0 + ((k + 0.5) * w) / many, h - 0.04, cz], [w / many - 0.025, 0.08, d], { tint: tint.map((v) => v * (0.78 + 0.4 * roll(seed + k * 1.9))), scale: 0.5 });
  for (const s of [-1, 1]) { pile.box([cx, h - thick / 2 - 0.02, cz + s * (d / 2)], [w + 0.08, thick - 0.06, 0.07], { tint, scale: 0.5 }); pile.box([cx + s * (w / 2), h - thick / 2 - 0.02, cz], [0.07, thick - 0.06, d + 0.08], { tint, scale: 0.5 }); }
}
