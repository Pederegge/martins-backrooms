// Titanen er ute på stranden når du går om bord. Først leter den lenger borte, men når motoren hoster, hører den deg og kommer.
// Den går så fort at den nesten rekker deg: jo lenger du er kommet med motoren, jo nærmere er den.
import * as THREE from 'three';
import { air } from './ruinlys.js';
import { wrap } from './smaatt.js';

// Alt i sekunder. out er når den hører deg, walk hvor lenge den bruker til båten,
// foot hvor lenge foten henger over deg, kinder hvor mye mer tid du får for hver gang den har tatt deg,
// og dead hvor stor del av walk den bruker når motoren har kvelt seg.
export const COMES = { out: 14, walk: 24, foot: 6, kinder: 14, dead: 0.75 };
const STOP = 13.5;               // hvor nær vannet den går, langs z
const SEEKS = [[14, 23.5], [24, 25]]; // og hvor den leter til den hører deg. Den går mellom dem
const LONG = 3.7;                // meter i hvert steg
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

export class Chase {
  // caught er hvor mange ganger den har tatt deg alt. onStomp() kalles når foten treffer båten.
  constructor(ride, caught, onStomp) {
    const { game, city } = ride;
    Object.assign(this, { ride, game, city, caught, onStomp, titan: city.titan, world: game.world });
    this.figure = this.titan.figure;
    this.begin();
  }

  begin() {
    this.time = this.caught ? COMES.out - 3 - 4 * this.caught : 0; // har den tatt deg før, vet den hvor du er
    this.part = 'inne';   // inne (den leter), går, fot, etter
    this.swing = null;
    this.side = 'L';
    this.pause = 0;
    this.roar = 0;
    this.dark = 0;
    this.titan.hide();
    // Den står et stykke borte på stranden, med ryggen til.
    const [x, z] = SEEKS[0];
    this.goal = 1;
    this.heading = this.facing = -Math.PI / 2;
    this.feet = { L: new THREE.Vector3(x, this.floor(x, z - 1.9), z - 1.9), R: new THREE.Vector3(x, this.floor(x, z + 1.9), z + 1.9) };
    this.eye = new THREE.Vector3(x - 8, 0, z);
    this.pause = 1.5;
    this.titan.lit = 0;
    this.titan.spot.copy(this.eye);
    this.titan.figure.reset();
    this.titan.figure.root.visible = true;
    for (const b of this.titan.beams) b.mesh.visible = true;
  }

  // Midt mellom føttene.
  get at() { return { x: (this.feet.L.x + this.feet.R.x) / 2, z: (this.feet.L.z + this.feet.R.z) / 2 }; }

  get extra() { return COMES.kinder * Math.min(3, this.caught); }

  floor(x, z) { return z < 9 ? -1.2 : this.city.bane.topAt(x, z); }

  update(delta) {
    this.time += delta;
    this[{ inne: 'inside', går: 'walk', fot: 'foot', etter: 'after' }[this.part]](delta);
    this.heading += wrap(this.facing - this.heading) * Math.min(1, delta * 1.1);
    this.roar = Math.max(0, this.roar - delta);
    const { figure, feet, titan, game } = this;
    const seeks = this.part === 'inne';
    figure.update(delta, { feet, heading: this.heading, look: seeks ? this.eye : game.head, roar: Math.min(1, this.roar * 2), tint: titan.tint });
    // Lyset fra øynene ligger på båten, så du merker den også når du ser ned på motoren.
    titan.spot.lerp(seeks ? this.eye : this.ride.boat.root.position, 1 - Math.exp(-delta * 2.5));
    titan.seen = !seeks;
    titan.shine(delta);
    // Lyset rekker ikke etter deg ut på havet.
    const reach = 1 - smooth(-this.ride.z, 12, 55);
    air.uGaze.value.multiplyScalar(reach);
    for (const b of titan.beams) b.uniforms.uMuch.value *= reach;
  }

  inside(delta) {
    const { game } = this;
    // Lyset leter over sanden og vrakene, og streifer vannet ved siden av båten.
    const { x, z } = this.at;
    const t = this.time * 0.55;
    this.eye.set(x + 9 * Math.sin(t) + 5, 0, z - 9 - 5 * Math.cos(t * 1.4));
    this.stride(delta, () => {
      const [gx, gz] = SEEKS[this.goal];
      if (Math.hypot(gx - x, gz - z) < 2.5) this.goal = 1 - this.goal;
      const [tx, tz] = SEEKS[this.goal];
      this.pause = 1 + Math.random();
      return { x: tx, z: tz, long: 3.4 };
    });
    // Er du rask, kommer den i det motoren kveles. Se stall() i storm.js.
    if (this.time < COMES.out + this.extra * 0.4) return;
    this.part = 'går';
    this.gone = 0;
    this.roar = 2.4;
    this.pause = 1.4; // den snur seg først
    this.face();
    game.shudder(0.8, 500);
    game.say('It heard you!', 3);
    game.sound?.from('titanbrol', [x, 20, z], { level: 2.2, reach: 30 });
  }

  // Der den skal stå for å nå båten.
  get stand() { return { x: this.ride.home.x - 0.5, z: STOP }; }

  face() { const { at, stand } = this; this.facing = Math.atan2(stand.x - at.x, Math.min(-2, stand.z - at.z)); }

