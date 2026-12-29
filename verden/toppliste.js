// De beste rundene i hver modus, og tavla i lobbyen som viser hvem som leder.
// Listene ligger bare på enheten. Hver runde har nøkkelen til den som spilte, se navn.js, og ansiktet til apen som ble brukt.
import * as THREE from 'three';
import { APES, homeApe } from '../monstre/valgt.js';
import { PLACES } from './lagret.js';
import { BOSSES, CATCH, DEEPER, DUEL_NAME, ORDER } from './lett.js';
import { clock, recordOf } from './moduser.js';
import { ask, playing } from './navn.js';
import { begins, earnedLevel } from './nivaa.js';
import { round as reward } from './oppgaver.js';
import { isYou, nameOf } from './samlet.js';
import { ICE, framed, glass, glowing, halo, slot } from './lysramme.js';
import { ON, write } from './teknikk.js';
import { counts } from './valg.js';

const STORE = 'chimps.toppliste';
const KEEP = 5;

const most = (...keys) => (a, b) => keys.reduce((sum, k) => sum || (b[k] ?? 0) - (a[k] ?? 0), 0);
const tenths = (s) => `${clock(s)}.${Math.floor((s * 10) % 10)}`; // i hinderløypa er det små forskjeller
const inRow = ({ wins }) => (wins ? `${wins} ${wins === 1 ? 'win' : 'wins'}` : '');

// Rundene fra før klokka kom, har ingen poeng. De får det de ville fått for etasjene og tiden, så ingen mister plassen sin.
const lasted = (r) => r.score ?? DEEPER.points.floor * ((r.floor ?? 1) - 1) + Math.round(Math.min(r.time ?? 0, DEEPER.time * (r.floor ?? 1)));

// Rundene fra da Be the monster og Hide and seek var to moduser. De får det de ville fått nå, men aldri mer enn en god omgang, så de kan slås.
const { take, safe, second } = CATCH.points;
const caught = (r) => r.score ?? Math.min(220, Math.round(r.night ? safe * r.night + second * (r.time ?? 0) : take * (r.caught ?? 0)));

// joins er en liste fra før som er slått sammen med denne. Den blir liggende som den er.
// order sier hvilken av to runder som er best, og text er det som står på tavla: det viktigste, og litt til.
export const LISTS = {
  gladiator: { name: 'Gladiator', order: (a, b) => most('wave', 'felled')(a, b) || a.time - b.time, text: (r) => [`Wave ${r.wave}`, clock(r.time)], good: (r) => r.wave > 1 || r.felled > 0 },
  bossjakt: { name: 'Boss rush', record: 'bossjakt15', order: (a, b) => b.beaten - a.beaten || (a.time ?? 9e9) - (b.time ?? 9e9), text: (r) => (r.beaten >= BOSSES.order.length && r.time ? [clock(r.time), 'all beaten'] : [`${r.beaten} ${r.beaten === 1 ? 'boss' : 'bosses'}`, r.time ? clock(r.time) : '']), good: (r) => r.beaten > 0 },
  duell: { name: DUEL_NAME, order: (a, b) => most('score')(a, b) || (a.bonked ?? 99) - (b.bonked ?? 99), text: (r) => [`${r.score} ${r.score === 1 ? 'point' : 'points'}`, ''], good: (r) => r.score > 0 },
  overlev: { name: 'Build to survive', order: most('night', 'nuts', 'felled'), text: (r) => [`${r.night} ${r.night === 1 ? 'wave' : 'waves'}`, r.nuts ? `${r.nuts} nuts` : `${r.felled} beaten`], good: (r) => r.night > 0 || r.felled > 0 },
  kokos: { name: 'Coconut throw', order: most('score'), text: (r) => [`${r.score}`, r.hits ? `${r.hits} hits` : ''], good: (r) => r.score > 0 },
  mester: { name: 'Championship', order: most('score'), text: (r) => [`${r.score}`, r.hits ? `${r.hits} hits` : ''], good: (r) => r.score > 0 },
  tennis: { name: 'Treetop Tennis', order: most('score', 'wins'), text: (r) => [`${r.score}`, inRow(r)], good: (r) => r.score > 0 },
  brawl: { name: 'Alley Apes', order: most('score', 'wins'), text: (r) => [`${r.score}`, inRow(r)], good: (r) => r.score > 0 },
  frukt: { name: 'Hungry Bo', order: most('score'), text: (r) => [`${r.score}`, r.stage ? `level ${r.stage}` : ''], good: (r) => r.score > 0 },
  klatre: { name: 'Kiki Up', order: most('score'), text: (r) => [`${r.score}`, ''], good: (r) => r.score > 0 },
  ting: { name: 'Be a statue', order: most('score'), text: (r) => [`${r.score}`, ''], good: (r) => r.score > 0 },
  monsteret: { name: 'Be the monster', joins: 'gjemsel', order: (a, b) => caught(b) - caught(a) || (b.caught ?? 0) - (a.caught ?? 0), text: (r) => [`${caught(r)}`, r.night ? `night ${r.night}` : `${r.caught ?? 0} caught`], good: (r) => caught(r) > 0 },
  romning: { name: 'Escape', order: most('score'), text: (r) => [`${r.score}`, r.out ? `got out ${r.out}x` : ''], good: (r) => r.score > 0 },
  uendelig: { name: 'Endless halls', order: (a, b) => lasted(b) - lasted(a) || b.floor - a.floor, text: (r) => [`${lasted(r)}`, `floor ${r.floor}`], good: (r) => r.floor > 1 || r.score > 0 },
  loype: { name: 'Vine Dash', order: (a, b) => a.time - b.time, text: (r) => [tenths(r.time), ''], good: (r) => r.time > 0 },
  loype2: { name: 'Sky Dash', order: (a, b) => a.time - b.time, text: (r) => [tenths(r.time), ''], good: (r) => r.time > 0 },
  ettliv: { name: 'One life', order: (a, b) => (a.time ?? 9e9) - (b.time ?? 9e9) || (b.place ?? 0) - (a.place ?? 0), text: (r) => (r.time ? [clock(r.time), 'home'] : [PLACES[ORDER[r.place]] ?? '', '']), good: (r) => r.time > 0 || r.place > 0 },
};

