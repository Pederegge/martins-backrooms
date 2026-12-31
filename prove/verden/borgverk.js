// Formene på tårnene og bygningene i Build to survive, og hvordan alle sammen tegnes i én omgang.
// Det er aldri to like mange som står, så hver plass får sin egen kopi av formen i den samme haugen. Den bygges på nytt bare når noe settes opp eller tas ned.
import * as THREE from 'three';
import { BARK, BLOOD, CLOTH, CORD, DARK, GREY, IRON, RAW, ROCK, RUST, STEEL, STONE, TARP, beam, bind, hoop, rag, sack, shade, sheet, skull, stake } from './raavirke.js';
import { Pile } from './ruinlys.js';
import { roll } from './smaatt.js';

const BRASS = [1.7, 1.15, 0.42];
const COPPER = [1.5, 0.72, 0.42];
const VERDI = [0.5, 1.15, 0.85];         // irret kobber
export const HOT = 12;                   // fargen det som lyser av seg selv har, se FIRE i forsvar.js. Den midterste er 0 for ild, 1 for lyn og 2 for vann
const at4 = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const put = (p, g, x, y, z, tint, rough = 0.3) => p.add(g, at4(x, y, z), tint, rough);
const around = (n, r, y = 0, from = 0) => Array.from({ length: n }, (_, i) => { const a = from + (i / n) * 6.2832; return [r * Math.cos(a), y, r * Math.sin(a), a]; });

// Et tannhjul av rustent jern, med midten i null og akselen langs x.
export function cog(p, [x, y, z], r, teeth = 9, thick = 0.07, tint = RUST) {
  const q = p.as(IRON);
  q.tube([x - thick / 2, y, z], [x + thick / 2, y, z], r, shade(tint, 1.1), 20);
  q.tube([x - thick * 0.75, y, z], [x + thick * 0.75, y, z], r * 0.34, STEEL, 12);
  for (let i = 0; i < teeth; i++) { const a = (i / teeth) * 6.2832; q.box([x, y + r * 1.08 * Math.cos(a), z + r * 1.08 * Math.sin(a)], [thick, r * 0.26, r * 0.3], { turn: new THREE.Matrix4().makeRotationX(a), tint: shade(tint, 0.8 + 0.4 * roll(i)) }); }
  for (let i = 0; i < 5; i++) { const a = i * 1.2566; put(q, new THREE.SphereGeometry(r * 0.13, 8, 6), x, y + r * 0.66 * Math.cos(a), z + r * 0.66 * Math.sin(a), [0.12, 0.1, 0.1]); }
}

