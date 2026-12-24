// Dag og natt der det er åpent ute. Dagen er blid og varm. Så går sola ned, tåka kommer, og resten kommer med den.
import * as THREE from 'three';
import { shared } from './flater.js';

const [DAY, SUNSET, NIGHT, DAWN] = [35, 18, 150, 14]; // sekunder
const AROUND = DAY + SUNSET + NIGHT + DAWN;
// Lyset ute er bakt som skumring. Dette er hva det ganges med når sola er oppe, når den går ned og om natta.
const NOON = [12.5, 8, 7.2];
const LOW = [8, 2.9, 1.9];
const DARK = [0.3, 0.36, 0.5]; // blått og nesten svart
const DAY_FOG = [0.62, 0.8, 1];
const NIGHT_FOG = [0.1, 0.17, 0.2];
const LOW_FOG = [1, 0.42, 0.2];

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export class DayAndNight {
  // Der det ikke er åpent, er det alltid natt.
  constructor(outdoors) {
    this.outdoors = outdoors;
    this.time = 0;
    this.night = 1;
    this.work();
  }

  // 0 om dagen og 1 om natta. low er hvor langt sola har gått ned.
  work() {
    if (!this.outdoors) { this.day = 0; this.low = 1; return; }
    const t = this.time % AROUND;
    const dawn = t - DAY - SUNSET - NIGHT;
    this.low = dawn > 0 ? 1 - smooth(0, DAWN, dawn) : smooth(DAY - 6, DAY + SUNSET * 0.8, t);
    this.night = smooth(0.62, 1, this.low);
    this.day = 1 - this.night;
  }

  reset() {
    this.time = 0;
    this.work();
    this.use();
  }

  update(delta) {
    this.time += delta;
    this.work();
    this.use();
  }

  use() {
    const { day, low, night } = this;
    shared.uDay.value = day;
    shared.uLow.value = low;
    const sun = mix(NOON, LOW, smooth(0.15, 0.62, low));
    shared.uDaylight.value.set(...mix(sun, DARK, night));
  }

  // Tåka og fargen på den. Om dagen er det bare litt dis langt borte. Om natta kommer den i bølger, og er så tett at noe kan stå ti meter unna.
  fog(thick, colour) {
    if (!this.outdoors) return thick;
    const sky = mix(DAY_FOG, LOW_FOG, smooth(0.2, 0.6, this.low));
    shared.uFogColour.value.setRGB(...mix(sky, mix(colour, NIGHT_FOG, 0.7), this.night), THREE.LinearSRGBColorSpace);
    return 0.004 + 0.012 * smooth(0.2, 0.62, this.low) * this.day + (thick * (3 + 0.7 * Math.sin(this.time * 0.13)) - 0.004) * this.night;
  }
}
