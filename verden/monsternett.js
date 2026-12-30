// Be the monster med venner over nett. Den som kom først til banen, leder: der går reglene, apene og monstrene, og de andre viser det samme. Uten venner her gjør filen ingenting.
// Den som er monster, sier selv hvem den tok, og lederen ser etter at den var nær nok. Blir du tatt av et av monstrene i spillet, er det du som merker det først.
// I meldingene er en spiller s og plassen i rommet, og en ape er navnet sitt. Her hos oss er du «du» og en venn p og plassen. Et forheng er nummeret sitt i lista.
import { known } from './medspillere.js';
import * as THREE from 'three';
import { KINDS } from '../monstre/monster.js';
import { Fellowship, number, short } from './fellesskap.js';
import { CATCH } from './lett.js';
import { NAMES } from './rom.js';
import { MONSTERS } from './slagene.js';

const V = (...a) => new THREE.Vector3(...a);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const [MOVES, STATE] = [0.1, 0.5];   // sekunder mellom hver gang vi sier hvor alle er, og hvordan det står
const FAR = 500;                     // meter. Alt utenfor er tull
const THROWS = 16;                   // og så langt unna kan evnen til en venn treffe
const GRABS = 3;                     // så langt unna kan den som ble tatt, se ut til å være hos lederen
const LATE = 1.2;                    // sekunder fra et monster traff en venn, til lederen avgjør det hvis vennen ikke svarer
const CLOSED = 0.35;                 // er forhenget mer åpent enn dette, synes man
const STATES = ['hjem', 'velger', 'gjemmer', 'jakt', 'ferdig', 'slutt'];
const MINDS = ['velger', 'leter', 'gjemt', 'flykter', 'jakter', 'teller'];
const ROW = ['kind', 'ready', 'monster', 'first', 'score', 'got', 'hid', 'safe'];
const KEEP = ['kind', 'score', 'got', 'hid', 'safe', 'turns', 'last'];
const PART = ['monster', 'first', 'ready']; // og det som bare gjelder den runden du falt ut av
// Det apene gjør når de står stille, og hvor lenge det de bare gjør én gang, varer.
const ACTS = { sit: 0, cower: 0, cover: 0, search: 0, hush: 0, freeze: 0, scratch: 0, wave: 1.4, beat: 1.4, hop: 1.3, shrug: 0.9, pant: 1.6, point: 1, stumble: 0.8, turned: 1.7 };

export const isKind = (kind) => MONSTERS.some(([k]) => k === kind);
// De som bare finnes som drakter, har ingen egne bevegelser. Sett fra de andre er de den som ligner mest.
const ALIKE = { titan: 'kjempe', vakt: 'kriger', bamsejeger: 'bamseboss' };
export const seenAs = (kind) => ALIKE[kind] ?? kind;
export const figureOf = (kind) => KINDS[seenAs(kind)]?.figure ?? seenAs(kind);
// Hvor i startrommet hver plass står, i ruter til siden, så dere ikke står inne i hverandre.
export const ASIDE = [0, -0.3, 0.3, -0.6, 0.6, -0.9, 0.9, -1.2];
const spot = (x, z) => [x, z].every((v) => Number.isFinite(v) && Math.abs(v) < FAR);
const angle = (x) => Math.atan2(Math.sin(x), Math.cos(x));

// En venn på banen. For apene og monstrene er den som en av de andre apene.
class Pal {
  constructor(net, seat) {
    Object.assign(this, { net, seat, id: `p${seat}`, pal: true, name: net.room.nameOf(seat), size: 1, heard: 0, x: 0, z: -900, pace: 0, wave: 0, noise: 0, shown: 0, red: 0, spotted: false, nook: null, hurt: 0, held: {}, who: { nerve: 0.5, wits: 0.5 }, chimp: { ground: 0 } });
  }

