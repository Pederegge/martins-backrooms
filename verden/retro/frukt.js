// Hungry Bo: bytt plass på to frukter så tre like blir liggende på rad. Bo peker på det han vil ha, og får han det, får du mer tid.
// Fire på rad gir en stein som faller rett ned gjennom alt under seg. Fem gir en tukan som henter ti av den frukten det er mest av.
// Spillet er regnet i faste skritt og bruker bare knappene, fingeren og sitt eget frø, som de andre spillene i denne mappen.
import { C, Pixels, dice, drawApe } from './piksler.js';
import { STAND, cheer, idle } from './aper.js';
import { clamp, smooth } from '../smaatt.js';

const STEP = 1 / 60;
export const [WIDE, HIGH] = [192, 256];
const [COLS, ROWS, CELL] = [7, 8, 24];
const [LEFT, TOP] = [12, 58];
const KINDS = 6;
const [SWAP, POP, FALL] = [0.15, 0.3, 380]; // sekunder et bytte og en smell varer, og farten når frukten faller
const START = 60;               // sekunder du begynner med
const MOST = 75;                // og aldri mer enn dette på klokka
const TREAT = [13, 5];          // sekunder du får når Bo er fornøyd: først, og når det er blitt vanskelig
const HINT = 6;                 // så lenge står du stille før spillet viser deg et bytte
const EACH = 10;                // poeng for en frukt

// Bo er mørk lilla med sølv i ryggen og rødt skjerf, som ute i spillet.
export const BO = { colours: ['#120a1c', '#5a3a80', '#a9a6c0', '#38225a', '#c9a596', '#94706c', '#c8402f', '#8a2620'], build: 1.25, big: 1.08, hat: 'band' };

// --- Fruktene. De skilles på formen også, så fargen ikke er alt man har å gå etter. ---

const DRAW = [
  (p) => { // banan
    for (let i = 0; i <= 26; i++) { const a = 0.35 + (i / 26) * 2.2; const r = 2.2 + 2 * Math.sin((i / 26) * Math.PI); p.disc(11 + Math.cos(a) * 7.6, 5.5 + Math.sin(a) * 9, r, C.gold); }
    for (let i = 3; i <= 22; i++) { const a = 0.35 + (i / 26) * 2.2; p.dot(11 + Math.cos(a) * 9.4, 5.5 + Math.sin(a) * 11, C.amber); p.dot(11 + Math.cos(a) * 6.6, 5.5 + Math.sin(a) * 7.6, C.cream); }
    p.rect(17, 5, 3, 3, C.brown); p.rect(3, 9, 2, 2, C.brown);
  },
  (p) => { p.disc(11, 11, 8.8, C.bark); p.disc(11, 11, 7.6, C.brown); p.disc(11.5, 11.5, 6.2, C.white); p.disc(12.5, 12.5, 3.6, C.sky); p.rect(9, 8, 3, 1, C.cream); for (const [x, y] of [[4, 7], [7, 3], [15, 3], [3, 14], [8, 19]]) p.rect(x, y, 2, 1, C.clay); }, // halv kokosnøtt
  (p) => { // dragefrukt
    for (const [x, y, u, v] of [[4, 7, 1, 3], [3, 13, 1, 10], [18, 7, 21, 3], [19, 13, 21, 10], [11, 4, 8, 0], [12, 4, 15, 0]]) { p.line(x, y, u, v, C.leaf); p.line(x + 1, y, u + 1, v + 1, C.lime); }
    p.disc(11, 12, 7.6, C.rose); p.disc(9.5, 10.5, 4.4, C.coral); for (const [x, y] of [[7, 13], [13, 9], [13, 15], [9, 17]]) { p.rect(x, y, 3, 1, C.lime); p.dot(x + 1, y + 1, C.leaf); } p.rect(7, 8, 2, 2, C.white);
  },
  (p) => { p.disc(11, 14, 6.8, C.dusk); p.disc(11, 10, 4.6, C.dusk); p.disc(11, 7, 2.4, C.dusk); p.disc(9, 13, 3.4, C.plum); p.rect(10, 1, 2, 4, C.moss); p.line(12, 2, 17, 3, C.leaf); p.line(12, 3, 16, 4, C.lime); p.rect(7, 11, 1, 4, C.peach); p.line(13, 9, 15, 17, C.night); }, // fiken
  (p) => { p.disc(11, 13, 7.4, C.moss); p.disc(11, 8, 4.8, C.moss); p.disc(11, 13, 6, C.lime); p.disc(11, 8.5, 3.4, C.lime); p.disc(11, 14, 3.5, C.brown); p.disc(10.2, 13, 1.3, C.clay); p.rect(9, 6, 2, 1, C.white); p.rect(10, 1, 2, 3, C.bark); }, // avokado
  (p) => { for (const [x, y] of [[7, 8], [14, 8], [4, 13], [10.5, 13], [17, 13], [7.5, 18], [14, 18]]) { p.disc(x, y, 3.5, C.navy); p.disc(x - 0.4, y - 0.4, 2.6, C.blue); p.dot(x - 1, y - 2, C.sky); p.dot(x, y - 2, C.white); } p.line(10, 5, 11, 1, C.moss); p.rect(11, 1, 6, 2, C.leaf); p.rect(12, 3, 4, 1, C.moss); }, // blåbær
];
const COLOUR = [C.gold, C.brown, C.rose, C.plum, C.leaf, C.blue];

