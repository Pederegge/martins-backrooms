// Monstrene du setter ut i Sandbox. De er enten snille og rusler rundt, eller sultne og løper etter deg. De sultne slipper deg igjen, og de som er satt til DEADLY, dreper deg.
// Med venner over nett styrer lederen dem, og hos de andre går de samme stedene.
import * as THREE from 'three';
import { isFree } from './figurer.js';
import { nameOf } from './slagene.js';
import { pick } from './valg.js';

export const MOST = 3;
const SPEAKS = 0.12; // sekunder mellom hver gang vi sier hvor de er
const REST = 3;      // sekunder et monster som tok deg, holder seg unna
const FULL = 7;      // og etter at det drepte deg. Da er du tilbake et annet sted
export const MOODS = ['friendly', 'hungry', 'deadly'];
// De som passer på en bane der man går rundt, i den rekkefølgen de vises. Bossene er for store.
const ALL = ['vanlig', 'liten', 'stor', 'mutant', 'sagmann', 'sag', 'kriger', 'skjold', 'kryper', 'hornet', 'spytter', 'kjempe'];
export const kinds = () => ALL.filter(isFree).map((id) => ({ id, name: nameOf(id) }));

const SPITS = 4.5;   // så langt unna står spytteren
const LAGS = 9;      // hvor tett et monster i gripestrålen følger hånden
const THROWN = 13;   // så fort kan du kaste det, i meter i sekundet
const LOST = 1.2;    // sekunder uten beskjed fra den som holder det, før det faller
const EYES = 0.75;   // så høyt over gulvet banen regner med at øynene er

const short = (x) => Math.round(x * 100) / 100;
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const CALM = { at: { x: 0, z: 0, hidden: true, sheltered: true, running: false, lifted: false }, eye: new THREE.Vector3(), hit() {} };

export class Beasts {
  constructor(range) {
    Object.assign(this, { range, game: range.game, mood: pick('sandbox', 'monsters'), list: [], known: new Set(['vanlig']), wait: 0, told: false });
  }

  get hungry() { return this.mood !== 'friendly'; }

  get deadly() { return this.mood === 'deadly'; }

  // De lages etter kapittelet. Her er de våkne om dagen også.
  wake(m) {
    if (Object.hasOwn(m, 'hunt')) return;
    m.hunt = (delta, player, eye, look) => Object.getPrototypeOf(m).hunt.call(m, delta, player, eye, look, 1);
    m.prey = CALM;
  }

  // Du satte ut et monster foran deg. Svarer nei når det er fullt.
  add(kind) {
    const { net } = this.range;
    if (this.list.length >= MOST) return false;
    const { level, bane } = this.range.game;
    const at = { ...this.range.spotAhead(4.5) };
    at.y ??= bane.floorFor(at.x, at.z, level - 0.45); // der du står, oppe på loftet eller nede
    if (!net.leads) net.tell('dyr', { k: kind, x: short(at.x), y: short(at.y), z: short(at.z) }, net.boss);
    else this.rise(kind, at);
    return true;
  }

  async rise(kind, at, slot = this.game.monsters.findIndex((m) => !this.list.some((b) => b.monster === m) && (m.tip === null || m.sunk >= 1))) {
    const monster = this.game.monsters[slot];
    if (!monster || !ALL.includes(kind) || this.list.some((b) => b.slot === slot)) return;
    const beast = { slot, kind, monster, at, goal: null, ready: false };
    this.list.push(beast);
    try {
      const body = kind === 'skjold' ? 'kriger' : kind; // den samme kroppen, med skjold
      if (!this.known.has(body)) (await this.game.recruit(body))();
      this.known.add(body);
    } catch (error) { console.warn(kind, error); this.list.splice(this.list.indexOf(beast), 1); return; }
    if (this.range.gone || !this.list.includes(beast)) return;
    this.wake(monster);
    this.stand(beast);
    monster.hunter.y = at.y ?? 0;
    monster.rise(kind, at);
    monster.tip = null;
    monster.friendly = 0;
    this.game.cold = true;
    beast.ready = true;
  }