  get guest() { return this.net.game.together.guests.get(this.seat); }
  get rules() { return this.net.chapter.hunt.get(this.id); }
  get here() { return Boolean(this.rules) && this.z > -900; }
  get team() { return Boolean(this.rules?.monster) && !this.rules.first; }
  // Er vennen et monster med sin egen kropp?
  get beast() { return Boolean(this.rules?.monster && this.rules.first); }
  get safe() { return Boolean(this.nook) && this.nook.open < CLOSED && !this.spotted; }
  get state() { return this.pace > 1.6 ? 'flykter' : 'gjemt'; }
  get head() { return V(this.x, this.guest?.head.y ?? 1.4, this.z); }

  stop() {}

  update(delta) {
    const { guest, net: { chapter } } = this;
    if (!guest) return;
    const { game } = chapter;
    guest.ghost = chapter.seekers.some((s) => s.id === this.id && s.shows);
    this.shown = Math.max(0, this.shown - delta);
    this.hurt = Math.max(0, this.hurt - delta);
    if (!guest.snaps.length || guest.map !== chapter.bane.shared || guest.hidden) return;
    if (guest.ghost) guest.follow(performance.now()); // ellers står den stille når vi ikke viser den
    const { head } = guest;
    const moved = this.z > -900 && delta > 0 ? gap(head, this) / delta : 0;
    Object.assign(this, { x: head.x, z: head.z, pace: this.pace + ((moved > 12 ? 0 : moved) - this.pace) * Math.min(1, delta * 8) });
    let waved = 0;
    for (const [side, { position }] of Object.entries(guest.hands)) {
      const last = (this.held[side] ??= position.clone());
      if (delta > 0) waved = Math.max(waved, position.distanceTo(last) / delta);
      last.copy(position);
    }
    this.wave += (Math.min(waved, 6) - this.wave) * Math.min(1, delta * 8);
    const nook = chapter.curtains.at(this.x, this.z) ?? null;
    if (nook !== this.nook) this.spotted = Boolean(nook) && (chapter.seekers.some((s) => s.monster.prey?.mate === this && s.hunter.lost < 1) || chapter.pack.team.some((b) => b.known?.who === this && b.sees(this, 6)));
    if (!chapter.seekers.some((s) => s.monster.prey?.mate === this || s.rip?.b === this) && !chapter.pack.team.some((b) => b.known?.who === this)) this.spotted = false;
    this.nook = nook;
    this.seen = gap(this, game.head) < 20 && !this.net.game.bane.wallsBetween(game.head.x, game.head.z, this.x, this.z) && !(this.safe && chapter.nook !== nook);
    this.colour(delta, game.head);
  }

  // Som med apene: et monster ser den i mørket, brølet gjør at den skinner gjennom veggene, og de på laget gløder rødt.
  colour(delta, eye) {
    const { body } = this.guest;
    if (!body) return;
    const { uFront, uAura, uTorch } = body.figure.uniforms;
    uTorch.value = 0.55 * Math.max(0, 1 - gap(this, eye) / 9);
    const glow = Math.min(1, this.shown / 0.8);
    uFront.value = glow > 0 ? 1 : 0;
    this.red += ((this.team ? 1 : 0) - this.red) * Math.min(1, delta * 1.6);
    uAura.value.set(0.5 * glow + 0.2 * this.red, 0.2 * glow + 0.025 * this.red, 0.03 * glow + 0.01 * this.red);
  }

  dispose() { const { guest } = this; if (guest) guest.ghost = false; }
}

// Et monster som styres et annet sted: av en venn, eller av den som leder. Det gjør det samme som Seeker for resten av modusen.
export class Puppet {
  constructor(chapter, monster, id) {
    Object.assign(this, { chapter, monster, id, game: chapter.game, search: null, smelled: null, stray: null, target: null, rip: null, after: false, goal: null });
  }

  get hunter() { return this.monster.hunter; }
  get awake() { return this.monster.sunk < 0.4; }
  get shows() { return this.monster.root.visible && this.monster.away <= 0; }
  get pal() { return this.chapter.net.pals.find((p) => p.id === this.id); }

