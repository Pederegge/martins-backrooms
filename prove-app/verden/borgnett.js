// Build to survive med venner over nett: den samme borgen, de samme monstrene og én felles pung med bananer.
// Den som leder, kjører bølgene, monstrene og kokosnøtten. De andre viser det samme og sier fra når de slår, kjøper noe eller drar i et tau.
// Hjertene er dine egne, og kortet du velger etter en bølge også. Uten venner her gjør filen ingenting.
import * as THREE from 'three';
import { Fellowship, number, short } from './fellesskap.js';
import { BREEDS } from './horde.js';
import { TEAM } from './lett.js';
import { Tide } from './medgang.js';

const [MOVES, STATE] = [0.1, 0.5]; // sekunder mellom hver gang vi sier hvor monstrene er, og hvordan det står
const FAR = 500;                   // meter. Alt utenfor er tull
const HARDEST = 30;                // et slag kan aldri være hardere enn dette
const CHOOSES = 45;                // så lenge venter den neste bølgen på en som velger kort eller bygger på kartet
const SHARED = ['rate', 'traps', 'logs', 'heal', 'bananas']; // kortene som gjelder borgen, og ikke bare deg
const fine = (...a) => a.every((v) => Number.isFinite(v) && Math.abs(v) < FAR);

class Pal {
  constructor(net, seat) { Object.assign(this, { net, seat, id: `p${seat}`, heard: 0, chooses: false, down: false, player: { seat, x: 0, z: 0, h: 0, away: true, head: new THREE.Vector3() } }); }

  get guest() { return this.net.game.together.guests.get(this.seat); }
  get name() { return this.net.room.nameOf(this.seat); }

  // Slik monstrene ser den.
  update() {
    const { guest, player, net: { chapter: { horde } } } = this;
    const away = !guest?.shown || this.down;
    player.away = away;
    if (away) return;
    const { x, y, z } = guest.head;
    player.head.set(x, y, z);
    Object.assign(player, { x, z, h: horde.ways.floor(x, z, y - 0.6) });
  }

  dispose() {}
}

export class CastleNet extends Fellowship {
  constructor(chapter) {
    super(chapter.game, { kind: 'borg', me: 'you', Pal, fits: (g) => g === 'overlev' });
    Object.assign(this, { chapter, always: true, streamed: 0, stated: 0, waited: 0, run: 1, tide: new Tide() });
  }

  get ground() { return 'overlev'; }
  get settled() { return true; }
  get follows() { return this.company && !this.leads; }
  get players() { return this.pals.map((p) => p.player); }
  get tough() { return 1 + TEAM.overlev.tough * this.pals.length; }
  get haste() { return this.company ? TEAM.overlev.haste * this.tide.haste : 1; }
  // Hvor mange flere tyver det er fordi dere er flere, og hvor fort de kommer etter hverandre.
  get more() { return this.company ? TEAM.overlev.foes * this.pals.length + this.tide.foes - 1 : 0; }
  get soon() { return TEAM.overlev.soon ** this.pals.length; }
  get gist() { const { chapter, game } = this; return { v: Boolean(chapter.offer || chapter.table?.open), d: Boolean(game.trip || game.slings?.hanging) }; }

  met(p, d) { p.chooses = d.v === true; p.down = d.d === true; }

  // Velger noen fortsatt kort?
  choosing(delta) {
    const busy = Boolean(this.chapter.offer || this.chapter.table.open) || this.pals.some((p) => p.chooses);
    this.waited = busy ? this.waited + delta : 0;
    return this.company ? busy && this.waited < CHOOSES : busy;
  }

  inherit() { const { horde, waves } = this.chapter; horde.awake(waves + 1); this.stated = 0; }

  // --- Det som kommer fra de andre ---

  heard(d, seat, pal) {
    const { chapter } = this;
    const { horde, defence } = chapter;
    if (d.a === 'tau' && defence.logs[d.n]) { defence.pull(defence.logs[d.n], false); return; }
    if (d.a === 'banket' && defence.slots[d.n]) { defence.helped(d.n); return; }
    if (d.a === 'nede') { chapter.slipped(); return; }
    if (d.a === 'tent' && defence.slots[d.n]?.kind === 'honey') { defence.ignite(defence.slots[d.n]); return; }
    if (d.a === 'kort' && SHARED.includes(d.k)) { chapter.shares(d.k, pal.name); this.stated = 0; return; }
    if (this.leads) {
      const foe = horde.foes[d.i];
      if (d.a === 'slo' && foe?.there && fine(d.x, d.z)) {
        if (d.f) foe.burning = Math.max(foe.burning, number(d.f, 0, 15));
        foe.hurt(number(d.m, 0, HARDEST), new THREE.Vector3(d.x, 0, d.z), number(d.h, 0, 3));
      }
      if (d.a === 'kjop' && defence.slots[d.n]) { const s = defence.slots[d.n]; const card = defence.cards(s).find((c) => c.key === d.k); if (card?.can) defence.buy(s, card); this.stated = 0; }
      if (d.a === 'verk') { chapter.bananas = Math.max(0, chapter.bananas - number(d.p, 0, 200)); this.stated = 0; }
      if (d.a === 'na') chapter.rush();
      return;
    }
    if (seat !== this.boss) return;
    if (d.a === 'stand') { this.tide.set(d.m); this.stands(d); }
    if (d.a === 'er' && Array.isArray(d.l) && !chapter.over) horde.mirror(d.l.slice(0, 8));
    if (d.a === 'falt') this.fell(d);
    if (d.a === 'vekk') chapter.fled(number(d.n, 0, 3), Number.isFinite(d.l) ? number(d.l, 0, 10) : undefined);
    if (d.a === 'slatt') chapter.wounded(horde.foes[d.i] ?? null);
    if (d.a === 'stein' && fine(...d.p, ...d.s)) horde.pebble(new THREE.Vector3(...d.p), new THREE.Vector3(...d.s));
    if (d.a === 'vant' && !chapter.over) { chapter.waves = number(d.w, 0, 999); chapter.won(); }
    if (d.a === 'tapt' && !chapter.over) { chapter.waves = number(d.w, 0, 999); chapter.lost(); }
  }

