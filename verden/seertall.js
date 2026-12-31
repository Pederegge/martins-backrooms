// Seertallet til TV-sjefen: hvor mange som ser på apen akkurat nå, og hvorfor det går opp eller ned. Se tvsjef.js og tvganger.js.
// Bak tallet ligger spenningen, fra 0 til 100. Fare gir seere, og aller mest når apen så vidt klarer seg. Både kjedelig og brutalt gjør at folk slår over.
// Alle tallene står her øverst, så de er lette å endre etter en prøve hjemme.

const CROWD = { least: 60_000, most: 10_000_000 }; // seere ved 0 og 100. Hvert trinn ganges, så det er mye lenger fra 1 til 2 millioner enn fra 100 000 til 200 000
const FIRST = 20;                    // så spennende er det når sendingen begynner, rundt 170 000 seere
const FADES = 0.016;                 // så stor del av spenningen som blir borte i sekundet. Et høyt tall er derfor vanskelig å holde på
const SPREADS = 2.2;                 // sekunder før et øyeblikk har nådd ut til seerne

const STEEP = 0.78;                  // så mye mindre gir alt som er bra når spenningen er 100. Da skal det mer til

// Poeng i sekundet mens det varer.
const FLOWS = {
  chase: 1.5, more: 0.45,            // et monster er etter noen, og for hvert monster til
  close: 1.8, reach: 2.6,            // og så mye til når det er nærmere enn dette, i meter
  thrill: 1.5,                       // ganges med dette når det bare er ett liv igjen
  hurry: 0.9, short: 20,             // lite tid igjen, og hvor mange sekunder det er
  dark: 0.5,
  stale: 18, worn: 0.35,             // varer den samme jakten lenger enn dette, er det bare så mye igjen av den
  quiet: 12, dull: -0.7, dead: 25, off: -1.5, // sekunder uten at noe skjer, og hvor fort de slår over da
};

// Poeng for det som skjer.
const MOMENTS = {
  hair: [13, 'Escaped by a hair!'], away: [7, 'They got away!'], fight: [8, 'They hit back!'],
  caught: [5, 'Caught live on TV!'], again: [-12, 'Caught again. Too brutal'],
  floor: [7, 'A new floor!'], last: [15, 'Made it at the last second!'], late: [22, 'Out after the time was up!'], easy: [-7, 'That floor was too easy'],
  final: [10, 'What a finale!'], early: [-18, 'The show ended too soon'],
  gold: [5, 'The golden coconut!'],
  fresh: [2, 'Something new!'], same: [-4, 'The same trick again'],
  saved: [11, 'A second chance!'], spoilt: [-6, 'They did not need help'], clock: [6, 'Just enough time!'], armed: [5, 'Now they can fight!'], friend: [6, 'A friend came back!'], monster: [8, 'What IS that thing?'], alarm: [7, 'They stepped on the alarm!'], slip: [8, 'It slipped on a banana!'], spooky: [3, 'What was THAT noise?'], evolve: [5, 'The monsters changed!'],
  even: [13, 'What a fight! Dead even'], brink: [19, 'Won it with one life left!'], soft: [-8, 'That was too easy'], cruel: [-9, 'That was too cruel'], down: [2.5, 'Down it goes!'], golden: [6, 'They beat the superstar!'], boss: [18, 'THE BOSS IS DOWN!'],
  dodge: [3.5, 'Missed by a hair!'], block: [3, 'Blocked it!'], walk: [4, 'Here they come!'], extra: [4, 'One more? Oh no!'], rage: [5, 'Now they are ANGRY!'], card: [5, 'A power card!'],
  combo: [8, 'Combo!'],
  thief: [4, 'Stop, thief!'], rescued: [9, 'They got the coconut back!'], stolen: [5, 'A coconut is gone!'], robbed: [-10, 'Gone again. Too brutal'], lastnut: [19, 'Saved the last coconuts!'], crowned: [9, 'THE BOSS IS DOWN!'], tip: [4, 'More bananas to build with!'], epic: [20, 'THEY MADE IT TO SUNRISE!'],
  dared: [12, 'They handled WILD!'], broke: [16, 'THEY BROKE THE LEVER!'],
  ads: [-6, 'Nobody likes ads'], cut: [-11, 'Ads in the middle of a chase!'], roar: [3, 'The crowd goes wild!'], canned: [-1, 'Nobody else is cheering'],
};
const NEAR = 2.2;                    // så nær må det ha vært for at det var så vidt, i meter
const RAN = 2.5;                     // sekunder en jakt må vare for å telle
const BRUTAL = 35;                   // blir de tatt igjen før det har gått så mange sekunder, er det for mye
const SOON = 90;                     // og er alt over før dette, var det for kort
const CHEERS = 5;                    // så lenge etter noe bra virker jubelen