  rise(kind, at) {
    const { monster, hunter } = this;
    monster.rise(kind, at);
    monster.prey = this.calm = { at: { x: 0, z: 0, hidden: true, sheltered: true, running: false, lifted: false }, eye: V(), hit() {} };
    hunter.update = (delta) => this.walk(delta);
  }

  // Kroppen går dit den er hos den som styrer den.
  walk(delta) {
    const { hunter, goal, pal } = this;
    const to = pal ? (pal.guest?.snaps.length ? { x: pal.x, z: pal.z, turn: Math.atan2(pal.guest.forward.x, pal.guest.forward.z), state: 'lusker' } : null) : goal;
    if (!to) { hunter.speed = 0; return false; }
    const far = gap(to, hunter);
    const k = far > 3 ? 1 : 1 - Math.exp(-9 * delta);
    const [x, z] = [hunter.x, hunter.z];
    hunter.x += (to.x - x) * k;
    hunter.z += (to.z - z) * k;
    hunter.turn += angle(to.turn - hunter.turn) * Math.min(1, delta * 8);
    const pace = far > 3 || !delta ? 0 : Math.hypot(hunter.x - x, hunter.z - z) / delta;
    hunter.speed += (Math.min(4, pace) - hunter.speed) * Math.min(1, delta * 6);
    hunter.y += (hunter.depth() - hunter.y) * Math.min(1, delta * 9);
    Object.assign(hunter, { state: to.state, lost: 0, stun: 0 });
    return false;
  }

  // Det lederen sier: hvor det er, hvem det går etter, og hvilket forheng det lukter på, snuser ved og drar i.
  told({ x, z, turn, state, after, smelled, search, rip }) {
    const { chapter, monster } = this;
    const { list } = chapter.curtains;
    this.goal = { x, z, turn, state };
    const mine = after && !chapter.beast;
    if (mine && !this.after && chapter.nook) chapter.spotted = true; // det fant deg
    this.after = mine;
    monster.prey = mine ? null : this.calm;
    const nook = list[smelled] ?? null;
    if (nook && nook !== this.smelled && nook === chapter.nook) chapter.smells(this);
    this.smelled = nook;
    const at = list[search] ?? null;
    if (at !== (this.search?.nook ?? null)) this.search = at && { nook: at, time: 0, breath: 0, own: false };
    if (this.search && !this.search.own && at === chapter.nook && chapter.unseen) { this.search.own = true; chapter.sniffs(); }
    const torn = list[rip] ?? null;
    if (torn !== (this.rip?.nook ?? null)) {
      if (this.rip) this.rip.nook.torn = false;
      this.rip = torn && { nook: torn };
      if (torn) { torn.torn = true; this.game.sound.from('armslag', torn.holder.position.toArray(), { level: 1.4, reach: 4 }); }
    }
  }

  update(delta) {
    const { search, monster } = this;
    // Etter en skremmer er kroppen satt et annet sted, og noen ganger skjult. Hos den som styrer den, er den fortsatt i gang.
    if (!monster.root.visible || monster.away > 0) { monster.root.visible = true; monster.away = monster.sunk = 0; }
    monster.friendly = 0;
    if (!search || monster.sunk > 0) return;
    search.time += delta;
    search.nook.shiver = 0.025 * (1 + Math.sin(search.time * 9));
    if ((search.breath -= delta) < 0) { search.breath = 0.85; monster.voice.once('pustnær', 1, undefined, 1.25); }
  }

  choose() {}

  // Slipper kroppen, så noe annet kan styre den.
  free() {
    if (this.search) this.search.nook.shiver = 0;
    if (this.rip) this.rip.nook.torn = false;
    this.search = this.rip = null;
    delete this.hunter.update;
    this.monster.prey = null;
  }

  leave() { this.free(); this.monster.banish(); }
}

