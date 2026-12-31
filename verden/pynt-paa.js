// Setter det du har på deg fra butikken, på apen: drakt og hender (malt i monstre/drakt.js), og det som stikker ut, som briller, vingene på dragen og hjelmen.
// Formene er laget i figurens egne mål, slik den står i Blender: x er ut mot venstre hånd, y er opp og z er fram, i meter.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { HANDS, SUITS } from '../monstre/drakt.js';
import { litMaterial } from '../monstre/figur.js';
import { covered } from '../monstre/kjennetegn.js';
import { LOOKS, swordLook } from '../monstre/sverdpynt.js';
import { METALS } from './pokaler.js';
import { petThing } from './dyrepynt.js';
import { paint } from './formfarge.js';
import { FIXED, STORY_SHAPES } from './historieting.js';
import { CREW_FIXED, CREW_SHAPES } from './lagting.js';
import { eyesOf, fits, seat, skullOf, tuck, untuck } from './hattemaal.js';
import { roomPaint } from './hatter.js';
import { CHEST_SHAPES } from './kistehatter.js';
import { paintOf } from './stil.js';
import { MEDALS, PETSTUFF, metalOf } from './varer.js';

const PAINTED = { gullhender: 'gull', galaksehender: 'galakse', piratdrakt: 'pirat', godteridrakt: 'godteri', robotdrakt: 'robot' }; // det som heter noe annet i drakt.js
const INK = '#0b1030';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const [ball, tube, move] = [
  (r, [x, y, z], [a, b, c] = [1, 1, 1], n = 20) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(a, b, c).translate(x, y, z),
  (points, r, n = 20, around = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), n, r, around),
  (g, [x, y, z]) => g.translate(x, y, z),
];

// Et rør som smalner av mot enden. r(t) er tykkelsen.
function taper(points, r, n = 22, around = 10) {
  const line = new THREE.CatmullRomCurve3(points.map((p) => V(...p)));
  const g = new THREE.TubeGeometry(line, n, 1, around);
  const at = g.attributes.position;
  for (let k = 0; k < at.count; k++) {
    const t = Math.floor(k / (around + 1)) / n;
    const p = line.getPointAt(t);
    const wide = r(t);
    at.setXYZ(k, p.x + (at.getX(k) - p.x) * wide, p.y + (at.getY(k) - p.y) * wide, p.z + (at.getZ(k) - p.z) * wide);
  }
  g.computeVertexNormals();
  return g;
}

function star(r, inner = 0.48, depth = 0.008) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const k = i % 2 ? r * inner : r; s[i ? 'lineTo' : 'moveTo'](k * Math.sin((i * Math.PI) / 5), k * Math.cos((i * Math.PI) / 5)); }
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.003, bevelSegments: 2 });
}

// To øyne på et lite dyr: svarte med et lyst punkt.
const eyes = (x, y, z, r) => [-1, 1].flatMap((s) => [paint(ball(r, [s * x, y, z]), '#14101c', 0), paint(ball(r * 0.36, [s * x + r * 0.25, y + r * 0.4, z + r * 0.78]), '#ffffff', 0)]);