function cut(draw) {
  const p = new Pixels(CELL, CELL);
  p.dx = p.dy = 1;
  draw(p);
  const from = p.data.slice();
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    const n = y * CELL + x;
    if (!from[n] && ((x && from[n - 1]) || (x < CELL - 1 && from[n + 1]) || (y && from[n - CELL]) || (y < CELL - 1 && from[n + CELL]))) p.data[n] = C.black;
  }
  return p.data;
}

let sprites = null;
function make() {
  if (sprites) return sprites;
  const stone = (k) => (p) => { p.disc(11, 11, 9.6, COLOUR[k]); p.disc(11, 11, 7.8, C.slate); p.disc(9.5, 9.5, 5.6, C.steel); p.disc(8, 8, 2, C.grey); p.rect(10, 8, 3, 6, C.white); for (let i = 0; i < 4; i++) p.rect(8 + i, 13 + i, 7 - i * 2, 1, C.white); };
  const bird = (k) => (p) => { p.disc(11, 11, 9.6, COLOUR[k]); p.disc(8, 13, 6, C.black); p.disc(8, 8, 4.4, C.black); p.disc(8.5, 11, 3, C.white); p.disc(8.5, 7.5, 1.8, C.sky); p.dot(9, 7, C.black); for (let i = 0; i < 10; i++) p.rect(11 + i, 6 + (i > 6 ? i - 6 : 0), 1, 5 - (i > 6 ? (i - 6) * 1.2 : 0), i > 7 ? C.black : i % 4 < 2 ? C.amber : C.gold); };
  sprites = { fruit: DRAW.map(cut), stone: COLOUR.map((_, k) => cut(stone(k))), bird: COLOUR.map((_, k) => cut(bird(k))) };
  return sprites;
}

// Tegner en frukt. size er 1 når den er hel, og mindre når den går i stykker.
function put(s, bits, x, y, size = 1, flash = 0) {
  const half = (CELL * size) / 2;
  const [cx, cy] = [x + CELL / 2, y + CELL / 2];
  for (let j = Math.floor(cy - half); j < cy + half; j++) for (let i = Math.floor(cx - half); i < cx + half; i++) {
    const [u, v] = [Math.floor((i - cx) / size + CELL / 2), Math.floor((j - cy) / size + CELL / 2)];
    const c = u >= 0 && v >= 0 && u < CELL && v < CELL ? bits[v * CELL + u] : 0;
    if (c) s.dot(i, j, flash && c !== C.black ? flash : c);
  }
}

let scenery = null;