// Seertallet som må til før TV-sjefen får prøve noe nytt. Det den har fått, beholder den.
export const OPENS = { lyd: 230_000, liv: 300_000, skall: 400_000, fart: 500_000, alarm: 600_000, roer: 750_000, venn: 1_000_000, sans: 1_500_000, mutant: 2_000_000 };
export const NEXT = 2_500_000;       // og for trinn to av utviklingen

const crowd = (heat) => CROWD.least * (CROWD.most / CROWD.least) ** (heat / 100);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Ratings {
  // owns er det Produsenten har fra før, og da er det åpent fra start.
  constructor({ first = FIRST, owns = [], opens = OPENS } = {}) {
    this.opens = opens;
    Object.assign(this, { heat: first, pool: 0, drift: 0, best: 0, open: new Set(owns), sum: 0, tricks: [], word: null, count: 0, clock: 0, cheer: 0 });
    this.fresh();
  }

  // Alt som gjelder én runde.
  fresh() {
    // Boka over sendingen: hva som skjedde, hvor mange ganger, og hvor mange seere det ga til sammen.
    this.book = { r: Math.random().toString(36).slice(2, 9), t: 0, b: 0, m: 0, e: 1, x: 0, l: {} };
    this.sum = 0;
    Object.assign(this, { done: false, told: false, bored: 0, left: 0, quiet: 0, chase: 0, chases: new Map(), taken: -99, spared: 0, time: 0, lives: null, fruit: null, floor: null, thrills: 0, late: false });
  }

  get viewers() { return crowd(Math.max(0, Math.min(100, this.heat + this.drift))); }
  // Det nettsiden viser: seere nå, det beste til nå, og siste grunn med hvor mange det gjaldt.
  get news() { return { f: [Math.round(this.viewers), Math.round(this.best)], y: this.word }; }
  // Annonsørene betaler etter hvor mange som ser på. Mye å gå på når det går bra, og litt uansett.
  get pays() { return 0.5 + this.heat / 70; }

  get room() { return 1 - STEEP * this.heat / 100; }

  has(k) { return !this.opens[k] || this.open.has(k); }

  // Noe skjedde. Det tar litt tid før det synes på tallet.
  moment(what, times = 1, name = null) {
    const [points, said] = MOMENTS[what];
    const words = name ?? said;
    const change = points * times * (points > 0 ? this.room * (this.worth ?? 1) : 1); // worth er at det er vanskeligere, og da er det mer å heie på
    this.pool += change;
    if (points > 5) this.cheer = CHEERS;
    if (change > 0) this.quiet = 0;
    const gained = crowd(Math.max(0, Math.min(100, this.heat + change))) - crowd(this.heat);
    const line = this.book.l[what] ??= [0, 0];
    line[0]++;
    line[1] += Math.round(gained);
    this.says(words, gained);
  }

  says(words, change) { this.word = [++this.count, words, Math.round(change)]; }

  // TV-sjefen gjorde noe.
  did(k, { lives, left, chased, loud = 1 }) {
    if (k === 'jubel') { this.moment(this.cheer > 0 ? 'roar' : 'canned', this.cheer > 0 ? loud : 1); this.cheer = 0; return; }
    if (k === 'reklame') { this.moment(chased ? 'cut' : 'ads'); return; }
    if (k === 'liv') { this.moment(lives <= 1 ? 'saved' : lives >= 3 ? 'spoilt' : 'fresh'); return; }
    if (k === 'tid') { if (left < 15) this.moment('clock'); else if (left > 45) this.moment('spoilt', 0.5); return; }
    if (k === 'roer') { this.moment('armed'); return; }
    if (k === 'venn') { this.moment('friend'); return; }
    if (['skall', 'alarm'].includes(k)) return; // de teller først når noen går på dem, se tvganger.js
    if (k === 'mutant') this.moment('monster');
    else if (k === 'lyd' && !this.tricks.includes(k)) this.moment('spooky');
    else if (['fart', 'sans'].includes(k)) this.moment('evolve');
    else if (this.tricks.at(-1) === k && this.tricks.at(-2) === k) this.moment('same');
    else if (!this.tricks.includes(k)) this.moment('fresh');
    this.tricks = [...this.tricks, k].slice(-3);
    this.quiet = Math.min(this.quiet, FLOWS.quiet / 2);
  }

  // Følger med på runden. look er { live, ads, lives, left, late, dark, fruit, floor, time, apes, foes, over }, der foes er monstrene som { id, x, z, hunts, hurt }.
  // Svarer med det nye TV-sjefen får prøve, hvis seertallet nettopp ble høyt nok.
  watch(delta, look) {
    this.clock += delta;
    this.cheer = Math.max(0, this.cheer - delta);
    this.turns(look);
    if (look.live) this.flow(delta, look);
    const part = Math.min(1, delta / SPREADS);
    this.heat = Math.max(0, Math.min(100, this.heat + this.pool * part));
    this.pool -= this.pool * part;
    this.drift += (Math.random() - 0.5) * 1.6 * Math.sqrt(delta) - this.drift * delta * 0.5; // folk kommer og går hele tiden
    const { viewers, book } = this;
    if (look.live && !this.done) {
      book.t += delta;
      this.sum += viewers * delta;
      Object.assign(book, { b: Math.max(book.b, Math.round(viewers)), m: Math.round(this.sum / book.t), e: Math.max(book.e, look.floor) });
    }
    this.best = Math.max(this.best, viewers);
    const k = Object.keys(this.opens).find((o) => !this.open.has(o) && viewers >= this.opens[o]);
    if (k) this.open.add(k);
    return k ?? null;
  }

  // Det som skifter fra det ene bildet til det neste.
  turns(look) {
    const { lives, floor, fruit, late, left, over, time } = look;
    if (this.floor !== null && (floor < this.floor || time < this.time - 1)) this.fresh(); // en ny runde
    if ((over || lives <= 0) && !this.done) {
      this.done = true;
      this.moment(time < SOON ? 'early' : 'final');
      this.book.x = 1;
    }
    if (this.floor !== null && floor > this.floor) {
      this.moment(this.late ? 'late' : this.left < FLOWS.short ? 'last' : this.thrills ? 'floor' : 'easy');
      this.thrills = 0;
      this.chases.clear();
    }
    if (this.lives !== null && lives < this.lives && !(late && !this.late) && floor === this.floor && !this.done) {
      this.moment(this.clock - this.taken < BRUTAL ? 'again' : 'caught');
      this.taken = this.clock;
      this.chases.clear();
    }
    if (this.fruit !== null && fruit - this.fruit >= 50 && floor === this.floor) this.moment('gold');
    Object.assign(this, { lives, floor, fruit, late, left, time });
  }

  flow(delta, { lives, left, late, dark, apes, foes, ads }) {
    if (ads) this.chases.clear(); // stoppet av reklamen, og da var det ingen som slapp unna
    let [hunting, close, pay] = [0, false, 1];
    for (const foe of foes) {
      const far = Math.min(...apes.map((a) => gap(a, foe)));
      const chase = this.chases.get(foe.id);
      if (foe.hunts) {
        hunting++;
        pay = Math.max(pay, foe.pay ?? 1);
        close ||= far < FLOWS.reach;
        if (chase) { chase.time += delta; chase.near = Math.min(chase.near, far); } else this.chases.set(foe.id, { time: 0, near: far });
        continue;
      }
      if (!chase) continue;
      // Jakten er over, og ingen ble tatt.
      this.chases.delete(foe.id);
      if (chase.time < RAN || this.clock - this.taken < 4) continue;
      this.thrills++;
      if (this.clock - this.spared < 3) continue; // to monstre som gir seg samtidig, er ett øyeblikk
      this.spared = this.clock;
      this.moment(foe.hurt ? 'fight' : chase.near < NEAR ? 'hair' : 'away', (lives <= 1 ? FLOWS.thrill : 1) * (foe.pay ?? 1));
    }
    this.chase = hunting ? this.chase + delta : Math.max(0, this.chase - 2 * delta);
    let gain = -FADES * this.heat;
    if (hunting) {
      const worth = (FLOWS.chase + FLOWS.more * Math.min(3, hunting - 1) + (close ? FLOWS.close : 0)) * (lives <= 1 ? FLOWS.thrill : 1) * pay;
      gain += this.room * worth * (this.chase > FLOWS.stale ? FLOWS.worn : 1);
      this.quiet = 0;
      if (close && this.chase > 1 && !this.told) { this.told = true; this.says(lives <= 1 ? 'One life left, and it is RIGHT THERE' : 'It is right behind them!', 0); }
    } else { this.quiet += delta; this.told = false; }
    if (late || left < FLOWS.short) { gain += FLOWS.hurry; this.quiet = 0; }
    if (dark) gain += FLOWS.dark;
    const bored = this.quiet > FLOWS.dead ? 2 : this.quiet > FLOWS.quiet ? 1 : 0;
    if (bored) gain += bored === 2 ? FLOWS.off : FLOWS.dull;
    if (bored > this.bored) this.says(bored === 2 ? 'People are changing channel!' : 'Nothing is happening', crowd(Math.max(0, this.heat - 6)) - crowd(this.heat));
    this.bored = bored;
    this.heat = Math.max(0, Math.min(100, this.heat + gain * delta));
  }
}

