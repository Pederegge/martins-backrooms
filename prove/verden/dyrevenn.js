// Dyret som er med deg i den store jungelen og i lobbyen. Det går der du gikk, hopper opp dit du hoppet, og kommer etter når du har svingt deg langt av gårde.
// Står du stille, setter det seg foran deg der du ser det. Klapper du det, blir det glad. Holder du mat i hånda, kommer det og tar den, se dyremat.js.
// De andre i rommet ser dyret ditt også. Hver maskin går med det selv, så ingenting om hvor det er blir sendt, bare hvilket det er.
import * as THREE from 'three';
import { SmallPet, loadPet } from '../monstre/smaadyr.js';
import { DEEP, cameHome, formOf, growth, nameOfPet, petAway, petKind, petPeckish, petWear, playPet, sizeOf } from './dyret.js';
import { PetBall } from './dyreball.js';
import { dressPet, undressPet } from './dyrepynt.js';
import { stamp } from './oppgaver.js';
import { loadMax } from '../monstre/hund.js';
import { DogPet } from './makshund.js';
import { TinyMe, loadTiny, myLook } from './miniklone.js';
import { between, clamp, gap, pick, wrap } from './smaatt.js';

const [CRUMB, KEEPS] = [0.35, 60]; // meter mellom hvert punkt på veien din, og så mange punkter huskes
const [NEAR, OFF] = [1.5, 2.9];   // så nær slår det seg til ro, og så langt unna må du være før det går etter
const [GONE, HIGH] = [9, 2.5]; // drar du lenger unna enn dette, eller så langt opp, blir det igjen og venter til du roper eller kommer tilbake
const CLOSE = 0.72;         // på skjermen kommer det helt inntil når du klapper det, så hånda når bort
const MOUTH = 0.2;          // så nær munnen må hånda være når du roper i brillene
const LOST = 13;             // lenger unna enn dette kommer det rett bort til deg
const PATIENCE = 2.2;        // og det gjør det også når det ikke har kommet nærmere på så mange sekunder
const STEP = 0.42;           // høyere enn dette må det hoppe
const FACE = 0.6;            // nærmere enn dette går det ut av veien
const TOUCH = 0.17;          // så nær øret, haka eller ryggen må hånda være når du klapper det
const BLISS = 2.4;           // sekunder med kløing før det blir overlykkelig. På favorittstedet går det dobbelt så fort
const PLAYS = [7, 16];       // sekunder du står stille før det kommer med ballen
const SEEN = 30;             // lenger unna tegnes det ikke
const GUESTS = 4;            // så mange av de andres dyr tegnes samtidig, og bare de nærmeste
const EATS = 2.4;            // sekunder et måltid tar
const TURNS = 1.5;           // sekunder det skjelver før det blir til neste trinn
const TAKES = 1.5;           // så nær må maten være før det hopper opp og tar den

// Hvert dyr har et sted det liker best å bli klødd, og sin egen måte å vise det på når det blir overlykkelig.
// quick er hvor fort det løper etter ballen, og grabs hva det gjør når det får tak i den.
const WAYS = {
  max: { likes: 'back', joy: 'bounce', quick: 5.4, grabs: 'jump' },
  katt: { likes: 'ear', joy: 'lie', quick: 4.6, grabs: 'pounce', purrs: true },
  klone: { likes: 'chin', joy: 'cheer', quick: 4.2, grabs: 'throw' },
  panda: { likes: 'chin', joy: 'spin', quick: 3.6, grabs: 'jump' },
  jaguar: { likes: 'back', joy: 'bounce', quick: 5.2, grabs: 'pounce', purrs: true },
  tapir: { likes: 'chin', joy: 'shiver', quick: 3.2, grabs: 'shiver' },
  oegle: { likes: 'back', joy: 'bounce', quick: 5.4, grabs: 'jump' },
  frosk: { likes: 'back', joy: 'bounce', quick: 3.8, grabs: 'jump' },
  blekk: { likes: 'ear', joy: 'colour', quick: 3.4, grabs: 'spin' },
};

const V = (...a) => new THREE.Vector3(...a);
const tone = new THREE.Color();
let taught = false; // hvordan du roper, sies også bare én gang
let told = false; // ballen forklares bare én gang
const { sin, cos, atan2, abs, hypot, min, max } = Math;

