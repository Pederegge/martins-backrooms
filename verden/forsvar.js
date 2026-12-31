// Forsvaret i Build to survive: feller og murer på stiene, tårn ved siden av, og de store stokkene som henger i portene.
// Plassene er faste, se borg.js. Alt betales med bananer. Det du har, kan gjøres sterkere to ganger, og den siste gangen velger du en av to utgaver.
// Slår du på et tårn med klubba, skyter det fortere en stund, og en mur blir hel igjen. En brannpil i honningen setter fyr på den.
import * as THREE from 'three';
import { BENCH, FIRST_SLOT, HANG, KNOBS, LANES, SLOTS } from './borg.js';
import { licks } from './borgvaapen.js';
import { reach as toss } from './kokos.js';
import { BARK, BLOOD, CORD, DARK, GREY, IRON, ROCK, RUST, STEEL, STONE, SYRUP, barbs, beam, bind, hoop, rag, rough, sack, shade, sheet, stake } from './raavirke.js';
import { Pile } from './ruinlys.js';
import { gap, roll } from './smaatt.js';
import { ground } from './villmark.js';

// power er hvor mye det gjør, og blir ganget opp for hvert nivå. every er sekunder mellom skuddene, og far hvor langt det rekker. ends er de to siste utgavene.
export const GEAR = {
  spikes: { name: 'SPIKES', note: 'Hurts feet', price: 20, path: true, power: 0.6, far: 1.35, ends: [{ key: 'ild', name: 'FIRE PIT', note: 'Sets them on fire', art: 'fire' }, { key: 'mer', name: 'BIG SPIKES', note: 'Hurts double', art: 'spikes' }] },
  honey: { name: 'HONEY', note: 'Slows them', price: 15, path: true, power: 0.5, far: 1.9, ends: [{ key: 'bier', name: 'HONEY BEES', note: 'They sting!', art: 'bee' }, { key: 'mer', name: 'SUPER STICKY', note: 'Almost stuck', art: 'honey' }] },
  wall: { name: 'WALL', note: 'Stops them', price: 25, path: true, power: 12, ends: [{ key: 'torn', name: 'THORN WALL', note: 'Hits back', art: 'spikes' }, { key: 'mer', name: 'GIANT WALL', note: 'Twice as strong', art: 'wall' }] },
  coconuts: { name: 'COCONUTS', note: 'Hits many', price: 35, power: 0.9, every: 3.1, far: 12, ends: [{ key: 'ild', name: 'FIRE NUTS', note: 'Burns them', art: 'fire' }, { key: 'mer', name: 'BIG BOOM', note: 'Hits even more', art: 'coconuts' }] },
  darts: { name: 'DARTS', note: 'Fast shots', price: 30, power: 0.45, every: 1.25, far: 11, ends: [{ key: 'tre', name: 'TRIPLE DARTS', note: 'Three at once', art: 'darts' }, { key: 'sov', name: 'SLEEPY DARTS', note: 'Slows them', art: 'sleep' }] },
};
const KINDS = Object.keys(GEAR);
const LEVELS = 3;
const MORE = 0.6;        // så mye mer for hvert nivå
const BACK = 0.6;        // så mye av prisen får du igjen når du tar noe ned
const PEP = 8;           // sekunder et tårn skyter dobbelt så fort når du har slått på det
const FIX = 0.25;        // så mye av muren kommer tilbake for hvert slag
const LIT = 5;           // sekunder honningen brenner
const BURNS = 2.5;       // sekunder de brenner etterpå
const DOZE = 1.6;        // sekunder de er trøtte etter en pil
const STING = 0.35;      // det biene gjør i sekundet
const GOLDS = 26;        // nøttene i reiret, dem som bæres og dem i lufta
const SHARP = 0.8;       // sekunder mellom hvert stikk
const MANY = 8;          // skudd i lufta samtidig, av hvert slag
const RELOAD = 18;       // sekunder før stokken henger klar igjen
const [ROLL, FALL] = [8.5, 0.34]; // farten på stokken, og sekunder den faller før den ruller
const LONG = 24;         // så langt ruller den
const CRUSH = 6;         // og så hardt treffer den
const [THICK, HALF] = [0.4, 1.45];
const HOLD = 0.24;       // så nær tauet må hånden være

const [PALE, SUNNY] = [[2.3, 1.75, 1.1], [2.7, 1.85, 0.4]];
const HUSK = [0.62, 0.36, 0.2];
const SOIL = [1.5, 0.95, 0.6];
const at4 = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const globe = (p, x, y, z, r, tint, flat = 1) => p.add(new THREE.SphereGeometry(r, 12, 8), new THREE.Matrix4().makeScale(1, flat, 1).setPosition(x, y, z), tint, 0.3);

