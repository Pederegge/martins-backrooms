// Reprisen: de kuleste øyeblikkene fra sendingen. Mobilen husker selv hvor alle var de siste sekundene, så brillene trenger ikke sende noe ekstra.
// take(d) får meldingen om hvordan det står, fire ganger i sekundet. top() gir de beste øyeblikkene, det beste til slutt. frames i et klipp er meldingene slik de kom ({ t, d }). at(klipp, sekunder) gir meldingen på det tidspunktet, med myke bevegelser og sakte film.
const BEFORE = 5.5, AFTER = 2;   // så mye vises før og etter at det skjedde, i sekunder
const APART = 5;                 // to klipp må være minst så langt fra hverandre
const KEEPS = 12;                // så mange klipp huskes mens sendingen går
const GOOD = 20_000;             // færre nye seere enn dette er ikke noe å vise
export const SLOW = 0.45;        // så sakte går det rundt selve øyeblikket

const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 5;
const mix = (a, b, k) => a.map((v, i) => (i < 2 && typeof v === 'number' && typeof b[i] === 'number' ? v + (b[i] - v) * k : v));
const between = (a, b, k) => a.map((o, i) => (b[i] && near(o, b[i]) ? mix(o, b[i], k) : o));

export class Replay {
  constructor() { this.clear(); }
  clear() { Object.assign(this, { frames: [], open: [], clips: [], word: null, clock: 0 }); }

  take(d, delta) {
    if (!d.g || d.z) return;
    this.clock += delta;
    const f = { t: this.clock, d };
    this.frames.push(f);
    while (this.frames[0].t < this.clock - BEFORE) this.frames.shift();
    for (const c of this.open) c.frames.push(f);
    for (const c of this.open.filter((o) => this.clock - o.at >= AFTER)) this.keep(c);
    this.open = this.open.filter((o) => this.clock - o.at < AFTER);
    const [n, words, gain] = d.y ?? [];
    if (n === undefined || n === this.word) return;
    const first = this.word === null;
    this.word = n;
    if (first || !(gain >= GOOD)) return;
    const last = this.open.at(-1);
    if (last && this.clock - last.at < APART) { if (gain > last.gain) Object.assign(last, { words, gain, at: this.clock }); return; } // det største av dem teller
    this.open.push({ g: d.g, words, gain, at: this.clock, frames: [...this.frames] });
  }

  keep(c) { this.clips = [...this.clips, { ...c, from: c.frames[0].t, long: c.frames.at(-1).t - c.frames[0].t }].sort((a, b) => b.gain - a.gain).slice(0, KEEPS); }

  // Høyst n klipp. Det samme skjer ofte flere ganger, så hvert slag er bare med én gang.
  top(n = 3) {
    for (const c of this.open.splice(0)) this.keep(c);
    const said = new Set();
    return this.clips.filter((c) => !said.has(c.words) && said.add(c.words)).slice(0, n).reverse();
  }
}

// Hvor lenge klippet varer når det går sakte rundt øyeblikket, og bildet ved et tidspunkt.
const slowed = (c) => [Math.max(0, c.at - c.from - 0.9), Math.min(c.long, c.at - c.from + 0.7)];
export const lasts = (c) => { const [a, b] = slowed(c); return c.long + (b - a) * (1 / SLOW - 1); };
export function at(c, seconds) {
  const [a, b] = slowed(c);
  const span = (b - a) / SLOW;
  const t = c.from + Math.min(c.long, seconds < a ? seconds : seconds < a + span ? a + (seconds - a) * SLOW : b + seconds - a - span);
  const i = Math.max(1, c.frames.findIndex((f) => f.t >= t));
  const [x, y] = [c.frames[i - 1], c.frames[i] ?? c.frames[i - 1]];
  const k = y.t > x.t ? Math.max(0, Math.min(1, (t - x.t) / (y.t - x.t))) : 0;
  return { ...x.d, p: between(x.d.p, y.d.p, k), m: between(x.d.m, y.d.m, k), now: Math.abs(t - c.at) < 0.8 }; // now: øyeblikket skjer, og ordene skal vises
}
