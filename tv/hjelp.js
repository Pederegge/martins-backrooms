// Hjelpen underveis: målet når runden starter, og ett hint om gangen første gang noe kan gjøres. Et hint er borte for godt når du har gjort det, og again() henter dem fram igjen.
// start(sted) gir målet. see(d, hand) får meldingen om hvordan det står og kortene på hånden, og svarer med hintet som skal stå nå ({ k, says, near }) eller null.
// did(k) er det som ble gjort (k i meldingen gjor), eller 'oyne' når du bytter til det spilleren ser. near er det hintet peker på: kort, kart, bytte, start, mynter eller seere.
const KEEP = 'apeduction.tv.hjelp';
const REST = 5;      // sekunder fri mellom to hint
const READ = 8;      // så lenge står et hint som bare skal leses
const PLAYS = ['neste', 'en', 'mutant', 'lyd', 'port', 'lys', 'monster'];

const GOALS = {
  arena: 'Drag monsters onto the sand. A great fight, but keep the ape alive!',
  boss: 'One boss after another. Keep the ape alive, and the crowd on its feet!',
  build: 'Monsters steal the coconuts. You build towers, the ape fights!',
  halls: 'The ape is looking for the way out. Make it exciting to watch!',
};

const holds = (hand, ...ks) => ks.some((k) => hand.includes(k));
const fights = (d) => d.x?.s === 'slag';
const HINTS = [
  { k: 'bygg', at: ['build'], near: 'kort', says: 'Drag a tower out to a glowing circle', when: (d) => !d.x.d?.length, acts: ['bygg'] },
  { k: 'klar', at: ['build'], near: 'start', says: 'Ready? Start the wave. More towers can come later', when: (d) => d.x.d?.length > 0 && !fights(d), acts: ['klar'] },
  { k: 'hent', at: ['build'], near: 'kart', says: 'Scrap on the ground! Tell the ape to go and get it', when: (d) => d.x.j?.length > 0, acts: ['hentet'] },
  { k: 'liv', at: ['arena', 'boss', 'halls'], near: 'kort', says: 'The ape is in trouble! Send in the extra life', when: (d, hand) => d.h <= 2 && holds(hand, 'liv'), acts: ['liv'] },
  { k: 'dra', at: ['arena', 'boss'], near: 'kort', says: 'Drag a monster onto the sand. The ape has to fight it', when: (d, hand) => hand.some((k) => k?.startsWith('a_')), acts: PLAYS },
  { k: 'kort', at: ['halls'], near: 'kort', says: 'Tap a card, then tap the map where it should happen', when: () => true, acts: PLAYS },
  { k: 'spak', at: ['arena'], near: 'spak', says: 'Pull the lever for more monsters. Let go before the ape gets hit', when: (d) => fights(d) && Boolean(d.x.q), acts: ['trygt'] },
  { k: 'oyne', at: ['arena', 'boss', 'build'], near: 'bytte', says: 'Tap here to see what the ape sees', when: (d) => fights(d) && !globalThis.document?.querySelector('#oyne')?.hidden, acts: ['oyne'] },
  { k: 'opp', at: ['build'], near: 'kart', says: 'Tap a tower to make it stronger', when: (d) => (d.x.d ?? []).some((o) => o[6] && o[6] <= d.x.g[2]), acts: ['opp'] },
  { k: 'sti', at: ['build'], near: 'kort', says: 'Drag a monster onto a path. Harder waves bring more viewers', when: (d, hand) => d.n > 0 && !fights(d) && hand.some((k) => k?.startsWith('a_')), acts: PLAYS },
  { k: 'mynter', at: ['arena', 'boss', 'build', 'halls'], near: 'mynter', says: 'Monsters cost coins. You get more when more people watch', when: (d) => fights(d) || d.g === 'uendelig' },
  { k: 'seere', at: ['arena', 'boss', 'build', 'halls'], near: 'seere', says: 'Close calls bring viewers. Too easy, and they switch off', when: (d) => fights(d) || d.g === 'uendelig' },
];

export class Help {
  constructor(now = () => performance.now() / 1000) {
    this.now = now;
    try { this.known = new Set(JSON.parse(localStorage.getItem(KEEP)) ?? []); } catch { this.known = new Set(); }
    this.start(null);
  }

  start(place) { Object.assign(this, { place, hint: null, since: 0, free: this.now() + REST }); return GOALS[place] ?? null; }

  see(d, hand = []) {
    if (!this.place) return null;
    const { hint } = this;
    if (hint) {
      if (!hint.acts && this.now() - this.since > READ) this.learnt(hint);
      else if (!hint.when(d, hand)) this.pause(); // ikke lenger mulig, og kommer igjen siden
      return this.hint;
    }
    if (this.now() < this.free) return null;
    this.hint = HINTS.find((o) => o.at.includes(this.place) && !this.known.has(o.k) && o.when(d, hand)) ?? null;
    if (this.hint) this.since = this.now();
    return this.hint;
  }

  // Alt du får til, er lært, også før hintet rakk å komme.
  did(k) { for (const o of HINTS) if (o.at.includes(this.place) && o.acts?.includes(k)) this.learnt(o); }

  learnt(o) { this.known.add(o.k); if (this.hint === o) this.pause(); this.save(); }
  pause() { Object.assign(this, { hint: null, free: this.now() + REST }); }
  again() { this.known.clear(); this.pause(); this.free = 0; this.save(); return GOALS[this.place] ?? null; }
  save() { try { localStorage.setItem(KEEP, JSON.stringify([...this.known])); } catch { /* da kommer de igjen neste gang */ } }
}