// --- Arenaen ---

// Her jages man hele tiden, så det er kampen som teller: at den er jevn. even går fra -1, altfor lett, til 1, altfor hardt. Rundt 0 kommer det seere hele tiden.
const EVEN = {
  calm: -0.022, hit: 0.5, last: 0.012, // i sekundet når ingenting treffer, for hvert liv, og i sekundet når bare ett liv er igjen
  down: -0.05, near: 0.05, fair: 0.45, // for hvert monster som faller, for hvert slag som så vidt bommer, og så langt fra 0 er det fortsatt jevnt
  gain: 2.6, close: 1.2, off: -0.5,    // spenning i sekundet når det er helt jevnt, når noe er helt inntil, og når det ikke er jevnt
  every: 2.5, short: 14,               // sekunder mellom hvert øyeblikk av samme slag, og en bølge kortere enn dette er for lett
};
export const ARENA_OPENS = { liv: 250_000, skall: 350_000, raseri: 500_000, evne: 800_000 };

export class ArenaRatings extends Ratings {
  constructor(how, opens = ARENA_OPENS) { super({ ...how, opens }); }

  // Det som er annerledes i de andre kampene: hva det heter i boka, hvor mye det veier å bli tatt, og hva det heter.
  get place() { return 'arena'; }
  get names() { return { hit: EVEN.hit, first: 'caught', again: 'again', last: 'brink' }; }