const FORMS = {
  plate(p) { // plassen der noe kan stå: opprørt jord med stein rundt, tau mellom fire plugger og et malt kryss
    p.as(STONE).add(new THREE.CylinderGeometry(0.84, 0.98, 0.08, 18), at4(0, 0.03, 0), SOIL, 0.5);
    for (let i = 0; i < 13; i++) { const a = i * 0.483; p.as(STONE).add(new THREE.DodecahedronGeometry(0.1 + 0.06 * roll(i), 0), new THREE.Matrix4().makeRotationY(i).setPosition(0.93 * Math.cos(a), 0.05, 0.93 * Math.sin(a)), shade(ROCK, 0.5 + 0.35 * roll(i * 3)), 0.4); }
    for (let i = 0; i < 4; i++) {
      const [a, b] = [i, i + 1].map((k) => [0.8 * Math.cos(k * 1.571 + 0.785), 0.8 * Math.sin(k * 1.571 + 0.785)]);
      stake(p, [a[0], -0.05, a[1]], [a[0] * 1.03, 0.36, a[1] * 1.03], 0.035, i, GREY, 6);
      p.tube([a[0], 0.26, a[1]], [b[0], 0.26, b[1]], 0.012, SUNNY, 5);
    }
    for (const t of [0.785, -0.785]) p.add(new THREE.BoxGeometry(0.86, 0.03, 0.13).rotateY(t), at4(0, 0.075, 0), SUNNY, 0.3);
  },
  spikes(p) { // en grøft med svidde påler som peker mot dem, og jernpigger imellom
    p.as(STONE).add(new THREE.SphereGeometry(1, 14, 6), new THREE.Matrix4().makeScale(1.32, 0.13, 0.95), SOIL, 0.4);
    for (const z of [-0.45, 0.45]) beam(p, [-1.2, 0.15, z], [1.2, 0.17, z], 0.075, z, DARK, 7);
    for (let i = 0; i < 13; i++) {
      const [x, s] = [(i - 6) * 0.185, i % 2 ? 1 : -1];
      const tip = [x + 0.2 * (roll(i) - 0.5), 0.78 + 0.34 * roll(i * 3), s * (0.55 + 0.16 * roll(i * 5))];
      stake(p, [x, -0.05, s * -0.32], tip, 0.055 + 0.015 * roll(i * 7), i, i % 3 ? BARK : DARK);
      if (i % 3 === 0) bind(p, [x, 0.17, s * -0.2], 0.085, 'z', i);
    }
    for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.36; p.as(IRON).tube([x, 0, 0], [x + 0.06, 0.5 + 0.12 * roll(i), 0.1 * (roll(i * 2) - 0.5)], 0.026, STEEL, 5, 0.003); }
    barbs(p, [-1.2, 0.4, 0.5], [1.2, 0.4, 0.5], 0.08, 2);
    barbs(p, [-1.2, 0.4, -0.5], [1.2, 0.4, -0.5], 0.08, 6);
  },
  honey(p) { // en veltet tønne og en stor, klissete dam
    for (const [x, z, r] of [[0, 0, 1.25], [0.75, 0.55, 0.8], [-0.8, 0.35, 0.85], [0.35, -0.85, 0.75], [-0.6, -0.75, 0.7]]) p.as(SYRUP).add(new THREE.SphereGeometry(r, 14, 7), new THREE.Matrix4().makeScale(1, 0.07, 1).setPosition(x, 0.02, z), [3.0, 1.15, 0.08], 0.3);
    for (let i = 0; i < 9; i++) { const a = i * 0.698; p.box([-1.2, 0.32 + 0.26 * Math.sin(a), 0.26 * Math.cos(a)], [0.8, 0.045, 0.195], { turn: new THREE.Matrix4().makeRotationX(-a + Math.PI / 2), tint: shade(i % 2 ? BARK : GREY, 0.8) }); }
    for (const x of [-1.52, -1.2, -0.88]) p.as(IRON).add(new THREE.TorusGeometry(0.29, 0.022, 5, 16).rotateY(Math.PI / 2), at4(x, 0.32, 0), RUST, 0.4);
    p.as(SYRUP).add(new THREE.SphereGeometry(0.24, 12, 7), new THREE.Matrix4().makeScale(1.5, 0.75, 1).setPosition(-0.72, 0.13, 0), [3.4, 1.35, 0.1], 0.3);
    for (let i = 0; i < 5; i++) stake(p, [-0.4 + 0.35 * i, -0.02, 0.5 - 0.3 * (i % 3)], [-0.36 + 0.35 * i, 0.16 + 0.1 * roll(i), 0.52 - 0.3 * (i % 3)], 0.03, i, DARK, 5);
  },
  wall(p) { // tette, spisse stokker på tvers av stien, med jern på forsiden, sekker bak og påler som støtter
    for (let i = 0; i < 12; i++) {
      const x = (i - 5.5) * 0.283;
      stake(p, [x, -0.3, 0.05 * (i % 2)], [x + 0.05 * (roll(i) - 0.5), 1.42 + 0.36 * roll(i * 7), 0.05 * (i % 2)], 0.15, i * 3, i % 4 === 1 ? GREY : BARK, 8);
    }
    for (const [y, z] of [[0.42, 0.2], [1.05, 0.2], [0.5, -0.17], [1.1, -0.17]]) beam(p, [-1.78, y, z], [1.78, y + 0.04, z], 0.065, y, DARK);
    for (const x of [-1.25, -0.1, 1.2]) for (const y of [0.43, 1.07]) bind(p, [x, y, 0.1], 0.19, 'x', x + y);
    // To plater er spikret på ut mot dem.
    sheet(p, [-1.5, 0.98, 0.27], [-0.45, 0.92, 0.27], [-0.42, 0.12, 0.27], [-1.46, 0.08, 0.27], 2);
    sheet(p, [0.35, 1.3, 0.28], [1.05, 1.36, 0.28], [1.1, 0.6, 0.28], [0.4, 0.55, 0.28], 7, [0.62, 0.72, 0.42]);
    for (const x of [-1.55, -0.55, 0.5, 1.5]) stake(p, [x, 0.1, 0.05], [x * 1.04, 0.82, 0.85], 0.06, x, GREY);
    for (const x of [-1.2, 1.2]) beam(p, [x, 0, -0.95], [x, 1.1, -0.1], 0.07, x, BARK);
    for (let i = 0; i < 6; i++) sack(p, [-1.4 + 0.56 * i, -0.03, -0.42], 0, i * 3);
    for (let i = 0; i < 4; i++) sack(p, [-0.9 + 0.58 * i, 0.15, -0.4], 0, i * 5 + 40);
    barbs(p, [-1.75, 1.62, 0.12], [1.75, 1.66, 0.12], 0.1, 3);
  },
  coconuts(p) { // en kaster av rå stokker, med jernskål, motvekt av stein og tau. Den peker langs z
    for (const s of [-1, 1]) {
      beam(p, [s * 0.46, 0.12, -0.75], [s * 0.46, 0.12, 0.75], 0.1, s, BARK);
      beam(p, [s * 0.46, 0.1, -0.5], [s * 0.38, 1.42, 0.05], 0.075, s + 3, GREY); beam(p, [s * 0.46, 0.1, 0.6], [s * 0.38, 1.42, 0.05], 0.075, s + 5, BARK);
      bind(p, [s * 0.38, 1.34, 0.05], 0.11, 'y', s);
      p.as(IRON).box([s * 0.46, 0.13, 0.05], [0.24, 0.12, 0.3], { tint: RUST });
    }
    for (const z of [-0.62, 0.62]) beam(p, [-0.62, 0.2, z], [0.62, 0.2, z], 0.08, z, DARK);
    p.as(IRON).tube([-0.52, 1.36, 0.05], [0.52, 1.36, 0.05], 0.05, STEEL, 8);
    beam(p, [0, 0.62, 0.42], [0, 2.12, -0.55], 0.075, 2, GREY);
    for (const t of [0.25, 0.75]) hoop(p, [0, 0.62 + 1.5 * t, 0.42 - 0.97 * t], [0, 0.7 + 1.5 * t, 0.37 - 0.97 * t], 0.085, t);
    p.as(IRON).add(new THREE.SphereGeometry(0.28, 12, 6, 0, 6.283, 1.571, 1.571), at4(0, 2.22, -0.6), RUST, 0.3);
    globe(p, 0, 2.24, -0.6, 0.19, HUSK);
    // Et nett med stein som drar armen ned.
    for (const [x, y, z, r] of [[0, 0.5, 0.52, 0.17], [0.11, 0.38, 0.44, 0.13], [-0.1, 0.36, 0.54, 0.14]]) p.as(STONE).add(new THREE.DodecahedronGeometry(r, 0), at4(x, y, z), shade(ROCK, 0.65), 0.4);
    for (const x of [-0.12, 0.12]) p.tube([x, 0.3, 0.48], [x * 0.4, 0.78, 0.36], 0.016, CORD, 5);
    for (const [x, y, z] of [[0.78, 0.16, 0.4], [0.94, 0.16, 0.05], [0.82, 0.44, 0.22]]) globe(p, x, y, z, 0.17, HUSK);
    for (let i = 0; i < 3; i++) sack(p, [-0.86, -0.02 + 0.17 * i, 0.1 * (i % 2)], 1.57, i);
  },
  darts(p) { // en stor armbrøst av bladfjærer på tre bein, med skjold foran
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; beam(p, [Math.cos(a) * 0.66, -0.05, Math.sin(a) * 0.66], [Math.cos(a) * 0.1, 1.8, Math.sin(a) * 0.1], 0.07, i, i ? BARK : GREY); }
    for (const [y, r] of [[0.62, 0.45], [1.62, 0.2]]) for (let i = 0; i < 3; i++) { const [a, b] = [i, i + 1].map((k) => k * 2.094 + 0.5); p.tube([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y, Math.sin(b) * r], 0.032, DARK, 6); }
    bind(p, [0, 1.76, 0], 0.17, 'y', 2);
    beam(p, [0, 1.95, -0.55], [0, 1.95, 0.7], 0.08, 4, GREY);
    for (const z of [-0.35, 0.1, 0.5]) hoop(p, [0, 1.95, z], [0, 1.95, z + 0.07], 0.088, z);
    for (const s of [-1, 1]) {
      const q = p.as(IRON);
      for (const [k, w] of [[0, 1], [1, 0.72], [2, 0.45]]) { q.tube([0, 1.97 + k * 0.028, 0.54], [s * 0.45 * w, 2.0 + k * 0.028, 0.54 - 0.18 * w], 0.03, k ? STEEL : RUST, 6); if (w > 0.6) q.tube([s * 0.45 * w, 2.0 + k * 0.028, 0.54 - 0.18 * w], [s * 0.76 * w, 2.02 + k * 0.028, 0.54 - 0.46 * w], 0.026, k ? STEEL : RUST, 6, 0.014); }
      p.tube([s * 0.74, 2.02, 0.09], [0, 2.02, -0.32], 0.011, CORD, 5);
      sheet(p, [s * 0.1, 2.22, 0.66], [s * 0.42, 2.18, 0.58], [s * 0.4, 1.62, 0.58], [s * 0.1, 1.58, 0.66], s + 2, [0.62, 0.72, 0.42]);
    }
    stake(p, [0, 2.06, -0.32], [0, 2.06, 0.82], 0.02, 1, GREY, 6);
    for (let i = 0; i < 5; i++) stake(p, [0.3 + 0.05 * i, 0, -0.42], [0.22 + 0.05 * i, 0.95, -0.24], 0.018, i, GREY, 5);
  },
  log(p) { // stokken i porten, full av pigger av jern
    p.tube([-HALF, 0, 0], [HALF, 0, 0], THICK, shade(BARK, 1.1), 13);
    for (const s of [-1, 1]) { p.tube([s * HALF, 0, 0], [s * (HALF + 0.02), 0, 0], THICK * 0.9, shade(GREY, 1.25), 13); hoop(p, [s * 0.85, 0, 0], [s * 0.99, 0, 0], THICK + 0.03, s); }
    for (const x of [-0.3, 0.3]) bind(p, [x, 0, 0], THICK, 'x', x);
    for (let i = 0; i < 30; i++) { const a = i * 2.4; const x = -1.3 + (i % 7) * 0.433; if (Math.abs(Math.abs(x) - 0.92) < 0.1) continue; p.as(IRON).tube([x, Math.cos(a) * THICK * 0.9, Math.sin(a) * THICK * 0.9], [x, Math.cos(a) * (THICK + 0.27), Math.sin(a) * (THICK + 0.27)], 0.048, i % 3 ? STEEL : RUST, 6, 0.004); }
  },
  knob(p) { globe(p, 0, 0, 0, 0.13, BLOOD); p.tube([0, -0.13, 0], [0, -0.17, 0], 0.07, CORD, 8); p.tube([0, 0.12, 0], [0, 0.17, 0], 0.06, CORD, 8); },
  nut(p) { globe(p, 0, 0, 0, 0.17, HUSK); },
  gold(p) { // en gullkokosnøtt
    globe(p, 0, 0, 0, 0.2, [3.2, 2.0, 0.28], 0.94);
    for (const a of [0, 2.09, 4.19]) globe(p, 0.075 * Math.cos(a), 0.05 + 0.075 * Math.sin(a), 0.165, 0.035, [0.5, 0.26, 0.06]);
    for (const a of [0.3, 2.4, 4.5]) p.tube([0, 0.17, 0], [0.13 * Math.cos(a), 0.29, 0.13 * Math.sin(a)], 0.03, [0.7, 1.7, 0.35], 5, 0.004);
  },
  bench(p) { // arbeidsbenken: grove bord, en skrustikke og våpnene på en ramme bak
    for (const [x, z] of [[-0.7, -0.28], [0.7, -0.28], [-0.7, 0.28], [0.7, 0.28]]) beam(p, [x * 1.06, -0.1, z * 1.1], [x, 0.72, z], 0.07, x + z);
    for (let i = 0; i < 4; i++) p.box([0.03 * (roll(i) - 0.5), 0.77, -0.3 + i * 0.2], [1.8, 0.09, 0.185], { tint: shade(i % 2 ? GREY : BARK, 0.95), skew: 0.03, seed: i });
    for (const x of [-0.8, 0.8]) stake(p, [x, 0.7, -0.36], [x * 1.02, 1.95, -0.36], 0.05, x);
    beam(p, [-0.95, 1.7, -0.36], [0.95, 1.72, -0.36], 0.045, 3, DARK);
    for (const x of [-0.8, 0.8]) bind(p, [x, 1.7, -0.36], 0.06, 'y', x);
    for (let i = 0; i < 8; i++) { const [a, b] = [i, i + 1].map((k) => -1.1 + k * 0.275); p.tube([-0.62 + 0.36 * Math.cos(a), 1.25 + 0.4 * Math.sin(a), -0.3], [-0.62 + 0.36 * Math.cos(b), 1.25 + 0.4 * Math.sin(b), -0.3], 0.028, i === 3 || i === 4 ? CORD : GREY, 7); }
    p.tube([-0.457, 0.893, -0.3], [-0.457, 1.607, -0.3], 0.009, PALE, 5);
    p.tube([0.5, 0.9, -0.3], [0.5, 1.35, -0.3], 0.045, BARK, 8, 0.065);
    p.as(IRON).add(new THREE.IcosahedronGeometry(0.15, 1), at4(0.5, 1.45, -0.3), STEEL, 0.3);
    for (let i = 0; i < 8; i++) { const a = i * 0.785; p.as(IRON).tube([0.5 + 0.12 * Math.cos(a), 1.45 + 0.12 * Math.sin(a), -0.3], [0.5 + 0.23 * Math.cos(a), 1.45 + 0.23 * Math.sin(a), -0.28], 0.025, RUST, 5, 0.003); }
    p.as(IRON).box([0.62, 0.88, 0.12], [0.16, 0.13, 0.22], { tint: RUST });
    p.as(IRON).tube([0.62, 0.9, 0.2], [0.62, 0.9, 0.42], 0.018, STEEL, 6);
    p.as(IRON).tube([0.54, 0.9, 0.4], [0.7, 0.9, 0.4], 0.012, STEEL, 5);
    for (let i = 0; i < 4; i++) stake(p, [-0.25 + i * 0.06, 0.84, 0.28], [0.12 + i * 0.05, 0.84, -0.1], 0.014, i, GREY, 5);
    rag(p, (u, v) => [-0.75 + 0.45 * u, 0.83 - 0.35 * Math.max(0, v - 0.35), 0.16 + 0.27 * Math.min(1, v * 1.5)], [0.62, 0.72, 0.42], { wide: 3, tall: 5, torn: 0.2 });
  },
  flame(p) { // tunger av ild. Den blå fargen er hvor høyt oppe i tungen det er, og resten gjør FIRE
    for (const [n, [x, z, h, r]] of [[0, 0, 0.95, 0.2], [0.17, 0.06, 0.62, 0.13], [-0.15, 0.12, 0.72, 0.14], [0.03, -0.17, 0.55, 0.12]].entries()) {
      const g = new THREE.CylinderGeometry(1, 1, 1, 7, 5, true);
      const at = g.attributes.position;
      const tint = [];
      for (let i = 0; i < at.count; i++) {
        const t = at.getY(i) + 0.5;
        const wide = r * (t < 0.25 ? 0.7 + 1.2 * t : (1 - ((t - 0.25) / 0.75) ** 1.6)) + 0.002;
        at.setXYZ(i, x * (1 - 0.5 * t) + at.getX(i) * wide + 0.1 * t * Math.sin(t * 4 + n * 2), h * t, z * (1 - 0.5 * t) + at.getZ(i) * wide + 0.1 * t * Math.cos(t * 3.4 + n * 1.7));
        tint.push(HOT, 0, t);
      }
      g.computeVertexNormals();
      p.add(g, new THREE.Matrix4(), tint);
    }
  },
  lick(p) { licks(p, HOT); },
  crown(p) { // en revet fane på et spyd, over det som er blitt så sterkt det kan bli
    stake(p, [0, -0.3, 0], [0, 0.5, 0], 0.018, 1, GREY, 6);
    rag(p, (u, v) => [0.02 + 0.34 * u, 0.36 - 0.24 * v * (1 - 0.35 * u), 0.03 * Math.sin(u * 5)], SUNNY, { wide: 4, tall: 3, torn: 0.35, seed: 2, kind: 0 });
  },
  bee(p) { const dot = (x, y, z, r, tint, flat = 1) => p.add(new THREE.IcosahedronGeometry(r, 0), new THREE.Matrix4().makeScale(1, flat, 1).setPosition(x, y, z), tint, 0.3); dot(0, 0, 0, 0.065, [4, 2.6, 0.2]); dot(0, 0, -0.05, 0.05, [0.15, 0.1, 0.05]); for (const s of [-1, 1]) dot(s * 0.06, 0.05, 0, 0.05, PALE, 0.25); },
  mark(p) { // pila over en tom plass: her kan du bygge
    p.add(new THREE.ConeGeometry(0.3, 0.36, 4).rotateX(Math.PI), at4(0, 0.18, 0), [5, 3.4, 0.5], 0.2);
    p.add(new THREE.BoxGeometry(0.2, 0.34, 0.2).rotateY(Math.PI / 4), at4(0, 0.52, 0), [5, 3.4, 0.5], 0.2);
  },
  dart(p) { p.tube([0, 0, -0.3], [0, 0, 0.25], 0.016, GREY, 6); p.add(new THREE.ConeGeometry(0.045, 0.16, 5).rotateX(Math.PI / 2), at4(0, 0, 0.32), BLOOD, 0.3); },
};
const ROOM = { plate: SLOTS.length, log: LANES.length, gold: GOLDS, bench: 1 };
// Småtingene tegnes i én omgang. Hver av dem får hele haugen, og bare den delen som er valgt, har noen størrelse.
const SMALL = ['knob', 'nut', 'dart', 'flame', 'crown', 'bee', 'mark', 'lick'];
const BITS = 110;

