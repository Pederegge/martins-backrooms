// Showet på catwalken: apene kommer fram én og én i ting fra den store butikken, snur seg, poserer og går tilbake.
// Du kan be dem stå stille så lenge du vil, gå rett til den neste, eller prøve det samme på din egen ape. Ingenting haster, og det står ingen priser her.
// Broen, lysene og publikum er i catwalk.js. Rommet og knappene er i butikkrom.js.
import * as THREE from 'three';
import { chosenApe } from '../monstre/valgt.js';
import { Chimp, loadApes } from './ape.js';
import { LONG } from './catwalk.js';
import { FIGURES, figureOf } from './figurer.js';
import { limelight } from './lysramme.js';
import { live, takeOff, wear } from './pynt-paa.js';
import { goodOf, partsIn } from './varer.js';

const [WALK, RUSH] = [1.45, 2.3];       // meter i sekundet for en ape på en meter, fram og tilbake
const STAND = 7;                        // sekunder forrest
const CLEAR = -1.6;                     // når den som går tilbake, er så langt inne, kan den neste komme
const BEHIND = -LONG - 0.95;            // der de venter, bak forhenget
const ASIDE = 0.3;                      // så langt til siden de går når de møtes
const V = (...a) => new THREE.Vector3(...a);
const at = V();
const smooth = (k) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };

// Det de har på seg. row er raden i butikken tingen først og fremst hører til.
const pack = (id) => ({ row: 'set', id, goods: partsIn(id).filter((g) => g.slot !== 'build').map((g) => g.id) });
const one = (...goods) => ({ row: goodOf(goods[0]).slot, id: goods[0], goods });
const LOOKS = () => [pack('godteri'), one('ninja', 'band'), pack('robot'), one('drage', 'stjernebriller'), one('frosk', 'and'), one('romfarer', 'stjerner'), one('pels-lava', 'lava'), pack('pirat'), one('gull', 'gullhender'), one('pels-frost', 'is'), one('skjelett', 'salamander'), one('pels-rainbow', 'regnbue', 'briller')];

// Hvor hendene er i hver positur, sett fra apen, når den har stått så lenge.
const POSES = [
  (t) => ({ L: [0.34, 0.98 + 0.05 * Math.sin(t * 7), 0.1], R: [-0.34, 0.42, 0.2] }),                         // vinker
  () => ({ L: [0.36, 0.86, 0.02], R: [-0.36, 0.86, 0.02] }),                                                    // viser musklene
  (t) => ({ L: [0.3, 0.44, 0.2], R: [-0.24, 1.02 + 0.03 * Math.sin(t * 5), 0.16] }),                         // peker opp
  () => ({ L: [0.5, 0.62, 0.1], R: [-0.5, 0.62, 0.1] }),                                                        // armene ut
];

export class Parade {
  constructor(room) {
    Object.assign(this, { room, walkers: [], turn: 0, looks: LOOKS(), still: false, gone: false });
    const others = FIGURES.filter((f) => f.side === 'good' && !f.pal && f.id !== chosenApe()).map((f) => f.id);
    const from = Math.floor(Math.random() * others.length);
    this.apes = [0, 1, 2].map((i) => others[(from + i * 2) % others.length]); // tre holder, så er det ikke mer å hente enn det
    // Din egen ape er den første. Den står alt der.
    this.front = { me: room.twin, mine: true, name: 'YOU', z: 0, x: 0, phase: 'stand', time: 0, pose: 0, heading: 0, look: null };
    this.walkers.push(this.front);
    this.load();
  }

  // Gjør den neste klar bak forhenget.
  async load() {
    const n = this.turn++;
    if (n % 4 === 3) { this.waiting = { me: this.room.twin, mine: true, name: 'YOU', look: null }; return; }
    const id = this.apes[n % 4];
    this.waiting = null;
    try {
      const file = await loadApes(id);
      if (this.gone) return;
      const { room } = this;
      const look = this.looks[(n - Math.floor(n / 4)) % this.looks.length];
      const me = new Chimp(file, room.game.figureLight ?? room.game.world.light, room.people, { x: room.spot.x, z: room.spot.z, heading: room.facing, legs: true, whole: true });
      const own = {};
      for (const g of look.goods.map(goodOf)) own[g.slot] = g.id;
      const mark = own.mark && goodOf(own.mark).mark;
      wear(me, { ...own, style: { mark: mark ?? null } }, { head: true, armed: true });
      me.root.visible = false;
      room.game.cold = true;
      this.waiting = { me, name: figureOf(id).name, look, trail: own.trail ?? null, armed: Boolean(own.blade) };
    } catch (error) { console.error(error); this.failed = (this.failed ?? 0) + 1; if (this.failed < 4 && !this.gone) this.load(); }
  }

  // Teksten på tavla: hvem som står der, og hva den har på seg.
  get title() {
    const { front } = this;
    if (!front) return ['', ''];
    if (!front.look) return ['YOU', 'Your own look'];
    return [goodOf(front.look.id).name, (front.look.row === 'set' ? '' : '+ ') + front.look.goods.map((id) => goodOf(id).name).filter((name, i) => front.look.row === 'set' || i).join(' + ')];
  }

  get canTry() { return Boolean(this.front?.look); }

  // Den som står forrest, går. Kommer det ingen fordi neste ikke er hentet ennå, blir den stående.
  next() { this.still = false; if (this.front?.phase === 'stand') this.hurry = true; else if (this.front) this.front.fast = true; }