  fresh() { super.fresh(); Object.assign(this, { even: -0.2, wave: 0, fight: 0, hurt: 0, spoke: {}, seen: new Map(), state: null }); this.book.w = this.place; this.book.e = 0; }

  get news() { return { ...super.news, v: Math.round(this.even * 100) }; }

  thin(lives) { return lives <= 1; } // så vidt?

  // Høyst ett av hvert slag om gangen, ellers går det i ett.
  often(what, times) { if (this.clock - (this.spoke[what] ?? -99) < EVEN.every) return; this.spoke[what] = this.clock; this.moment(what, times); }
  tilt(much) { this.even = Math.max(-1, Math.min(1, this.even + much)); }

  did(k, how) {
    const own = { en: 'extra', raseri: 'rage', evne: 'card' }[k];
    if (own) this.moment(own); else if (!['neste', 'klar'].includes(k)) super.did(k, how);
    if (['en', 'raseri'].includes(k)) this.tilt(0.12); else if (['liv', 'evne'].includes(k)) this.tilt(-0.15);
  }

  // look har i tillegg state: sverd, pause, slag eller premie, og full når alle bølgene i en kort sending er tatt (tvalene.js). foes har name, swing (det slår nå), open (det mistet balansen) og strain.
  turns({ state, floor, lives, time, over, boss, full = false, dared = false }) {
    const { wave, names } = this;
    if (wave && (floor < wave || over) && !this.done) {
      this.done = true;
      this.moment(this.book.t < SOON && !full ? 'early' : 'final');
      this.book.x = 1;
      this.wave = 0;
    } else if (this.done && floor > 0 && !over && state === 'slag') this.fresh();
    if (this.done) return;
    if (this.lives !== null && lives < this.lives && state === 'slag') {
      this.moment(this.clock - this.taken < BRUTAL / 2 ? names.again : names.first);
      this.taken = this.clock;
      this.hurt += this.lives - lives;
      this.tilt(names.hit * (this.lives - lives));
      this.seen.clear();
    }
    if (state === 'slag' && this.state !== 'slag') { Object.assign(this, { fight: 0, hurt: 0 }); this.moment('walk'); }
    if (this.state === 'slag' && state === 'premie') {
      this.moment(boss ? 'boss' : this.thin(lives) ? names.last : this.hurt > 1 ? 'cruel' : !this.hurt && !dared && (this.even < -EVEN.fair || this.fight < EVEN.short) ? 'soft' : 'even');
      this.even *= 0.5;
      this.seen.clear();
    }
    Object.assign(this, { state, wave: floor, lives, time });
  }

