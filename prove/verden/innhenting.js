// Mens du starter båten, bryter titanen seg ut gjennom porten og kommer etter deg over stranden.
// Den går så fort at den nesten rekker deg: jo lenger du er kommet med motoren, jo nærmere er den.
import * as THREE from 'three';
import { WALL } from './ruinby.js';
import { air } from './ruinlys.js';

// Alt i sekunder. pounds er når den slår i muren, out når den bryter gjennom, walk hvor lenge den bruker til båten,
// foot hvor lenge foten henger over deg, kinder hvor mye mer tid du får for hver gang den har tatt deg,
// og dead hvor stor del av walk den bruker når motoren har kvelt seg.
export const COMES = { pounds: [2.5, 6, 9.5, 12], out: 14, walk: 24, foot: 6, kinder: 14, dead: 0.75 };
const [FROM, STOP] = [41, 13.5]; // hvor den går fra og til, langs z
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
    const open = this.world.breach.open;
    this.time = open ? COMES.out - 3 - 4 * this.caught : 0; // er muren alt brutt, trenger den ikke slå seg gjennom
    this.pounded = open ? COMES.pounds.length : 0;
    this.part = 'inne';   // inne, går, fot, etter
    this.z = FROM;
    this.swing = null;
    this.side = 'L';
    this.pause = 0;
    this.roar = 0;
    this.dark = 0;
    this.titan.hide();
  }

  get extra() { return COMES.kinder * Math.min(3, this.caught); }

  floor(x, z) { return z < 9 ? -1.2 : this.city.bane.topAt(x, z); }

  update(delta) {
    this.time += delta;
    this[{ inne: 'inside', går: 'walk', fot: 'foot', etter: 'after' }[this.part]](delta);
    if (this.part === 'inne') return;
    this.roar = Math.max(0, this.roar - delta);
    const { figure, feet, titan, game } = this;
    figure.update(delta, { feet, heading: this.heading, look: game.head, roar: Math.min(1, this.roar * 2) });
    // Lyset fra øynene ligger på båten, så du merker den også når du ser ned på motoren.
    titan.spot.lerp(this.ride.boat.root.position, 1 - Math.exp(-delta * 2.5));
    titan.seen = true;
    titan.shine(delta);
    // Lyset rekker ikke etter deg ut på havet.
    const reach = 1 - smooth(-this.ride.z, 12, 55);
    air.uGaze.value.multiplyScalar(reach);
    for (const b of titan.beams) b.uniforms.uMuch.value *= reach;
  }

  inside() {
    const { city, game } = this;
    if (this.pounded < COMES.pounds.length && this.time > COMES.pounds[this.pounded]) {
      this.pounded++;
      city.slam(32 + (Math.random() - 0.5) * 5, 1 + 0.25 * this.pounded);
    }
    // Er du rask, kommer den i det motoren kveles. Se stall() i storm.js.
    if (this.time < COMES.out + this.extra * 0.4) return;
    this.part = 'går';
    this.heading = Math.PI;
    this.feet = { L: new THREE.Vector3(30.2, this.floor(30, FROM), FROM), R: new THREE.Vector3(33.8, this.floor(33, FROM), FROM) };
    this.gone = 0;
    this.roar = 2;
    this.titan.figure.root.visible = true;
    this.titan.lit = 0;
    for (const b of this.titan.beams) b.mesh.visible = true;
    this.titan.spot.set(32, 0, 24);
    if (!this.world.breach.open) {
      this.world.breach.break();
      const { puffs } = this.world;
      for (let i = 0; i < 26; i++) puffs.puff(32 + (Math.random() - 0.5) * 9, 1 + 26 * Math.random(), WALL.z0 - 1, 5 + 3 * Math.random(), 3.4, (Math.random() - 0.5) * 6, -1.5, -5 - 4 * Math.random());
      game.sound?.from('ras', [32, 8, WALL.z0], { level: 2, rate: 0.8, reach: 30 });
      game.sound?.from('eksplosjon', [32, 8, WALL.z0], { level: 2.2, rate: 0.6, reach: 30 });
      game.shudder(1, 900);
      game.say('It broke through!', 3);
    } else game.say('It is coming!', 2.5);
    game.sound?.from('titanbrol', [32, 20, WALL.z0 + 6], { level: 1.9, reach: 30 });
  }

  walk(delta) {
    this.gone += delta;
    const { swing: w, feet } = this;
    if (w) {
      w.time += delta;
      const t = Math.min(1, w.time / w.long);
      const s = t * t * (3 - 2 * t);
      feet[w.side].lerpVectors(w.from, w.to, s);
      feet[w.side].y = mix(w.from.y, w.to.y, s) + 4.4 * Math.sin(Math.PI * t) ** 0.9;
      this.z = (feet.L.z + feet.R.z) / 2;
      if (t < 1) return;
      this.swing = null;
      this.side = w.side === 'L' ? 'R' : 'L';
      this.city.step(w.to, false, false);
      // Så lenge hviler den før det neste steget. Tiden den har igjen, og hvor langt du er kommet, bestemmer.
      const left = Math.max(1, Math.ceil((this.z - STOP) / LONG * 2));
      const hurry = 1 + 0.35 * this.ride.step;
      this.pause = Math.max(0.05, ((COMES.walk * (this.ride.stalled && !this.caught ? COMES.dead : 1) + this.extra - this.gone) / hurry) / left - 1.05);
      return;
    }
    if ((this.pause -= delta) > 0) return;
    const own = feet[this.side];
    const other = feet[this.side === 'L' ? 'R' : 'L'];
    if (Math.min(own.z, other.z) <= STOP) { if (this.part === 'går') this.raise(); return; }
    const z = Math.max(STOP - 0.5, other.z - LONG);
    // Fra porten og bort til båten.
    const mid = mix(32, this.ride.home.x - 0.5, 1 - smooth(z, STOP, 30));
    const x = mid + (this.side === 'L' ? -1.9 : 1.9);
    this.swing = { side: this.side, time: 0, long: 1.05, from: own.clone(), to: new THREE.Vector3(x, this.floor(x, z), z) };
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
    const { game, feet } = this;
    if (this.swing || Math.min(feet.L.z, feet.R.z) > STOP) { this.gone = COMES.walk; this.walk(delta); }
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