  // Et monster går på gulvet det selv står på. Banen svarer ellers for den høyden du er i. Hos dem som ikke leder, går det dit lederen sier.
  stand(beast) {
    const { bane, net } = this.range;
    const { hunter } = beast.monster;
    const from = (f) => {
      const { eyes } = bane;
      bane.eyes = () => hunter.y + EYES;
      try { return f(); } finally { bane.eyes = eyes; }
    };
    const own = Object.getPrototypeOf(hunter);
    if (this.range.wilds) { this.range.wilds.bane.duel.guide.lead(hunter); hunter.seeks = () => this.hungry; }
    hunter.depth = () => from(() => own.depth.call(hunter));
    hunter.update = (delta, ...rest) => from(() => {
      beast.monster.placed = Boolean(beast.fly) || !net.leads; // da skal den ikke dyttes herfra, se monstre/avstand.js
      if (beast.fly) return this.soar(beast, Math.min(delta, 0.05));
      if (!net.leads) return this.walk(beast, delta);
      this.spaced(beast.monster);
      return own.update.call(hunter, delta, ...rest);
    });
  }

  // --- I gripestrålen ---

  // Er det oppe av bakken og på beina?
  stands({ ready, monster }) { return ready && monster.away <= 0 && monster.sunk <= 0.02 && monster.tip === null; }

  middle({ monster: { hunter, kind } }) { return new THREE.Vector3(hunter.x, hunter.y + 0.8 * kind.size, hunter.z); }

  grab(b) {
    const { hunter } = b.monster;
    b.fly = { at: new THREE.Vector3(hunter.x, hunter.y, hunter.z), speed: new THREE.Vector3(), held: true, mine: true, wait: 0, spin: 0 };
    b.monster.voice.once('hyl2', 0.5);
  }

  // Den som holder det, flytter det mot to. Svarer nei når det ikke går lenger.
  lift(b, to, dt) {
    const { fly, monster } = b;
    if (!fly?.mine || !this.list.includes(b) || monster.away > 0) return false;
    const { bane } = this.range;
    if (bane.wallsBetween(this.game.head.x, this.game.head.z, fly.at.x, fly.at.z)) { this.toss(b); return false; }
    const go = to.setY(to.y - 0.8 * monster.kind.size).sub(fly.at).multiplyScalar(LAGS).clampLength(0, THROWN);
    fly.speed.lerp(go, 1 - Math.exp(-14 * dt));
    this.shift(b, dt);
    this.tells(b, dt);
    return true;
  }

  toss(b, speed = null) {
    const { fly } = b;
    if (!fly) return;
    if (speed) fly.speed.copy(speed);
    fly.held = false;
    fly.speed.clampLength(0, THROWN);
    fly.spin = Math.min(9, fly.speed.length());
    if (fly.speed.length() > 3) this.game.sound.once('kast');
    this.tells(b, 9);
  }

  // Kastes opp av trampolinen eller kanonen. Bare lederen gjør dette.
  fling(b, way) {
    const { hunter } = b.monster;
    b.fly = { at: new THREE.Vector3(hunter.x, hunter.y + 0.12, hunter.z), speed: way.clampLength(0, 14), wait: 0, spin: 5, held: false };
    b.monster.voice.once('hyl2', 0.5);
  }

  // Nok ballonger løfter det. Det henger der og spreller til noen skyter dem.
  floats(b) {
    const { size } = b.monster.kind;
    const enough = this.range.toys.tied(`b${b.slot}`).length >= Math.max(2, Math.round(1 + size));
    if (enough && !b.fly && this.stands(b)) {
      const { hunter } = b.monster;
      b.fly = { at: new THREE.Vector3(hunter.x, hunter.y, hunter.z), speed: new THREE.Vector3(), wait: 0, spin: 0.7 };
    }
    if (b.fly) b.fly.floats = enough && !b.fly.held;
  }

