// Malte treklosser: bildene på dem, hvordan de bygges sammen, og løse klosser med runde kanter. Brukes i klosseverdenen.
import * as THREE from 'three';
import { Pile } from './ruinlys.js';
import { rollB as roll } from './smaatt.js';

const [COLS, DOTS] = [4, 256];
const TILES = ['malt', 'tre', 'ende', 'hånd', 'tom', 'sprukket', 'prikker', 'glasur', 'vann', 'hvit', 'strø', 'dør'];
export const GRID = [COLS, Math.ceil(TILES.length / COLS)];
const ROUND = 0.07; // hvor runde kantene er, i meter

const rgb = (hex) => new THREE.Color(hex).toArray();
// Hvert slag kloss: fargene den kan ha, og bildet på siden, på toppen og i enden.
const KINDS = Object.fromEntries(Object.entries({
  gress: { colours: ['#86b86a', '#75ad78', '#9cc06c', '#69a68c'] },
  jord: { colours: ['#d8694a', '#e2a83f', '#eadfc6', '#4d87b5', '#c9607f'] },
  stein: { colours: ['#53699c', '#6f7db0', '#8a78b0'] },
  planke: { colours: ['#e0b57c'], side: 'tre', top: 'tre', end: 'ende' },
  stokk: { colours: ['#9a6a40'], side: 'tre', top: 'ende', end: 'ende' },
  kake: { colours: ['#fff4e6'], side: 'glasur', top: 'strø', end: 'glasur' },
  krem: { colours: ['#fff1f2'], side: 'strø', top: 'strø', end: 'strø' },
  mur: { colours: ['#7d5fae', '#8f70bd', '#6b5099'] },
  vann: { colours: ['#ffffff'], side: 'vann', top: 'vann', end: 'vann' },
  pels: { colours: ['#a9562a', '#b8642f', '#9c4d26'] },
  hud: { colours: ['#ecbb8c', '#e6b183'] },
  oye: { colours: ['#fbf8ee'] },
  mork: { colours: ['#2a1c20'] },
  gull: { colours: ['#efb435', '#e6a62b'] },
  banan: { colours: ['#f8d548', '#f3cb38'] },
}).map(([name, k]) => [name, { side: 'malt', top: 'malt', end: 'malt', ...k, colours: k.colours.map(rgb) }]));

// Stedet p, q på et bilde, begge fra 0 til 1.
export function spotOn(name, p = 0.5, q = 0.5) {
  const n = TILES.indexOf(name);
  const e = 0.012;
  return [((n % COLS) + e + (1 - 2 * e) * p) / COLS, 1 - (Math.floor(n / COLS) + 1 - e - (1 - 2 * e) * q) / GRID[1]];
}

// Avtrykket av en apehånd, med midten i null og 1 som halve høyden.
function handprint(pen) {
  const oval = (x, y, w, h, turn = 0) => { pen.beginPath(); pen.ellipse(x, y, w, h, turn, 0, Math.PI * 2); pen.fill(); };
  oval(0, 0.32, 0.42, 0.36);
  for (const [x, y, turn] of [[-0.42, -0.3, -0.3], [-0.15, -0.5, -0.08], [0.15, -0.5, 0.08], [0.42, -0.3, 0.3]]) oval(x, y, 0.12, 0.33, turn);
  oval(0.6, 0.22, 0.12, 0.27, 0.95);
}

