// Forsvaret i Build to survive: feller og murer på stiene, tårn ved siden av, og de store stokkene som henger i portene.
// Plassene er faste, se borg.js, og det som kan bygges, står i borgliste.js. Alt betales med skrapjern. Det du har, kan gjøres sterkere to ganger, og den siste gangen velger du en av to utgaver.
// Slår du på et tårn med klubba, skyter det fortere en stund, og en mur blir hel igjen. En brannpil i honningen setter fyr på den.
import * as THREE from 'three';
import { BENCH, FIRST_SLOT, HANG, KNOBS, LANES, SLOTS } from './borg.js';
import { GEAR, backOf, farOf, kindsFor, mostOf, opens, priceOf } from './borgliste.js';
import { HOT, WORKS, Works } from './borgverk.js';
import { reach as toss } from './kokos.js';
import { BARK, BLOOD, CORD, DARK, GREY, IRON, ROCK, RUST, STEEL, STONE, SYRUP, barbs, beam, bind, hoop, rag, rough, sack, shade, sheet, stake } from './raavirke.js';
import { Pile } from './ruinlys.js';
import { gap, roll } from './smaatt.js';
import { ground } from './villmark.js';

const PEP = 8;           // sekunder et tårn skyter dobbelt så fort når du har slått på det
const MORE = 0.6;        // så mye mer for hvert nivå
const FIX = 0.25;        // så mye av muren kommer tilbake for hvert slag
const LIT = 5;           // sekunder honningen brenner
const BURNS = 2.5;       // sekunder de brenner etterpå
const DOZE = 1.6;        // sekunder de er trøtte etter en pil
const STING = 0.35;      // det biene gjør i sekundet
const GOLDS = 26;        // nøttene i reiret, dem som bæres og dem i lufta
const WET = 4;           // sekunder de er våte
const SOAKED = [0.65, 0.4]; // så fort går de da, og med isvann
const SHOVE = 0.4;       // meter vannet dytter dem bakover
const [JUMP, JUMPS] = [4.6, [3, 6]]; // så langt hopper lynet, og hvor mange det når
const BOLT = 0.3;        // sekunder lynet synes
const DAZED = 1.1;       // sekunder torden lammer dem
const SPEAR = 34;        // meter i sekundet
const [BEAT, REST] = [10, 18]; // sekunder tårnene skyter fort etter et slag på tromma, og før den virker igjen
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
  ...WORKS,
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
  crown(p) { // en revet fane på et spyd, over det som er blitt så sterkt det kan bli
    stake(p, [0, -0.3, 0], [0, 0.5, 0], 0.018, 1, GREY, 6);
    rag(p, (u, v) => [0.02 + 0.34 * u, 0.36 - 0.24 * v * (1 - 0.35 * u), 0.03 * Math.sin(u * 5)], SUNNY, { wide: 4, tall: 3, torn: 0.35, seed: 2, kind: 0 });
  },
  bee(p) { const dot = (x, y, z, r, tint, flat = 1) => p.add(new THREE.IcosahedronGeometry(r, 0), new THREE.Matrix4().makeScale(1, flat, 1).setPosition(x, y, z), tint, 0.3); dot(0, 0, 0, 0.065, [4, 2.6, 0.2]); dot(0, 0, -0.05, 0.05, [0.15, 0.1, 0.05]); for (const s of [-1, 1]) dot(s * 0.06, 0.05, 0, 0.05, PALE, 0.25); },
  mark(p) { // pila over en tom plass: her kan du bygge
    p.add(new THREE.ConeGeometry(0.3, 0.36, 4).rotateX(Math.PI), at4(0, 0.18, 0), [5, 3.4, 0.5], 0.2);
    p.add(new THREE.BoxGeometry(0.2, 0.34, 0.2).rotateY(Math.PI / 4), at4(0, 0.52, 0), [5, 3.4, 0.5], 0.2);
  },
  zap(p) { // et stykke lyn, en meter langt
    let at = [0, 0, -0.5];
    for (const [i, to] of [[0.09, 0.05, -0.2], [-0.08, 0.07, 0.12], [0.05, -0.07, 0.3], [0, 0, 0.5]].entries()) { p.tube(at, to, 0.028 - 0.003 * i, [HOT, 1, 0.1], 4); at = to; }
  },
  drop(p) { p.add(new THREE.OctahedronGeometry(0.15, 1), new THREE.Matrix4().makeScale(0.8, 0.8, 1.9), [HOT, 2, 0.3], 0.1); for (const [x, y, z] of [[0.1, 0.06, -0.34], [-0.08, -0.05, -0.46]]) p.add(new THREE.OctahedronGeometry(0.06, 0), at4(x, y, z), [HOT, 2, 0.3], 0.1); },
  spear(p) { p.tube([0, 0, -1], [0, 0, 0.8], 0.036, GREY, 6); p.as(IRON).add(new THREE.ConeGeometry(0.085, 0.42, 5).rotateX(Math.PI / 2), at4(0, 0, 1), STEEL, 0.2); for (let i = 0; i < 3; i++) { const a = i * 2.094; p.quad([0, 0, -0.95], [0.14 * Math.cos(a), 0.14 * Math.sin(a), -1], [0.14 * Math.cos(a), 0.14 * Math.sin(a), -0.75], [0, 0, -0.62], BLOOD); } },
  scrap(p) { // en mutter og en bøyd plate, det monstrene mister
    p.as(IRON).add(new THREE.TorusGeometry(0.075, 0.034, 4, 6), at4(0.04, 0.02, 0.03), [1.9, 1.5, 0.95], 0.3);
    p.as(IRON).box([-0.06, -0.03, -0.02], [0.2, 0.025, 0.12], { turn: new THREE.Matrix4().makeRotationX(0.5), tint: RUST });
  },
  wheel(p) { // svinghjulet på skrapkverna
    const q = p.as(IRON);
    for (let i = 0; i < 12; i++) { const [a, b] = [i, i + 1].map((k) => (k / 12) * 6.2832); q.tube([0, 0.46 * Math.cos(a), 0.46 * Math.sin(a)], [0, 0.46 * Math.cos(b), 0.46 * Math.sin(b)], 0.045, RUST, 4); q.box([0, 0.53 * Math.cos(a), 0.53 * Math.sin(a)], [0.07, 0.1, 0.1], { turn: new THREE.Matrix4().makeRotationX(a), tint: STEEL }); }
    for (let i = 0; i < 3; i++) { const a = i * 1.047; q.tube([0, 0.44 * Math.cos(a), 0.44 * Math.sin(a)], [0, -0.44 * Math.cos(a), -0.44 * Math.sin(a)], 0.03, STEEL, 5); }
  },
  dart(p) { p.tube([0, 0, -0.3], [0, 0, 0.25], 0.016, GREY, 6); p.add(new THREE.ConeGeometry(0.045, 0.16, 5).rotateX(Math.PI / 2), at4(0, 0, 0.32), BLOOD, 0.3); },
};
const ROOM = { plate: SLOTS.length, log: LANES.length, gold: GOLDS };
// Disse tegnes sammen i ett, se Works i borgverk.js. Hver av dem har ett sete på bakken og ett på kartet.
const BUILT = [...Object.keys(WORKS), 'coconuts', 'darts', 'bench'];
const SEATED = SLOTS.filter((s) => !s.path).length + 1;
// Småtingene tegnes i én omgang. Hver av dem får hele haugen, og bare den delen som er valgt, har noen størrelse.
const SMALL = ['knob', 'nut', 'dart', 'flame', 'crown', 'bee', 'mark', 'zap', 'drop', 'spear', 'scrap', 'wheel'];
const BITS = 170;