export const WORKS = {
  water(p) { // en vannkanon: en stor tønne på høykant, en pumpe med svinghjul og et langt kobberrør som peker langs z
    for (const [x, , z] of around(4, 0.62, 0, 0.785)) beam(p, [x * 1.15, -0.08, z * 1.15], [x * 0.8, 0.62, z * 0.8], 0.075, x + z, BARK);
    for (const s of [-1, 1]) { beam(p, [s * 0.62, 0.55, -0.62], [s * 0.62, 0.57, 0.62], 0.07, s, GREY); beam(p, [-0.66, 0.66, s * 0.45], [0.66, 0.67, s * 0.45], 0.065, s + 2, DARK); }
    // Tønna er av staver, buet på midten.
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832; const [c, s] = [Math.cos(a), Math.sin(a)]; const at = (r, y) => [r * c, y, -0.22 + r * s]; const w = 0.092; const tint = shade(i % 3 ? BARK : GREY, 0.85 + 0.35 * roll(i)); p.tube(at(0.37, 0.72), at(0.45, 1.12), w, tint, 6); p.tube(at(0.45, 1.12), at(0.37, 1.52), w, tint, 6); }
    for (const [y, r] of [[0.8, 0.475], [1.12, 0.545], [1.44, 0.475]]) p.as(IRON).add(new THREE.TorusGeometry(r, 0.02, 5, 22).rotateX(Math.PI / 2), at4(0, y, -0.22), RUST, 0.4);
    p.add(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 18), at4(0, 1.46, -0.22), [HOT, 2, 0.45], 0.1); // vannet i den
    // Røret går ut foran, og munningen er en trakt.
    const q = p.as(IRON);
    q.tube([0, 0.86, 0.2], [0, 1.0, 0.44], 0.085, COPPER, 12); q.tube([0, 1.0, 0.44], [0, 1.52, 0.56], 0.085, VERDI, 12);
    q.tube([0, 1.52, 0.5], [0, 1.72, 1.12], 0.075, COPPER, 12); q.tube([0, 1.72, 1.12], [0, 1.78, 1.32], 0.07, BRASS, 14, 0.13);
    for (const [a, b] of [[[0, 1.0, 0.42], [0, 1.02, 0.47]], [[0, 1.5, 0.52], [0, 1.55, 0.6]], [[0, 1.68, 1.0], [0, 1.7, 1.07]]]) q.tube(a, b, 0.115, BRASS, 12);
    cog(p, [0.48, 1.08, 0.36], 0.24, 10, 0.05, BRASS);
    q.tube([0.1, 1.08, 0.36], [0.5, 1.08, 0.36], 0.03, STEEL, 8);
    beam(p, [-0.3, 1.0, 0.36], [-0.72, 1.45, 0.3], 0.035, 3, GREY); // pumpehåndtaket
    for (const s of [-1, 1]) sheet(p, [s * 0.16, 1.86, 0.92], [s * 0.6, 1.76, 0.8], [s * 0.56, 1.24, 0.8], [s * 0.14, 1.2, 0.92], s + 4, VERDI);
    for (let i = 0; i < 2; i++) sack(p, [-0.6 + i * 0.55, -0.02, -0.72], 0.1, i * 4);
    rag(p, (u, v) => [-0.4 + 0.5 * u, 1.5 - 0.42 * v, -0.62 - 0.12 * v], [0.45, 0.8, 1.1], { wide: 4, tall: 4, torn: 0.35, seed: 3 });
  },
  storm(p) { // en totem av en tykk stamme med to utskårne ansikter, kobbervinger, og en krone av kobber rundt en lysende stein
    p.tube([0, -0.1, 0], [0, 2.05, 0], 0.3, shade(BARK, 1.05), 16, 0.25);
    for (const [y, big, mad] of [[0.62, 1, 0], [1.45, 0.92, 1]]) {
      const z = 0.27 * (1 - 0.06 * mad);
      p.as(STONE).box([0, y + 0.17 * big, z], [0.52 * big, 0.09, 0.12], { tint: shade(DARK, 0.8), turn: new THREE.Matrix4().makeRotationX(0.2), skew: 0.15, seed: y }); // brynene
      for (const s of [-1, 1]) { p.as(IRON).add(new THREE.CylinderGeometry(0.1 * big, 0.1 * big, 0.06, 14).rotateX(Math.PI / 2), at4(s * 0.13 * big, y + 0.05, z), COPPER, 0.2); p.add(new THREE.SphereGeometry(0.058 * big, 12, 8), at4(s * 0.13 * big, y + 0.05, z + 0.035), [HOT, 1, 0.3], 0.1); }
      p.box([0, y - 0.03, z + 0.04], [0.09, 0.2 * big, 0.12], { tint: shade(RAW, 0.75), skew: 0.2, seed: 5 });
      p.box([0, y - 0.21 * big, z - 0.01], [0.38 * big, 0.12, 0.08], { tint: [0.08, 0.05, 0.05] });
      for (let i = 0; i < 6; i++) put(p, new THREE.ConeGeometry(0.03, 0.1, 5).rotateX(i % 2 ? 0 : Math.PI), (i - 2.5) * 0.062 * big, y - 0.21 * big + (i % 2 ? -0.02 : 0.025), z + 0.04, [2.1, 1.9, 1.5]);
      hoop(p, [0, y + 0.32, 0], [0, y + 0.38, 0], 0.3 - 0.02 * mad, y);
    }
    // Vingene er kobberplater med ribber.
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const [y, far] = [1.78 - i * 0.13, 0.98 - i * 0.15]; p.as(IRON).quad(...(s > 0 ? [[0.2, y - 0.09, 0], [far, y + 0.16 - i * 0.05, -0.08], [far * 0.95, y + 0.3 - i * 0.05, -0.08], [0.2, y + 0.06, 0]] : [[-far, y + 0.16 - i * 0.05, -0.08], [-0.2, y - 0.09, 0], [-0.2, y + 0.06, 0], [-far * 0.95, y + 0.3 - i * 0.05, -0.08]]), shade(i % 2 ? VERDI : COPPER, 0.9)); p.as(IRON).tube([s * 0.2, y, -0.02], [s * far, y + 0.23 - i * 0.05, -0.1], 0.022, BRASS, 6, 0.01); }
    // Krona: seks horn av kobber som bøyer seg inn mot steinen.
    for (const [x, , z] of around(6, 1)) { const q = p.as(IRON); q.tube([x * 0.2, 2.0, z * 0.2], [x * 0.38, 2.24, z * 0.38], 0.032, COPPER, 7); q.tube([x * 0.38, 2.24, z * 0.38], [x * 0.33, 2.52, z * 0.33], 0.028, COPPER, 7); q.tube([x * 0.33, 2.52, z * 0.33], [x * 0.16, 2.68, z * 0.16], 0.024, BRASS, 7, 0.004); }
    for (const y of [2.06, 2.16]) p.as(IRON).add(new THREE.TorusGeometry(0.25 + (y - 2.06), 0.02, 6, 20).rotateX(Math.PI / 2), at4(0, y, 0), BRASS, 0.3);
    p.add(new THREE.OctahedronGeometry(0.19, 1), new THREE.Matrix4().makeScale(0.85, 1.3, 0.85).setPosition(0, 2.38, 0), [HOT, 1, 0.12], 0.1);
    for (const [x, , z, a] of around(7, 0.5)) p.as(STONE).add(new THREE.DodecahedronGeometry(0.17 + 0.08 * roll(a), 0), new THREE.Matrix4().makeRotationY(a * 3).setPosition(x, 0.02, z), shade(ROCK, 0.5 + 0.3 * roll(a * 5)), 0.4);
    for (const s of [-1, 1]) rag(p, (u, v) => [s * (0.3 + 0.1 * u), 1.12 - 0.6 * v, 0.12 - 0.26 * u], BLOOD, { wide: 2, tall: 5, torn: 0.4, seed: s + 3 });
    p.as(IRON).tube([0.27, 1.1, -0.12], [0.5, -0.05, -0.4], 0.016, COPPER, 5);
  },
  bigbow(p) { // en ballista: en bue av hele stokker på en vogn med hjul, og et spyd så langt som en ape. Den peker langs z
    for (const s of [-1, 1]) { beam(p, [s * 0.3, 0.42, -0.85], [s * 0.3, 0.44, 0.75], 0.09, s, BARK); beam(p, [s * 0.3, 0.45, 0.42], [s * 0.2, 1.36, 0.2], 0.075, s + 2, GREY); beam(p, [s * 0.3, 0.45, -0.6], [s * 0.2, 1.3, -0.1], 0.065, s + 5, DARK); }
    for (const s of [-1, 1]) for (const z of [-0.6, 0.52]) {
      const [x, r] = [s * 0.5, 0.4];
      p.as(IRON).add(new THREE.TorusGeometry(r, 0.032, 6, 20).rotateY(Math.PI / 2), at4(x, 0.38, z), RUST, 0.4);
      p.add(new THREE.TorusGeometry(r - 0.05, 0.04, 6, 20).rotateY(Math.PI / 2), at4(x, 0.38, z), shade(BARK, 1.2), 0.4);
      for (let i = 0; i < 3; i++) { const a = i * 1.047 + z; p.tube([x, 0.38 + 0.34 * Math.cos(a), z + 0.34 * Math.sin(a)], [x, 0.38 - 0.34 * Math.cos(a), z - 0.34 * Math.sin(a)], 0.026, GREY, 6); }
      p.as(IRON).tube([x - 0.06, 0.38, z], [x + 0.07, 0.38, z], 0.075, STEEL, 10);
    }
    for (const z of [-0.6, 0.52]) p.as(IRON).tube([-0.5, 0.38, z], [0.5, 0.38, z], 0.03, STEEL, 7);
    // Løpet, med renne og beslag.
    for (const s of [-1, 1]) beam(p, [s * 0.075, 1.38, -1.05], [s * 0.075, 1.62, 1.1], 0.07, s + 8, GREY);
    for (const t of [0.08, 0.4, 0.72, 0.95]) p.as(IRON).box([0, 1.38 + 0.24 * t - 0.01, -1.05 + 2.15 * t], [0.34, 0.12, 0.07], { tint: t > 0.9 ? STEEL : RUST });
    // Buen: tre lag på hver side, surret, med horn ytterst.
    for (const s of [-1, 1]) {
      const [a, b, c, d] = [[0, 1.62, 0.98], [s * 0.62, 1.66, 0.92], [s * 1.12, 1.68, 0.6], [s * 1.36, 1.7, 0.22]];
      p.tube(a, b, 0.105, shade(BARK, 1.25), 9, 0.085); p.tube(b, c, 0.085, shade(GREY, 1.0), 9, 0.062); p.tube(c, d, 0.062, shade(RAW, 0.8), 8, 0.035);
      p.as(IRON).tube([a[0], a[1], a[2] + 0.09], [b[0], b[1], b[2] + 0.09], 0.035, STEEL, 7); p.as(IRON).tube([b[0], b[1], b[2] + 0.09], [c[0] + s * 0.06, c[1], c[2] + 0.07], 0.033, RUST, 7, 0.02);
      for (const t of [0.3, 0.85]) bind(p, [s * 0.62 * t, 1.62 + 0.04 * t, 0.98 - 0.06 * t], 0.115, 'x', t + s);
      bind(p, c, 0.08, 'x', s); p.as(IRON).tube(d, [s * 1.46, 1.74, 0.1], 0.04, BRASS, 7, 0.01);
      p.tube([d[0], d[1], d[2]], [0, 1.5, -0.62], 0.016, CORD, 6);
    }
    // Spydet ligger klart.
    stake(p, [0, 1.52, -0.62], [0, 1.76, 1.3], 0.038, 2, RAW, 8);
    p.as(IRON).add(new THREE.ConeGeometry(0.085, 0.42, 6).rotateX(Math.PI / 2 - 0.12), at4(0, 1.79, 1.46), STEEL, 0.15);
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 1.57; p.as(CLOTH).quad([0, 1.53, -0.56], [0.13 * Math.cos(a), 1.53 + 0.13 * Math.sin(a), -0.6], [0.13 * Math.cos(a), 1.56 + 0.13 * Math.sin(a), -0.32], [0, 1.57, -0.24], BLOOD); }
    cog(p, [0.27, 1.32, -0.82], 0.17, 9, 0.05);
    p.as(IRON).tube([-0.34, 1.32, -0.82], [0.36, 1.32, -0.82], 0.028, STEEL, 7);
    p.as(IRON).tube([0.36, 1.32, -0.82], [0.38, 1.56, -0.92], 0.022, STEEL, 6);
    skull(p, [0, 1.28, 0.72], 0, 0.62);
    for (let i = 0; i < 4; i++) stake(p, [-0.62 - 0.05 * i, 0, -0.72 + 0.05 * i], [-0.5 - 0.04 * i, 1.6, -0.86], 0.024, i, GREY, 6);
  },
  mill(p) { // skrapkverna: en trakt av bølgeblikk over to valser, et stort hjul på siden og en haug med skrap foran
    for (const [x, , z] of around(4, 0.78, 0, 0.785)) beam(p, [x * 1.12, -0.08, z * 1.12], [x, 1.42, z], 0.085, x * 3 + z, BARK);
    for (const s of [-1, 1]) { beam(p, [-0.72, 1.18, s * 0.55], [0.72, 1.2, s * 0.55], 0.07, s, GREY); beam(p, [s * 0.55, 0.42, -0.68], [s * 0.55, 0.44, 0.68], 0.06, s + 4, DARK); }
    const [low, top] = [around(4, 0.42, 1.12, 0.785), around(4, 0.98, 1.92, 0.785)];
    for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; const v = (a) => a.slice(0, 3); sheet(p, v(top[k]), v(top[i]), v(low[i]), v(low[k]), i * 3, i % 2 ? STEEL : TARP); sheet(p, v(top[i]), v(top[k]), v(low[k]), v(low[i]), i * 3 + 1, RUST); p.as(IRON).tube(v(top[i]), v(top[k]), 0.035, RUST, 7); }
    for (const z of [-0.16, 0.16]) { p.as(IRON).tube([-0.5, 0.98, z], [0.5, 0.98, z], 0.15, STEEL, 12); for (let i = 0; i < 12; i++) for (const x of [-0.3, 0, 0.3]) { const a = i * 0.5236 + x; put(p.as(IRON), new THREE.ConeGeometry(0.03, 0.08, 4).rotateX(a), x, 0.98 + 0.17 * Math.cos(a), z + 0.17 * Math.sin(a), RUST); } }
    // Skrapet i trakten, og renna det kommer ut av.
    for (let i = 0; i < 10; i++) { const a = i * 2.4; const r = 0.12 + 0.05 * (i % 6); p.as(IRON).box([r * Math.cos(a), 1.62 + 0.03 * (i % 4), r * Math.sin(a)], [0.3, 0.03 + 0.05 * (i % 2), 0.17], { turn: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i, i * 2, i * 0.7)), tint: shade(i % 3 ? RUST : STEEL, 0.8 + 0.5 * roll(i)) }); }
    sheet(p, [-0.32, 0.78, 0.2], [0.32, 0.78, 0.2], [0.36, 0.22, 1.0], [-0.36, 0.22, 1.0], 5);
    for (let i = 0; i < 15; i++) { const a = i * 2.4; const r = 0.1 * Math.sqrt(i) * 1.1; const y = 0.24 - 0.35 * r + 0.05 * roll(i); if (i % 3) p.as(IRON).box([r * Math.cos(a), y, 1.16 + r * 0.7 * Math.sin(a)], [0.18, 0.05, 0.12], { turn: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i, i, i * 2)), tint: shade(i % 2 ? RUST : STEEL, 0.9 + 0.4 * roll(i)) }); else p.as(IRON).add(new THREE.TorusGeometry(0.07, 0.028, 5, 6), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i * 1.3, i, 0)).setPosition(r * Math.cos(a), y + 0.03, 1.16 + r * 0.7 * Math.sin(a)), BRASS, 0.3); }
    p.as(IRON).tube([0.5, 0.98, -0.16], [0.98, 0.98, -0.16], 0.04, STEEL, 8);
    stake(p, [-0.7, 1.3, -0.6], [-0.76, 2.75, -0.62], 0.045, 4, GREY);
    rag(p, (u, v) => [-0.74 + 0.62 * u, 2.62 - 0.36 * v * (1 - 0.3 * u), -0.62 + 0.05 * Math.sin(u * 5)], [2.4, 1.3, 0.2], { wide: 5, tall: 3, torn: 0.35, seed: 6 });
  },
  drum(p) { // krigstromma: en diger tromme på skrå i en ramme, med skinn, surring og horn
    for (const s of [-1, 1]) { beam(p, [s * 0.98, -0.1, 0.35], [s * 0.72, 1.55, -0.1], 0.09, s, BARK); beam(p, [s * 0.95, -0.1, -0.62], [s * 0.76, 1.3, -0.05], 0.08, s + 3, GREY); bind(p, [s * 0.74, 1.34, -0.06], 0.13, 'x', s); }
    beam(p, [-1.0, 0.16, -0.5], [1.0, 0.18, -0.5], 0.075, 5, DARK); beam(p, [-0.98, 0.16, 0.28], [0.98, 0.18, 0.28], 0.075, 6, DARK);
    const tilt = new THREE.Matrix4().makeRotationX(0.95).setPosition(0, 0.95, 0);
    const to = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(tilt).toArray();
    p.tube(to(0, -0.4, 0), to(0, 0.05, 0), 0.5, shade(BARK, 1.35), 22, 0.66); p.tube(to(0, 0.05, 0), to(0, 0.36, 0), 0.66, shade(BARK, 1.35), 22, 0.62);
    p.as(CLOTH).add(new THREE.CylinderGeometry(0.62, 0.65, 0.05, 26), tilt.clone().multiply(at4(0, 0.385, 0)), [2.15, 1.7, 1.15], 0.3);
    p.as(CLOTH).add(new THREE.CylinderGeometry(0.26, 0.26, 0.052, 20), tilt.clone().multiply(at4(0, 0.388, 0)), BLOOD, 0.3);
    p.as(CLOTH).add(new THREE.CylinderGeometry(0.16, 0.16, 0.055, 18), tilt.clone().multiply(at4(0, 0.39, 0)), [2.15, 1.7, 1.15], 0.3);
    p.as(IRON).add(new THREE.TorusGeometry(0.655, 0.03, 6, 26).rotateX(Math.PI / 2), tilt.clone().multiply(at4(0, 0.33, 0)), RUST, 0.3);
    for (let i = 0; i < 18; i++) { const [a, b] = [i, i + 0.5].map((k) => (k / 18) * 6.2832); p.rod(to(0.66 * Math.cos(a), 0.33, 0.66 * Math.sin(a)), to(0.57 * Math.cos(b), -0.22, 0.57 * Math.sin(b)), 0.012, CORD, 4); p.rod(to(0.57 * Math.cos(b), -0.22, 0.57 * Math.sin(b)), to(0.66 * Math.cos(a + 0.349), 0.33, 0.66 * Math.sin(a + 0.349)), 0.012, CORD, 4); }
    skull(p, [0, 1.78, -0.42], 0, 0.95);
    beam(p, [0, 0.1, -0.52], [0, 1.72, -0.5], 0.06, 7, GREY);
    for (const s of [-1, 1]) { p.tube([s * 1.02, 0.4, 0.2], [s * 0.88, 1.16, 0.3], 0.03, GREY, 8); p.as(CLOTH).add(new THREE.SphereGeometry(0.1, 12, 8), at4(s * 0.87, 1.22, 0.31), BLOOD, 0.3); rag(p, (u, v) => [s * (0.78 + 0.05 * u), 1.5 - 0.5 * v, -0.14 + 0.24 * u], TARP, { wide: 2, tall: 4, torn: 0.4, seed: s + 5 }); }
  },
  camp(p) { // leirbålet: stein i ring, kubber, en gryte i tre bein og stokker å sitte på. Flammene settes på i forsvar.js
    for (const [x, , z, a] of around(11, 0.52)) p.as(STONE).add(new THREE.DodecahedronGeometry(0.13 + 0.05 * roll(a), 0), new THREE.Matrix4().makeRotationY(a * 5).setPosition(x, 0.05, z), shade(ROCK, 0.45 + 0.3 * roll(a * 3)), 0.4);
    p.add(new THREE.CylinderGeometry(0.46, 0.5, 0.05, 16), at4(0, 0.02, 0), [0.16, 0.12, 0.1], 0.4);
    for (const [x, , z, a] of around(6, 0.36)) { p.tube([x, 0.05, z], [-x * 0.15, 0.32, -z * 0.15], 0.055, shade(DARK, 0.5 + 0.4 * roll(a)), 7); p.tube([-x * 0.05, 0.27, -z * 0.05], [-x * 0.15, 0.32, -z * 0.15], 0.058, [6, 1.6, 0.3], 7); }
    for (const [x, , z, a] of around(3, 0.72, 0, 0.5)) stake(p, [x, -0.05, z], [x * -0.1, 1.72, z * -0.1], 0.042, a, GREY, 7);
    bind(p, [0, 1.52, 0], 0.09, 'y', 2);
    p.as(IRON).tube([0, 1.5, 0], [0, 1.08, 0], 0.012, STEEL, 5);
    p.as(IRON).add(new THREE.SphereGeometry(0.25, 16, 8, 0, 6.2832, 1.35, 1.8), at4(0, 0.98, 0), [0.3, 0.28, 0.3], 0.2);
    p.as(IRON).add(new THREE.TorusGeometry(0.245, 0.022, 6, 20).rotateX(Math.PI / 2), at4(0, 1.03, 0), RUST, 0.3);
    p.as(IRON).add(new THREE.TorusGeometry(0.24, 0.012, 5, 12, Math.PI), at4(0, 1.03, 0), STEEL, 0.3);
    p.add(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 16), at4(0, 1.0, 0), [2.6, 1.2, 0.3], 0.2);
    for (const [a, r] of [[2.4, 1.12], [4.3, 1.12]]) { const [x, z] = [r * Math.cos(a), r * Math.sin(a)]; const [u, w] = [-Math.sin(a) * 0.48, Math.cos(a) * 0.48]; beam(p, [x - u, 0.16, z - w], [x + u, 0.17, z + w], 0.17, a, BARK, 11); }
    rag(p, (u, v) => { const a = 4.3; const [x, z] = [1.12 * Math.cos(a), 1.12 * Math.sin(a)]; const s = (u - 0.5) * 0.5; return [x - Math.sin(a) * s + Math.cos(a) * (v - 0.5) * 0.42, 0.35 - 0.7 * (v - 0.5) ** 2, z + Math.cos(a) * s + Math.sin(a) * (v - 0.5) * 0.42]; }, [2.0, 0.55, 0.3], { wide: 4, tall: 6, torn: 0.12, seed: 8 });
    for (let i = 0; i < 5; i++) p.tube([0.98 + 0.13 * (i % 3), 0.09 + (i > 2 ? 0.15 : 0), 0.2 + (i > 2 ? 0.06 : 0)], [1.02 + 0.13 * (i % 3), 0.09 + (i > 2 ? 0.15 : 0), 0.78], 0.075, shade(i % 2 ? BARK : GREY, 0.9), 8);
  },
  forge(p) { // smia: en ovn av stein med pipe, ambolt på en stubbe, belg, og et tak av bølgeblikk
    for (let y = 0; y < 5; y++) for (const [x, , z, a] of around(9, 0.5 - y * 0.035, 0, y * 0.35)) { if (y < 3 && y > 0 && z > 0.3 && Math.abs(x) < 0.34) continue; p.as(STONE).add(new THREE.DodecahedronGeometry(0.17 + 0.03 * roll(a + y), 0), new THREE.Matrix4().makeRotationY(a * 4 + y).setPosition(x - 0.42, 0.1 + y * 0.225, z - 0.3), shade(ROCK, 0.45 + 0.35 * roll(a * 3 + y)), 0.5); }
    p.add(new THREE.SphereGeometry(0.36, 14, 10), at4(-0.42, 0.42, -0.24), [HOT, 0, 0.42], 0.3); // gløden inni
    p.as(IRON).tube([-0.42, 1.05, -0.32], [-0.42, 1.3, -0.34], 0.34, RUST, 14, 0.17); p.as(IRON).tube([-0.42, 1.3, -0.34], [-0.46, 2.75, -0.36], 0.15, RUST, 12, 0.13);
    for (const y of [1.6, 2.2]) hoop(p, [-0.44, y, -0.35], [-0.445, y + 0.06, -0.35], 0.155, y);
    p.as(IRON).add(new THREE.ConeGeometry(0.25, 0.16, 12), at4(-0.46, 2.92, -0.36), RUST, 0.3);
    p.tube([0.48, -0.1, 0.35], [0.48, 0.46, 0.35], 0.24, shade(BARK, 1.1), 13, 0.21); p.tube([0.48, 0.455, 0.35], [0.48, 0.47, 0.35], 0.205, RAW, 13);
    const q = p.as(IRON);
    q.box([0.48, 0.51, 0.35], [0.3, 0.09, 0.2], { tint: STEEL }); q.box([0.48, 0.6, 0.35], [0.16, 0.12, 0.13], { tint: STEEL }); q.box([0.48, 0.71, 0.35], [0.42, 0.12, 0.19], { tint: shade(STEEL, 1.25) }); q.tube([0.68, 0.71, 0.35], [0.95, 0.75, 0.35], 0.075, shade(STEEL, 1.15), 10, 0.01);
    q.box([0.42, 0.785, 0.35], [0.46, 0.025, 0.055], { tint: [HOT, 0, 0.3], turn: new THREE.Matrix4().makeRotationY(0.25) }); // et glødende blad
    p.tube([0.62, 0.82, 0.62], [0.55, 0.8, 0.28], 0.018, GREY, 7); q.box([0.55, 0.83, 0.28], [0.17, 0.09, 0.09], { tint: STEEL });
    for (const [x, z] of [[-1.05, 0.62], [1.05, 0.62], [-1.05, -0.8], [1.05, -0.8]]) { beam(p, [x, -0.1, z], [x, z > 0 ? 2.25 : 1.75, z], 0.07, x + z, z > 0 ? BARK : GREY); bind(p, [x, z > 0 ? 2.12 : 1.62, z], 0.075, 'y', x + z); }
    for (const [x, k] of [[-0.05, 1], [0.38, 4], [0.82, 7]]) { const w = 0.45; sheet(p, [x + w - 0.05, 2.32, 0.85], [x - 0.02, 2.32, 0.85], [x - 0.02, 1.76, -0.98], [x + w - 0.05, 1.76, -0.98], k, k === 4 ? TARP : STEEL); sheet(p, [x - 0.02, 2.3, 0.85], [x + w - 0.05, 2.3, 0.85], [x + w - 0.05, 1.74, -0.98], [x - 0.02, 1.74, -0.98], k, RUST); }
    beam(p, [-1.15, 2.2, 0.62], [1.18, 2.22, 0.62], 0.06, 2, DARK); beam(p, [-1.15, 1.7, -0.8], [1.18, 1.72, -0.8], 0.06, 3, DARK);
    // Verktøyet henger på bjelken bak, og belgen ligger ved ovnen.
    for (let i = 0; i < 4; i++) { const x = 0.15 + i * 0.24; q.tube([x, 1.62, -0.74], [x, 1.2 - 0.08 * (i % 2), -0.74], 0.017, i % 2 ? RUST : STEEL, 6); q.box([x, 1.18 - 0.08 * (i % 2), -0.74], [i % 2 ? 0.06 : 0.16, 0.1, 0.05], { tint: STEEL }); }
    for (let i = 0; i < 5; i++) p.as(CLOTH).tube([0.14 + i * 0.075, 0.42, -0.42], [0.2 + i * 0.075, 0.42, -0.42], 0.1 + 0.03 * i, shade([1.3, 0.75, 0.45], i % 2 ? 0.75 : 1.1), 10, 0.13 + 0.03 * i);
    p.tube([0.53, 0.42, -0.42], [0.56, 0.42, -0.42], 0.27, GREY, 12); q.tube([-0.05, 0.42, -0.4], [0.16, 0.42, -0.42], 0.03, STEEL, 7, 0.05);
    for (const s of [0, 1]) stake(p, [0.34 + s * 0.16, -0.05, -0.42], [0.34 + s * 0.16, 0.3, -0.42], 0.04, s, DARK, 6);
  },
};