export class MonsterNet extends Fellowship {
  constructor(chapter) {
    super(chapter.game, { kind: 'monster', me: chapter.me, Pal, fits: (g) => typeof g === 'string' && /^monsteret:\d{1,6}$/.test(g) });
    Object.assign(this, { chapter, streamed: 0, stated: 0, spots: new Map(), names: [], queue: [] });
  }

  get ground() { return this.chapter.bane.shared; }
  get settled() { return this.company && this.chapter.state !== 'hjem'; }

  travel(ground) {
    const { chapter: { bane }, game } = this;
    game.startTrip('kart', { ...bane.things.find((t) => t.type === 'portal'), to: 'monsteret', ground, seat: this.room.seat, turn: 0 });
  }

  // --- Hvem som er med ---

  // Vennene er med i reglene. Kommer noen tilbake, har de poengene sine.
  enlist() {
    const { hunt } = this.chapter;
    const now = `${hunt.match} ${hunt.round}`;
    for (const p of this.pals) {
      if (hunt.get(p.id)) continue;
      const { round, part, ...kept } = this.kept.get(p.id) ?? {};
      Object.assign(hunt.join({ id: p.id, name: p.name, real: true }), kept, round === now ? part : null);
    }
    for (const { id } of hunt.all) {
      if (!/^p\d$/.test(id) || this.pals.some((p) => p.id === id)) continue;
      const pick = (list) => Object.fromEntries(list.map((k) => [k, hunt.get(id)[k]]));
      this.kept.set(id, { ...pick(KEEP), round: now, part: pick(PART) });
      hunt.drop(id);
    }
  }

  met(p, d, seat) {
    p.name = this.room.nameOf(seat);
    const rules = this.chapter.hunt.get(p.id);
    if (rules) rules.name = p.name;
  }

  inherit() { this.queue.length = 0; this.chapter.leads(); }
  demote() { this.fresh = true; this.queue.length = 0; this.chapter.follows(); }

  // --- Det som kommer fra de andre ---

  heard(d, seat, pal) {
    const { chapter } = this;
    const { hunt } = chapter;
    if (d.a === 'brol') { chapter.roarOf(pal, isKind(d.k) ? d.k : 'vanlig'); return; }
    if (this.claim) {
      if (d.a === 'velg' && isKind(d.k)) { if (hunt.state === 'velger') hunt.choose(pal.id, d.k); else hunt.late(pal.id, d.k); }
      if (d.a === 'klar') { if (hunt.state === 'slutt') hunt.wait = 0; else hunt.ready(pal.id); }
      if (d.a === 'ta') this.takes(pal, chapter.find(this.local(d.i)));
      if (d.a === 'evne' && pal.rules?.monster) this.strikes(pal, chapter.find(this.local(d.i)), d.w);
      if (d.a === 'au') { const s = chapter.seekers.find((o) => o.id === d.b); if (s && !pal.beast) s.took(pal); }
      return;
    }
    if (seat !== this.boss) return;
    if (this.resting) { this.fresh = true; this.queue.length = 0; return; } // etter pausen settes alt slik det er da
    if (d.a === 'stand') this.stands(d);
    if (d.a === 'hendte' && !this.fresh) this.queue.push(d);
    if (d.a === 'er') this.are(d);
    if (d.a === 'lyd') { const b = chapter.pack.bots.find((o) => o.id === d.b); if (b) chapter.pack.sounds(b, d.n); }
  }

  // En venn som er monster, tok noen.
  takes(pal, who) {
    const { hunt, me, game } = this.chapter;
    if (!pal.rules?.monster || !who || who === pal) return;
    const at = who.id === me ? game.head : who;
    if (gap(at, pal) < GRABS) hunt.take(who.id, pal.id);
  }

  // Evnen til en venn traff en av apene. De styres her, så det er her den blir ør.
  strikes(pal, b, what) {
    const { pack } = this.chapter;
    if (pack.bots.includes(b) && gap(b, pal) < THROWS) pack.daze(b, what);
  }

