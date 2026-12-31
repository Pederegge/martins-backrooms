// Tingene du får for kurvene dere fyller sammen, se felleskurv.js og crew i varer.js. Alle handler om å være flere.
// Hattene har null midt oppå hodet, det på skulderen mellom føttene, og brillene er målt ut fra øynene, som i historieting.js. Alt er i meter, y er opp og z er fram.
import * as THREE from 'three';
import { paint } from './formfarge.js';
import { ball, flat, lathe, look, mix, soft, taper, tube } from './historieting.js';
import { rollB as roll } from './smaatt.js';

// En banan, og en klase er tre av dem.
const banana = (at, turn, tilt, size = 1) => soft(taper([[-0.062, 0.024, 0], [-0.036, -0.004, 0], [0, -0.014, 0], [0.036, -0.004, 0], [0.066, 0.03, 0]], (t) => 0.0175 * Math.sin(Math.PI * (0.1 + 0.8 * t)) ** 0.7, 18, 8).scale(size, size, size).rotateZ(tilt).rotateY(turn).translate(...at), '#d99a14', '#ffe25a', (x, y) => 0.55 + (y - at[1]) * 14);

// Et blad som er brettet litt på midten, med spissen mot y.
function leaf(long, wide, bend = 0.25) {
  const g = new THREE.SphereGeometry(1, 8, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const slim = Math.max(0, 1 - Math.max(0, y) ** 2.2 * 0.75);
    p.setXYZ(i, x * wide * slim, (y + 1) * long / 2, z * 0.0035 + Math.abs(x) * wide * slim * bend);
  }
  g.computeVertexNormals();
  return g;
}

// Hodet til en av vennene, skåret i tre og malt. De er kjent igjen på fargen, håret og ørene.
function carved(y, size, { fur, dark, face, hair, brow, nose = '#5a2f24', shut = false, wide = 1 }) {
  const parts = [];
  const put = (g) => g.scale(size, size, size).translate(0, y, 0);
  const grain = (a, b) => (x, py, z) => 0.62 + 0.3 * Math.sin((py - y) * 210 / size + 4 * Math.sin(Math.atan2(x, z) * 2)) * Math.sin(x * 60 + z * 40) + (py - y) * 2.6 / size;
  // En rund kloss, litt flatere foran, med ringer etter kniven oppe og nede.
  parts.push(soft(put(lathe([[0, -0.077], [0.088 * wide, -0.077], [0.103 * wide, -0.068], [0.112 * wide, -0.03], [0.114 * wide, 0.01], [0.107 * wide, 0.05], [0.092 * wide, 0.071], [0, 0.077]], 36)), dark, fur, grain()));
  parts.push(paint(put(new THREE.TorusGeometry(0.099 * wide, 0.008, 7, 36).rotateX(Math.PI / 2).translate(0, -0.069, 0)), '#6b431f', 0.05));
  // Ansiktet er en lys plate på forsiden.
  parts.push(soft(put(ball(0.076, [0, -0.012, 0.074 * wide], [1.1, 0.78, 0.76], 22)), mix(face, '#7a4a2c', 0.3), face, (x, py) => 0.7 + (py - y) * 5 / size));
  for (const s of [-1, 1]) {
    parts.push(soft(put(ball(0.033, [s * 0.121 * wide, 0.004, 0], [0.62, 1, 1], 18)), dark, fur, () => 0.7), paint(put(ball(0.024, [s * 0.133 * wide, 0.003, 0.012], [0.6, 1, 1], 14)), mix(face, '#d8806a', 0.35), 0));
    const [ex, ey, ez] = [s * 0.034, 0.008, 0.074 * wide + 0.051];
    if (shut) parts.push(paint(put(tube([[ex - 0.014, ey + 0.002, ez + 0.001], [ex, ey + 0.012, ez + 0.004], [ex + 0.014, ey + 0.002, ez + 0.001]], 0.0042, 8, 6)), '#20121a', 0));
    else parts.push(...look(ex, ey, ez, 0.0165).map(put));
    parts.push(paint(put(new THREE.CapsuleGeometry(0.0042, 0.021, 3, 7).rotateZ(Math.PI / 2 + s * brow).translate(ex, ey + 0.031, ez - 0.003)), hair ?? dark, 0));
  }
  parts.push(paint(put(ball(0.0105, [0, -0.018, 0.074 * wide + 0.06], [1.25, 0.8, 0.8], 12)), nose, 0));
  parts.push(paint(put(tube([[-0.027, -0.036, 0.074 * wide + 0.049], [0, -0.047, 0.074 * wide + 0.05], [0.027, -0.036, 0.074 * wide + 0.049]], 0.0036, 10, 6)), '#6b1f24', 0));
  return parts;
}