// Alle tårnene og bygningene i ett mesh. Hver plass har et sete, og setet sier hvor den står akkurat nå.
export class Works {
  // forms er tegningene, seats er hvor mange som kan stå samtidig, og material er det samme som resten av forsvaret bruker.
  constructor(forms, seats, material) {
    Object.assign(this, { forms, seats, made: {}, kinds: null });
    const m = material.clone();
    this.place = Array.from({ length: seats }, () => new THREE.Vector4());
    this.turn = Array.from({ length: seats }, () => new THREE.Vector4(0, 0, 0, 1));
    this.tone = new Float32Array(seats);
    m.uniforms = { ...material.uniforms, uPlace: { value: this.place }, uTurn: { value: this.turn }, uTone: { value: this.tone } };
    m.vertexShader = m.vertexShader.replace('attribute vec4 place, turn; attribute float tone;', `attribute float seat; uniform vec4 uPlace[${seats}], uTurn[${seats}]; uniform float uTone[${seats}];\n#define place uPlace[int(seat + 0.5)]\n#define turn uTurn[int(seat + 0.5)]\n#define tone uTone[int(seat + 0.5)]\n`);
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), m);
    this.mesh.frustumCulled = false;
    this.clear();
  }

  clear() { for (const p of this.place) p.w = 0; this.on = Array(this.seats).fill(null); }

  put(seat, kind, x, y, z, turn, size, tone) {
    this.on[seat] = kind;
    this.place[seat].set(x, y, z, size);
    this.turn[seat].copy(turn);
    this.tone[seat] = tone;
  }

  // Etter at alle er satt. Bare setene som er i bruk, tegnes, og haugen bygges på nytt når det er noe nytt på dem.
  done() {
    const now = this.on.join();
    this.mesh.visible = this.on.some(Boolean);
    if (now === this.kinds || !this.mesh.visible) return;
    this.kinds = now;
    const parts = this.on.flatMap((kind, seat) => (kind ? [{ seat, g: (this.made[kind] ??= this.make(kind)) }] : []));
    const g = new THREE.BufferGeometry();
    const all = parts.reduce((n, { g: o }) => n + o.attributes.position.count, 0);
    for (const [name, a] of Object.entries(parts[0].g.attributes)) {
      const list = new Float32Array(all * a.itemSize);
      let k = 0;
      for (const { g: o } of parts) { list.set(o.attributes[name].array, k); k += o.attributes[name].array.length; }
      g.setAttribute(name, new THREE.BufferAttribute(list, a.itemSize));
    }
    const seat = new Float32Array(all);
    const index = new Uint32Array(parts.reduce((n, { g: o }) => n + o.index.count, 0));
    let [k, n] = [0, 0];
    for (const { seat: s, g: o } of parts) {
      seat.fill(s, k, k + o.attributes.position.count);
      for (let i = 0; i < o.index.count; i++) index[n++] = o.index.array[i] + k;
      k += o.attributes.position.count;
    }
    g.setAttribute('seat', new THREE.BufferAttribute(seat, 1));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
  }

  make(kind) { const p = new Pile(); this.forms[kind](p); return p.geometry(); }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