export function paintedMap() {
  const canvas = Object.assign(document.createElement('canvas'), { width: COLS * DOTS, height: GRID[1] * DOTS });
  const pen = canvas.getContext('2d');
  // Årene går bortover. bare er hvor mye av treet som synes gjennom malingen.
  const wood = (seed, base, dark, bare, lines = 26) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, DOTS, DOTS);
    pen.strokeStyle = dark;
    for (let i = 0; i < lines; i++) {
      const y = (i + roll(seed + i)) * (DOTS / lines);
      pen.globalAlpha = bare * (0.3 + 0.7 * roll(seed + i * 3));
      pen.lineWidth = 1 + 2.5 * roll(seed + i * 5);
      pen.beginPath();
      for (let x = 0; x <= DOTS; x += 16) pen.lineTo(x, y + 5 * Math.sin(x * 0.018 + i * 0.35 + seed) + 2 * Math.sin(x * 0.05 + i));
      pen.stroke();
    }
    pen.globalAlpha = 1;
  };
  const scuffs = (seed, colour, many) => {
    pen.fillStyle = colour;
    for (let i = 0; i < many; i++) { pen.globalAlpha = 0.35 + 0.4 * roll(seed + i * 7); pen.fillRect(DOTS * roll(seed + i), DOTS * roll(seed + i * 2.3), 3 + 14 * roll(seed + i * 3.1), 1.5 + 2 * roll(seed + i * 4.7)); }
    pen.globalAlpha = 1;
  };
  const hand = (colour, alpha) => { pen.save(); pen.translate(DOTS / 2, DOTS / 2); pen.scale(DOTS * 0.36, DOTS * 0.36); pen.fillStyle = colour; pen.globalAlpha = alpha; handprint(pen); pen.restore(); };
  const draw = {
    malt() { wood(1, '#f4f1ea', '#b9b2a6', 0.4); scuffs(1, '#c9b18c', 16); },
    tre() { wood(2, '#eee0c6', '#8f6a42', 0.65, 20); },
    ende() { wood(3, '#ecdcc0', '#ecdcc0', 0); pen.strokeStyle = '#a27a4c'; for (let r = 12; r < 190; r += 15) { pen.lineWidth = 2 + 3 * roll(r); pen.globalAlpha = 0.55; pen.beginPath(); pen.ellipse(120, 150, r, r * 0.88, 0.3, 0, 7); pen.stroke(); } pen.globalAlpha = 1; },
    hånd() { wood(4, '#1f8f8a', '#14605d', 0.5); scuffs(4, '#d9c39c', 10); hand('#ffe3a3', 1); },
    tom() { wood(5, '#e6d3b0', '#8f6a42', 0.6, 20); hand('#a98555', 0.5); },
    sprukket() {
      wood(6, '#ecdcbc', '#99744a', 0.5, 18);
      pen.strokeStyle = '#5c3f22';
      for (const [x, y, turn] of [[128, 128, 0.3], [128, 128, 2.2], [128, 128, 4.1], [128, 128, 5.3], [60, 190, 1], [200, 60, 3.6]]) {
        let [a, b, w] = [x, y, turn];
        pen.beginPath(); pen.moveTo(a, b);
        for (let i = 0; i < 7; i++) { w += (roll(x + turn * 9 + i) - 0.5) * 1.3; a += Math.cos(w) * 17; b += Math.sin(w) * 17; pen.lineTo(a, b); }
        pen.lineWidth = 5; pen.stroke();
      }
    },
    prikker() { wood(7, '#f3f0e8', '#b9b2a6', 0.4); pen.fillStyle = '#ffd98a'; for (const [x, y] of [[64, 64], [192, 64], [128, 128], [64, 192], [192, 192]]) { pen.beginPath(); pen.arc(x, y, 22, 0, 7); pen.fill(); } },
    glasur() {
      wood(8, '#dba768', '#a87840', 0.5, 18);
      pen.fillStyle = '#6fc2b0'; pen.fillRect(0, 150, DOTS, 30);
      pen.fillStyle = '#f7a8b8'; pen.fillRect(0, 0, DOTS, 48);
      for (let i = 0; i < 6; i++) { const long = 14 + 40 * roll(i * 3 + 2); pen.fillRect(i * 43, 40, 30, long); pen.beginPath(); pen.arc(i * 43 + 15, 40 + long, 15, 0, 7); pen.fill(); }
    },
    vann() { wood(9, '#3f97c9', '#3f97c9', 0); pen.strokeStyle = '#a9dcf0'; pen.lineWidth = 9; pen.lineCap = 'round'; for (let y = 34; y < DOTS; y += 62) { pen.beginPath(); for (let x = 0; x <= DOTS; x += 8) pen.lineTo(x, y + 10 * Math.sin((x / DOTS) * Math.PI * 4)); pen.stroke(); } },
    hvit() { pen.fillStyle = '#ffffff'; pen.fillRect(0, 0, DOTS, DOTS); },
    strø() { wood(11, '#f9b4c2', '#ea93a6', 0.3); for (let i = 0; i < 34; i++) { pen.save(); pen.translate(DOTS * roll(i * 1.7), DOTS * roll(i * 2.9)); pen.rotate(6 * roll(i * 5)); pen.fillStyle = ['#ffffff', '#58b7c9', '#ffd35c', '#8a6cc0'][i % 4]; pen.fillRect(-9, -3, 18, 6); pen.restore(); } },
    dør() { for (let i = 0; i < 4; i++) { pen.save(); pen.translate(0, i * 64); pen.scale(1, 0.25); wood(12 + i, i % 2 ? '#e8d2a8' : '#dfc496', '#8f6a42', 0.6, 12); pen.restore(); pen.fillStyle = '#5f4527'; pen.fillRect(0, i * 64, DOTS, 4); } },
  };
  TILES.forEach((name, n) => {
    pen.save();
    pen.beginPath();
    pen.rect((n % COLS) * DOTS, Math.floor(n / COLS) * DOTS, DOTS, DOTS);
    pen.clip();
    pen.translate((n % COLS) * DOTS, Math.floor(n / COLS) * DOTS);
    draw[name]();
    pen.restore();
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Sidene på en kloss: veien ut, og de to veiene langs siden. De to siste ganget med hverandre peker ut.
const SIDES = [[[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]]];
const plus = (...list) => [0, 1, 2].map((k) => list.reduce((sum, v) => sum + v[k], 0));
const times = (v, k) => v.map((c) => c * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function push(pile, points, normals, tint) {
  const k = pile.position.length / 3;
  const [a, b, c] = points;
  const [u, w] = [plus(b, times(a, -1)), plus(c, times(a, -1))];
  const out = dot([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], plus(...normals)) > 0;
  points.forEach((p, i) => { pile.position.push(...p); pile.normal.push(...normals[i]); pile.uv.push(...spotOn('hvit')); pile.tint.push(...tint); });
  for (let i = 1; i < points.length - 1; i++) pile.index.push(k, k + (out ? i : i + 1), k + (out ? i + 1 : i));
}

// Bygger alle klossene, uten sidene ingen ser. De er én eller to meter lange og ligger i forband. Der de møtes, er det mørkere i hjørnet.
export class Blocks {
  constructor() { this.all = new Map(); }

  put(x, y, z, kind) { const key = `${x},${y},${z}`; if (!this.all.has(key)) this.all.set(key, [x, y, z, kind]); }

  fill([x0, x1, y0, y1, z0, z1, kind]) { for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) this.put(x, y, z, kind === 'gress' && y < y1 - 1 ? 'jord' : kind); }

  has(x, y, z) { return this.all.has(`${x},${y},${z}`); }

  // Hvilken vei klossen ligger, hvilken halvdel denne biten er, og fargen.
  piece(x, y, z, kind) {
    const lies = Math.abs(y) % 2 ? 0 : 2;
    const [along, row] = lies ? [z, x] : [x, z];
    const shift = along + Math.floor(2 * roll(row * 3.1 + y * 7.7));
    const n = Math.floor(shift / 2);
    const half = shift - 2 * n;
    const mate = [x, y, z];
    mate[lies] += half ? -1 : 1;
    const pair = this.all.get(mate.join(','))?.[3] === kind && roll(n * 5.3 + row * 2.1 + y * 9.7) > 0.2;
    const { colours } = KINDS[kind];
    const seed = pair ? n * 3.7 + row * 11.3 + y * 5.9 : along * 6.1 + row * 2.9 + y * 8.3 + 40;
    const k = 0.92 + 0.16 * roll(seed * 1.7);
    return { lies, half: pair ? half : null, colour: times(colours[Math.floor(roll(seed) * colours.length)], k) };
  }

  into(pile, round = ROUND) {
    for (const [x, y, z, kind] of this.all.values()) {
      const at = [x, y, z];
      const has = (...ways) => this.has(...plus(at, ...ways));
      const seen = SIDES.map(([n]) => !has(n));
      if (!seen.includes(true)) continue;
      const { lies, half, colour } = this.piece(x, y, z, kind);
      const middle = plus(at, [0.5, 0.5, 0.5]);
      // Er kanten mellom to sider fri, blir den rund.
      const free = (n, w) => round && !has(n) && !has(w) && !has(n, w);
      const inset = (n, w) => 0.5 - (free(n, w) ? round : 0);
      const { side, top, end } = KINDS[kind];
      for (const [s, [n, u, v]] of SIDES.entries()) {
        if (!seen[s]) continue;
        const name = s < 2 ? top : Math.abs(n[lies]) ? end : side;
        const list = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
          const dark = (p, q) => has(n, times(u, p), times(v, q));
          const [one, two] = [dark(a, 0), dark(0, b)];
          const k = 1 - 0.15 * (one && two ? 3 : one + two + dark(a, b));
          const [p, q] = [a * inset(n, times(u, a)), b * inset(n, times(v, b))];
          // Er klossen to meter lang, har hver halvdel sin del av bildet. Årene følger lengden.
          const part = (way, c) => { const m = c + 0.5; return half === null || !way[lies] ? m : ((way[lies] > 0 ? half : 1 - half) + m) / 2; };
          const uv = [part(u, p), part(v, q)];
          if (s < 2 && v[lies]) uv.reverse();
          return { p: plus(middle, times(n, 0.5), times(u, p), times(v, q)), k, uv: spotOn(name, ...uv) };
        });
        // Delingen av firkanten følger skyggen, ellers blir den skjev.
        if (list[0].k + list[2].k < list[1].k + list[3].k) list.push(list.shift());
        pile.quad(...list.map((c) => c.p), list.map((c) => times(colour, c.k)), list.map((c) => c.uv));
      }
      if (!round) continue;
      // Malingen er slitt av på kantene.
      const worn = colour.map((c, i) => Math.min(1.1, c * 0.86 + [0.13, 0.1, 0.06][i]));
      for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
        const [n, m] = [SIDES[i][0], SIDES[j][0]];
        if (dot(n, m) || !free(n, m)) continue;
        const w = [0, 1, 2].map((k) => (n[k] || m[k] ? 0 : 1));
        const point = (a, b, e) => plus(middle, times(a, 0.5), times(b, 0.5 - round), times(w, e * inset(a, times(w, e))));
        push(pile, [point(n, m, -1), point(n, m, 1), point(m, n, 1), point(m, n, -1)], [n, n, m, m], worn);
      }
      for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) {
        const ways = [[a, 0, 0], [0, b, 0], [0, 0, c]];
        if (!free(ways[0], ways[1]) || !free(ways[1], ways[2]) || !free(ways[0], ways[2])) continue;
        push(pile, ways.map((n) => plus(middle, times(plus(...ways), 0.5 - round), times(n, round))), ways, worn);
      }
    }
    return pile;
  }
}