const along = (Kind) => class Companion extends Kind {
  // place er stedet: floor(x, z, h) er høyden på gulvet sett fra h, open(x, z, h) om det går an å stå der, og clear(a, b) om det er fri vei.
  constructor(file, kind, game, group, place, at, light) {
    super(file, kind, light, group, { ground: 0, ...at });
    Object.assign(this, { game, place, trail: [], pace: 0, still: 0, slow: 0, petted: 0, mood: 0.5, idle: between(4, 8), trick: null, spotAt: null, meal: null, leapt: null, goalSize: this.size, pop: 0, bliss: 0, bored: between(...PLAYS), ball: null, way: WAYS[kind] });
    game.cold = true;
  }

  dispose() { undressPet(this); super.dispose(); }

  get at() { return { x: this.x, z: this.z, h: this.ground }; }
  get wide() { return this.long ?? 0; } // så mye mer plass enn en kattunge det trenger

  face(delta, to, quick = 7) {
    const off = wrap(atan2(to.x - this.x, to.z - this.z) - this.heading);
    this.heading += clamp(off * min(1, delta * 8), -quick * delta, quick * delta);
    return abs(off);
  }

  // Et stykke på vei. Svarer ja når det er framme.
  go(delta, goal, speed, close = 0.25) {
    const { place } = this;
    const far = gap(goal, this);
    if (far < close) { this.pace = max(0, this.pace - 10 * delta); return true; }
    const up = (goal.h ?? this.ground) - this.ground;
    if (abs(up) > STEP && far < 2.4) { this.leap(goal); return false; }
    this.pace += clamp(min(speed, 0.6 + 3 * (far - close)) - this.pace, -11 * delta, 7 * delta);
    const off = this.face(delta, goal);
    const step = this.pace * max(0, cos(min(off, 1.5))) * delta;
    this.side ??= 1;
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
      const a = this.heading + turn * this.side;
      const [x, z] = [this.x + sin(a) * step, this.z + cos(a) * step];
      const h = place.floor(x + 0.12 * sin(a), z + 0.12 * cos(a), this.ground);
      if (abs(h - this.ground) > STEP || !place.open(x + 0.12 * sin(a), z + 0.12 * cos(a), h)) continue;
      if (turn) this.heading += turn * this.side * min(1, 7 * delta);
      Object.assign(this, { x, z });
      return false;
    }
    this.side *= -1;
    return false;
  }

  // Et hopp fra der det er til to, i en bue.
  leap(to) { this.leapt = { from: this.at, to: { ...to }, time: 0, long: clamp(0.28 + 0.13 * hypot(gap(to, this), to.h - this.ground), 0.35, 0.9) }; }

  flying(delta) {
    const { leapt } = this;
    if (!leapt) return false;
    const { from, to } = leapt;
    const k = min(1, (leapt.time += delta) / leapt.long);
    this.face(delta, to, 12);
    Object.assign(this, { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k, ground: from.h + (to.h - from.h) * k });
    this.air = 4 * k * (1 - k) * (0.18 + 0.25 * abs(to.h - from.h));
    if (k >= 1) { this.leapt = null; this.air = 0; this.trail = this.trail.filter((c) => gap(c, this) > 0.3); }
    return true;
  }

  // Dukker opp ved siden av deg, helst der du ikke ser det komme.
  appear(lead, forward) {
    const back = atan2(-forward.x, -forward.z);
    for (const far of [1.6, 1.2, 2.2]) for (const turn of [0.7, -0.7, 1.2, -1.2, 0, 1.7, -1.7, 2.4, -2.4]) {
      const [x, z] = [lead.x + far * sin(back + turn), lead.z + far * cos(back + turn)];
      const h = this.place.floor(x, z, lead.h);
      if (abs(h - lead.h) > 0.5 || !this.place.open(x, z, h)) continue;
      Object.assign(this, { x, z, ground: h, heading: atan2(lead.x - x, lead.z - z), trail: [], slow: 0, leapt: null, air: 0, pace: 0, pop: 0 });
      this.last = { x, z, heading: this.heading };
      return true;
    }
    return false;
  }

  // Veien til den det følger.
  tread(lead) {
    const { trail } = this;
    const last = trail.at(-1);
    if (last && gap(last, lead) < CRUMB && abs(last.h - lead.h) < 0.3) return;
    trail.push({ ...lead });
    if (trail.length > KEEPS) trail.shift();
  }

  // Alt det gjør, ender her.
  show(delta, how = {}) {
    if (!this.leapt) this.ground += (this.place.floor(this.x, this.z, this.ground) - this.ground) * min(1, delta * 14);
    this.pop = min(1, this.pop + delta * 3);
    this.size += (this.goalSize * (0.25 + 0.75 * THREE.MathUtils.smoothstep(this.pop, 0, 1)) - this.size) * min(1, delta * 9);
    this.update(delta, this.game.head, { happy: this.mood, hands: this.still > 0.5 && !this.leapt ? this.copy?.(this.game) : null, ...how });
    this.colours(delta);
  }

  // Blekkspruten skifter farge når den er overlykkelig, slik ekte blekkspruter gjør.
  colours(delta) {
    if (this.blushes === undefined) return;
    this.blushes = max(0, this.blushes - delta);
    const k = min(1, this.blushes, 1.2);
    const mats = this.figure.meshes.filter((m) => m.name === 'Kropp').map((m) => m.material);
    for (const m of mats) if (m.color) { this.plain ??= m.color.clone(); m.color.copy(this.plain).lerp(tone.setHSL((this.time * 0.22) % 1, 0.75, 0.68), 0.85 * k); }
  }

  // lead er den det følger: { x, z, h }, med head og forward, og flies når den er i lufta. mine er sant for ditt eget.
  follow(delta, lead, mine = true) {
    const { head, forward } = lead;
    const far = gap(lead, this);
    const tall = abs(lead.h - this.ground);
    if (!lead.flies) this.tread(lead);
    this.mood += (0.5 - this.mood) * min(1, delta * 0.5);
    this.petted = max(0, this.petted - delta);
    if (this.flying(delta)) { this.show(delta); return; }
    if (this.meal) { this.eat(delta); return; }
    if (this.roars > 0) { this.roars -= delta; this.pace = 0; this.face(delta, this.turned ??= this.spot(1.2, 0, 1), 2); this.show(delta, { angry: this.roars > 0.4 ? 0.9 : 0, look: null }); return; }
    // Kommer det ikke fram, eller er du borte for det, kommer det rett til deg så fort du har bakken under deg.
    const apart = far > OFF + this.wide || tall > 1.2;
    this.slow = apart && far > (this.was ?? 99) - 0.3 * delta ? this.slow + delta : max(0, this.slow - 2 * delta);
    this.was = far;
    if (this.stays(lead, far, tall, mine)) { this.waiting(delta, lead); return; }
    if (!lead.flies && (far > LOST || tall > 6 || this.slow > PATIENCE) && this.appear(lead, forward)) { this.sparkle(); this.show(delta); return; }
    if (this.stroked(delta)) { this.enjoy(delta, this.game.head); return; } // du kan klappe dyrene til de andre også
    if (this.dream > 0) { this.dream -= delta; this.show(delta, { pose: 'lie', closed: true, tilt: 0.2, happy: 1 }); return; }
    if (mine && this.scent && this.sniffs(delta, lead)) return;
    if (mine && this.ball && this.fetches(delta, lead)) return;
    if (mine && lead.food && this.beg(delta, lead)) return;
    if (gap(head, this) < FACE + this.wide && tall < 1.2 && !this.away) {
      const a = atan2(this.x - head.x, this.z - head.z);
      this.away = [0.5, -0.5, 1.2, -1.2, 2, -2].map((w) => ({ x: head.x + (1.2 + this.wide) * sin(a + w), z: head.z + (1.2 + this.wide) * cos(a + w), h: this.ground })).find((w) => this.place.open(w.x, w.z, this.ground) && abs(this.place.floor(w.x, w.z, this.ground) - this.ground) < STEP) ?? null;
      this.moving = 0;
    }
    if (this.away) {
      this.moving += delta;
      if (this.go(delta, this.away, 1.8, 0.2) || this.moving > 1.6) this.away = null;
      this.still = 0;
      this.show(delta, { look: head });
      return;
    }
    if (apart || (this.coming && (far > NEAR + this.wide || tall > STEP))) {
      Object.assign(this, { coming: true, still: 0, trick: null, spotAt: null });
      const { trail } = this;
      while (trail.length > 1 && gap(trail[0], this) < 0.35 && abs(trail[0].h - this.ground) < STEP) trail.shift();
      // Ser det deg, går det rett bort. Ellers går det der du gikk.
      if ((this.looks = (this.looks ?? 0) - delta) < 0) { this.looks = 0.5; if (trail.length > 1 && far < 9 && this.place.clear(this.at, lead)) trail.splice(0, trail.length - 1); }
      const speed = clamp(1.0 + 1.25 * (far - 1), 1.3, 6.5);
      this.go(delta, trail[0] ?? lead, speed, trail.length > 1 ? 0.15 : 0.3);
      this.show(delta, { look: far < 4 ? head : null });
      return;
    }
    this.coming = false;
    this.settle(delta, lead, mine);
  }

  // Du kan gå fra det. Klatrer eller svinger du av gårde, eller har du sagt at det skal vente, blir det der det er. Har det et spor å følge, blir det med.
  stays(lead, far, tall, mine) {
    if (!mine || this.scent) { this.post = null; return false; }
    if (lead.food && far < 4 && tall < 1.2) this.post = null; // mat går foran
    if (!this.post && !this.called && (far > GONE || tall > HIGH)) { this.post = 'left'; this.onLeft?.(); }
    if (this.post === 'left' && far < 3.5 && tall < 1.2 && !lead.flies) { this.post = null; this.mood = 1; this.jump(); this.loved(); }
    return Boolean(this.post) && !(far < OFF && (this.petted > 0 || ['hand', 'kastet', 'munn'].includes(this.ball?.state)));
  }

  waiting(delta, lead) {
    Object.assign(this, { coming: false, away: null, spotAt: null, trail: [], slow: 0 });
    if (this.stroked(delta)) { this.enjoy(delta, this.game.head); return; }
    this.settle(delta, lead, false);
  }

  // Du roper. Er du langt unna, er det hos deg med en gang, der du ser det.
  come(lead) {
    this.post = null;
    this.called = true;
    if (lead.flies) return; // det kommer når du har noe å stå på
    this.called = false;
    const { forward } = lead;
    const [far, tall] = [gap(lead, this), abs(lead.h - this.ground)];
    if ((far > OFF * 1.6 || tall > STEP) && this.appear(lead, { x: -forward.x, z: -forward.z })) this.sparkle();
    Object.assign(this, { still: 0, trick: null, dream: 0, mood: 1, coming: true });
    this.jump();
    this.loved();
  }

  // Det er framme, og du står stille. Det setter seg der du ser det, og finner på litt av hvert.
  settle(delta, lead, mine) {
    const { head, forward } = lead;
    this.still += delta;
    this.idle -= delta;
    if (mine && this.ball?.state === 'borte' && this.still > 1 && (this.bored -= delta) < 0) { this.ball.at.copy(this.mouth); this.ball.bite(); this.trick = this.spotAt = null; return; }
    if (this.trick) { this.perform(delta, head); return; }
    const way = atan2(forward.x, forward.z);
    const seen = abs(wrap(atan2(this.x - head.x, this.z - head.z) - way)) < 0.75;
    if (mine && !seen && !this.spotAt && this.still > 1.6) {
      this.spotAt = [0.5, -0.5, 0.9, -0.9, 0.1].map((w) => ({ x: head.x + (1.9 + this.wide) * sin(way + w), z: head.z + (1.9 + this.wide) * cos(way + w), h: this.ground })).find((p) => this.place.open(p.x, p.z, this.ground) && this.place.clear(this.at, p)) ?? null;
      this.still = this.spotAt ? 0 : -4;
      this.moving = 0;
    }
    if (this.spotAt) {
      this.moving += delta;
      // Rundt deg, ikke tvers gjennom.
      const goal = gap(this, head) < 1.05 + this.wide && abs(wrap(atan2(this.x - head.x, this.z - head.z) - atan2(this.spotAt.x - head.x, this.spotAt.z - head.z))) > 0.7 ? this.around(head, this.spotAt) : this.spotAt;
      if (this.go(delta, goal, 1.7, goal === this.spotAt ? 0.15 : 0.05) || this.moving > 4) { this.spotAt = null; this.still = 0; }
      this.show(delta, { look: head });
      return;
    }
    this.pace = max(0, this.pace - 10 * delta);
    const slack = mine && petPeckish(); // sulten: det legger seg fort, og snuser etter mat i stedet for å sprette
    if (slack) this.mood = min(this.mood, 0.3);
    if (this.idle < 0) { this.idle = between(5, 11); this.trick = { name: pick(slack ? ['sniff', 'tilt'] : ['jump', 'tilt', 'tilt', 'shiver', 'sniff', 'spin']), time: 0, way: pick([-1, 1]) }; return; }
    if (abs(wrap(atan2(head.x - this.x, head.z - this.z) - this.heading)) > (this.still > 1.2 ? 0.9 : 0.25)) this.face(delta, head, 3.4);
    this.show(delta, { pose: this.still > (slack ? 3.5 : 45) ? 'lie' : this.still > 1.1 ? 'sit' : 'stand', closed: this.still > 60, look: seen || sin(this.time * 0.35) > -0.3 ? head : this.spot(1.5 * sin(this.time * 0.23), 0.4, 2) });
  }

  around(head, to) {
    const a = atan2(this.x - head.x, this.z - head.z);
    const b = a + clamp(wrap(atan2(to.x - head.x, to.z - head.z) - a), -0.6, 0.6);
    return { x: head.x + (1.3 + this.wide) * sin(b), z: head.z + (1.3 + this.wide) * cos(b), h: this.ground };
  }

  perform(delta, head) {
    const { trick } = this;
    const first = !trick.time;
    const t = (trick.time += delta);
    const long = { jump: 0.7, tilt: 2, shiver: 1, sniff: 2.4, spin: 0.9, bounce: 1.5 }[trick.name];
    if (t > long) { this.trick = null; this.still = 1.2; }
    if (first && (trick.name === 'jump' || trick.name === 'spin')) this.jump();
    if (first && trick.name === 'shiver') this.shiver();
    if (trick.name === 'bounce' && Math.floor(t / 0.5) !== Math.floor((t - delta) / 0.5)) this.jump();
    if (trick.name === 'spin') this.heading += trick.way * delta * 2 * Math.PI / long;
    this.show(delta, trick.name === 'tilt' ? { pose: 'sit', look: head, tilt: trick.way * 0.36 * sin(Math.PI * min(1, t / long)) ** 0.4 } : trick.name === 'sniff' ? { pose: 'eat' } : { look: head, happy: 0.9 });
  }

  // Stedene det kan klappes: bak hvert øre, under haka og på ryggen.
  get places() {
    const { size, own, heading, head, figure: { bones } } = this;
    const [up, ahead] = own.crown;
    const y = heading + (this.yaw ?? 0);
    const chin = own.chin ?? [0.15, 0.01];
    const ear = (name, s) => bones[name]?.getWorldPosition(V()) ?? this.spot(s * 0.09 * size, up * 0.86 * size + this.air, ahead * size);
    return [
      { name: 'ear', side: 1, at: ear('ØreL', 1) }, { name: 'ear', side: -1, at: ear('ØreR', -1) },
      { name: 'chin', side: 0, at: head.add(V(chin[0] * size * sin(y), chin[1] * size, chin[0] * size * cos(y))) },
      { name: 'back', side: 0, at: this.spot(0, up * 0.62 * size + this.air, -0.06 * size) },
    ];
  }

  // Klapper eller klør du det? I brillene med hånda, på skjermen ved å klikke på det.
  stroked(delta) {
    const { game } = this;
    const { clicked } = this;
    this.clicked = false;
    if (gap(game.head, this) > 2.4 + this.wide) { this.petted = 0; return false; }
    if (game.inVR) {
      let best = null;
      const { places } = this;
      for (const [side, h] of Object.entries(game.hands())) {
        const palm = h.position.clone().addScaledVector(h.direction, 0.06);
        for (const p of places) { const far = min(palm.distanceTo(p.at), h.position.distanceTo(p.at)); if (far < TOUCH * max(1, this.size) && (!best || far < best.far)) best = { p, far, side, palm }; }
      }
      if (best) {
        // Kløing teller mer enn å holde hånda i ro.
        const fast = this.palm ? this.palm.distanceTo(best.palm) / max(delta, 0.001) : 0;
        this.palm = best.palm;
        this.rub = (this.rub ?? 0) + (min(1, fast / 0.35) - (this.rub ?? 0)) * min(1, delta * 6);
        if (this.petted <= 0) this.loved();
        this.petted = 0.6;
        this.zone = best.p;
        if ((this.purr = (this.purr ?? 0) - delta) < 0) { this.purr = this.way.purrs ? 0.09 : 0.24; game.shudder?.((this.way.purrs ? 0.1 : 0.08) + 0.12 * this.rub, 60, best.side); }
      } else this.palm = null;
    } else if (this.petted > 0 && this.pressed) this.petted = max(this.petted, 0.5); // hold inne, så fortsetter du
    else if (clicked && aims(game, this.spot(0, this.own.crown[0] * 0.7 * this.size, 0), 0.32 * max(1, 0.8 * this.size))) {
      // Hvert klikk er et nytt sted: bak det ene øret, bak det andre, under haka og på ryggen.
      this.turnOf = ((this.turnOf ?? -1) + 1) % 4;
      this.zone = this.places[this.turnOf];
      if (this.petted <= 0) this.nears = 0;
      if (this.petted <= 0) this.loved();
      this.petted = 2.2;
      this.rub = 0.35;
    }
    return this.petted > 0;
  }

  // Det lener seg mot hånda. Bak øret legger det hodet på skakke, under haka løfter det snuten, og på ryggen strekker det seg.
  enjoy(delta, head) {
    const { zone, way } = this;
    this.still += delta;
    this.mood += (1 - this.mood) * min(1, delta * 6);
    this.trick = null;
    this.dream = 0;
    this.bored = max(this.bored, 5);
    // På skjermen går det helt bort til deg først, så hånda når det.
    const { game } = this;
    if (!game.inVR && gap(head, this) > CLOSE + this.wide + 0.12) {
      this.petted = max(this.petted, 1.5);
      this.go(delta, { x: head.x, z: head.z, h: this.ground }, 2.2, CLOSE + this.wide);
      if ((this.nears = (this.nears ?? 0) + delta) < 1.6) { this.show(delta, { look: head, happy: 1 }); return; }
    } else this.nears = 0;
    this.pace = 0;
    if (zone.name !== 'back') this.face(delta, head, 2);
    else if (!game.inVR) { const [x, z] = [head.x - this.x, head.z - this.z]; this.face(delta, { x: this.x + z, z: this.z - x }, 3); } // siden til, så du ser hele ryggen
    this.bliss += delta * (0.35 + this.rub) * (zone.name === way.likes ? 2 : 1) / BLISS;
    if (this.bliss > 1) { this.bliss = 0; this.petted = 0; this.delight(); }
    const soft = sin(this.time * 9) * 0.05 * this.rub;
    this.show(delta, {
      pose: zone.name === 'back' || this.still < 0.5 ? 'stand' : 'sit', happy: 1,
      closed: sin(this.time * 0.9) > -0.5, tilt: zone.name === 'ear' ? -zone.side * 0.38 + soft : soft,
      look: zone.name === 'chin' ? this.spot(0, 1.6, 1) : null,
    });
  }

  // Hånda di på skjermen: hvor den stryker akkurat nå, og hvilken vei fingrene og tommelen peker. Se skjermhender.js.
  get stroke() {
    const { zone, size, own, time, game: { head } } = this;
    if (!(this.petted > 0) || !zone || gap(head, this) > CLOSE + this.wide + 0.5) return null;
    const at = zone.name === 'back' ? null : (this.places.find((p) => p.name === zone.name && p.side === zone.side) ?? zone).at.clone();
    const to = V(this.x - head.x, 0, this.z - head.z).normalize();
    const side = V(-to.z, 0, to.x); // mot høyre for deg
    if (zone.name === 'chin') return { at: at.add(V(0, -0.035, 0)).addScaledVector(to, -0.03 + 0.02 * sin(time * 9)), fingers: to.clone().setY(0.25).normalize(), thumb: side };
    // Hånda kommer fra siden, så armen ikke dekker ansiktet.
    if (zone.name === 'ear') return { at: at.add(V(0, 0.03 + 0.008 * sin(time * 18), 0)).addScaledVector(side, 0.03 + 0.02 * cos(time * 9)).addScaledVector(to, 0.02 * sin(time * 9)), fingers: to.clone().multiplyScalar(0.45).addScaledVector(side, -0.8).setY(-0.35).normalize(), thumb: to.clone().negate() };
    // Ryggen: et langt strøk fra nakken og bakover, og så litt opp og fram igjen.
    const k = (time * 0.8) % 1, down = k < 0.7, t = THREE.MathUtils.smoothstep(down ? k / 0.7 : 1 - (k - 0.7) / 0.3, 0, 1);
    return { at: this.spot(0, own.crown[0] * 0.66 * size + (down ? 0.02 : 0.07), (0.05 - 0.2 * t) * size), fingers: to.clone().addScaledVector(side, -0.25).setY(-0.5).normalize(), thumb: side.negate() };
  }

  // Overlykkelig, på sin egen måte.
  delight() {
    const { joy } = this.way;
    this.loved();
    if (joy === 'lie') this.dream = 3.2; else if (joy === 'shiver') { this.shiver(); this.trick = { name: 'jump', time: 0, way: 1 }; } else if (joy === 'colour') { this.blushes = 4; this.trick = { name: 'spin', time: 0, way: 1 }; } else if (joy === 'cheer') { this.wave(); this.cheer(); this.trick = { name: 'jump', time: 0, way: 1 }; } else this.trick = { name: joy === 'spin' ? 'spin' : 'bounce', time: 0, way: pick([-1, 1]) };
  }

  cheer() { this.game.sound?.from('sjimp-glad', [this.x, this.ground + 0.3, this.z], { level: 0.25, rate: 1.75, reach: 3 }); }

  // Et oppdrag har gitt det et spor, se PetsAlong.track. Det løper foran deg dit, venter når du henger etter, og snuser når det er framme.
  sniffs(delta, lead) {
    const { scent, place } = this;
    const { head } = lead;
    if (lead.flies || gap(this, head) > OFF * 2.5) return false; // da kommer det til deg først
    Object.assign(this, { still: 0, trick: null, spotAt: null, coming: false, trail: [] });
    this.mood = 1;
    if (gap(scent, this) < 0.35) {
      scent.there = true;
      scent.time += delta;
      this.pace = 0;
      if (gap(head, this) < 2.4 && !scent.told) { scent.told = true; this.jump(); this.loved(); scent.found?.(); }
      this.show(delta, { pose: scent.told || scent.time % 3 < 2 ? 'eat' : 'stand', look: scent.time % 3 < 2 ? null : head, happy: 1 });
      return true;
    }
    if (gap(this, head) > 4.5) { this.pace = max(0, this.pace - 10 * delta); this.face(delta, head, 5); this.show(delta, { pose: 'sit', look: head, happy: 1 }); return true; }
    this.go(delta, { x: scent.x, z: scent.z, h: place.floor(this.x, this.z, this.ground) }, 2.6, 0.3);
    this.show(delta, { look: this.spot(0, 0.05, 0.7), happy: 1 });
    return true;
  }

  // --- Ballen ---

  // Der den bærer ballen: i munnen, eller i hendene for den lille klonen.
  get mouth() {
    const { size, kind } = this;
    if (kind === 'klone') return this.spot(0, 0.30 * size + this.air, 0.17 * size);
    if (kind === 'blekk') return this.crown.add(V(0, 0.05 * size, 0));
    const y = this.heading + (this.yaw ?? 0);
    const far = (this.own.crown[1] * 0.35 + 0.15) * size;
    return this.head.add(V(far * sin(y), -0.025 * size, far * cos(y)));
  }

  fetches(delta, lead) {
    const { ball, way } = this;
    const { head } = lead;
    const far = gap(ball.at, this);
    switch (ball.state) {
      case 'hand': // du har den, og det venter på at du skal kaste
        this.still = 0;
        this.trick = this.spotAt = null;
        this.mood = 1;
        if (gap(this, head) > 2.6 || lead.flies) return false;
        this.pace = 0;
        this.face(delta, ball.at, 6);
        if ((this.eager = (this.eager ?? 1) - delta) < 0) { this.eager = between(0.9, 1.8); this.jump(); }
        this.show(delta, { look: ball.at, happy: 1 });
        return true;
      case 'kastet': {
        if (ball.time > 14 || gap(ball.at, head) > 22 || abs(ball.at.y - this.ground) > 5) { ball.away(); return false; }
        const there = this.go(delta, { x: ball.at.x, z: ball.at.z, h: ball.slow ? this.place.floor(ball.at.x, ball.at.z, ball.at.y) : this.ground }, way.quick, 0.24);
        if (way.grabs === 'pounce' && far < 0.9 && !this.pounced) { this.pounced = true; this.jump(); }
        if ((there || far < 0.3) && ball.slow && ball.at.y - this.ground < 0.5) {
          this.pounced = false;
          // En katt er en katt: noen ganger slår den heller til ballen en gang til.
          if (this.kind === 'katt' && Math.random() < 0.3 && ball.time < 6) { ball.speed.set(between(-1.6, 1.6), 1.4, between(-1.6, 1.6)); this.jump(); } else {
            ball.bite();
            this.mood = 1;
            if (way.grabs === 'jump') this.jump(); else if (way.grabs === 'shiver') this.shiver();
          }
        }
        this.show(delta, { look: ball.at, happy: 1 });
        return true;
      }
      case 'munn': {
        ball.at.lerp(this.mouth, min(1, delta * 22));
        const close = this.kind === 'klone' ? 1.7 : 1.1 + this.wide;
        const there = this.go(delta, { x: head.x, z: head.z, h: lead.h }, 2.9, close);
        this.show(delta, { look: there ? head : null, happy: 1 });
        ball.at.copy(this.mouth);
        if (there || ball.time > 12) {
          if (there && this.mine && playPet()) { this.goalSize = sizeOf(this.kind); this.game.say(growth(), 3); }
          const to = V(head.x - this.x, 0, head.z - this.z).normalize();
          ball.drop(this.kind === 'klone' ? to.multiplyScalar(1.7).add(V(0, 2.4, 0)) : to.multiplyScalar(0.7)); // klonen kaster den til deg
          if (this.kind === 'klone') this.wave();
          Object.assign(this, { still: 0.6, coming: false, trail: [], bored: between(...PLAYS) });
        }
        return true;
      }
      case 'gulv': // den ligger foran deg, og det ser fra ballen til deg
        if (gap(this, head) > OFF) return false;
        this.pace = max(0, this.pace - 10 * delta);
        if (!told && ball.time > 1 && !this.game.note?.visible) { told = true; this.game.say('Throw the ball!', 3); }
        this.face(delta, head, 4);
        if (ball.time > 5 && (this.eager = (this.eager ?? 3) - delta) < 0) { this.eager = between(3, 6); this.jump(); }
        this.show(delta, { pose: ball.time > 0.8 ? 'sit' : 'stand', look: sin(ball.time * 2.2) > 0.2 ? ball.at : head, happy: 1 });
        return true;
      default: return false;
    }
  }

  // Stemmen til trinnet det er på: villkatten freser, jegeren og sabeltannen brøler.
  voice(level = 0.8) {
    this.roar = 0;
    this.game.sound?.from(this.form > 2 ? 'rovdyr-brol' : 'katt-fres', [this.x, this.ground + 0.4, this.z], { level, rate: ([1, 1, 0.8, 1.2, 0.95][this.form] ?? 1) * (DEEP[this.kind] ?? 1), reach: 6 });
  }

  loved() { this.onLove?.(this.crown); }

  sparkle() { this.game.world.puffs?.ring(this.x, this.ground + 0.15, this.z, 0.22, { many: 5, size: 0.28, seconds: 0.6, up: 0.4 }); }

  // Du holder mat. Det kommer, ser på den og hopper etter den.
  beg(delta, lead) {
    const { food } = lead;
    const far = gap(food.at, this);
    this.still = 0;
    this.trick = this.spotAt = null;
    this.mood = min(1, this.mood + 2 * delta);
    if (far > TAKES * 0.62 + this.wide) { this.go(delta, { ...food.at, h: this.ground }, clamp(1.5 * far, 1.6, 4.5), TAKES * 0.55 + this.wide); this.show(delta, { look: food.at }); return far < 9; }
    this.pace = 0;
    this.face(delta, food.at, 6);
    this.wants = (this.wants ?? 0) + delta;
    if (this.wants > 0.7 && far < TAKES + this.wide) {
      this.wants = 0;
      this.jump();
      this.meal = { time: 0, take: food.take() };
    }
    this.show(delta, { pose: 'stand', look: food.at, happy: 1 });
    return true;
  }

  // Maten ligger foran det, og blir borte bit for bit.
  eat(delta) {
    const { meal } = this;
    const t = (meal.time += delta);
    const k = clamp((t - 0.45) / EATS, 0, 1);
    const [, ahead] = this.own.crown;
    meal.take.place(t < 0.45 ? this.spot(0, (0.30 + 0.25 * sin(Math.PI * t / 0.45)) * this.size, (ahead + 0.16) * this.size) : this.spot(0, 0.045, (ahead + 0.13) * this.size), 1 - 0.85 * k, min(1, t * 9));
    if (k > 0 && (meal.bites = (meal.bites ?? 0) - delta) < 0) { meal.bites = 0.42; this.game.sound?.from('nottreff-2', [this.x, this.ground + 0.2, this.z], { level: 0.35, rate: between(1.7, 2.1), reach: 3 }); }
    if (k >= 1) { this.meal = null; this.mood = 1; this.jump(); meal.take.eaten(); this.goalSize = sizeOf(this.kind); this.loved(); }
    this.show(delta, k > 0 ? { pose: 'eat', happy: 1 } : { happy: 1 });
  }
};
const Animal = along(SmallPet);
const Mini = along(TinyMe);
const Hound = along(DogPet);
const PLAIN = { klone: TinyMe, max: DogPet };

