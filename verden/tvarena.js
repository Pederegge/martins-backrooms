// Det Produsenten kan gjøre i arenaen (Gladiator): velge hvem som kommer i neste bølge, mutere dem, og hjelpe når det blir for hardt. Se tvsjef.js.
// Seerne vil ha en jevn kamp, se ArenaRatings i seertall.js. Bølgen veier like mye som uten Produsenten, og det er aldri flere oppe samtidig enn gladiator.js sier.
import * as THREE from 'three';
import { CELL, SIZE } from './bane.js';
import { number, short } from './fellesskap.js';
import { FOES, HUGE } from './gladiator.js';
import { SKILLS } from '../monstre/evner.js';
import { ARENA_OPENS, ArenaRatings } from './seertall.js';
import { STRAINS, power } from './studioting.js';
import { LIVES, Stage } from './tvscene.js';

const ACTS = {
  neste: { cost: 0, wait: 0.4 }, mutant: { cost: 40, wait: 14 }, en: { cost: 35, wait: 16 }, raseri: { cost: 30, wait: 22 },
  liv: { cost: 55, wait: 25 }, evne: { cost: 40, wait: 25 }, skall: { cost: 25, wait: 8 }, reklame: { cost: 0, wait: 45 }, jubel: { cost: 0, wait: 6 },
};
const OWN = { en: ['cost'], evne: ['cost'], liv: ['cost'] };
const ALL = ['vanlig', 'liten', 'kryper', 'stor']; // dem kan alle sende
const EARLY = 2;                      // så mange bølger før de ellers kommer, kan de velges
const PICKS = 3;                      // høyst så mange slag i en bølge
const WAITS = [12, 4];                // så lenge venter neste bølge på Produsenten, i sekunder, og når valget er tatt
const MORE = 2;                       // ekstra monstre i hver bølge
const BRED = (wave) => Math.min(3, 1 + Math.floor(wave / 4)); // så mange i bølgen er muterte
const PLAIN = ['lyser', 'gull'];      // mutasjonene en boss tåler. De andre endrer størrelsen, og da passer ikke slagene
const RAGE = { windup: 0.82, pause: 0.5, together: 1 };

export class Studio extends Stage {
  constructor(show, chapter) {
    super(show, chapter);
    Object.assign(this, { blind: true, next: null, bred: null, up: new Map(), extra: 0, wave: chapter.wave, rage: 0 });
    const { kit } = this;
    if (show.ratings?.constructor !== ArenaRatings) show.ratings = new ArenaRatings({ first: power(kit, 'fans', 'first'), owns: Object.keys(ARENA_OPENS).filter((k) => kit[k] > 0) });
    chapter.booker = this;
  }

  get acts() {
    const { ratings } = this.show;
    return Object.fromEntries(Object.entries(ACTS).filter(([k]) => ratings.has(k)).map(([k, act]) => [k, { ...act, ...Object.fromEntries((OWN[k] ?? []).map((what) => [what, power(this.kit, k, what)])) }]));
  }
  get shut() { const { ratings } = this.show; return Object.fromEntries(Object.keys(ACTS).filter((k) => !ratings.has(k)).map((k) => [k, ARENA_OPENS[k]])); }

  get ground() { return this.bane.shared ?? this.bane.key; }
  get floor() { return this.chapter.wave; }
  get fighting() { return this.chapter.state === 'slag'; }
  get live() { const { game, chapter } = this; return !game.trip && !game.travelling && !game.scare && !game.quest.dead && (chapter.state !== 'sverd' || game.sword.owned); }

  // Hvem Produsenten kan velge nå: 0 er at det går, 1 at den må låses opp, og ellers bølgen den kan komme fra.
  open(kind) {
    if (!ALL.includes(kind) && !this.kit[`a_${kind}`]) return 1;
    const from = FOES[kind].from - EARLY;
    return this.chapter.wave + 1 < from ? from : this.chapter.kinds.has(kind) ? 0 : -1; // -1 er at figuren ikke er hentet ennå
  }

  // --- Det gladiator.js spør om når bølgen begynner ---

  picks() { return this.next?.v.length ? new Set(this.next.v) : null; }
  get waits() { return WAITS[this.next ? 1 : 0]; }

  // De store er ikke vanlige monstre, men de skal også synes på kartet.
  get giant() { const { huge } = this.chapter; const at = huge?.alive ? huge.root?.position ?? huge.figure?.root?.position : null; return at ? { x: at.x, z: at.z } : null; }

