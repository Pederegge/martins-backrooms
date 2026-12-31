// Hattene fra skattekistene i bonusverdenene, én for hver verden, se kiste.js. De kan ikke kjøpes.
// Null er midt oppå hodet, y er opp og z er fram, i meter. pynt-paa.js setter dem på hodet.
import * as THREE from 'three';
import { paint } from './formfarge.js';
import { rollB as roll } from './smaatt.js';

const ball = (r, [x, y, z], [a, b, c] = [1, 1, 1], n = 18) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(a, b, c).translate(x, y, z);
const tube = (points, r, n = 8, around = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n, r, around);
const eyes = (x, y, z, r) => [-1, 1].flatMap((s) => [paint(ball(r, [s * x, y, z], [1, 1, 1], 10), '#14101c', 0), paint(ball(r * 0.4, [s * x + r * 0.2, y + r * 0.4, z + r * 0.75], [1, 1, 1], 8), '#ffffff', 0)]);

// En kloss med runde kanter. w er hvor stor den er.
function block(w, round = 0.018) {
  const h = w / 2 - round;
  const s = new THREE.Shape();
  s.moveTo(-h, -h - round);
  s.lineTo(h, -h - round); s.quadraticCurveTo(h + round, -h - round, h + round, -h);
  s.lineTo(h + round, h); s.quadraticCurveTo(h + round, h + round, h, h + round);
  s.lineTo(-h, h + round); s.quadraticCurveTo(-h - round, h + round, -h - round, h);
  s.lineTo(-h - round, -h); s.quadraticCurveTo(-h - round, -h - round, -h, -h - round);
  return new THREE.ExtrudeGeometry(s, { depth: w - 2 * round, bevelEnabled: true, bevelSize: 0, bevelThickness: round, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, -h);
}

function star(r, deep) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const k = i % 2 ? r * 0.46 : r; s[i ? 'lineTo' : 'moveTo'](k * Math.sin((i * Math.PI) / 5), k * Math.cos((i * Math.PI) / 5)); }
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false });
}