let latest = null; // runden du spilte sist, så den lyser på tavla

function read() {
  try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; }
}

export function topOf(key) {
  const { order, good, record = key, joins } = LISTS[key];
  const all = read();
  // Finnes det ingen liste ennå, begynner den med rekorden fra før.
  const from = (name, best) => (Array.isArray(all[name]) ? all[name].filter((r) => r && typeof r === 'object') : [recordOf(best)]);
  const rows = from(key, record);
  if (joins) {
    const had = new Set(rows.map((r) => JSON.stringify(r)));
    rows.push(...from(joins, joins).filter((r) => !had.has(JSON.stringify(r))));
  }
  return rows.filter(good).sort(order).slice(0, KEEP);
}

function keep(key, rows) {
  try { localStorage.setItem(STORE, JSON.stringify({ ...read(), [key]: rows })); } catch { /* da huskes den ikke */ }
}

// Kalles når modusen åpnes, så en rekord som settes underveis ikke blir med to ganger.
export const openList = (key) => keep(key, topOf(key));

// Runder som kommer fra andre briller når noen logger inn, se flytting.js.
export function joinList(key, rows) {
  if (!Object.hasOwn(LISTS, key)) return;
  const { order, good } = LISTS[key];
  const here = topOf(key);
  const twin = (r) => here.some((h) => h.at === r.at && order(h, r) === 0);
  keep(key, [...here, ...rows.filter((r) => good(r) && !twin(r))].sort(order).slice(0, KEEP));
}

// Den som leder nå, eller null: hvem, og hva det er å slå.
export function leaderOf(key) {
  const [first] = topOf(key);
  return first ? { who: nameOf(first.who), ape: first.ape, text: LISTS[key].text(first)[0] } : null;
}

// Hvor mange av spillene hver av dem leder i.
export function crowns() {
  const out = new Map();
  for (const key of Object.keys(LISTS)) { const who = topOf(key)[0]?.who; if (who) out.set(who, (out.get(who) ?? 0) + 1); }
  return out;
}

// Leder den som spilte sist, i minst ett spill? Da har apen krone på.
export const leads = () => crowns().has(playing());

// Poengene for en runde som ikke kan stå på lista.
export const unlisted = (key, round) => reward(key, { ...round, level: earnedLevel() }, false, true);

