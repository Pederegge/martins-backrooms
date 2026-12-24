// Å dra seg fram med armene. Du har ikke bein, så hendene er det eneste som flytter deg.
// En hånd som treffer gulv, vegg eller tak, sitter fast der. Drar du armen bakover, går kroppen fram.
import * as THREE from 'three';
import { Bane, CELL, HEIGHT } from './bane.js';

const NEAR = 0.07;        // så tykk er hånden, i meter
const HOLD = 0.03;        // så mye kan hånden løftes før den slipper taket
const STEP = 0.04;        // så tett sjekkes veien hånden har gått
const GRAVITY = 9.8;
const PULL = 1.25;        // så mye lenger kroppen går enn hånden drar
const THROW = 1.1;       // farten du får når du slipper taket, sammenlignet med hånden
const FASTEST = 5.5;      // meter i sekundet
const STROKE = 0.6;       // så mye av et svømmetak som blir til fart framover

const DOWN = [0, -1, 0];
const UP = [0, 1, 0];
const v = new THREE.Vector3();
const w = new THREE.Vector3();

// Hvor høyt er gulvet, bunnen av bassenget eller bakken her?
export function groundOf(bane, x, z) {
  return (bane.groundAt?.(x, z) ?? 0) - bane.depthAt(Math.floor(x / CELL), Math.floor(z / CELL));
}

export const ceilingOf = (bane, x, z) => bane.ceilingAt?.(x, z) ?? HEIGHT;

// Er det noe hardt her? Svarer med retningen inn i det, eller null.
export function solid(bane, x, y, z) {
  if (y < groundOf(bane, x, z)) return DOWN;
  if (y > ceilingOf(bane, x, z)) return UP;
  const cx = Math.floor(x / CELL);
  const cz = Math.floor(z / CELL);
  const u = x - cx * CELL;
  const t = z - cz * CELL;
  const wall = (kind) => kind === 1 || kind === 3; // de hemmelige veggene kan du gå gjennom
  if (u < NEAR && wall(bane.edge(true, cx, cz))) return [-1, 0, 0];
  if (u > CELL - NEAR && wall(bane.edge(true, cx + 1, cz))) return [1, 0, 0];
  if (t < NEAR && wall(bane.edge(false, cx, cz))) return [0, 0, -1];
  if (t > CELL - NEAR && wall(bane.edge(false, cx, cz + 1))) return [0, 0, 1];
  const corner = bane.cornerAt(cx, cz);
  if (corner && Bane.fromCorner(corner, u, t) < NEAR) {
    const s = Math.SQRT1_2;
    return [[-s, 0, -s], [s, 0, -s], [s, 0, s], [-s, 0, s]][corner - 1];
  }
  return null;
}

export class Arms {
  constructor() {
    this.velocity = new THREE.Vector3();
    this.move = new THREE.Vector3();
    this.boost = 1;
    this.reset();
  }

  reset() {
    this.velocity.set(0, 0, 0);
    this.recent = [];
    this.hands = { L: { touch: null }, R: { touch: null } };
    this.touching = false;
    this.hit = 0; // hvor hardt en hånd nettopp traff noe, til lyden
  }

  // Slipper taket uten å miste hvor hendene er.
  letGo() {
    for (const h of Object.values(this.hands)) { h.at = null; h.touch = null; h.local = null; }
    this.recent.length = 0;
    this.velocity.set(0, 0, 0);
    this.touching = false;
  }

  // Følger hånden fra der den var til der den vil. Stopper den ved det første harde.
  sweep(bane, hand, wanted) {
    if (hand.touch) {
      const [x, y, z] = hand.touch;
      if (solid(bane, wanted.x + x * HOLD, wanted.y + y * HOLD, wanted.z + z * HOLD)) return true;
      hand.touch = null;
    }
    const from = hand.at;
    const steps = Math.min(40, Math.ceil(from.distanceTo(wanted) / STEP));
    for (let i = 1; i <= steps; i++) {
      v.lerpVectors(from, wanted, i / steps);
      const into = solid(bane, v.x, v.y, v.z);
      if (!into) continue;
      // Startet hånden inne i noe, for eksempel fordi kroppen ble flyttet, teller det ikke som et tak.
      if (i === 1 && solid(bane, from.x, from.y, from.z)) return false;
      let low = (i - 1) / steps;
      let high = i / steps;
      for (let k = 0; k < 5; k++) {
        const mid = (low + high) / 2;
        w.lerpVectors(from, wanted, mid);
        if (solid(bane, w.x, w.y, w.z)) high = mid;
        else low = mid;
      }
      hand.at = new THREE.Vector3().lerpVectors(from, wanted, low);
      hand.touch = into;
      return true;
    }
    return false;
  }

  // wanted er { L, R } med stedene i verden der hendene er nå. local er de samme stedene sett fra kroppen, uten at den flytter seg.
  // Svarer med hvor langt kroppen skal flyttes.
  update(delta, bane, wanted, local, { swimming, surface }) {
    const move = this.move.set(0, 0, 0);
    let grips = 0;
    this.hit = 0;
    for (const side of ['L', 'R']) {
      const hand = this.hands[side];
      const goal = wanted[side];
      if (!goal) { hand.at = null; hand.touch = null; hand.local = null; continue; }
      const before = hand.touch;
      hand.at ??= goal.clone();
      if (this.sweep(bane, hand, goal)) {
        move.add(v.subVectors(hand.at, goal));
        grips++;
        if (!before) this.hit = Math.max(this.hit, 0.3 + Math.min(0.7, hand.local ? hand.local.distanceTo(local[side]) / delta / 4 : 0));
      } else {
        hand.at.copy(goal);
        if (swimming && hand.local && goal.y < surface) {
          v.subVectors(local[side], hand.local).multiplyScalar(-STROKE * this.boost);
          this.velocity.x += v.x * 6;
          this.velocity.z += v.z * 6;
        }
      }
      (hand.local ??= new THREE.Vector3()).copy(local[side]);
    }
    const top = FASTEST * this.boost;
    if (grips) {
      move.divideScalar(grips);
      const gain = PULL * this.boost;
      move.x *= gain;
      move.z *= gain;
      this.recent.push(move.clone().divideScalar(delta));
      if (this.recent.length > 6) this.recent.shift();
      this.velocity.set(0, 0, 0);
      for (const r of this.recent) this.velocity.addScaledVector(r, THROW / this.recent.length);
      this.velocity.clampLength(0, top);
      // Mister brillene en kontroller et øyeblikk, kan den hoppe. Da skal ikke du hoppe.
      move.clampLength(0, top * 1.2 * delta);
      // Kroppen går lenger enn hånden drar. Da må taket flyttes med.
      for (const h of Object.values(this.hands)) if (h.touch && h.at) h.at.addScaledVector(v.set(move.x, 0, move.z), 1 - 1 / gain);
    } else {
      this.recent.length = 0;
      if (swimming) {
        this.velocity.y = 0;
        this.velocity.multiplyScalar(Math.exp(-1.6 * delta)).clampLength(0, 1.9 * this.boost);
      } else {
        this.velocity.y -= GRAVITY * delta;
        this.velocity.clampLength(0, Math.max(top, 8));
      }
      move.copy(this.velocity).multiplyScalar(delta);
    }
    this.touching = grips > 0;
    return move;
  }

  // Kroppen ligger på bakken. Da glir du ikke langt.
  rest(delta) {
    this.velocity.y = Math.max(0, this.velocity.y);
    if (!this.touching) this.velocity.multiplyScalar(Math.exp(-3 * delta));
  }
}