  rows(rows) {
    const { hunt } = this.chapter;
    if (!Array.isArray(rows)) return;
    const here = new Set([this.me]);
    for (const [w, ...values] of rows.slice(0, 10).filter(Array.isArray)) {
      if (typeof w !== 'string') continue;
      const id = this.local(w);
      if (id !== this.me && !/^p\d$/.test(id) && !known(id)) continue;
      const p = hunt.get(id) ?? hunt.join({ id, name: this.pals.find((o) => o.id === id)?.name ?? id, real: /^p\d$/.test(id) });
      ROW.forEach((k, i) => {
        const v = values[i];
        if (k === 'kind') p.kind = isKind(v) ? v : null;
        else if (i < 4) p[k] = v === 1;
        else p[k] = number(v, 0, 1e6);
      });
      here.add(id);
    }
    // Rekkefølgen er den samme hos alle, så fargene er det også.
    const order = rows.map(([w]) => this.local(w));
    const all = hunt.all.filter((p) => here.has(p.id)).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    hunt.players = new Map(all.map((p) => [p.id, p]));
    this.names = all.map((p) => p.id).filter((id) => id !== this.me && !/^p\d$/.test(id));
  }

  stands(d) {
    const { chapter } = this;
    const { hunt } = chapter;
    if (!STATES.includes(d.s)) return;
    const now = () => {
      this.rows(d.r);
      Object.assign(hunt, { round: number(d.n, 0, 99), match: number(d.m, 1, 999), clock: number(d.t, 0, 999), wait: number(d.w, 0, 99) });
    };
    // Vi kom midt i, eller gikk glipp av noe.
    if (this.fresh || (d.s !== hunt.state && !this.queue.length && !chapter.busy)) {
      if (chapter.busy) return;
      this.fresh = false;
      now();
      hunt.state = d.s;
      chapter.catchUp();
      return;
    }
    if (d.s === hunt.state && !this.queue.length) now();
  }

  // Det som hendte, vises i rekkefølge, og venter mens det er mørkt.
  play() {
    const { chapter } = this;
    const { hunt } = chapter;
    while (this.queue.length && !chapter.busy) {
      const d = this.queue.shift();
      if (STATES.includes(d.s)) hunt.state = d.s;
      this.rows(d.r);
      Object.assign(hunt, { round: number(d.n, 0, 99), clock: number(d.t, 0, 999), wait: number(d.v, 0, 99) });
      const who = hunt.get(this.local(d.i));
      if (['valgte', 'klar', 'tatt'].includes(d.w) && !who) continue;
      if (!['velger', 'valgte', 'klar', 'tell', 'gjemmer', 'jakt', 'igjen-tid', 'tatt', 'ferdig', 'hjem', 'slutt', 'igjen'].includes(d.w)) continue;
      chapter.happens(d.w, { who, by: hunt.get(this.local(d.b)) ?? null, kind: who?.kind, left: hunt.apes.length, all: d.l === true, safe: hunt.apes, seconds: d.x, round: hunt.round, table: hunt.table });
    }
  }

  // Hvor apene og monstrene er.
  are(d) {
    if (Array.isArray(d.l)) for (const [name, x, z, heading, mind, act, known, spotted] of d.l) {
      if (spot(x, z) && Number.isFinite(heading)) this.spots.set(name, { x, z, heading, mind: MINDS[mind] ?? 'leter', act: act in ACTS ? act : null, known: typeof known === 'string' ? this.local(known) : null, spotted: spotted === 1 });
    }
    if (Array.isArray(d.m)) for (const [w, x, z, turn, chases, after, smelled, search, rip] of d.m) {
      const s = this.chapter.seekers.find((o) => o.id === w);
      if (s?.told && spot(x, z) && Number.isFinite(turn)) s.told({ x, z, turn, state: chases ? 'jager' : 'lusker', after: after === this.wire(this.me), smelled, search, rip });
    }
  }

