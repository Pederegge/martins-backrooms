// Festningsverket i Build to survive: palisaden rundt reiret, brystvernet mot stiene, de to utkikkspostene i hjørnene og sandsekkene på dekkene.
// Der du skyter fra, er det så lavt at du ser over. Der ingen kommer, er det høyt. Alt legges i den samme haugen som borgen, så det koster ingen egne tegnekall.
import * as THREE from 'three';
import { BASE, CORE, FRONT, HIGH, LANES, LOOKOUTS, PERCHES, up } from './borg.js';
import { BARK, BLOOD, CORD, DARK, GREY, IRON, RUST, STEEL, STONE, ROCK, TARP, barbs, beam, bind, hoop, rag, sack, sacks, shade, sheet, skull, stake } from './raavirke.js';
import { roll } from './smaatt.js';
import { ground } from './villmark.js';

const on = (x, z) => ground.at(x, z);
const CLEAR = 2.25;      // så langt fra midten av stien må alt stå
const [LOW, TALL] = [0.5, 2.5];
// Hver strekning går fra en port til den neste. high er hvor høye pålene er. Baksiden er åpen der portalen hjem står.
const RUNS = [
  { high: LOW, points: [[67.7, 108.6], [69, 106.9], [67.5, 105.2]] },
  { high: LOW, points: [[69.6, 113.1], [70.6, 115.4], [69.6, 117.6]] },
  { high: LOW, points: [[69.4, 121.6], [67.6, 123.2], [66, 123.2]] },
  { high: TALL, points: [[61.4, 104.6], [60.1, 101.8], [57.8, 101.8], [54, 103.6], [50.4, 106.2], [47.9, 109.6]] },
  { high: TALL, points: [[61, 124], [58.6, 126.4], [55.6, 126.4], [51.6, 125.2], [47.6, 123.4]] },
];
const free = (x, z) => LANES.every((l) => l.along(x, z).off > CLEAR);

// Går langs en strekning med et visst mellomrom. Svarer med stedet, retningen langs den, og utover.
function* steps({ points }, gap) {
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(long / gap));
    const [dx, dz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    for (let k = 0; k < n; k++) {
      const [x, z] = [a[0] + ((b[0] - a[0]) * (k + 0.5)) / n, a[1] + ((b[1] - a[1]) * (k + 0.5)) / n];
      const out = Math.sign(dz * (x - 59) - dx * (z - 114)) || 1; // bort fra midten av borgen
      yield { x, z, dx, dz, ox: dz * out, oz: -dx * out, i, k };
    }
  }
}

// Hvor høy en påle er. Under utkikkspostene stopper de like under dekket, så du ser over dem.
const topOf = (x, z, high) => Math.min(on(x, z) + high, LOOKOUTS.some(([i, j]) => Math.hypot(i * 2 + 1 - x, j * 2 + 1 - z) < 3.6) ? up(HIGH) - 0.05 : Infinity);

