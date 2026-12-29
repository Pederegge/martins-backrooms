// ESCAPE med venner over nett. Den som kom først til øya, leder: der går reglene, apene og vakten, og de andre viser det samme. Uten venner her gjør filen ingenting.
// Den som er vakt, ser selv om nettet traff, og lederen ser etter at det var nær nok. Det samme gjelder platene. Kort og båt ser lederen selv.
// Hvem som er hvem i meldingene, står i fellesskap.js.
import * as THREE from 'three';
import { Fellowship, number, short } from './fellesskap.js';
import { pace } from './romningsaper.js';

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const [MOVES, STATE] = [0.1, 0.5];  // sekunder mellom hver gang vi sier hvor alle er, og hvordan det står
const FAR = 200;                    // meter. Alt utenfor er tull
const [THROWN, HAND] = [17, 4.5];   // så langt unna kan nettet til en venn treffe, og så nær platen må den være
const STATES = ['hjem', 'klar', 'runde', 'ferdig', 'slutt'];
const PLACES = ['fri', 'nett', 'bur', 'ute'];
const ROW = ['guard', 'at', 'score', 'got', 'out', 'freed', 'cards'];
const KEEP = ['score', 'got', 'out', 'freed', 'cards', 'turns', 'last'];
const EVENTS = ['klar', 'tell', 'runde', 'slipp', 'igjen-tid', 'kort', 'mistet', 'lest', 'fanget', 'bur', 'sluppet', 'ute', 'ferdig', 'hjem', 'slutt', 'igjen'];
const ACTS = { sit: 0, search: 0, freeze: 0, point: 0, scratch: 0, wave: 1.4, beat: 1.4, hop: 1.3, stumble: 0.8 };
const DOES = ['venter', 'runde', 'hører', 'leter', 'jager', 'sikter', 'kastet'];
const spot = (...a) => a.every((v) => Number.isFinite(v) && Math.abs(v) < FAR);
const angle = (x) => Math.atan2(Math.sin(x), Math.cos(x));

// En venn på øya.
class Pal {
  constructor(net, seat) { Object.assign(this, { net, seat, id: `p${seat}`, pal: true, name: net.room.nameOf(seat), size: 1, heard: 0, x: 0, y: 0, z: -900, heading: 0, tempo: 0, shown: 0 }); }

  get guest() { return this.net.game.together.guests.get(this.seat); }
  get rules() { return this.net.chapter.rules.get(this.id); }
  get here() { return Boolean(this.rules) && this.z > -900; }

  update(delta) {
    const { guest, net: { chapter } } = this;
    this.shown = Math.max(0, this.shown - delta);
    if (!guest?.snaps.length || guest.map !== chapter.bane.shared || guest.hidden) return;
    Object.assign(this, { x: guest.head.x, y: guest.head.y, z: guest.head.z, heading: Math.atan2(guest.forward.x, guest.forward.z) });
    this.tempo = pace(this, delta);
    if (guest.body) chapter.apes.colour({ figure: guest.body.figure, x: this.x, z: this.z, shown: this.shown }, delta, chapter.game.head);
  }

  dispose() {}
}

export class EscapeNet extends Fellowship {
  constructor(chapter) {
    super(chapter.game, { kind: 'romning', me: chapter.me, Pal, fits: (g) => typeof g === 'string' && /^romning:\d{1,6}$/.test(g) });
    Object.assign(this, { chapter, streamed: 0, stated: 0, spots: new Map(), names: [], queue: [] });
  }

  get ground() { return this.chapter.bane.shared; }
  get settled() { return this.company && this.chapter.state !== 'hjem'; }

  travel(ground) {
    const { game } = this;
    game.startTrip('kart', { ...this.chapter.home, to: 'monsteret', ground, seat: this.room.seat, turn: 0 });
  }

  // --- Hvem som er med ---

  enlist() {
    const { rules } = this.chapter;
    for (const p of this.pals) if (!rules.get(p.id)) Object.assign(rules.join({ id: p.id, name: p.name, real: true }), this.kept.get(p.id));
    for (const { id } of rules.all) {
      if (!/^p\d+$/.test(id) || this.pals.some((p) => p.id === id)) continue;
      this.kept.set(id, Object.fromEntries(KEEP.map((k) => [k, rules.get(id)[k]])));
      rules.drop(id);
    }
  }

  met(p, d, seat) {
    p.name = this.room.nameOf(seat);
    const row = this.chapter.rules.get(p.id);
    if (row) row.name = p.name;
  }

  inherit() { this.queue.length = 0; this.chapter.leads(); }
  demote() { this.fresh = true; this.queue.length = 0; }

  // --- Det som kommer fra de andre ---

