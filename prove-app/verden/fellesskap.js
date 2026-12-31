// Venner i den samme modusen over nett, og hvem av dem som leder. Den som kom først til banen, leder: der kjøres reglene og apene, og de andre viser det samme.
// Hver modus har sin egen utgave: duellnett.js for Gun Ape PvP og monsternett.js for Be the monster.
// I meldingene er en spiller s og plassen i rommet. Her hos oss heter en venn p og plassen, og du det modusen kaller deg.
import { NAMES } from './rom.js';

const ASK = 1.5;   // sekunder en som nettopp kom, venter på å få høre hvem som leder
const GONE = 4;    // så lenge uten et ord før en venn ikke lenger kan lede
export const DROPPED = 20; // og så lenge før den er ute av runden. Den som går ut selv, sier fra med en gang
const BEAT = 1;    // sekunder mellom hver gang vi sier at vi er her

export const short = (x) => Math.round(x * 100) / 100;
export const number = (x, low, high, or = low) => (Number.isFinite(x) ? Math.min(high, Math.max(low, x)) : or);

export class Fellowship {
  // kind er navnet på meldingene, me hva du heter i reglene, Pal en venn i denne modusen, og fits sier om et sted er en bane her.
  constructor(game, { kind, me, Pal, fits }) {
    const { room } = game.together;
    Object.assign(this, { game, room, kind, me, Pal, fits, peers: new Map(), pals: [], leads: true, claim: false, term: 0, boss: null, age: 0, quiet: ASK, beat: 0, kept: new Map(), asked: new Map(), said: '', moving: false });
    this.off = [
      room.hear(kind, (d, seat) => { if (d && typeof d === 'object') this.take(d, seat); }), room.on('borte', ({ seat }) => this.lose(seat)), room.on('kom', () => { this.beat = 0; }),
      room.on('inne', () => { Object.assign(this, { claim: false, term: 0, quiet: ASK, beat: 0 }); }), // var du borte et øyeblikk, leder en annen nå
    ];
  }

  // --- Det hver modus svarer på selv ---

  get ground() { return ''; }          // hvilken bane du er på, som «uendelig:4711»
  get settled() { return false; }      // er dere så godt i gang at ingen skal flyttes?
  get gist() { return {}; }            // det de andre skal vite om deg med en gang det endrer seg
  get more() { return {}; }            // og det som kan vente til neste gang
  met() {}                             // en venn sa hvordan det står til
  heard() {}                           // alt annet en venn på denne banen sier
  travel() {}                          // gå til den andre banen
  inherit() {}                         // den som ledet, er borte, og nå leder du
  demote() {}                          // en annen leder
  enlist() {}                          // de som er her, skal være med i reglene

  // --- Felles ---

  get company() { return this.pals.length > 0; }

  // Har du pause?
  get resting() { return Boolean(this.game.light); }

  // Er det for tidlig å si om noen andre leder?
  get asking() { return this.room.inside && !this.room.alone && !this.company && this.quiet > 0; }

  // spy er TV-sjefen som ser gjennom øynene dine, se tvsjef.js. Den får det samme som vennene.
  tell(a, more = {}, to) { if (to === undefined) this.spy?.(a, more); this.room.tell(this.kind, { a, ...more }, to); }

  wire(id) { return id === this.me ? `s${this.room.seat}` : /^p\d$/.test(id) ? `s${id[1]}` : id; }

  local(w) { return w === `s${this.room.seat}` ? this.me : /^s\d$/.test(w) ? `p${w[1]}` : w; }

  update(delta) {
    const { room, peers } = this;
    this.age += delta;
    this.quiet -= delta;
    for (const [seat, p] of [...peers]) {
      p.heard += delta;
      if (p.heard > DROPPED || !room.people.has(seat)) this.lose(seat);
      else if (p.heard > GONE) Object.assign(p, { resting: true, claim: false });
    }
    this.sort();
    for (const pal of this.pals) pal.update(delta);
    if (!room.inside || room.alone) { this.claim = room.inside; return; }
    const { gist } = this;
    const now = `${JSON.stringify(gist)}${this.claim}${this.resting}`;
    if ((this.beat -= delta) < 0 || now !== this.said) {
      this.beat = BEAT;
      this.said = now;
      this.tell('her', { g: this.ground, c: this.claim, z: this.resting ? 1 : 0, n: this.term, o: short(this.age), ...gist, ...this.more });
    }
    if (this.leads && this.company) this.lead(delta);
  }

  sort() {
    const { peers, room } = this;
    const same = [...peers.values()].filter((p) => p.ground === this.ground);
    const better = (a, b) => (a.term !== b.term ? a.term > b.term : a.seat < b.seat);
    const best = same.filter((p) => p.claim).reduce((a, b) => (!a || better(b, a) ? b : a), null);
    const me = { seat: room.seat, term: this.term };
    if (best && this.claim && better(best, me)) this.claim = false;
    // Den som har pause, overlater ledelsen til en som spiller, så runden ikke står stille for de andre.
    const awake = same.filter((p) => !p.resting);
    if (this.resting && awake.length) this.claim = false;
    // Ingen leder. Da er det den med den laveste plassen som gjør det.
    const others = this.resting ? same : awake;
    if (!best && !this.claim && !(this.resting && awake.length) && room.inside && (this.quiet < 0 || room.alone) && others.every((p) => p.seat > room.seat)) { this.claim = true; this.term++; }
    this.boss = this.claim ? null : best?.seat ?? null;
    this.pals = same;
    const was = this.leads;
    this.leads = this.claim || !same.length;
    if (this.leads && !was) { this.beat = 0; this.inherit(); }
    if (!this.leads && was) this.demote();
    if (this.leads) this.enlist();
  }

  lose(seat) {
    this.peers.get(seat)?.dispose();
    this.peers.delete(seat);
  }

  // Alle skal til en annen bane.
  go(ground) {
    if (this.moving || this.game.trip || !this.fits(ground)) return;
    this.moving = true;
    this.travel(ground);
  }

  take(d, seat) {
    if (d.a === 'gikk') { this.lose(seat); return; }
    if (d.a === 'her') { this.meet(d, seat); return; }
    const pal = this.peers.get(seat);
    if (!pal || pal.ground !== this.ground) return;
    this.heard(d, seat, pal);
    this.spy?.(d.a, d);
  }

  meet(d, seat) {
    if (!this.fits(d.g) || !NAMES[seat]) return;
    let p = this.peers.get(seat);
    if (!p) {
      this.peers.set(seat, p = new this.Pal(this, seat));
      this.beat = 0; // si fra med en gang at vi er her
    }
    Object.assign(p, { heard: 0, ground: d.g, claim: d.c === true, resting: d.z === 1, term: number(d.n, 0, 1e6) });
    this.met(p, d, seat);
    if (d.g === this.ground) return;
    // Dere er på hver deres bane. Den som kom sist, går til den andre.
    const older = number(d.o, 0, 1e6) - this.age;
    if (!this.settled && (older > 0.7 || (older > -0.7 && seat < this.room.seat))) this.go(d.g);
  }

  // Spør ikke om det samme i hvert bilde.
  may(what) {
    if (this.boss === null || this.age - (this.asked.get(what) ?? -9) < 0.5) return false;
    this.asked.set(what, this.age);
    return true;
  }

  dispose() {
    if (this.room.inside && !this.room.alone) this.tell('gikk');
    for (const f of this.off) f();
    for (const seat of [...this.peers.keys()]) this.lose(seat);
  }
}