  // Ett steg om gangen. next() svarer med stedet den er på vei til, eller null når den er framme.
  stride(delta, next) {
    const { swing: w, feet } = this;
    if (w) {
      w.time += delta;
      const t = Math.min(1, w.time / w.long);
      const s = t * t * (3 - 2 * t);
      feet[w.side].lerpVectors(w.from, w.to, s);
      feet[w.side].y = mix(w.from.y, w.to.y, s) + 4.4 * Math.sin(Math.PI * t) ** 0.9;
      if (t < 1) return;
      this.swing = null;
      this.side = w.side === 'L' ? 'R' : 'L';
      this.city.step(w.to, false, false);
      return;
    }
    if ((this.pause -= delta) > 0) return;
    const to = next();
    if (!to) return;
    const { at } = this;
    const far = Math.hypot(to.x - at.x, to.z - at.z);
    const way = far > 0.5 ? Math.atan2(to.x - at.x, to.z - at.z) : this.facing;
    this.facing = to.turn ?? way;
    const s = this.side === 'L' ? 1.9 : -1.9;
    const go = Math.min(to.long, far);
    const [x, z] = [at.x + Math.sin(way) * go + Math.cos(this.facing) * s, Math.max(STOP - 0.8, at.z + Math.cos(way) * go - Math.sin(this.facing) * s)];
    this.swing = { side: this.side, time: 0, long: 1.05, from: feet[this.side].clone(), to: new THREE.Vector3(x, this.floor(x, z), z) };
  }

  walk(delta) {
    this.gone += delta;
    this.stride(delta, () => {
      const { at, stand } = this;
      const far = Math.hypot(stand.x - at.x, stand.z - at.z);
      if (far < 1.2) { this.facing = Math.PI; if (this.part === 'går') this.raise(); return null; }
      // Så lenge hviler den før det neste steget. Tiden den har igjen, og hvor langt du er kommet, bestemmer.
      const left = Math.max(1, Math.ceil(far / (LONG / 1.5)));
      const hurry = 1 + 0.5 * this.ride.step;
      this.pause = Math.max(0.05, ((COMES.walk * (this.ride.stalled && !this.caught ? COMES.dead : 1) + this.extra - this.gone) / hurry) / left - 1.05);
      return { ...stand, long: LONG, turn: far < 8 ? Math.PI : undefined };
    });
  }

  // Den er framme. Foten løftes over båten, og skyggen vokser rundt deg.
  raise() {
    this.part = 'fot';
    this.up = 0;
    this.from = this.feet[this.side].clone();
    this.game.sound?.from('titanloft', [this.ride.x, 8, this.ride.z + 3], { level: 2, reach: 10 });
    this.game.say('Hurry!', 2);
  }

  foot(delta) {
    const { ride, titan, feet } = this;
    this.up += delta;
    const { home } = ride;
    const over = smooth(this.up, 0, 2.4);
    const end = COMES.foot + 0.3 * this.extra;
    const foot = feet[this.side];
    const { shadow } = titan;
    const { uMuch, uClose } = shadow.mesh.material.uniforms;
    shadow.mesh.visible = true;
    shadow.lay(home, Math.PI, { topAt: () => 0.75 }, [1.5, 2.6]);
    uMuch.value = smooth(this.up, 0.3, 1.5);
    uClose.value = smooth(this.up, 1, end);
    foot.lerpVectors(this.from, { x: home.x, y: 9.5, z: home.z + 0.8 }, over);
    foot.y += 1.2 * Math.sin(Math.PI * over);
    this.dark = this.fled ? Math.max(0, this.dark - delta * 1.5) : 0.6 * over; // du sitter i skyggen av foten
    // Kom båten seg av gårde, faller foten i vannet bak den.
    if (this.fled) {
      this.fall = (this.fall ?? 0) + delta;
      const d = Math.min(1, Math.max(0, (this.fall - 0.7) / 0.35));
      foot.y = mix(foot.y, -1, d * d);
      uMuch.value *= 1 - d;
      if (d < 1) return;
      this.land(foot);
      return;
    }
    if (this.up < end) return;
    const d = Math.min(1, (this.up - end) / 0.3);
    foot.y = mix(foot.y, 1, d * d);
    if (d < 1) return;
    shadow.mesh.visible = false;
    this.part = 'inne';
    this.time = -999;
    this.city.step(foot, true, false);
    this.onStomp();
  }

  // Foten traff vannet der båten lå.
  land(foot) {
    this.titan.shadow.mesh.visible = false;
    this.dark = 0;
    const { game, ride: { spray } } = this;
    for (let i = 0; i < 18; i++) spray.puff(foot.x + (Math.random() - 0.5) * 5, 0.6, foot.z + (Math.random() - 0.5) * 5, 3.6, 1.8, (Math.random() - 0.5) * 7, 7 + 6 * Math.random(), (Math.random() - 0.5) * 7);
    game.sound?.from('plaskstor', [foot.x, 0, foot.z], { level: 2.6, rate: 0.75, reach: 14 });
    game.sound?.from('titantramp', [foot.x, 0, foot.z], { level: 2.6, reach: 14 });
    game.shudder(1, 500);
    this.stay();
  }

  // Du kom deg av gårde.
  flee() {
    this.fled = true;
    if (this.part === 'inne') { this.time = Math.max(this.time, COMES.out + this.extra); this.inside(0); }
    if (this.part === 'går') this.stay();
  }

  // Den blir stående i vannkanten og brøler etter deg.
  stay() {
    this.part = 'etter';
    this.roars = 0.8;
  }

  after(delta) {
    const { game, at, stand } = this;
    if (this.swing || Math.hypot(stand.x - at.x, stand.z - at.z) > 1.2) { this.gone = COMES.walk; this.walk(delta); }
    this.roars -= delta;
    if (this.roars > 0) return;
    this.roars = 5;
    this.roar = 2.2;
    game.sound?.from('titanbrol', [this.ride.home.x, 20, 14], { level: 1.9, reach: 30 });
  }

  dispose() {
    this.titan.shadow.mesh.visible = false;
    this.titan.hide();
  }
}