  get state() {
    const { chapter, game, giant } = this;
    const at = ({ x, z }) => [short(x), short(z)];
    return {
      g: this.ground, l: this.live ? 1 : 0, q: 0, d: 0, e: chapter.wave, t: Math.floor(chapter.time), n: chapter.felled, h: game.quest.lives, i: this.gifts, u: {},
      b: Object.fromEntries(Object.entries(this.acts).map(([k, a]) => [k, a.cost])), o: this.shut, ...this.show.ratings.news,
      j: this.peels.map((o) => [short(o.x), short(o.z), 1]), r: [], s: [],
      p: this.apes.map((a, i) => (i ? at(a) : [...at(a), short(Math.atan2(game.forward.x, game.forward.z))])),
      m: [...this.awake.map((m) => [...at(m.hunter), m.attack ? 1 : 0, m.strain ?? 0, m.name, Math.round(100 * Math.min(1, m.health / (this.up.get(m) || m.health || 1)))]), ...(giant ? [[...at(giant), 1, 0, chapter.chief.kind, 100]] : [])],
      // x er det som bare finnes i arenaen: hvor i kampen vi er, hvor mange som er igjen, sekunder til neste bølge, valget til den, om den er en boss, og hvem som kan velges.
      x: { s: chapter.state, n: chapter.foes, w: Math.max(0, Math.ceil(chapter.wait)), v: this.next?.v ?? null, m: this.next?.s ?? 0, b: (chapter.wave + 1) % 5 === 0 ? 1 : 0, k: Object.fromEntries(Object.keys(FOES).map((k) => [k, this.open(k)])), c: chapter.chief?.kind ?? 0 },
    };
  }

  plan(k, x, z, strain = null, list = null) {
    const { chapter, game } = this;
    // Neste bølge kan velges hele tiden, også midt i kampen.
    if (k === 'neste') {
      const v = [...new Set(Array.isArray(list) ? list : [])].filter((o) => Object.hasOwn(FOES, o)).slice(0, PICKS);
      if (v.some((o) => this.open(o))) return 'Not that one yet';
      return v.length || strain ? { v, s: strain } : 'Pick a monster first';
    }
    if (!this.live) return 'Not right now';
    if (k === 'jubel') return {};
    if (['mutant', 'en', 'raseri', 'reklame', 'skall'].includes(k) && !this.fighting) return 'Wait for the next wave';
    if (k === 'reklame') return this.awake.length ? { l: power(this.kit, k, 'lasts') } : 'Nobody is up yet';
    if (k === 'mutant') {
      const s = strain ?? Object.keys(STRAINS).filter((o) => this.kit[`m_${o}`]).at(-1);
      const far = (m) => Math.min(...this.apes.map((a) => Math.hypot(a.x - m.hunter.x, a.z - m.hunter.z)));
      const [m] = this.awake.filter((o) => this.bears(o, s) && !o.attack).sort((a, b) => far(b) - far(a));
      return m ? { i: game.monsters.indexOf(m), s, x: short(m.hunter.x), z: short(m.hunter.z) } : 'Nobody can change right now';
    }
    if (k === 'en') {
      if (this.extra >= MORE) return 'That is enough for one wave';
      if (chapter.huge) return 'No room next to that one';
      const able = (this.next?.v.length ? this.next.v : [...chapter.kinds].filter((o) => FOES[o]?.from <= chapter.wave)).filter((o) => FOES[o]?.cost <= 2 && chapter.kinds.has(o));
      return { n: able[Math.floor(Math.random() * able.length)] ?? 'vanlig' };
    }
    if (k === 'raseri') return this.rage > 0 ? 'They are angry already' : { l: power(this.kit, k, 'lasts') };
    // Resten legges på et sted.
    const c = [Math.floor(x / CELL), Math.floor(z / CELL)];
    if (!this.bane.isInside(x, z) || !this.bane.floorAt(...c) || this.bane.waterAt?.(...c)) return 'Tap inside the arena';
    const at = { x: (c[0] + 0.5) * CELL, z: (c[1] + 0.5) * CELL };
    if (k === 'skall') {
      const most = power(this.kit, k, 'most');
      if (this.peels.length >= most) return most > 1 ? `Only ${most} at a time` : 'One at a time';
      return { ...at, l: power(this.kit, k, 'stun') };
    }
    if (game.quest.items.some((i) => i.gift && i.kind === k && !i.taken)) return 'They have not found the last one yet';
    if (k === 'liv') return game.quest.lives >= LIVES ? 'They have enough lives' : this.gifts >= this.most ? `One extra life every ${power(this.kit, 'liv', 'floor') > 1 ? 2 : 3} waves` : at;
    if (k === 'evne') return { ...at, y: chapter.newSkill() };
    return 'Not here';
  }

  // Så mange liv har Produsenten lov til å gi til nå.
  get most() { return 1 + Math.floor(Math.max(0, this.chapter.wave - 1) / (power(this.kit, 'liv', 'floor') > 1 ? 2 : 3)); }

  // Kan dette monsteret få mutasjonen?
  bears(m, s) { return m.strain !== s && !m.kind.rots && !(m.name in HUGE) && (m.kind.health < 9 || PLAIN.includes(s)); }

  // --- Det som skjer, likt hos alle på laget ---

