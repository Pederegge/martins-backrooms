// Topplistene for modusene der det gjelder å få mest mulig, og tavla i lobbyen som viser dem.
// Listene ligger bare på enheten. Der det ellers ville stått et navn, står ansiktet til apen som ble brukt.
import * as THREE from 'three';
import { APES, chosenApe } from '../monstre/valgt.js';
import { CELL } from './bane.js';
import { clock, recordOf } from './moduser.js';
import { DIM, ON, blank, write } from './teknikk.js';

const STORE = 'chimps.toppliste';
const KEEP = 5;

// order sier hvilken av to runder som er best, og text er det som står på tavla.
export const LISTS = {
  kokos: { name: 'Coconut throw', order: (a, b) => b.score - a.score, text: (r) => [`${r.score}`, r.hits ? `${r.hits} hits` : ''], good: (r) => r.score > 0 },
  gladiator: { name: 'Gladiator', order: (a, b) => b.wave - a.wave || b.felled - a.felled || a.time - b.time, text: (r) => [`Wave ${r.wave}`, clock(r.time)], good: (r) => r.wave > 1 || r.felled > 0 },
};

let latest = null; // runden du spilte sist, så den lyser på tavla

function read() {
  try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; }
}

export function topOf(key) {
  const { order, good } = LISTS[key];
  const saved = read()[key];
  // Finnes det ingen liste ennå, begynner den med rekorden fra før.
  const rows = Array.isArray(saved) ? saved.filter((r) => r && typeof r === 'object') : [recordOf(key)];
  return rows.filter(good).sort(order).slice(0, KEEP);
}

function keep(key, rows) {
  try { localStorage.setItem(STORE, JSON.stringify({ ...read(), [key]: rows })); } catch { /* da huskes den ikke */ }
}

// Kalles når modusen åpnes, så en rekord som settes underveis ikke blir med to ganger.
export const openList = (key) => keep(key, topOf(key));

// Setter en runde inn i lista. Svarer med plassen, der 1 er best, eller 0 når den ikke kom med.
export function enter(key, round) {
  const { order, good } = LISTS[key];
  if (!good(round)) return 0;
  const row = { ...round, ape: chosenApe(), at: Date.now() };
  const rows = [...topOf(key), row].sort(order).slice(0, KEEP);
  const place = rows.indexOf(row) + 1;
  if (!place) return 0;
  latest = row.at;
  keep(key, rows);
  return place;
}

// --- Tavla i lobbyen ---

const [WIDE, HIGH, LOW] = [1.5, 2.045, 0.42]; // meter. Den er like høy som tavla med modusene
const DOTS = 512;
const MEDALS = ['#ffc94d', '#d5dde0', '#d58b52'];

export class TopBoard {
  // portal er den ved tavla med modusene. Denne henger på andre siden av den tavla.
  constructor(portal) {
    const canvas = Object.assign(document.createElement('canvas'), { width: DOTS, height: Math.round((DOTS * HIGH) / WIDE) });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map }));
    const back = new THREE.Mesh(new THREE.BoxGeometry(WIDE + 0.1, HIGH + 0.1, 0.05), new THREE.MeshBasicMaterial({ color: 0x0b0d0e }));
    back.position.z = -0.03;
    this.mesh.add(back, face);
    this.mesh.position.set((portal.x + 0.5) * CELL + 3.78, LOW + HIGH / 2, portal.y * CELL + 0.08);
    this.draw();
    // Ansiktene er de samme som på veggen der du velger ape.
    const faces = new Image();
    faces.onload = () => { if (!this.gone) { this.faces = faces; this.draw(); } };
    faces.src = new URL('../monstre/figurer/aper.webp', import.meta.url).href;
  }

  draw() {
    const { pen, map, faces } = this;
    blank(pen, DOTS, map.image.height, '255, 201, 77');
    write(pen, 'HIGH SCORES', DOTS / 2, 58, 60, MEDALS[0], { align: 'center', weight: 800 });
    Object.entries(LISTS).forEach(([key, list], k) => {
      const top = 104 + k * 298;
      pen.fillStyle = DIM;
      pen.fillRect(28, top, DOTS - 56, 3);
      write(pen, list.name.toUpperCase(), 30, top + 32, 34, ON, { weight: 800 });
      const rows = topOf(key);
      for (let i = 0; i < KEEP; i++) {
        const y = top + 78 + i * 46;
        const row = rows[i];
        if (row?.at && row.at === latest) { pen.fillStyle = '#123524'; pen.fillRect(14, y - 22, DOTS - 28, 44); }
        write(pen, String(i + 1), 34, y, 32, row ? MEDALS[i] ?? '#58b486' : DIM, { weight: 800 });
        if (!row) { write(pen, '-', 132, y, 32, DIM, { weight: 700 }); continue; }
        const n = APES.indexOf(row.ape);
        if (faces && n >= 0) pen.drawImage(faces, (n % 4) * 256, Math.floor(n / 4) * 256, 256, 256, 74, y - 20, 40, 40);
        const [big, small] = list.text(row);
        write(pen, big.toUpperCase(), 132, y, 34, i ? ON : MEDALS[0], { weight: 700 });
        write(pen, small.toUpperCase(), DOTS - 30, y, 26, '#58b486', { align: 'right', weight: 600 });
      }
    });
    map.needsUpdate = true;
  }

  dispose() {
    this.gone = true;
    this.map.dispose();
  }
}