// Setter en runde inn i lista. Svarer med plassen, der 1 er best, eller 0 når den ikke kom med.
// Kom den med, føres den på den som spiller.
export function enter(key, round) {
  const { order, good } = LISTS[key];
  if (!good(round)) return 0;
  round = { ...round, level: earnedLevel() };
  if (!counts(key)) { reward(key, round, false, true); return 0; } // har du stilt om på tid eller liv ved portalen, får du poengene, men rundene kan ikke sammenlignes på lista
  begins();
  const [first] = topOf(key);
  reward(key, round, Boolean(first) && order(round, first) < 0);
  const row = { ...round, ape: homeApe(), at: Date.now() };
  const rows = [...topOf(key), row].sort(order).slice(0, KEEP);
  const place = rows.indexOf(row) + 1;
  if (!place) return 0;
  latest = { key, at: row.at };
  keep(key, rows);
  ask(place, (who) => keep(key, topOf(key).map((r) => (r.at === row.at ? { ...r, who } : r))));
  return place;
}

// Når runden du spilte sist ble satt inn i denne lista, så tavla ved portalen kan vise den.
export const latestRound = (key) => (latest?.key === key ? latest.at : null);

// --- Tavla i lobbyen ---

const [WIDE, HIGH, LOW] = [3.5, 2.2, 0.55]; // meter, før den blir gjort mindre
const SCALE = 0.62; // den deler endeveggen innerst i portalhallen med tavla til Build to survive, etter at soldekket fikk døra si der
const OUT = 0.17;        // så langt ut fra veggen den henger
const DOTS = 440;        // punkter per meter
const [W, H] = [Math.round(WIDE * DOTS), Math.round(HIGH * DOTS)];
const SIDE = 500;        // bredden på feltet med den som leder
const HEAD = 150;        // og høyden på overskriften
const EACH = 10;         // spill på hver side
const TURNS = [9, 7];    // sekunder den viser lederne, og de fem beste i ett spill
const SWEEP = 7;         // sekunder mellom hver gang lyset går over tavla
const GOLD = '#ffc94d';
const MEDALS = [GOLD, '#d5dde0', '#d58b52'];
const PALE = '#e8f7ff';
const FAINT = '#6fb3c6';

// En stripe som er lysest i midten og borte i kantene.
function fading() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 2, height: 64 });
  const pen = canvas.getContext('2d');
  const down = pen.createLinearGradient(0, 0, 0, 64);
  [[0, '#000'], [0.5, ICE], [1, '#000']].forEach(([k, c]) => down.addColorStop(k, c));
  pen.fillStyle = down;
  pen.fillRect(0, 0, 2, 64);
  return new THREE.CanvasTexture(canvas);
}