  heard(d, seat, pal) {
    const { chapter } = this;
    const { rules } = chapter;
    if (d.a === 'horn') { if (pal.rules?.guard) chapter.horn(pal); return; }
    if (d.a === 'rop') { chapter.decoy(pal); return; }
    if (d.a === 'kast' && spot(...(Array.isArray(d.p) ? d.p : [NaN]), ...(Array.isArray(d.v) ? d.v : [NaN])) && d.p.length === 3 && d.v.length === 3) { chapter.shows(new THREE.Vector3(...d.p), new THREE.Vector3(...d.v)); return; }
    if (this.claim) {
      const who = d.i && chapter.find(this.local(d.i));
      if (d.a === 'fang' && pal.rules?.guard && who && gap(who, pal) < THROWN) rules.catch(who.id);
      if (d.a === 'plate' && ['bur', 'port'].includes(d.w) && [0, 1].includes(d.n) && gap(chapter.works[d.w === 'bur' ? 'locks' : 'readers'][d.n].at, pal) < HAND) { if (d.w === 'bur') rules.release(pal.id); else rules.use(pal.id, d.n); }
      return;
    }
    if (seat !== this.boss) return;
    if (this.resting) { this.fresh = true; this.queue.length = 0; return; } // etter pausen settes alt slik det er da
    if (d.a === 'stand') this.stands(d);
    if (d.a === 'hendte' && !this.fresh) this.queue.push(d);
    if (d.a === 'er') this.are(d);
  }

  rows(rows, cards) {
    const { rules } = this.chapter;
    if (Array.isArray(rows)) {
      const here = new Set([this.me]);
      for (const [w, ...values] of rows.slice(0, 10)) {
        if (typeof w !== 'string') continue;
        const id = this.local(w);
        let p = rules.get(id);
        if (!p) rules.players.set(id, p = { id, name: this.pals.find((o) => o.id === id)?.name ?? id.slice(0, 16), real: /^p\d+$/.test(id), x: 0, z: 0, turns: 0, last: -1 });
        ROW.forEach((k, i) => { p[k] = i === 0 ? values[i] === 1 : i === 1 ? PLACES[values[i]] ?? 'fri' : number(values[i], 0, 1e6); });
        here.add(id);
      }
      for (const { id } of rules.all) if (!here.has(id)) rules.players.delete(id);
      this.names = rules.all.map((p) => p.id).filter((id) => id !== this.me && !/^p\d+$/.test(id));
    }
    if (Array.isArray(cards)) rules.cards = cards.slice(0, 2).filter((c) => Array.isArray(c) && spot(c[0], c[1])).map(([x, z, up, by, used]) => ({ x, z, up: up === 1, by: typeof by === 'string' ? this.local(by) : null, used: used === 1 }));
    rules.read = rules.cards.filter((c) => c.used).length;
  }

  stands(d) {
    const { chapter } = this;
    const { rules } = chapter;
    if (!STATES.includes(d.s) || chapter.busy) return;
    const now = () => {
      this.rows(d.r, d.c);
      Object.assign(rules, { round: number(d.n, 0, 99), match: number(d.m, 1, 999), clock: number(d.t, 0, 999), wait: number(d.w, 0, 99) });
    };
    // Vi kom midt i, eller gikk glipp av noe.
    if (this.fresh || (d.s !== rules.state && !this.queue.length)) {
      this.fresh = false;
      now();
      rules.state = d.s;
      chapter.catchUp();
    } else if (!this.queue.length) now();
  }

  // Det som hendte, vises i rekkefølge, og venter mens det er mørkt.
  play() {
    const { chapter } = this;
    const { rules } = chapter;
    while (this.queue.length && !chapter.busy) {
      const d = this.queue.shift();
      if (STATES.includes(d.s)) rules.state = d.s;
      this.rows(d.r, d.c);
      Object.assign(rules, { round: number(d.n, 0, 99), clock: number(d.t, 0, 999), wait: number(d.v, 0, 99) });
      const who = rules.get(this.local(d.i));
      if (!EVENTS.includes(d.w) || (['kort', 'mistet', 'lest', 'fanget', 'bur', 'sluppet', 'ute'].includes(d.w) && !who)) continue;
      chapter.happens(d.w, {
        who, by: rules.guard, guard: rules.guard, n: number(d.k, 0, 9), gate: number(d.g, 0, 1), first: d.f === true, open: rules.open, left: rules.free.length, seconds: number(d.x, 0, 999), round: rules.round,
        held: number(d.h, 0, 9), all: d.l === true, table: rules.table, ...(d.w === 'ferdig' ? { out: number(d.o, 0, 9) } : { out: (Array.isArray(d.o) ? d.o : []).map((w) => rules.get(this.local(w))).filter(Boolean) }),
      });
    }
  }

