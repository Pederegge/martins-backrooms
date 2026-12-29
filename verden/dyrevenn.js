// Dyret som er med deg i den store jungelen og i lobbyen. Det går der du gikk, hopper opp dit du hoppet, og kommer etter når du har svingt deg langt av gårde.
// Står du stille, setter det seg foran deg der du ser det. Klapper du det, blir det glad. Holder du mat i hånda, kommer det og tar den, se dyremat.js.
// De andre i rommet ser dyret ditt også. Hver maskin går med det selv, så ingenting om hvor det er blir sendt, bare hvilket det er.
import * as THREE from 'three';
import { SPECIES, SmallPet, loadPet } from '../monstre/smaadyr.js';
import { petKind, sizeOf } from './dyret.js';
import { between, clamp, gap, pick, wrap } from './smaatt.js';

const [CRUMB, KEEPS] = [0.35, 60]; // meter mellom hvert punkt på veien din, og så mange punkter huskes
const [NEAR, OFF] = [1.5, 2.9];   // så nær slår det seg til ro, og så langt unna må du være før det går etter
const LOST = 13;             // lenger unna enn dette kommer det rett bort til deg
const PATIENCE = 2.2;        // og det gjør det også når det ikke har kommet nærmere på så mange sekunder
const STEP = 0.42;           // høyere enn dette må det hoppe
const FACE = 0.6;            // nærmere enn dette går det ut av veien
const TOUCH = 0.25;          // så nær hodet må hånda være når du klapper det
const SEEN = 30;             // lenger unna tegnes det ikke
const GUESTS = 4;            // så mange av de andres dyr tegnes samtidig, og bare de nærmeste
const EATS = 2.4;            // sekunder et måltid tar
const TAKES = 1.5;           // så nær må maten være før det hopper opp og tar den

const V = (...a) => new THREE.Vector3(...a);
const { sin, cos, atan2, abs, hypot, min, max } = Math;

export class Companion extends SmallPet {
  // place er stedet: floor(x, z, h) er høyden på gulvet sett fra h, open(x, z, h) om det går an å stå der, og clear(a, b) om det er fri vei.
  static async make(game, kind, group, place, at) {
    const file = await loadPet(kind);
    return new Companion(file, kind, game, group, place, at, game.figureLight);
  }

  constructor(file, kind, game, group, place, at, light) {
    super(file, kind, light, group, { ground: 0, ...at });
    Object.assign(this, { game, place, trail: [], pace: 0, still: 0, slow: 0, petted: 0, mood: 0.5, idle: between(4, 8), trick: null, spotAt: null, meal: null, leapt: null, goalSize: this.size, pop: 0 });
    game.cold = true;
  }

