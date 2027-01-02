// Byggingen i den store jungelen. Man kan bygge overalt, også oppe i trærne: delene klikker på plass i et rutenett av fliser på to meter,
// og hver del må bæres av bakken, et tre eller andre deler. Fargen viser hvor godt den står, og mister den støtten, raser den.
// A (F på skjerm) tar fram byggetavla. Høyre avtrekker setter ned, venstre tar bort og gir tilbake alt den kostet, og X (G) snur.
import { inFront } from './forrest.js';
import { notches } from './tastatur.js';
import * as THREE from 'three';
import { PART, PARTS, SHAPES } from './byggedeler.js';
import { BUILDING } from './bygging.js';
import { Board, COLS } from './byggetavle.js';
import { rich } from './dagslys.js';
import { owns } from './oppgaver.js';
import { Pile, gritMany } from './ruinlys.js';
import { roll as wob } from './smaatt.js';
import { Terrain } from './terreng.js';
import { TESTING } from './tester.js';
import { FIRE, GLADE, PIECES, ground } from './villmark.js';
import { GONG } from './villnatt.js';

const STORE = TESTING ? 'chimps.base.test' : 'chimps.base';
const T = 2;             // meter mellom flisene
const LEVELS = 24;       // høydene man kan bygge i, en meter mellom hver
const [LOW, HIGH] = [5, 71]; // rutene man kan bygge i, begge veier
const TALL = 2;          // så mange høyder er en vegg
const MOST = 420;        // så mange deler er det plass til
const [NIGH, LOOKS] = [1.4, 5]; // på skjerm: så nær og så langt unna settes delene, i meter
const REACH = 9;         // så langt unna kan du bygge
const RISE = 0.22;       // sekunder en ny del bruker på å komme på plass
const PACE = 0.2;        // sekunder mellom delene når du holder knappen inne
const [SAFE, WEAK] = [100, 6]; // styrken til det som står på bakken, og det minste som holder
const LONG_LEG = 2.3;    // så lange stolper får et gulv av seg selv

let asked = false;

const levelOf = (k) => 1 + k;
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

// Hvert sted har et tall. Slagene er gulv, kant langs x, kant langs z, hjørne og flis.
const [FLOOR, ACROSS, DOWN, CORNER, TILE] = [0, 1, 2, 3, 4];
const slot = (type, i, j, k) => (((((type << 7) | i) << 7) | j) << 5) | k;
const typeOf = (kind, d) => ({ gulv: FLOOR, kant: d ? DOWN : ACROSS, hjorne: CORNER, flis: TILE }[PART[kind].at]);
const slotOf = ([kind, i, j, k, d]) => slot(typeOf(kind, d), i, j, k);

// Slik er basen første gang: et lite dekk rundt et tre, med stige og lykt.
const FIRST = [['gulv', 12, 32, 2, 0], ['gulv', 13, 32, 2, 0], ['gulv', 12, 33, 2, 0], ['gulv', 13, 33, 2, 0], ['stige', 14, 33, 0, 1], ['rekkverk', 12, 32, 2, 0], ['rekkverk', 12, 32, 2, 1], ['lykt', 12, 32, 2, 0]];
// Den første utgaven lagret plassen på byggeplassen, og hadde to meter mellom høydene.
const moved = ([kind, i, j, k, d]) => [kind, i + GLADE.x / T, j + GLADE.z / T, k * 2, d];

// Basen som er lagret, eller den man begynner med.
export function stored(first = FIRST) {
  const saved = BUILDING ? read(STORE) : { v: 2, parts: [] };
  return { v: 2, parts: Array.isArray(saved?.parts) ? saved.parts.filter((p) => Array.isArray(p) && p.length === 5).map((p) => (saved.v === 2 ? p : moved(p))) : first };
}

// Steder som må være åpne: porten hjem, bålet og gongen. x, z og hvor langt unna.
const CLEAR = [[77, 93, 3.4], [77, 85, 2.6], [FIRE.x, FIRE.z, 2.6], [GONG.x, GONG.z, 1.8], [80.4, 76.4, 2.8]]; // og inngangen til butikken, se villbutikk.js
const STATIC = new Set(PIECES);
const likeOf = (kind) => PART[kind].like ?? kind; // delene i pakkene oppfører seg som en vanlig del
const BEARERS = new Set(PARTS.filter((p) => ['vegg', 'dor'].includes(likeOf(p.kind))).map((p) => p.kind));
const RISES = { trapp: TALL, sklie: TALL, renne: 1, tak: 1 }; // det som skråner, og hvor høyt det går
const STEEP = new Set(['trapp', 'sklie', 'renne']);
const UPHILL = [[0, -1], [1, 0], [0, 1], [-1, 0]];         // veien opp, etter hvordan den er snudd
export const downhill = (d) => UPHILL[d].map((v) => -v);
const [ZIP, FAR_ZIP] = [2.9, 34];                         // høyden på kabelen, og så langt kan den gå
const GOLD = new THREE.Color();
const up = new THREE.Vector3(0, 1, 0);

// Fargen på styrken: blå på bakken eller i et tre, så grønn, gul og rød.
function tintOf(power, out) {
  if (power >= SAFE) return out.set(0.15, 0.5, 1.1);
  const t = Math.max(0, Math.min(1, (power - WEAK) / (88 - WEAK)));
  GOLD.setHSL(0.34 * t, 1, 0.42);
  return out.set(GOLD.r, GOLD.g, GOLD.b);
}

export class Hut {
  // stuff er det man har samlet, med stock, has, pay og give. kept: false betyr at basen ikke lagres, first er den man begynner med, og clear stedene som må være åpne. shapes og material er for et sted der delene skal se annerledes ut.
  constructor(chapter, bananas, stuff, { kept = true, first = FIRST, clear = CLEAR, shapes = SHAPES, material = null } = {}) {
    const { game, bane } = chapter;
    Object.assign(this, { chapter, game, bane, bananas, stuff, kept, clear, parts: new Map(), power: new Map(), falling: [], on: false, chosen: 0, twist: 0, swings: [], lights: [], recent: {}, onChange: null, may: null, time: 0, wait: 0, since: 0 });
    this.group = new THREE.Group();
    chapter.group.add(this.group);
    this.material = material ?? rich(gritMany(bane.scenery.plank, { pale: 0.84, bright: 3.1 }), { relief: 0.02, moss: 0.05, worn: 0.25 });
    this.kinds = {};
    for (const { kind } of PARTS) {
      const pile = new Pile();
      shapes[kind](pile);
      const base = pile.geometry();
      const g = this.copies(base, MOST);
      g.boundingSphere = new THREE.Sphere();
      const mesh = new THREE.Mesh(g, this.material);
      const cast = new THREE.InstancedMesh(base, new THREE.MeshBasicMaterial(), MOST);
      cast.count = 0;
      this.group.add(mesh);
      bane.castToo(cast);
      this.kinds[kind] = { base, mesh, cast, list: [] };
    }
    this.posts = this.pole();
    this.cables = this.pole(0.022, [0.75, 0.68, 0.5], 60);
    this.ghost = this.phantom();
    this.board = new Board(bane.scenery.renderer, this.kinds);
    this.group.add(this.board.mesh);
    const list = kept ? stored(first).parts.filter((p) => this.sound(p)) : first;
    for (const p of list.slice(0, MOST)) this.put([...p]);
    this.weigh();
    // Det som sto fra før vi fikk styrke, blir stående.
    for (const [key, p] of this.parts) if (this.power.get(key) < WEAK) p.fast = true;
    this.settle();
    if (!game.inVR) addEventListener('wheel', this.wheel = notches((d) => { if (this.on) this.step(d); }), { passive: true });
  }