// Henter figuren og lager dyret. look er hvordan eieren ser ut, og brukes bare av den lille klonen.
export const loadKind = (kind, look, form = 1) => (kind === 'klone' ? loadTiny(look) : kind === 'max' ? loadMax() : loadPet(kind, form));
export const plainPet = (file, kind, light, group, more) => new (PLAIN[kind] ?? SmallPet)(file, kind, light, group, more);
// Dyret ditt slik det ser ut nå, til butikken. Selve figuren styres av den som viser den: update(delta, øyet, { pose, look, happy }). Svarer med null når du ikke har noe.
export async function showPet(light, group, at = {}) {
  const kind = petKind();
  if (!kind) return null;
  const pet = plainPet(await loadKind(kind, undefined, formOf(kind)), kind, light, group, { size: sizeOf(kind), form: formOf(kind), ...at });
  dressPet(pet, petWear());
  const bare = pet.dispose.bind(pet);
  pet.dispose = () => { undressPet(pet); bare(); };
  return pet;
}
async function makePet(game, kind, group, place, at, look) {
  const file = await loadKind(kind, look, at.form);
  return new ({ klone: Mini, max: Hound }[kind] ?? Animal)(file, kind, game, group, place, at, game.figureLight);
}

// Ser du på det, på skjermen?
export const aims = (game, at, wide) => new THREE.Ray(game.head.clone(), game.forward.clone().normalize()).distanceToPoint(at) < wide;

