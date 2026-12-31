// Oppskriften på stemningen på hver bane. Hva hvert felt gjør, står i stemning.js.
// Hver bane har én følelse, og alt i oppskriften skal dra mot den. Er du i tvil om noe hører til, så ta det bort.
// Farger på flekker: 0,5 er uendret, 0 er svart og 1 er dobbelt så lyst. shade er fargen på det mørke i bildet, og bright på det lyse.

import { CELL, GRASS, HOUSE, LOBBY, SHIP } from './bane.js';
import { air } from './ruinlys.js';

const [YELLOW, TILES, CONCRETE, RUST] = [1, 2, 3, 4];

const onFloor = (style) => (bane, head) => bane.floorAt(Math.floor(head.x / CELL), Math.floor(head.z / CELL)) === style;

const under = (bane, head) => head.y < -0.3;
const styleOf = (bane) => bane.floor?.find((f) => f && f < 6) ?? CONCRETE;

const PRISON = [
  { kind: 'streker', share: 0.14, wide: [0.7, 1], y: [0.9, 1.4], tint: [0.95, 0.95, 0.95], much: 0.8, turn: 0.1 },
  { kind: 'hender', share: 0.12, wide: [0.5, 0.75], y: [1, 1.5], tint: [0.16, 0.12, 0.12], much: 0.85, turn: 0.5 },
  { kind: 'klor', share: 0.12, wide: [0.7, 1.1], y: [0.9, 1.6], tint: [0.12, 0.12, 0.12], much: 0.9, turn: 0.5 },
  { kind: 'drypp', share: 0.35, wide: [1, 1.8], high: [0.8, 1.8], y: [2.5, 2.6], tint: [0.16, 0.18, 0.2], much: 0.9 },
  { kind: 'fukt', share: 0.2, wide: [0.9, 1.7], y: [0.3, 1.2], tint: [0.24, 0.27, 0.3], turn: 3 },
  { kind: 'riper', on: 'gulv', share: 0.4, wide: [1.2, 1.9], tint: [0.18, 0.2, 0.22], much: 0.8 },
  { kind: 'dam', on: 'gulv', share: 0.16, wide: [1.2, 1.9], tint: [0.2, 0.25, 0.28], much: 0.7 },
];
const ARENA = {
  shade: [0.74, 0.92, 1.36], bright: [1.22, 1.01, 0.78], vivid: 0.28, punch: 0.35, gain: 1.45,
  mist: { tint: [1.2, 0.72, 0.38], thick: 0.06, high: 0.8, way: [0.3, 0.14] },
  far: { tint: [0.1, 0.22, 0.42], much: 0.3, between: [16, 50] },
  drifts: [
    { many: 90, tint: [0.95, 0.24, 0.03], tint2: [0.9, 0.42, 0.09], size: 0.015, way: [0.12, 0.42, 0.06], sway: 0.5, blink: 0.6, wide: 18, tall: 6 },
    { many: 60, tint: [0.2, 0.12, 0.06], size: 0.011, way: [0.5, -0.02, 0.22], sway: 0.4, wide: 13, tall: 2 },
  ],
};
const VINES = [{ share: 0.14, sag: [0.4, 1.6], wide: [0.012, 0.026], tint: [0.12, 0.2, 0.05] }];
const LEAVES = [
  { many: 34, tint: [0.42, 0.5, 0.1], tint2: [0.75, 0.42, 0.1], size: 0.036, way: [0.22, -0.26, 0.12], sway: 0.6, glow: 0, flat: 1, wide: 18, tall: 7, low: 0, much: 0.95 },
  { many: 40, tint: [0.8, 0.7, 0.35], size: 0.01, way: [0.05, 0.02, 0.04], sway: 0.4, blink: 0.7, wide: 12, tall: 4 },
];
const OUTSIDE = { shade: [0.84, 0.94, 1.2], bright: [1.12, 1.01, 0.88], vivid: 0.18, hangs: VINES };

const HALLS = {}; // etter gulvet, se nederst