// e er øynene på akkurat denne apen: x er halve avstanden mellom dem, og y, z og r er høyden, hvor langt fram de er og hvor store.
const SHAPES = {
  ...CHEST_SHAPES,
  ...STORY_SHAPES,
  ...CREW_SHAPES,
  nese: (e) => [paint(ball(0.037, [0, e.y - 0.055, e.z + 0.036]), '#e0182a', 0)],
  briller: (e) => {
    const out = [];
    for (const s of [-1, 1]) {
      out.push(paint(move(new THREE.TorusGeometry(0.071, 0.0085, 10, 36), [s * (e.x + 0.004), e.y, e.z + 0.018]), '#1c1f2b', 0));
      out.push(paint(tube([[s * (e.x + 0.074), e.y + 0.012, e.z + 0.014], [s * 0.185, e.y + 0.02, e.z - 0.07], [s * 0.212, e.y + 0.016, e.z - 0.19]], 0.0065), '#1c1f2b', 0));
    }
    out.push(paint(tube([[-0.018, e.y + 0.012, e.z + 0.02], [0, e.y + 0.024, e.z + 0.027], [0.018, e.y + 0.012, e.z + 0.02]], 0.0075), '#1c1f2b', 0));
    return out;
  },
  lapp: (e) => [
    paint(move(new THREE.SphereGeometry(0.071, 24, 12, 0, 2 * Math.PI, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1.02, 0.36), [e.x, e.y - 0.004, e.z + 0.012]), '#16141c', 0),
    paint(move(new THREE.TorusGeometry(0.069, 0.006, 8, 30).scale(1, 1.02, 1), [e.x, e.y - 0.004, e.z + 0.013]), '#3a3440', 0),
    ...[[[e.x - 0.05, e.y + 0.05, e.z + 0.018], [0.0, e.y + 0.098, e.z + 0.012], [-0.1, e.y + 0.135, e.z - 0.045], [-0.178, e.y + 0.115, e.z - 0.15]],
      [[e.x + 0.06, e.y + 0.02, e.z + 0.01], [0.182, e.y + 0.03, e.z - 0.07], [0.215, e.y + 0.034, e.z - 0.19]]].map((p) => paint(tube(p, 0.0075), '#16141c', 0)),
  ],
  // Pannebåndet går rundt hele hodet, med to ender som henger bak.
  band: (e) => {
    const parts = [];
    const [wide, deep, mid] = [0.222, 0.238, e.z - 0.235];
    const g = new THREE.CylinderGeometry(1, 1.02, 0.052, 48, 1, true).scale(wide, 1, deep).rotateX(-0.1).translate(0, e.y + 0.118, mid);
    parts.push(paint(g, '#d3202c', 0.04));
    parts.push(paint(star(0.03).rotateX(-0.28).translate(0, e.y + 0.137, mid + deep), '#ffd23f', 0));
    parts.push(paint(ball(0.026, [0, e.y + 0.09, mid - deep - 0.012], [1.25, 0.9, 0.8]), '#b3141f', 0));
    for (const s of [-1, 1]) {
      const tail = new THREE.PlaneGeometry(0.046, 0.19, 1, 10);
      const at = tail.attributes.position;
      for (let i = 0; i < at.count; i++) { const t = 0.5 - at.getY(i) / 0.19; at.setXYZ(i, at.getX(i) + s * (0.02 + 0.09 * t), e.y + 0.085 - 0.17 * t, mid - deep - 0.02 - 0.045 * Math.sin(t * 3.4) - 0.02 * t); }
      tail.computeVertexNormals();
      parts.push(paint(tail, '#d3202c', 0.04));
    }
    return parts;
  },
  stjernebriller: (e) => {
    const out = [];
    for (const s of [-1, 1]) {
      out.push(paint(move(star(0.098, 0.56, 0.01).rotateZ(-s * 0.12), [s * (e.x + 0.008), e.y - 0.004, e.z + 0.012]), '#ff3f9a', 0));
      out.push(paint(move(star(0.073, 0.56, 0.013).rotateZ(-s * 0.12), [s * (e.x + 0.008), e.y - 0.004, e.z + 0.013]), (x, y) => (Math.abs(x * 0.7 + y - e.y - s * 0.05) < 0.012 ? '#c3b4ff' : '#2a1552'), 0));
      out.push(paint(tube([[s * (e.x + 0.07), e.y + 0.02, e.z + 0.012], [s * 0.19, e.y + 0.022, e.z - 0.07], [s * 0.214, e.y + 0.016, e.z - 0.19]], 0.008), '#ff3f9a', 0));
    }
    out.push(paint(tube([[-0.035, e.y + 0.014, e.z + 0.016], [0, e.y + 0.022, e.z + 0.026], [0.035, e.y + 0.014, e.z + 0.016]], 0.009), '#ff3f9a', 0));
    return out;
  },

  // --- Dyrene på skulderen. Origo er mellom føttene, og de ser framover. ---
  and: () => {
    const [yellow, orange] = ['#ffd42a', '#f5801e'];
    const parts = [paint(ball(0.052, [0, 0.05, -0.008], [1, 0.88, 1.2]), yellow, 0.03), paint(ball(0.042, [0, 0.118, 0.022]), yellow, 0.03)];
    parts.push(paint(ball(0.02, [0, 0.11, 0.064], [1.15, 0.42, 1.1]), orange, 0));
    parts.push(paint(new THREE.ConeGeometry(0.022, 0.05, 10).rotateX(-1).translate(0, 0.075, -0.066), yellow, 0.03));
    for (const s of [-1, 1]) {
      parts.push(paint(ball(0.032, [s * 0.047, 0.055, -0.012], [0.35, 0.72, 1.15]), '#f0b414', 0.03));
      parts.push(paint(ball(0.018, [s * 0.022, 0.004, 0.02], [1, 0.4, 1.4]), orange, 0));
    }
    parts.push(paint(taper([[0, 0.155, 0.02], [0.006, 0.178, 0.012], [-0.004, 0.186, -0.004]], (t) => 0.007 * (1 - t) + 0.002, 8, 6), yellow, 0));
    return [...parts, ...eyes(0.026, 0.128, 0.052, 0.011)];
  },
  salamander: () => {
    const skin = (x, y, z) => (Math.sin(z * 95 + 3 * Math.sin(x * 60)) * Math.sin(x * 105 + 1.2) > 0.42 ? '#1f1a24' : '#ff7a1c');
    const parts = [
      paint(taper([[0, 0.032, 0.07], [0, 0.036, 0.02], [0.006, 0.032, -0.03], [0.03, 0.024, -0.075], [0.075, 0.018, -0.09], [0.108, 0.03, -0.07], [0.106, 0.05, -0.05]], (t) => 0.029 * Math.sin(Math.PI * Math.min(1, 0.32 + 0.4 * t)) * (1 - t) ** 0.55 + 0.003, 44, 14), skin, 0.03),
      paint(ball(0.037, [0, 0.043, 0.092], [1.08, 0.74, 1.12], 26), skin, 0.03),
      paint(ball(0.03, [0, 0.03, 0.095], [1.05, 0.5, 1.15]), '#ffc47a', 0.03),
    ];
    for (const [s, z] of [[-1, 0.045], [1, 0.045], [-1, -0.035], [1, -0.035]]) {
      parts.push(paint(tube([[s * 0.018, 0.028, z], [s * 0.048, 0.03, z + 0.008], [s * 0.056, 0.004, z + 0.016]], 0.0085), '#ff7a1c', 0));
      parts.push(paint(ball(0.014, [s * 0.058, 0.004, z + 0.02], [1.1, 0.4, 1.2]), '#ffb057', 0));
    }
    return [...parts, ...eyes(0.026, 0.062, 0.102, 0.0135)];
  },
  drage: () => {
    const [body, belly, wing] = ['#4f8f5a', '#f6ecd4', '#35b6c4'];
    const parts = [
      paint(ball(0.05, [0, 0.058, -0.004], [1, 1.15, 1]), (x, y, z) => (z > 0.022 && Math.abs(x) < 0.03 ? (Math.sin(y * 330) > 0.75 ? '#d9c39a' : belly) : body), 0.03),
      paint(ball(0.047, [0, 0.142, 0.018], [1.08, 0.94, 1], 26), body, 0.03),
      paint(ball(0.027, [0, 0.128, 0.056], [1.12, 0.72, 0.9]), body, 0.03),
      paint(taper([[0, 0.04, -0.04], [0.02, 0.018, -0.085], [0.07, 0.012, -0.1], [0.105, 0.03, -0.08], [0.112, 0.056, -0.06]], (t) => 0.024 * (1 - t) ** 0.8 + 0.005, 22, 10), body, 0.03),
      paint(new THREE.ConeGeometry(0.017, 0.036, 4).translate(0.113, 0.074, -0.052), '#c8503c', 0),
    ];
    for (const s of [-1, 1]) {
      parts.push(paint(taper([[s * 0.026, 0.178, 0.004], [s * 0.036, 0.206, -0.012], [s * 0.03, 0.228, -0.034]], (t) => 0.0105 * (1 - t) + 0.0015, 10, 8), belly, 0));
      parts.push(paint(ball(0.02, [s * 0.026, 0.008, 0.022], [1, 0.5, 1.35]), body, 0));
      parts.push(paint(ball(0.0045, [s * 0.01, 0.134, 0.08]), '#2a1040', 0));
      parts.push(paint(ball(0.013, [s * 0.036, 0.075, 0.036], [0.8, 1.2, 0.8]), body, 0));
      // Vingen: tre fingre med hud imellom.
      const skin = new THREE.Shape();
      skin.moveTo(0, 0);
      skin.quadraticCurveTo(0.04, 0.09, 0.115, 0.1);
      skin.quadraticCurveTo(0.09, 0.066, 0.108, 0.036);
      skin.quadraticCurveTo(0.078, 0.034, 0.074, -0.006);
      skin.quadraticCurveTo(0.044, 0.012, 0, 0);
      const g = new THREE.ExtrudeGeometry(skin, { depth: 0.004, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.002, bevelSegments: 1, curveSegments: 10 });
      if (s < 0) { g.scale(-1, 1, 1); for (let i = 0, p = g.attributes.position, n = g.attributes.normal; i < p.count; i += 3) for (const a of [p, n]) for (let c = 0; c < 3; c++) { const k = a.getComponent(i + 1, c); a.setComponent(i + 1, c, a.getComponent(i + 2, c)); a.setComponent(i + 2, c, k); } }
      parts.push(paint(g.rotateY(s * 0.5).translate(s * 0.03, 0.08, -0.034), wing, 0.03));
    }
    for (let i = 0; i < 5; i++) parts.push(paint(new THREE.ConeGeometry(0.0095, 0.022, 5).rotateX(-0.5 - 0.42 * i).translate(0, [0.19, 0.168, 0.13, 0.096, 0.062][i], [-0.012, -0.03, -0.034, -0.05, -0.055][i]), '#c8503c', 0));
    return [...parts, ...eyes(0.031, 0.154, 0.052, 0.0135)];
  },

  // Premiene fra samleboka.
  monokkel: (e) => {
    const [x, y, z] = [-e.x - 0.002, e.y, e.z + 0.018];
    const chain = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [x - 0.055 - 0.075 * t, y - 0.045 - 0.14 * t - 0.05 * Math.sin(Math.PI * t), z - 0.02 - 0.09 * t]; });
    const parts = [paint(move(new THREE.TorusGeometry(0.074, 0.0105, 12, 40), [x, y, z]), '#ffb91f', 0), paint(move(new THREE.TorusGeometry(0.064, 0.003, 8, 36), [x, y, z + 0.008]), '#fff0b8', 0), paint(tube(chain, 0.0028, 40, 6), '#e89a0c', 0)];
    for (let i = 0; i < 17; i++) parts.push(paint(ball(0.0056, new THREE.CatmullRomCurve3(chain.map((p) => V(...p))).getPoint(i / 16).toArray(), [1, 1, 1], 8), '#ffc94d', 0));
    return parts;
  },
  // Romvesenbabyen: stort hode, tre øyne og to antenner.
  romling: () => {
    const [skin, dark] = ['#7be04a', '#4aa838'];
    const parts = [
      paint(ball(0.04, [0, 0.045, 0], [1, 1.1, 0.95]), skin, 0.03), paint(ball(0.028, [0, 0.042, 0.017], [0.95, 1.05, 0.9]), '#d8f7a8', 0.02),
      paint(ball(0.066, [0, 0.135, 0.008], [1.16, 0.9, 0.98], 30), (x, y, z) => (z < 0.01 && Math.sin(x * 170) * Math.sin(y * 150 + z * 90) > 0.55 ? dark : skin), 0.03),
      paint(tube([[-0.022, 0.104, 0.064], [0, 0.097, 0.069], [0.022, 0.104, 0.064]], 0.0028), '#1f4a1c', 0),
    ];
    for (const s of [-1, 1]) {
      parts.push(paint(taper([[s * 0.026, 0.185, 0.004], [s * 0.043, 0.216, 0.0], [s * 0.054, 0.236, 0.01]], () => 0.0048, 12, 8), skin, 0), paint(ball(0.0135, [s * 0.056, 0.242, 0.012]), '#ff5fd0', 0));
      parts.push(paint(taper([[s * 0.034, 0.062, 0.006], [s * 0.056, 0.05, 0.02], [s * 0.058, 0.03, 0.032]], (t) => 0.0115 - 0.003 * t, 12, 8), skin, 0), paint(ball(0.0125, [s * 0.058, 0.028, 0.034]), skin, 0));
      parts.push(paint(ball(0.0185, [s * 0.02, 0.006, 0.012], [1, 0.55, 1.35]), dark, 0));
    }
    for (const [x, y, z, r] of [[-0.04, 0.138, 0.058, 0.0175], [0.04, 0.138, 0.058, 0.0175], [0, 0.158, 0.064, 0.0195]]) {
      parts.push(paint(ball(r, [x, y, z]), '#fbfbf2', 0), paint(ball(r * 0.62, [x * 0.98, y, z + r * 0.52]), '#1b1030', 0), paint(ball(r * 0.22, [x + r * 0.2, y + r * 0.28, z + r * 1.03]), '#ffffff', 0));
    }
    return parts;
  },

  // --- Det som hører til draktene ---
  froskehode: (e) => [-1, 1].flatMap((s) => {
    const at = [s * 0.098, e.y + 0.2, e.z - 0.1];
    return [
      paint(ball(0.062, at), '#4db33f', 0.02),
      paint(move(new THREE.SphereGeometry(0.05, 26, 16), [at[0], at[1] + 0.008, at[2] + 0.02]), '#fbfbf2', 0),
      paint(ball(0.027, [at[0] - s * 0.004, at[1] + 0.012, at[2] + 0.052], [1, 1.1, 0.72]), '#14141c', 0),
      paint(ball(0.0085, [at[0] + 0.006, at[1] + 0.024, at[2] + 0.07]), '#ffffff', 0),
    ];
  }),
  // Knuten bak på hetta.
  ninjahode: (e) => [
    paint(ball(0.026, [0, e.y + 0.06, e.z - 0.43], [1.25, 0.9, 0.8]), '#a8101a', 0),
    ...[-1, 1].map((s) => paint(taper([[0, e.y + 0.06, e.z - 0.435], [s * 0.05, e.y + 0.03, e.z - 0.47], [s * 0.075, e.y - 0.05, e.z - 0.47], [s * 0.12, e.y - 0.11, e.z - 0.5]], (t) => 0.014 + 0.012 * t, 16, 6), '#d3202c', 0.03)),
  ],
  // Sekken på ryggen, med to flasker.
  romsekk: () => {
    const [white, orange, grey] = ['#dfe3ea', '#f2701c', '#5d6673'];
    const soft = (w, h, d, at, colour) => { const s = new THREE.Shape(); const r = 0.02; const [a, b] = [w / 2 - r, h / 2 - r]; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, 1.5 * Math.PI); s.absarc(a, -b, r, 1.5 * Math.PI, 2 * Math.PI); return paint(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3, curveSegments: 6 }).translate(at[0], at[1], at[2] - d / 2), colour, 0); };
    const parts = [soft(0.17, 0.2, 0.06, [0, 0.37, -0.165], white), soft(0.11, 0.03, 0.01, [0, 0.42, -0.204], orange)];
    for (const s of [-1, 1]) {
      parts.push(paint(new THREE.CapsuleGeometry(0.03, 0.13, 6, 16).translate(s * 0.05, 0.36, -0.215), grey, 0));
      parts.push(paint(new THREE.CylinderGeometry(0.0315, 0.0315, 0.02, 16).translate(s * 0.05, 0.4, -0.215), orange, 0));
      parts.push(paint(new THREE.CylinderGeometry(0.012, 0.024, 0.03, 12).translate(s * 0.05, 0.255, -0.215), '#2c3138', 0));
    }
    return parts;
  },
  romring: () => [paint(new THREE.TorusGeometry(0.155, 0.02, 12, 48).rotateX(Math.PI / 2).translate(0, 0.565, 0.0), '#c9ced8', 0), ...[-1, 0, 1].map((s) => paint(ball(0.013, [0.155 * Math.sin(s * 0.5), 0.57, 0.155 * Math.cos(s * 0.5) + 0.012]), '#f2701c', 0))],
  // Trekantet hatt med gullkant. Merket foran er en banan over to kryssede bein.
  pirathatt: (e) => {
    const parts = [];
    const brim = (t, k) => { const a = t * 2 * Math.PI; const up = Math.max(0, Math.cos(1.5 * (a - Math.PI))) ** 0.8; const r = 0.13 + 0.115 * k * (1 - 0.35 * up); return V(1.12 * r * Math.sin(a), 0.012 + 0.125 * k ** 1.3 * (0.35 + 0.65 * Math.abs(Math.cos(1.5 * a))), r * Math.cos(a)); };
    const [n, m] = [66, 6];
    const at = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = [brim(i / n, j / m), brim((i + 1) / n, j / m), brim((i + 1) / n, (j + 1) / m), brim(i / n, (j + 1) / m)]; for (const k of [0, 1, 2, 0, 2, 3]) at.push(...q[k].toArray()); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.computeVertexNormals();
    parts.push(paint(g, '#1a1c2e', 0.05));
    parts.push(paint(new THREE.SphereGeometry(0.135, 30, 14, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1.1, 0.95, 1), '#22243a', 0.05));
    parts.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => brim(i / 60, 1)), true), 120, 0.0075, 7, true), '#ffb91f', 0));
    const front = (s) => s.rotateX(-0.28).translate(0, 0.082, 0.212);
    for (const s of [-1, 1]) {
      parts.push(paint(front(new THREE.CapsuleGeometry(0.0062, 0.075, 5, 10).rotateZ(s * 1.05)), '#f6efdc', 0));
      for (const [k, h] of [[-1, 0.006], [-1, -0.007], [1, 0.006], [1, -0.007]]) parts.push(paint(front(ball(0.0085, [k * 0.037, k * s * -0.021 + h, 0], [1, 1, 1], 10)), '#f6efdc', 0));
    }
    parts.push(paint(front(taper([[-0.026, 0.022, 0.009], [0, 0.007, 0.012], [0.028, 0.024, 0.009]], (t) => 0.0115 * Math.sin(Math.PI * (0.12 + 0.76 * t)), 18, 8)), '#ffd23f', 0));
    parts.push(paint(taper([[0.11, 0.1, -0.05], [0.19, 0.19, -0.1], [0.2, 0.22, -0.2], [0.14, 0.16, -0.28]], (t) => 0.026 * Math.sin(Math.PI * (0.1 + 0.85 * t)) + 0.002, 24, 8), '#e0263a', 0.08));
    return parts.map((q) => q.rotateX(-0.1).translate(0, e.y + 0.145, e.z - 0.195));
  },
  // En topp av krem med et kirsebær.
  kremtopp: (e) => {
    const parts = [];
    for (const [r, y, tint] of [[0.108, 0.0, '#fff4e2'], [0.082, 0.045, '#ffe3ea'], [0.052, 0.083, '#fff4e2']]) {
      parts.push(paint(new THREE.TorusGeometry(r * 0.62, r * 0.46, 12, 40).rotateX(Math.PI / 2).translate(0, y, 0), tint, 0));
    }
    parts.push(paint(ball(0.037, [0, 0.135, 0], [1, 0.95, 1], 24), '#d80f2c', 0), paint(ball(0.0085, [0.013, 0.153, 0.024]), '#ffd9de', 0));
    parts.push(paint(taper([[0, 0.162, 0], [0.012, 0.195, -0.004], [0.036, 0.222, -0.01]], () => 0.0042, 10, 7), '#3f7d2a', 0));
    for (let i = 0; i < 15; i++) { const [a, k] = [i * 2.4, i / 15]; const r = 0.112 - 0.055 * k; parts.push(paint(new THREE.CapsuleGeometry(0.0048, 0.015, 4, 8).rotateZ(1.2).rotateY(i).translate(Math.cos(a) * r, 0.018 + 0.07 * k, Math.sin(a) * r), ['#2f7bff', '#ffd23f', '#35c98a', '#ff4f8a'][i % 4], 0)); }
    return parts.map((q) => q.scale(1.45, 1.3, 1.45).rotateX(0.12).translate(0, e.y + 0.2, e.z - 0.13));
  },
  // To antenner, og de runde lokkene over ørene.
  robothode: (e) => {
    const top = e.y + 0.165;
    const parts = [];
    for (const s of [-1, 1]) {
      const [x, z] = [s * 0.1, e.z - 0.14];
      parts.push(paint(ball(0.036, [x, top - 0.012, z], [1, 0.6, 1]), '#3a4250', 0), paint(tube([[x, top, z], [x + s * 0.018, top + 0.055, z], [x + s * 0.045, top + 0.1, z]], 0.0075), '#aab4c2', 0));
      parts.push(paint(ball(0.026, [x + s * 0.05, top + 0.118, z]), s > 0 ? '#ff3f9a' : '#2ee6d6', 0), paint(ball(0.0075, [x + s * 0.05 + 0.008, top + 0.129, z + 0.02]), '#ffffff', 0));
    }
    for (const s of [-1, 1]) {
      const disc = (r, h, x, tint) => parts.push(paint(new THREE.CylinderGeometry(r, r * 1.06, h, 28).rotateZ(-s * Math.PI / 2).translate(s * x, e.y + 0.01, e.z - 0.2), tint, 0));
      disc(0.076, 0.034, 0.262, '#f2701c');
      disc(0.052, 0.02, 0.286, '#3a4250');
      disc(0.024, 0.014, 0.3, '#2ee6d6');
    }
    return parts;
  },
  // Gaven på det øverste nivået: en gullring med store blader rundt, og en rød stein foran.
  junglekrone: (e) => {
    const parts = [paint(new THREE.TorusGeometry(0.142, 0.021, 12, 60).rotateX(Math.PI / 2).translate(0, 0.012, 0), '#ffb91f', 0)];
    const leaf = (long, wide) => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.quadraticCurveTo(wide, long * 0.35, 0, long);
      s.quadraticCurveTo(-wide, long * 0.35, 0, 0);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1, curveSegments: 14 });
      const at = g.attributes.position;
      for (let i = 0; i < at.count; i++) at.setZ(i, at.getZ(i) + 1.9 * at.getY(i) ** 2); // de bøyer seg ut
      g.computeVertexNormals();
      return g;
    };
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) / 12) * 2 * Math.PI;
      const long = i % 2 ? 0.14 : 0.19;
      parts.push(paint(leaf(long, i % 2 ? 0.05 : 0.06).rotateX(0.16).translate(0, 0.014, i % 2 ? 0.15 : 0.138).rotateY(a), (x, y) => (y > long * 0.72 ? '#b6e34a' : i % 2 ? '#2f9a45' : '#48b84a'), 0.03));
      parts.push(paint(ball(0.0125, [0.162 * Math.sin(a + 0.26), 0.012, 0.162 * Math.cos(a + 0.26)], [1, 1, 1], 12), i % 2 ? '#ffe27a' : '#ff7a2a', 0));
    }
    parts.push(paint(ball(0.034, [0, 0.022, 0.158], [1, 1.2, 0.6]), '#e0203a', 0), paint(ball(0.008, [0.01, 0.038, 0.177]), '#ffffff', 0));
    return parts.map((p) => p.rotateX(-0.08).translate(0, e.y + 0.185, e.z - 0.19));
  },
  gullkrone: (e) => {
    const parts = [];
    const g = new THREE.CylinderGeometry(0.135, 0.12, 0.05, 60, 1, true);
    parts.push(paint(g.translate(0, 0.025, 0), '#ffb91f', 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 2 * Math.PI;
      const spike = new THREE.ConeGeometry(0.042, 0.095, 4, 1).scale(1.35, 1, 0.3).rotateX(0.12).translate(0, 0.088, 0.128).rotateY(a);
      parts.push(paint(spike, '#ffb91f', 0), paint(ball(0.0145, [0.14 * Math.sin(a), 0.142, 0.14 * Math.cos(a)]), i % 2 ? '#e0203a' : '#2f6bff', 0));
      parts.push(paint(ball(0.012, [0.133 * Math.sin(a + 0.52), 0.026, 0.133 * Math.cos(a + 0.52)]), i % 2 ? '#2f6bff' : '#e0203a', 0));
    }
    parts.push(paint(new THREE.TorusGeometry(0.123, 0.0105, 8, 48).rotateX(Math.PI / 2), '#e89a0c', 0));
    return parts.map((p) => p.rotateX(-0.08).translate(0, e.y + 0.2, e.z - 0.19));
  },
};
// Medaljen i bånd rundt halsen: en skive av bronse, sølv eller gull med stjerne, og båndet i modusens farge.
const medal = (tint, metal) => () => {
  const parts = [];
  for (const s of [-1, 1]) {
    const line = new THREE.CatmullRomCurve3([V(s * 0.115, 0.555, 0.02), V(s * 0.1, 0.52, 0.105), V(s * 0.055, 0.455, 0.158), V(0, 0.385, 0.176)]);
    parts.push(paint(new THREE.TubeGeometry(line, 22, 0.0125, 8), tint, 0));
  }
  const face = (g) => g.rotateX(-0.12).translate(0, 0.335, 0.186);
  parts.push(paint(face(new THREE.CylinderGeometry(0.056, 0.056, 0.014, 40).rotateX(Math.PI / 2)), metal.tint, 0));
  parts.push(paint(face(new THREE.TorusGeometry(0.054, 0.0085, 10, 40)), metal.dark, 0));
  parts.push(paint(face(star(0.036).translate(0, 0, 0.006)), metal.light, 0));
  return parts;
};
for (const { id, tint } of MEDALS) METALS.forEach((metal, i) => { SHAPES[`${id}-${i + 1}`] = medal(tint, metal); });