// Greinene, bladene og brettet, tegnet én gang.
function paint() {
  const s = new Pixels(WIDE, HIGH);
  s.rect(0, 0, WIDE, HIGH, C.deep);
  s.dither(0, 0, WIDE, 60, C.teal, (u, v) => 0.55 - v * 0.6);
  const random = dice(7);
  for (let i = 0; i < 90; i++) { const [x, y, r] = [random() * WIDE, random() < 0.6 ? random() * 16 : 40 + random() * HIGH, 5 + random() * 8]; if (x > 18 && x < 172 && y > 16) continue; s.disc(x, y, r, C.moss); s.disc(x - 1, y - 2, r * 0.7, i % 3 ? C.leaf : C.moss); s.line(x - r * 0.5, y, x + r * 0.4, y - 2, C.deep); }
  s.rect(LEFT - 6, TOP - 6, COLS * CELL + 12, ROWS * CELL + 10, C.black);
  s.rect(LEFT - 5, TOP - 5, COLS * CELL + 10, ROWS * CELL + 8, C.bark);
  s.rect(LEFT - 4, TOP - 4, COLS * CELL + 8, 2, C.clay);
  for (let y = 0; y < ROWS * CELL; y += 9) for (const x of [LEFT - 4, LEFT + COLS * CELL + 2]) s.rect(x, TOP + y, 1, 5, C.brown);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) s.rect(LEFT + x * CELL, TOP + y * CELL, CELL, CELL, (x + y) % 2 ? C.ink : C.night);
  return s.data;
}

export class Fruit {
  static title = 'HUNGRY BO';
  static key = 'frukt';
  static help = ['SWAP TWO FRUITS', 'GET 3 IN A ROW'];

  constructor({ seed = 1, say = () => {} } = {}) {
    Object.assign(this, { say, random: dice(seed), score: 0, time: 0, left: START, over: false, wait: 0, fed: 0, chain: 0, still: 0, phase: 'rest', clock: 0, at: { x: 3, y: 4 }, was: {}, held: null, bits: [], shouts: [], birds: [], shake: 0, happy: 0, cursor: false });
    do this.fill(); while (this.lines().length || !this.move());
    this.order();
  }

  dress(screen) { screen.dress(0, BO.colours); }