  are(d) {
    if (Array.isArray(d.l)) for (const [name, x, y, z, heading, act] of d.l.slice(0, 8)) if (spot(x, y, z, heading)) this.spots.set(name, { x, y, z, heading, act: act in ACTS ? act : null });
    const g = this.chapter.keeper;
    if (g && Array.isArray(d.v) && spot(...d.v.slice(0, 4))) this.watch = { x: d.v[0], y: d.v[1], z: d.v[2], heading: d.v[3], does: DOES[d.v[4]] ?? 'runde', after: typeof d.v[5] === 'string' ? this.local(d.v[5]) : null };
  }

  // En ape som tenker hos den som leder. Her gjør den bare det den gjør der.
  puppet(b, delta) {
    const { head } = this.game;
    const s = this.spots.get(b.id);
    if (!s) { b.update(delta, head, { x: b.x, z: b.z }); return; }
    const far = gap(b, s);
    if (far > 2.5) Object.assign(b.chimp, { x: s.x, z: s.z, ground: s.y, heading: s.heading });
    if (Math.abs(b.chimp.ground - s.y) > 1) b.chimp.ground = s.y; // oppe på eller under broa
    if (far > 0.15) {
      b.mimics = null;
      b.update(delta, head, { x: s.x, z: s.z, y: s.y, close: 0.1, speed: THREE.MathUtils.clamp(far * 5, 0.8, 5) });
      return;
    }
    if (s.act !== b.mimics) {
      b.mimics = s.act;
      if (s.act) b.begin(s.act, { length: ACTS[s.act] || Infinity, to: b.chimp.spot?.(0, 0.8, 1.5) ?? head }); else b.leave();
    }
    b.update(delta, head, { x: b.x, z: b.z });
    b.chimp.heading += angle(s.heading - b.chimp.heading) * Math.min(1, 6 * delta);
  }

  // Vakten hos den som leder. Her går den bare dit den er der.
  march(keeper, delta) {
    const s = this.watch;
    if (!s) return;
    const { body } = keeper;
    const far = gap(body, s);
    const k = far > 3 ? 1 : 1 - Math.exp(-9 * delta);
    const [x, z] = [body.x, body.z];
    Object.assign(body, { x: x + (s.x - x) * k, z: z + (s.z - z) * k });
    if (Math.abs(body.y - s.y) > 1) body.y = s.y;
    body.heading += angle(s.heading - body.heading) * Math.min(1, delta * 8);
    Object.assign(keeper, { state: s.does, after: s.after });
    const speed = delta > 0 && far < 3 ? Math.hypot(body.x - x, body.z - z) / delta : 0;
    if (s.does === 'sikter') keeper.play('Angrep', { once: true, fade: 0.12, speed: 0.62 }); else if (speed > 2.1) keeper.play('Jakt', { fade: 0.18, speed: 0.33 * speed }); else if (speed > 0.25) keeper.play('Gå', { fade: 0.2, speed: 1.02 * Math.max(1, speed) }); else keeper.play('Stå', { fade: 0.2 });
  }

  // --- Det vi sier til de andre ---

  // Alt som skjer i reglene, rett før det vises her.
  told(what, data) {
    if (!this.leads || !this.company || !EVENTS.includes(what)) return;
    const { rules } = this.chapter;
    this.tell('hendte', {
      w: what, s: rules.state, n: rules.round, t: short(rules.clock), v: short(rules.wait), r: this.table, c: this.cards, i: data.who && this.wire(data.who.id), k: data.n, g: data.gate, f: data.first, x: data.seconds,
      h: data.held, l: data.all, o: Array.isArray(data.out) ? data.out.map((p) => this.wire(p.id)) : data.out,
    });
    this.streamed = Math.min(this.streamed, 0.02);
  }

  get table() { return this.chapter.rules.all.map((p) => [this.wire(p.id), p.guard ? 1 : 0, PLACES.indexOf(p.at), ...ROW.slice(2).map((k) => short(p[k]))]); }
  get cards() { return this.chapter.rules.cards.map((c) => [short(c.x), short(c.z), c.up ? 1 : 0, c.by ? this.wire(c.by) : 0, c.used ? 1 : 0]); }

  lead(delta) {
    const { rules, apes, keeper } = this.chapter;
    if ((this.stated -= delta) < 0) {
      this.stated = STATE;
      this.tell('stand', { s: rules.state, n: rules.round, m: rules.match, t: short(rules.clock), w: short(rules.wait), r: this.table, c: this.cards });
    }
    if ((this.streamed -= delta) > 0) return;
    this.streamed = MOVES;
    this.tell('er', {
      l: apes.walkers.map((b) => [b.id, short(b.x), short(b.chimp.ground), short(b.z), short(b.chimp.heading), b.act?.name in ACTS ? b.act.name : 0]),
      v: keeper?.on2 ? [short(keeper.x), short(keeper.body.y), short(keeper.z), short(keeper.body.heading), DOES.indexOf(keeper.state), keeper.after ? this.wire(keeper.after) : 0] : 0,
    });
  }
}