// Hva som hører til hver drakt, og hvilken knokkel det sitter på.
const EXTRA = { frosk: [['froskehode', 'Hode']], ninja: [['ninjahode', 'Hode']], romfarer: [['romsekk', 'Bryst'], ['romring', 'Bryst'], ['hjelm', 'Hode']], gull: [['gullkrone', 'Hode']], piratdrakt: [['pirathatt', 'Hode']], godteridrakt: [['kremtopp', 'Hode']], robotdrakt: [['robothode', 'Hode']] };
const PERCH = [-0.225, 0.53, 0.085];   // høyre skulder. Mango sitter på den venstre
const BUDDY = 1.2;

const made = new Map();
function shape(name, e) {
  if (PETSTUFF.some((g) => g.id === name)) { if (!made.has(name)) made.set(name, petThing(name)); return made.get(name); }
  const key = ['and', 'salamander', 'drage', 'romling', 'romsekk', 'romring', ...FIXED, ...CREW_FIXED].includes(name) ? name : `${name} ${e.x.toFixed(3)} ${e.y.toFixed(3)} ${e.z.toFixed(3)}`;
  if (!made.has(key)) made.set(key, mergeGeometries(SHAPES[name](e)));
  return made.get(key);
}

// Streken rundt, den samme fargen som rundt apen.
function outline(mesh) {
  const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  m.polygonOffset = true;
  m.polygonOffsetFactor = 1.5;
  m.polygonOffsetUnits = 4;
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      mvPosition.xyz += normalize(normalMatrix * normal) * clamp(-mvPosition.z * 0.0026, 0.0012, 0.0090);
      gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => 'butikkstrek';
  return new THREE.Mesh(mesh.geometry, m);
}