// En boks med ordentlig runde kanter, midt i null. name er bildet på den, og steps er hvor mange trinn hver kant har.
export function rounded(wide, high, deep, { name = 'malt', round = ROUND, colour = '#ffffff', steps = 2 } = {}) {
  const size = [wide, high, deep];
  const r = Math.min(round, ...size.map((s) => s * 0.49));
  const g = new THREE.BoxGeometry(1, 1, 1, 2 * steps + 1, 2 * steps + 1, 2 * steps + 1);
  const { position, normal, uv } = g.attributes;
  const line = (t, long) => { const i = Math.round(t * (2 * steps + 1)); const k = Math.min(i, 2 * steps + 1 - i); return (i > steps ? 1 : -1) * (long / 2 - r * [0, steps > 1 ? 0.45 : 1, 1][k]); };
  const [p, inner] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i++) {
    const side = Math.floor(i / (2 * steps + 2) ** 2);
    const [a, b] = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]][side];
    uv.setXY(i, ...spotOn(name, line(uv.getX(i), size[a]) / size[a] + 0.5, line(uv.getY(i), size[b]) / size[b] + 0.5));
    p.fromArray(size.map((s, k) => line(position.getComponent(i, k) + 0.5, s)));
    inner.fromArray(p.toArray().map((c, k) => THREE.MathUtils.clamp(c, -size[k] / 2 + r, size[k] / 2 - r)));
    p.sub(inner).normalize();
    normal.setXYZ(i, p.x, p.y, p.z);
    p.multiplyScalar(r).add(inner);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  return tinted(g, colour);
}