  copies(base, many) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
    for (const [name, size] of [['place', 4], ['turn', 4], ['tone', 1]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(many * size), size));
    g.instanceCount = 0;
    return g;
  }

  // Et gulv høyere enn hodet ditt, med to vegger og tak over.
  get treehouse() {
    const all = [...this.parts.values()];
    const floors = all.filter(([kind, i, j, k]) => PART[kind].at === 'gulv' && levelOf(k) - ground.at((i + 0.5) * T, (j + 0.5) * T) > 1.8);
    return floors.some(([, i, j, k]) => all.some(([kind, a, b, c]) => kind === 'tak' && a === i && b === j && c > k && c - k <= 2 * TALL)
      && all.filter(([kind, a, b, c, d]) => BEARERS.has(kind) && c === k && (d ? b === j && (a === i || a === i + 1) : a === i && (b === j || b === j + 1))).length > 1);
  }

  // Er det en del vi kjenner, på et sted som finnes? Fila kan være skrevet av en eldre utgave.
  sound(p) {
    if (!Object.hasOwn(PART, p[0]) || !p.slice(1).every(Number.isInteger)) return false;
    const [kind, i, j, k, d] = p;
    return i >= LOW && j >= LOW && i <= HIGH && j <= HIGH && k >= 0 && k < LEVELS && d >= 0 && d < (PART[kind].at === 'kant' ? 2 : 4);
  }

  // Stolpene som bærer gulv og vegger ned til bakken, og kablene mellom taubanene.
  pole(r = 0.085, tint = [1.05, 0.94, 0.5], many = 600) {
    const p = new Pile();
    p.tube([0, 0, 0], [0, 1, 0], r, tint, r < 0.05 ? 5 : 9);
    const material = rich(gritMany(this.bane.scenery.plank, { pale: 0.5, bright: 2.3 }), { relief: 0.02, moss: 0.3, worn: 0.3 });
    // Her er place.w hvor lang stolpen er, og ikke hvor stor.
    material.vertexShader = material.vertexShader.replace('position * place.w', 'position * vec3(1.0, place.w, 1.0)');
    const mesh = new THREE.Mesh(this.copies(p.geometry(), many), material);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  // --- Bakken og trærne ---

  // Det øverste man kan bygge på her, når det ikke er høyere enn most: bakken, en klippe eller et dekk som var der fra før.
  land(x, z, most) {
    let high = ground.at(x, z);
    if (high > most) return Infinity;
    for (const p of this.bane.close(x, z)?.pieces ?? []) {
      if (!STATIC.has(p) || x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
      const h = Terrain.heightOf(p, x, z);
      if (h <= most && h > high) high = h;
      else if (h > most && p.solid && most > h - (p.thick ?? 50)) return Infinity; // inne i fjellet
    }
    return high;
  }

  // Er det en stamme som når opp hit, nær nok firkanten til å feste noe i?
  tree(x0, z0, x1, z1, y) {
    return (this.bane.close((x0 + x1) / 2, (z0 + z1) / 2)?.trunks ?? []).some((t) => t.tree && t.top > y + 0.5
      && Math.hypot(t.x - Math.min(x1, Math.max(x0, t.x)), t.z - Math.min(z1, Math.max(z0, t.z))) < t.r + 0.32);
  }

  // Bæres den av noe som ikke er bygget? Svarer med styrken, eller -1 hvis den ikke får plass der.
  footing([kind, i, j, k, d]) {
    const { at } = PART[kind];
    const y = levelOf(k);
    const [x, z] = [i * T, j * T];
    if (at === 'gulv') {
      let legs = 0;
      for (const [a, b] of [[0.1, 0.1], [1.9, 0.1], [0.1, 1.9], [1.9, 1.9]]) {
        const h = this.land(x + a, z + b, y + 0.12);
        if (h === Infinity) return -1;
        if (h > y - LONG_LEG || (h < 0 && h > y - 4.2)) legs++; // i vannet er stolpene lengre
      }
      const under = this.land(x + 1, z + 1, y + 0.12);
      if (under === Infinity || (under > y - 0.2 && under > ground.at(x + 1, z + 1) + 0.05)) return -1; // her er det et dekk fra før
      if (legs > 1 || this.tree(x, z, x + T, z + T, y)) return SAFE;
      // Rett ved siden av et dekk eller en klippe man kan stå på.
      return [[-0.2, 1], [2.2, 1], [1, -0.2], [1, 2.2]].some(([a, b]) => Math.abs(this.land(x + a, z + b, y + 0.35) - y) < 0.35) ? SAFE : 0;
    }
    if (at === 'hjorne') {
      const h = this.land(x, z, y + 0.6);
      return h === Infinity ? -1 : h > y - LONG_LEG || (h < 0 && h > y - 4.2) || this.tree(x, z, x, z, y) ? SAFE : 0;
    }
    if (at === 'kant') {
      const [cx, cz] = d ? [x, z + 1] : [x + 1, z];
      const h = this.land(cx, cz, y + 0.6);
      if (h === Infinity) return -1;
      return h > y - 0.55 || this.tree(d ? x : x + 0.5, d ? z + 0.5 : z, d ? x : x + 1.5, d ? z + 1.5 : z, y) ? SAFE : 0;
    }
    const h = this.land(x + 1, z + 1, y + 0.5);
    if (h === Infinity || (kind !== 'tak' && this.stem(x + 1, z + 1, y, STEEP.has(kind) ? 0.5 : 0.35))) return -1;
    if (h > y - 0.5) return SAFE;
    if (!STEEP.has(kind)) return 0;
    // Toppen kan også hvile på et dekk som var der fra før.
    const [ux, uz] = UPHILL[d];
    const top = y + RISES[kind];
    return Math.abs(this.land(x + 1 + 1.25 * ux, z + 1 + 1.25 * uz, top + 0.35) - top) < 0.35 ? SAFE : 0;
  }

  // Står det en stamme akkurat her?
  stem(x, z, y, room) { return (this.bane.close(x, z)?.trunks ?? []).some((t) => t.tree && t.top > y && Math.hypot(t.x - x, t.z - z) < t.r + room); }

  // --- Hva som bærer hva ---

  // Går gjennom det som kan bære delen, med hvor mye styrke som går tapt på veien. each får plassen, tapet og hva som må stå der.
  bearers([kind, i, j, k, d], each) {
    const { at } = PART[kind];
    const low = k - TALL;
    const edges = (h, loss) => { if (h < 0) return; each(slot(ACROSS, i, j, h), loss, BEARERS); each(slot(ACROSS, i, j + 1, h), loss, BEARERS); each(slot(DOWN, i, j, h), loss, BEARERS); each(slot(DOWN, i + 1, j, h), loss, BEARERS); };
    const around = (type, h, loss, only) => { if (h < 0) return; each(slot(type, i + 1, j, h), loss, only); each(slot(type, i - 1, j, h), loss, only); each(slot(type, i, j + 1, h), loss, only); each(slot(type, i, j - 1, h), loss, only); };
    if (at === 'gulv') {
      around(FLOOR, k, kind === 'bro' ? 9 : 27);
      edges(low, 10);
      if (low >= 0) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) each(slot(CORNER, i + a, j + b, low), 7);
      around(TILE, low, 27, STEEP);
      around(TILE, k - 1, 27, 'renne');
    } else if (at === 'hjorne') {
      for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) each(slot(FLOOR, i + a, j + b, k), 8);
      if (low >= 0) each(slot(CORNER, i, j, low), 7);
    } else if (at === 'kant') {
      const type = d ? DOWN : ACROSS;
      const [oi, oj] = d ? [i - 1, j] : [i, j - 1];
      each(slot(FLOOR, i, j, k), 8);
      each(slot(FLOOR, oi, oj, k), 8);
      if (low >= 0) { each(slot(type, i, j, low), 10, BEARERS); each(slot(CORNER, i, j, low), 9); each(slot(CORNER, i + (d ? 0 : 1), j + (d ? 1 : 0), low), 9); }
      // En stige kan også henge ned fra et gulv eller en annen stige.
      if (kind === 'stige') { each(slot(FLOOR, i, j, k + TALL), 10); each(slot(FLOOR, oi, oj, k + TALL), 10); each(slot(type, i, j, k + TALL), 8, 'stige'); if (low >= 0) each(slot(type, i, j, low), 8, 'stige'); }
    } else {
      each(slot(FLOOR, i, j, k), 6);
      if (kind === 'tak') {
        edges(low, 12);
        if (low >= 0) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) each(slot(CORNER, i + a, j + b, low), 10);
        for (const h of [k, k - 1, k + 1]) around(TILE, h, 22, 'tak');
      }
      if (STEEP.has(kind)) {
        around(FLOOR, k, 16);
        around(FLOOR, k + RISES[kind], 16);
        for (const h of [k - 2, k - 1, k, k + 1, k + 2]) around(TILE, h, 12, STEEP);
      }
    }
  }

  // Styrken en del får av det den står i.
  held(part, foot = this.footing(part)) {
    if (foot < 0 || foot >= SAFE) return foot;
    let best = 0;
    this.bearers(part, (key, loss, only) => {
      const p = this.parts.get(key);
      if (!p || (only && (only instanceof Set ? !only.has(p[0]) : p[0] !== only))) return;
      best = Math.max(best, (this.power.get(key) ?? 0) - loss);
    });
    return best >= WEAK ? best : 0;
  }

  // Regner ut styrken til alt på nytt, fra det faste og utover.
  weigh() {
    const { parts, power } = this;
    power.clear();
    const rest = [];
    for (const [key, p] of parts) {
      p.foot ??= this.footing(p);
      power.set(key, p.fast ? 60 : Math.max(0, p.foot));
      if (p.foot >= SAFE) continue;
      const from = [];
      this.bearers(p, (k, loss, only) => { const o = parts.get(k); if (o && (!only || (only instanceof Set ? only.has(o[0]) : o[0] === only))) from.push(k, loss); });
      if (from.length) rest.push([key, from]);
    }
    for (let again = true, n = 0; again && n < 60; n++) {
      again = false;
      for (const [key, from] of rest) {
        let best = power.get(key);
        for (let i = 0; i < from.length; i += 2) best = Math.max(best, power.get(from[i]) - from[i + 1]);
        if (best > power.get(key)) { power.set(key, best); again = true; }
      }
    }
  }

  // --- Hvor delene står ---

  pose([kind, i, j, k, d]) {
    const { at } = PART[kind];
    const y = levelOf(k);
    if (at === 'hjorne') return { at: [i * T, y, j * T], turn: 0 };
    if (at === 'kant') return { at: [(i + (d ? 0 : 0.5)) * T, y, (j + (d ? 0.5 : 0)) * T], turn: d ? Math.PI / 2 : 0 };
    const [x, z] = [(i + 0.5) * T, (j + 0.5) * T];
    const turn = -d * (Math.PI / 2);
    if (at === 'gulv') return { at: [x, this.lifted(i, j, k), z], turn };
    if (this.parts.has(slot(FLOOR, i, j, k))) return { at: [x, this.lifted(i, j, k), z], turn };
    if (RISES[kind]) return { at: [x, y, z], turn };
    const h = this.land(x, z, y + 0.5);
    return { at: [x, h > y - 0.5 && h < Infinity ? h : y, z], turn };
  }

  // Ligger gulvet rett på bakken, løftes det så gresset ikke stikker gjennom.
  lifted(i, j, k) { const y = levelOf(k); const g = ground.at((i + 0.5) * T, (j + 0.5) * T); return g > y - 0.1 && g < y + 0.13 ? Math.max(y, g) + 0.12 : y; }

  // Det man kan stå på, gå i og klatre på.
  body(part, gone = false) {
    const [kind, , , , d] = part;
    const { bane } = this;
    const { at: [x, y, z] } = part.pose;
    if (!gone) {
      const flat = (h, more = {}) => ({ x0: x - 1, x1: x + 1, z0: z - 1, z1: z + 1, h0: h, h1: h, along: 'x', solid: false, part, ...more });
      const slope = (rise) => ({ ...flat(y), ...(d % 2 ? { along: 'x', h0: d === 1 ? y : y + rise, h1: d === 1 ? y + rise : y } : { along: 'z', h0: d === 0 ? y + rise : y, h1: d === 0 ? y : y + rise }) });
      const panel = (from, to, lo, hi, more = {}) => ({ ax: d ? x : x + from, bx: d ? x : x + to, az: d ? z + from : z, bz: d ? z + to : z, lo, hi, part, ...more });
      const rope = (s) => ({ ...(d % 2 ? { ax: x - 1, bx: x + 1, az: z + s * 0.76, bz: z + s * 0.76 } : { ax: x + s * 0.76, bx: x + s * 0.76, az: z - 1, bz: z + 1 }), lo: y, hi: y + 0.55, part });
      const wall = Math.max(0, y - this.land(x, z, y)) < 0.7 ? y - 0.7 : y; // veggen går helt ned i bakken
      part.held = {
        gulv: () => [['lay', flat(y)]],
        bro: () => [['lay', flat(y - 0.03)], ['raise', rope(-1)], ['raise', rope(1)]],
        stolpe: () => [['plant', { x, z, r: 0.1, top: y + TALL, low: y - 0.1 }]],
        bom: () => [['lay', { ...flat(y), ...(d % 2 ? { z0: z - 0.2, z1: z + 0.2 } : { x0: x - 0.2, x1: x + 0.2 }) }]],
        trapp: () => [['lay', slope(TALL)]],
        tak: () => [['lay', slope(1)]],
        sklie: () => [['lay', { ...slope(TALL), slide: true }]],
        renne: () => [['lay', { ...slope(1), slide: true }]],
        sprett: () => [['lay', { ...flat(y + 0.28), x0: x - 0.8, x1: x + 0.8, z0: z - 0.8, z1: z + 0.8, bounce: true, x, z, r: 0.8, top: y + 0.28 }]],
        sopp: () => [['plant', { x, z, r: 0.68, top: y + 0.78, low: y - 0.1, stand: true, bounce: true }]],
        stubbe: () => [['plant', { x, z, r: 0.28, top: y + 1, low: y - 0.1, stand: true }]],
        tonne: () => [['plant', { x, z, r: 0.33, top: y + 0.84, low: y - 0.1, stand: true }]],
        vegg: () => [['raise', panel(-1, 1, wall, y + TALL, { over: 0.1 })]],
        dor: () => [['raise', panel(-1, -0.62, wall, y + TALL)], ['raise', panel(0.62, 1, wall, y + TALL)], ...(part.open ? [] : [['raise', panel(-0.62, 0.62, y, y + 1.8, { leaf: true })]])],
        rekkverk: () => [['raise', panel(-1, 1, y, y + 0.6)]],
        stige: () => [['raise', panel(-0.42, 0.42, y, y + TALL, { ladder: true, more: 0.4 })]],
        totem: () => [['plant', { x, z, r: 0.36, top: y + 2.34, low: y - 0.1, stand: true }]],
        benk: () => [['plant', { x, z, r: 0.55, top: y + 0.88, low: y - 0.1, stand: true }]],
        konge: () => [['plant', { x, z, r: 0.45, top: y + 1.8, low: y - 0.1, stand: true }]],
        banan: () => [['plant', { x, z, r: 0.35, top: y + 0.42, low: y - 0.1, stand: true }]],
      }[likeOf(kind)]?.() ?? [];
      const { solid } = PART[kind];
      if (solid) part.held.push(['plant', { x, z, r: solid[0], top: y + solid[1], low: y - 0.1, stand: solid[0] > 0.25 }]);
    }
    for (const [how, thing] of part.held) bane[how](thing, gone);
    this.chapter.rebuilt?.(x, z);
  }

  put(part, fresh = false) {
    const key = slotOf(part);
    if (this.parts.has(key) || this.parts.size >= MOST) return false;
    part.pose = this.pose(part);
    this.parts.set(key, part);
    part.born = fresh ? this.time : -9;
    part.hurt = 0;
    this.body(part);
    if (PART[part[0]].at === 'gulv') this.reseat(part);
    return true;
  }

  drop(part) {
    this.body(part, true);
    this.parts.delete(slotOf(part));
    if (PART[part[0]].at === 'gulv') this.reseat(part);
  }

  // Det som sto på bakken, løftes opp på et nytt gulv, og ned igjen når gulvet er borte.
  reseat([, i, j, k]) {
    const p = this.parts.get(slot(TILE, i, j, k));
    if (!p) return;
    const pose = this.pose(p);
    if (Math.abs(pose.at[1] - p.pose.at[1]) < 0.01) return;
    this.body(p, true);
    p.pose = pose;
    this.body(p);
  }

  // Trampolinene man har bygget. Soppene er stammer på kartet og kommer med derfra.
  get springs() { return [...this.parts.values()].filter((p) => p[0] === 'sprett' || p[0] === 'sopp').map((p) => p.held[0][1]); }

  // Alt rives, og basen er slik den var da du begynte.
  rebuild(first) {
    for (const p of [...this.parts.values()]) this.drop(p);
    this.falling = [];
    for (const p of first) this.put([...p]);
    this.weigh();
    this.settle();
  }

  // Det som ikke lenger bæres av noe, raser. Alt det kostet, kommer tilbake.
  collapse(refunded = true) {
    this.weigh();
    const loose = [...this.parts].filter(([key, p]) => !p.fast && this.power.get(key) < WEAK).map(([, p]) => p);
    if (!loose.length) return 0;
    const refund = [0, 0, 0];
    loose.forEach((p, n) => {
      this.drop(p);
      if (!p.lost) PART[p[0]].cost.forEach((c, i) => { refund[i] += c; });
      this.falling.push(Object.assign(p, { fell: this.time + 0.05 * Math.min(n, 12), low: Math.max(0, this.land(p.pose.at[0], p.pose.at[2], p.pose.at[1])) }));
    });
    if (refunded) this.stuff.give(refund);
    const [x, y, z] = loose[0].pose.at;
    this.game.sound?.from('knirk', [x, y, z], { level: 1, rate: 0.7, reach: 7 });
    this.game.shudder?.(0.6, 220);
    this.weigh();
    return loose.length;
  }

  // Tegner alt på nytt etter en endring, og lagrer. Skyggene kommer litt etter.
  settle(save = false) {
    const spin = new THREE.Quaternion();
    const matrix = new THREE.Matrix4();
    for (const k of Object.values(this.kinds)) k.list = [];
    for (const p of this.parts.values()) this.kinds[p[0]].list.push(p);
    for (const { cast, list } of Object.values(this.kinds)) cast.count = list.length;
    for (const p of this.falling) this.kinds[p[0]].list.push(p);
    const box = new THREE.Box3();
    const at = new THREE.Vector3();
    for (const { mesh, cast, list } of Object.values(this.kinds)) {
      const { place, turn, tone } = mesh.geometry.attributes;
      box.makeEmpty();
      list.length = Math.min(list.length, MOST);
      list.forEach((p, n) => {
        spin.setFromAxisAngle(up, p.pose.turn);
        at.set(...p.pose.at);
        box.expandByPoint(at);
        place.setXYZW(n, at.x, at.y, at.z, 1);
        turn.setXYZW(n, spin.x, spin.y, spin.z, spin.w);
        tone.setX(n, this.toneOf(p));
        if (n < cast.count) cast.setMatrixAt(n, matrix.makeRotationFromQuaternion(spin).setPosition(at));
      });
      mesh.geometry.instanceCount = list.length;
      mesh.visible = list.length > 0;
      if (list.length) { box.getBoundingSphere(mesh.geometry.boundingSphere); mesh.geometry.boundingSphere.radius += 4; }
      for (const a of [place, turn, tone, cast.instanceMatrix]) a.needsUpdate = true;
    }
    this.prop();
    const lights = [...this.parts.values()].filter((p) => (p[0] === 'lykt' && !p.open) || p[0] === 'krystall' || PART[p[0]].light).map((p) => {
      const [x, y, z] = p.pose.at;
      const { light } = PART[p[0]];
      if (light) return { at: [x, y + light.high, z], tint: light.tint, reach: 7 };
      const lamp = p[0] === 'lykt';
      const out = lamp ? 0.3 : 0;
      return { at: [x + Math.cos(p.pose.turn) * out, y + (lamp ? 0.98 : 0.6), z - Math.sin(p.pose.turn) * out], tint: lamp ? [2.3, 1.25, 0.5] : [0.3, 1.5, 1.8], reach: 7 };
    });
    const alike = lights.length === this.lights.length && lights.every((l, i) => l.at.every((v, n) => v === this.lights[i].at[n]));
    this.lights = lights;
    if (!alike) this.chapter.relamp();
    const swings = [...this.parts.values()].filter((p) => p[0] === 'huske' || p[0] === 'lian').map((p) => ({ x: p.pose.at[0], y: p.pose.at[1] + (p[0] === 'lian' ? 4.6 : 3.46), z: p.pose.at[2], ...(p[0] === 'lian' ? { long: 3.75, wide: 0.9 } : { long: 2.6, wide: 0.5 }), way: p[4] % 2 ? [1, 0] : [0, 1], phase: p[1] })).concat(this.zips());
    const same = JSON.stringify(swings) === JSON.stringify(this.swings);
    this.swings = swings;
    if (!same) this.chapter.hang(swings);
    this.changed?.();
    this.redraw = this.time + 0.35;
    if (!save || !this.kept) return;
    if (!asked) { asked = true; navigator.storage?.persist?.().catch(() => {}); } // be nettleseren om å ikke rydde det bort når den mangler plass
    try { localStorage.setItem(STORE, JSON.stringify(this.dump())); } catch { /* da er basen borte neste gang, men du kan bygge videre nå */ }
  }

  // Taubanene: hver av dem går til den nærmeste som står like høyt eller lavere. Er det ingen, henger håndtaket bare der.
  zips() {
    const all = [...this.parts.values()].filter((p) => p[0] === 'taubane');
    const { place, turn, tone } = this.cables.geometry.attributes;
    const spin = new THREE.Quaternion();
    let n = 0;
    const out = all.map((p) => {
      const [x, y, z] = p.pose.at;
      const far = ({ pose: { at } }) => Math.hypot(at[0] - x, at[2] - z);
      const [to] = all.filter((o) => o !== p && o.pose.at[1] < y + 0.1 && far(o) > 3 && far(o) < FAR_ZIP).sort((a, b) => far(a) - far(b));
      p.to = to ?? null;
      const rope = { x, y: y + ZIP - 0.06, z, long: 1.9, phase: p[2] };
      if (!to) return rope;
      const [a, b] = [new THREE.Vector3(x, y + ZIP, z), new THREE.Vector3(to.pose.at[0], to.pose.at[1] + ZIP, to.pose.at[2])];
      const way = b.clone().sub(a);
      const long = way.length();
      spin.setFromUnitVectors(up, way.divideScalar(long));
      if (n < place.count) {
        place.setXYZW(n, a.x, a.y, a.z, long);
        turn.setXYZW(n, spin.x, spin.y, spin.z, spin.w);
        tone.setX(n++, 1);
      }
      return { ...rope, rail: [b.x, b.y - 0.06, b.z] };
    });
    this.cables.geometry.instanceCount = n;
    this.cables.visible = n > 0;
    for (const a of [place, turn, tone]) a.needsUpdate = true;
    return out;
  }

  // Skadde deler blir mørkere.
  toneOf(p) { return (0.88 + 0.24 * wob(p[1] * 3 + p[2] * 7 + p[3])) * (1 - 0.62 * p.hurt); }

  // Stolper under gulv og vegger der det er bakke rett under.
  prop() {
    const { place, turn, tone } = this.posts.geometry.attributes;
    const done = new Set();
    let n = 0;
    const post = (i, j, k, y) => {
      const key = slot(CORNER, i, j, k);
      if (done.has(key) || n >= 600 || this.parts.has(slot(CORNER, i, j, k - TALL))) return;
      done.add(key);
      const [x, z] = [i * T, j * T];
      const h = this.land(x, z, y + 0.05);
      if (h === Infinity || y - h < 0.06 || y - h > (h < 0 ? 4.5 : LONG_LEG + 0.6) || this.stem(x, z, y, 0)) return;
      place.setXYZW(n, x, h - 0.3, z, y - 0.06 - h + 0.3);
      turn.setXYZW(n, 0, 0, 0, 1);
      tone.setX(n++, 0.9 + 0.2 * wob(i + j * 3));
    };
    for (const p of this.parts.values()) {
      const [kind, i, j, k, d] = p;
      if (p.foot < SAFE && !p.fast) continue;
      const { at } = PART[kind];
      const y = p.pose.at[1];
      if (at === 'gulv') for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) post(i + a, j + b, k, y);
      else if (at === 'hjorne') post(i, j, k, y);
      else if (at === 'kant' && kind !== 'stige') { post(i, j, k, y); post(i + (d ? 0 : 1), j + (d ? 1 : 0), k, y); }
    }
    this.posts.geometry.instanceCount = n;
    this.posts.visible = n > 0;
    for (const a of [place, turn, tone]) a.needsUpdate = true;
  }

  // --- Å finne plassen du sikter på ---

  // Hvor godt delen ville stått her. 0 betyr at den ikke kan stå her.
  fits(part) {
    if (!this.sound(part)) return 0;
    const [kind, i, j, k, d] = part;
    const { at } = PART[kind];
    const type = typeOf(kind, d);
    if (this.parts.has(slot(type, i, j, k))) return 0;
    // To like ting kan ikke stå halvveis inne i hverandre.
    if (at !== 'hjorne' && (this.parts.has(slot(type, i, j, k + 1)) || (k && this.parts.has(slot(type, i, j, k - 1))))) return 0;
    const [x, z] = [(i + (type === FLOOR || type === TILE || type === ACROSS ? 0.5 : 0)) * T, (j + (type === FLOOR || type === TILE || type === DOWN ? 0.5 : 0)) * T];
    const y = levelOf(k);
    if (this.clear.some(([a, b, r]) => Math.hypot(a - x, b - z) < r) && y < 6) return 0;
    const { head } = this.game;
    if (at === 'flis' && ['pigger', 'totem', 'benk', 'konge', 'banan', 'sopp', 'stubbe', 'tonne'].includes(kind) && Math.hypot(head.x - x, head.z - z) < 0.8 && head.y > y && head.y < y + 2.4) return 0; // ikke oppå deg selv
    return Math.max(0, this.held(part));
  }

  // Midten av plassen, der siktet måles.
  middle(part) {
    const { at: [x, y, z] } = part.pose ?? this.pose(part);
    return [x, y + { gulv: 0, hjorne: 1, kant: part[0] === 'rekkverk' ? 0.3 : 0.9, flis: 0.35 }[PART[part[0]].at], z];
  }

  // På skjerm: stedet midt i bildet, der blikket treffer noe du har bygget eller bakken.
  looked(from, way) {
    const hit = this.crossed(from, way, REACH);
    let far = Math.max(NIGH, hit ? hit.far - 0.2 : LOOKS);
    for (let d = NIGH; d < far; d += 0.15) if (from.y + way.y * d < this.bane.groundAt(from.x + way.x * d, from.z + way.z * d)) { far = d; break; }
    return from.clone().addScaledVector(way, far);
  }

  // Den ledige plassen som er nærmest det du peker på.
  aimed(from, way) {
    const { kind, at } = PARTS[this.chosen];
    // Trapper og tak stiger bort fra deg, og X snur dem videre.
    // En sklie går den andre veien, ned og bort fra deg.
    const facing = ((Math.abs(way.x) > Math.abs(way.z) ? (way.x > 0 ? 1 : 3) : way.z > 0 ? 2 : 0) + this.twist + (kind === 'sklie' || kind === 'renne' ? 2 : 0)) % 4;
    const [ci, cj, r] = [Math.floor(from.x / T), Math.floor(from.z / T), Math.ceil(REACH / T)];
    const high = { gulv: 0, hjorne: 1, kant: kind === 'rekkverk' ? 0.3 : 0.9, flis: 0.35 }[at];
    const [k0, k1] = [Math.max(0, Math.floor(from.y - 1 - REACH)), Math.min(LEVELS - 1, Math.ceil(from.y - 1 + REACH))];
    const list = [];
    const goal = this.game.inVR ? null : this.looked(from, way);
    const [close, joined] = goal ? [0.5, 0.45] : [0.09, 0.09];
    for (let k = k0; k <= k1; k++) for (let j = cj - r; j <= cj + r + 1; j++) for (let i = ci - r; i <= ci + r + 1; i++) for (const d of at === 'kant' ? [0, 1] : [at === 'hjorne' || likeOf(kind) === 'gulv' ? 0 : facing]) {
      const half = at === 'gulv' || at === 'flis';
      const [dx, dy, dz] = [(i + (half || (at === 'kant' && !d) ? 0.5 : 0)) * T - from.x, levelOf(k) + high - from.y, (j + (half || (at === 'kant' && d) ? 0.5 : 0)) * T - from.z];
      const far = Math.hypot(dx, dy, dz);
      if (goal) {
        const off = Math.hypot(from.x + dx - goal.x, from.y + dy - goal.y, from.z + dz - goal.z);
        if (off < 2.6 && far > 0.5) list.push([off, [kind, i, j, k, d]]);
        continue;
      }
      if (far > REACH || far < 0.5) continue;
      const along = (dx * way.x + dy * way.y + dz * way.z) / far;
      if (along < 0.86) continue;
      // Avstanden fra siktelinjen teller mest. Er to plasser like gode, vinner den nærmeste.
      list.push([Math.acos(Math.min(1, along)) * (1 + 0.12 * far) + 0.022 * far, [kind, i, j, k, d]]);
    }
    list.sort((a, b) => a[0] - b[0]);
    // Det som henger sammen med noe du har bygget, vinner over det som står alene, når de er omtrent like nære.
    let best = null;
    for (const [score, part] of list.slice(0, 60)) {
      if (best && score > best.score + close) break;
      const power = this.fits(part);
      if (!power) continue;
      const near = this.touches(part) ? joined : 0;
      if (!best || score - near < best.score - best.near) best = { part: Object.assign(part, { power }), score, near };
    }
    return best?.part ?? null;
  }

  touches(part) { let any = false; this.bearers(part, (key) => { any ||= this.parts.has(key); }); return any; }

  // Delen strålen går gjennom først, som { p, far }.
  crossed(from, way, reach) {
    const ray = new THREE.Ray(from.clone(), way.clone().normalize());
    const box = new THREE.Box3();
    const hit = new THREE.Vector3();
    let best = null;
    for (const p of this.parts.values()) {
      const [x, y, z] = p.pose.at;
      if (Math.hypot(x - from.x, z - from.z) > reach + 2) continue;
      const { at, box: [wide, lo, hi] } = PART[p[0]];
      const [wx, wz] = at === 'kant' ? (p[4] ? [0.14, wide] : [wide, 0.14]) : [wide, wide];
      box.min.set(x - wx, y + lo, z - wz);
      box.max.set(x + wx, y + hi, z + wz);
      if (!ray.intersectBox(box, hit)) continue;
      const far = hit.distanceTo(from) + (box.containsPoint(from) ? 3 : 0);
      if (far < reach && far < (best?.far ?? Infinity)) best = { p, far };
    }
    return best;
  }

  // Delen du peker på.
  struck(from, way, reach = REACH) {
    let best = this.crossed(from, way, reach);
    if (best) return best.p;
    // Traff den ingen, tas den som er nærmest siktet.
    for (const p of this.parts.values()) {
      const [dx, dy, dz] = this.middle(p).map((v, i) => v - from.getComponent(i));
      const far = Math.hypot(dx, dy, dz);
      const off = Math.acos(Math.min(1, (dx * way.x + dy * way.y + dz * way.z) / far));
      if (far < reach && off < 0.22 && off < (best?.far ?? Infinity)) best = { p, far: off };
    }
    return best?.p ?? null;
  }

  // --- Skyggen av det du skal sette ned ---

  phantom() {
    const g = new THREE.Group();
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uTint: { value: new THREE.Vector3(0.25, 0.9, 0.35) }, uDim: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN, vV; varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * normal; vV = cameraPosition - w.xyz; vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec3 uTint; uniform float uTime, uDim; varying vec3 vN, vV; varying float vY; void main() { float rim = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uTint * uDim * (0.13 + 0.6 * rim * rim + 0.08 * sin(vY * 9.0 - uTime * 3.0)), 1.0); }',
    });
    const mesh = new THREE.Mesh(this.kinds.gulv.base, material);
    mesh.renderOrder = 15;
    g.add(mesh);
    g.visible = false;
    this.group.add(g);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.006, 1, 6).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: '#8dffa0', transparent: true, opacity: 0.55, depthWrite: false }));
    this.beam.renderOrder = 15;
    this.beam.visible = false;
    this.group.add(this.beam);
    return Object.assign(g, { mesh, material });
  }

  drawBoard() { this.board.draw(this.chosen, (n) => this.open(n), this.stuff.stock, (n) => this.has(n)); }

  // Deler fra en pakke er bare på tavla når du eier pakken. Det andre har bygget, tegnes uansett.
  has(n) { return !PARTS[n].pack || owns(`${PARTS[n].pack}deler`); }

  open(n) { return (PARTS[n].need ?? 0) <= this.bananas.size; }

  choose(n) {
    if (n === this.chosen) return;
    this.chosen = n;
    this.twist = 0;
    this.spot = null;
    this.drawBoard();
    this.game.sound?.once('knapp');
    this.game.shudder?.(0.3, 25, 'R');
  }

  // Fanen på tavla. Du får igjen den delen du hadde sist der.
  turnTo(tab) {
    if (PARTS[this.chosen].tab === tab) return;
    this.recent[PARTS[this.chosen].tab] = this.chosen;
    this.choose(this.recent[tab] ?? PARTS.findIndex((p, n) => p.tab === tab && this.has(n)));
  }

  step(by) {
    let n = this.chosen;
    do n = (n + by + PARTS.length) % PARTS.length; while (!this.has(n));
    this.choose(n);
  }

  // Opp og ned på styrekrysset: samme plass i raden over eller under, slik delene ligger på tavla.
  row(by) {
    const list = this.board.shown ?? [], at = list.indexOf(this.chosen), next = list[at + by * COLS];
    if (next !== undefined) this.choose(next); else if (at >= 0 && by > 0 && at < list.length - 1 && Math.floor(at / COLS) < Math.floor((list.length - 1) / COLS)) this.choose(list.at(-1));
  }

  // Neste fane på tavla.
  nextTab() {
    const tabs = this.board.tabs.map((t) => t.key);
    this.turnTo(tabs[(tabs.indexOf(PARTS[this.chosen].tab) + 1) % tabs.length]);
  }

  spin() {
    this.twist = (this.twist + 1) % 4;
    this.spot = null;
    this.wait = 0;
    this.game.sound?.once('knapp');
  }

  // --- Knappene ---

  toggle(on = !this.on) {
    if (on === this.on) return;
    this.on = on;
    this.board.mesh.visible = on;
    if (!this.game.inVR) inFront(this.board.mesh, this.game); // ellers skjuler bladene du står i, boka
    this.ghost.material.depthTest = this.game.inVR; // og skissen
    this.ghost.visible = this.beam.visible = false;
    if (on) {
      this.drawBoard();
      if (!this.taught) { this.taught = true; this.game.say(this.game.inVR ? 'Touch a part to pick it.\nRight trigger: place. Left: remove.' : 'Scroll to pick a part.\nTab: next page. Click: place.', 6); }
    }
    this.game.sound?.once('knapp');
  }

  // held er sant når knappen har vært inne siden forrige del.
  place(held = false) {
    if (!this.on) return false;
    const { game, spot } = this;
    const { need, cost, paint } = PARTS[this.chosen];
    if (held && !paint) return true;
    if (!this.open(this.chosen)) { if (!held) game.say(`Find ${need} golden coconuts first!`, 2.5); return true; }
    if (this.parts.size >= MOST) { if (!held) game.say('Your base is full!', 2.5); return true; }
    if (!spot || !this.fits(spot) || this.may?.() === false) return true;
    if (!this.stuff.pay(cost)) { if (!held) { game.sound?.once('knapp'); game.shudder?.(0.2, 60, 'R'); this.short = this.time + 0.5; this.stuff.lacks(cost); } return true; }
    const part = spot.slice(0, 5);
    this.put(part, true);
    this.weigh();
    this.settle(true);
    this.onChange?.({ do: 'add', part: part.slice(0, 5) });
    this.since = 0;
    this.drawBoard();
    const [x, y, z] = this.middle(part);
    game.sound?.from('bygg-legg', [x, y, z], { level: 0.9, rate: 0.95 + 0.1 * Math.random(), reach: 4 });
    game.shudder?.(0.6, 60, 'R');
    game.world.puffs?.ring(x, y - 0.2, z, 0.9, { many: 7, size: 0.5, seconds: 0.9, up: 0.3 });
    this.chapter.built?.(part, Boolean(need));
    if (spot.power < 35 && !this.warned) { this.warned = true; game.say('Red is weak!\nUse poles, walls or a tree.', 4.5); }
    this.spot = null;
    this.wait = 0;
    return true;
  }

  remove() {
    if (!this.on) return false;
    const { game } = this;
    const [from, way] = this.sight();
    const part = from && this.struck(from, way);
    if (!part || this.may?.(part) === false) return true;
    const [x, y, z] = this.middle(part);
    this.drop(part);
    this.stuff.give(PART[part[0]].cost);
    this.collapse();
    this.settle(true);
    this.onChange?.({ do: 'drop', id: slotOf(part) });
    this.drawBoard();
    game.sound?.from('knirk', [x, y, z], { level: 0.7, rate: 1.4, reach: 4 });
    game.shudder?.(0.4, 40, game.inVR ? 'L' : undefined);
    game.world.puffs?.ring(x, y, z, 0.6, { many: 5, size: 0.4, seconds: 0.7, up: 0.2 });
    this.wait = 0;
    return true;
  }

  // Noen slår på en del. Tåler den ikke mer, er den borte, og det den bar, raser.
  strike(part, much) {
    if (this.parts.get(slotOf(part)) !== part) return false;
    part.hurt += much / PART[part[0]].tough;
    part.shaken = this.time;
    this.onChange?.({ do: 'hurt', id: slotOf(part), hurt: Math.min(1, part.hurt) });
    if (part.hurt < 1) { this.retone(part); return false; }
    this.wreck(part);
    return true;
  }

  // Den tålte ikke mer.
  wreck(part, refunded = true) {
    part.lost = true;
    part.hurt = 1;
    this.drop(part);
    this.falling.push(Object.assign(part, { fell: this.time, low: Math.max(0, this.land(part.pose.at[0], part.pose.at[2], part.pose.at[1])) }));
    this.collapse(refunded);
    this.settle(true);
    if (this.on) this.drawBoard();
  }

  retone(part) {
    const { mesh, list } = this.kinds[part[0]];
    const n = list.indexOf(part);
    if (n < 0) return;
    mesh.geometry.attributes.tone.setX(n, this.toneOf(part));
    mesh.geometry.attributes.tone.needsUpdate = true;
  }

  // Et slag med klubba på noe som er skadet, gjør det helt igjen.
  mend(part) {
    if (!part.hurt) return false;
    part.hurt = 0;
    part.shaken = this.time;
    this.retone(part);
    this.onChange?.({ do: 'hurt', id: slotOf(part), hurt: 0 });
    const [x, y, z] = this.middle(part);
    this.game.sound?.from('bygg-legg', [x, y, z], { level: 0.7, rate: 1.12, reach: 4 });
    this.game.world.puffs?.ring(x, y, z, 0.5, { many: 5, size: 0.35, seconds: 0.7, up: 0.3 });
    return true;
  }

  // --- Når noen andre bygger på det samme ---
  // onChange(endring) kalles når noe blir endret her: { do: 'add', part }, { do: 'drop', id }, { do: 'hurt', id, hurt } eller { do: 'use', id, open }.
  // may(del) svarer om man får sette opp, eller ta ned den delen. byggnett.js bruker dette.
  // id er tallet for plassen. Det som raser fordi det mistet støtten, regner alle ut selv.

  idOf(part) { return slotOf(part); }

  // Gjør den samme endringen her. Ingen lyd, ingen betaling, og onChange kalles ikke. Svarer false hvis den ikke lot seg gjøre.
  apply(change) {
    if (change?.do === 'add') {
      if (!Array.isArray(change.part) || change.part.length !== 5 || !this.sound(change.part) || !this.put([...change.part], true)) return false;
      this.weigh();
      this.settle(true);
      return true;
    }
    const part = this.parts.get(change?.id);
    if (!part) return false;
    if (change.do === 'drop') {
      this.drop(part);
      this.collapse(false);
      this.settle(true);
    } else if (change.do === 'hurt' && change.hurt >= 0) {
      part.hurt = Math.min(1, change.hurt);
      part.shaken = this.time;
      if (part.hurt < 1) this.retone(part); else this.wreck(part, false);
    } else if (change.do === 'use') this.turn(part, Boolean(change.open), true);
    else return false;
    return true;
  }

  // Hele byggverket, slik det kan sendes og lagres.
  dump() { return { v: 2, parts: [...this.parts.values()].map((p) => p.slice(0, 5)) }; }

  // Den som ligger lagret på brillene, uansett hva som står her nå.
  saved() { return stored(); }

  load(data) {
    if (data?.v !== 2 || !Array.isArray(data.parts)) return false;
    this.rebuild(data.parts.filter((p) => Array.isArray(p) && p.length === 5 && this.sound(p)).slice(0, MOST));
    for (const [key, p] of this.parts) if (this.power.get(key) < WEAK) p.fast = true;
    this.weigh();
    return true;
  }

  // Åpner eller lukker en dør, eller slår en lykt av og på.
  turn(part, open, quiet = false) {
    if (Boolean(part.open) === open) return;
    this.body(part, true);
    part.open = open;
    this.body(part);
    if (part[0] === 'lykt') this.settle();
    if (!quiet) this.onChange?.({ do: 'use', id: slotOf(part), open });
  }

  // Den nærmeste delen som er skadet, som { x, z }.
  worn(from) {
    let best = null;
    for (const p of this.parts.values()) if (p.hurt) { const [x, , z] = p.pose.at; const far = Math.hypot(x - from.x, z - from.z); if (!best || far < best.far) best = { x, z, far }; }
    return best;
  }

  // Står det noe på dette gulvet?
  topped([, i, j, k]) { return this.parts.has(slot(TILE, i, j, k)); }

  // Er det bygget noe over dette stedet, nede ved bakken?
  covers(x, z) {
    const [i, j] = [Math.floor(x / T), Math.floor(z / T)];
    for (const p of this.parts.values()) if (Math.abs(p[1] - i) < 2 && Math.abs(p[2] - j) < 2 && p[3] < 4) return true;
    return false;
  }

  // Der du sikter fra, og veien du sikter.
  sight() {
    const { game } = this;
    if (!game.inVR) return [game.head.clone(), game.forward.clone()];
    const hand = game.hands().R;
    return hand ? [hand.position, hand.direction] : [null, null];
  }

  // held: høyre avtrekker er inne. Da settes delene ned på rad mens du flytter hånden.
  update(delta, hands, camera, held = false) {
    this.time += delta;
    this.since += delta;
    const { game } = this;
    this.grow();
    this.tumble();
    if (this.redraw && this.time > this.redraw) { this.redraw = 0; this.bane.reshade(); }
    if (!this.on) return;
    if (game.trip) { this.toggle(false); return; }
    this.board.hold(game, camera, hands.L);
    const pick = game.inVR && hands.L && hands.R ? this.board.touched(hands.R) : null;
    this.touching = pick !== null;
    if (typeof pick === 'string') this.turnTo(pick);
    else if (pick >= 0 && pick !== null) this.choose(pick);
    const [from, way] = this.sight();
    this.wait -= delta;
    if (this.wait < 0 && from) { this.wait = 0.08; this.spot = this.aimed(from, way); }
    if (held && this.since > PACE && this.spot && !this.touching) this.place(true);
    const { ghost, beam, spot } = this;
    ghost.visible = Boolean(spot && from);
    beam.visible = game.inVR && Boolean(from) && !this.touching;
    if (beam.visible) {
      const to = spot ? new THREE.Vector3(...this.middle(spot)) : from.clone().addScaledVector(way, 4);
      const line = to.sub(from);
      beam.position.copy(from);
      beam.scale.set(1, line.length(), 1);
      beam.quaternion.setFromUnitVectors(up, line.normalize());
    }
    if (!ghost.visible) return;
    const pose = this.pose(spot);
    ghost.mesh.geometry = this.kinds[spot[0]].base;
    ghost.position.set(...pose.at);
    ghost.rotation.y = pose.turn;
    const { uTime, uTint, uDim } = ghost.material.uniforms;
    uTime.value = this.time;
    const can = this.open(this.chosen) && this.stuff.has(PARTS[this.chosen].cost);
    tintOf(spot.power, uTint.value);
    // Har du ikke nok, er den bare et svakt omriss.
    uDim.value = can ? 1 : this.short > this.time ? 0.75 + 0.25 * Math.sin(this.time * 18) : 0.3;
    if (!can) uTint.value.set(0.9, 0.3, 0.15);
  }

  // Nye deler spretter på plass, og de som får seg et slag, rister.
  grow() {
    for (const { mesh, list } of Object.values(this.kinds)) list.forEach((p, n) => {
      const { place } = mesh.geometry.attributes;
      if (p.shaken !== undefined) {
        const t = (this.time - p.shaken) / 0.35;
        const off = t < 1 ? 0.05 * (1 - t) * Math.sin(t * 26) : 0;
        place.setX(n, p.pose.at[0] + off);
        place.setZ(n, p.pose.at[2] + off * 0.7);
        place.needsUpdate = true;
        if (t >= 1) p.shaken = undefined;
      }
      if (p.born < 0) return;
      const t = Math.min(1, (this.time - p.born) / RISE);
      place.setW(n, t < 1 ? 0.55 + 0.45 * t + 0.18 * Math.sin(Math.PI * t) : 1);
      place.needsUpdate = true;
      if (t === 1) p.born = -9;
    });
  }

  // Det som raser, faller og tipper til det treffer bakken.
  tumble() {
    if (!this.falling.length) return;
    const spin = new THREE.Quaternion();
    const tip = new THREE.Quaternion();
    let done = false;
    for (const p of this.falling) {
      const { mesh, list } = this.kinds[p[0]];
      const n = list.indexOf(p);
      const t = this.time - p.fell;
      if (t < 0 || n < 0) continue;
      const [x, y, z] = p.pose.at;
      const h = y - 5.5 * t * t;
      const lean = Math.min(1.3, 1.6 * t);
      tip.setFromAxisAngle(up.clone().set(Math.sin(p[1] * 5 + p[2]), 0, Math.cos(p[1] * 5 + p[2])), lean);
      spin.setFromAxisAngle(up, p.pose.turn).premultiply(tip);
      const { place, turn } = mesh.geometry.attributes;
      place.setXYZW(n, x, h, z, 1);
      turn.setXYZW(n, spin.x, spin.y, spin.z, spin.w);
      place.needsUpdate = turn.needsUpdate = true;
      if (h > p.low + 0.1 && t < 3) continue;
      p.over = done = true;
      this.game.world.puffs?.ring(x, p.low + 0.15, z, 0.8, { many: 5, size: 0.55, seconds: 0.9, up: 0.3 });
      if (Math.random() < 0.5) this.game.sound?.from('kokos', [x, p.low, z], { level: 0.7, rate: 0.5 + 0.2 * Math.random(), reach: 6 });
    }
    if (!done) return;
    this.falling = this.falling.filter((p) => !p.over);
    this.settle();
  }

  dispose() {
    if (this.wheel) removeEventListener('wheel', this.wheel);
    this.board.dispose();
    this.group.removeFromParent();
  }
}