const glass = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: 'varying vec3 vN, vV; void main() { vN = normalMatrix * normal; vec4 at = modelViewMatrix * vec4(position, 1.0); vV = -at.xyz; gl_Position = projectionMatrix * at; }',
  fragmentShader: `varying vec3 vN, vV; void main() {
    vec3 n = normalize(vN); float edge = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 2.2);
    float shine = smoothstep(0.9, 0.95, dot(n, normalize(vec3(-0.55, 0.55, 0.6)))) * 0.7 + smoothstep(0.975, 0.985, dot(n, normalize(vec3(-0.2, 0.75, 0.6)))) * 0.5;
    gl_FragColor = vec4(mix(vec3(0.55, 0.8, 1.0), vec3(1.0), shine), 0.05 + 0.62 * edge + shine);
    #include <colorspace_fragment>
  }`,
});

const inverse = new THREE.Matrix4();

// me er kroppen din (PlayerBody) eller en annen ape med samme skjelett. what er { face, hands, buddy, suit } med id-er fra varer.js, og style fra stil.js.
// armed gir apen sverdet i hånden. Ditt eget henger ikke på kroppen, for det er i monstre/sverd.js.
// head sier om det på hodet skal synes med en gang. På deg selv vises det bare i speil, som resten av hodet.
export function wear(me, what = {}, { head = false, hatted = false, crowned = false, armed = false } = {}) {
  if (!me) return;
  const { figure } = me;
  figure.uniforms.uDress.value.set(Math.max(0, SUITS.indexOf(PAINTED[what.suit] ?? what.suit ?? '')), Math.max(0, HANDS.indexOf(PAINTED[what.hands] ?? what.hands ?? '')));
  const { dye, mark, head: size } = paintOf(what.style);
  figure.uniforms.uDye.value.set(...dye);
  figure.uniforms.uMark.value.set(...mark);
  me.headed = size; // hvor stort hodet er, se kropp.js
  takeOff(me);
  covered(figure, Boolean(what.suit)); // teipen, armbåndene og beltet til vennene
  const list = [];
  if (what.face && !(what.suit === 'skjelett' && what.face === 'nese')) list.push([what.face, 'Hode']);
  if (what.buddy) list.push([what.buddy, 'Bryst']);
  if (what.medal) list.push([`${what.medal}-${what.shine ?? metalOf(what.medal)}`, 'Bryst']); // shine er metallet på en venn
  // Har du hatt på, er det ikke plass til det som hører til drakta på hodet.
  // En hatt fra butikken tar den samme plassen, men en hatt fra veggen går foran.
  const own = !hatted && what.hat;
  if (own) list.push([what.hat, 'Hode']);
  for (const [name, bone] of EXTRA[what.suit] ?? []) if (!((hatted || own) && bone === 'Hode') && !(crowned && name === 'gullkrone')) list.push([name, bone]);
  me.pynt = [];
  me.buddy = null;
  const e = eyesOf(figure);
  for (const [name, boneName] of list) {
    const bone = figure.bones[boneName];
    const skeleton = figure.meshes.find((m) => m.skeleton?.bones.includes(bone))?.skeleton;
    if (!bone || !skeleton) continue;
    inverse.copy(skeleton.boneInverses[skeleton.bones.indexOf(bone)]);
    const hat = fits(name) && skullOf(figure) && seat(figure, name);
    if (hat) tuck(figure, 'butikk', name);
    const holder = hat ? hat.holder : new THREE.Group();
    if (!hat) { holder.applyMatrix4(inverse); bone.add(holder); }
    let parts;
    if (name === 'hjelm') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.33, 36, 24, 0, 2 * Math.PI, 0, 2.25), glass());
      dome.position.set(0, e.y + 0.075, 0);
      dome.scale.set(1.26, 1, 1);
      dome.renderOrder = 5;
      parts = [dome];
    } else {
      const mesh = new THREE.Mesh(shape(name, e), litMaterial(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), figure.uniforms));
      parts = [mesh, outline(mesh)];
    }
    if (name === what.buddy) {
      const seat = new THREE.Group();
      seat.position.set(...PERCH);
      seat.scale.setScalar(BUDDY);
      seat.rotation.y = -0.12;
      seat.add(...parts);
      holder.add(seat);
      me.buddy = { seat, kind: name, time: 0, hop: 3, look: 0, want: 0 };
    } else (hat ? hat.inside : holder).add(...parts);
    const onHead = boneName === 'Hode' || name === 'romring';
    for (const p of parts) {
      p.name = onHead ? 'Hodet pynt' : 'Pynt';
      p.visible = !onHead || head;
      p.frustumCulled = false;
      p.userData.pynt = true;
      figure.meshes.push(p);
    }
    me.pynt.push({ holder, parts });
  }
  if (armed && LOOKS[what.blade]) {
    const bone = figure.bones.HåndR;
    const { skeleton } = figure.meshes.find((m) => m.skeleton?.bones.includes(bone)) ?? {};
    if (!skeleton) return;
    const { blade, hilt } = swordLook(what.blade, { uTime: { value: 1 }, uPower: { value: 6 }, uFlash: { value: 0 }, uColour: { value: new THREE.Color(0) } });
    const holder = new THREE.Group();
    holder.applyMatrix4(inverse.copy(skeleton.boneInverses[skeleton.bones.indexOf(bone)]));
    const grip = new THREE.Group();
    grip.position.set(-0.372, -0.045, 0.045);
    grip.rotation.set(0.5, 0, 0.42);
    grip.scale.setScalar(0.72);
    grip.add(blade, hilt);
    holder.add(grip);
    bone.add(holder);
    me.pynt.push({ holder, parts: [blade, hilt] });
  }
}