  // Lederen må vite hvor det er når en av de andre holder det.
  tells({ slot, fly }, dt) {
    const { net } = this.range;
    if (net.leads || (fly.wait -= dt) > 0) return;
    fly.wait = SPEAKS;
    net.tell('loft', { i: slot, h: fly.held ? 1 : 0, p: fly.at.toArray().map(short), v: fly.speed.toArray().map(short) }, net.boss);
  }

  lifted(d, seat) {
    const b = this.list.find((o) => o.slot === d.i && o.ready);
    const good = (a, most) => Array.isArray(a) && a.length === 3 && a.every((x) => Number.isFinite(x) && Math.abs(x) < most);
    if (!b || b.monster.away > 0 || !good(d.p, 500) || !good(d.v, 60) || !this.range.bane.isInside(d.p[0], d.p[2])) return;
    if (b.fly?.held && b.fly.seat !== seat) return; // en annen har det
    if (!b.fly && !d.h) return;
    b.fly ??= { at: new THREE.Vector3(b.monster.hunter.x, b.monster.hunter.y, b.monster.hunter.z), speed: new THREE.Vector3(), wait: 0, spin: 0, seat };
    Object.assign(b.fly, { seat, held: d.h === 1, goal: new THREE.Vector3(...d.p), heard: this.range.clock });
    b.fly.speed.set(...d.v).clampLength(0, THROWN);
    if (!d.h) { b.fly.at.copy(b.fly.goal); b.fly.spin = Math.min(9, b.fly.speed.length()); }
  }

  // Flytter det et stykke, men ikke gjennom vegger, gulv og tak. Svarer med om det står på gulvet.
  shift({ fly, monster: { kind } }, dt) {
    const { bane, toys } = this.range;
    const { at, speed } = fly;
    const wide = 0.3 * kind.size;
    for (let left = dt; left > 1e-4; left -= 0.02) {
      const step = Math.min(left, 0.02);
      for (const axis of ['x', 'z']) {
        const go = speed[axis] * step;
        const edge = { x: at.x, z: at.z };
        edge[axis] += go + Math.sign(go) * wide;
        if (go && toys.stops({ x: at.x, y: at.y + 0.5, z: at.z }, edge.x, edge.z, 0.4)) speed[axis] *= -0.35; else at[axis] += go;
      }
      at.y += speed.y * step;
    }
    const floor = toys.under({ x: at.x, y: at.y + 0.5, z: at.z }, 0.4);
    const roof = Math.max(floor, bane.roofOver(at.x, at.z, at.y + 0.5) - 1.75 * kind.size);
    if (at.y > roof) { at.y = roof; speed.y = Math.min(0, speed.y); }
    if (at.y > floor) return false;
    at.y = floor;
    speed.y = Math.max(0, speed.y);
    return true;
  }

  // Et monster som er i lufta. Det spreller med beina, og blir liggende litt fortumlet når det lander.
  soar(b, dt) {
    const { fly, monster } = b;
    const { hunter } = monster;
    if (fly.held && !fly.mine) {
      fly.goal.addScaledVector(fly.speed, dt);
      fly.at.lerp(fly.goal, 1 - Math.exp(-14 * dt));
      if (this.range.clock - fly.heard > LOST) fly.held = false;
    } else if (fly.floats) {
      const { clock, bane } = this.range;
      const high = fly.at.y - bane.groundAt(fly.at.x, fly.at.z);
      fly.speed.lerp(new THREE.Vector3(0.35 * Math.sin(clock * 0.4 + b.slot * 2), high < 2.2 ? 0.75 : 0.15 * Math.sin(clock), 0.35 * Math.cos(clock * 0.33 + b.slot)), 1 - Math.exp(-2 * dt));
      fly.spin = 0.7;
      this.shift(b, dt);
    } else if (!fly.held) {
      fly.speed.y -= 9 * (this.game.arms?.pull ?? 1) * dt;
      const fast = fly.speed.length();
      if (this.shift(b, dt)) {
        b.fly = null;
        hunter.stun = Math.max(hunter.stun, fast > 4 ? 3 : 1);
        monster.shaking = fast > 4;
        this.game.sound.from('bit', [fly.at.x, fly.at.y, fly.at.z], { level: Math.min(1, 0.2 + fast * 0.08), rate: 0.4 });
        this.range.puffs.puff(fly.at.x, fly.at.y + 0.1, fly.at.z, 0.4 * monster.kind.size, 0.6, 0, 0.3, 0);
      }
    }
    hunter.turn += fly.spin * dt;
    Object.assign(hunter, { x: fly.at.x, y: fly.at.y, z: fly.at.z, speed: b.fly ? 3.5 : 0, state: 'lusker', goal: null });
    return false;
  }