const HATS = {
  // Den første: selve kurven, full av frukt.
  fruktkurv: () => {
    const parts = [];
    // Flettingen: buede strå som går over og under stolpene.
    for (let row = 0; row < 5; row++) {
      const y = 0.034 + row * 0.0162;
      const r = 0.128 + 0.046 * (row / 4) ** 0.8;
      const ring = Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * 2 * Math.PI; const k = r + 0.0062 * Math.sin(a * 10 + row * Math.PI); return [Math.sin(a) * k, y, Math.cos(a) * k]; });
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring.map((p) => new THREE.Vector3(...p)), true), 60, 0.0096, 5, true);
      parts.push(soft(g, '#7d4a1c', '#e2a95a', (x, py, z) => 0.35 + (Math.hypot(x, z) - r) * 48 + (py - y) * 34));
    }
    parts.push(paint(new THREE.CylinderGeometry(0.13, 0.122, 0.014, 28).translate(0, 0.022, 0), '#6b3f18', 0.05));
    parts.push(paint(new THREE.CylinderGeometry(0.166, 0.14, 0.01, 24).translate(0, 0.095, 0), '#3f2512', 0.05));
    // Kanten er tvinnet av to strå.
    for (const s of [0, Math.PI]) parts.push(soft(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * 2 * Math.PI; return new THREE.Vector3(Math.sin(a) * (0.178 + 0.006 * Math.cos(a * 12 + s)), 0.114 + 0.006 * Math.sin(a * 12 + s), Math.cos(a) * (0.178 + 0.006 * Math.cos(a * 12 + s))); }), true), 72, 0.0078, 5, true), '#8a5220', '#f0c27a', (x, y) => (y - 0.1) / 0.026));
    // Frukten.
    const fruit = (r, at, squash, from, to) => { parts.push(soft(ball(r, at, squash, r < 0.02 ? 9 : 16), from, to, (x, y, z) => 0.5 + ((y - at[1]) * 0.8 + (z - at[2]) * 0.45) / r)); };
    const stalk = ([x, y, z]) => parts.push(paint(tube([[x, y, z], [x + 0.004, y + 0.012, z], [x + 0.01, y + 0.021, z]], 0.0032, 5, 5), '#5a3a1c', 0));
    fruit(0.054, [-0.082, 0.142, 0.076], [1, 0.93, 1], '#8f0f1c', '#ff4a3a'); stalk([-0.082, 0.187, 0.076]);
    fruit(0.052, [0.028, 0.136, 0.11], [1, 0.96, 1], '#c4560a', '#ffab2e');
    fruit(0.049, [-0.11, 0.138, -0.036], [1, 0.95, 1], '#4d8f1c', '#b9e04a'); stalk([-0.11, 0.18, -0.036]);
    fruit(0.052, [0.02, 0.136, -0.108], [1, 0.93, 1], '#8f0f1c', '#ff5a3a');
    // Druene henger over kanten.
    for (let i = 0; i < 13; i++) { const [row, k] = [Math.floor(i / 4), i % 4]; const spread = 0.03 - row * 0.0065; const a = k * 1.57 + row * 0.8; const at = [0.122 + spread * Math.cos(a), 0.15 - row * 0.021, 0.098 + spread * Math.sin(a) + row * 0.004]; fruit(0.0165, at, [1, 1, 1], '#43156b', '#b06ae0'); parts.push(paint(ball(0.0034, [at[0] + 0.005, at[1] + 0.007, at[2] + 0.0135], [1, 1, 0.5], 5), '#f2e2ff', 0)); }
    parts.push(soft(leaf(0.05, 0.026).rotateX(-0.9).rotateY(0.5).translate(0.122, 0.166, 0.088), '#2f7a2c', '#8fd04a', (x, y, z) => (z - 0.08) * 20));
    for (const [turn, tilt, x] of [[1.05, 0.1, 0.108], [1.25, 0.06, 0.088], [0.85, 0.16, 0.124]]) parts.push(banana([x, 0.155 + 0.014 * roll(x * 90), -0.028], turn, tilt, 1.35));
    // Ananasen midt i.
    const [px, py] = [-0.012, 0.186];
    const skin = ball(0.054, [0, 0, 0], [1, 1.3, 1], 28);
    parts.push(paint(skin.translate(px, py, 0), (x, y, z) => { const a = Math.atan2(x - px, z) * 4.5; const [u, v] = [Math.abs(Math.sin(a + y * 62)), Math.abs(Math.sin(a - y * 62))]; return Math.min(u, v) < 0.26 ? '#8a4a10' : Math.min(u, v) > 0.72 ? '#ffd65a' : '#eda022'; }, 0));
    for (let ring = 0; ring < 4; ring++) for (let i = 0; i < 6; i++) {
      const long = 0.066 + ring * 0.014;
      parts.push(soft(leaf(long, 0.0115, 0.5).rotateX(1.02 - ring * 0.29).rotateY(i * 1.047 + ring * 0.52).translate(px, py + 0.06, 0), '#1f6a30', '#9adb58', (x, y) => (y - py - 0.06) / 0.09));
    }
    return parts;
  },
  // Den siste: Bo, Kiki og Pip oppå hverandre, skåret i tre.
  trehoder: () => {
    const parts = [
      ...carved(0.08, 1.12, { fur: '#6b4a96', dark: '#33204f', face: '#b58fae', hair: '#241436', brow: 0.32, nose: '#2a1424', wide: 1.12 }),
      ...carved(0.241, 0.98, { fur: '#ff94b4', dark: '#c24a78', face: '#fbe3d2', hair: '#a83264', brow: -0.12, shut: true }),
      ...carved(0.384, 0.86, { fur: '#f0dca6', dark: '#b8914e', face: '#fdeedb', hair: '#6a3a1c', brow: -0.3 }),
    ];
    // Ferskenblomst hos Kiki, strå i munnen hos Bo og lue av hår på Pip.
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * Math.PI; parts.push(soft(ball(0.014, [0.088 + 0.0165 * Math.cos(a), 0.288 + 0.0165 * Math.sin(a), 0.066], [1, 1, 0.5], 12), '#ffb21e', '#fff2a0', () => 0.8)); }
    parts.push(paint(ball(0.0105, [0.088, 0.288, 0.073], [1, 1, 0.7], 10), '#e2571e', 0));
    parts.push(paint(tube([[0.03, 0.032, 0.125], [0.062, 0.026, 0.15], [0.094, 0.034, 0.166]], 0.0034, 8, 6), '#9ccf4a', 0), soft(leaf(0.034, 0.014).rotateZ(-1.2).translate(0.09, 0.032, 0.165), '#4f8f2c', '#b9e46a', () => 0.7));
    parts.push(soft(new THREE.SphereGeometry(0.1, 30, 10, 0, 2 * Math.PI, 0, 1.15).scale(0.98, 0.62, 0.98).translate(0, 0.398, -0.003), '#4a2410', '#9a5a2c', (x, y) => (y - 0.42) / 0.045 + 0.25 * Math.sin(Math.atan2(x, 0.02) * 9)));
    for (let i = 0; i < 5; i++) parts.push(soft(new THREE.ConeGeometry(0.011, 0.045, 6).rotateX(0.35 - i * 0.18).rotateZ((i - 2) * 0.2).translate((i - 2) * 0.017, 0.47, 0.004), '#5a2e14', '#a8683a', (x, y) => (y - 0.45) / 0.04));
    return parts.map((g) => g.scale(0.86, 0.82, 0.86));
  },
};
const LIFTS = { fruktkurv: -0.004, trehoder: 0.006 };

