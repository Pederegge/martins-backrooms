// Å bygge sammen i den store jungelen. Alle i rommet er på besøk hos den som åpnet det, og ser og bygger på basen til den.
// Den som eier basen, avgjør: gjestene setter opp og tar ned hos seg selv med en gang og sier fra til eieren, som sier fra til resten. Ble det uenighet, kommer hele basen på nytt.
// Det er også like sent på dagen hos alle, og det en av dere hogger, er borte hos de andre. Den som hogger, får det.
// Basen lagres bare hos eieren. Din egen ligger urørt mens du er på besøk, og står der når du går ut av rommet.
import { BUILDING } from './bygging.js';
import { NAMES } from './rom.js';

const PLACE = 'jungel';
const PIECE = 100;          // deler i hver melding når hele basen sendes. Tjenesten tar ikke imot mer enn 4000 tegn i en melding
const CHECK = 5;            // sekunder mellom hver gang eieren sier hvordan basen ser ut
const ASK = 3;              // sekunder før en gjest spør på nytt
const GONE = 25;            // så lenge venter vi på en eier som mistet nettet, før en annen tar over. Lenger enn rommet bruker på å koble til igjen
const MOVES = new Set(['dor', 'lykt']);

// Et tall for hvordan basen ser ut. Er det likt hos to, er basene like.
function markOf(hut) {
  let mark = hut.parts.size;
  for (const [id, p] of hut.parts) { let n = Math.imul(id ^ (p.open ? 0x5bd1e995 : 0), 0x9e3779b1); n = Math.imul(n ^ (n >>> 15), 0x85ebca6b) ^ p[0].charCodeAt(0) * 131 ^ p[4]; mark = (mark + (n ^ (n >>> 13))) | 0; }
  return mark;
}

export class Builds {
  constructor(together) {
    Object.assign(this, { together, room: together.room, owner: null, lost: 0, hut: null, away: true, ready: false, theirs: new Set(), wait: 0, said: 0, off: 0, askedFor: 0, guest: false, wasMine: false, pieces: [] });
    const { room } = this;
    room.on('inne', ({ back }) => this.enter(back));
    room.on('kom', ({ seat }) => { if (this.mine) this.tellOwner(seat); });
    room.on('borte', ({ seat }) => { if (seat === this.owner && room.inside) { if (room.open) this.takeOver(); else { this.lost = GONE; this.away = true; } } });
    room.on('ut', () => { this.owner = null; });
    room.hear('eier', (d, seat) => this.owned(seat));
    room.hear('eier?', (_, seat) => { if (this.mine) this.tellOwner(seat); });
    room.hear('bygg?', (_, seat) => { if (this.mine) this.sendAll(seat); });
    room.hear('bygg', (d, seat) => { if (seat === this.owner) this.take(d); });
    room.hear('endre', (d, seat) => { if (this.mine) this.asked(d, seat); else if (seat === this.owner && this.ready) this.follow(d); });
    room.hear('gong', () => { if (this.here?.night) this.here.night.strike(0.7, false); });
    room.hear('hogd', (d) => { if (BUILDING && Number.isInteger(d?.i)) this.here?.gathering?.taken(d.i, d.w); });
    room.hear('merke', (d, seat) => { if (seat === this.owner) this.compare(d); });
  }

  get mine() { return this.room.inside && this.owner === this.room.seat; }

  get visiting() { return this.room.state !== 'ute' && this.owner !== this.room.seat; }

  get nameOfOwner() { return this.room.people.has(this.owner) ? this.room.nameOf(this.owner) : NAMES[this.owner]?.name ?? 'your friend'; }

  // --- Hvem som eier basen ---

  enter(back) {
    const { room } = this;
    if (room.open) { this.takeOver(); return; }
    if (back && this.wasMine) { this.owner = room.seat; this.tellOwner(); } else this.owner = room.alone ? room.seat : null;
    this.wait = 0;
    this.ready = false;
  }

  // I en åpen jungel er det alltid basen til den som kom først. Går den, er det den nestes.
  takeOver() {
    Object.assign(this, { owner: this.room.boss, lost: 0, ready: false, wait: 0 });
    if (this.mine) this.tellOwner();
  }

  tellOwner(to) { this.room.tell('eier', { her: Boolean(this.hut) }, to); }