// Det man ikke kan gå gjennom. Pålene er runde stammer som man kan klatre i, og stå på toppen av.
const post = (x, z, r, high, more = {}) => ({ x, z, r, top: on(x, z) + high, low: -9, stand: true, ...more });
const CASKS = [[54.4, 106.6, TARP], [55, 106.3, RUST], [53.6, 122.6, RUST]];
const CRATES = [[52.4, 107.6, 0.6, 0.3], [53.2, 107.2, 0.5, 0.9], [52.7, 107.5, 0.42, 0.7, 0.62]]; // sted, størrelse, hvordan den er snudd, og hvor høyt den står
// Foten til støttene bak palisaden, og hvor støtten når opp.
const PROPS = RUNS.filter((run) => run.high > 1).flatMap(({ points }) => points.slice(1).map((b, i) => { const a = points[i]; const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const far = Math.hypot(b[0] - a[0], b[1] - a[1]); const [u, w] = [(b[1] - a[1]) / far, (a[0] - b[0]) / far]; const s = -(Math.sign(u * (x - 59) + w * (z - 114)) || 1); return [x + u * s * 0.85, z + w * s * 0.85]; }));
const SPEARS = [57.6, 121];
const legs = (x, z, wide) => [0, wide].flatMap((a) => [0, wide].map((b) => [x + a, z + b]));
export const POLES = [
  // Palisaden og brystvernet, med hjørnene, og de spisse pålene foran brystvernet.
  ...RUNS.flatMap((run) => [...steps(run, 0.5), ...run.points.map(([x, z]) => ({ x, z }))].filter(({ x, z }) => free(x, z)).map(({ x, z }) => ({ x, z, r: 0.27, top: topOf(x, z, run.high), low: -9, stand: true }))),
  ...RUNS.filter((run) => run.high === LOW).flatMap((run) => [...steps(run, 0.5)].map(({ x, z, ox, oz }) => [x + ox * 0.5, z + oz * 0.5]).filter(([x, z]) => free(x, z)).map(([x, z]) => post(x, z, 0.28, 0.55))),
  // Portene: stolpene, og pålene og sekkene ved siden av.
  ...LANES.flatMap((lane) => [-1, 1].flatMap((s) => { const { x, z, dx, dz } = lane.at(lane.gate); const at = (aside, out) => [x - dz * s * aside + dx * out, z + dx * s * aside + dz * out]; return [post(...at(1.95, 0), 0.13, 3.5, { stand: false }), post(...at(2.4, 0.55), 0.24, 0.8), post(...at(2.45, -0.35), 0.32, 0.5)]; })),
  // Beina under tårnet, dekkene og utkikkspostene.
  ...legs(52, 112, 4).map(([x, z]) => post(x, z, 0.15, 9, { stand: false })), ...[112, 116].map((z) => post(50.05, z, 0.12, 0, { top: up(HIGH) - 0.05, stand: false })),
  ...FRONT.flatMap(([i, j]) => legs(i * 2, j * 2, 4)).map(([x, z]) => post(x, z, 0.13, 0, { top: up(HIGH) + 0.45, stand: false })),
  ...LOOKOUTS.flatMap(([i, j]) => legs(i * 2, j * 2, 2)).map(([x, z]) => post(x, z, 0.11, 0, { top: up(HIGH) + 2, stand: false })),
  // Høydene tårnene står på.
  ...PERCHES.map(([x, z, s]) => post(x, z, 0.17, s.high, { stand: false })),
  // Stubben med reiret og sekkene rundt den, og det som står på plassen.
  post(CORE.x, CORE.z, 1.16, 0.33), post(CORE.x, CORE.z, 0.74, 0.56),
  ...PROPS.map(([x, z]) => post(x, z, 0.14, 0.7)), ...CASKS.map(([x, z]) => post(x, z, 0.28, 0.82)), ...CRATES.map(([x, z, size, , lift = 0]) => post(x, z, size * 0.58, size + lift)), post(...SPEARS, 0.2, 1.1, { stand: false }),
];
// Rekkene av sekker på dekkene. De stopper deg i kanten, men du ser over dem.
const DECKS = [...LOOKOUTS.map(([i, j]) => [i * 2, j * 2, 2]), ...FRONT.map(([i, j]) => [i * 2, j * 2, 4])];
const laddered = (x, z) => BASE.some(([kind, i, j, k, d]) => kind === 'stige' && k < HIGH && Math.hypot((i + (d ? 0 : 0.5)) * 2 - x, (j + (d ? 0.5 : 0)) * 2 - z) < 1.05);
const EDGES = DECKS.flatMap(([x, z, wide]) => {
  const out = [];
  for (let s = 1; s < wide; s += 2) out.push([[x + s - 1, z], [x + s + 1, z]], [[x + s - 1, z + wide], [x + s + 1, z + wide]], [[x, z + s - 1], [x, z + s + 1]], [[x + wide, z + s - 1], [x + wide, z + s + 1]]);
  return out.filter(([a, b]) => !laddered((a[0] + b[0]) / 2, (a[1] + b[1]) / 2));
});
// Midt på hvert dekk ute på sletta lander du fra taubanen. Den siden er åpen.
const landing = ([a, b]) => FRONT.some(([i]) => a[0] === i * 2 && b[0] === i * 2);
export const RAILS = EDGES.filter((e) => !landing(e)).map(([[ax, az], [bx, bz]]) => ({ ax, az, bx, bz, lo: up(HIGH), hi: up(HIGH) + 0.34, over: 0 }));