export class TopBoard {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(parent) {
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    this.mesh = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map, toneMapped: false }));
    face.position.z = OUT;
    // Et lys som glir nedover glasset, og skjæret på gulvet foran.
    this.sweep = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, 0.3), new THREE.MeshBasicMaterial({ map: fading(), transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.sweep.position.z = OUT + 0.004;
    const floor = halo(WIDE - 0.4, 0.1, ICE, 0.35, 1.3);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.015 - LOW - HIGH / 2, 0.35);
    this.mesh.add(framed(WIDE, HIGH, OUT, ICE), face, this.sweep, floor);
    this.mesh.scale.setScalar(SCALE);
    this.mesh.position.y = (LOW + HIGH / 2) * SCALE;
    parent.add(this.mesh);
    // Kommer du rett fra en runde, vises lista den står på først.
    Object.assign(this, { page: latest?.key ?? null, wait: latest ? 14 : TURNS[0], from: 0, clock: 0 });
    this.draw();
    // Ansiktene er de samme som på veggen der du velger ape.
    const faces = new Image();
    faces.onload = () => { if (!this.gone) { this.faces = faces; this.draw(); } };
    faces.src = new URL('../monstre/figurer/aper-2.webp', import.meta.url).href;
  }

  // Viser lederne og de fem beste etter tur.
  update(delta) {
    this.wait -= delta;
    this.clock = (this.clock + delta) % SWEEP;
    this.sweep.position.y = HIGH / 2 - 0.15 - Math.min(1, this.clock / 2.4) * (HIGH - 0.3);
    this.sweep.visible = this.clock < 2.4;
    if (this.wait <= 0) {
      if (this.page) { this.from = 0; this.turn(null, TURNS[0]); } else if (this.led > this.from + EACH) { this.from += EACH; this.turn(null, TURNS[0]); } else {
        const keys = Object.keys(LISTS).filter((k) => topOf(k).length);
        this.next = ((this.next ?? -1) + 1) % (keys.length || 1);
        this.turn(keys[this.next] ?? null, TURNS[1]);
      }
    } else if (this.seen !== this.stamp()) this.draw();
  }

  stamp() { try { return localStorage.getItem(STORE); } catch { return null; } }

  turn(page, seconds) {
    this.page = page;
    this.wait = seconds;
    this.draw();
  }

  // Ansiktet i en ring som lyser. x og y er midten, og r er størrelsen.
  face(ape, x, y, r, colour) {
    const { pen, faces } = this;
    const n = APES.indexOf(ape);
    glowing(pen, colour, r * 0.35, () => { pen.fillStyle = colour; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); });
    pen.save();
    pen.beginPath(); pen.arc(x, y, r * 0.92, 0, 7);
    pen.fillStyle = '#0d2431';
    pen.fill();
    pen.clip();
    if (faces && n >= 0) pen.drawImage(faces, (n % 4) * 256, Math.floor(n / 4) * 256, 256, 256, x - r, y - r, 2 * r, 2 * r);
    pen.restore();
  }

  // En krone, midt på x og y.
  star(x, y, wide, colour = GOLD) {
    const { pen } = this;
    const [w, h] = [wide / 2, wide * 0.36];
    glowing(pen, colour, wide * 0.25, () => {
      pen.fillStyle = colour;
      pen.beginPath();
      pen.moveTo(x - w, y + h);
      for (const [u, v] of [[-1, -0.7], [-0.5, 0.1], [0, -1], [0.5, 0.1], [1, -0.7], [1, 1]]) pen.lineTo(x + u * w, y + v * h);
      pen.closePath();
      pen.fill();
    });
  }

  text(words, x, y, size, colour, more) { glowing(this.pen, colour, size * 0.3, () => write(this.pen, words, x, y, size, colour, { weight: 800, ...more })); }

  draw() {
    const { pen } = this;
    this.seen = this.stamp();
    glass(pen, W, H);
    const [shine, middle] = [pen.createRadialGradient(SIDE / 2, 400, 20, SIDE / 2, 400, 460), '255, 201, 77'];
    shine.addColorStop(0, `rgba(${middle}, 0.3)`);
    shine.addColorStop(1, `rgba(${middle}, 0)`);
    pen.fillStyle = shine;
    pen.fillRect(0, 0, W, H);
    if (this.page && LISTS[this.page]) this.five(this.page); else this.leaders();
    this.map.needsUpdate = true;
  }

  header(title, side) {
    const { pen } = this;
    this.text(title, 44, 82, 104, GOLD, { room: 1000 });
    this.text(side, W - 44, 88, 42, ICE, { align: 'right', room: W - 1100 });
    glowing(pen, ICE, 14, () => { pen.fillStyle = ICE; pen.fillRect(44, HEAD, W - 88, 4); });
  }

  // Den som leder, stort til venstre.
  hero(row, big, small) {
    const x = SIDE / 2 + 10;
    if (!row) {
      this.star(x, 440, 250, '#3b6b7a');
      this.text('THE CROWN IS FREE', x, 640, 40, PALE, { align: 'center', room: SIDE - 60 });
      this.text('GO AND TAKE IT!', x, 700, 40, GOLD, { align: 'center', room: SIDE - 60 });
      return;
    }
    this.star(x, 240, 150);
    this.face(row.ape, x, 480, 172, GOLD);
    this.text(nameOf(row.who).toUpperCase(), x, 714, 60, GOLD, { align: 'center', room: SIDE - 50 });
    this.text(big.toUpperCase(), x, 796, 78, PALE, { align: 'center', room: SIDE - 50 });
    if (small) this.text(small.toUpperCase(), x, 868, 38, ICE, { align: 'center', room: SIDE - 50 });
  }

  // Hvem som leder i hvert spill. De som har en leder, står først.
  leaders() {
    const { pen } = this;
    const best = [...crowns()].sort((a, b) => b[1] - a[1]);
    const keys = Object.keys(LISTS).filter((key) => key !== 'ettliv' || topOf(key).length); // One life finnes ikke lenger, men den som ledet der, står
    const all = keys.map((key) => ({ key, first: topOf(key)[0] }));
    const led = all.filter((g) => g.first);
    this.led = led.length;
    this.header('LEADERS', `${led.length} OF ${keys.length} CROWNS TAKEN`);
    const [king] = best;
    const shared = best.filter(([, n]) => n === king?.[1]).length > 1;
    this.hero(king && { who: king[0], ape: led.find((g) => g.first.who === king[0]).first.ape }, king && `${king[1]} CROWN${king[1] > 1 ? 'S' : ''}`, shared ? 'SHARES THE LEAD' : king && isYou(king[0]) ? 'THAT IS YOU!' : 'CAN YOU BEAT IT?');
    const [left, top, gap] = [SIDE + 24, HEAD + 30, 14];
    const [wide, tall] = [(W - 40 - left - gap) / 2, (H - 34 - top - gap * (EACH / 2 - 1)) / (EACH / 2)];
    [...led, ...all.filter((g) => !g.first)].slice(this.from, this.from + EACH).forEach(({ key, first }, i) => {
      const [x, y] = [left + (i % 2) * (wide + gap), top + Math.floor(i / 2) * (tall + gap)];
      const fresh = first?.at && latest?.at === first.at;
      const mine = first && isYou(first.who);
      slot(pen, x, y, wide, tall, fresh ? GOLD : mine ? ON : first ? ICE : '#2f6678', fresh || mine ? 0.34 : first ? 0.16 : 0.08);
      if (!first) {
        this.star(x + 72, y + tall / 2, 62, '#2f6678');
        write(pen, LISTS[key].name.toUpperCase(), x + 136, y + tall * 0.36, 38, FAINT, { weight: 800, room: wide - 156 });
        write(pen, 'BE THE FIRST!', x + 136, y + tall * 0.68, 30, FAINT, { weight: 700, room: wide - 156 });
        return;
      }
      this.face(first.ape, x + 72, y + tall / 2, 54, GOLD);
      write(pen, LISTS[key].name.toUpperCase(), x + 142, y + tall * 0.2, 28, ICE, { weight: 700, room: wide - 160 });
      this.text(nameOf(first.who).toUpperCase(), x + 142, y + tall * 0.49, 40, mine ? ON : PALE, { room: wide - 160 });
      this.text(LISTS[key].text(first)[0].toUpperCase(), x + 142, y + tall * 0.79, 38, GOLD, { room: wide - 160 });
    });
  }

  // De fem beste i ett spill. Den første står stort til venstre.
  five(key) {
    const { pen } = this;
    const list = LISTS[key];
    const rows = topOf(key);
    this.header(list.name.toUpperCase(), 'TOP FIVE');
    this.hero(rows[0], ...(rows[0] ? list.text(rows[0]) : []));
    const [left, top, gap] = [SIDE + 24, HEAD + 30, 16];
    const [wide, tall] = [W - 40 - left, (H - 34 - top - gap * (KEEP - 2)) / (KEEP - 1)];
    for (let i = 1; i < KEEP; i++) {
      const row = rows[i];
      const [y, mid] = [top + (i - 1) * (tall + gap), top + (i - 1) * (tall + gap) + tall / 2];
      const now = row?.at && row.at === latest?.at;
      const mine = row && isYou(row.who);
      const tint = MEDALS[i] ?? ICE;
      slot(pen, left, y, wide, tall, now ? GOLD : mine ? ON : row ? tint : '#2f6678', now || mine ? 0.34 : row ? 0.16 : 0.08);
      this.text(String(i + 1), left + 66, mid, 96, row ? tint : '#3b6b7a', { align: 'center' });
      if (!row) { write(pen, 'THIS PLACE IS FREE', left + 150, mid, 44, FAINT, { weight: 700 }); continue; }
      const [big, small] = list.text(row);
      this.face(row.ape, left + 206, mid, tall * 0.39, tint);
      this.text(nameOf(row.who).toUpperCase(), left + 304, small ? mid - 26 : mid, 56, mine ? ON : PALE, { room: wide - 620 });
      if (small) write(pen, small.toUpperCase(), left + 304, mid + 36, 36, ICE, { weight: 700, room: wide - 620 });
      this.text(big.toUpperCase(), W - 72, mid, 76, GOLD, { align: 'right', room: 270 });
    }
  }

  dispose() {
    this.gone = true;
    this.map.dispose();
    this.sweep.material.map.dispose();
  }
}