// Små hjerter som stiger opp når dyret er glad.
let heart = null;
function heartMap() {
  if (heart) return heart;
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const pen = canvas.getContext('2d');
  pen.translate(32, 34);
  pen.beginPath();
  pen.moveTo(0, 22);
  pen.bezierCurveTo(-34, -2, -22, -30, 0, -13);
  pen.bezierCurveTo(22, -30, 34, -2, 0, 22);
  pen.lineWidth = 7;
  pen.lineJoin = 'round';
  pen.strokeStyle = '#7a1030';
  pen.stroke();
  pen.fillStyle = '#ff5f86';
  pen.fill();
  pen.fillStyle = '#ffd0dc';
  pen.beginPath();
  pen.ellipse(-10, -9, 5, 3.4, -0.6, 0, 7);
  pen.fill();
  heart = new THREE.CanvasTexture(canvas);
  heart.colorSpace = THREE.SRGBColorSpace;
  return heart;
}
export class Hearts {
  constructor(group) {
    this.list = [0, 1, 2].map(() => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartMap(), transparent: true, depthWrite: false, fog: false, toneMapped: false }));
      s.visible = false;
      group.add(s);
      return { s, time: 9, at: V(), way: 0 };
    });
  }

  burst(at) { this.list.forEach((h, i) => { h.time = -0.16 * i; h.at.copy(at); h.way = between(-1, 1); }); }

  update(delta) {
    for (const h of this.list) {
      if (h.time > 1.2) { h.s.visible = false; continue; }
      h.time += delta;
      const t = clamp(h.time / 1.2, 0, 1);
      h.s.visible = t > 0;
      h.s.position.set(h.at.x + 0.12 * h.way * t + 0.03 * sin(t * 9 + h.way), h.at.y + 0.08 + 0.42 * t, h.at.z + 0.10 * h.way * t);
      h.s.scale.setScalar(0.11 * THREE.MathUtils.smoothstep(t, 0, 0.15) * (1 - THREE.MathUtils.smoothstep(t, 0.7, 1)) + 0.001);
    }
  }

  dispose() { for (const { s } of this.list) { s.removeFromParent(); s.material.dispose(); } }
}