// Det lave brystvernet: korte påler, sandsekker på innsiden, og lange, spisse påler som peker mot dem som kommer.
function breastwork(p, run, n) {
  for (const { x, z, k, i } of steps(run, 0.26)) if (free(x, z)) stake(p, [x, on(x, z) - 0.3, z], [x, on(x, z) + run.high + 0.05 + 0.2 * roll(k * 3 + i + n), z], 0.115, k + i * 9 + n * 40);
  for (const { x, z, dx, dz, ox, oz, k } of steps(run, 0.56)) {
    if (!free(x, z)) continue;
    const y = on(x, z);
    for (let h = 0; h < 2; h++) if (!h || roll(k * 7 + n) > 0.25) sack(p, [x - ox * 0.3 + dx * 0.24 * h, y + h * 0.18 - 0.03, z - oz * 0.3 + dz * 0.24 * h], -Math.atan2(dz, dx), k * 5 + h * 90 + n * 33);
    // Pålene ut mot stien ligger på en stokk.
    const s = 0.12 * (roll(k * 9 + n) - 0.5);
    if (free(x + ox * 0.75, z + oz * 0.75)) stake(p, [x + ox * 0.1, y + 0.08, z + oz * 0.1], [x + ox * 0.95 + dx * s, y + 0.86 + 0.16 * roll(k + n), z + oz * 0.95 + dz * s], 0.062, k * 3 + n, GREY);
  }
  for (const [a, b] of run.points.slice(1).map((q, i) => [run.points[i], q])) {
    beam(p, [a[0], on(...a) + 0.34, a[1]], [b[0], on(...b) + 0.34, b[1]], 0.055, n, DARK);
    barbs(p, [a[0], on(...a) + run.high + 0.3, a[1]], [b[0], on(...b) + run.high + 0.3, b[1]], 0.07, n);
  }
}

