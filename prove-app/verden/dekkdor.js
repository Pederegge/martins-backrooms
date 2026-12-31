// Skyvedøra til soldekket, i enden av hallen. Den åpner seg når noen kommer, og lukker seg etterpå. Når den er lukket, tegnes ikke dekket fra lobbyen.
// Den er åpen fra første besøk, også mens resten av lobbyen er stengt (Peder 29.12.2026).
// Selve dekket står i soldekk.js og hentes først når du er på vei dit, så lobbyen er like lett som før for alle andre.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { CELL, LOFT } from './bane.js';
import { paint } from './formfarge.js';
import { roomPaint } from './hatter.js';
import { DECK_DOOR } from './innsyn.js';
import { DECK, HALL, onDeck } from './plantegning.js';
import { CHROME, EMBER, LACQUER, block } from './stoffer.js';

const [WIDE, HIGH] = [1.44, 2.12]; // åpningen
const FETCH = 9;               // så nær du er før dekket lages, i meter
const NEAR = 2.5;              // og så nær før døra åpner seg
const LEAVE = 3.1;             // den lukker seg når alle er lenger unna enn dette
const SLIDE = 0.55;            // sekunder den bruker
const GAP = [6 - WIDE / 2, 6 + WIDE / 2]; // målt langs veggen i lobbyen

const spot = new THREE.Vector3();
const { cos, sin, PI } = Math;

// En halv dør med et halvt kuøye. s er hvilken side.
function leaf(s) {
  const parts = [];
  const put = (g, colour, stuff, uneven = 0.05) => parts.push(paint(g, colour, uneven, stuff));
  const w = WIDE / 2;
  const mid = (s * w) / 2;
  put(block(w - 0.006, HIGH, 0.07, 0.014).translate(mid, HIGH / 2, 0), '#cfd6da', LACQUER);
  put(block(w - 0.1, 0.5, 0.086, 0.02).translate(mid, 0.38, 0), '#e8893a', LACQUER);
  put(block(w - 0.1, 0.09, 0.084, 0.02).translate(mid, 0.76, 0), '#33424e', LACQUER);
  put(block(0.03, HIGH - 0.06, 0.082, 0.008).translate(s * 0.018, HIGH / 2, 0), '#2a3138', LACQUER);
  for (const y of [0.18, 0.58]) for (const x of [0.12, w - 0.12]) put(new THREE.SphereGeometry(0.016, 10, 6).scale(1, 1, 3.1).translate(s * x, y, 0), '#d9dde2', CHROME, 0);
  // Kuøyet er en rund rute med stjerner i. Det går over begge dørene.
  const half = (r0, r1, deep, colour, stuff) => {
    const shape = new THREE.Shape();
    const from = s > 0 ? -PI / 2 : PI / 2;
    shape.absarc(0, 0, r1, from, from + PI, false);
    if (r0) shape.absarc(0, 0, r0, from + PI, from, true); else shape.closePath();
    put(new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: Boolean(r0), bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 20 }).translate(0, 1.42, -deep / 2), colour, stuff, 0);
  };
  half(0.29, 0.36, 0.09, '#b9bec4', CHROME);
  half(0, 0.29, 0.074, '#0a1838', EMBER);
  for (let i = 0; i < 26; i++) {
    const [r, a] = [0.27 * Math.sqrt((i * 0.618) % 1), -PI / 2 + PI * ((i * 0.417 + 0.1) % 1)];
    const size = 0.003 + 0.004 * ((i * 0.77) % 1);
    put(new THREE.OctahedronGeometry(size).scale(1, 1, 0.5).translate(s * Math.max(0.012, r * cos(a)), 1.42 + r * sin(a), 0.039), i % 5 ? '#ffffff' : '#ffd9a0', EMBER, 0);
    put(new THREE.OctahedronGeometry(size).scale(1, 1, 0.5).translate(s * Math.max(0.012, r * cos(a)), 1.42 + r * sin(a), -0.039), i % 5 ? '#ffffff' : '#a0c9ff', EMBER, 0);
  }
  return mergeGeometries(parts);
}