// Dyret ditt og dyrene til de andre, på ett sted. food svarer med maten du holder, eller null.
export class PetsAlong {
  constructor(game, group, place, { food = null } = {}) {
    Object.assign(this, { game, group, place, food, pet: null, kind: null, others: new Map(), hearts: new Hearts(group), ball: new PetBall(game, group, place) });
    this.click = (e) => { if (e.button === 0 && document.pointerLockElement && (this.pet || this.others.size)) this.clicked = this.pressed = true; };
    this.lift = (e) => { if (e.button === 0) this.pressed = false; };
    this.key = (e) => { if (e.code === 'KeyQ' && !e.repeat && !e.metaKey && !e.ctrlKey && game.running && !game.inVR && !game.light && !game.trip && !game.quest?.finale) this.call(); };
    addEventListener('mousedown', this.click);
    addEventListener('mouseup', this.lift);
    addEventListener('keydown', this.key);
  }

  // Du roper på dyret, og det kommer. Er det alt hos deg, blir det sittende der til du roper igjen.
  call() {
    const { pet, game } = this;
    if (!pet || this.waits || (this.quiet ?? 0) > 0) return;
    this.quiet = 0.6;
    const lead = this.lead(game.head, game.forward);
    const here = !pet.post && !lead.flies && gap(lead, pet) < OFF * 1.3 && abs(lead.h - pet.ground) < 1.2;
    game.sound?.from('sjimp-glad', [game.head.x, game.head.y - 0.1, game.head.z], { level: 0.3, rate: here ? 0.95 : 1.15, reach: 4 });
    if (here && !pet.scent) { pet.post = 'told'; pet.still = 1.2; pet.trick = null; game.say(`${nameOfPet(this.kind)} waits here.`, 2.5); } else pet.come(lead);
  }