export function tinted(g, colour) {
  const { count } = g.attributes.position;
  const list = typeof colour === 'string' ? rgb(colour) : colour;
  g.setAttribute('tint', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => list).flat(), 3));
  return g;
}

// Legger en form i haugen. Med name får den det bildet, ellers bare fargen.
export function lay(pile, g, [x, y, z], colour, { name = null, turn = null } = {}) {
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ...(name ? spotOn(name, uv.getY(i), uv.getX(i)) : spotOn('hvit')));
  pile.add(g, (turn ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)) : new THREE.Matrix4()).setPosition(x, y, z), rgb(colour));
}

// En rund stokk rett opp, og en stabel med runde plater til krone. Alt er like stort som det du kan stå på.
export function trunkOf(pile, [x0, x1, y0, y1, z0, z1]) { lay(pile, new THREE.CylinderGeometry(0.44, 0.5, y1 - y0, 18), [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], '#a87446', { name: 'tre' }); }
export function crownOf(pile, [x0, x1, y0, y1, z0, z1], seed = 0) {
  const colours = ['#4f9a63', '#e9b444', '#e3764f', '#4f9aa6'];
  const g = rounded(x1 - x0, y1 - y0, z1 - z0, { round: 0.3 });
  pile.add(g, new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), rgb(colours[seed % 4]));
}