// Flammene har en egen farge ingen andre har. De er gule nederst og røde øverst, revne i toppen, og slikker oppover.
const HOT = 12;
const FIRE = /* glsl */`
  if (vKind < 0.5 && vTint.r > ${HOT - 1}.0) {
    float up_ = vTint.b, lick = texture2D(uNoise, vec2((vP.x + vP.z) * 0.9 + n.x * 0.12, vP.y * 0.55 - uTime * 0.75)).r;
    float heat = 1.25 - 1.15 * up_ + 1.5 * (lick - 0.5);
    if (heat < 0.22) discard;
    float rim = max(dot(n, v), 0.0);
    heat *= 0.55 + 0.6 * rim;
    c = mix(vec3(0.95, 0.1, 0.01), vec3(1.5, 0.52, 0.04), smoothstep(0.2, 0.5, heat));
    c = mix(c, vec3(1.9, 1.35, 0.42), smoothstep(0.5, 0.95, heat));
  }`;

// Det samme materialet, men bare den delen av haugen som er valgt, blir tegnet.
function sorted(material) {
  const m = material.clone();
  m.uniforms = material.uniforms;
  m.vertexShader = m.vertexShader.replace('attribute float tone;', 'attribute float tone, part, pick;').replace('position * place.w', 'position * (place.w * step(abs(part - pick), 0.5))');
  m.fragmentShader = m.fragmentShader.replace('gl_FragColor =', `${FIRE}\n      gl_FragColor =`);
  return m;
}