// Det som lyser av seg selv, har en egen farge ingen andre har. Flammene er gule nederst og røde øverst, revne i toppen, og slikker oppover. Lynet er blått og hvitt, og vannet er lyst i kanten.
const FIRE = /* glsl */`
  if (vKind < 0.5 && vTint.r > ${HOT - 1}.0) {
    float own_ = vTint.g / vTint.r * float(${HOT}), rim = max(dot(n, v), 0.0);
    if (own_ > 1.5) {
      float wave = texture2D(uNoise, vP.xz * 0.5 + vec2(uTime * 0.12, vP.y * 0.6 - uTime * 0.2)).r;
      c = mix(vec3(0.3, 0.72, 0.85), vec3(0.008, 0.13, 0.24), smoothstep(0.05, 0.75, rim)) + smoothstep(0.56, 0.72, wave) * vec3(0.12, 0.26, 0.3);
    } else if (own_ > 0.5) {
      c = mix(vec3(0.02, 0.16, 0.75), vec3(0.32, 0.95, 1.6), pow(rim, 2.2)) * (0.85 + 0.15 * sin(uTime * 7.0 + vP.y * 9.0 + vP.x * 5.0));
    } else {
    float up_ = vTint.b, lick = texture2D(uNoise, vec2((vP.x + vP.z) * 0.9 + n.x * 0.12, vP.y * 0.55 - uTime * 0.75)).r;
    float heat = 1.25 - 1.15 * up_ + 1.5 * (lick - 0.5);
    if (heat < 0.22) discard;
    heat *= 0.55 + 0.6 * rim;
    c = mix(vec3(0.95, 0.1, 0.01), vec3(1.5, 0.52, 0.04), smoothstep(0.2, 0.5, heat));
    c = mix(c, vec3(1.9, 1.35, 0.42), smoothstep(0.5, 0.95, heat));
    }
  }`;