  toggle() { this.still = !this.still; if (!this.still && this.front) this.front.time = Math.min(this.front.time, STAND - 2); }

  update(delta) {
    const { room, walkers } = this;
    const { front } = this;
    if (front?.phase === 'stand') {
      if (!this.still) front.time += delta;
      if ((this.hurry || front.time > STAND) && !this.still && this.waiting) { front.fast = this.hurry; this.rushed = this.hurry; this.hurry = false; front.phase = 'back'; this.front = null; room.turn = 0; room.stirred = true; }
    }
    const leaving = walkers.find((w) => w.phase === 'back');
    if (!this.front && this.waiting && !(this.waiting.mine && leaving?.mine) && (!leaving || leaving.z < CLEAR)) {
      const w = this.front = Object.assign(this.waiting, { z: BEHIND, x: -ASIDE, phase: 'walk', time: 0, pose: this.turn % POSES.length, heading: 0, fast: this.rushed });
      this.waiting = null;
      walkers.push(w);
      w.me.root.visible = true;
      if (room.game.cold !== undefined) room.game.cold = true;
      room.stirred = true;
    }
    for (const w of [...walkers]) this.step(w, delta);
    const open = walkers.some((w) => w.z < -LONG + 1.1 && w.z > BEHIND + 0.05);
    this.open = (this.open ?? 0) + ((open ? 1 : 0) - (this.open ?? 0)) * Math.min(1, delta * 5);
  }

  step(w, delta) {
    const { room } = this;
    const { me } = w;
    const size = room.size * (room.vr ? 0.96 : 0.86);
    let moving = false;
    if (w.phase === 'walk') {
      moving = true;
      w.z = Math.min(0, w.z + delta * WALK * (w.fast ? 1.8 : 1));
      w.x = -ASIDE * smooth((-3.6 - w.z) / 1.4);
      if (w.z === 0) { Object.assign(w, { phase: 'stand', time: 0 }); room.cheer(); room.walk.shoot(3); this.load(); }
    } else if (w.phase === 'back') {
      moving = true;
      w.z -= delta * RUSH * (w.fast ? 1.35 : 1) * smooth(0.25 + w.time * 0.6);
      w.time = (w.backed = (w.backed ?? 0) + delta);
      w.x = ASIDE * smooth((-1.8 - w.z) / 1.4);
      if (w.z < BEHIND) { this.drop(w); return; }
    }
    // Snur seg rolig når den går tilbake, og viser seg fra alle sider mens den står.
    const show = w.phase === 'stand' && !this.still ? 2 * Math.PI * smooth((w.time - 2.4) / 2.6) : 0;
    const want = w.phase === 'back' ? Math.PI : 0;
    w.heading += (want - w.heading) * Math.min(1, delta * 5);
    at.set(w.x, 0, w.z);
    room.show.localToWorld(at);
    const strut = moving ? 0.1 * Math.sin((w.beat = (w.beat ?? 0) + delta) * 7) : 0;
    Object.assign(me, { x: at.x, z: at.z, ground: at.y, heading: room.facing + w.heading + strut + (w.phase === 'stand' ? show + room.turn + 2 * Math.PI * room.spin : 0) });
    me.root.scale.setScalar(size);
    let hands = null;
    if (w.phase === 'stand') {
      const pose = POSES[(w.pose + (w.time > 4.9 ? 1 : 0)) % POSES.length](w.time);
      hands = Object.fromEntries(Object.entries(pose).map(([side, p]) => [side, me.spot(...p.map((v) => v * size))]));
      if (w.armed) hands.R = Object.assign(me.spot(-0.42 * size, 0.42 * size, 0.3 * size), { way: me.spot(-0.6, -1, 0.4).sub(me.spot(0, 0, 0)).normalize() });
      if (this.still) hands = w.armed ? { R: hands.R } : null;
    }
    const seen = w.phase === 'stand' && Math.cos(show + room.turn) > 0.2;
    me.update(delta, room.game.head, { moving, hands, look: seen ? room.game.head : null, mood: w.phase === 'stand' ? 'laugh' : 'happy' });
    me.figure.bones.Hode?.scale.setScalar(me.headed ?? 1);
    // Innerst er det mørkt, og så går den gjennom lyset fra riggen.
    const inside = smooth((w.z + LONG + 0.5) / 0.9);
    const lit = 0.35 + 0.65 * smooth((w.z + 1.3) / 1.2);
    at.set(Math.sin(room.facing), 0, Math.cos(room.facing));
    limelight(me.figure, me.root.position, at, lit, room.power, me.ground + 1.7 * size);
    if (inside < 1) { const { uSix, uKey } = me.figure.uniforms; for (const v of [...uSix.value, uKey.value[0], uKey.value[1]]) v.multiplyScalar(0.12 + 0.88 * inside); }
    room.walk.lit(me.figure);
    live(me, delta);
    if (w.mine && room.hat?.blades) room.hat.blades.rotation.y += delta * 9;
  }

  get feet() { return this.walkers.filter((w) => w.z > -LONG).map((w) => ({ x: w.x, z: w.z, much: 1, hue: w.hue ??= V(0.5, 0.45, 0.4) })); }

  drop(w) {
    this.walkers.splice(this.walkers.indexOf(w), 1);
    w.me.root.visible = false;
    if (w.mine) return;
    takeOff(w.me);
    w.me.dispose();
  }

  dispose() {
    this.gone = true;
    for (const w of [...this.walkers, this.waiting].filter(Boolean)) if (!w.mine) { takeOff(w.me); w.me.dispose(); }
    this.walkers = [];
  }
}