const THINGS = {
  // To små dvergpapegøyer som sitter inntil hverandre på en kvist.
  toFugler: () => {
    const parts = [soft(taper([[-0.1, 0.012, 0.006], [-0.04, 0.004, 0], [0.04, 0.006, 0], [0.1, 0.014, -0.004]], (t) => 0.0105 - 0.003 * t, 22, 8), '#5a3416', '#b07c42', (x, y) => 0.4 + (y - 0.006) * 60 + 0.2 * Math.sin(x * 160))];
    parts.push(soft(leaf(0.046, 0.021).rotateZ(-0.5).translate(0.088, 0.016, 0), '#3a8a34', '#a6df5c', (x) => (x - 0.1) * 24), soft(leaf(0.036, 0.017).rotateZ(0.7).translate(-0.09, 0.014, 0.004), '#3a8a34', '#8fcf4c', (x) => (-0.09 - x) * 26));
    for (const [s, back, breast, cheek, wing] of [[-1, '#2f9c46', '#9be04e', '#ff7a4a', '#1f6f8f'], [1, '#2a7fd0', '#a6e8ff', '#ffd23f', '#5a3fc0']]) {
      const lean = (g) => g.rotateZ(s * 0.1).rotateY(s * 0.12).translate(s * 0.052, 0.012, 0);
      const on = (g) => parts.push(lean(g));
      on(soft(ball(0.043, [0, 0.05, -0.002], [0.94, 1.18, 1], 26), back, breast, (x, y, z) => 0.5 + z * 26));
      on(soft(ball(0.0385, [0, 0.112, 0.008], [1, 0.95, 1], 26), back, breast, (x, y, z) => 0.15 + (z - 0.02) * 12 - (y - 0.11) * 8));
      for (const t of [-1, 1]) {
        on(soft(ball(0.034, [t * 0.036, 0.05, -0.012], [0.34, 1.12, 0.86], 18), wing, back, (x, y) => (y - 0.02) / 0.06));
        for (let i = 0; i < 3; i++) on(paint(ball(0.0135, [t * (0.0405 - i * 0.002), 0.038 - i * 0.012, -0.018 - i * 0.008], [0.35, 1.25, 0.8], 10), i % 2 ? wing : mix(wing, '#10203a', 0.35), 0));
        on(paint(ball(0.0135, [t * 0.0225, 0.101, 0.0345], [1, 0.85, 0.6], 14), cheek, 0));
        on(paint(ball(0.0145, [t * 0.0165, 0.12, 0.0345], [0.92, 1, 0.6], 14), '#fffdf2', 0));
        for (const g of look(t * 0.0158, 0.12, 0.0405, 0.0088)) on(g);
        on(paint(tube([[t * 0.012, 0.006, 0.01], [t * 0.014, -0.002, 0.018], [t * 0.014, -0.012, 0.012]], 0.0042, 6, 5), '#e08a5a', 0));
      }
      // Nebbet er krumt, og halen lang og smal.
      on(soft(taper([[0, 0.112, 0.042], [0, 0.109, 0.056], [0, 0.098, 0.0585]], (t) => 0.0108 * (1 - t) ** 0.7 + 0.0014, 10, 10), '#b8321e', '#ff8a4a', (x, y) => (y - 0.098) / 0.016));
      for (let i = -1; i <= 1; i++) on(soft(ball(0.034, [0, 0, 0], [0.2, 1, 0.1], 12).rotateX(0.5).rotateY(i * 0.3).translate(i * 0.007, -0.008, -0.042), i ? back : wing, i ? breast : back, (x, y) => (y + 0.03) / 0.06));
      for (let i = 0; i < 3; i++) on(soft(taper([[0, 0.145, 0.004 - i * 0.008], [0, 0.163 - i * 0.004, -0.004 - i * 0.012], [0, 0.166 - i * 0.008, -0.018 - i * 0.012]], (t) => 0.0052 * (1 - t) + 0.0012, 8, 6), back, cheek, (x, y) => (y - 0.143) / 0.02));
    }
    return parts.map((g) => g.scale(0.88, 0.88, 0.88).translate(-0.034, 0.004, 0));
  },
  // Bladbrillene: tynne ringer av gull med blader hele veien rundt.
  bladbriller: (e) => {
    const parts = [];
    for (const s of [-1, 1]) {
      const [mx, my] = [s * (e.x + 0.003), e.y - 0.002];
      const lay = (g) => parts.push(g);
      for (const [layer, many, long, wide, tones] of [[0, 12, 0.088, 0.034, ['#1f6a34', '#5fb04a']], [1, 11, 0.066, 0.028, ['#3f8f2c', '#b6e25a']]]) for (let i = 0; i < many; i++) {
        const a = (i / many) * 2 * Math.PI + layer * 0.3;
        if (Math.cos(a) * s < -0.5) continue; // ikke over nesen
        const up = Math.max(0, Math.sin(a)) * 0.35 + Math.max(0, Math.cos(a) * s) * 0.45;
        const [cx, cy] = [Math.cos(a), Math.sin(a)];
        const g = leaf(long * (0.72 + up) * (cy < -0.4 ? 0.7 : 1), wide, 0.3).rotateX(-0.42 - 0.12 * layer).rotateZ(a - Math.PI / 2 + s * 0.12 * roll(i * 3.3 + layer)).translate(mx + cx * 0.05, my + cy * 0.053, e.z + 0.004 + layer * 0.007 - 0.16 * Math.max(0, cx * s) ** 2 * 0.2);
        lay(soft(g, ...tones, (x, y) => 0.15 + Math.hypot(x - mx, y - my) * 8 - 0.4 + 0.12 * Math.sin(x * 300 + y * 200)));
      }
      lay(soft(new THREE.TorusGeometry(0.0565, 0.0044, 7, 32).scale(1, 1.05, 1).translate(mx, my, e.z + 0.02), '#a8660e', '#ffe08a', (x, y, z) => 0.4 + (y - my) * 5 + (z - e.z - 0.02) * 30));
      for (let i = 0; i < 3; i++) lay(paint(ball(0.0062, [mx + s * (0.03 + i * 0.021), my + 0.068 - i * 0.021, e.z + 0.03], [1, 1, 1], 9), ['#ff5a4a', '#ffd23f', '#ff5a4a'][i], 0));
      lay(paint(tube([[mx + s * 0.066, my + 0.01, e.z + 0.008], [s * 0.19, e.y + 0.02, e.z - 0.07], [s * 0.214, e.y + 0.016, e.z - 0.19]], 0.006), '#6b431f', 0));
    }
    // En liten blomst midt i panna holder den sammen.
    const mid = [0, e.y + 0.062, e.z + 0.026];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * Math.PI; parts.push(soft(ball(0.0125, [mid[0] + 0.0165 * Math.cos(a), mid[1] + 0.0165 * Math.sin(a), mid[2]], [1, 1, 0.45], 12), '#ff7ab0', '#fff0f6', (x, y) => Math.hypot(x, y - mid[1]) * 34)); }
    parts.push(paint(ball(0.0098, [mid[0], mid[1], mid[2] + 0.005], [1, 1, 0.6], 12), '#ffc62e', 0));
    parts.push(soft(tube([[-0.024, e.y + 0.03, e.z + 0.022], [0, e.y + 0.042, e.z + 0.028], [0.024, e.y + 0.03, e.z + 0.022]], 0.0075, 10, 7), '#a8660e', '#ffe08a', (x, y) => (y - e.y - 0.028) * 50));
    return parts;
  },
};

export const CREW_FIXED = ['toFugler']; // den på skulderen er lik på alle apene
const bare = (g) => { g.deleteAttribute('uv'); return g; };
export const CREW_SHAPES = {
  ...Object.fromEntries(Object.entries(HATS).map(([name, make]) => [name, (e) => make().map((g) => bare(g).rotateX(-0.08).translate(0, e.y + 0.185 + LIFTS[name], e.z - 0.19))])),
  ...Object.fromEntries(Object.entries(THINGS).map(([name, make]) => [name, (e) => make(e).map(bare)])),
};