const RECIPES = {
  // Labyrinten: du har gått deg bort i noe som ble forlatt for lenge siden. Varme øyer av lys, og kaldt mørke mellom dem.
  'martins-kart': {
    // Betongen er kald, og lampene er varme.
    shade: [0.72, 0.97, 1.2], bright: [1.18, 1.02, 0.82], vivid: 0.2, punch: 0.85, gain: 1.6, ambient: 1.3, haze: [0.22, 0.35, 0.38],
    mist: { tint: [0.52, 0.64, 0.64], thick: 0.13, high: 0.4 },
    far: { tint: [0.06, 0.26, 0.33], much: 0.55, between: [6, 22] },
    zones: [
      // Basen er det trygge stedet: varm, klar luft.
      { on: onFloor(LOBBY), shade: [0.86, 0.94, 1.14], bright: [1.12, 1.02, 0.9], vivid: 0.22, punch: 0.45, gain: 1.2, mist: { tint: [0.5, 0.5, 0.6], thick: 0.035, high: 0.3 }, far: { tint: [0.1, 0.2, 0.34], much: 0.3, between: [10, 30] } },
      // De gule gangene er innestengte og litt kvalme.
      { on: onFloor(YELLOW), shade: [0.92, 0.9, 0.86], bright: [1.2, 1.03, 0.74], vivid: 0.12, haze: [0.4, 0.36, 0.2], mist: { tint: [0.62, 0.56, 0.36], thick: 0.11, high: 0.45 }, far: { tint: [0.2, 0.24, 0.16], much: 0.5, between: [6, 20] } },
      // Flisene er kalde og sykelig grønne.
      { on: onFloor(TILES), shade: [0.7, 1.06, 1.06], bright: [0.98, 1.08, 0.94], haze: [0.2, 0.4, 0.34], mist: { tint: [0.46, 0.7, 0.62], thick: 0.15, high: 0.35 }, far: { tint: [0.04, 0.3, 0.26], much: 0.6, between: [5, 20] } },
      { on: onFloor(RUST), shade: [0.86, 0.9, 1.16], bright: [1.25, 0.96, 0.74], haze: [0.4, 0.26, 0.18], mist: { tint: [0.66, 0.5, 0.4], thick: 0.13, high: 0.45 } },
    ],
    stains: [
      { kind: 'drypp', share: 0.6, wide: [1.2, 1.9], high: [1, 2.2], y: [2.6, 2.6], tint: [0.1, 0.07, 0.03], much: 1.2, style: [YELLOW], lift: 0.055 },
      { kind: 'fukt', share: 0.35, wide: [0.9, 1.8], y: [0.3, 1.3], tint: [0.14, 0.13, 0.05], much: 1.1, turn: 3, style: [YELLOW], lift: 0.055 },
      { kind: 'avskalling', share: 0.22, wide: [0.7, 1.5], y: [0.6, 2], tint: [0.76, 0.74, 0.68], much: 0.8, turn: 3, style: [YELLOW], lift: 0.055 },
      { kind: 'drypp', share: 0.5, wide: [1.2, 1.9], high: [1, 2], y: [2.2, 2.4], tint: [0.12, 0.13, 0.12], much: 1.2, style: [TILES, CONCRETE] },
      { kind: ['kritt', 'streker'], share: 0.08, wide: [0.6, 0.9], y: [0.9, 1.4], tint: [1, 1, 0.94], much: 1, turn: 0.15, style: [CONCRETE, RUST] },
      { kind: 'sprekk', share: 0.3, wide: [1, 1.9], y: [0.7, 2], tint: [0.08, 0.08, 0.08], much: 0.9, turn: 3, style: [TILES, CONCRETE] },
      { kind: 'mose', share: 0.3, wide: [1, 1.9], high: [0.35, 0.8], y: [0.1, 0.3], tint: [0.3, 0.6, 0.1], much: 1.1, style: [TILES, CONCRETE] },
      { kind: 'rust', share: 0.6, wide: [1, 1.8], high: [0.9, 1.8], y: [1.5, 2.1], tint: [0.7, 0.2, 0.04], much: 1.1, style: [RUST] },
      { kind: 'smuss', on: 'gulv', share: 0.5, wide: [1.4, 2], tint: [0.14, 0.12, 0.09], much: 0.8 },
      { kind: 'dam', on: 'gulv', share: 0.2, wide: [1, 1.8], tint: [0.16, 0.19, 0.2], much: 0.7, style: [YELLOW, CONCRETE] },
      { kind: 'lys', on: 'gulv', near: 'lampe', share: 1, wide: 3.6, tint: [1, 0.92, 0.68], much: 0.9 },
    ],
    hangs: [
      { share: 0.12, sag: [0.4, 1.3], wide: [0.007, 0.013], tint: [0.05, 0.05, 0.05], style: [CONCRETE, RUST], group: 3 },
      { share: 0.2, free: false, sag: [0.12, 0.4], wide: [0.01, 0.018], tint: [0.06, 0.05, 0.05], style: [CONCRETE, RUST, TILES] },
    ],
    moth: 0.55,
  },

  // Havet: du er liten, og det er noe stort der nede. Klart og blått der månen når ned, og svart under deg.
  havet: {
    shade: [0.6, 0.98, 1.35], bright: [0.9, 1.06, 1.08], vivid: 0.3, gain: 1.7, ambient: 1.6, fog: 0.8, haze: [0.012, 0.075, 0.1],
    drifts: [
      { many: 150, tint: [0.16, 0.34, 0.36], tint2: [0.1, 0.24, 0.34], size: 0.012, way: [0.02, -0.05, 0.03], sway: 0.3, wide: 11, tall: 7, low: 0, on: under },     // det som daler ned fra flaten
      { many: 26, tint: [0.1, 0.75, 0.8], tint2: [0.35, 0.35, 0.95], size: 0.035, way: [0.05, 0.04, 0.02], sway: 0.7, blink: 1, wide: 18, tall: 8, low: 0, on: under }, // dyr som lyser av seg selv
    ],
  },

  // Husene på gresset: for søtt til å være sant. Alt er litt for grønt og litt for rosa, og disen ligger i dumpene.
  bum: {
    shade: [0.86, 0.9, 1.22], bright: [1.12, 1.02, 0.96], vivid: 0.3,
    mist: { tint: [1.0, 1.15, 1.2], thick: 0.01, high: 0.4, way: [0.2, 0.1] }, // tynn, for rosa eller tett dis gjør gresset grått
    far: { tint: [0.75, 1.2, 1.6], much: 0.24, between: [26, 95] },
    stains: [
      { kind: 'hender', share: 0.28, wide: [0.32, 0.5], y: [0.5, 1.2], tint: [0.26, 0.12, 0.1], much: 0.9, turn: 0.5, style: [HOUSE] },
      { kind: 'drypp', share: 0.5, wide: [1.2, 1.8], high: [0.8, 1.7], y: [2.6, 2.6], tint: [0.16, 0.13, 0.1], much: 0.9, style: [HOUSE] },
      { kind: ['kritt', 'streker'], share: 0.25, wide: [0.5, 0.8], y: [0.6, 1.1], tint: [1, 0.95, 0.9], much: 0.9, turn: 0.2, style: [HOUSE] },
      { kind: 'smuss', on: 'gulv', share: 0.8, wide: [1.3, 1.9], tint: [0.18, 0.14, 0.1], much: 0.8, style: [HOUSE] },
    ],
    drifts: [
      { many: 46, tint: [1, 0.62, 0.74], tint2: [1, 0.86, 0.9], size: 0.03, way: [0.35, -0.16, 0.18], sway: 0.5, glow: 0, flat: 1, wide: 18, tall: 5, low: 0, on: onFloor(GRASS), much: 0.95 }, // rosa kronblader, uten at det er et tre med blomster
    ],
  },

  // Ruinbyen: varm støv i sola, kalde skygger, og noe som brenner et sted. Når stormen kommer, går alt varmt bort.
  ruinbyen: {
    shade: [0.8, 0.93, 1.26], bright: [1.14, 1.01, 0.84], vivid: 0.2,
    mist: { tint: [0.72, 0.5, 0.36], thick: 0.035, high: 0.9, floor: -0.2, way: [0.5, 0.2] },
    far: { tint: [0.36, 0.34, 0.46], much: 0.28, between: [14, 70] },
    zones: [
      { on: () => air.uSunny.value.x < 0.25, shade: [0.7, 1, 1.12], bright: [0.96, 1.06, 1.04], vivid: 0.3, mist: { tint: [0, 0, 0], thick: 0 }, far: { tint: [0, 0, 0], much: 0 } }, // under vann
      { on: () => air.uSunny.value.x < 1 && air.uRainy.value < 0.2, shade: [0.74, 0.96, 1.24], bright: [1.02, 1.06, 1.06], vivid: 0.12, mist: { tint: [0.13, 0.18, 0.2], thick: 0.04, high: 0.8, way: [1.4, 0.5] }, far: { tint: [0.05, 0.09, 0.12], much: 0.3, between: [12, 60] } }, // stille før den store bølgen
      { on: () => air.uSunny.value.x < 1, shade: [0.43, 0.57, 0.73], bright: [1.14, 1.15, 1.13], vivid: 0.14, mist: { tint: [0.085, 0.118, 0.135], thick: 0.016, high: 0.8, way: [1.4, 0.5] }, far: { tint: [0.05, 0.09, 0.12], much: 0.3, between: [12, 60] } }, // stormen
    ],
    hangs: [
      { share: 0.16, sag: [0.3, 1.5], wide: [0.008, 0.02], tint: [0.12, 0.09, 0.07], sway: 0.8 },
      { share: 0.05, sag: [0.6, 1.4], wide: [0.12, 0.26], tint: [0.4, 0.2, 0.13], sway: 1.6, rag: 1 },
    ],
    drifts: [
      { many: 26, tint: [0.95, 0.2, 0.02], tint2: [0.9, 0.36, 0.06], size: 0.014, way: [0.5, 0.22, 0.25], sway: 0.6, blink: 0.8, wide: 16, tall: 6, on: () => air.uSunny.value.x > 1 },
      { many: 90, tint: [0.13, 0.08, 0.045], size: 0.01, way: [1.5, -0.05, 0.6], sway: 0.3, wide: 12, tall: 2.4, on: () => air.uSunny.value.x > 1 },
    ],
  },

  // Øya: natt, fukt og lyskastere. Du er den som gjemmer seg, og mørket er på din side.
  oya: {
    shade: [0.72, 0.95, 1.3], bright: [1.1, 1.02, 0.9], vivid: 0.2,
    mist: { tint: [0.1, 0.145, 0.2], thick: 0.09, high: 0.45, floor: 0.1, way: [0.25, 0.1] },
    far: { tint: [0.03, 0.055, 0.1], much: 0.4, between: [10, 45] },
    stains: [
      { kind: 'drypp', share: 0.75, wide: [1.2, 1.9], high: [1.2, 2.6], y: [3, 3.6], tint: [0.12, 0.13, 0.14], much: 1 },
      { kind: 'mose', share: 0.6, wide: [1.2, 1.9], high: [0.5, 1.1], y: [0.1, 0.4], tint: [0.32, 0.6, 0.18], much: 1 },
      { kind: 'sprekk', share: 0.3, wide: [1.2, 1.9], y: [0.8, 2], tint: [0.12, 0.12, 0.13], turn: 3 },
      { kind: 'fukt', share: 0.4, wide: [1, 1.8], y: [0.5, 2], tint: [0.24, 0.26, 0.28], turn: 3 },
      { kind: ['streker', 'klor'], share: 0.1, wide: [0.7, 1], y: [1, 1.5], tint: [0.85, 0.85, 0.85], much: 0.8, turn: 0.2 },
    ],
    hangs: [{ share: 0.2, sag: [0.2, 0.7], wide: [0.01, 0.02], tint: [0.1, 0.12, 0.06] }],
    drifts: [{ many: 22, tint: [0.7, 0.95, 0.25], tint2: [0.95, 0.8, 0.2], size: 0.022, way: [0, 0, 0], sway: 1, blink: 1, wide: 18, tall: 2.2, low: 0.2 }],
  },

  // Kopiene: et kaldt laboratorium der noen har prøvd å komme seg ut.
  kopiene: {
    shade: [0.6, 0.94, 1.34], bright: [1.02, 1.05, 1.02], vivid: 0.14, punch: 0.8, gain: 1.4, ambient: 0.9, haze: [0.1, 0.24, 0.38],
    mist: { tint: [0.62, 0.82, 0.96], thick: 0.17, high: 0.3, way: [0.18, 0.05] },
    far: { tint: [0.05, 0.28, 0.46], much: 0.55, between: [6, 24] },
    stains: [...PRISON, { kind: 'lys', on: 'gulv', near: 'lampe', share: 1, wide: 3.4, tint: [0.78, 0.95, 1], much: 0.85 }],
    hangs: [
      { share: 0.12, sag: [0.4, 1.2], wide: [0.008, 0.014], tint: [0.06, 0.06, 0.07], group: 3 },
      { share: 0.1, free: false, sag: [0.15, 0.45], wide: [0.012, 0.02], tint: [0.32, 0.07, 0.05] },
    ],
    drifts: [{ many: 60, tint: [0.5, 0.75, 0.95], size: 0.008, way: [0.03, -0.09, 0.02], sway: 0.15, wide: 9, tall: 2.7, blink: 0.4 }], // rim som daler
  },

  // Arenaen: alle ser på deg. Varm sand og ild nede, og en kald hall langt der oppe.
  arena: ARENA, gladiator: ARENA, bossjakt: ARENA,

  // Romskipet: det er noe sykt om bord, og det vokser.
  romskip: {
    shade: [0.72, 1.02, 1.16], bright: [1.1, 1.02, 0.92], vivid: 0.24, punch: 0.7, gain: 1.35, ambient: 0.9,
    mist: { tint: [0.4, 0.78, 0.6], thick: 0.15, high: 0.32, way: [0.1, 0.16] },
    far: { tint: [0.06, 0.24, 0.3], much: 0.5, between: [8, 28] },
    stains: [
      { kind: 'klor', share: 0.16, wide: [0.7, 1.2], y: [1, 1.7], tint: [0.1, 0.1, 0.1], much: 1, turn: 0.5 },
      { kind: 'drypp', share: 0.4, wide: [1, 1.8], high: [0.9, 2], y: [2.5, 2.6], tint: [0.1, 0.24, 0.14], much: 1 },
      { kind: 'rust', share: 0.35, wide: [1, 1.7], high: [0.8, 1.5], y: [1.4, 2.1], tint: [0.55, 0.24, 0.08], much: 0.9 },
      { kind: 'mose', share: 0.22, wide: [0.9, 1.8], high: [0.4, 1.1], y: [0.1, 0.4], tint: [0.18, 0.72, 0.42], much: 1 }, // det som vokser
      { kind: 'mose', on: 'gulv', share: 0.14, wide: [1, 1.9], tint: [0.16, 0.6, 0.36], much: 0.9 },
      { kind: 'sot', share: 0.12, wide: [1.1, 1.7], y: [1.1, 1.6], tint: [0.08, 0.08, 0.08], much: 1 },
      { kind: 'riper', on: 'gulv', share: 0.35, wide: [1.2, 1.9], tint: [0.2, 0.2, 0.2], much: 0.8 },
      { kind: 'dam', on: 'gulv', share: 0.16, wide: [1.2, 1.9], tint: [0.12, 0.26, 0.2], much: 0.8 },
      { kind: 'lys', on: 'gulv', near: 'lampe', share: 1, wide: 3.4, tint: [0.9, 1, 0.95], much: 0.8 },
    ],
    hangs: [
      { share: 0.2, sag: [0.4, 1.3], wide: [0.008, 0.016], tint: [0.07, 0.06, 0.06], group: 3 },
      { share: 0.14, free: false, sag: [0.2, 0.5], wide: [0.014, 0.024], tint: [0.1, 0.24, 0.16] },
    ],
    drifts: [
      { many: 60, tint: [0.35, 0.9, 0.5], tint2: [0.5, 0.75, 0.3], size: 0.011, way: [0.02, 0.05, 0.03], sway: 0.3, blink: 0.7, wide: 11, tall: 2.6 }, // sporer
    ],
  },

  // Endeløse ganger og Be the monster går gjennom de samme stilene. Hver får sin egen luft.
  uendelig: (bane) => HALLS[styleOf(bane)], monsteret: (bane) => (bane.air ? { ...OUTSIDE } : HALLS[styleOf(bane)]), sandbox: (bane) => (bane.wilds ? RECIPES.overlev : bane.pieces ? null : HALLS[styleOf(bane)]),

  // Be a statue: en statuehall om natten. Varmt lampelys, kaldt måneskinn og helt stille.
  ting: {
    shade: [0.94, 0.9, 1.1], bright: [1.12, 1.02, 0.88], vivid: 0.2,
    mist: { tint: [0.6, 0.62, 0.7], thick: 0.014, high: 0.7 },
    drifts: [{ many: 70, tint: [0.86, 0.78, 0.62], size: 0.008, way: [0.02, -0.02, 0.02], sway: 0.25, blink: 0.5, wide: 9, tall: 2.6 }],
  },

  // Gun Ape PvP: skitten og hard der det er hall, og samme luft som stedet ellers når det er ute.
  duell: (bane) => (bane.pieces || bane.air ? { ...OUTSIDE } : { ...HALLS[bane.looks === 'kopiene' ? SHIP : CONCRETE], drifts: [{ many: 60, tint: [0.5, 0.42, 0.3], size: 0.009, way: [0.1, -0.03, 0.05], sway: 0.2, wide: 10, tall: 2.6 }] }),

  // De hemmelige verdenene. Hver er en liten belønning, så her er det klare farger og ingen skitt.
  tretopp: { shade: [0.84, 0.98, 1.16], bright: [1.12, 1.02, 0.86], vivid: 0.24, far: { tint: [0.62, 0.6, 0.42], much: 0.3, between: [16, 60] }, hangs: VINES, drifts: LEAVES },
  kokos: { shade: [0.86, 0.94, 1.2], bright: [1.12, 1.01, 0.86], vivid: 0.24, far: { tint: [0.8, 0.5, 0.34], much: 0.28, between: [16, 60] }, hangs: VINES, drifts: LEAVES },
  klosser: { shade: [0.84, 0.94, 1.2], bright: [1.08, 1.02, 0.94], vivid: 0.26, drifts: [{ many: 40, tint: [1, 1, 1], tint2: [1, 0.9, 0.55], size: 0.02, way: [0.1, 0.05, 0.06], sway: 0.4, blink: 0.9, wide: 16, tall: 6 }] },
  lava: {
    shade: [0.94, 0.82, 1.06], bright: [1.2, 1, 0.78], vivid: 0.24, far: { tint: [0.4, 0.12, 0.05], much: 0.34, between: [10, 50] },
    hangs: [{ share: 0.14, sag: [0.4, 1.4], wide: [0.012, 0.024], tint: [0.12, 0.1, 0.1] }],
    drifts: [{ many: 90, tint: [1.0, 0.24, 0.03], tint2: [0.95, 0.42, 0.08], size: 0.016, way: [0.1, 0.7, 0.05], sway: 0.5, blink: 0.5, wide: 16, tall: 9, low: -3 }],
  },
  kjokken: { shade: [0.9, 0.94, 1.14], bright: [1.1, 1.01, 0.88], vivid: 0.2, far: { tint: [1, 0.8, 0.54], much: 0.26, between: [14, 60] }, drifts: [{ many: 80, tint: [0.95, 0.75, 0.45], size: 0.014, way: [0.05, -0.05, 0.03], sway: 0.4, blink: 0.6, wide: 16, tall: 8, low: -2 }] },
  takene: { shade: [0.86, 0.88, 1.24], bright: [1.14, 1, 0.86], vivid: 0.22, far: { tint: [0.7, 0.36, 0.46], much: 0.2, between: [24, 110] }, hangs: [{ share: 0.12, sag: [0.5, 1.4], wide: [0.1, 0.24], tint: [0.6, 0.18, 0.14], sway: 1.8, rag: 1 }], drifts: [{ many: 34, tint: [0.95, 0.4, 0.1], size: 0.016, way: [0.7, 0.1, 0.3], sway: 0.6, blink: 0.7, wide: 18, tall: 6 }] },
  maane: { shade: [0.76, 0.94, 1.3], bright: [1.05, 1.01, 0.95], vivid: 0.14, mist: { tint: [0.16, 0.2, 0.3], thick: 0.02, high: 0.5, way: [0.05, 0.02] }, drifts: [{ many: 50, tint: [0.6, 0.7, 0.95], size: 0.01, way: [0.02, 0.03, 0.02], sway: 0.3, blink: 0.9, wide: 14, tall: 4 }] },

  // Jungelen og stedet over trærne er løftet før. Her er det bare dybde i fargene og litt liv i lufta.
  jungel: { shade: [0.86, 0.97, 1.14], bright: [1.08, 1.02, 0.92], vivid: 0.12, drifts: LEAVES },
  krone: { shade: [0.86, 0.95, 1.18], bright: [1.08, 1.01, 0.92], vivid: 0.16, drifts: [LEAVES[0]] },
  overlev: { shade: [0.84, 0.94, 1.2], bright: [1.12, 1.01, 0.86], vivid: 0.14, drifts: LEAVES },
};

// Gangene i modusene har bare én stil om gangen, og låner lufta og flekkene fra labyrinten.
{
  const maze = RECIPES['martins-kart'];
  // Der er det lampe i nesten hver rute, så lyset skal ikke forsterkes like mye.
  const calm = { gain: 1.12, stains: maze.stains.filter((m) => m.kind !== 'lys'), zones: undefined };
  const zone = (i) => ({ ...maze, ...maze.zones[i], ...calm, on: undefined });
  Object.assign(HALLS, { [YELLOW]: zone(1), [TILES]: zone(2), [CONCRETE]: { ...maze, ...calm, gain: 1.3 }, [RUST]: zone(3), [SHIP]: { ...RECIPES.kopiene } });
}

export const recipeOf = (bane) => {
  const recipe = RECIPES[bane.key];
  return typeof recipe === 'function' ? recipe(bane) ?? null : recipe ?? null;
};