const [q, v, w] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
const [UP, SIDE, AHEAD] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)];

export class Defence {
  // purse er { bananas }, og boost er det forbedringene ganger med.
  constructor(chapter, { horde, purse, boost, net = null }) {
    const { game, bane } = chapter;
    Object.assign(this, { chapter, game, bane, horde, purse, boost, net, time: 0 });
    this.group = new THREE.Group();
    chapter.group.add(this.group);
    const material = rough(bane.scenery.plank, { relief: 0.024, moss: 0.03, worn: 0.35 });
    this.meshes = Object.fromEntries([...Object.keys(FORMS).filter((k) => !SMALL.includes(k)), 'small'].map((kind) => {
      const small = kind === 'small';
      const pile = new Pile();
      const part = [];
      for (const [n, k] of (small ? SMALL : [kind]).entries()) { FORMS[k](pile); while (part.length < pile.position.length / 3) part.push(n); }
      const base = pile.geometry();
      if (small) base.setAttribute('part', new THREE.Float32BufferAttribute(part, 1));
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index;
      for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
      const many = small ? BITS : ROOM[kind] ?? 2 * SLOTS.length; // også dem på kartet
      for (const [name, size] of [['place', 4], ['turn', 4], ['tone', 1], ...(small ? [['pick', 1]] : [])]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(many * size), size));
      g.instanceCount = 0;
      const mesh = new THREE.Mesh(g, small ? sorted(material) : material);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return [kind, mesh];
    }));
    this.slots = [...SLOTS, BENCH].map((s) => ({ ...s, y: ground.at(s.x, s.z), kind: null, level: 0, end: null, pep: 0, lit: 0, wait: 0, born: -9, hit: -9, health: 0, aim: 0, kick: 0 }));
    this.logs = LANES.map((lane, n) => { const spot = lane.at(lane.gate); return { lane, n, spot, y: ground.at(spot.x, spot.z), state: 'klar', time: 9, hits: new Set() }; });
    this.shots = [];
  }

  reset() {
    for (const s of this.slots) Object.assign(s, { kind: null, level: 0, end: null, pep: 0, lit: 0, health: 0 });
    for (const l of this.logs) Object.assign(l, { state: 'klar', time: 9 });
    this.shots.length = 0;
  }

  // --- Å sette opp og gjøre sterkere ---

  power(s) { return GEAR[s.kind].power * (1 + MORE * (s.level - 1)) * (s.end === 'mer' ? { spikes: 1.7, wall: 2, coconuts: 1.3 }[s.kind] ?? 1 : 1); }

  // Det du får igjen når du tar det ned.
  worth(s) { let sum = 0; for (let n = 0; n < s.level; n++) sum += GEAR[s.kind].price + 10 * n; return Math.floor(BACK * sum); }

  cards(s) {
    const { bananas } = this.purse;
    if (s.bench) return this.chapter.tools();
    if (!s.kind) return KINDS.filter((k) => Boolean(GEAR[k].path) === s.path).map((k) => ({ ...GEAR[k], art: k, key: k, can: GEAR[k].price <= bananas }));
    const g = GEAR[s.kind];
    const down = { key: 'ned', name: 'TAKE DOWN', note: `+${this.worth(s)} bananas`, art: 'down', can: true };
    if (s.level === LEVELS) return [{ key: 'full', name: g.ends.find((e) => e.key === s.end)?.name ?? g.name, note: 'Strongest!', art: s.kind, can: false }, down];
    const price = g.price + 10 * s.level;
    const can = price <= bananas;
    if (s.level === LEVELS - 1) return [...g.ends.map((e) => ({ ...e, price, can })), down];
    return [{ key: 'opp', name: g.name, note: `Make level ${s.level + 1}`, art: 'up', price, can }, down];
  }

  // Plassen slik den er hos den som leder.
  set(i, kind, level, health, end = null) {
    const s = this.slots[i];
    if (!s || s.bench || (end !== null && !GEAR[kind]?.ends?.some((e) => e.key === end)) || (kind !== null && (!Object.hasOwn(GEAR, kind) || Boolean(GEAR[kind].path) !== s.path)) || !Number.isInteger(level) || level < 0 || level > LEVELS || !Number.isFinite(health)) return;
    const news = kind && (kind !== s.kind || level > s.level);
    if (!kind && s.kind) { this.gone(s); s.lit = s.pep = 0; }
    const fell = s.kind === 'wall' && kind === 'wall' && s.health > 0 && health <= 0;
    if (kind === 'wall' && health < s.health) s.hit = this.time;
    Object.assign(s, { kind, level, health, end });
    if (news) this.stands(s);
    if (fell) this.falls(s);
  }

  // Svarer ja når det ble kjøpt.
  buy(s, card) {
    const { game } = this;
    if (!card.can) { game.sound?.once('knapp'); if (card.price) this.chapter.marks.show(v.set(s.x, s.y + 1, s.z), 'More bananas!', '#ff9a7a', game.head); return false; }
    if (s.bench) return this.chapter.forge(card);
    if (this.net?.asks('kjop', { n: this.slots.indexOf(s), k: card.key ?? null })) return true;
    if (card.key === 'ned') {
      this.purse.bananas += this.worth(s);
      this.gone(s);
      Object.assign(s, { kind: null, level: 0, end: null, health: 0, pep: 0, lit: 0 });
      if (this.net) this.net.stated = 0;
      return true;
    }
    this.purse.bananas -= card.price;
    if (s.kind) { s.level++; if (s.level === LEVELS) s.end = card.key; } else { s.kind = card.key; s.level = 1; s.wait = 0.6; }
    s.health = s.kind === 'wall' ? this.power(s) : 0;
    this.stands(s);
    if (this.net) this.net.stated = 0; // si fra med en gang
    return true;
  }

  // Noe nytt står på plassen.
  stands(s) {
    const { game } = this;
    s.born = this.time;
    game.sound?.from('kokos', [s.x, s.y + 0.5, s.z], { level: 1.2, rate: 0.75 + 0.15 * s.level, reach: 9 });
    game.sound?.once('ping');
    game.world.puffs?.ring(s.x, s.y + 0.1, s.z, 1.1, { many: 7, size: 0.5, seconds: 0.9, up: 0.4 });
  }

  // Det som sto der, er tatt ned.
  gone(s) {
    this.game.sound?.from('knirk', [s.x, s.y + 0.5, s.z], { level: 1, rate: 1.1, reach: 8 });
    this.game.world.puffs?.ring(s.x, s.y + 0.2, s.z, 1.1, { many: 6, size: 0.5, seconds: 0.8, up: 0.4 });
  }

  // --- Det klubba og brannpilene gjør med det du har bygd ---

  // Slaget traff noe som står her. Svarer ja når det hjalp.
  whack(at, far) {
    const s = this.within(at, far);
    if (!s) return false;
    const n = this.slots.indexOf(s);
    if (!this.helped(n)) return false;
    this.net?.all('banket', { n });
    return true;
  }

  // Det klubba når fram til: et tårn, eller en mur som er slått på.
  within(at, far) {
    for (const s of this.slots) {
      if (!s.kind || at.y > s.y + 2.9 || at.y < s.y - 0.2) continue;
      const [dx, dz] = [at.x - s.x, at.z - s.z];
      if (GEAR[s.kind].every) { if (Math.hypot(dx, dz) < 0.55 + far) return s; continue; }
      if (s.kind !== 'wall') continue;
      const [aside, ahead] = [dx * Math.cos(s.turn) - dz * Math.sin(s.turn), dx * Math.sin(s.turn) + dz * Math.cos(s.turn)];
      if (Math.abs(aside) < 1.9 && Math.abs(ahead) < 0.25 + far) return s;
    }
    return null;
  }

  helped(n) {
    const s = this.slots[n];
    const { game, chapter } = this;
    if (!s?.kind) return false;
    const say = (words, colour) => chapter.marks.show(v.set(s.x, s.y + 2.6, s.z), words, colour, game.head);
    if (GEAR[s.kind].every) {
      if (s.pep > PEP - 1) return false;
      s.pep = PEP;
      say('SPEED UP!', '#ffe27a');
    } else if (s.kind === 'wall') {
      const whole = this.power(s);
      if (s.health >= whole) return false;
      s.health = Math.min(whole, Math.max(0, s.health) + FIX * whole);
      s.hit = this.time;
      say(s.health >= whole ? 'FIXED!' : `${Math.round((100 * s.health) / whole)}%`, '#8dfbe0');
    } else return false;
    game.sound?.from('kokos', [s.x, s.y + 1, s.z], { level: 1.1, rate: 1.2, reach: 7 });
    return true;
  }

  // En brannpil i honningen.
  light(at, tells = true) {
    const s = this.slots.find((o) => o.kind === 'honey' && gap(o, at) < GEAR.honey.far + 0.3 && Math.abs(at.y - o.y) < 2);
    if (!s || s.lit > LIT - 1) return;
    if (tells) this.net?.all('tent', { n: this.slots.indexOf(s) });
    this.ignite(s);
  }

  ignite(s) {
    s.lit = LIT;
    this.game.sound?.from('ild', [s.x, s.y + 0.4, s.z], { level: 1.1, rate: 1.2, reach: 9 });
    this.chapter.marks.show(v.set(s.x, s.y + 1.6, s.z), 'FIRE TRAP!', '#ffb14a', this.game.head);
  }

  // Murene er hele igjen før neste bølge.
  mend() { for (const s of this.slots) if (s.kind === 'wall') s.health = this.power(s); }

  get any() { return this.slots.some((s) => s.kind); }

  // --- Det monstrene merker ---

  // Muren som er like foran den på stien, eller null. out er når den er på vei ut igjen.
  wallAt(foe, out = false) {
    for (const s of this.slots) {
      if (s.kind !== 'wall' || s.health <= 0 || s.lane !== foe.lane) continue;
      const far = out ? s.s - foe.out : foe.out - s.s;
      if (far > 0 && far < 0.75 + 0.45 * foe.size) return s;
    }
    return null;
  }

  batter(s, much, foe) {
    const { game } = this;
    if (s.end === 'torn') foe?.hurt(1.4 * this.boost.traps, null, 0.4, 'felle');
    s.hit = this.time;
    s.health -= much;
    game.sound?.from('knirk', [s.x, s.y + 0.8, s.z], { level: 0.9, rate: 0.8 + 0.3 * Math.random(), reach: 8 });
    if (s.health > 0) return;
    this.falls(s);
  }

  falls(s) {
    const { game } = this;
    game.sound?.from('kroppsfall', [s.x, s.y + 0.5, s.z], { level: 1.2, rate: 0.8, reach: 9 });
    game.world.puffs?.ring(s.x, s.y + 0.3, s.z, 1.5, { many: 8, size: 0.6, seconds: 1, up: 0.5 });
    this.chapter.marks.show(v.set(s.x, s.y + 1.4, s.z), 'Wall down!', '#ff9a7a', game.head);
  }

  // --- Stokkene ---

  // Tauet er nær nok hånden, eller det du ser på når du spiller på skjerm.
  handle() {
    const { head, forward } = this.game;
    let best = null;
    for (const l of this.logs) {
      const [x, z] = l.lane.pull;
      if (Math.hypot(x - head.x, z - head.z) > 3) continue;
      const seen = Math.max(...KNOBS.map((y) => v.set(x - head.x, y - head.y, z - head.z).normalize().dot(forward)));
      if (seen > 0.95 && (!best || seen > best.seen)) best = { l, seen };
    }
    return best?.l ?? null;
  }

  // tells er usant når det var en venn som dro.
  pull(l, tells = true) {
    const { game } = this;
    if (l.state !== 'klar') return false;
    if (tells) this.net?.all('tau', { n: l.n });
    Object.assign(l, { state: 'faller', time: 0, hits: new Set(), pulled: this.time });
    game.sound?.from('knirk', [l.spot.x, l.y + 3, l.spot.z], { level: 1.2, rate: 1.3, reach: 10 });
    if (tells) game.shudder?.(0.9, 120);
    return true;
  }

  // Hendene i brillene. Det er nok å dra i eller slå på tauet.
  reach(hands) {
    for (const h of Object.values(hands)) if (h) for (const l of this.logs) {
      const [x, z] = l.lane.pull;
      const { position: p } = h;
      if (l.state === 'klar' && p.y > 1.9 && p.y < 5.8 && Math.hypot(p.x - x, p.z - z) < HOLD) this.pull(l);
    }
  }

  tumble(l, delta) {
    const { game } = this;
    l.time += delta;
    const { lane } = l;
    if (l.state === 'faller' && l.time > FALL) {
      Object.assign(l, { state: 'ruller', time: 0 });
      game.sound?.from('kroppsfall', [l.spot.x, l.y + 0.4, l.spot.z], { level: 1.5, rate: 0.55, reach: 12 });
      game.world.puffs?.ring(l.spot.x, l.y + 0.1, l.spot.z, 1.6, { many: 8, size: 0.7, seconds: 1, up: 0.4 });
    } else if (l.state === 'ruller') {
      const out = lane.gate + ROLL * l.time;
      const here = lane.at(out);
      for (const f of this.horde.foes) {
        if (!f.there || l.hits.has(f) || Math.abs(f.h - l.y) > 1.2) continue;
        const [dx, dz] = [f.x - here.x, f.z - here.z];
        if (Math.abs(dx * here.dx + dz * here.dz) > THICK + 0.45 + 0.2 * f.size || Math.abs(dx * here.dz - dz * here.dx) > HALF + 0.4) continue;
        l.hits.add(f);
        f.hurt(CRUSH, v.set(here.dx, 0, here.dz), 2, 'stokk');
        this.chapter.struck(w.set(f.x, l.y + 0.7, f.z));
      }
      l.dust = (l.dust ?? 0) - delta;
      if (l.dust < 0) { l.dust = 0.16; game.world.puffs?.ring(here.x, ground.at(here.x, here.z) + 0.1, here.z, 0.9, { many: 3, size: 0.45, seconds: 0.7, up: 0.3 }); }
      if (ROLL * l.time > LONG) Object.assign(l, { state: 'borte', time: 0 });
    } else if (l.state === 'borte' && l.time > RELOAD * this.boost.reload) {
      Object.assign(l, { state: 'klar', time: 0 });
      game.sound?.from('knirk', [l.spot.x, l.y + 3, l.spot.z], { level: 0.8, rate: 0.8, reach: 9 });
    }
  }

  // --- Tårnene ---

  shoot(s, delta) {
    const g = GEAR[s.kind];
    s.wait -= delta * this.boost.rate * (s.pep > 0 ? 2 : 1);
    s.kick = Math.max(0, s.kick - delta * 4);
    // De skyter på tyver først, og så på den som er nærmest nøttene.
    const near = this.horde.foes.filter((f) => f.there && gap(f, s) < g.far).sort((a, b) => Number(b.loot > 0) - Number(a.loot > 0) || a.out - b.out);
    const [to] = near;
    if (!to) return;
    const want = Math.atan2(to.x - s.x, to.z - s.z) - s.aim;
    s.aim += Math.atan2(Math.sin(want), Math.cos(want)) * Math.min(1, delta * 7);
    if (s.wait > 0 || this.shots.filter((o) => o.kind === s.kind).length >= (s.kind === 'darts' ? 3 * MANY - 2 : MANY)) return;
    s.wait = g.every;
    s.kick = 1;
    for (const f of s.end === 'tre' ? near.slice(0, 3) : [to]) this.launch(s, f);
    this.game.sound?.from('kast', [s.x, s.y + 2, s.z], { level: 0.7, rate: s.kind === 'darts' ? 1.6 : 0.8, reach: 7 });
  }

  launch(s, to) {
    const from = new THREE.Vector3(s.x, s.y + (s.kind === 'darts' ? 2.0 : 2.4), s.z);
    const at = to.middle();
    const seconds = s.kind === 'darts' ? from.distanceTo(at) / 24 : 0.55 + from.distanceTo(at) / 16;
    // Litt foran den, dit den er på vei.
    at.add(v.copy(to.pace).multiplyScalar(0.8 * seconds));
    this.shots.push({ kind: s.kind, at: from, speed: toss(from, at, seconds), left: seconds, power: this.power(s) * this.boost.towers, end: s.end, foe: to });
  }

  fly(delta) {
    for (const o of [...this.shots]) {
      o.speed.y -= 9.8 * delta;
      o.at.addScaledVector(o.speed, delta);
      o.left -= delta;
      if (o.left > 0) continue;
      this.shots.splice(this.shots.indexOf(o), 1);
      const { x, y, z } = o.at;
      const near = this.horde.foes.filter((f) => f.there && Math.hypot(f.x - x, f.z - z) < (o.kind === 'darts' ? 0.9 : o.end === 'mer' ? 2.7 : 1.6) && Math.abs(f.h - y) < 2.4);
      const hit = o.kind === 'darts' ? near.slice(0, 1) : near;
      for (const f of hit) {
        if (o.end === 'ild') f.burning = Math.max(f.burning, BURNS);
        if (o.end === 'sov') f.dozy = DOZE;
        f.hurt(o.power, w.copy(o.speed).setY(0).normalize(), 0.5, 'tårn');
      }
      this.game.sound?.from('kokos', [x, y, z], { level: hit.length ? 0.8 : 0.4, rate: o.kind === 'darts' ? 1.7 : 0.9, reach: 7 });
      if (o.kind === 'coconuts') this.game.world.puffs?.ring(x, Math.max(y - 0.4, 1), z, o.end === 'mer' ? 1.8 : 0.8, { many: 4, size: o.end === 'mer' ? 0.7 : 0.4, seconds: 0.6, up: 0.3 });
    }
  }

  // --- Hvert bilde ---

  update(delta) {
    this.time += delta;
    for (const f of this.horde.foes) { f.dozy = Math.max(0, f.dozy - delta); f.slow = f.dozy ? 0.5 : 1; f.sticky = false; }
    for (const s of this.slots) {
      s.pep = Math.max(0, s.pep - delta);
      s.lit = Math.max(0, s.lit - delta);
      if (!s.kind) continue;
      if (GEAR[s.kind].every) { this.shoot(s, delta); continue; }
      if (s.kind === 'wall') continue;
      for (const f of this.horde.foes) {
        if (!f.there || gap(f, s) > GEAR[s.kind].far || Math.abs(f.h - s.y) > 0.9) continue;
        if (s.kind === 'honey') {
          f.slow = Math.min(f.slow, GEAR.honey.power ** (0.7 + 0.35 * s.level + (s.end === 'mer' ? 0.8 : 0)) / this.boost.traps ** 0.5);
          f.sticky = true;
          if (s.lit) f.burning = Math.max(f.burning, BURNS);
          if (s.end === 'bier' && f.hurt(STING * this.boost.traps * delta, null, 0, 'ild')) continue;
        }
        else if (this.time - (f.pricked ?? -9) > SHARP) { f.pricked = this.time; s.hit = this.time; if (s.end === 'ild') f.burning = Math.max(f.burning, BURNS); f.hurt(this.power(s) * this.boost.traps, null, 0.4, 'felle'); }
      }
    }
    for (const l of this.logs) this.tumble(l, delta);
    this.fly(delta);
    this.draw();
  }

  put(kind, x, y, z, turn, size = 1, tone = 1) {
    // Det som er bak deg, tegnes ikke.
    const { head, forward } = this.game;
    const [dx, dz] = [x - head.x, z - head.z];
    if (dx * dx + dz * dz > 9 && dx * forward.x + dz * forward.z < 0 && Math.abs(forward.y) < 0.8) return;
    const { geometry } = this.meshes[kind] ?? this.meshes.small;
    const { attributes: a } = geometry;
    if (geometry.instanceCount >= a.tone.count) return;
    const i = geometry.instanceCount++;
    a.pick?.setX(i, SMALL.indexOf(kind));
    a.place.setXYZW(i, x, y, z, size);
    a.turn.setXYZW(i, turn.x, turn.y, turn.z, turn.w);
    a.tone.setX(i, tone);
  }

  draw() {
    const meshes = Object.values(this.meshes);
    for (const m of meshes) m.geometry.instanceCount = 0;
    for (const s of this.slots) {
      if (s.bench) {
        this.put('bench', s.x, s.y, s.z, q.setFromAxisAngle(UP, s.turn));
        // Pila over benken kommer når du har råd til noe der.
        if (this.chapter.plotting && !this.chapter.showing && this.chapter.rich) this.put('mark', s.x, s.y + 2.15 + 0.14 * Math.abs(Math.sin(this.time * 3.2)), s.z, q.setFromAxisAngle(UP, this.time * 1.5), 1.1, 1);
        continue;
      }
      const t = Math.min(1, (this.time - s.born) / 0.35);
      const grown = 0.3 + 0.7 * t + 0.25 * Math.sin(t * Math.PI);
      const shake = this.time - s.hit < 0.3 ? 0.05 * Math.sin(this.time * 60) : 0;
      if (!s.kind || (s.kind === 'wall' && s.health <= 0)) { this.put('plate', s.x, s.y, s.z, q.setFromAxisAngle(UP, s.turn), 1, this.glow(s)); if (!s.kind) { this.point(s); continue; } }
      if (s.kind === 'wall' && s.health <= 0) continue;
      const tower = Boolean(GEAR[s.kind].every);
      q.setFromAxisAngle(UP, tower ? s.aim : s.turn + shake);
      const back = tower ? 0.16 * s.kick : 0;
      this.put(s.kind, s.x - Math.sin(s.aim) * back, s.y, s.z - Math.cos(s.aim) * back, q, grown * (0.94 + 0.09 * s.level), (s.pep > 0 ? 1.5 : 1) * (0.9 + 0.14 * s.level) * (s.kind === 'wall' ? 0.6 + 0.4 * (s.health / this.power(s)) : 1));
      this.trim(s);
    }
    this.chapter.golds((x, y, z, turn, size = 1) => this.put('gold', x, y, z, q.setFromAxisAngle(UP, turn), size, 1));
    for (const l of this.logs) {
      const ready = l.state === 'klar';
      const jerk = Math.max(0, 1 - (this.time - (l.pulled ?? -9)) * 2.5);
      KNOBS.forEach((y) => this.put('knob', l.lane.pull[0], y - 0.35 * jerk, l.lane.pull[1], q.identity(), 1, ready ? 1.5 + 0.4 * Math.sin(this.time * 4) : 0.4));
      if (l.state === 'borte') continue;
      let [{ x, z, dx, dz }, y, spin] = [l.spot, l.y + HANG, 0];
      if (ready) y += 0.9 * Math.max(0, 1 - l.time * 2);
      if (l.state === 'faller') y = l.y + Math.max(THICK, HANG - (HANG - THICK) * (l.time / FALL) ** 2);
      if (l.state === 'ruller') { const far = ROLL * l.time; ({ x, z, dx, dz } = l.lane.at(l.lane.gate + far)); y = ground.at(x, z) + THICK + 0.12 * Math.abs(Math.sin(far * 1.3)); spin = far / THICK; }
      q.setFromAxisAngle(UP, Math.atan2(dx, dz)).multiply(new THREE.Quaternion().setFromAxisAngle(SIDE, spin));
      this.put('log', x, y, z, q, 1, 1);
    }
    this.chapter.armoury?.flames((...a) => this.put(...a));
    for (const o of this.shots) this.put(o.kind === 'darts' ? 'dart' : 'nut', o.at.x, o.at.y, o.at.z, q.setFromUnitVectors(AHEAD, v.copy(o.speed).normalize()));
    this.chapter.table?.minis((...a) => this.put(...a));
    for (const m of meshes) { m.visible = m.geometry.instanceCount > 0; for (const name of ['place', 'turn', 'tone', 'pick']) if (m.geometry.attributes[name]) m.geometry.attributes[name].needsUpdate = true; }
  }

  // Pila som hopper over en tom plass før bølgen kommer.
  point(s) {
    const { showing, plotting } = this.chapter;
    if (!plotting || (showing ? s !== this.slots[FIRST_SLOT] : !this.horde.lanes.includes(s.lane))) return;
    this.put('mark', s.x, s.y + 0.75 + 0.14 * Math.abs(Math.sin(this.time * 3.2)), s.z, q.setFromAxisAngle(UP, this.time * 1.5), showing ? 1.5 : 1, 1);
  }

  // Hvor sterkt en tom plass lyser. Den Mango viser deg, lyser mest, og stier ingen kommer på, er mørke.
  glow(s) {
    const { showing } = this.chapter;
    if (showing) return s === this.slots[FIRST_SLOT] ? 2 + 0.9 * Math.sin(this.time * 5) : 0.6;
    return (this.horde.lanes.includes(s.lane) ? 1.25 : 0.55) + 0.25 * Math.sin(this.time * 3);
  }

  // Ilden, biene og krona på det som er ferdig utbygd eller tent på.
  trim(s) {
    const { time } = this;
    const flick = (i) => 0.85 + 0.25 * Math.sin(time * 11 + i * 2.1);
    const tower = Boolean(GEAR[s.kind].every);
    if (s.lit || (s.end === 'ild' && !tower)) for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; const r = s.lit ? 0.95 : 0.6; this.put('flame', s.x + r * Math.cos(a), s.y, s.z + r * Math.sin(a), q.setFromAxisAngle(UP, a), flick(i), 1); }
    if (s.end === 'ild' && tower) this.put('flame', s.x, s.y + 1.4, s.z, q.identity(), 0.8 * flick(0), 1);
    if (s.end === 'bier') for (let i = 0; i < 5; i++) { const a = time * (1.6 + 0.3 * i) + i * 1.3; this.put('bee', s.x + (0.6 + 0.2 * i) * Math.cos(a), s.y + 0.8 + 0.3 * Math.sin(time * 2.3 + i), s.z + (0.6 + 0.2 * i) * Math.sin(a), q.setFromAxisAngle(UP, -a), 1.3, 1); }
    if (s.end && !['ild', 'bier'].includes(s.end)) this.put('crown', s.x, s.y + { coconuts: 2.75, darts: 2.5, wall: 2.05 }[s.kind] || 1.1, s.z, q.setFromAxisAngle(UP, time), 1.1, 1.2);
  }

  dispose() { this.meshes.small.material.dispose(); this.group.removeFromParent(); for (const m of Object.values(this.meshes)) m.geometry.dispose(); }
}