  // Bare eieren selv sier fra. Er den forrige der fortsatt, får ingen andre ta over.
  owned(seat) {
    if (this.owner === seat) { this.lost = 0; return; }
    if (this.owner !== null && !this.lost && this.room.people.has(this.owner)) return;
    if (this.mine) return;
    Object.assign(this, { owner: seat, lost: 0, ready: false, wait: 0 });
  }

  // --- Hos eieren ---

  async sendAll(to) {
    const { room } = this;
    const all = this.hut ? this.hut.dump().parts : (await import('./hytte.js')).stored().parts; // hentes først når den trengs, for den er tung
    const { hut } = this;
    if (!this.mine) return;
    // Hvem som har satt opp hva, og hva som er åpent, går i egne biter, ellers blir den siste for stor.
    const theirs = [...this.theirs];
    const open = this.opened();
    const many = Math.max(1, ...[all, theirs, open].map((l) => Math.ceil(l.length / PIECE)));
    const piece = (l, n) => l.slice(n * PIECE, (n + 1) * PIECE);
    for (let n = 0; n < many; n++) room.tell('bygg', { n, many, parts: piece(all, n), open: piece(open, n), theirs: piece(theirs, n), ...(n === many - 1 && { her: Boolean(hut) }) }, to);
  }

  opened() { return this.hut ? [...this.hut.parts].filter(([, p]) => p.open).map(([id]) => id).slice(0, 200) : []; }

  // En gjest har gjort noe. Den får sette opp nytt, ta ned det gjestene har satt opp, reparere, og åpne og lukke.
  asked(d, seat) {
    if (!this.mates(seat) || !this.allowed(d) || !this.follow(d)) { this.sendAll(seat); return; }
    for (const other of this.room.people.keys()) if (other !== seat) this.room.tell('endre', d, other);
  }

  // I en åpen jungel er det bare laget som bygger. Er du ikke på laget til eieren, er du på besøk og kan se.
  mates(seat) { return !this.room.open || this.room.people.get(seat)?.lag === true; }

  allowed(d) {
    if (!this.hut) return false;
    if (d?.do === 'add') return true;
    if (d?.do === 'drop') return this.theirs.has(d.id);
    return d?.do === 'use' || (d?.do === 'hurt' && d.hurt === 0);
  }

  // --- Hos alle ---

  // Gjør det en annen har gjort.
  follow(d) {
    const { hut } = this;
    if (!hut || !BUILDING || !d || typeof d !== 'object') return false;
    const part = hut.parts.get(d.id);
    if (d.do === 'use' && !MOVES.has(part?.[0])) return false;
    if (!hut.apply(d)) return false;
    if (d.do === 'add') this.theirsToo(d);
    if (d.do === 'drop') this.theirs.delete(d.id);
    const at = d.do === 'add' ? hut.parts.get(hut.idOf(d.part))?.pose.at : part?.pose.at;
    if (at && d.do !== 'hurt') this.together.game.sound?.from(d.do === 'add' ? 'bygg-legg' : 'knirk', [...at], { level: 0.7, rate: d.do === 'add' ? 0.95 + 0.1 * Math.random() : 1.4, reach: 4 });
    return true;
  }

  // Det gjestene setter opp, kan gjestene også ta ned. by er med når det er eieren selv som bygget det.
  theirsToo(d) { if (d.by !== 'eier') this.theirs.add(this.hut.idOf(d.part)); }

  // Noe er endret her.
  changed(d) {
    if (this.mine) {
      if (d.do === 'drop') this.theirs.delete(d.id);
      if (!this.room.alone) this.room.tell('endre', d.do === 'add' ? { ...d, by: 'eier' } : d);
    } else if (this.visiting && this.ready) {
      if (d.do === 'add') this.theirsToo(d);
      if (d.do === 'drop') this.theirs.delete(d.id);
      this.room.tell('endre', d, this.owner);
    }
  }

  // Kan du sette opp, eller ta ned denne?
  may(part) {
    if (!this.visiting) return true;
    const { game } = this.together;
    const why = !this.mates(this.owner) ? 'Only their team\ncan build here.' : !this.ready || this.away || this.lost ? `Wait for ${this.nameOfOwner}\nto come to the jungle.` : part && !this.theirs.has(this.hut.idOf(part)) ? `Only ${this.nameOfOwner}\ncan take that down.` : '';
    if (why && this.said <= 0) { this.said = 3; game.say(why, 2.5); }
    return !why;
  }

