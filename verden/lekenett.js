// Lekene i lobbyen over nett: den som tar, dytter eller kaster en leke, sier hvor den er, og hos de andre følger den med.
// Mellom meldingene regner alle ut resten selv, se move() i leker.js. mark teller hvem som rørte den sist.
import * as THREE from 'three';
import { sizeOf } from './scene.js';

const EVERY = 0.1;    // sekunder mellom hver melding
const GONE = 1.5;     // hører vi ikke noe fra den som holder den, slippes den
const JUMP = 0.6;     // er leken lenger unna enn dette, flyttes den med en gang
const short = (x) => Math.round(x * 1000) / 1000;

export class ToyNet {
  constructor(toys) {
    Object.assign(this, { toys, room: toys.game.together?.room, wait: 0, asked: false });
    const { room } = this;
    this.deaf = room ? [
      room.hear('leker', (list, seat) => { if (Array.isArray(list)) for (const d of list.slice(0, 20)) this.heard(d, seat); }),
      room.hear('leker?', () => { for (const t of toys.toys) if (t.mine) t.news = true; }),
      room.hear('slag', (d, seat) => { if (Array.isArray(d) && this.near(seat)) toys.corners.hit(d[0], d[1]); }),
      room.on('borte', ({ seat }) => { for (const t of toys.toys) if (t.seat === seat) this.free(t); }),
      room.on('ut', () => { for (const t of toys.toys) if (t.seat !== undefined) this.free(t); }),
    ] : [];
  }

  get company() { return Boolean(this.room?.inside && !this.room.alone); }

  // Er vennen i lobbyen? Ellers skal vi ikke høre trommene.
  near(seat) { return Boolean(this.toys.game.together.guests.get(seat)?.shown); }

  // Du rørte den, så nå er det du som sier hvor den er.
  touch(t) {
    if (!t.mine) t.mark = (t.mark ?? 0) + 1;
    if (t.seat !== undefined) this.free(t);
    t.mine = t.news = true;
  }

  struck(i, force) { if (this.company) this.room.tell('slag', [i, short(force)]); }

  free(t) {
    delete this.toys.held[`p${t.i}`];
    t.seat = t.goal = undefined;
  }

  update(delta) {
    const { toys } = this;
    for (const t of toys.toys) {
      if (!t.goal) continue;
      t.quietly += delta;
      if (t.quietly > GONE) { this.free(t); continue; }
      const off = t.at.distanceTo(t.goal);
      if (off > JUMP) t.at.copy(t.goal); else t.at.lerp(t.goal, Math.min(1, delta * 14));
      t.mesh.quaternion.slerp(t.way, Math.min(1, delta * 14));
      this.grasp(t);
    }
    if (!this.company) { this.asked = false; return; }
    if (!this.asked) { this.asked = true; this.room.tell('leker?', 0); }
    this.wait -= delta;
    if (this.wait > 0) return;
    const { L, R } = toys.held;
    const mine = toys.toys.filter((t) => t.mine && (t.news || t === L || t === R || !t.rest));
    if (!mine.length) return;
    this.wait = EVERY;
    this.room.tell('leker', mine.map((t) => {
      t.news = !t.rest; // når den har stoppet, sies det én gang til
      const { x, y, z, w } = t.mesh.quaternion;
      return [t.i, t.mark ?? 0, t === L || t === R ? 1 : 0, ...[...t.at, ...t.speed, x, y, z, w].map(short), t.eaten ?? 0];
    }));
  }

  // Spiller vennen på skjerm, er det ingen hånd å sende. Da strekker figuren ut armen og holder i leken.
  grasp(t) {
    const guest = this.toys.game.together.guests.get(t.seat);
    if (!guest?.shown || guest.inVR) return;
    const { group } = this.toys;
    const turn = group.getWorldQuaternion(new THREE.Quaternion()).multiply(t.mesh.quaternion);
    const way = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(turn);
    guest.grasp = { position: group.localToWorld(t.at.clone()), direction: way(0, 0, 1), up: way(0, 1, 0), hold: 1 };
  }

  heard(d, seat) {
    const { toys } = this;
    if (!Array.isArray(d) || d.length !== 14 || !d.every((x) => Number.isFinite(x) && Math.abs(x) < 1e6)) return;
    const [i, mark, held, x, y, z, vx, vy, vz, qx, qy, qz, qw, eaten] = d;
    const t = toys.toys[i];
    if (!t || !toys.room.containsPoint(spot.set(x, y, z)) || mark < (t.mark ?? 0) || (mark === t.mark && t.mine && seat > this.room.seat)) return;
    if (toys.held.L === t) toys.held.L = null; // den andre rakk det først
    if (toys.held.R === t) toys.held.R = null;
    delete toys.held[toys.holder(t)];
    Object.assign(t, { mine: false, mark, by: `p${seat}`, rest: 0, quiet: 0 });
    if (eaten > (t.eaten ?? 0) && t.food) toys.corners.munch(t);
    t.eaten = Math.max(0, Math.min(2, eaten));
    t.mesh.scale.set(...sizeOf(t));
    t.speed.set(vx, vy, vz).clampLength(0, 12);
    (t.way ??= new THREE.Quaternion()).set(qx, qy, qz, qw).normalize();
    if (held) {
      toys.held[`p${i}`] = t;
      t.seat = seat;
      t.quietly = 0;
      (t.goal ??= new THREE.Vector3()).copy(spot);
    } else {
      this.free(t);
      t.at.copy(spot);
      t.mesh.quaternion.copy(t.way);
      if (t.speed.lengthSq() < 1e-6) t.rest = 1;
    }
  }

  dispose() { for (const off of this.deaf) off(); }
}

const spot = new THREE.Vector3();