  // Spytteren holder avstand og spytter i stedet for å løpe helt bort til deg.
  spaced({ kind, hunter }) {
    if (!kind.spits) return;
    const near = this.range.fighters.filter((f) => !f.bot && !f.down).sort((a, b) => gap(a.at, hunter) - gap(b.at, hunter))[0];
    const far = near ? gap(near.at, hunter) : Infinity;
    hunter.ring = null;
    if (!this.hungry || hunter.state !== 'jager' || far > SPITS + 2) return;
    const way = Math.atan2(hunter.x - near.at.x, hunter.z - near.at.z);
    hunter.ring = { x: near.at.x + Math.sin(way) * SPITS, z: near.at.z + Math.cos(way) * SPITS };
  }

  drop(beast, quick = true) {
    this.list.splice(this.list.indexOf(beast), 1);
    beast.fly = null;
    const { monster } = beast;
    delete monster.hunter.update;
    delete monster.placed;
    delete monster.hunter.depth;
    this.range.wilds?.bane.duel.guide.free(monster.hunter);
    monster.prey = CALM;
    if (quick) { monster.banish(); monster.sunk = 1; monster.root.visible = false; }
  }

  clear() { for (const b of [...this.list]) this.drop(b); }

  // Hvem et sultent monster løper etter: den nærmeste av dere.
  aim(monster) {
    if (!this.hungry) return CALM;
    const { range } = this;
    const near = range.fighters.filter((f) => !f.bot && !f.down && !(f.pal?.unseen > range.clock)).sort((a, b) => gap(a.at, monster.hunter) - gap(b.at, monster.hunter))[0];
    if (!near || (Math.abs(near.low - monster.hunter.y) > 1.2 && gap(near.at, monster.hunter) < 3)) return CALM; // den når deg ikke fra etasjen under
    if (near.id === 'you') return null;
    return { at: { ...near.at, hidden: false, sheltered: false, running: true, lifted: false }, eye: near.chest, hit: () => { this.rest(monster, near.at); range.net.tell('tatt', { i: this.list.find((b) => b.monster === monster)?.slot }, near.pal.seat); } };
  }

  rest(monster, from = monster.hunter) {
    monster.shove(from.x, from.z, 1.2);
    monster.hunter.stun = Math.max(monster.hunter.stun, this.deadly ? FULL : REST);
  }