const HATS = {
  // Et reir med en papegøye som har flyttet inn.
  redehatt: () => {
    const parts = [];
    for (let i = 0; i < 54; i++) {
      const [a, r, y] = [i * 2.4, 0.135 + 0.035 * roll(i * 3.1), 0.005 + 0.075 * roll(i * 1.7)];
      const long = 0.5 + 0.5 * roll(i * 5.3);
      const at = (t) => [Math.cos(a + (t - 0.5) * long * 1.5) * (r + 0.028 * Math.abs(t - 0.5) * 2), y + 0.05 * (t - 0.5) * (i % 2 ? 1 : -1), Math.sin(a + (t - 0.5) * long * 1.5) * (r + 0.028 * Math.abs(t - 0.5) * 2)];
      parts.push(paint(tube([at(0), at(0.5), at(1)], 0.0095, 5, 5), ['#8a5a2c', '#b27a3c', '#6e451f', '#c99a55'][i % 4], 0));
    }
    parts.push(paint(ball(0.142, [0, 0.03, 0], [1, 0.34, 1]), '#5e3a1a', 0));
    parts.push(paint(ball(0.036, [0.088, 0.085, 0.05], [1, 1.25, 1]), '#bfe6ea', 0), paint(ball(0.036, [0.095, 0.083, -0.025], [1, 1.25, 1]), '#d9f0e2', 0));
    // Papegøya: rød, med blå vinger og grønn hale.
    const x = -0.025;
    parts.push(paint(ball(0.07, [x, 0.13, -0.005], [0.92, 1.2, 0.95]), (px, py, pz) => (pz > 0.035 && py < 0.16 ? '#ffd24a' : '#e8352c'), 0));
    parts.push(paint(ball(0.058, [x, 0.232, 0.012]), '#e8352c', 0));
    for (const s of [-1, 1]) {
      parts.push(paint(ball(0.052, [x + s * 0.064, 0.135, -0.022], [0.35, 1.15, 0.9]).rotateX(0), (px, py) => (py < 0.115 ? '#1f57c8' : '#ffc233'), 0));
      parts.push(paint(ball(0.024, [x + s * 0.03, 0.238, 0.05], [1, 1.1, 0.5]), '#fff4e2', 0));
    }
    parts.push(...eyes(0.031, 0.242, 0.062, 0.0125).map((g) => g.translate(x, 0, 0)));
    parts.push(paint(new THREE.ConeGeometry(0.021, 0.052, 10).rotateX(2.0).translate(x, 0.217, 0.078), '#2a2320', 0));
    for (let i = 0; i < 3; i++) {
      parts.push(paint(ball(0.05, [0, 0, 0], [0.32, 1.5, 0.14], 10).rotateX(-2.0).rotateY((i - 1) * 0.35).translate(x + (i - 1) * 0.024, 0.09, -0.115), ['#2fa84a', '#1f57c8', '#2fa84a'][i], 0));
      parts.push(paint(ball(0.02, [0, 0, 0], [0.4, 1.7, 0.4], 8).rotateX(-0.5 - 0.35 * i).translate(x, 0.297 - 0.012 * i, 0.012 - 0.024 * i), ['#ffc233', '#e8352c', '#1f57c8'][i], 0));
    }
    return parts;
  },
  // Tre malte treklosser oppå hverandre, litt skjevt.
  klosshatt: () => {
    const parts = [];
    const put = (g, y, turn, x = 0, lean = 0) => g.rotateZ(lean).rotateY(turn).translate(x, y, 0);
    parts.push(put(paint(block(0.215), '#e2483a', 0.05), 0.095, 0.22));
    parts.push(put(paint(star(0.066, 0.008).translate(0, 0, 0.1055), '#ffe08a', 0), 0.095, 0.22));
    parts.push(put(paint(block(0.165), '#3f86d8', 0.05), 0.285, -0.32, 0.016, 0.04));
    parts.push(put(paint(new THREE.CylinderGeometry(0.048, 0.048, 0.008, 24).rotateX(Math.PI / 2).translate(0, 0, 0.084), '#fff3cf', 0), 0.285, -0.32, 0.016, 0.04));
    parts.push(put(paint(new THREE.ConeGeometry(0.112, 0.14, 4).rotateY(Math.PI / 4), '#ffc12e', 0.05), 0.436, 0.5, 0.008, 0.07));
    parts.push(put(paint(ball(0.026, [0, 0.074, 0]), '#43a85a', 0), 0.436, 0.5, 0.008, 0.07));
    return parts;
  },
  // En jernhjelm med lava i sprekkene, og en skorstein som koker over.
  smeltehjelm: () => {
    const crack = (x, y, z) => {
      const a = Math.atan2(x, z);
      const line = Math.abs(Math.sin(a * 2.5 + 1.6 * Math.sin(y * 34 + a * 2)));
      return line < 0.13 && y > 0.035 ? '#ffd23c' : line < 0.27 && y > 0.03 ? '#ff6a14' : y < 0.028 ? '#5b5560' : '#3a3640';
    };
    const parts = [paint(new THREE.SphereGeometry(0.185, 72, 26, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.86, 1.02).translate(0, -0.028, 0), crack, 0)];
    parts.push(paint(new THREE.CylinderGeometry(0.236, 0.244, 0.022, 44).scale(1, 1, 1.05).translate(0, -0.024, 0.006), '#5b5560', 0));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * Math.PI; parts.push(paint(ball(0.014, [0.212 * Math.sin(a), -0.01, 0.006 + 0.222 * Math.cos(a)], [1, 0.8, 1], 10), '#a9a2ad', 0)); }
    parts.push(paint(new THREE.CylinderGeometry(0.05, 0.058, 0.13, 24).translate(0, 0.175, 0), '#4a4550', 0), paint(new THREE.CylinderGeometry(0.063, 0.063, 0.024, 24).translate(0, 0.238, 0), '#6d6672', 0));
    parts.push(paint(ball(0.054, [0, 0.25, 0], [1, 0.55, 1]), '#ffb31f', 0));
    for (const [a, long] of [[0.3, 0.13], [2.2, 0.075], [4.3, 0.1]]) {
      const [s, c] = [Math.sin(a), Math.cos(a)];
      parts.push(paint(tube([[s * 0.04, 0.262, c * 0.04], [s * 0.068, 0.246, c * 0.068], [s * 0.069, 0.246 - long * 0.6, c * 0.069], [s * 0.073, 0.246 - long, c * 0.073]], 0.016, 10, 8), (x, y) => (y < 0.246 - long * 0.5 ? '#ff5a12' : '#ff8c1a'), 0), paint(ball(0.0215, [s * 0.074, 0.244 - long, c * 0.074], [1, 1.2, 1], 12), '#ff5a12', 0));
    }
    parts.push(paint(ball(0.017, [0.03, 0.318, 0.01], [1, 1, 1], 10), '#ffd23c', 0), paint(ball(0.011, [-0.028, 0.345, 0], [1, 1, 1], 10), '#ff8c1a', 0));
    return parts;
  },
  // En høy kokkehatt, med et speilegg på.
  kokkehatt: () => {
    const fold = (x, y, z) => (Math.sin(Math.atan2(x, z) * 22) > 0.75 ? '#dfe3ea' : '#fbfbf7');
    const parts = [paint(new THREE.CylinderGeometry(0.168, 0.158, 0.17, 88, 1).translate(0, 0.06, 0), fold, 0)];
    parts.push(paint(new THREE.TorusGeometry(0.165, 0.011, 8, 48).rotateX(Math.PI / 2).translate(0, -0.018, 0), '#e2483a', 0));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 2 * Math.PI;
      parts.push(paint(ball(0.088, [0.13 * Math.sin(a), 0.2 + 0.012 * Math.sin(i * 2.6), 0.13 * Math.cos(a)], [1, 0.95, 1], 18), '#fbfbf7', 0.03));
    }
    parts.push(paint(ball(0.15, [0, 0.235, 0], [1, 0.62, 1], 22), '#fbfbf7', 0.03));
    // Egget sitter foran på båndet.
    const white = new THREE.SphereGeometry(1, 40, 12, 0, 2 * Math.PI, 0, Math.PI / 2);
    const at = white.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const a = Math.atan2(at.getX(i), at.getZ(i));
      const r = 0.062 * Math.hypot(at.getX(i), at.getZ(i)) * (1 + 0.16 * Math.sin(a * 3 + 0.6) + 0.1 * Math.sin(a * 5 + 2));
      at.setXYZ(i, Math.sin(a) * r, 0.02 * at.getY(i), Math.cos(a) * r);
    }
    white.computeVertexNormals();
    for (const [g, colour] of [[white, '#fff3dc'], [ball(0.027, [0.004, 0.015, 0], [1, 0.7, 1], 16), '#ffb01c']]) parts.push(paint(g.rotateX(Math.PI / 2).translate(0, 0.068, 0.166), colour, 0));
    return parts;
  },
  // En murpipe med røyk, og en liten hane av messing som viser vinden.
  pipehatt: () => {
    const brick = (x, y, z) => {
      const row = Math.floor((y + 0.05) / 0.034);
      const along = Math.abs(x) > Math.abs(z) ? z : x;
      const k = ((along + 0.3 + (row % 2) * 0.03) / 0.06) % 1;
      return (y + 0.05) / 0.034 - row < 0.2 || k < 0.12 ? '#d8c3a8' : ['#b4492f', '#9c3b26', '#c4583a'][(row * 7 + Math.floor((along + 0.3 + (row % 2) * 0.03) / 0.06) * 3) % 3];
    };
    const parts = [paint(new THREE.BoxGeometry(0.235, 0.225, 0.215, 40, 35, 36).translate(0, 0.075, 0), brick, 0)];
    parts.push(paint(new THREE.BoxGeometry(0.285, 0.034, 0.265).translate(0, 0.2, 0), '#cbb79c', 0), paint(new THREE.CylinderGeometry(0.05, 0.062, 0.075, 20).translate(-0.045, 0.25, 0), '#c8683f', 0), paint(new THREE.CylinderGeometry(0.041, 0.041, 0.004, 18).translate(-0.045, 0.2885, 0), '#1c1512', 0));
    for (const [x, y, z, r] of [[-0.045, 0.315, 0, 0.036], [-0.078, 0.36, 0.012, 0.047], [-0.04, 0.405, -0.012, 0.04], [-0.095, 0.425, 0, 0.034]]) parts.push(paint(ball(r, [x, y, z], [1, 0.9, 1], 14), '#f2ece6', 0));
    const x = 0.082;
    parts.push(paint(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 8).translate(x, 0.29, 0.02), '#6d5a34', 0));
    const arrow = new THREE.Shape();
    for (const [i, [a, b]] of [[-0.075, 0.006], [0.05, 0.006], [0.05, 0.022], [0.085, 0], [0.05, -0.022], [0.05, -0.006], [-0.075, -0.006]].entries()) arrow[i ? 'lineTo' : 'moveTo'](a, b);
    const cock = new THREE.Shape();
    for (const [i, [a, b]] of [[-0.012, 0], [-0.045, 0.03], [-0.07, 0.085], [-0.045, 0.075], [-0.03, 0.05], [0, 0.045], [0.018, 0.07], [0.02, 0.098], [0.03, 0.09], [0.038, 0.1], [0.044, 0.085], [0.062, 0.074], [0.044, 0.068], [0.038, 0.035], [0.014, 0]].entries()) cock[i ? 'lineTo' : 'moveTo'](a, b);
    for (const s of [arrow, cock]) parts.push(paint(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }).translate(0, 0, -0.006).rotateY(0.45).translate(x, 0.372, 0.02), '#ffc233', 0));
    return parts;
  },
  // En astronauthjelm med åpent visir, så du ser ansiktet. Den er rundt hele hodet, så null er midt i hjelmen.
  astronauthjelm: () => {
    const R = 0.335;
    const wide = (g) => g.rotateX(Math.PI / 2).scale(1.24, 1, 1.02); // polen peker fram
    const OPEN = 1.04;
    const parts = [paint(wide(new THREE.SphereGeometry(R, 56, 30, 0, 2 * Math.PI, OPEN, Math.PI - OPEN)), (x, y, z) => (Math.abs(x) < 0.034 && y > 0 ? '#ff6a2a' : '#f3f5fa'), 0)];
    parts.push(paint(wide(new THREE.TorusGeometry(R * Math.sin(OPEN), 0.021, 10, 56).rotateX(Math.PI / 2).translate(0, R * Math.cos(OPEN), 0)), '#8b93a8', 0));
    // Visiret av gull er skjøvet opp i panna.
    parts.push(paint(wide(new THREE.SphereGeometry(R * 1.055, 40, 10, Math.PI * 1.14, Math.PI * 0.72, 0.98, 0.5)), (x, y, z) => (Math.abs(x + 0.35 * y - 0.02) < 0.02 ? '#fff3c0' : '#ffb524'), 0));
    for (const s of [-1, 1]) {
      const x = s * R * 1.24;
      parts.push(paint(new THREE.CylinderGeometry(0.088, 0.1, 0.05, 28).rotateZ(-s * Math.PI / 2).translate(x, 0.0, -0.03), '#c9cfdd', 0), paint(new THREE.CylinderGeometry(0.056, 0.056, 0.02, 24).rotateZ(-s * Math.PI / 2).translate(x + s * 0.03, 0, -0.03), '#ff6a2a', 0));
    }
    parts.push(paint(tube([[0.42, 0.06, -0.03], [0.43, 0.2, -0.04], [0.42, 0.34, -0.05]], 0.008, 8, 6), '#8b93a8', 0), paint(ball(0.024, [0.42, 0.36, -0.05], [1, 1, 1], 14), '#ff3b3b', 0));
    return parts;
  },
};

// Så mye høyere sitter de, så de ikke synker ned i pelsen.
const LIFTS = { redehatt: 0.03, klosshatt: 0.035, smeltehjelm: 0.02, kokkehatt: 0.03, pipehatt: 0.03 };

// Som resten av SHAPES i pynt-paa.js: e er øynene på apen.
export const CHEST_SHAPES = Object.fromEntries(Object.entries(HATS).map(([name, make]) => [name, (e) => make().map((g) => {
  g.deleteAttribute('uv');
  if (name === 'astronauthjelm') return g.scale(1, 1.14, 1.04).translate(0, e.y + 0.095, -0.005);
  return g.rotateX(-0.08).translate(0, e.y + 0.185 + (LIFTS[name] ?? 0), e.z - 0.19);
})]));