  does(k, d) {
    const { chapter, game } = this;
    if (k === 'neste') {
      this.next = { v: (Array.isArray(d.v) ? d.v : []).filter((o) => Object.hasOwn(FOES, o)).slice(0, PICKS), s: Object.hasOwn(STRAINS, d.s ?? '') ? d.s : null };
      if (chapter.state === 'pause' && !chapter.net.follows) chapter.wait = Math.min(chapter.wait, WAITS[1]);
      return;
    }
    if (k === 'mutant' || k === 'avl') { const m = game.monsters[Math.round(number(d.i, 0, 99))]; if (m && m.away <= 0 && Object.hasOwn(STRAINS, d.s ?? '')) this.breed(m, d.s); return; }
    if (k === 'en') {
      this.extra++;
      if (!chapter.net.follows && Object.hasOwn(FOES, d.n)) { game.queue.push(d.n); chapter.before++; }
      game.sound?.once('horn');
      game.say('The TV boss sent\none more!', 3);
      return;
    }
    if (k === 'raseri') {
      const { pace } = game.crowd;
      this.calm();
      this.rage = number(d.l, 3, 15, 8);
      this.kept = pace;
      this.mad = game.crowd.pace = { ...pace, windup: (pace.windup ?? 1) * RAGE.windup, pause: (pace.pause ?? 1) * RAGE.pause, together: (pace.together ?? 1) + RAGE.together };
      for (const m of this.awake.slice(0, 2)) m.voice?.once?.('uhyre', 0.8, undefined, 0.8);
      game.say('The TV boss made\nthem ANGRY!', 3);
      return;
    }
    if (k === 'evne') {
      if (!Object.hasOwn(SKILLS, d.y ?? '')) return;
      const item = game.quest.addItem('evne', new THREE.Vector3(number(d.x, 0, SIZE * CELL), 0.6, number(d.z, 0, SIZE * CELL)), d.y);
      if (item) item.gift = true;
      game.sound?.once('ping');
      game.say('The TV boss dropped\na power card!', 3);
      return;
    }
    if (k === 'liv') { this.life(d); return; }
    if (k === 'reklame') { this.adbreak(d); return; }
    if (k === 'skall') { this.put(k, number(d.x, 0, SIZE * CELL), number(d.z, 0, SIZE * CELL), number(d.l, 1, 9, 3)); return; }
    if (k === 'jubel') { chapter.cheer(3 + (this.kit.jubel ?? 1)); return; }
    if (k === 'utlost') this.sprung(d);
  }

  // Roer dem ned igjen. Har bølgen byttet tempo imens, er det det nye som gjelder.
  calm() { const { crowd } = this.game; if (this.mad && crowd.pace === this.mad) crowd.pace = this.kept; Object.assign(this, { rage: 0, mad: null, kept: null }); }

  breed(m, strain) {
    if (!this.bears(m, strain)) return;
    super.breed(m, strain);
    const { tough = 1 } = STRAINS[strain];
    if (!m.twin && m.kind.health < 9) { m.health = Math.max(1, Math.round(m.health * tough));  if (this.up.has(m)) this.up.set(m, m.health); }
  }

  get foes() {
    const all = super.foes.map((o) => { const m = this.game.monsters[o.id]; return { ...o, swing: Boolean(m.attack), open: m.opened > 0 || m.hunter.stun > 0, strain: m.strain }; });
    return this.giant ? [...all, { id: 'stor', ...this.giant, hunts: true, hurt: false, pay: 1.3 }] : all;
  }

  get sight() {
    const { game, chapter } = this;
    return { live: this.live && this.fighting, ads: this.adverts > 0, state: chapter.state, lives: game.quest.lives, floor: chapter.wave, time: chapter.time, over: false, boss: Boolean(chapter.chief), apes: this.apes, foes: this.foes };
  }

  // Bare hos verten.
  judged(k) {
    const { game, show } = this;
    show.ratings.did(k, { lives: game.quest.lives, left: 99, chased: this.awake.some((m) => m.attack), loud: power(this.kit, 'jubel', 'loud') });
    if (k === 'reklame') show.reward(power(this.kit, k, 'pays'));
  }

  update(delta) {
    const { chapter, game, show } = this;
    // Et monster som er felt, tar ikke mutasjonen med seg til neste gang det reiser seg.
    for (const m of game.monsters) if (m.strain && m.away > 0) m.strain = m.aura = m.bred = null;
    super.update(delta);
    if (this.rage > 0 && (this.rage -= delta) <= 0) this.calm();
    if (chapter.wave < this.wave) Object.assign(this, { gifts: 0, next: null, bred: null, extra: 0 }); // en ny kamp
    if (chapter.wave > this.wave) {
      this.bred = this.next?.s ? { s: this.next.s, left: BRED(chapter.wave) } : null;
      Object.assign(this, { extra: 0, next: null });
      this.up.clear();
    }
    this.wave = chapter.wave;
    if (!show.mine) return;
    // De første som reiser seg, er de muterte.
    const { awake, up, bred } = this;
    for (const m of awake) {
      if (up.has(m)) continue;
      up.set(m, m.health);
      if (!(bred?.left > 0) || !this.bears(m, bred.s)) continue;
      bred.left--;
      const d = { i: game.monsters.indexOf(m), s: bred.s };
      show.room.tell('tv', { a: 'gjor', k: 'avl', ...d });
      this.does('avl', d);
    }
    for (const m of [...up.keys()]) if (!awake.includes(m) && m.away > 0) up.delete(m);
  }

  dispose() {
    this.calm();
    if (this.chapter.booker === this) this.chapter.booker = null;
    super.dispose();
  }
}