// Den høye palisaden: tette, ujevne påler med bark, to tverrstokker på innsiden, plater og bord der noe har gått i stykker, og jord som er spadd opp langs foten.
function palisade(p, run, n) {
  for (const { x, z, k, i, ox, oz } of steps(run, 0.3)) {
    const y = on(x, z);
    const seed = k * 7 + i * 31 + n * 100;
    const lean = 0.07 * (roll(seed) - 0.5);
    stake(p, [x, y - 0.35, z], [x + lean + ox * 0.05, topOf(x, z, run.high + 0.6 * roll(seed + 2) - 0.12) + 0.12 * roll(seed + 6), z + lean + oz * 0.05], 0.135 + 0.035 * roll(seed + 4), seed);
  }
  for (const [i, a] of run.points.slice(0, -1).entries()) {
    const b = run.points[i + 1];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [dx, dz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const s = Math.sign(dz * ((a[0] + b[0]) / 2 - 59) - dx * ((a[1] + b[1]) / 2 - 114)) || 1;
    const [ix, iz] = [-dz * s * 0.19, dx * s * 0.19]; // innover
    for (const h of [0.75, 1.85]) {
      beam(p, [a[0] + ix, on(...a) + h, a[1] + iz], [b[0] + ix, on(...b) + h, b[1] + iz], 0.075, i + h, DARK);
      for (let t = 0.15; t < 1; t += 0.9 / long) { const [x, z] = [a[0] + (b[0] - a[0]) * t + ix * 0.5, a[1] + (b[1] - a[1]) * t + iz * 0.5]; bind(p, [x, on(x, z) + h, z], 0.13, Math.abs(dx) > Math.abs(dz) ? 'x' : 'z', t * 90 + i); }
    }
    if (topOf((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 9) === on((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) + 9) barbs(p, [a[0], on(...a) + run.high + 0.42, a[1]], [b[0], on(...b) + run.high + 0.42, b[1]], 0.12, i);
    // Støtter på skrå fra bakken.
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    beam(p, [mid[0] + ix * 6, on(mid[0] + ix * 6, mid[1] + iz * 6) - 0.1, mid[1] + iz * 6], [mid[0] + ix, on(...mid) + 1.8, mid[1] + iz], 0.08, i + 3, BARK);
    if (i % 2 === 0) {
      // En lapp av bølgeblikk, spikret på innsiden.
      const at = (t, h) => { const [x, z] = [a[0] + dx * long * t + ix * 1.55, a[1] + dz * long * t + iz * 1.55]; return [x, on(x, z) + h, z]; };
      sheet(p, at(0.2, 1.75), at(0.2 + 1.1 / long, 1.68), at(0.21 + 1.1 / long, 0.6), at(0.21, 0.52), i + n);
    } else for (let k = 0; k < 3; k++) {
      const [t, h] = [0.35, 0.95 + 0.27 * k];
      const at = (u, w) => { const [x, z] = [a[0] + dx * long * t + dx * u + ix * 1.6, a[1] + dz * long * t + dz * u + iz * 1.6]; return [x, on(x, z) + h + w, z]; };
      const tip = 0.12 * (roll(k + i) - 0.5);
      p.quad(at(-0.6, -0.1 - tip), at(-0.6, 0.1 - tip), at(0.62, 0.1 + tip), at(0.62, -0.1 + tip), shade(GREY, 0.7 + 0.3 * roll(k + i * 3)));
    }
  }
  for (const { x, z, ox, oz, k, i } of steps(run, 0.7)) for (const s of [-1, 1]) {
    const [a, b] = [x + ox * 0.26 * s, z + oz * 0.26 * s];
    p.as(STONE).add(new THREE.DodecahedronGeometry(0.17 + 0.12 * roll(k * 3 + i + s), 0), new THREE.Matrix4().makeRotationY(k + s).setPosition(a, on(a, b) + 0.02, b), shade(ROCK, 0.45 + 0.3 * roll(k + s)), 0.4);
  }
}

// En utkikkspost: fire påler, sekker rundt kanten, en presenning på skrå over, og en plate av jern foran.
function lookout(p, [i, j], n) {
  const [x0, z0, y] = [i * 2, j * 2, up(HIGH)];
  const corner = [[x0, z0], [x0 + 2, z0], [x0 + 2, z0 + 2], [x0, z0 + 2]];
  const tops = corner.map(([x], k) => y + (x > x0 ? 2.45 : 2.0) + 0.1 * roll(k + n));
  corner.forEach(([x, z], k) => {
    beam(p, [x, on(x, z) - 0.3, z], [x, tops[k] + 0.12, z], 0.11, k + n * 5, BARK);
    bind(p, [x, y - 0.17, z], 0.12, 'y', k);
    bind(p, [x, tops[k] - 0.05, z], 0.11, 'y', k + 7);
    const [a, b] = corner[(k + 1) % 4];
    beam(p, [x, y - 1, z], [a, y - 0.25, b], 0.05, k, DARK);
  });
  const roof = (u, v, lift = 0) => { const [e, w] = [-0.3 + 2.7 * u, -0.3 + 2.6 * v]; return [x0 + e, y + 2.08 + 0.225 * e - 0.32 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) + lift, z0 + w]; };
  rag(p, (u, v) => roof(u, v), TARP, { wide: 7, tall: 7, torn: 0.09, seed: n });
  rag(p, (u, v) => roof(u * 0.35 + 0.5, v * 0.3 + 0.25, 0.02), [1.3, 0.95, 0.5], { wide: 2, tall: 2, torn: 0, seed: n + 4 });
  // En rød fane, så du ser posten fra bakken.
  rag(p, (u, v) => [x0 + 2.05 + 0.06 * Math.sin(v * 5 + u), y - 0.35 - 0.95 * v, z0 + 0.55 + 0.75 * u], BLOOD, { wide: 4, tall: 4, torn: 0.45, seed: n + 2 });
}

// Sekkene langs kantene på dekkene, og plater som henger foran dem.
function parapet(p) {
  RAILS.forEach(({ ax, az, bx, bz, lo }, n) => {
    const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
    const deck = DECKS.reduce((best, d) => (Math.hypot(d[0] + d[2] / 2 - mx, d[1] + d[2] / 2 - mz) < Math.hypot(best[0] + best[2] / 2 - mx, best[1] + best[2] / 2 - mz) ? d : best));
    const [cx, cz] = [deck[0] + deck[2] / 2 - mx, deck[1] + deck[2] / 2 - mz];
    const side = ax === bx ? [Math.sign(cx), 0] : [0, Math.sign(cz)];
    const inn = (q, s) => q.map((c, i) => c + side[i] * s);
    sacks(p, inn([ax, az], 0.13), inn([bx, bz], 0.13), 2, () => lo, n * 57);
    if (n % 3 !== 1) {
      const at = (t, h) => { const [x, z] = inn([ax + (bx - ax) * t, az + (bz - az) * t], -0.09); return [x, lo + h, z]; };
      const s = 0.1 * roll(n);
      sheet(p, at(0.1 + s, 0.24), at(0.75 + s, 0.2), at(0.74 + s, -0.62), at(0.09 + s, -0.55), n, n % 2 ? STEEL : shade(TARP, 1.3));
    }
  });
}

// Porten: advarselen over den, bånd av jern på stolpene, revne faner og sekker ved foten.
function gate(p, lane, n) {
  const { x, z, dx, dz } = lane.at(lane.gate);
  const y = on(x, z);
  const at = (aside, h, out = 0) => [x - dz * aside + dx * out, y + h, z + dx * aside + dz * out];
  skull(p, at(0, 3.62, 0.16), Math.atan2(dx, dz), 1.05);
  for (const s of [-1, 1]) {
    for (const h of [1.05, 2.2]) hoop(p, at(s * 1.95, h), at(s * 1.95, h + 0.1), 0.142, n + h);
    rag(p, (u, v) => at(s * (1.2 + 0.52 * u), 3.16 - 0.75 * v, 0.02 + 0.05 * Math.sin(v * 4 + u * 3)), BLOOD, { wide: 3, tall: 4, torn: 0.5, seed: n * 7 + s });
    stake(p, at(s * 2.1, -0.2, 0.1), at(s * 2.35, 1.5, 1.0), 0.08, n + s, GREY);
    stake(p, at(s * 2.3, -0.2, 0), at(s * 2.85, 1.15, 0.8), 0.07, n + s + 4, GREY);
    const [a, , b] = at(s * 2.4, 0, -0.35);
    for (let k = 0; k < 5; k++) sack(p, [a - dz * s * 0.3 * (k % 2) * (k < 3 ? 1 : 0.5), on(a, b) + 0.18 * Math.floor(k / 2) - 0.03, b + dx * s * 0.3 * (k % 2)], Math.atan2(dx, dz) + 0.3 * k, k + n * 12);
  }
}

// Kasser, tønner og et bål som er brent ned, inne på plassen.
function camp(p) {
  const crate = ([x, z, size, turn, lift = 0]) => {
    const y = on(x, z) + lift;
    const m = new THREE.Matrix4().makeRotationY(turn);
    p.box([x, y + size / 2, z], [size, size, size], { turn: m, tint: shade(GREY, 0.75), skew: 0.03, seed: x });
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = new THREE.Vector3(a * size * 0.5, 0, b * size * 0.5).applyMatrix4(m); p.box([x + v.x, y + size / 2, z + v.z], [0.07, size + 0.03, 0.07], { turn: m, tint: DARK }); }
    for (const h of [0.04, size - 0.04]) p.box([x, y + h, z], [size + 0.05, 0.06, size + 0.05], { turn: m, tint: DARK });
  };
  CRATES.forEach(crate);
  for (const [x, z, tint] of CASKS) {
    const y = on(x, z);
    p.as(IRON).tube([x, y - 0.02, z], [x, y + 0.82, z], 0.27, shade(tint, 1.1), 14);
    for (const h of [0.02, 0.28, 0.55, 0.8]) p.as(IRON).tube([x, y + h - 0.015, z], [x, y + h + 0.015, z], 0.285, shade(RUST, 0.8), 14);
  }
  // Spyd som står klare i en bunt.
  const [sx, sz] = SPEARS;
  const sy = on(sx, sz);
  for (let i = 0; i < 6; i++) { const a = i * 1.05; stake(p, [sx + 0.24 * Math.cos(a), sy - 0.05, sz + 0.24 * Math.sin(a)], [sx - 0.1 * Math.cos(a), sy + 1.65 + 0.2 * roll(i), sz - 0.1 * Math.sin(a)], 0.026, i, GREY, 6); }
  p.tube([sx, sy + 0.98, sz], [sx, sy + 1.08, sz], 0.09, CORD, 8);
}

export function fort(p) {
  RUNS.forEach((run, n) => (run.high > 1 ? palisade : breastwork)(p, run, n));
  LOOKOUTS.forEach((spot, n) => lookout(p, spot, n));
  parapet(p);
  LANES.forEach((lane, n) => gate(p, lane, n));
  camp(p);
}

