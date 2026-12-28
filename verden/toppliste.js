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
import { DIM, ON, blank, write } from './teknikk.js';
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
  overlev: { name: 'Build to survive', order: most('night', 'felled'), text: (r) => [`${r.night} ${r.night === 1 ? 'wave' : 'waves'}`, `${r.felled} beaten`], good: (r) => r.night > 0 || r.felled > 0 },
  kokos: { name: 'Coconut throw', order: most('score'), text: (r) => [`${r.score}`, r.hits ? `${r.hits} hits` : ''], good: (r) => r.score > 0 },
  mester: { name: 'Championship', order: most('score'), text: (r) => [`${r.score}`, r.hits ? `${r.hits} hits` : ''], good: (r) => r.score > 0 },
  tennis: { name: 'Treetop Tennis', order: most('score', 'wins'), text: (r) => [`${r.score}`, inRow(r)], good: (r) => r.score > 0 },
  brawl: { name: 'Alley Apes', order: most('score', 'wins'), text: (r) => [`${r.score}`, inRow(r)], good: (r) => r.score > 0 },
  frukt: { name: 'Hungry Bo', order: most('score'), text: (r) => [`${r.score}`, r.stage ? `level ${r.stage}` : ''], good: (r) => r.score > 0 },
  klatre: { name: 'Kiki Up', order: most('score'), text: (r) => [`${r.score}`, ''], good: (r) => r.score > 0 },
  ting: { name: 'Be a thing', order: most('score'), text: (r) => [`${r.score}`, ''], good: (r) => r.score > 0 },
  monsteret: { name: 'Be the monster', joins: 'gjemsel', order: (a, b) => caught(b) - caught(a) || (b.caught ?? 0) - (a.caught ?? 0), text: (r) => [`${caught(r)}`, r.night ? `night ${r.night}` : `${r.caught ?? 0} caught`], good: (r) => caught(r) > 0 },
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

const [WIDE, HIGH, LOW] = [1.5, 2.045, 0.42]; // meter. Den henger innerst i portalhallen
const DOTS = 640;
const TALL = Math.round((DOTS * HIGH) / WIDE);
const TURNS = [9, 7];    // sekunder den viser lederne, og de fem beste i ett spill
const GOLD = '#ffc94d';
const MEDALS = [GOLD, '#d5dde0', '#d58b52'];
const YOURS = '#17452f';  // bak dine egne plasser