// Viser bare drakta og det som hører til, uten apen inni. Streken, øynene og kjennetegnene er på apen, så de blir borte.
export function bareClothes(me, on) {
  for (const m of me.figure.meshes) {
    if (m.userData.pynt) continue;
    const body = m.isSkinnedMesh && m.geometry.attributes._strek && m.material.side !== THREE.BackSide;
    if (!body) { if (on || m.userData.bare) m.visible = !on; m.userData.bare = on; continue; }
    if (on) m.material.defines = { ...m.material.defines, BARE_TOYET: '' }; else delete m.material.defines?.BARE_TOYET;
    m.material.needsUpdate = true;
  }
}

export function takeOff(me) {
  for (const { holder, parts } of me.pynt ?? []) {
    holder.removeFromParent();
    for (const p of parts) { figureWithout(me.figure, p); p.material.dispose(); }
  }
  untuck(me.figure, 'butikk');
  me.pynt = null;
  me.buddy = null;
}

function figureWithout(figure, mesh) {
  const i = figure.meshes.indexOf(mesh);
  if (i >= 0) figure.meshes.splice(i, 1);
}

// Dyret på skulderen puster, ser seg rundt og tar et lite hopp av og til.
// steady er for deg selv på skjerm: brystet svinger fram og vrir seg når du går, og da ville vingene kommet foran øynene. Dyret holder seg der det er når du står.
const turn = new THREE.Quaternion();
export function live(me, delta, steady = false) {
  const b = me?.buddy;
  if (!b) return;
  b.time += delta;
  b.hop -= delta;
  if (b.hop < 0) { b.hop = 2.5 + Math.random() * 5; b.want = (Math.random() - 0.5) * 1.3; b.from = b.time; }
  b.look += (b.want - b.look) * Math.min(1, delta * 7);
  const t = b.from === undefined ? 1 : Math.min(1, (b.time - b.from) / 0.3);
  const { seat } = b;
  seat.rotation.y = -0.12 + (steady ? Math.max(b.look, -0.4) : b.look); // lenger inn mot deg, og vingen kommer foran øynene
  seat.position.set(PERCH[0], PERCH[1] + (b.kind === 'salamander' ? 0 : 0.022 * Math.sin(Math.PI * t)), PERCH[2]);
  if (steady) {
    me.root.updateWorldMatrix(true, true);
    seat.parent.worldToLocal(me.root.localToWorld(seat.position));
    seat.quaternion.premultiply(me.root.getWorldQuaternion(turn)).premultiply(seat.parent.getWorldQuaternion(turn).invert());
  }
  const breath = 0.02 * Math.sin(b.time * 3.1);
  seat.scale.set(BUDDY * (1 - breath * 0.5), BUDDY * (1 + breath), BUDDY);
}

// En løs ting med lys og strek, til den store butikken. Formen deles med den på apen, så bare materialet til streken skal ryddes bort.
export function loose(name) {
  const mesh = new THREE.Mesh(shape(name, { x: 0.075, y: 0.745, z: 0.2 }), roomPaint());
  mesh.add(outline(mesh));
  return mesh;
}

// En løs modell, til bildene i butikken.
export function model(name) {
  const mesh = new THREE.Mesh(shape(name, { x: 0.075, y: 0.745, z: 0.2 }), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.add(outline(mesh));
  return mesh;
}