  flow(delta, { lives, apes, foes, ads }) {
    this.fight += delta;
    this.tilt((EVEN.calm + (lives <= 1 ? EVEN.calm * -1 + EVEN.last : 0)) * delta);
    let [close, pay] = [false, 1];
    const here = new Map();
    for (const foe of foes) {
      const far = Math.min(...apes.map((a) => gap(a, foe)));
      const was = this.seen.get(foe.id);
      close ||= far < FLOWS.reach;
      if (far < 6) pay = Math.max(pay, foe.pay ?? 1);
      if (was?.swing && !foe.swing && far < 3.2 && !ads && this.clock - this.taken > 1) { if (foe.open) this.often('block'); else { this.tilt(EVEN.near); this.often('dodge', lives <= 1 ? FLOWS.thrill : 1); } }
      here.set(foe.id, { swing: foe.swing, strain: foe.strain });
    }
    for (const [id, was] of this.seen) if (!here.has(id)) { this.tilt(EVEN.down); if (was.strain === 'gull') this.moment('golden'); else this.often('down', was.strain ? 1.6 : 1); }
    this.seen = here;
    const off = Math.abs(this.even);
    const fair = Math.max(0, 1 - off / EVEN.fair);
    if (fair && foes.length && !ads) this.book.g = (this.book.g ?? 0) + delta; // sekunder med bra TV
    let gain = -FADES * this.heat;
    if (foes.length && !ads) gain += off > EVEN.fair * 1.6 ? EVEN.off : this.room * (EVEN.gain * fair + (close ? EVEN.close : 0)) * pay * (lives <= 1 ? FLOWS.thrill : 1);
    this.quiet = foes.length ? 0 : this.quiet + delta;
    const mood = off > EVEN.fair * 1.6 ? Math.sign(this.even) : 0;
    if (mood !== (this.mood ?? 0)) { this.mood = mood; if (mood) this.says(mood > 0 ? 'This is too hard. Help them!' : 'Too easy. Give them a real fight!', crowd(Math.max(0, this.heat - 5)) - crowd(this.heat)); }
    this.heat = Math.max(0, Math.min(100, this.heat + gain * delta));
  }
}

// --- Build to survive: her er det kokosnøttene som teller. lives er hvor mange som er igjen, og carried hvor mange tyvene bærer på ---

export const BUILD_OPENS = { nott: 250_000, skall: 350_000, raseri: 500_000 };
const FEW = 2; // så få nøtter igjen er som ett liv igjen

export class BuildRatings extends ArenaRatings {
  constructor(how) { super(how, BUILD_OPENS); }

  fresh() { super.fresh(); this.carried = 0; }
  get place() { return 'build'; }
  thin(lives) { return lives <= FEW; }
  get names() { return { hit: 0.2, first: 'stolen', again: 'robbed', last: 'lastnut' }; }

  did(k, how) {
    if (['niva', 'bygg', 'opp', 'selg'].includes(k)) return;
    if (k === 'tips') this.moment('tip'); else if (k === 'nott') this.moment(how.lives <= FEW ? 'saved' : how.lives >= 8 ? 'spoilt' : 'fresh'); else super.did(k, how);
    if (['tips', 'nott'].includes(k)) this.tilt(-0.1);
  }

  turns(look) {
    const { carried } = look;
    const gone = this.lives !== null && look.lives < this.lives;
    if (look.state === 'slag' && !this.done) {
      if (carried > this.carried) { this.often('thief'); this.tilt(0.07); }
      if (carried < this.carried && !gone) { this.often('rescued', look.lives <= FEW ? 1.5 : 1); this.tilt(-0.05); }
    }
    this.carried = carried;
    if (look.won && !this.book.n) { this.book.n = look.level; this.moment('epic'); } // stjernene for å vinne, flere jo vanskeligere det var
    super.turns(look);
  }

  flow(delta, look) { super.flow(delta, { ...look, lives: look.lives <= FEW ? 1 : 9 }); }
}

// --- Boss rush: som i arenaen, og hver boss som faller, er et øyeblikk for seg ---

export class BossRatings extends ArenaRatings {
  get place() { return 'boss'; }

  turns(look) {
    const won = this.state === 'slag' && look.state === 'premie' && !this.done;
    super.turns({ ...look, boss: false });
    if (won) this.moment('crowned');
  }
}