  // Hva Q gjør nå, til linja nederst på skjermen.
  get calls() { return this.pet && !this.waits ? this.pet.post ? 'Call your pet' : 'Tell your pet to stay' : null; }

  // I brillene: hånda til munnen, og klem.
  shouts() {
    const { game } = this;
    const down = this.ball.pads();
    const mouth = game.head.clone().addScaledVector(game.forward, 0.07).add(V(0, -0.09, 0));
    const free = !game.arms?.climbing && !this.food?.() && !this.busy?.() && this.ball.state !== 'hand';
    for (const [side, h] of Object.entries(game.hands())) {
      const press = down[side] && !this.pads?.[side];
      if (press && free && min(h.position.distanceTo(mouth), h.position.clone().addScaledVector(h.direction, 0.09).distanceTo(mouth)) < MOUTH) { this.call(); game.shudder?.(0.3, 60, side); }
    }
    this.pads = down;
  }

  // På skjermen stryker hånda di der du klapper.
  reaches(delta) {
    const { game } = this;
    const pet = game.inVR ? null : [this.pet, ...[...this.others.values()].map((o) => o.pet)].find((p) => p?.petted > 0);
    const stroke = pet?.stroke ?? null;
    this.arm = clamp((this.arm ?? 0) + (stroke ? 4 : -4) * delta, 0, 1);
    if (stroke) this.path = stroke;
    game.stroke = this.arm > 0 && this.path ? { ...this.path, on: THREE.MathUtils.smoothstep(this.arm, 0, 1) } : null;
  }