  // --- Hos gjestene ---

  take(d) {
    const { hut } = this;
    if (!hut || !this.visiting || !Array.isArray(d?.parts) || !Number.isInteger(d.n)) return;
    if (d.n === 0) this.pieces = [];
    if (d.n !== this.pieces.length) return; // en bit fra en sending vi ikke så starten på
    const list = (l) => (Array.isArray(l) ? l : []);
    this.pieces.push({ parts: d.parts, open: list(d.open), theirs: list(d.theirs) });
    if (d.n !== d.many - 1) return;
    const { pieces } = this;
    this.pieces = [];
    hut.load({ v: 2, parts: BUILDING ? pieces.flatMap((p) => p.parts) : [] });
    for (const id of pieces.flatMap((p) => p.open)) if (MOVES.has(hut.parts.get(id)?.[0])) hut.apply({ do: 'use', id, open: true });
    this.theirs = new Set(pieces.flatMap((p) => p.theirs));
    this.away = d.her !== true;
    if (!this.ready) this.together.cheer(`${this.nameOfOwner}'s jungle.\n${this.away ? 'Wait for them to come here.' : this.mates(this.owner) && BUILDING ? 'Build together!' : 'Look around and play!'}`);
    this.ready = true;
    this.off = 0;
  }

  // Er basen her blitt ulik den hos eieren to ganger på rad, hentes den på nytt. Den første kan være noe som er på vei.
  compare(d) {
    this.away = d?.her !== true;
    if (Array.isArray(d?.kl) && this.guest) this.here?.night.follow(d.kl);
    if (!this.hut || !this.ready || this.away) return;
    this.off = d.mark === markOf(this.hut) ? 0 : (this.off ?? 0) + 1;
    if (this.off > 1) { this.off = 0; this.room.tell('bygg?', 0, this.owner); }
  }

  // --- Hvert bilde ---

  update(delta) {
    const { room, together: { game } } = this;
    this.said -= delta;
    const chapter = game.bane?.key === PLACE ? game.quest?.chapter : null;
    const hut = chapter?.hut ?? null;
    this.here = hut ? chapter : null;
    if (hut !== this.hut) this.arrive(hut);
    if (room.inside) this.wasMine = this.mine; else if (room.state === 'ute') this.wasMine = false;
    this.host(Boolean(this.hut && this.visiting));
    if (!room.inside || (room.open && room.place !== PLACE)) return;
    if (this.lost && (this.lost -= delta) <= 0) { this.lost = 0; this.owner = room.leads ? room.seat : null; if (this.mine) this.tellOwner(); this.ready = false; }
    this.wait -= delta;
    if (this.wait > 0) return;
    if (this.owner === null) { this.wait = ASK; room.tell('eier?', 0); if (room.leads && this.askedFor++ > 2) { this.owner = room.seat; this.tellOwner(); } return; }
    this.askedFor = 0;
    if (this.mine) { this.wait = CHECK; if (!room.alone) room.tell('merke', { her: Boolean(this.hut), mark: this.hut ? markOf(this.hut) : 0, ...(this.hut && { kl: this.here.night.clock }) }); } else if (this.hut && !this.ready && !this.lost) { this.wait = ASK; room.tell('bygg?', 0, this.owner); }
  }

  arrive(hut) {
    if (this.hut) this.hut.onChange = this.hut.may = null;
    this.hut = hut;
    this.guest = false;
    this.ready = false;
    this.wait = 0;
    if (hut) Object.assign(hut, { onChange: (d) => this.changed(d), may: (part) => this.may(part) });
    if (!hut) { this.pieces = []; return; }
    const { night, gathering } = this.here;
    night.onStrike = () => { if (!this.room.alone) this.room.tell('gong', 0); };
    gathering.onTaken = (i, w) => { if (!this.room.alone) this.room.tell('hogd', { i, w }); };
  }

  // Gjest eller hjemme: bytter mellom basen til den andre og din egen.
  host(guest) {
    const { hut } = this;
    if (!hut || guest === this.guest) return;
    this.guest = guest;
    this.theirs.clear();
    if (guest) { hut.kept = false; this.ready = false; this.wait = 0; return; }
    hut.load(hut.saved());
    hut.kept = BUILDING;
  }
}