function frame() {
  const parts = [];
  const put = (g, colour, stuff, uneven = 0.05) => parts.push(paint(g, colour, uneven, stuff));
  const post = (2 - WIDE) / 2;
  for (const s of [-1, 1]) {
    put(block(post, LOFT, 0.3, 0.03).translate(s * (WIDE / 2 + post / 2), LOFT / 2, 0), '#56636d', LACQUER);
    for (const z of [-1, 1]) {
      put(block(0.07, HIGH + 0.05, 0.05, 0.02).translate(s * (WIDE / 2 + 0.05), HIGH / 2, z * 0.165), '#d9dde2', CHROME, 0);
      put(block(0.022, HIGH - 0.3, 0.02, 0.006).translate(s * (WIDE / 2 + 0.14), HIGH / 2, z * 0.156), '#ffb45c', EMBER, 0);
      for (let i = 0; i < 4; i++) put(new THREE.SphereGeometry(0.014, 8, 5).scale(1, 1, 0.5).translate(s * (WIDE / 2 + 0.22), 0.3 + i * 0.6, z * 0.15), '#c9ced2', CHROME, 0);
    }
    // Knappen på siden er bare til pynt.
    put(block(0.09, 0.14, 0.03, 0.01).translate(s * (WIDE / 2 + 0.19), 1.0, 0.155), '#22292c', LACQUER);
    put(new THREE.CylinderGeometry(0.022, 0.026, 0.02, 14).rotateX(PI / 2).translate(s * (WIDE / 2 + 0.19), 1.0, 0.178), '#5fe08a', EMBER, 0);
  }
  put(block(2, LOFT - HIGH, 0.3, 0.03).translate(0, (LOFT + HIGH) / 2, 0), '#56636d', LACQUER);
  for (const z of [-1, 1]) {
    put(block(WIDE + 0.17, 0.08, 0.06, 0.02).translate(0, HIGH + 0.05, z * 0.165), '#d9dde2', CHROME, 0);
    put(block(1.86, 0.02, 0.02, 0.006).translate(0, LOFT - 0.32, z * 0.156), '#5a6a78', LACQUER);
  }
  put(block(2, 0.02, 0.42, 0.008).translate(0, 0.004, 0), '#8d979c', CHROME); // terskelen
  for (let i = 0; i < 9; i++) put(block(0.02, 0.01, 0.36, 0.003).translate(-0.64 + i * 0.16, 0.016, 0), '#4a5258', CHROME, 0);
  return mergeGeometries(parts);
}

export class DeckDoor {
  constructor(lobby) {
    Object.assign(this, { lobby, game: lobby.game, slid: 0, wants: false, play: null, held: 0 });
    const root = this.root = lobby.wall(lobby.group, 6, HALL.z[1], PI);
    this.leaves = [-1, 1].map((s) => new THREE.Mesh(leaf(s), roomPaint()));
    root.add(new THREE.Mesh(frame(), roomPaint()), ...this.leaves);
    this.block(true);
  }

  // Stopper deg så lenge døra er lukket.
  block(on) {
    if (this.shut === on) return;
    this.shut = on;
    this.lobby.bane.seal(true, DECK.door.x / CELL, Math.floor(DECK.door.z / CELL), on);
    DECK_DOOR.length = 0;
    if (!on) DECK_DOOR.push(GAP);
  }

  get open() { return !this.shut; }

  get inside() { const { x, z } = this.game.head; return onDeck(x, z); }

  // Det F (A i brillene) gjør på dekket akkurat nå, eller tomt. Da skal ingenting annet si at knappen er evnen din.
  get does() {
    const { play } = this;
    if (!play?.on) return '';
    return play.near ? play.near.name ?? play.near.what : play.held.R && !this.game.inVR ? 'use it' : play.resting ? 'get up' : '';
  }

  // Knappen for å bruke noe. Svarer ja hvis det var noe å gjøre på dekket.
  press() { return Boolean(this.play?.press()); }

  // Er det noen ved døra?
  someone(reach) {
    const near = ({ x, z }) => Math.hypot(x - DECK.door.x, z - DECK.door.z) < reach;
    if (near(this.game.head)) return true;
    for (const g of this.game.together?.guests.values() ?? []) if (g.shown && near(g.head)) return true;
    return false;
  }

  async fetch() {
    this.fetching = true;
    try {
      const { SunDeck } = await import('./soldekk.js');
      if (this.gone) return;
      this.play = await SunDeck.make(this);
      if (this.gone) { this.play.dispose(); this.play = null; }
    } catch (error) {
      console.error(error);
      this.play = null;
      this.wait = 10; // prøver igjen om litt
      this.fetching = false;
    }
  }

  update(delta) {
    if (this.game.skills) this.game.skills.busy = Boolean(this.does);
    const { game, play } = this;
    this.wait = Math.max(0, (this.wait ?? 0) - delta);
    if (!this.fetching && !this.wait && !game.trip && !game.quest?.finale && Math.hypot(game.head.x - DECK.door.x, game.head.z - DECK.door.z) < FETCH) this.fetch();
    this.wants = Boolean(play?.ready) && this.someone(this.wants ? LEAVE : NEAR);
    const was = this.slid;
    this.slid = Math.min(1, Math.max(0, was + (this.wants ? delta : -delta) / SLIDE));
    if (this.wants ? was === 0 : was === 1 && this.slid < 1) game.sound?.from('susing', this.root.getWorldPosition(spot).setY(1).toArray(), { level: 0.5, rate: this.wants ? 1.5 : 1.25, reach: 5 });
    if (this.slid !== was) {
      const t = this.slid * this.slid * (3 - 2 * this.slid);
      // Stolpene er smalere enn dørene, så dørene skyves sammen mens de går inn i dem.
      this.leaves.forEach((m, i) => { m.scale.x = 1 - 0.64 * t; m.position.x = (i ? 1 : -1) * t * (WIDE / 2 + 0.01); });
      if (this.slid > 0.45) this.block(false);
      if (this.slid === 0) this.block(true);
    }
    play?.update(delta, this.inside, this.slid > 0);
  }

  dispose() {
    if (this.game.skills) this.game.skills.busy = false;
    this.gone = true;
    DECK_DOOR.length = 0;
    this.lobby.bane.seal(true, DECK.door.x / CELL, Math.floor(DECK.door.z / CELL), false);
    this.play?.dispose();
    this.play = null;
  }
}