  // Den dyret følger. Er du over to meter over gulvet, henger du i noe eller flyr.
  lead(head, forward) {
    const h = this.place.floor(head.x, head.z, head.y - 0.9);
    return { x: head.x, z: head.z, h, head, forward, flies: head.y - h > 2.15 };
  }

  // from er dyret du nettopp valgte, så det kommer derfra.
  fetch(kind, from = null) {
    this.kind = kind;
    this.pet?.dispose();
    this.pet = null;
    this.ball.dispose();
    if (!kind) return;
    const { game } = this;
    const lead = this.lead(game.head, game.forward);
    makePet(game, kind, this.group, this.place, { x: lead.x, z: lead.z, ground: lead.h, size: sizeOf(kind), form: formOf(kind), ...from }).then((pet) => {
      if (this.gone || this.kind !== kind) { pet.dispose(); return; }
      this.pet = pet;
      dressPet(pet, petWear());
      pet.goalSize = sizeOf(kind);
      pet.mine = true;
      pet.ball = this.ball;
      pet.scent = this.trackTo ?? null;
      this.ball.dress(pet.figure);
      pet.onLove = (at) => this.hearts.burst(at);
      pet.onLeft = () => { if (!taught) { taught = true; game.say(game.inVR ? `${nameOfPet(kind)} waits. To call:\nhand to mouth, squeeze!` : `${nameOfPet(kind)} waits here.\nPress Q to call!`, 5); } };
      if (from) { pet.pop = 1; pet.mood = 1; pet.jump(); } else if (!pet.appear(lead, game.forward)) pet.slow = 99;
    }).catch((error) => console.error(error));
  }

  // Har det spist nok til neste trinn, skjer det rett foran deg: det krummer seg og skjelver, støvet virvler, og ut av det kommer det nye dyret og brøler.
  evolves(delta) {
    const { pet, game, kind } = this;
    if (this.turning) {
      const turn = this.turning;
      turn.time += delta;
      const { from } = turn;
      if (turn.old !== this.pet) { turn.next?.dispose(); this.turning = null; return; }
      // Det gamle dyret, til det nye er klart.
      if (turn.time < TURNS || !turn.file) {
        if ((turn.beat -= delta) < 0) { turn.beat = max(0.12, 0.42 - 0.2 * turn.time); from.shiver(); game.shudder?.(0.2 + 0.25 * min(1, turn.time / TURNS), 70); game.world.puffs?.ring(from.x, from.ground + 0.1, from.z, 0.25 + 0.2 * turn.time, { many: 6, size: 0.35, seconds: 0.7, up: 0.5 }); }
        return;
      }
      const { x, z, ground, heading, dressed } = from;
      this.turning = null;
      const at = { x, z, ground, heading, form: turn.form, size: from.size };
      const grown = new Animal(turn.file, kind, game, this.group, this.place, at, game.figureLight);
      Object.assign(grown, { mine: true, ball: this.ball, scent: from.scent, onLove: from.onLove, onLeft: from.onLeft, post: from.post, pop: 1, mood: 0.6, goalSize: sizeOf(kind), roars: turn.form > 1 ? 1.9 : 0, still: 2 });
      from.dispose();
      this.pet = grown;
      if (dressed) dressPet(grown, petWear());
      this.ball.dress(grown.figure);
      for (const [r, up] of [[0.35, 0.9], [0.7, 0.4]]) game.world.puffs?.ring(x, ground + 0.15, z, r * grown.goalSize, { many: 10, size: 0.5, seconds: 1.1, up });
      grown.voice(1);
      game.shudder?.(0.9, 420);
      return;
    }
    if (!pet || !kind || pet.form === undefined || this.waits || pet.meal || pet.leapt || gap(pet, game.head) > 7 || formOf(kind) === pet.form) return;
    const turn = this.turning = { old: pet, from: pet, form: formOf(kind), time: 0, beat: 0, file: null };
    game.sound?.prepare?.('rovdyr-brol');
    loadKind(kind, undefined, turn.form).then((file) => { turn.file = file; }).catch((error) => { console.error(error); if (this.turning === turn) this.turning = null; });
  }

