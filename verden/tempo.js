// Klokka følger spilleren. Den som er rask, får mindre tid neste gang, og den som strever, får mer, så de fleste
// kommer seg ut i det siste minuttet. Tidene ligger bare på enheten.
import { HURRY, SPARE } from './lett.js';

const STORE = 'chimps.tempo';
const USUAL = 0.8;          // så stor del av tiden i lett.js regner vi med at en vanlig spiller bruker
const PACE = [0.55, 1.5];   // så rask og så treg kan du være
const STEADY = 1.3;         // meter i sekundet når du går eller drar deg fram, med litt leting
const BEND = 1.5;           // veien er så mye lengre enn luftlinjen

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } };

export class Tempo {
  constructor() {
    const { pace = 1, own = {} } = read();
    this.known = Object.keys(own).length > 0;
    this.pace = Number.isFinite(pace) ? clamp(pace, ...PACE) : 1; // under 1 er raskere enn vanlig
    this.own = own;                                               // sekundene du brukte sist på hver bane
    this.key = null;
  }

  // Du kommer til en bane. Svarer med sekundene klokka skal begynne på.
  begin(key, usual) {
    Object.assign(this, { key, usual, used: 0 });
    const own = Number.isFinite(this.own[key]) ? this.own[key] : usual * USUAL * Math.max(this.pace, (1 + this.pace) / 2); // er du rask, er det ikke sikkert en ny bane er like lett for deg
    this.spare = SPARE(key);
    this.guess = clamp(own, usual * PACE[0] * USUAL, usual * PACE[1] * USUAL);
    return this.known ? Math.round((this.guess + this.spare) / 15) * 15 : usual; // første gang vet vi ingenting, og da er klokka snill
  }

  // Så fort klokka går akkurat nå, der 1 er vanlige sekunder. done er hvor mye av banen som er gjort, fra 0 til 1.
  // Ligger du bak, går den litt saktere, og ligger du foran, litt fortere. Forskjellen er for liten til å merkes.
  rate(delta, left, done) {
    this.used += delta;
    if (done === null || done >= 1) return 1;
    const whole = done > 0 ? (this.guess + this.used / done) / 2 : Math.max(this.guess, this.used * 1.3);
    const rest = Math.max(20, whole - this.used);
    return clamp((left - this.spare) / rest, 0.75, 1.2);
  }

  // Porten er åpen. Uansett hvor mye tid du hadde til overs, er det nå bare så vidt nok til å komme fram.
  // metres er luftlinjen, og walk er veien gjennom gangene hvis vi kjenner den.
  last(left, metres, walk = 0) {
    const need = clamp(Math.max(metres * BEND, walk) / STEADY + 25, 45, 130);
    return clamp(left, need, Math.max(need, HURRY + 5));
  }

  // Du kom deg videre.
  finish() {
    if (!this.key) return;
    this.own[this.key] = Math.round(this.used);
    this.pace = clamp((this.pace + this.used / (this.usual * USUAL)) / 2, ...PACE);
    this.key = null;
    this.known = true;
    try { localStorage.setItem(STORE, JSON.stringify({ pace: +this.pace.toFixed(2), own: this.own })); } catch { /* da husker vi det bare til du lukker spillet */ }
  }
}