  get at() { return { x: this.x, z: this.z, h: this.ground }; }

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
    this.update(delta, this.game.head, { happy: this.mood, ...how });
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
    // Kommer det ikke fram, eller er du borte for det, kommer det rett til deg så fort du har bakken under deg.
    const apart = far > OFF || tall > 1.2;
    this.slow = apart && far > (this.was ?? 99) - 0.3 * delta ? this.slow + delta : max(0, this.slow - 2 * delta);
    this.was = far;
    if (!lead.flies && (far > LOST || tall > 6 || this.slow > PATIENCE) && this.appear(lead, forward)) { this.sparkle(); this.show(delta); return; }
    if (mine && this.stroked(delta)) {
      this.still += delta;
      this.mood += (1 - this.mood) * min(1, delta * 6);
      this.pace = 0;
      this.trick = null;
      this.face(delta, head, 2);
      this.show(delta, { pose: this.still > 0.8 ? 'sit' : 'stand', closed: sin(this.time * 0.9) > -0.2, tilt: 0.24 * sin(this.time * 1.5) });
      return;
    }
    if (mine && lead.food && this.beg(delta, lead)) return;
    if (gap(head, this) < FACE && tall < 1.2 && !this.away) {
      const a = atan2(this.x - head.x, this.z - head.z);
      this.away = [0.5, -0.5, 1.2, -1.2, 2, -2].map((w) => ({ x: head.x + 1.2 * sin(a + w), z: head.z + 1.2 * cos(a + w), h: this.ground })).find((w) => this.place.open(w.x, w.z, this.ground) && abs(this.place.floor(w.x, w.z, this.ground) - this.ground) < STEP) ?? null;
      this.moving = 0;
    }
    if (this.away) {
      this.moving += delta;
      if (this.go(delta, this.away, 1.8, 0.2) || this.moving > 1.6) this.away = null;
      this.still = 0;
      this.show(delta, { look: head });
      return;
    }
    if (apart || (this.coming && (far > NEAR || tall > STEP))) {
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

  // Det er framme, og du står stille. Det setter seg der du ser det, og finner på litt av hvert.
  settle(delta, lead, mine) {
    const { head, forward } = lead;
    this.still += delta;
    this.idle -= delta;
    if (this.trick) { this.perform(delta, head); return; }
    const way = atan2(forward.x, forward.z);
    const seen = abs(wrap(atan2(this.x - head.x, this.z - head.z) - way)) < 0.75;
    if (mine && !seen && !this.spotAt && this.still > 1.6) {
      this.spotAt = [0.5, -0.5, 0.9, -0.9, 0.1].map((w) => ({ x: head.x + 1.9 * sin(way + w), z: head.z + 1.9 * cos(way + w), h: this.ground })).find((p) => this.place.open(p.x, p.z, this.ground) && this.place.clear(this.at, p)) ?? null;
      this.still = this.spotAt ? 0 : -4;
      this.moving = 0;
    }
    if (this.spotAt) {
      this.moving += delta;
      // Rundt deg, ikke tvers gjennom.
      const goal = gap(this, head) < 1.05 && abs(wrap(atan2(this.x - head.x, this.z - head.z) - atan2(this.spotAt.x - head.x, this.spotAt.z - head.z))) > 0.7 ? this.around(head, this.spotAt) : this.spotAt;
      if (this.go(delta, goal, 1.7, goal === this.spotAt ? 0.15 : 0.05) || this.moving > 4) { this.spotAt = null; this.still = 0; }
      this.show(delta, { look: head });
      return;
    }
    this.pace = max(0, this.pace - 10 * delta);
    if (this.idle < 0) { this.idle = between(5, 11); this.trick = { name: pick(['jump', 'tilt', 'tilt', 'shiver', 'sniff', 'spin']), time: 0, way: pick([-1, 1]) }; return; }
    if (abs(wrap(atan2(head.x - this.x, head.z - this.z) - this.heading)) > (this.still > 1.2 ? 0.9 : 0.25)) this.face(delta, head, 3.4);
    this.show(delta, { pose: this.still > 45 ? 'lie' : this.still > 1.1 ? 'sit' : 'stand', closed: this.still > 60, look: seen || sin(this.time * 0.35) > -0.3 ? head : this.spot(1.5 * sin(this.time * 0.23), 0.4, 2) });
  }

  around(head, to) {
    const a = atan2(this.x - head.x, this.z - head.z);
    const b = a + clamp(wrap(atan2(to.x - head.x, to.z - head.z) - a), -0.6, 0.6);
    return { x: head.x + 1.3 * sin(b), z: head.z + 1.3 * cos(b), h: this.ground };
  }

  perform(delta, head) {
    const { trick } = this;
    const first = !trick.time;
    const t = (trick.time += delta);
    const long = { jump: 0.7, tilt: 2, shiver: 1, sniff: 2.4, spin: 0.9 }[trick.name];
    if (t > long) { this.trick = null; this.still = 1.2; }
    if (first && (trick.name === 'jump' || trick.name === 'spin')) this.jump();
    if (first && trick.name === 'shiver') this.shiver();
    if (trick.name === 'spin') this.heading += trick.way * delta * 2 * Math.PI / long;
    this.show(delta, trick.name === 'tilt' ? { pose: 'sit', look: head, tilt: trick.way * 0.36 * sin(Math.PI * min(1, t / long)) ** 0.4 } : trick.name === 'sniff' ? { pose: 'eat' } : { look: head, happy: 0.9 });
  }

  // Klapper du det? I brillene med hånda, på skjermen ved å klikke på det.
  stroked(delta) {
    const { game } = this;
    const { clicked } = this;
    this.clicked = false;
    if (gap(game.head, this) > 2.2) return false;
    const { crown } = this;
    if (game.inVR) {
      const hand = Object.entries(game.hands()).find(([, h]) => h.position.distanceTo(crown) < TOUCH * max(1, this.size));
      if (hand) {
        if (this.petted <= 0) this.loved();
        this.petted = 0.7;
        if ((this.purr = (this.purr ?? 0) - delta) < 0) { this.purr = 0.28; game.shudder?.(0.14, 80, hand[0]); }
      }
    } else if (clicked && aims(game, crown, 0.32)) { if (this.petted <= 0) this.loved(); this.petted = 1.5; }
    return this.petted > 0;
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
    if (far > TAKES * 0.62) { this.go(delta, { ...food.at, h: this.ground }, clamp(1.5 * far, 1.6, 4.5), TAKES * 0.55); this.show(delta, { look: food.at }); return far < 9; }
    this.pace = 0;
    this.face(delta, food.at, 6);
    this.wants = (this.wants ?? 0) + delta;
    if (this.wants > 0.7 && far < TAKES) {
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
    Object.assign(this, { game, group, place, food, pet: null, kind: null, others: new Map(), hearts: new Hearts(group) });
    this.click = (e) => { if (e.button === 0 && document.pointerLockElement && this.pet) this.pet.clicked = true; };
    addEventListener('mousedown', this.click);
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
    if (!kind) return;
    const { game } = this;
    const lead = this.lead(game.head, game.forward);
    Companion.make(game, kind, this.group, this.place, { x: lead.x, z: lead.z, ground: lead.h, size: sizeOf(kind), ...from }).then((pet) => {
      if (this.gone || this.kind !== kind) { pet.dispose(); return; }
      this.pet = pet;
      pet.goalSize = sizeOf(kind);
      pet.onLove = (at) => this.hearts.burst(at);
      if (from) { pet.pop = 1; pet.mood = 1; pet.jump(); } else if (!pet.appear(lead, game.forward)) pet.slow = 99;
    }).catch((error) => console.error(error));
  }

  // on er usant når det ikke skal være noen dyr her nå.
  update(delta, on = true) {
    const { game } = this;
    const kind = on ? petKind() : null;
    if (kind !== this.kind && game.figureLight) this.fetch(kind, this.from ?? null);
    this.from = null;
    const { pet } = this;
    if (pet) {
      const lead = this.lead(game.head, game.forward);
      lead.food = this.food?.() ?? null;
      pet.follow(delta, lead);
    }
    this.hearts.update(delta);
    this.guests(delta, on);
  }

  guests(delta, on) {
    const { game, others } = this;
    const all = on ? [...(game.together?.guests ?? [])].filter(([, g]) => g.shown && !g.beast && g.look?.pet && gap(g.head, game.head) < SEEN).sort((a, b) => gap(a[1].head, game.head) - gap(b[1].head, game.head)).slice(0, GUESTS) : [];
    for (const [seat, o] of others) if (!all.some(([s, g]) => s === seat && g.look.pet.kind === o.kind)) { o.gone = true; o.pet?.dispose(); others.delete(seat); }
    for (const [seat, guest] of all) {
      const { kind, size } = guest.look.pet;
      if (!others.has(seat)) {
        const mine = { kind, pet: null };
        others.set(seat, mine);
        const lead = this.lead(guest.head, guest.forward);
        Companion.make(game, kind, this.group, this.place, { x: lead.x, z: lead.z, ground: lead.h, size }).then((pet) => { if (mine.gone || this.gone) pet.dispose(); else { mine.pet = pet; pet.appear(lead, guest.forward); } }).catch((error) => console.error(error));
      }
      const { pet } = others.get(seat);
      if (!pet) continue;
      pet.goalSize = size;
      pet.follow(delta, this.lead(guest.head, guest.forward), false);
    }
  }

  dispose() {
    this.gone = true;
    removeEventListener('mousedown', this.click);
    this.pet?.dispose();
    for (const o of this.others.values()) { o.gone = true; o.pet?.dispose(); }
    this.others.clear();
    this.hearts.dispose();
  }
}
export { SPECIES };