// Det samme materialet, men bare den delen av haugen som er valgt, blir tegnet.
function sorted(material) {
  const m = fiery(material);
  m.vertexShader = m.vertexShader.replace('attribute float tone;', 'attribute float tone, part, pick;').replace('position * place.w', 'position * (place.w * step(abs(part - pick), 0.5))');
  return m;
}

function fiery(material) {
  const m = material.clone();
  m.uniforms = material.uniforms;
  m.fragmentShader = m.fragmentShader.replace('gl_FragColor =', `${FIRE}\n      gl_FragColor =`);
  return m;
}

const r_ = new THREE.Quaternion();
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
    this.meshes = Object.fromEntries([...Object.keys(FORMS).filter((k) => !SMALL.includes(k) && !BUILT.includes(k)), 'small'].map((kind) => {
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
    this.works = new Works(FORMS, SEATED, fiery(material));
    this.group.add(this.works.mesh);
    let seat = 0;
    this.slots = [...SLOTS, BENCH].map((s) => ({ ...s, seat: s.path ? null : seat++, low: ground.at(s.x, s.z), y: ground.at(s.x, s.z) + (s.high ?? 0), kind: null, level: 0, end: null, pep: 0, lit: 0, wait: 0, born: -9, hit: -9, health: 0, aim: 0, kick: 0 }));
    this.logs = LANES.map((lane, n) => { const spot = lane.at(lane.gate); return { lane, n, spot, y: ground.at(spot.x, spot.z), state: 'klar', time: 9, hits: new Set() }; });
    Object.assign(this, { shots: [], bolts: [], bits: [] });
  }

  reset() {
    for (const s of this.slots) Object.assign(s, { kind: null, level: 0, end: null, pep: 0, lit: 0, health: 0 });
    for (const l of this.logs) Object.assign(l, { state: 'klar', time: 9 });
    this.shots.length = this.bolts.length = this.bits.length = 0;
  }

  // --- Å sette opp og gjøre sterkere ---

  power(s) { return GEAR[s.kind].power * (1 + MORE * (s.level - 1)) * (s.end === 'mer' ? { spikes: 1.7, wall: 2, coconuts: 1.3, storm: 1.5, bigbow: 1.9 }[s.kind] ?? 1 : 1); }

  // Det du får igjen når du tar det ned.
  worth(s) { return backOf(s.kind, s.level, Boolean(s.high)); }

  // Så langt rekker det som står her, eller det kortet du ser på.
  far(s, kind = s.kind) { return farOf(kind, Boolean(s.high)); }

  // Står bygningen et sted?
  has(kind) { return this.slots.some((s) => s.kind === kind); }

  cards(s) {
    const { bananas } = this.purse;
    if (s.bench) return this.chapter.tools();
    if (!s.kind) return kindsFor(s.shape).map((k) => {
      const card = { ...GEAR[k], art: k, key: k };
      if (!opens(k, this.chapter.waves + 1)) return { ...card, note: `From wave ${GEAR[k].from}`, price: 0, can: false, shut: true };
      if (mostOf(k) === 1 && this.has(k)) return { ...card, note: 'You have one', price: 0, can: false };
      const price = priceOf(k, 0, Boolean(s.high));
      return { ...card, price, can: price <= bananas };
    });
    const g = GEAR[s.kind];
    const down = { key: 'ned', name: 'TAKE DOWN', note: `+${this.worth(s)} scrap`, art: 'down', can: true };
    const most = mostOf(s.kind);
    if (s.level === most) return [{ key: 'full', name: g.ends?.find((e) => e.key === s.end)?.name ?? g.name, note: most > 1 ? 'Strongest!' : g.note, art: s.kind, can: false }, down];
    const price = priceOf(s.kind, s.level);
    const can = price <= bananas;
    if (s.level === most - 1) return [...g.ends.map((e) => ({ ...e, price, can })), down];
    return [{ key: 'opp', name: g.name, note: `Make level ${s.level + 1}`, art: 'up', price, can }, down];
  }

  // Plassen slik den er hos den som leder.
  set(i, kind, level, health, end = null) {
    const s = this.slots[i];
    if (!s || s.bench || (end !== null && !GEAR[kind]?.ends?.some((e) => e.key === end)) || (kind !== null && (!Object.hasOwn(GEAR, kind) || GEAR[kind].shape !== s.shape)) || !Number.isInteger(level) || level < 0 || (kind !== null && level > (GEAR[kind]?.most ?? 3)) || !Number.isFinite(health)) return;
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
    if (!card.can) { game.sound?.once('knapp'); if (card.price) this.chapter.marks.show(v.set(s.x, s.y + 1, s.z), 'More scrap!', '#ff9a7a', game.head); return false; }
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
    if (s.kind) { s.level++; if (s.level === mostOf(s.kind)) s.end = card.key; } else { s.kind = card.key; s.level = 1; s.wait = 0.6; }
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

  // Det klubba når fram til: et tårn, tromma, eller en mur som er slått på.
  within(at, far) {
    for (const s of this.slots) {
      if (!s.kind || at.y > s.y + 2.9 || at.y < s.low - 0.2) continue;
      const [dx, dz] = [at.x - s.x, at.z - s.z];
      if (GEAR[s.kind].every || s.kind === 'drum') { if (Math.hypot(dx, dz) < (s.high ? 1.1 : 0.55) + far) return s; continue; }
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
      if (s.kind === 'storm') s.wait = Math.min(s.wait, 0.2); // slaget lader den
      say(s.kind === 'storm' ? 'CHARGED!' : 'SPEED UP!', '#ffe27a');
    } else if (s.kind === 'drum') {
      if (s.wait > 0) return false;
      s.wait = REST;
      s.hit = this.time;
      for (const o of this.slots) if (o.kind && GEAR[o.kind].every) { o.pep = Math.max(o.pep, BEAT); chapter.marks.show(v.set(o.x, o.y + 2.6, o.z), 'SPEED UP!', '#ffe27a', game.head); }
      say('WAR DRUM!', '#ffe27a');
      for (const [k, rate] of [0.42, 0.5].entries()) game.sound?.from('stot', [s.x, s.y + 1, s.z], { level: 1.5 - 0.3 * k, rate, reach: 16 });
      return true;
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
    s.told = false;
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
    // De skyter på tyver først, og så på den som er nærmest nøttene. Den store buen tar den som tåler mest.
    const far = this.far(s);
    const near = this.horde.foes.filter((f) => f.there && gap(f, s) < far).sort((a, b) => (s.kind === 'bigbow' ? b.life - a.life : 0) || Number(b.loot > 0) - Number(a.loot > 0) || a.out - b.out);
    const [to] = near;
    if (!to) return;
    const want = Math.atan2(to.x - s.x, to.z - s.z) - s.aim;
    s.aim += Math.atan2(Math.sin(want), Math.cos(want)) * Math.min(1, delta * 7);
    if (s.wait > 0 || this.shots.filter((o) => o.kind === s.kind).length >= (s.kind === 'darts' ? 3 * MANY - 2 : MANY)) return;
    s.wait = g.every;
    s.kick = 1;
    if (s.kind === 'storm') { this.strike(s, to); return; }
    for (const f of s.end === 'tre' ? near.slice(0, 3) : [to]) this.launch(s, f);
    if (s.kind === 'water') this.game.sound?.from('plaskstor', [s.x, s.y + 1.6, s.z], { level: 0.22, rate: 2.2 + 0.2 * Math.random(), reach: 6 });
    else this.game.sound?.from('kast', [s.x, s.y + 2, s.z], { level: s.kind === 'bigbow' ? 1.1 : 0.7, rate: { darts: 1.6, bigbow: 0.55 }[s.kind] ?? 0.8, reach: s.kind === 'bigbow' ? 12 : 7 });
  }

  launch(s, to) {
    const [up, out, pace] = { darts: [2.0, 0, 24], water: [1.76, 1.3, 15], bigbow: [1.7, 0.9, SPEAR] }[s.kind] ?? [2.4, 0, 0];
    const from = new THREE.Vector3(s.x + Math.sin(s.aim) * out, s.y + up, s.z + Math.cos(s.aim) * out);
    const at = to.middle();
    const seconds = pace ? from.distanceTo(at) / pace : 0.55 + from.distanceTo(at) / 16;
    // Litt foran den, dit den er på vei.
    at.add(v.copy(to.pace).multiplyScalar(0.8 * seconds));
    const shot = { kind: s.kind, at: from, left: seconds, power: this.power(s) * this.boost.towers, end: s.end, foe: to };
    // Spydet går rett fram til det treffer noe. Resten går i en bue.
    if (s.kind === 'bigbow') Object.assign(shot, { speed: at.sub(from).normalize().multiplyScalar(SPEAR), left: (this.far(s) + 3) / SPEAR, line: new Set() });
    else shot.speed = toss(from, at, seconds);
    this.shots.push(shot);
  }

  // Lynet: først den nærmeste, og så videre til dem som står tett. De våte får dobbelt så mye.
  strike(s, to) {
    const from = new THREE.Vector3(s.x, s.y + 2.4, s.z);
    const left = this.horde.foes.filter((f) => f.there);
    const power = this.power(s) * this.boost.towers;
    let wet = null;
    for (let n = JUMPS[s.end === 'lang' ? 1 : 0], f = to; f && n > 0; n--) {
      const at = f.middle();
      this.bolts.push({ from: from.clone(), to: at.clone(), born: this.time });
      left.splice(left.indexOf(f), 1);
      if (f.wet > 0) wet = f;
      if (s.end === 'mer' && !f.breed.boss) { f.stun = Math.max(f.stun, DAZED); f.act = null; }
      f.hurt(power * (f.wet > 0 ? 2 : 1), w.set(at.x - from.x, 0, at.z - from.z).normalize(), 0.5, 'lyn');
      this.game.spark?.(at, 4);
      from.copy(at);
      f = left.filter((o) => gap(o, { x: at.x, z: at.z }) < JUMP).sort((a, b) => Number(b.wet > 0) - Number(a.wet > 0) || gap(a, at) - gap(b, at))[0];
    }
    if (wet) this.chapter.combo?.('STORM COMBO!', wet);
    this.game.sound?.from('torden', [s.x, s.y + 2.3, s.z], { level: 0.7, rate: 1.7 + 0.3 * Math.random(), reach: 10 });
  }

  // Det blir vått der vannet lander. Vannet slukker ild.
  soak(o, near) {
    for (const f of near) {
      Object.assign(f, { wet: WET, icy: o.end === 'is', burning: 0 });
      if (!f.breed.boss && !f.climb && !f.leap && !this.net?.follows) { w.copy(o.speed).setY(0).normalize().multiplyScalar(SHOVE); f.shift(w.x, w.z); }
    }
    this.game.world.puffs?.ring(o.at.x, Math.max(o.at.y - 0.3, 1), o.at.z, o.end === 'mer' ? 1.5 : 0.7, { many: 3, size: 0.35, seconds: 0.45, up: 0.5 });
  }

  // Spydet flyr. Svarer ja når det er ferdig.
  pierce(o) {
    for (const f of this.horde.foes) {
      if (!f.there || o.line.has(f)) continue;
      const mid = f.middle();
      if (Math.hypot(mid.x - o.at.x, mid.z - o.at.z) > 0.55 + 0.4 * f.size || Math.abs(mid.y - o.at.y) > 1.1 * f.size + 0.3) continue;
      o.line.add(f);
      f.hurt(o.power, w.copy(o.speed).setY(0).normalize(), 1.4, 'spyd'); // hornene stopper det ikke
      this.game.spark?.(o.at, 6);
      this.game.sound?.from('stot', o.at.toArray(), { level: 0.9, rate: 0.7, reach: 9 });
      if (o.end !== 'rad') return true;
    }
    return o.at.y < ground.at(o.at.x, o.at.z) + 0.1;
  }

  fly(delta) {
    for (const o of [...this.shots]) {
      if (!o.line) o.speed.y -= 9.8 * delta;
      o.at.addScaledVector(o.speed, delta);
      o.left -= delta;
      if (o.line ? !this.pierce(o) && o.left > 0 : o.left > 0) continue;
      this.shots.splice(this.shots.indexOf(o), 1);
      if (o.line) continue;
      const { x, y, z } = o.at;
      const wide = o.kind === 'darts' ? 0.9 : o.end === 'mer' ? 2.7 : o.kind === 'water' ? 1.3 : 1.6;
      const near = this.horde.foes.filter((f) => f.there && Math.hypot(f.x - x, f.z - z) < wide && Math.abs(f.h - y) < 2.4);
      const hit = o.kind === 'darts' ? near.slice(0, 1) : near;
      if (o.kind === 'water') this.soak(o, hit);
      if (o.kind === 'coconuts' && o.end === 'ild') this.light(o.at, false); // brennende nøtter tenner honningen
      for (const f of hit) {
        if (o.end === 'ild') f.burning = Math.max(f.burning, BURNS);
        if (o.end === 'sov') f.dozy = DOZE;
        f.hurt(o.power, w.copy(o.speed).setY(0).normalize(), o.kind === 'water' ? 0.1 : 0.5, 'tårn');
      }
      if (o.kind === 'water') continue;
      this.game.sound?.from('kokos', [x, y, z], { level: hit.length ? 0.8 : 0.4, rate: o.kind === 'darts' ? 1.7 : 0.9, reach: 7 });
      if (o.kind === 'coconuts') this.game.world.puffs?.ring(x, Math.max(y - 0.4, 1), z, o.end === 'mer' ? 1.8 : 0.8, { many: 4, size: o.end === 'mer' ? 0.7 : 0.4, seconds: 0.6, up: 0.3 });
    }
  }

  // Skrapjernet som spretter ut av et monster som faller, og flyr mot den som får det.
  spill(at, many) {
    for (let i = 0; i < Math.min(5, many); i++) this.bits.push({ at: at.clone(), speed: new THREE.Vector3(2.4 * (Math.random() - 0.5), 2.6 + 1.6 * Math.random(), 2.4 * (Math.random() - 0.5)), age: -0.05 * i, spin: Math.random() * 6 });
    if (this.bits.length > 24) this.bits.splice(0, this.bits.length - 24);
  }

  // --- Hvert bilde ---

  update(delta) {
    this.time += delta;
    for (const f of this.horde.foes) { f.dozy = Math.max(0, f.dozy - delta); f.wet = Math.max(0, (f.wet ?? 0) - delta); f.slow = Math.min(f.dozy ? 0.5 : 1, f.wet ? SOAKED[f.icy ? 1 : 0] : 1); f.sticky = false; }
    for (const s of this.slots) {
      s.pep = Math.max(0, s.pep - delta);
      s.lit = Math.max(0, s.lit - delta);
      if (!s.kind) continue;
      if (GEAR[s.kind].every) { this.shoot(s, delta); continue; }
      if (s.kind === 'drum') s.wait = Math.max(0, s.wait - delta);
      if (s.shape !== 'sti' || s.kind === 'wall') continue;
      for (const f of this.horde.foes) {
        if (!f.there || gap(f, s) > GEAR[s.kind].far || Math.abs(f.h - s.y) > 0.9) continue;
        if (s.kind === 'honey') {
          f.slow = Math.min(f.slow, GEAR.honey.power ** (0.7 + 0.35 * s.level + (s.end === 'mer' ? 0.8 : 0)) / this.boost.traps ** 0.5);
          f.sticky = true;
          if (s.lit) { f.burning = Math.max(f.burning, BURNS); if (!s.told) { s.told = true; this.chapter.combo?.('FIRE COMBO!', f); } }
          if (s.end === 'bier' && f.hurt(STING * this.boost.traps * delta, null, 0, 'ild')) continue;
        }
        else if (this.time - (f.pricked ?? -9) > SHARP) { f.pricked = this.time; s.hit = this.time; if (s.end === 'ild') f.burning = Math.max(f.burning, BURNS); f.hurt(this.power(s) * this.boost.traps, null, 0.4, 'felle'); }
      }
    }
    for (const l of this.logs) this.tumble(l, delta);
    this.fly(delta);
    this.bolts = this.bolts.filter((b) => this.time - b.born < BOLT);
    for (const b of this.bits) { b.age += delta; if (b.age > 0) { b.speed.y -= 9.8 * delta; b.at.addScaledVector(b.speed, delta); const low = ground.at(b.at.x, b.at.z) + 0.08; if (b.at.y < low) { b.at.y = low; b.speed.set(b.speed.x * 0.5, Math.abs(b.speed.y) * 0.35, b.speed.z * 0.5); } } }
    this.bits = this.bits.filter((b) => b.age < 1.5);
    this.draw();
  }

  // Er det bak deg?
  behind(x, z) {
    const { head, forward } = this.game;
    const [dx, dz] = [x - head.x, z - head.z];
    return dx * dx + dz * dz > 9 && dx * forward.x + dz * forward.z < 0 && Math.abs(forward.y) < 0.8;
  }

  // Et lyn mellom to punkter, i stykker som ikke ligger helt på linje og skifter mens det synes.
  bolt({ from, to, born }) {
    const n = Math.max(2, Math.round(from.distanceTo(to) / 0.85));
    const age = (this.time - born) / BOLT;
    const jolt = (k, i) => (k <= 0 || k >= n ? 0 : 0.7 * (roll(k * 7 + i * 3 + Math.floor(this.time * 14) * 13) - 0.5));
    const at = (k) => new THREE.Vector3().lerpVectors(from, to, k / n).add(v.set(jolt(k, 1), jolt(k, 2), jolt(k, 3)));
    for (let k = 0; k < n; k++) {
      const [a, b] = [at(k), at(k + 1)];
      const long = a.distanceTo(b);
      q.setFromUnitVectors(AHEAD, w.copy(b).sub(a).normalize());
      this.put('zap', (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, q, long * (1.02 - 0.25 * age), 1);
    }
  }

  put(kind, x, y, z, turn, size = 1, tone = 1) {
    // Det som er bak deg, tegnes ikke.
    if (this.behind(x, z)) return;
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
    const { works } = this;
    works.clear();
    for (const s of this.slots) {
      if (s.bench) {
        works.put(s.seat, 'bench', s.x, s.y, s.z, q.setFromAxisAngle(UP, s.turn), this.behind(s.x, s.z) ? 0 : 1, 1);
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
      const [x, z] = [s.x - Math.sin(s.aim) * back, s.z - Math.cos(s.aim) * back];
      const tone = (s.pep > 0 ? 1.5 : 1) * (0.9 + 0.14 * s.level) * (s.kind === 'wall' ? 0.6 + 0.4 * (s.health / this.power(s)) : 1);
      if (s.seat === null) this.put(s.kind, x, s.y, z, q, grown * (0.94 + 0.09 * s.level), tone);
      else works.put(s.seat, s.kind, x, s.y, z, q, this.behind(x, z) ? 0 : grown * (tower ? 0.94 + 0.09 * s.level : 1), s.kind === 'drum' && s.wait > 0 ? 0.75 : tone);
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
    for (const o of this.shots) {
      q.setFromUnitVectors(AHEAD, v.copy(o.speed).normalize());
      if (o.kind === 'water') { for (let i = 0; i < 4; i++) { const t = 0.045 * i; this.put('drop', o.at.x - o.speed.x * t, o.at.y - o.speed.y * t - 4.9 * t * t, o.at.z - o.speed.z * t, q, (o.end === 'mer' ? 1.7 : 1.15) * (1 - 0.17 * i), 1); } continue; }
      this.put({ darts: 'dart', bigbow: 'spear' }[o.kind] ?? 'nut', o.at.x, o.at.y, o.at.z, q);
    }
    for (const b of this.bolts) this.bolt(b);
    for (const b of this.bits) if (b.age > 0) this.put('scrap', b.at.x, b.at.y, b.at.z, q.setFromAxisAngle(w.set(0.6, 0.64, 0.48), b.spin + b.age * 9), 1.5 * Math.min(1, (1.5 - b.age) * 3), 1.3);
    this.chapter.table?.minis((...a) => this.put(...a));
    works.done();
    for (const m of meshes) { m.visible = m.geometry.instanceCount > 0; for (const name of ['place', 'turn', 'tone', 'pick']) if (m.geometry.attributes[name]) m.geometry.attributes[name].needsUpdate = true; }
  }

  // Pila som hopper over en tom plass før bølgen kommer.
  point(s) {
    const { showing, plotting } = this.chapter;
    if (!plotting || s.yard || (showing ? s !== this.slots[FIRST_SLOT] : !this.horde.lanes.includes(s.lane))) return;
    this.put('mark', s.x, s.y + 0.75 + 0.14 * Math.abs(Math.sin(this.time * 3.2)), s.z, q.setFromAxisAngle(UP, this.time * 1.5), showing ? 1.5 : 1, 1);
  }

  // Hvor sterkt en tom plass lyser. Den Mango viser deg, lyser mest, og stier ingen kommer på, er mørke.
  glow(s) {
    const { showing } = this.chapter;
    if (showing) return s === this.slots[FIRST_SLOT] ? 2 + 0.9 * Math.sin(this.time * 5) : 0.6;
    return (s.yard || this.horde.lanes.includes(s.lane) ? 1.25 : 0.55) + 0.25 * Math.sin(this.time * 3);
  }

  // Ilden, biene og krona på det som er ferdig utbygd eller tent på.
  trim(s) {
    const { time } = this;
    if (s.kind === 'mill') { const [c, d] = [Math.cos(s.turn), Math.sin(s.turn)]; this.put('wheel', s.x + 0.98 * c - 0.16 * d, s.y + 0.98, s.z - 0.98 * d - 0.16 * c, q.setFromAxisAngle(UP, s.turn).multiply(r_.setFromAxisAngle(SIDE, time * 1.3)), 1, 1); return; }
    if (s.kind === 'storm' && roll(Math.floor(time * 6) + s.x) > 0.55) { const a = roll(Math.floor(time * 6)) * 6.28; this.put('zap', s.x + 0.2 * Math.cos(a), s.y + 2.4, s.z + 0.2 * Math.sin(a), q.setFromAxisAngle(UP, a), 0.42, 1); } // det gnistrer i krona
    const flick = (i) => 0.85 + 0.25 * Math.sin(time * 11 + i * 2.1);
    const tower = Boolean(GEAR[s.kind].every);
    if (s.kind === 'camp') { for (let i = 0; i < 4; i++) { const a = i * 1.571; const o = i ? 0.17 : 0; this.put('flame', s.x + o * Math.cos(a), s.y + 0.1, s.z + o * Math.sin(a), q.setFromAxisAngle(UP, a), (i ? 0.75 : 1) * flick(i), 1); } return; }
    if (s.kind === 'forge') { const [c, d] = [Math.cos(s.turn), Math.sin(s.turn)]; this.put('flame', s.x - 0.42 * c - 0.06 * d, s.y + 0.3, s.z + 0.42 * d - 0.06 * c, q.identity(), 0.6 * flick(1), 1); return; }
    if (s.lit || (s.end === 'ild' && !tower)) for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; const r = s.lit ? 0.95 : 0.6; this.put('flame', s.x + r * Math.cos(a), s.y, s.z + r * Math.sin(a), q.setFromAxisAngle(UP, a), flick(i), 1); }
    if (s.end === 'ild' && tower) this.put('flame', s.x, s.y + 1.4, s.z, q.identity(), 0.8 * flick(0), 1);
    if (s.end === 'bier') for (let i = 0; i < 5; i++) { const a = time * (1.6 + 0.3 * i) + i * 1.3; this.put('bee', s.x + (0.6 + 0.2 * i) * Math.cos(a), s.y + 0.8 + 0.3 * Math.sin(time * 2.3 + i), s.z + (0.6 + 0.2 * i) * Math.sin(a), q.setFromAxisAngle(UP, -a), 1.3, 1); }
    if (s.end && !['ild', 'bier'].includes(s.end)) this.put('crown', s.x, s.y + { coconuts: 2.75, darts: 2.5, wall: 2.05, water: 2.0, storm: 2.85, bigbow: 1.95 }[s.kind] || 1.1, s.z, q.setFromAxisAngle(UP, time), 1.1, 1.2);
  }

  dispose() { this.works.dispose(); this.meshes.small.material.dispose(); this.group.removeFromParent(); for (const m of Object.values(this.meshes)) m.geometry.dispose(); }
}