  // For oppdragene: dyret finner veien til { x, z } og snuser der. found kalles én gang, når dere begge er framme. null slår det av.
  track(to, found = null) { this.trackTo = to ? { ...to, found, time: 0 } : null; if (this.pet) this.pet.scent = this.trackTo; }

  // on er usant når det ikke skal være noen dyr her nå.
  update(delta, on = true) {
    const { game } = this;
    // Er det på tur, er det ikke her. waits er stedet der du finner det igjen, se dyretur.js.
    const away = on && Boolean(petAway());
    const kind = on && (!away || this.waits) ? petKind() : null;
    if (on && kind && cameHome()) this.word = { text: `${nameOfPet(kind)} is home!\nFull of fruit.`, wait: 3 };
    if (away && this.tells && !this.told) { this.told = true; this.word = { text: `${nameOfPet(petKind())} is out finding fruit!\nLook in the jungle.`, wait: 5 }; }
    if (this.word && !game.note?.visible && !game.trip && (this.word.wait -= delta) < 0) { game.say(this.word.text, 5); this.word = null; }
    // Den lille klonen skifter klær når du gjør det.
    const looks = kind === 'klone' ? JSON.stringify(myLook()) : null;
    if (looks !== this.looks && kind === this.kind && this.pet) { const { x, z, ground, heading } = this.pet; this.from = { x, z, ground, heading }; this.kind = null; }
    this.looks = looks;
    if (kind !== this.kind && game.figureLight) this.fetch(kind, this.from ?? this.waits ?? null);
    this.from = null;
    this.evolves(delta);
    const { pet } = this;
    if (this.bought !== stamp()) { this.bought = stamp(); if (pet) dressPet(pet, petWear()); }
    if (pet && this.waits) { pet.mood = 1; pet.petted = 0; pet.show(delta, this.waits.how); } else if (pet) {
      const lead = this.lead(game.head, game.forward);
      lead.food = this.food?.() ?? null;
      const taken = this.ball.state === 'hand' || this.ball.aimed;
      pet.clicked = this.clicked && !taken;
      pet.pressed = this.pressed && Boolean(document.pointerLockElement);
      this.quiet = max(0, (this.quiet ?? 0) - delta);
      if (game.inVR && !game.trip) this.shouts();
      if (pet.called && !lead.flies) pet.come(lead);
      this.ball.update(delta, this.clicked && taken, !lead.food && !this.busy?.());
      pet.follow(delta, lead);
      const seen = gap(pet, game.head) < SEEN;
      if (pet.root.visible !== seen) pet.root.visible = pet.shadow.mesh.visible = seen;
    }
    const click = this.clicked && !(pet && this.aimed);
    this.clicked = false;
    this.hearts.update(delta);
    this.guests(delta, on, click);
    this.reaches(delta);
  }

  // Gjelder et klikk på skjermen dyret eller ballen? Da skal det ikke også dytte noen eller slå på noe.
  get aimed() {
    const { pet, ball, game } = this;
    return Boolean(pet) && !this.waits && !game.inVR && (ball.state === 'hand' || ball.aimed || (gap(game.head, pet) < 2.4 + pet.wide && aims(game, pet.spot(0, pet.own.crown[0] * 0.7 * pet.size, 0), 0.32 * max(1, 0.8 * pet.size))));
  }

  // Er hånda ved dyret eller ballen? Da skal den klappe og ta, ikke dra deg bortover gulvet, se spill.js.
  near(palm) {
    const { pet, ball, game: { head, forward } } = this;
    // Ser du ned på det og er helt inntil, er det også fritt på veien dit.
    const wide = (at) => { const to = at.clone().sub(head); return to.length() < 1.6 && to.angleTo(forward) < 0.6 ? 0.8 : 0.3; };
    if (ball.state === 'gulv' && palm.distanceTo(ball.at) < wide(ball.at)) return true;
    return [pet, ...[...this.others.values()].map((o) => o.pet)].some((p) => p && !p.coming && !p.away && !p.leapt && hypot(palm.x - p.x, palm.z - p.z) < wide(p.spot(0, 0.2, 0)) * max(1, p.size) && palm.y - p.ground < p.own.crown[0] * p.size + 0.2);
  }

  guests(delta, on, click = false) {
    const { game, others } = this;
    const all = on ? [...(game.together?.guests ?? [])].filter(([, g]) => g.shown && !g.beast && g.look?.pet && gap(g.head, game.head) < SEEN).sort((a, b) => gap(a[1].head, game.head) - gap(b[1].head, game.head)).slice(0, GUESTS) : [];
    for (const [seat, o] of others) if (!all.some(([s, g]) => s === seat && g.look.pet.kind === o.kind && g.look === o.look)) { o.gone = true; o.pet?.dispose(); others.delete(seat); }
    for (const [seat, guest] of all) {
      const { kind, size, form } = guest.look.pet;
      if (!others.has(seat)) {
        const mine = { kind, look: guest.look, pet: null };
        others.set(seat, mine);
        const lead = this.lead(guest.head, guest.forward);
        makePet(game, kind, this.group, this.place, { x: lead.x, z: lead.z, ground: lead.h, size, form }, guest.look).then((pet) => { if (mine.gone || this.gone) pet.dispose(); else { mine.pet = pet; dressPet(pet, guest.look.pet.wear); pet.onLove = (at) => this.hearts.burst(at); pet.appear(lead, guest.forward); } }).catch((error) => console.error(error));
      }
      const { pet } = others.get(seat);
      if (pet) Object.assign(pet, { clicked: click, pressed: this.pressed });
      if (!pet) continue;
      pet.goalSize = size;
      pet.follow(delta, this.lead(guest.head, guest.forward), false);
    }
  }

  dispose() {
    this.gone = true;
    removeEventListener('mousedown', this.click);
    removeEventListener('mouseup', this.lift);
    removeEventListener('keydown', this.key);
    this.game.stroke = null;
    this.pet?.dispose();
    for (const o of this.others.values()) { o.gone = true; o.pet?.dispose(); }
    this.others.clear();
    this.hearts.dispose();
    this.ball.dispose();
  }
}