// Tegnene på platene, i rekkefølgen de skal tråkkes på: sol, måne, stjerne og blad.
const SIGNS = [
  (pen) => { pen.beginPath(); pen.arc(0, 0, 0.45, 0, 7); pen.fill(); for (let i = 0; i < 8; i++) { pen.save(); pen.rotate((i * Math.PI) / 4); pen.beginPath(); pen.moveTo(-0.13, -0.56); pen.lineTo(0.13, -0.56); pen.lineTo(0, -0.95); pen.fill(); pen.restore(); } },
  (pen) => { pen.beginPath(); pen.arc(0, 0, 0.8, 0.873, 5.41); pen.arc(0.42, 0, 0.62, 4.864, 1.419, true); pen.fill(); },
  (pen) => { pen.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.4 : 0.92; pen.lineTo(r * Math.sin((i * Math.PI) / 5), -r * Math.cos((i * Math.PI) / 5)); } pen.fill(); },
  (pen) => { pen.rotate(0.6); pen.beginPath(); pen.moveTo(0, -0.9); pen.quadraticCurveTo(0.8, -0.1, 0, 0.6); pen.quadraticCurveTo(-0.8, -0.1, 0, -0.9); pen.fill(); pen.fillRect(-0.06, 0.5, 0.12, 0.42); },
];
const COLOURS = ['#e9a52f', '#6a5aa8', '#d95f4a', '#3f8f63'];

// En trefjøl med ett eller flere av tegnene.
export function board(which) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 256 * which.length, height: 256 });
  const pen = canvas.getContext('2d');
  pen.scale(2, 2);
  pen.fillStyle = '#ead3a6';
  pen.fillRect(0, 0, 128 * which.length, 128);
  pen.fillStyle = '#b98d56';
  for (let y = 9; y < 128; y += 17) pen.fillRect(0, y + 4 * roll(y), 128 * which.length, 1.5);
  pen.strokeStyle = '#7c5a32';
  pen.lineWidth = 8;
  pen.strokeRect(4, 4, 128 * which.length - 8, 120);
  which.forEach((n, i) => { pen.save(); pen.translate(64 + 128 * i, 64); pen.scale(44, 44); pen.fillStyle = COLOURS[n]; SIGNS[n](pen); pen.restore(); });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map });
}
