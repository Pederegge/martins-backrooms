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
      if (!this.known.has(kind)) (await this.game.recruit(kind))();
      this.known.add(kind);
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
    hunter.depth = () => from(() => own.depth.call(hunter));
    hunter.update = (delta, ...rest) => from(() => {
      if (!net.leads) return this.walk(beast, delta);
      this.spaced(beast.monster);
      return own.update.call(hunter, delta, ...rest);
    });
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
    const { monster } = beast;
    delete monster.hunter.update;
    delete monster.hunter.depth;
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
        if (!net.leads) { net.tell('felt', { i: b.slot }, net.boss); this.fallen = { slot: b.slot, until: this.range.clock + 1.5 }; }
        continue;
      }
      monster.root.visible = true;
      if (monster.kind.shoots && (!this.hungry || this.game.skills.active('usynlig'))) Object.assign(monster, { reload: Math.max(monster.reload, 2), full: 0 }); // snille monstre spytter ikke
      b.at = { x: monster.hunter.x, z: monster.hunter.z };
      monster.prey = net.leads ? this.aim(monster) : CALM;
    }
    if (!net.leads || !net.company || (this.wait -= delta) >= 0) return;
    this.wait = SPEAKS;
    if (this.list.length || this.told) net.tell('dyrene', { l: this.list.filter((b) => b.ready).map((b) => [b.slot, b.kind, short(b.monster.hunter.x), short(b.monster.hunter.z), short(b.monster.hunter.turn), b.monster.hunter.state === 'jager' ? 1 : 0, short(b.monster.hunter.y)]) });
    this.told = this.list.length > 0;
  }

  // Hos dem som ikke leder: kroppen går dit den er der.
  walk({ monster: { hunter }, goal }, delta) {
    if (!goal) { hunter.speed = 0; return false; }
    if (Math.abs(goal.y - hunter.y) > 0.8) hunter.y = goal.y;
    const far = gap(goal, hunter);
    const k = far > 3 ? 1 : 1 - Math.exp(-9 * delta);
    const [x, z] = [hunter.x, hunter.z];
    hunter.x += (goal.x - x) * k;
    hunter.z += (goal.z - z) * k;
    hunter.turn += angle(goal.turn - hunter.turn) * Math.min(1, delta * 8);
    const pace = far > 3 || !delta ? 0 : Math.hypot(hunter.x - x, hunter.z - z) / delta;
    hunter.speed += (Math.min(4, pace) - hunter.speed) * Math.min(1, delta * 6);
    hunter.y += (hunter.depth() - hunter.y) * Math.min(1, delta * 9);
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
    for (const [slot, kind, x, z, turn, chases, y = 0] of d.l.slice(0, MOST)) {
      if (![x, z, turn, y].every(Number.isFinite) || !this.game.monsters[slot]) continue;
      seen.add(slot);
      if (this.fallen?.slot === slot && this.range.clock < this.fallen.until) continue;
      const b = this.list.find((o) => o.slot === slot);
      if (b && b.kind !== kind) this.drop(b);
      if (!b || b.kind !== kind) this.rise(kind, { x, y, z }, slot);
      else b.goal = { x, y, z, turn, chases: chases === 1 };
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
