// Gangen på skjerm: farten kommer og går mykt, hoppet tåler at du trykker litt for tidlig eller sent, og bildet lever litt.
// Bare for datamaskin. I brillene er det armene og stikka som bestemmer, og der skal bildet aldri røres.
import { setting } from './innstillinger.js';

const START = 22;     // meter i sekundet, per sekund: slik kommer du i gang. Full gang etter et drøyt tidels sekund
const STOP = 34;      // slik stopper og snur du, litt fortere enn du starter
const AIR = 0.35;     // så mye av det har du i lufta. Farten du hoppet med, blir med deg
const WET = 0.3;      // og så mye i vannet
const EARLY = 0.15;   // sekunder et hopp venter på at du skal lande
const LATE = 0.12;    // og så lenge etter kanten kan du ennå hoppe
const TURN = 2.5;     // radianer i sekundet med piltastene
const NOD = 1.5;
const TURNING = [11, 26]; // radianer i sekundet, per sekund: når du begynner å snu deg, og når du slipper
const BOB = [0.008, 0.019]; // meter bildet går opp og ned når du går, og når du løper
const DIP = 0.018;    // meter knærne gir etter, for hver meter i sekundet du lander med
const CLIMBS = 7;     // meter i sekundet, per sekund, når du begynner å klatre

const toward = (now, goal, most) => now + Math.max(-most, Math.min(most, goal - now));

export class ScreenGait {
  constructor() { this.reset(); }

  reset() { Object.assign(this, { x: 0, z: 0, turn: 0, nod: 0, pressed: 0, footing: 0, held: false, offset: 0, phase: 0, dip: 0, dipping: 0, bob: 0, climb: 0, airborne: false }); }

  stop() { this.x = this.z = 0; }

  // Farten du får, når du vil ha x og z.
  walk(delta, x, z, wet) {
    const braking = x * this.x + z * this.z < 0.9 * (this.x * this.x + this.z * this.z);
    const most = (braking ? STOP : START) * (wet ? WET : this.airborne ? AIR : 1) * delta;
    const [ox, oz] = [x - this.x, z - this.z], off = Math.hypot(ox, oz);
    const k = off > most ? most / off : 1;
    this.x += ox * k;
    this.z += oz * k;
    return this;
  }

  // Du traff noe. Farten rett inn i det blir borte, resten fortsetter langs det.
  hit(x, z) {
    const off = Math.hypot(x, z);
    if (off < 0.001) return;
    const into = Math.min(0, (this.x * x + this.z * z) / off);
    this.x -= (into * x) / off;
    this.z -= (into * z) / off;
  }

  // Piltastene. Et kort trykk er en liten bit, og holder du inne, kommer farten.
  look(delta, turn, nod) {
    const step = (now, goal) => toward(now, goal, TURNING[Number(Math.abs(goal) < Math.abs(now) || goal * now < 0)] * delta);
    this.turn = step(this.turn, turn * TURN * setting('look'));
    this.nod = step(this.nod, nod * NOD * setting('look'));
    return [this.turn * delta, this.nod * delta];
  }

  // Skal du hoppe nå? down er tasten, grounded om du står på noe, og rising om du alt er på vei opp.
  jumps(delta, down, grounded, rising) {
    this.pressed = down && !this.held ? EARLY : Math.max(0, this.pressed - delta);
    this.held = down;
    this.footing = rising ? 0 : grounded ? LATE : Math.max(0, this.footing - delta);
    if (!this.pressed || !this.footing) return false;
    this.pressed = this.footing = 0;
    return true;
  }

  climbing(delta, on, most) { return this.climb = on ? toward(this.climb, most, CLIMBS * delta) : 0; }

  landed(speed) { if (speed > 2) this.dipping = Math.min(0.13, DIP * speed); }

  // Så mye høyere eller lavere øynene er enn de ellers ville vært. Endrer seg aldri i rykk.
  sway(delta, moved, grounded) {
    const on = setting('motion') > 0, pace = grounded ? moved : 0;
    this.phase = pace > 0.3 ? (this.phase + delta * (5.4 + 1.5 * pace)) % (2 * Math.PI) : this.phase;
    const much = !on || pace < 0.3 ? 0 : BOB[0] + (BOB[1] - BOB[0]) * Math.max(0, Math.min(1, (pace - 2.5) / 1.5));
    this.bob += (much - this.bob) * Math.min(1, delta * 9);
    this.dipping = Math.max(0, this.dipping - delta * 0.75);
    this.dip += ((on ? this.dipping : 0) - this.dip) * Math.min(1, delta * 22);
    return this.offset = this.bob * Math.sin(this.phase) - this.dip;
  }
}
