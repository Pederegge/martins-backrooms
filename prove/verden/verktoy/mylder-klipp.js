// Bevegelsene til apene i byen i jungelen, se mylder.js. Brukes bare av mylder.cjs, som regner dem ut én gang og skriver dem til modeller/mylder-3.bin.
// Hver bevegelse går i ring: long er hvor mange sekunder den varer, og do svarer med hva apen gjør når k går fra 0 til 1.
// L og R er stedene hendene er: til siden, opp og fram fra bakken under apen. up løfter den, x og z flytter den, spin er kollbøtter framover, roll legger den på siden og turn snur den.
// grounded er hendene som står i bakken: sant for begge, 'R' for den høyre.
// ting er opptil fire ting den holder på med: [form, x, y, z, rundt x, rundt y, rundt z]. Formene står i mylderting.js.
const { sin, cos, abs, PI, max, min, floor } = Math;
const TAU = 2 * PI;
const ease = (t, a, b) => { const k = min(1, max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const hump = (t, a, b) => (t <= a || t >= b ? 0 : sin((PI * (t - a)) / (b - a)));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const L = (x, y, z) => [x, y, z];
const R = (x, y, z) => [-x, y, z];

// Går på knokene, en hånd om gangen, slik aper gjør. Kroppen ligger framover og henger mellom skuldrene, vekten ruller over på hånda som bærer,
// skulderen følger hånda fram, og hodet holdes rolig. grounded: hendene er steder i bakken, og ikke på kroppen, så de står fast mens kroppen ruller over dem.
const HOLDS = 0.58; // så stor del av skrittet hver hånd bærer
const gait = (long, speed) => (k) => {
  const reach = speed * long * HOLDS;
  const hand = (p) => { const t = (k + p) % 1; const s = (t - HOLDS) / (1 - HOLDS); return t < HOLDS ? [0.3, 0.02, 0.3 + reach / 2 - reach * (t / HOLDS)] : [0.3 + 0.1 * sin(PI * s), 0.02 + 0.19 * sin(PI * s ** 0.8), 0.3 - reach / 2 + reach * ease(s, 0, 1)]; };
  const [l, r] = [hand(0), hand(0.5)];
  const over = cos(TAU * (k - HOLDS / 2)); // 1 når venstre hånd bærer
  const turn = -0.2 * cos(TAU * (k - 0.04));
  return { grounded: true, up: 0.13 + 0.035 * cos(2 * TAU * (k - HOLDS / 2)), x: 0.055 * over, turn, tip: 0.74 + 0.06 * sin(2 * TAU * k), roll: -0.1 * over, nod: -0.6 + 0.06 * cos(2 * TAU * k), headTurn: -turn, headRoll: 0.07 * over, L: L(...l), R: R(...r) };
};
// Løper i byks: begge hendene i bakken nesten samtidig, kroppen kastes fram mellom dem, og så er den i lufta.
const bound = (long, speed) => (k) => {
  const [down, late] = [0.4, 0.12];
  const reach = speed * long * down;
  const hand = (p) => { const t = (k - p + 1) % 1; const s = (t - down) / (1 - down); return t < down ? [0.27, 0.02, 0.34 + reach / 2 - reach * (t / down)] : [0.27 + 0.12 * sin(PI * s), 0.02 + 0.34 * sin(PI * s), 0.34 - reach / 2 + reach * ease(s, 0, 0.92)]; };
  const fly = max(0, sin((PI * (k - 0.46)) / 0.58));
  const dive = cos(TAU * (k - 0.06));
  return { grounded: true, up: 0.12 + 0.24 * fly, tip: 0.66 + 0.36 * dive, turn: 0.1, roll: 0.05 * sin(TAU * k), nod: -0.5 - 0.3 * dive, headTurn: -0.1, L: L(...hand(0)), R: R(...hand(late)), mood: 'laugh' };
};
// Bærer kurven på hodet med den ene hånda, og går på den andre: hånda i bakken, kroppen svinger forbi, og så setter den seg et øyeblikk til hånda er framme igjen.
const lug = (long, speed) => (k) => {
  const down = 0.62;
  const reach = speed * long * down;
  const s = (k - down) / (1 - down);
  const hand = k < down ? [0.36, 0.02, 0.26 + reach / 2 - reach * (k / down)] : [0.36 + 0.08 * sin(PI * s), 0.02 + 0.2 * sin(PI * s), 0.26 - reach / 2 + reach * ease(s, 0, 1)];
  const lifts = k < down ? sin((PI * k) / down) : 0;
  const sway = cos(TAU * (k - down / 2));
  const roll = 0.13 * sway;
  const turn = 0.16 * cos(TAU * k);
  return { grounded: 'R', up: 0.03 + 0.1 * lifts, x: -0.05 * sway, turn, roll, tip: 0.5, nod: -0.36, headRoll: -0.5 * roll, headTurn: -turn, L: L(0.2, 1.04, -0.02), R: R(...hand), ting: [['kurv', 0.02 - 0.04 * sway, 1.1, -0.06, -0.42, 0, -0.8 * roll]] };
};
// Ser seg rundt slik dyr gjør: kaster blikket til siden, holder det der, og så til den andre.
const glances = (k, list) => { let out = list.at(-1)[1]; for (const [at, to] of list) { const t = ease(k, at, at + 0.06); out += (to - out) * t; } return out; };

export const CLIPS = {
  // Danser: to hopp til hver side med hendene i været.
  dans: { long: 1.8, do: (k) => { const b = k * TAU * 2; return { up: 0.13 * abs(sin(b)), x: 0.22 * sin(k * TAU), headRoll: 0.24 * sin(b), roll: 0.1 * sin(b), L: L(0.34, 0.82 + 0.24 * sin(b), 0.14), R: R(0.34, 0.82 - 0.24 * sin(b), 0.14), mood: 'laugh' }; } },
  // Snurrer rundt på stedet med armene rett ut.
  snurr: { long: 2.4, do: (k) => ({ turn: TAU * (k + 0.08 * sin(k * TAU)), up: 0.1 * abs(sin(k * TAU * 2)), L: L(0.52, 0.62 + 0.1 * sin(k * TAU), 0.05), R: R(0.52, 0.62 - 0.1 * sin(k * TAU), 0.05), headRoll: 0.2, mood: 'laugh' }) },
  // Vinker med hele armen og hopper litt.
  vink: { long: 1.6, do: (k) => ({ up: 0.09 * abs(sin(k * TAU)), roll: 0.06 * sin(k * TAU), L: L(0.36 + 0.16 * sin(k * TAU * 3), 0.98, 0.1), R: R(0.26, 0.3, 0.24), mood: 'laugh' }) },
  // Vinker med begge armene over hodet.
  rop: { long: 1.3, do: (k) => ({ up: 0.16 * abs(sin(k * TAU)), L: L(0.3 + 0.18 * sin(k * TAU * 2), 1.0, 0.06), R: R(0.3 + 0.18 * sin(k * TAU * 2), 1.0, 0.06), nod: -0.2, mood: 'laugh' }) },
  klapp: { long: 1.2, do: (k) => { const w = 0.05 + 0.15 * abs(sin(k * TAU * 2)); return { up: 0.05 * abs(sin(k * TAU)), L: L(w, 0.58, 0.32), R: R(w, 0.58, 0.32), headRoll: 0.1 * sin(k * TAU), mood: 'laugh' }; } },
  // Trommer på en tromme foran seg.
  tromme: { long: 1.6, do: (k) => { const b = k * 8; const n = floor(b); const hit = 1 - abs(2 * (b - n) - 1); const h = (s) => 0.5 + (n % 2 === s ? 0.34 * hit : 0.1); return { headRoll: 0.14 * sin(k * TAU * 2), nod: 0.12 * sin(k * TAU * 4), L: L(0.15, h(0), 0.44), R: R(0.15, h(1), 0.44), ting: [['tromme', 0, 0, 0.5, 0, 0, 0]], mood: 'laugh' }; } },
  // Hamrer, og ser på arbeidet iblant.
  hamre: { long: 3, do: (k) => { const t = k * 5; const f = t % 1; const rest = t > 4; const up = rest ? 0.12 : 0.55 * sin(PI * min(1, f * 1.2)); return { nod: rest ? -0.05 : 0.2, headRoll: rest ? 0.25 : 0, L: L(0.2, 0.16, 0.42), R: R(0.13, 0.26 + up, 0.42), ting: [['hammer', -0.13, 0.26 + up, 0.46, -0.9 * (up / 0.55) + 0.15, 0, 0]] }; } },
  // Sager i en stokk.
  sag: { long: 1.1, do: (k) => { const s = 0.17 * sin(k * TAU); return { nod: 0.16, roll: 0.03 * sin(k * TAU), z: 0.05 * sin(k * TAU), L: L(0.24, 0.42, 0.36), R: R(0.08, 0.56, 0.34 + s), ting: [['sag', -0.08, 0.5, 0.62 + s, 0, 0, 0], ['bukk', 0, 0, 0.72, 0, 0, 0]] }; } },
  // Sjonglerer tre kokosnøtter.
  sjonglere: { long: 1.8, do: (k) => {
    const nut = (n) => { const t = (k * 2 + n / 3) % 1; const side = floor(k * 2 + n / 3) % 2 ? 1 : -1; const up = 1.15 * 4 * t * (1 - t); return ['nott', side * (0.24 - 0.48 * t), 0.68 + up, 0.34, t * 6, 0, 0]; };
    const h = (p) => 0.58 + 0.1 * sin(k * TAU * 3 + p);
    return { nod: -0.32, headRoll: 0.1 * sin(k * TAU), L: L(0.24, h(0), 0.32), R: R(0.24, h(PI), 0.32), ting: [nut(0), nut(1), nut(2)], mood: 'laugh' };
  } },
  // Rører i en stor gryte med begge hendene på skjea.
  rore: { long: 2.2, do: (k) => { const [a, b] = [0.14 * sin(k * TAU), 0.14 * cos(k * TAU)]; return { nod: 0.2, roll: 0.05 * sin(k * TAU), L: L(0.03 + a, 0.94, 0.42 + b * 0.8), R: [a * 0.9 - 0.03, 0.8, 0.46 + b * 0.8], ting: [['skje', a, 0.86, 0.45 + b * 0.8, 0.12 * cos(k * TAU), 0, -0.2 * sin(k * TAU)], ['gryte', 0, 0, 0.72, 0, 0, 0]] }; } },
  // Løper og går på knokene.
  lope: { long: 0.6, do: bound(0.6, 2.8) },
  ga: { long: 0.94, do: gait(0.94, 1.4) },
  // Går i kø og danser, med hendene på den foran.
  konga: { long: 1.6, do: (k) => { const b = k * TAU * 2; const kick = hump(k, 0.72, 0.98); return { up: 0.09 * abs(sin(b)) + 0.1 * kick, roll: 0.14 * sin(b), headRoll: 0.2 * sin(b), L: L(0.17, 0.62, 0.46), R: R(0.17, 0.62, 0.46), mood: 'laugh' }; } },
  // Bærer en høy stabel med frukt på hodet, og den vingler.
  baere: { long: 1, do: lug(1, 0.8) },
  // Løper oppå en diger ball.
  ball: { long: 1.6, do: (k) => { const b = sin(k * TAU); return { up: 0.84 + 0.02 * abs(sin(k * TAU * 2)), roll: 0.16 * b, x: 0.07 * b, headRoll: -0.2 * b, L: L(0.5, 0.72 - 0.25 * b, 0.04), R: R(0.5, 0.72 + 0.25 * b, 0.04), ting: [['ball', 0, 0.44, 0, k * TAU, 0, 0]], mood: 'laugh' }; } },
  // Balanserer på line med en lang stang.
  line: { long: 3, do: (k) => { const b = sin(k * TAU) + 0.35 * sin(k * TAU * 3); return { up: 0.03 * abs(sin(k * TAU * 4)), roll: 0.13 * b, headRoll: -0.16 * b, L: L(0.4, 0.5 - 0.12 * b, 0.26), R: R(0.4, 0.5 + 0.12 * b, 0.26), ting: [['stang', 0, 0.5, 0.29, 0, 0, -0.28 * b]] }; } },
  // Henger i en arm og svinger.
  henge: { long: 2.6, hang: true, do: (k) => { const b = sin(k * TAU); return { swing: 0.42 * b, headRoll: -0.2 * b, L: L(0.1, 1.06, 0.02), R: R(0.4, 0.5 + 0.3 * abs(b), 0.12), mood: 'laugh' }; } },
  // Henger opp ned og klapper.
  oppned: { long: 2.4, hang: true, do: (k) => { const b = sin(k * TAU); const w = 0.07 + 0.13 * abs(sin(k * TAU * 2)); return { swing: 0.3 * b, flip: true, L: L(w, 0.98, 0.26), R: R(w, 0.98, 0.26), mood: 'laugh' }; } },
  // Spretter rett opp med en kollbøtte.
  sprett: { long: 1.5, do: (k) => { const h = 4 * k * (1 - k); return { up: 1.55 * h, spin: TAU * ease(k, 0.18, 0.82), L: L(0.36, 0.55 + 0.42 * h, 0.1), R: R(0.36, 0.55 + 0.42 * h, 0.1), mood: 'laugh' }; } },
  // Hopper bare, høyt, med armene opp.
  hopp: { long: 1.0, do: (k) => { const h = 4 * k * (1 - k); return { up: 0.55 * h, L: L(0.36, 0.45 + 0.5 * h, 0.1), R: R(0.36, 0.45 + 0.5 * h, 0.1), mood: 'laugh' }; } },
  // Slår hjul fram og tilbake.
  hjul: { long: 3.2, do: (k) => { const a = ease(k, 0.05, 0.45) - ease(k, 0.55, 0.95); return { x: -1.5 + 3 * a, cart: -TAU * a, L: L(0.42, 0.92, 0.04), R: R(0.42, 0.92, 0.04), mood: 'laugh' }; } },
  // Sitter og sover. Hodet synker ned, og magen går opp og ned.
  sove: { long: 3.6, do: (k) => ({ nod: 0.42 + 0.06 * sin(k * TAU), headRoll: 0.2, L: L(0.13, 0.13 + 0.01 * sin(k * TAU), 0.2), R: R(0.13, 0.13, 0.2), closed: true }) },
  // Sitter på kanten med en fiskestang, og napper til.
  fiske: { long: 3.4, do: (k) => { const n = hump(k, 0.6, 0.72) + 0.6 * hump(k, 0.76, 0.86); return { nod: 0.12 - 0.2 * n, L: L(0.05, 0.42 + 0.16 * n, 0.32), R: [-0.05, 0.34 + 0.12 * n, 0.2], ting: [['fiskestang', 0, 0.38 + 0.14 * n, 0.26, -0.62 * n, 0, 0]] }; } },
  // Feier.
  feie: { long: 1.3, do: (k) => { const s = sin(k * TAU); return { roll: 0.06 * s, nod: 0.15, turn: 0.25 * s, L: L(0.08, 0.72, 0.3), R: R(0.1, 0.44, 0.36), ting: [['kost', 0.02, 0.56, 0.36, -0.32, 0, 0.2 * s]] }; } },
  // Maler med en bred kost, opp og ned.
  male: { long: 1.9, do: (k) => { const s = sin(k * TAU); return { nod: -0.1 - 0.12 * s, x: 0.1 * sin(k * TAU / 1), L: L(0.24, 0.2, 0.22), R: R(0.12, 0.72 + 0.3 * s, 0.42), ting: [['pensel', -0.12, 0.72 + 0.3 * s, 0.46, -0.5 + 0.35 * s, 0, 0], ['spann', 0.36, 0, 0.24, 0, 0, 0]] }; } },
  // Drar i et tau, hånd over hånd.
  dra: { long: 1.4, do: (k) => { const h = (p) => { const t = (k + p) % 1; return t < 0.6 ? 1.02 - 0.62 * (t / 0.6) : 0.4 + 0.62 * ((t - 0.6) / 0.4); }; return { nod: -0.25, roll: 0.06 * sin(k * TAU), z: -0.03 * sin(k * TAU * 2), L: L(0.03, h(0), 0.3), R: [-0.03, h(0.5), 0.3], ting: [['tau', 0, 0, 0.32, 0, 0, 0]] }; } },
  // Bader i et kar, og skrubber seg på ryggen.
  bade: { long: 1.5, do: (k) => { const s = sin(k * TAU * 2); return { up: 0.12, headRoll: 0.18 * sin(k * TAU), nod: -0.1, L: L(0.2, 0.88 + 0.08 * s, -0.12), R: R(0.36, 0.5 + 0.1 * s, 0.2), ting: [['kar', 0, 0, 0, 0, 0, 0], ['kost', 0.12, 0.74 + 0.08 * s, -0.22, 0.2, 0, 2.6]], mood: 'laugh' }; } },
  // Står på hendene og vingler.
  haandstaa: { long: 2.6, do: (k) => { const s = sin(k * TAU); return { flip: true, up: 1.12, roll: 0.12 * s, x: 0.05 * s, L: L(0.26, 1.1, 0.06), R: R(0.26, 1.1, 0.06), mood: 'laugh' }; } },
  // Spiser en banan, og kaster skallet bak seg.
  spise: { long: 2.8, do: (k) => { const e = 0.5 + 0.5 * sin(k * TAU * 2); return { nod: 0.05, headRoll: 0.08 * sin(k * TAU), L: L(0.13, 0.12, 0.22), R: mix(R(0.05, 0.62, 0.24), R(0.2, 0.36, 0.3), e), ting: [['banan', ...mix([-0.03, 0.64, 0.27], [-0.18, 0.42, 0.34], e), 0.2, 0, 0.5 * e]] }; } },
  // To som lener seg over bordet og bryter håndbak. Den andre er den samme, et halvt slag bak.
  bryte: { long: 2.6, do: (k) => { const s = 0.7 * sin(k * TAU) + 0.3 * sin(k * TAU * 4); return { nod: 0.1, roll: 0.12 * s, L: L(0.26, 0.5, 0.34), R: [-0.06 + 0.12 * s, 0.76 - 0.06 * abs(s), 0.44], mood: 'laugh' }; } },
  // Sitter på kanten med armene bak seg, og ser utover.
  sitte: { long: 4, do: (k) => ({ roll: 0.05 * sin(k * TAU), headRoll: 0.12 * sin(k * TAU), headTurn: 0.6 * sin(k * TAU), L: L(0.27, 0.08, -0.12), R: R(0.27, 0.08, -0.12) }) },
  // Slår seg på brystet og roper.
  bryst: { long: 1.4, do: (k) => { const b = sin(k * TAU * 4); return { nod: -0.3, up: 0.03 * abs(b), L: L(0.12, 0.52 + 0.06 * b, 0.26 + 0.06 * b), R: R(0.12, 0.52 - 0.06 * b, 0.26 - 0.06 * b), mood: 'laugh' }; } },
  // Holder tre bananer på hodet, og svaier.
  balanse: { long: 2.4, do: (k) => { const s = sin(k * TAU); return { roll: 0.1 * s, headRoll: -0.08 * s, L: L(0.46, 0.6 - 0.16 * s, 0.05), R: R(0.46, 0.6 + 0.16 * s, 0.05), ting: [['taarn', 0.02 * s, 0.93, 0.0, 0, 0, 0.1 * s]] }; } },
  // Det de gjør innimellom, se BREAKS i mylder.js. Klør seg i siden i to omganger, med hodet på skakke.
  klo: { long: 3.5, do: (k) => { const on = ease(k, 0.08, 0.16) - ease(k, 0.44, 0.5) + ease(k, 0.56, 0.62) - ease(k, 0.86, 0.94); const s = on * sin(k * TAU * 14); const a = ease(k, 0.02, 0.1) - ease(k, 0.92, 1); return { roll: 0.16 * a, tip: 0.05 * a, x: 0.03 * a, nod: 0.12 * a, headRoll: 0.3 * a, headTurn: 0.25 * a, L: mix(L(0.3, 0.06, 0.16), L(0.27, 0.42 + 0.06 * s, 0.1), a), R: R(0.38, 0.06 + 0.02 * a, 0.14), closed: k > 0.2 && k < 0.42 }; } },
  // Finner noe på bakken, ser på det og putter det i munnen.
  plukke: { long: 4, do: (k) => {
    const one = (t) => { const g = [0.14, 0.03, 0.46]; const see = [0.12, 0.42, 0.36]; const eat = [0.03, 0.6, 0.27]; return t < 0.34 ? mix(eat, g, ease(t, 0.04, 0.3)) : t < 0.62 ? mix(g, see, ease(t, 0.4, 0.56)) : mix(see, eat, ease(t, 0.68, 0.86)); };
    const t = (k * 2) % 1; const low = ease(t, 0.04, 0.3) - ease(t, 0.42, 0.66);
    const to = k < 0.5 ? 1 : -0.6; const [x, y, z] = one(t);
    return { grounded: true, tip: 0.1 + 0.3 * low, up: 0.02, nod: 0.05 + 0.3 * low - 0.1 * (1 - low), headRoll: 0.06 * sin(k * TAU * 8) * (1 - low), headTurn: -0.2 * to * low, turn: -0.12 * to * low, L: L(0.32, 0.03, 0.2), R: R(x + 0.1 * to * low, y, z) };
  } },
  // Reiser seg høyt på knokene og speider.
  speide: { long: 4.2, do: (k) => { const a = ease(k, 0.02, 0.12) - ease(k, 0.9, 1); const look = glances(k, [[0.12, 0.85], [0.36, -0.2], [0.5, -0.95], [0.74, 0.1], [0.9, 0]]); return { grounded: true, up: 0.03 + 0.13 * a, tip: 0.16 * a, turn: 0.18 * look, nod: -0.22 * a, headTurn: 0.8 * look, headRoll: 0.08 * look, L: L(0.29, 0.02, 0.22), R: R(0.29, 0.02, 0.2) }; } },
  // Gjør seg stor: vugger, dasker i bakken med hendene etter tur, og roper.
  daske: { long: 1.8, do: (k) => { const h = (p) => { const t = (k * 2 + p) % 1; return t < 0.55 ? 0.03 + 0.72 * sin((PI * ease(t, 0, 0.55)) / 2) : 0.75 - 0.72 * ease(t, 0.55, 0.74) ** 2; }; const s = sin(k * TAU * 2); const [l, r] = [h(0), h(0.5)]; return { up: 0.05 + 0.05 * abs(s), roll: 0.13 * s, turn: 0.12 * s, tip: 0.14, nod: -0.24, headRoll: -0.08 * s, grounded: true, L: L(0.34, l, 0.38 - 0.12 * l), R: R(0.34, r, 0.38 - 0.12 * r), mood: 'laugh' }; } },
};