export class TopBoard {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(parent) {
    const canvas = Object.assign(document.createElement('canvas'), { width: DOTS, height: TALL });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.mesh = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map }));
    const back = new THREE.Mesh(new THREE.BoxGeometry(WIDE + 0.1, HIGH + 0.1, 0.05), new THREE.MeshBasicMaterial({ color: 0x6b5220 }));
    back.position.z = -0.03;
    this.mesh.add(back, face);
    this.mesh.position.set(0, LOW + HIGH / 2, 0.08);
    parent.add(this.mesh);
    // Kommer du rett fra en runde, vises lista den står på først.
    Object.assign(this, { page: latest?.key ?? null, wait: latest ? 14 : TURNS[0] });
    this.draw();
    // Ansiktene er de samme som på veggen der du velger ape.
    const faces = new Image();
    faces.onload = () => { if (!this.gone) { this.faces = faces; this.draw(); } };
    faces.src = new URL('../monstre/figurer/aper-2.webp', import.meta.url).href;
  }

  // Viser lederne og de fem beste etter tur.
  update(delta) {
    this.wait -= delta;
    if (this.wait <= 0) {
      if (this.page) this.turn(null, TURNS[0]);
      else {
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

  face(row, x, y, wide) {
    const n = APES.indexOf(row.ape);
    if (this.faces && n >= 0) this.pen.drawImage(this.faces, (n % 4) * 256, Math.floor(n / 4) * 256, 256, 256, x, y - wide / 2, wide, wide);
  }

  // En liten krone, midt på x og y.
  star(x, y, wide) {
    const { pen } = this;
    const [w, h] = [wide / 2, wide * 0.36];
    pen.fillStyle = GOLD;
    pen.beginPath();
    pen.moveTo(x - w, y + h);
    for (const [u, v] of [[-1, -0.7], [-0.5, 0.1], [0, -1], [0.5, 0.1], [1, -0.7], [1, 1]]) pen.lineTo(x + u * w, y + v * h);
    pen.closePath();
    pen.fill();
  }

  draw() {
    this.seen = this.stamp();
    blank(this.pen, DOTS, TALL, '255, 201, 77');
    if (this.page && LISTS[this.page]) this.five(this.page); else this.leaders();
    this.map.needsUpdate = true;
  }

  // Hvem som leder i hvert spill.
  leaders() {
    const { pen } = this;
    write(pen, 'LEADERS', DOTS / 2, 54, 76, GOLD, { align: 'center', weight: 800 });
    const best = [...crowns()].sort((a, b) => b[1] - a[1]);
    const king = best.length && (best.length < 2 || best[0][1] > best[1][1]) ? best[0] : null;
    write(pen, king ? `${nameOf(king[0]).toUpperCase()} HAS ${king[1]} CROWN${king[1] > 1 ? 'S' : ''}` : 'WHO WILL TAKE THE CROWN?', DOTS / 2, 110, 30, king ? ON : DIM, { align: 'center', weight: 700, room: DOTS - 40 });
    const keys = Object.keys(LISTS).filter((key) => key !== 'ettliv' || topOf(key).length); // One life finnes ikke lenger, men den som ledet der, står
    const row = Math.min(118, (TALL - 142) / keys.length);
    keys.forEach((key, i) => {
      const top = 138 + i * row;
      const [first] = topOf(key);
      const fresh = first?.at && latest?.at === first.at;
      if (fresh || (first && isYou(first.who))) { pen.fillStyle = fresh ? '#3a2c0c' : YOURS; pen.fillRect(14, top + 4, DOTS - 28, row - 6); }
      pen.fillStyle = DIM;
      pen.fillRect(28, top, DOTS - 56, 2);
      write(pen, LISTS[key].name.toUpperCase(), 34, top + row * 0.27, row * 0.25, '#58b486', { weight: 700 });
      const y = top + row * 0.68;
      if (!first) { write(pen, 'NOBODY YET', 34, y, row * 0.33, DIM, { weight: 700 }); return; }
      this.star(34 + row * 0.22, y, row * 0.42);
      this.face(first, 34 + row * 0.52, y, row * 0.56);
      write(pen, nameOf(first.who).toUpperCase(), 34 + row * 1.2, y + 2, row * 0.46, GOLD, { weight: 800, room: 330 });
      write(pen, LISTS[key].text(first)[0].toUpperCase(), DOTS - 32, y + 2, row * 0.42, ON, { align: 'right', weight: 700, room: 560 - row * 1.2 - 340 });
    });
  }

  // De fem beste i ett spill. Den første er størst.
  five(key) {
    const { pen } = this;
    const list = LISTS[key];
    write(pen, list.name.toUpperCase(), DOTS / 2, 58, list.name.length > 13 ? 62 : 70, GOLD, { align: 'center', weight: 800 });
    const rows = topOf(key);
    let top = 112;
    for (let i = 0; i < KEEP; i++) {
      const tall = i ? 124 : 236;
      const row = rows[i];
      const mid = top + tall / 2;
      const now = row?.at && row.at === latest?.at;
      if (now || (row && isYou(row.who))) { pen.fillStyle = now ? '#3a2c0c' : YOURS; pen.fillRect(14, top + 4, DOTS - 28, tall - 6); }
      pen.fillStyle = DIM;
      pen.fillRect(28, top, DOTS - 56, 2);
      if (row) {
        const [big, small] = list.text(row);
        if (!i) this.star(104, top + 48, 78);
        else write(pen, String(i + 1), 50, mid, 56, MEDALS[i] ?? '#58b486', { align: 'center', weight: 800 });
        this.face(row, i ? 88 : 38, i ? mid : mid + 32, i ? 84 : 132);
        write(pen, nameOf(row.who).toUpperCase(), i ? 190 : 196, mid - 26, i ? 40 : 52, i ? ON : GOLD, { weight: 800, room: DOTS - (i ? 222 : 228) });
        if (i) {
          write(pen, big.toUpperCase(), 190, mid + 26, 42, '#ffffff', { weight: 700, room: 240 });
          write(pen, small.toUpperCase(), DOTS - 32, mid + 28, 28, '#58b486', { align: 'right', weight: 600, room: 170 });
        } else {
          write(pen, big.toUpperCase(), 198, mid + 62, big.length > 12 ? 40 : 58, ON, { weight: 700 });
          write(pen, small.toUpperCase(), DOTS - 32, mid + 66, 32, '#58b486', { align: 'right', weight: 600 });
        }
      } else write(pen, i ? String(i + 1) : 'BE THE FIRST!', i ? 50 : DOTS / 2, mid, i ? 56 : 62, DIM, { align: 'center', weight: 800 });
      top += tall;
    }
  }

  dispose() {
    this.gone = true;
    this.map.dispose();
  }
}