  fill() {
    this.board = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => this.fresh()));
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) while (this.starts(x, y)) this.board[y][x] = this.fresh();
  }

  fresh() { return { kind: Math.floor(this.random() * KINDS), type: '', drop: 0, pop: false }; }

  starts(x, y) { const k = (u, v) => this.board[v]?.[u]?.kind; const me = k(x, y); return (k(x - 1, y) === me && k(x - 2, y) === me) || (k(x, y - 1) === me && k(x, y - 2) === me); }

  // Det Bo vil ha. Han ber om litt mer for hver gang, og ikke om det samme to ganger på rad.
  order() {
    let kind;
    do kind = Math.floor(this.random() * KINDS); while (kind === this.want?.kind);
    this.want = { kind, left: Math.min(14, 5 + Math.floor(this.fed * 0.8)), since: this.time };
  }

  // --- Regnestykkene på brettet ---

  // Alle rekker på tre eller flere: [{ kind, cells: [[x, y], …] }].
  lines() {
    const out = [];
    const scan = (n, m, cell) => {
      for (let i = 0; i < n; i++) for (let j = 0; j < m;) {
        const kind = cell(i, j)[2];
        let k = j + 1;
        while (k < m && cell(i, k)[2] === kind) k++;
        if (k - j >= 3 && kind !== undefined) out.push({ kind, cells: Array.from({ length: k - j }, (_, q) => cell(i, j + q).slice(0, 2)) });
        j = k;
      }
    };
    scan(ROWS, COLS, (y, x) => [x, y, this.board[y][x]?.kind]);
    scan(COLS, ROWS, (x, y) => [x, y, this.board[y][x]?.kind]);
    return out;
  }

  trade(a, b) { const { board } = this; [board[a.y][a.x], board[b.y][b.x]] = [board[b.y][b.x], board[a.y][a.x]]; }

  // Det beste byttet som finnes, eller null. best er om det skal letes etter det største, slik botene gjør.
  move(best = false) {
    let found = null;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const [a, b] = [{ x, y }, { x: x + dx, y: y + dy }];
      if (b.x >= COLS || b.y >= ROWS) continue;
      this.trade(a, b);
      const worth = this.lines().reduce((n, l) => n + l.cells.length + (l.kind === this.want?.kind ? 4 : 0), 0);
      this.trade(a, b);
      if (worth > (found?.worth ?? 0)) { found = { a, b, worth }; if (!best) return found; }
    }
    return found;
  }

  // --- Ett skritt ---

  // pad er { x, y, a, touch }. touch er fingeren på glasset i punkter, eller ingenting.
  step(pad = {}) {
    this.time += STEP;
    this.shake = Math.max(0, this.shake - STEP);
    this.happy = Math.max(0, this.happy - STEP);
    this.bits = this.bits.filter((b) => { b.left -= STEP; b.x += b.vx * STEP; b.y += b.vy * STEP; b.vy += 260 * STEP; return b.left > 0; });
    this.shouts = this.shouts.filter((b) => (b.left -= STEP) > 0);
    this.birds = this.birds.filter((b) => (b.time += STEP) < 0.7);
    if (this.over) { this.wait += STEP; return; }
    this.clock += STEP;
    if (this.phase === 'rest') {
      const before = this.left;
      this.left -= STEP;
      if (this.left < 10 && Math.ceil(before) !== Math.ceil(this.left)) this.say('tick');
      if (this.left <= 0) { this.left = 0; this.over = true; this.say('ko'); return; }
      this.still += STEP;
      this.steer(pad);
    } else if (this.phase === 'swap') {
      if (this.clock < SWAP) return;
      const { a, b, back } = this.swap;
      if (back) { this.go('rest'); return; }
      this.trade(a, b);
      if (this.lines().length) { this.chain = 0; this.burst([a, b]); } else { this.trade(a, b); this.swap = { a: b, b: a, back: true }; this.go('swap'); this.say('net'); }
    } else if (this.phase === 'pop') {
      if (this.clock < POP) return;
      this.settle();
      this.go('fall');
    } else if (this.phase === 'fall') {
      let falls = false;
      for (const row of this.board) for (const c of row) if (c.drop > 0) { c.drop = Math.max(0, c.drop - FALL * STEP * (0.5 + Math.min(1.4, this.clock * 5))); falls ||= c.drop > 0; }
      if (falls) return;
      if (this.lines().length) { this.burst(); return; }
      if (this.want.left <= 0) this.feed();
      if (!this.move()) { do this.fill(); while (!this.move()); for (const row of this.board) row.forEach((c, x) => { c.drop = 200 + x * 6; }); this.shout('SHAKE THE TREE!', WIDE / 2, 150, C.white, 1.4); this.say('skjelv'); this.shake = 0.4; this.go('fall'); return; }
      this.go('rest');
    }
  }

  go(phase) { this.phase = phase; this.clock = 0; if (phase === 'rest') { this.still = 0; this.held = null; } }

  steer({ x = 0, y = 0, a = false, touch = null }) {
    const { at, was } = this;
    const cell = touch && { x: Math.floor((touch.x - LEFT) / CELL), y: Math.floor((touch.y - TOP) / CELL) };
    if (cell) {
      this.cursor = false;
      // Fingeren tar tak i en frukt og drar den over til den ved siden av.
      if (!was.touch) { this.held = cell.x >= 0 && cell.y >= 0 && cell.x < COLS && cell.y < ROWS ? { ...cell, px: touch.x, py: touch.y } : null; if (this.held) { Object.assign(at, cell); this.say('move'); } } else if (this.held) {
        const [dx, dy] = [touch.x - this.held.px, touch.y - this.held.py];
        if (Math.max(Math.abs(dx), Math.abs(dy)) > CELL * 0.55) this.flip(Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0, Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy));
      }
    } else {
      this.held = null;
      const [sx, sy] = [Math.sign(x), -Math.sign(y)];
      if (sx || sy || a) this.cursor = true;
      const turned = (sx && sx !== was.x) || (sy && sy !== was.y);
      this.keep = turned ? 0 : (this.keep ?? 0) + STEP;
      if ((sx || sy) && (turned || this.keep > 0.24)) {
        if (!turned) this.keep = 0.13;
        if (a) this.flip(sx, sx ? 0 : sy);
        else { at.x = clamp(at.x + sx, 0, COLS - 1); at.y = clamp(at.y + (sx ? 0 : sy), 0, ROWS - 1); this.say('move'); }
      }
      Object.assign(was, { x: sx, y: sy });
    }
    was.touch = Boolean(cell);
  }

  flip(dx, dy) {
    const { x, y } = this.at;
    const b = { x: x + dx, y: y + dy };
    this.held = null;
    if ((!dx && !dy) || b.x < 0 || b.y < 0 || b.x >= COLS || b.y >= ROWS) return;
    this.swap = { a: { x, y }, b, back: false };
    this.at = { ...b };
    this.say('swing');
    this.go('swap');
  }

  shout(words, x, y, c, left = 0.9) { this.shouts.push({ words, x, y, c, left, long: left }); }

  // Alt som ligger på rad, går. moved er de to fruktene du nettopp byttet.
  burst(moved = []) {
    this.chain++;
    const { board, chain } = this;
    const gone = new Map();
    const gifts = [];
    const take = (x, y) => {
      const c = board[y]?.[x];
      const id = y * COLS + x;
      if (!c || gone.has(id)) return;
      gone.set(id, c);
      if (c.type === 'stone') { this.say('heavy'); this.shake = 0.25; for (let v = y + 1; v < ROWS; v++) take(x, v); take(x - 1, ROWS - 1); take(x + 1, ROWS - 1); }
      if (c.type === 'bird') this.fetch(x, y, gone, take);
    };
    for (const { cells } of this.lines()) {
      const fresh = cells.some(([x, y]) => gone.has(y * COLS + x)); // to rekker som krysser hverandre, teller som fem
      const old = cells.some(([x, y]) => board[y][x].type);
      const spot = cells.find(([x, y]) => moved.some((m) => m.x === x && m.y === y)) ?? cells[Math.floor(cells.length / 2)];
      if (!old && (cells.length >= 4 || fresh)) gifts.push({ x: spot[0], y: spot[1], kind: board[spot[1]][spot[0]].kind, type: cells.length >= 5 || fresh ? 'bird' : 'stone' });
      cells.forEach(([x, y]) => take(x, y));
    }
    let won = 0;
    for (const [id, c] of gone) {
      const [x, y] = [id % COLS, Math.floor(id / COLS)];
      const wanted = c.kind === this.want.kind;
      if (wanted) this.want.left = Math.max(0, this.want.left - 1);
      won += EACH * (wanted ? 2 : 1) * chain;
      c.pop = true;
      for (let i = 0; i < 4; i++) this.bits.push({ x: LEFT + x * CELL + 12, y: TOP + y * CELL + 12, vx: (this.random() - 0.5) * 150, vy: -this.random() * 110, left: 0.35 + this.random() * 0.25, c: COLOUR[c.kind] });
    }
    this.score += won;
    const first = [...gone.keys()][Math.floor(gone.size / 2)];
    this.shout(`+${won}`, clamp(LEFT + (first % COLS) * CELL + 12, 30, WIDE - 30), TOP + Math.floor(first / COLS) * CELL + 6, C.white);
    if (chain > 1) this.shout(`${chain} IN A ROW`, WIDE / 2, TOP + 80, C.gold, 1);
    this.gifts = gifts;
    this.say(`frukt${Math.min(5, chain)}`);
    this.go('pop');
  }

  // Tukanen flyr av gårde og henter ti av den frukten det er mest av.
  fetch(x, y, gone, take) {
    const all = this.board.flatMap((row, v) => row.map((c, u) => ({ u, v, kind: c.kind }))).filter(({ u, v }) => !gone.has(v * COLS + u));
    const count = Array(KINDS).fill(0);
    all.forEach((c) => count[c.kind]++);
    const kind = count.indexOf(Math.max(...count));
    const goals = all.filter((c) => c.kind === kind).slice(0, 10);
    this.birds.push({ time: 0, from: [LEFT + x * CELL, TOP + y * CELL], goals: goals.map(({ u, v }) => [LEFT + u * CELL, TOP + v * CELL]) });
    this.say('tukan');
    goals.forEach(({ u, v }) => take(u, v));
  }

  // Det som er igjen, faller ned, og nytt kommer ovenfra.
  settle() {
    const { board } = this;
    for (const g of this.gifts ?? []) board[g.y][g.x] = { kind: g.kind, type: g.type, drop: 0, pop: false };
    if (this.gifts?.length) this.say('charge');
    this.gifts = null;
    for (let x = 0; x < COLS; x++) {
      const stay = [];
      for (let y = ROWS - 1; y >= 0; y--) if (!board[y][x].pop) stay.push([board[y][x], y]);
      for (let n = 0; n < ROWS; n++) {
        const y = ROWS - 1 - n;
        const [c, from] = stay[n] ?? [this.fresh(), y - (ROWS - stay.length)];
        c.drop = (y - from) * CELL;
        board[y][x] = c;
      }
    }
  }

  feed() {
    this.fed++;
    const more = Math.round(TREAT[1] + (TREAT[0] - TREAT[1]) * 0.86 ** (this.fed - 1));
    const won = 50 + 25 * this.fed;
    this.left = Math.min(MOST, this.left + more);
    this.score += won;
    this.happy = 1.6;
    this.shout(`+${more} SECONDS`, WIDE / 2, TOP + 60, C.lime, 1.4);
    this.say('win');
    this.order();
  }

  // En bot, til bildet på maskinen når ingen spiller. wits er hvor flink den er.
  think(mind, wits = 0.6) {
    if (this.phase !== 'rest' || this.over) { mind.wait = 0.25 + (1 - wits) * 1.1; mind.goal = null; return {}; }
    if ((mind.wait -= STEP) > 0) return {};
    mind.goal ??= this.move(this.random() < wits);
    mind.time = (mind.time ?? 0) + STEP;
    const { a, b } = mind.goal ?? {};
    if (!a) return {};
    const t = clamp((mind.time - 0.05) / 0.2, 0, 1);
    if (mind.time > 0.35) { mind.time = 0; mind.goal = null; mind.wait = 0.2; return {}; }
    return { touch: { x: LEFT + (a.x + (b.x - a.x) * t + 0.5) * CELL, y: TOP + (a.y + (b.y - a.y) * t + 0.5) * CELL } };
  }

  // --- Bildet ---

  draw(s) {
    const { fruit, stone, bird } = make();
    s.dx = s.dy = 0;
    s.stamp((scenery ??= paint()));
    if (this.shake > 0) { s.dx = Math.round(Math.sin(this.time * 70) * this.shake * 6); s.dy = Math.round(Math.cos(this.time * 60) * this.shake * 5); }
    const art = (c) => (c.type === 'stone' ? stone : c.type === 'bird' ? bird : fruit)[c.kind];
    const hint = this.phase === 'rest' && this.still > HINT && !this.over ? (this.tip ??= this.move()) : (this.tip = null);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const c = this.board[y][x];
      let [px, py] = [LEFT + x * CELL, TOP + y * CELL - c.drop];
      if (py < TOP - CELL) continue;
      if (this.phase === 'swap') {
        const { a, b } = this.swap;
        const t = smooth(0, 1, this.clock / SWAP);
        const go = (m, n) => { px += (n.x - m.x) * CELL * t; py += (n.y - m.y) * CELL * t; };
        if (a.x === x && a.y === y) go(a, b); else if (b.x === x && b.y === y) go(b, a);
      }
      if (hint && ((hint.a.x === x && hint.a.y === y) || (hint.b.x === x && hint.b.y === y))) py += Math.round(2 * Math.sin(this.time * 9));
      if (this.held?.x === x && this.held?.y === y) py -= 2;
      put(s, art(c), Math.round(px), Math.round(py), c.pop ? Math.max(0.1, 1.15 - this.clock / POP) : 1, c.pop && this.clock < 0.07 ? C.white : 0);
    }
    // Det som er på vei ned, skal ikke synes over brettet.
    if (this.phase === 'fall') { const back = scenery; for (let y = Math.max(0, TOP - CELL); y < TOP; y++) for (let x = LEFT; x < LEFT + COLS * CELL; x++) s.data[y * WIDE + x] = back[y * WIDE + x]; }
    if (this.phase === 'rest' && (this.cursor || this.held)) this.box(s, this.at.x, this.at.y);
    for (const b of this.birds) for (const g of b.goals) { const t = smooth(0, 1, b.time / 0.45); const [bx, by] = [b.from[0] + (g[0] - b.from[0]) * t, b.from[1] + (g[1] - b.from[1]) * t - 26 * Math.sin(Math.PI * t)]; if (b.time < 0.5) put(s, bird[0], Math.round(bx), Math.round(by), 0.75); }
    for (const b of this.bits) s.rect(b.x, b.y, 2, 2, b.c);
    this.top(s, fruit);
    for (const b of this.shouts) s.text(b.words, b.x, b.y - (b.long - b.left) * 16, b.c, { size: b.long > 0.95 ? 2 : 1, align: 'center', shadow: C.black });
    if (this.over) { s.rect(0, 128, WIDE, 34, C.ink); s.text('TIME!', WIDE / 2, 134, C.gold, { size: 3, align: 'center', shadow: C.wine }); }
    s.dx = s.dy = 0;
  }

  box(s, x, y) {
    const [px, py] = [LEFT + x * CELL, TOP + y * CELL];
    const c = this.time % 0.7 < 0.45 ? C.white : C.gold;
    for (const [u, v, w, h] of [[0, 0, 8, 2], [0, 0, 2, 8], [16, 0, 8, 2], [22, 0, 2, 8], [0, 22, 8, 2], [0, 16, 2, 8], [16, 22, 8, 2], [22, 16, 2, 8]]) s.rect(px + u, py + v, w, h, c);
  }

  // Øverst: Bo med ønsket sitt, poengene og klokka.
  top(s, fruit) {
    const { want, happy } = this;
    const pose = happy ? { ...cheer(this.time), handF: [9, 40], handB: [-6, 40] } : { ...idle(this.time, STAND), handF: [15, 27] };
    drawApe(s, 0, 24, 50, 1, pose, BO, { size: 0.82 });
    s.rect(46, 13, 58, 32, C.black);
    s.rect(47, 14, 56, 30, C.cream);
    for (let i = 0; i < 5; i++) s.rect(43 + i, 28 - i * 0.5, 1, i + 1, C.cream);
    if (happy > 0.2) s.text('YUM!', 75, 22, C.wine, { size: 2, align: 'center' });
    else { put(s, fruit[want.kind], 49, 17 + Math.round(Math.max(0, Math.sin((this.time - want.since) * 9)) * (this.time - want.since < 1 ? -3 : 0))); s.text(want.left, 77, 22, C.ink, { size: 2 }); }
    s.text(this.score, WIDE - 8, 16, C.white, { size: 2, align: 'right', shadow: C.black });
    const low = this.left < 10;
    s.rect(110, 35, 76, 10, C.black);
    s.rect(111, 36, 74, 8, C.ink);
    s.rect(111, 36, (74 * Math.min(START, this.left)) / START, 8, low ? (this.time % 0.7 < 0.45 ? C.red : C.wine) : C.lime);
    s.text(Math.ceil(this.left), 148, 36, C.white, { align: 'center', shadow: C.black });
  }
}

// En liten smakebit til menyen: tre frukter og Bo.
export function taste(s, x, y, time) {
  const { fruit } = make();
  s.dress(0, BO.colours);
  drawApe(s, 0, x - 34, y + 20, 1, idle(time), BO, { size: 0.8 });
  [0, 2, 4].forEach((k, i) => put(s, fruit[k], x - 14 + i * 22, y - 8 + Math.round(2 * Math.sin(time * 4 + i))));
}