  // En ape som tenker hos den som leder. Her gjør den bare det den gjør der.
  puppet(b, delta) {
    const { head } = this.game;
    const s = this.spots.get(b.id);
    if (!s) { b.update(delta, head, { x: b.x, z: b.z }); return; }
    const far = gap(b, s);
    if (far > 2.5) Object.assign(b.chimp, { x: s.x, z: s.z, heading: s.heading });
    b.state = s.mind;
    b.spotted = s.spotted;
    b.known = s.known && { who: { id: s.known, you: s.known === this.me } };
    b.feeling = s.mind === 'flykter' ? 'horror' : s.mind === 'gjemt' && this.chapter.pack.hunting ? (gap(b, head) < 5 && this.chapter.beast ? 'scared' : 'calm') : null;
    if (far > 0.15) {
      b.mimics = null;
      b.update(delta, head, { x: s.x, z: s.z, close: 0.1, speed: THREE.MathUtils.clamp(far * 5, 0.8, 4) });
      return;
    }
    if (s.act !== b.mimics) {
      b.mimics = s.act;
      if (s.act) b.begin(s.act, { length: ACTS[s.act] || Infinity, to: b.chimp.spot?.(0, 0.8, 1.5) ?? head }); else b.leave();
    }
    b.update(delta, head, { x: b.x, z: b.z });
    b.chimp.heading += angle(s.heading - b.chimp.heading) * Math.min(1, 6 * delta);
  }

  // --- Det vi sier til de andre ---

  // Alt som skjer i reglene, rett før det vises her.
  told(what, data) {
    if (!this.leads || !this.company || what === 'kom' || what === 'gikk') return;
    const { hunt } = this.chapter;
    this.tell('hendte', { w: what, s: hunt.state, n: hunt.round, t: short(hunt.clock), v: short(hunt.wait), r: this.table, i: data.who && this.wire(data.who.id), b: data.by && this.wire(data.by.id), l: data.all, x: data.seconds });
    this.streamed = Math.min(this.streamed, 0.02);
  }

  get table() { return this.chapter.hunt.all.map((p) => [this.wire(p.id), ...ROW.map((k) => (typeof p[k] === 'number' ? short(p[k]) : typeof p[k] === 'boolean' ? Number(p[k]) : p[k]))]); }

  lead(delta) {
    const { hunt, pack, seekers, curtains: { list } } = this.chapter;
    if ((this.stated -= delta) < 0) {
      this.stated = STATE;
      this.tell('stand', { s: hunt.state, n: hunt.round, m: hunt.match, t: short(hunt.clock), w: short(hunt.wait), r: this.table });
    }
    if ((this.streamed -= delta) > 0) return;
    this.streamed = MOVES;
    const place = (nook) => (nook ? list.indexOf(nook) : -1);
    this.tell('er', {
      l: pack.walkers.map((b) => [b.id, short(b.x), short(b.z), short(b.chimp.heading), MINDS.indexOf(b.state), b.act?.name ?? 0, b.known ? this.wire(b.known.who.id) : 0, b.spotted ? 1 : 0]),
      m: seekers.filter((s) => !s.told).map((s) => {
        const { hunter, prey } = s.monster;
        const after = hunter.state !== 'jager' ? 0 : prey ? (prey.mate?.pal ? this.wire(prey.mate.id) : 0) : this.wire(this.me);
        return [s.id, short(hunter.x), short(hunter.z), short(hunter.turn), hunter.state === 'jager' ? 1 : 0, after, place(s.smelled), place(s.search?.nook), place(s.rip?.nook)];
      }),
    });
  }

  // Et monster traff en venn her hos oss. Vennen sier selv fra når den er tatt. Hører vi ingenting, gjelder treffet likevel.
  hits(s, pal) {
    if (pal.hurt > 0) return false;
    pal.struck = (pal.struck ?? 0) + 1;
    pal.hurt = LATE;
    return pal.struck > 1;
  }
}