  update(delta) {
    const { net } = this.range;
    if (this.game.scare) return; // et av dem har deg nå
    for (const b of [...this.list]) {
      const { monster } = b;
      if (!b.ready) continue;
      // Noen slo det. Det blir liggende litt og er så borte.
      if (monster.away > 0) {
        monster.away = Infinity;
        this.drop(b, false);
        if (net.leads) this.range.games?.felled();
        if (!net.leads) { net.tell('felt', { i: b.slot }, net.boss); this.fallen = { slot: b.slot, until: this.range.clock + 1.5 }; }
        continue;
      }
      monster.root.visible = true;
      if (monster.kind.shoots && (!this.hungry || this.game.skills.active('usynlig'))) Object.assign(monster, { reload: Math.max(monster.reload, 2), full: 0 }); // snille monstre spytter ikke
      b.at = { x: monster.hunter.x, z: monster.hunter.z };
      if (net.leads) this.floats(b);
      monster.prey = net.leads && !b.fly ? this.aim(monster) : CALM;
    }
    if (!net.leads || !net.company || (this.wait -= delta) >= 0) return;
    this.wait = SPEAKS;
    if (this.list.length || this.told) net.tell('dyrene', { l: this.list.filter((b) => b.ready).map((b) => [b.slot, b.kind, short(b.monster.hunter.x), short(b.monster.hunter.z), short(b.monster.hunter.turn), b.monster.hunter.state === 'jager' ? 1 : 0, short(b.monster.hunter.y), b.fly ? 1 : 0]) });
    this.told = this.list.length > 0;
  }

  // Hos dem som ikke leder: kroppen går dit den er der.
  walk({ monster: { hunter }, goal }, delta) {
    if (!goal) { hunter.speed = 0; return false; }
    if (goal.flies) hunter.y += (goal.y - hunter.y) * (1 - Math.exp(-12 * delta));
    else if (Math.abs(goal.y - hunter.y) > 0.8) hunter.y = goal.y;
    const far = gap(goal, hunter);
    const k = far > 3 ? 1 : 1 - Math.exp(-9 * delta);
    const [x, z] = [hunter.x, hunter.z];
    hunter.x += (goal.x - x) * k;
    hunter.z += (goal.z - z) * k;
    hunter.turn += angle(goal.turn - hunter.turn) * Math.min(1, delta * 8);
    const pace = far > 3 || !delta ? 0 : Math.hypot(hunter.x - x, hunter.z - z) / delta;
    hunter.speed += (Math.min(4, pace) - hunter.speed) * Math.min(1, delta * 6);
    if (!goal.flies) hunter.y += (hunter.depth() - hunter.y) * Math.min(1, delta * 9);
    hunter.state = goal.chases ? 'jager' : 'lusker';
    return false;
  }

  // --- Det som kommer fra de andre ---

  asked(d) { if ([d.y ?? 0].every(Number.isFinite) && Number.isFinite(d.x) && Number.isFinite(d.z) && this.range.bane.isInside(d.x, d.z)) this.rise(d.k, { x: d.x, y: d.y, z: d.z }); }

  felled(d) {
    const b = this.list.find((o) => o.slot === d.i && o.ready);
    if (b) this.game.fell(b.monster, null, false);
  }

  follow(d) {
    if (!Array.isArray(d.l) || this.game.scare) return;
    const seen = new Set();
    for (const [slot, kind, x, z, turn, chases, y = 0, flies = 0] of d.l.slice(0, MOST)) {
      if (![x, z, turn, y].every(Number.isFinite) || !this.game.monsters[slot]) continue;
      seen.add(slot);
      if (this.fallen?.slot === slot && this.range.clock < this.fallen.until) continue;
      const b = this.list.find((o) => o.slot === slot);
      if (b && b.kind !== kind) this.drop(b);
      if (!b || b.kind !== kind) this.rise(kind, { x, y, z }, slot);
      else b.goal = { x, y, z, turn, chases: chases === 1, flies: flies === 1 };
    }
    for (const b of [...this.list]) if (!seen.has(b.slot) && b.ready) { this.game.fell(b.monster, null, false); b.monster.away = Infinity; this.drop(b, false); }
  }

  // Du er drept og tilbake. Alle monstrene er der de var.
  again() {
    for (const { monster, ready } of this.list) if (ready) { monster.settle(); monster.sunk = 0; monster.root.visible = true; monster.show(); }
  }

  dispose() {
    this.clear();
    for (const m of this.game.monsters) { delete m.hunt; m.prey = null; }
  }
}
