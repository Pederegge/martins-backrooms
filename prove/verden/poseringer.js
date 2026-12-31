// Positurene apene har på scenen i den store butikken, både når du ser på ting og i showet. Se butikkrom.js og moteshow.js.
// Hendene glir selv fra den ene til den neste, se soften() i ape.js. Ingen av dem holder noe foran brystet lenge, for det er tingene du skal se på.

// Hvor hendene er, sett fra en ape på en meter: til siden, opp og fram, og så hvilken vei fingrene peker (ellers opp). Øynene er på rundt 0,7, så der skal det ikke være noen hånd.
// turn er hvor langt den vrir kroppen, og hop hvor høyt den hopper. t er sekundene den har stått slik.
const { sin, abs, max } = Math;
const hip = (s) => [0.23 * s, 0.27, 0.1, -0.7 * s, -0.6, 0.3];
const chest = (s, k) => [0.1 * s, 0.4, 0.2 + 0.13 * max(0, k), -s, 0.35, 0];
export const POSES = [
  (t) => ({ L: [0.38 + 0.06 * sin(t * 7), 0.9, 0.1, 0.5 * sin(t * 7), 1, 0], R: hip(-1) }),                          // vinker
  () => ({ L: [0.4, 0.8, 0.02, -0.8, 0.5, 0], R: [-0.4, 0.8, 0.02, 0.8, 0.5, 0], turn: 0.2 }),                         // viser musklene
  (t) => ({ L: hip(1), R: [-0.36, 0.98 + 0.03 * sin(t * 5), 0.12, -0.4, 1, 0], turn: -0.3 }),                         // en hånd i sida, og peker opp
  () => ({ L: hip(1), R: hip(-1), turn: 0.45 }),                                                                        // hendene i sida, litt på skrå
  (t) => ({ L: chest(1, sin(t * 9)), R: chest(-1, -sin(t * 9)) }),                                                     // slår seg på brystet
  () => ({ L: [0.5, 0.86, 0.06, 1, 0.8, 0], R: [-0.2, 0.5, 0.26, 1, 0.5, 0], turn: -0.2 }),                             // begge armene mot samme side
  (t) => ({ L: [0.34, 0.98, 0.06], R: [-0.34, 0.98, 0.06], hop: 0.06 * abs(sin(t * 6)) }),                            // vant
  () => ({ L: hip(1), R: [-0.3, 0.8, 0.14, 0.9, 0.35, 0.1], turn: 0.15 }),                                              // hilser
  () => ({ L: [0.52, 0.5, 0.1, 1, 0.1, 0.2], R: [-0.52, 0.5, 0.1, -1, 0.1, 0.2], turn: 0.1 }),                          // armene ut
  (t) => ({ L: hip(1), R: [-0.2, 0.46 + 0.02 * sin(t * 6), 0.46, 0.1, 0.05, 1], turn: -0.15 }),                        // peker på deg
];

// Der hånda skal være i verden, for en ape som er size meter.
export function handAt(ape, [x, y, z, ...way], size) {
  const at = ape.spot(x * size, y * size, z * size);
  if (way.length) at.way = ape.spot(...way).sub(ape.spot(0, 0, 0)).normalize();
  return at;
}

const [LONG, REST] = [3.2, 1.8];        // sekunder i hver positur, og hvilen mellom to
const RAIN = 3;                         // så mange positurer er det mellom hver skur med blitser

// Holder styr på hvilken positur apen har. Den tar dem i ny rekkefølge hver gang, og aldri den samme to ganger på rad.
export class Poser {
  constructor() { Object.assign(this, { time: 0, turn: 0, hop: 0, count: 0, left: [], now: null }); }

  next() {
    if (!this.left.length) this.left = POSES.map((_, i) => i).filter((i) => i !== this.now).sort(() => Math.random() - 0.5);
    this.now = this.left.pop();
    this.time = 0;
    this.count++;
  }

  // on er usant når hendene trengs til noe annet. Svaret er positur nå, eller ingenting når den hviler. snap kalles når det er på tide med blitser.
  update(delta, on, snap) {
    this.time += delta;
    if (!on) this.time = Math.max(this.time, LONG);
    else if (this.now === null || this.time > LONG + REST) { this.next(); if (this.count % RAIN === 1) snap?.(); }
    const pose = on && this.time < LONG ? POSES[this.now](this.time) : null;
    this.turn += ((pose?.turn ?? 0) - this.turn) * Math.min(1, delta * 5);
    this.hop = pose?.hop ?? 0;
    return pose;
  }
}