  fell(d) {
    const { chapter } = this;
    const foe = chapter.horde.foes[d.i];
    if (!foe?.up || !(foe.life > 0)) return;
    foe.drop(fine(d.x, d.z) ? new THREE.Vector3(d.x, 0, d.z) : null);
    chapter.reward(foe, number(d.p, 0, 99), d.m === true, d.c === true);
  }

  stands(d) {
    const { chapter } = this;
    const { horde, defence } = chapter;
    if (chapter.over || chapter.after) return;
    const waves = number(d.w, 0, 999);
    const late = d.g !== this.run && (waves > 0 || d.s === 'bølge') && !chapter.waves;
    if (d.g !== this.run) {
      // Vi kom midt i, eller gikk glipp av at det begynte på nytt.
      this.run = d.g;
      if (chapter.waves || chapter.state === 'bølge') chapter.begin();
      chapter.waves = waves;
    }
    if (d.s === 'bølge' && (chapter.state !== 'bølge' || chapter.waves !== waves)) { chapter.waves = waves; chapter.open(waves + 1, typeof d.f === 'string' ? d.f : null); }
    if (late) chapter.game.say(`You joined wave ${waves + 1}!\nKeep the coconuts safe!`, 5);
    if (d.s === 'pause' && chapter.state === 'pause') chapter.heed(['se', 'tyv', 'bygg', 'bue'].includes(d.e) ? d.e : null);
    if (d.s === 'pause' && chapter.state === 'bølge') { chapter.waves = waves - 1; this.graded = Array.isArray(d.z?.[1]) ? d.z[1].slice(0, 3).map(Boolean) : null; chapter.survived(); }
    if (Array.isArray(d.z)) { chapter.stars = number(d.z[0], 0, 1e4); if (d.z[2] === 1) chapter.combined = true; if (d.z[3] === 1) chapter.slip = true; }
    Object.assign(chapter, { waves, health: number(d.h, 0, 100), bananas: number(d.b, 0, 1e5), left: number(d.v, 0, 999), played: number(d.t, 0, 1e5) });
    if (chapter.health < (this.health ?? 0)) chapter.nibbled();
    this.health = chapter.health;
    horde.felled = number(d.n, 0, 1e5);
    horde.remains = number(d.r, 0, 999);
    if (Array.isArray(d.q)) horde.queue = d.q.filter((k) => Object.hasOwn(BREEDS, k));
    if (Array.isArray(d.l)) horde.lanes = d.l.filter((n) => n === 0 || n === 1 || n === 2);
    if (Array.isArray(d.p)) d.p.forEach((row, i) => { if (Array.isArray(row)) defence.set(i, ...row); });
  }

  // --- Det vi sier ---

  hits(foe, much, way, hard) {
    this.tell('slo', { i: this.chapter.horde.foes.indexOf(foe), m: short(much), x: short(way?.x ?? 0), z: short(way?.z ?? 0), h: hard, f: foe.burning || 0 }, this.boss);
    foe.burning = 0;
  }

  // Et monster slo en av vennene.
  strikes(foe, player) { this.tell('slatt', { i: this.chapter.horde.foes.indexOf(foe) }, player.seat); }

  threw(from, speed) { if (this.company || this.spy) this.tell('stein', { p: from.toArray().map(short), s: speed.toArray().map(short) }); }

  picks(key) { if (this.company && SHARED.includes(key)) this.tell('kort', { k: key }); }

  // Spør den som leder. Svarer ja når det var der spørsmålet gikk.
  asks(a, more) { if (!this.follows) return false; this.tell(a, more, this.boss); return true; }

  all(a, more) { if (this.company || this.spy) this.tell(a, more); this.stated = 0; }

  update(delta) {
    super.update(delta);
    if (!this.leads || !this.company || (this.streamed -= delta) > 0) return;
    this.streamed = MOVES;
    this.tell(...this.moves);
  }

  get moves() { return ['er', { l: this.chapter.horde.foes.flatMap((f, i) => (f.up && f.life > 0 ? [f.row(i)] : [])) }]; }

  lead(delta) {
    if ((this.stated -= delta) > 0) return;
    this.stated = STATE;
    const { stand } = this;
    if (stand) this.tell('stand', stand);
  }

  get stand() {
    const { chapter } = this;
    const { horde, defence } = chapter;
    if (chapter.over || chapter.after) return null;
    return {
      g: this.run, s: chapter.state, w: chapter.waves, h: short(chapter.health), b: chapter.bananas, v: short(chapter.left), t: short(chapter.played), n: horde.felled, r: horde.left, f: chapter.fresh ?? null, e: chapter.lesson, m: this.tide.level, z: [chapter.stars, chapter.graded, chapter.combined ? 1 : 0, chapter.slip ? 1 : 0],
      q: horde.queue, l: horde.lanes, p: defence.slots.filter((s) => !s.bench).map((s) => [s.kind, s.level, short(s.health), s.end]),
    };
  }
}
