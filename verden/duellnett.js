// Gun Ape PvP med venner over nett. Den som kom først til banen, leder: der kjører reglene og botene, og de andre viser det samme. Uten venner her gjør filen ingenting.
// Alle ser alle skuddene, men hver spiller avgjør selv om den selv er truffet. Da virker skjold og sverd, og ingen blir tatt av noe de ikke så. Treff på en bot avgjøres av den som skjøt.
// I meldingene er en spiller s og plassen i rommet, og en bot er navnet sitt. Her hos oss er du «you» og en venn p og plassen.
import * as THREE from 'three';
import { blade, launcher, painted, pistol } from './duellanter.js';
import { KEYS, choose, isGround } from './duellbaner.js';
import { NEAR } from './duellregler.js';
import { DUEL as D } from './lett.js';
import { signing } from './navn.js';
import { NAMES } from './rom.js';
import { litMaterial } from '../monstre/figur.js';

const V = (...a) => new THREE.Vector3(...a);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ASK = 1.5;          // sekunder en som nettopp kom, venter på å få høre hvem som leder
const GONE = 4;           // så lenge uten et ord før en venn regnes som borte
const [BEAT, BOTS, STATE] = [1, 0.1, 0.5]; // sekunder mellom hver gang vi sier at vi er her, hvor botene er, og hvordan det står
const AHEAD = V(0, 0, -1);
const ROW = ['score', 'bonks', 'bonked', 'health', 'down', 'safe', 'streak', 'best', 'gold', 'blasts', 'close', 'longest', 'revenge', 'landed'];
const KEEP = ['score', 'bonks', 'bonked', 'best', 'gold', 'blasts', 'close', 'longest', 'revenge', 'landed'];
const POSES = ['beat', 'hop', 'sit'];
const SHOWN = { sword: 'sword', hammer: 'hammer', rockets: 'rockets' };

const short = (x) => Math.round(x * 100) / 100;
const list = (v) => [short(v.x), short(v.y), short(v.z)];
const spot = (a, most = 500) => (Array.isArray(a) && a.length === 3 && a.every((x) => Number.isFinite(x) && Math.abs(x) < most) ? V(...a) : null);
const number = (x, low, high, or = low) => (Number.isFinite(x) ? THREE.MathUtils.clamp(x, low, high) : or);

// En venn på banen. Navnet er det samme som i reglene, så kuler og slag vet hvem de kom fra.
class Pal {
  constructor(net, seat) {
    Object.assign(this, { net, seat, name: `p${seat}`, title: net.room.nameOf(seat), tone: NAMES[seat].colour, size: 1, heard: 0, chest: V(0, -50, 0), at: { x: 0, z: 0 }, speed: V(), held: null, shield: false, fired: 0 });
  }

  get guest() { return this.net.range.game.together.guests.get(this.seat); }

  stop() {} // en bot som blir parert, mister balansen. En venn gjør det selv

  update(delta) {
    const { guest, net } = this;
    if (!guest) return;
    const p = net.range.match.get(this.name);
    guest.ghost = (p?.down ?? 0) > 0;
    const { head } = guest;
    if (guest.shown && delta > 0) this.speed.lerp(V(head.x - this.at.x, 0, head.z - this.at.z).divideScalar(delta).clampLength(0, 5), Math.min(1, delta * 6));
    this.at = { x: head.x, z: head.z };
    this.chest = V(head.x, head.y - 0.22, head.z);
    this.carry(guest);
  }

  fighter(match) {
    const { guest, chest, at } = this;
    const p = match.get(this.name);
    return p && { id: this.name, pal: this, at, chest, low: chest.y - 0.48, top: chest.y + 0.32, speed: this.speed, down: p.down > 0 || !guest?.shown, safe: p.safe > 0, gold: match.isGold(this.name) };
  }

  // Det vennen har i hendene, så du ser hva du har i møte.
  carry(guest) {
    const { body } = guest;
    if (body !== this.body) this.strip();
    if (body && !this.things) {
      this.body = body;
      const make = (geometry) => {
        const mesh = new THREE.Mesh(geometry, litMaterial(new THREE.MeshBasicMaterial({ vertexColors: true }), body.figure.uniforms));
        mesh.frustumCulled = mesh.visible = false;
        this.net.range.group.add(mesh);
        return mesh;
      };
      this.things = { gun: make(pistol(this.tone)), rockets: make(launcher()), sword: make(blade('sword', 1)), hammer: make(blade('hammer', 0.8)), shield: make(painted(new THREE.CylinderGeometry(0.24, 0.24, 0.035, 20).rotateX(Math.PI / 2), this.tone)) };
    }
    if (!this.things) return;
    const { L, R } = guest.hands;
    const { forward, head } = guest;
    // En som spiller på skjerm, har ingen hender å vise. Da holdes tingene foran kroppen.
    const across = V(-forward.z, 0, forward.x).normalize();
    const hand = (h, side) => h ?? { position: head.clone().addScaledVector(forward, 0.42).addScaledVector(across, 0.24 * side).setY(head.y - 0.34 + 0.42 * forward.y), direction: forward };
    const place = (mesh, h) => { mesh.position.copy(h.position).addScaledVector(h.direction, 0.05); mesh.quaternion.setFromUnitVectors(AHEAD, h.direction); };
    const [left, right] = [hand(L, -1), hand(R, 1)];
    for (const [kind, mesh] of Object.entries(this.things)) {
      mesh.visible = guest.shown && (kind === 'gun' || (kind === 'shield' ? this.shield : SHOWN[this.held] === kind));
      if (mesh.visible) place(mesh, kind === 'gun' || kind === 'shield' ? left : right);
    }
    if (this.things.shield.visible) this.things.shield.position.addScaledVector(forward, 0.1).y += 0.06;
  }

  strip() {
    for (const m of Object.values(this.things ?? {})) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    this.things = this.body = null;
  }

  dispose() { this.strip(); if (this.guest) this.guest.ghost = false; }
}

export class DuelNet {
  constructor(range) {
    const { room } = range.game.together;
    Object.assign(this, { range, room, peers: new Map(), pals: [], leads: true, claim: false, term: 0, boss: null, age: 0, quiet: ASK, beat: 0, streamed: 0, stated: 0, kept: new Map(), asked: new Map(), bolts: new WeakMap(), spots: new Map(), names: [], said: '', moving: false });
    this.off = [room.hear('duell', (d, seat) => { if (d && typeof d === 'object') this.take(d, seat); }), room.on('borte', ({ seat }) => this.lose(seat)), room.on('kom', () => { this.beat = 0; }), room.on('inne', () => { Object.assign(this, { claim: false, term: 0, quiet: ASK, beat: 0 }); })]; // var du borte et øyeblikk, leder en annen nå
  }

  get company() { return this.pals.length > 0; }

  get ground() { return this.range.ground.id; }

  tell(a, more = {}, to) { this.room.tell('duell', { a, ...more }, to); }

  wire(id) { return id === 'you' ? `s${this.room.seat}` : /^p\d$/.test(id) ? `s${id[1]}` : id; }

  local(w) { return w === `s${this.room.seat}` ? 'you' : /^s\d$/.test(w) ? `p${w[1]}` : w; }

  // --- Hvem som er her, og hvem som leder ---

  update(delta) {
    const { room, peers, range } = this;
    this.age += delta;
    this.quiet -= delta;
    for (const [seat, p] of [...peers]) if ((p.heard += delta) > GONE || !room.people.has(seat)) this.lose(seat);
    this.sort();
    for (const pal of this.pals) pal.update(delta);
    if (!room.inside || room.alone) { this.claim = room.inside; return; }
    const held = range.arms?.shown ?? null;
    const shield = Boolean(range.me.shield);
    const now = `${held}${shield}${this.claim}`;
    if ((this.beat -= delta) < 0 || now !== this.said) {
      this.beat = BEAT;
      this.said = now;
      this.tell('her', { g: this.ground, c: this.claim, n: this.term, o: short(this.age), h: held, s: shield, f: range.me.fired });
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
    // Ingen leder. Da er det den med den laveste plassen som gjør det.
    if (!best && !this.claim && room.inside && (this.quiet < 0 || room.alone) && same.every((p) => p.seat > room.seat)) { this.claim = true; this.term++; }
    this.boss = this.claim ? null : best?.seat ?? null;
    this.pals = same;
    const was = this.leads;
    this.leads = this.claim || !same.length;
    if (this.leads && !was) this.inherit();
    if (this.leads) this.enlist();
  }

  // Den som ledet, er borte, og nå kjører botene og reglene her.
  inherit() {
    const { match, apes } = this.range;
    match.next = Math.max(match.next ?? 0, 15);
    match.said ??= 4;
    if (match.state === 'teller') match.wait = Math.max(match.wait, 0.1);
    for (const b of apes?.bots ?? []) Object.assign(b, { foe: null, goal: null, load: 1, charges: 0 });
    this.beat = 0;
  }

  // De som er her, er med i reglene. Kommer noen tilbake, har de poengene sine.
  enlist() {
    const { match } = this.range;
    for (const p of this.pals) if (!match.get(p.name)) Object.assign(match.join(p.name, p.title), this.kept.get(p.name));
    for (const id of [...match.players.keys()]) {
      if (!/^p\d$/.test(id) || this.pals.some((p) => p.name === id)) continue;
      this.kept.set(id, Object.fromEntries(KEEP.map((k) => [k, match.get(id)[k]])));
      match.drop(id);
    }
  }

  lose(seat) {
    this.peers.get(seat)?.dispose();
    this.peers.delete(seat);
  }

  // Alle skal til en annen bane.
  go(ground) {
    const { range } = this;
    const { game } = range;
    if (this.moving || game.trip || signing() || !isGround(ground)) return;
    this.moving = true;
    choose(ground.split(':')[0]);
    game.startTrip('kart', { ...range.home, to: 'duell', ground, turn: 0 });
  }

  // --- Det som kommer fra de andre ---

  take(d, seat) {
    if (d.a === 'gikk') { this.lose(seat); return; }
    if (d.a === 'her') { this.meet(d, seat); return; }
    const pal = this.peers.get(seat);
    if (!pal || pal.ground !== this.ground) return;
    const { range } = this;
    const { match } = range;
    if (d.a === 'skudd') { this.incoming(d, seat); return; }
    if (d.a === 'slag') { this.struck(d, pal); return; }
    if (this.claim) {
      if (d.a === 'au') this.claimed(d, seat);
      if (d.a === 'ta') this.fetches(match.spots[d.i], pal);
      if (d.a === 'gull') match.takeGold(pal.name);
      if (d.a === 'start' && KEYS.includes(d.g) && !['teller', 'runde'].includes(match.state)) { if (d.g !== range.picked) range.pick(d.g); range.ring(); }
      return;
    }
    if (seat !== this.boss) return;
    if (d.a === 'reis') this.go(d.g);
    if (d.a === 'stand') this.stands(d);
    if (d.a === 'hendte') this.happened(d);
    if (d.a === 'aper' && Array.isArray(d.l)) for (const [name, x, z, h, charges, pose] of d.l) if (spot([x, 0, z]) && Number.isFinite(h)) this.spots.set(name, { x, z, heading: h, charges: Boolean(charges), pose: POSES.includes(pose) ? pose : null });
    if (d.a === 'akt') this.acted(d);
    if (d.a === 'rop') { const b = this.bot(d.b); if (b) { b.cry('sjimp-rop', 1.2); range.sting.warn(b); } }
  }

  meet(d, seat) {
    if (!isGround(d.g) || !NAMES[seat]) return;
    let p = this.peers.get(seat);
    if (!p) {
      this.peers.set(seat, p = new Pal(this, seat));
      this.beat = 0; // si fra med en gang at vi er her
    }
    Object.assign(p, { heard: 0, ground: d.g, claim: d.c === true, term: number(d.n, 0, 1e6), held: typeof d.h === 'string' ? d.h : null, shield: d.s === true });
    const q = this.range.match.get(p.name);
    if (q) q.name = p.title = this.room.nameOf(seat);
    if (q && this.leads) q.fired = number(d.f, 0, 1e5);
    if (d.g === this.ground) return;
    // Dere er på hver deres bane. Den som kom sist, går til den andre.
    const older = number(d.o, 0, 1e6) - this.age;
    const settled = this.range.match.state === 'runde' && this.company;
    if (!settled && (older > 0.7 || (older > -0.7 && seat < this.room.seat))) this.go(d.g);
  }

  bot(name) { return this.range.apes?.bots.find((b) => b.name === name); }

  // Noen sier at de er truffet, eller at de traff en bot.
  claimed(d, seat) {
    const { range } = this;
    const [id, by] = [this.local(d.i), this.local(d.b)];
    const own = `p${seat}`;
    if (!(d.h in D.harm) || (id !== own && !(by === own && this.bot(id)))) return;
    const most = 1.6 * D.harm[d.h];
    range.hitFrom = spot(d.p) ?? range.find(id)?.at ?? V();
    range.match.hurt(id, by, d.h, { far: number(d.r, 0, 60), much: number(d.m, 0, most, D.harm[d.h]) });
  }

  // Noen slo deg, eller en bot, med noe de holder. Hos deg er det du som ser om skjoldet var i veien.
  struck(d, pal) {
    const { range } = this;
    const by = d.b === undefined ? pal : pal.seat === this.boss ? this.bot(d.b) : null;
    const me = range.find('you');
    if (!by || !NEAR.includes(d.h) || !me || me.down || gap(by.chest, me.at) > 3.5) return;
    range.whack(by, me, d.h);
  }

  // Et skudd eller et kast fra en annen. Det flyr her også, og treffer deg om du står i veien.
  incoming(d, seat) {
    const { range } = this;
    const id = this.local(d.b);
    const who = id === `p${seat}` ? this.peers.get(seat) : seat === this.boss ? this.bot(id) : null;
    const [from, way] = [spot(d.p), spot(d.v, 60)];
    if (!who || !from || !way || way.lengthSq() < 1e-4 || !range.throws || range.match.state !== 'runde') return;
    if (d.k === 'kule') {
      const { blaster } = range.game;
      const heavy = number(d.s, 0, 1);
      blaster.send(from, way, false, number(d.q, 4, 60, D.bolt), 0.15 + 0.15 * heavy, heavy, { who });
      const bolt = blaster.bolts.findLast((o) => o.live && o.who === who && o.gone === 0);
      if (!bolt) return;
      this.bolts.set(bolt, { gone: 0, back: false });
      bolt.mesh.material.uniforms.uColour.value.set(...new THREE.Color(range.match.isGold(id) ? '#ffc23a' : who.tone).toArray());
      range.game.hitVoice(from)?.once('plasma', 0.55, undefined, 1);
    } else if (d.k === 'rakett') {
      const { rockets } = range.arms;
      rockets.send(from, way.normalize(), id);
      const goal = spot(d.g);
      Object.assign(rockets.flying.at(-1), { told: true, goal: goal && { position: goal } });
    } else if (['nuts', 'pines', 'spears', 'arrows'].includes(d.k)) {
      range.throws.send(from, way, id, d.k);
      range.throws.flying.at(-1).told = true;
    }
  }

  acted(d) {
    const b = this.bot(d.b);
    if (!b || !['shoot', 'lob', 'smack', 'dodge'].includes(d.n)) return;
    const more = d.n === 'dodge' ? { way: number(d.w, -10, 10, 0), from: spot(d.p) ?? undefined } : { foe: this.local(d.f), shots: number(d.s, 1, 6), how: d.h, kind: d.k, with: d.v ?? null };
    b.stop(d.n, number(d.l, 0.1, 5), more);
  }

  // --- Når en annen leder ---

  rows(rows) {
    const { match } = this.range;
    const here = new Set(['you']);
    if (!Array.isArray(rows)) return;
    for (const [w, ...values] of rows.slice(0, 8)) {
      const id = this.local(w);
      const p = match.get(id) ?? match.join(id, /^p\d$/.test(id) ? this.room.nameOf(Number(id[1])) : String(id));
      ROW.forEach((k, i) => { if (Number.isFinite(values[i])) p[k] = values[i]; });
      here.add(id);
    }
    for (const id of [...match.players.keys()]) if (!here.has(id)) match.players.delete(id);
    this.names = [...here].filter((id) => !/^(you|p\d)$/.test(id));
  }

  stands(d) {
    const { range } = this;
    const { match } = range;
    // Kom du midt i en runde, er du med fra nå.
    if (['teller', 'runde'].includes(d.s) && !['teller', 'runde'].includes(match.state)) range.opens();
    const over = match.state === 'runde' && d.s === 'slutt';
    match.state = d.s;
    this.rows(d.r);
    match.time = number(d.t, 0, D.time);
    match.wait = number(d.w, 0, 5);
    const away = Array.isArray(d.x) ? d.x : [];
    match.spots.forEach((s, i) => { s.away = away.includes(i) ? 9 : 0; });
    this.golden(d.g);
    if (over) range.ends({ table: match.table, awards: new Map() });
  }

  golden(g) {
    const { match } = this.range;
    match.gold = Array.isArray(g) ? { owner: g[0] ? this.local(g[0]) : null, at: null, left: number(g[1], 0, 60), spot: spot([g[2], 0, g[3]]) } : null;
  }

  happened(d) {
    const { range } = this;
    const { match, me } = range;
    if (d.w === 'start') { range.opens(); return; }
    if (d.r) this.rows(d.r);
    if ('g' in d) this.golden(d.g);
    const who = match.get(this.local(d.i)) ?? null;
    const data = { who, by: match.get(this.local(d.b)) ?? null, how: d.h, far: d.f, said: Array.isArray(d.s) ? d.s : [], golden: d.k === true, n: d.n, seconds: d.n, gold: match.gold, at: spot([d.x, 0, d.z]) };
    range.hitFrom = spot(d.p) ?? V();
    if (['treff', 'dunk', 'tilbake', 'tok', 'gullape'].includes(d.w) && !who) return;
    if (d.w === 'tell') match.state = 'teller';
    if (d.w === 'kjør') match.state = 'runde';
    if (d.w === 'tilbake' && who === me) match.ready(me);
    if (d.w === 'tok' || d.w === 'ligger') {
      data.spot = match.spots[d.o];
      if (!data.spot) return;
      data.spot.away = d.w === 'tok' ? 9 : 0;
      if (who === me) Object.assign(data, match.gain(me, data.spot));
    }
    if (d.w === 'slutt') {
      match.state = 'slutt';
      // Står to likt, er rekkefølgen den samme hos alle.
      Object.assign(data, { table: (d.r ?? []).map(([w]) => match.get(this.local(w))).filter(Boolean), awards: new Map((Array.isArray(d.l) ? d.l : []).map(([w, title]) => [this.local(w), String(title)])) });
    }
    range.happens(d.w, data);
  }

  // Klokka går her også, mellom hver gang vi får høre hvordan det står.
  tick(delta) {
    const { match } = this.range;
    if (this.leads) { match.update(delta); return; }
    if (match.state !== 'runde') return;
    match.time = Math.max(0, match.time - delta);
    for (const p of match.players.values()) { p.safe = Math.max(0, p.safe - delta); p.calm += delta; if (p.down > 0) p.down = Math.max(0.01, p.down - delta); }
    if (match.gold) match.gold.left -= delta;
  }

  // --- Det vi sier til de andre ---

  // Alt som skjer i reglene, etter at det er vist her.
  told(what, d) {
    if (!this.leads || !this.company) return;
    const { hitFrom } = this.range;
    const more = { w: what };
    if (d.who) more.i = this.wire(d.who.id);
    if (d.by) more.b = this.wire(d.by.id);
    if (d.how) Object.assign(more, { h: d.how, p: hitFrom ? [short(hitFrom.x), short(hitFrom.y ?? 0), short(hitFrom.z)] : undefined });
    if (d.far) more.f = short(d.far);
    if (d.said?.length) more.s = d.said;
    if (d.golden) more.k = true;
    if (d.n ?? d.seconds) more.n = d.n ?? d.seconds;
    if (d.spot) more.o = d.spot.id;
    if (/^gull/.test(what)) more.g = this.gold;
    if (['treff', 'dunk', 'tilbake', 'tok', 'gullape', 'slutt', 'kjør'].includes(what)) more.r = this.table;
    const b = what === 'tilbake' && this.bot(d.who.id);
    if (b) Object.assign(more, { x: short(b.x), z: short(b.z) });
    if (what === 'slutt') more.l = [...d.awards].map(([id, title]) => [this.wire(id), title]);
    this.tell('hendte', more);
    if (what === 'start') { this.kept.clear(); this.stated = 0; }
    if (what === 'kjør') this.streamed = 0;
  }

  get table() { return this.range.match.table.map((p) => [this.wire(p.id), ...ROW.map((k) => short(p[k] ?? 0))]); }

  get gold() {
    const { gold } = this.range.match;
    return gold && [gold.owner ? this.wire(gold.owner) : 0, short(gold.left), short(gold.spot?.x ?? 0), short(gold.spot?.z ?? 0)];
  }

  lead(delta) {
    const { match, apes } = this.range;
    if ((this.stated -= delta) < 0) {
      this.stated = STATE;
      this.tell('stand', { s: match.state, t: short(match.time), w: short(match.wait), r: this.table, x: match.spots.filter((s) => s.away > 0).map((s) => s.id), g: this.gold });
    }
    if ((this.streamed -= delta) < 0 && apes?.bots.length) {
      this.streamed = BOTS;
      this.tell('aper', { l: apes.bots.map((b) => [b.name, short(b.x), short(b.z), short(b.chimp.heading), b.charges > apes.clock ? 1 : 0, POSES.includes(b.act?.name) ? b.act.name : 0]) });
    }
  }

  // En bot gjør noe som skal synes hos de andre.
  acts(b, name, more) {
    if (!this.leads || !this.company) return;
    this.tell('akt', { b: b.name, n: name, l: short(more.length ?? 1), ...(name === 'dodge' ? { w: short(more.way), p: list(more.from) } : { f: this.wire(more.foe), s: more.shots, h: more.how, k: more.kind, v: more.with }) });
  }

  // En bot bak ryggen til en venn sier fra før den skyter.
  warn(pal, b) { this.tell('rop', { b: b.name }, pal.seat); }

  // Hvem avgjør om dette traff? Svarer ja når det skal se ut som et treff her.
  hurts(f, by, how, more) {
    const { match, hitFrom } = this.range;
    if (!this.company) return match.hurt(f.id, by, how, more);
    const mine = f.bot ? by === 'you' || (this.leads && !this.pals.some((p) => p.name === by)) : f.id === 'you';
    if (!mine) {
      if (by === 'you' && f.pal && NEAR.includes(how) && !f.safe) this.tell('slag', { h: how }, f.pal.seat);
      return !f.safe;
    }
    if (this.leads) return match.hurt(f.id, by, how, more);
    if (this.boss === null || match.state !== 'runde' || f.down || f.safe) return false;
    this.tell('au', { i: this.wire(f.id), b: this.wire(by), h: how, r: short(more.far ?? 0), m: more.much === undefined ? undefined : short(more.much), p: hitFrom && [short(hitFrom.x), 0, short(hitFrom.z)] }, this.boss);
    return true;
  }

  // Et slag fra en bot mot en venn avgjøres hos vennen. Svarer ja når det er sendt dit.
  passes(b, f, how) {
    if (!f.pal) return false;
    if (b.squad) this.tell('slag', { b: b.name, h: how }, f.pal.seat);
    return true;
  }

  pickUp(s) {
    const { match } = this.range;
    if (this.leads) { match.take('you', s); return; }
    if (match.wants('you', s.kind) && this.may(s.id)) this.tell('ta', { i: s.id }, this.boss);
  }

  pickGold() {
    if (this.leads) this.range.match.takeGold('you');
    else if (this.may('gull')) this.tell('gull', {}, this.boss);
  }

  // Spør ikke om det samme i hvert bilde.
  may(what) {
    if (this.boss === null || this.age - (this.asked.get(what) ?? -9) < 0.5) return false;
    this.asked.set(what, this.age);
    return true;
  }

  // En venn tar noe. Hvor mye vennen har fra før, vet bare vennen selv.
  fetches(s, pal) {
    const { match } = this.range;
    const p = match.get(pal.name);
    if (!s || !p || gap(pal.at, s) > 2.5) return;
    if (s.kind !== 'bananas') match.empty(p);
    match.take(p.id, s);
  }

  // Ser etter nye skudd og kast som begynte her, og sier fra om dem.
  watch() {
    if (!this.company) return;
    const { game, throws, arms, match } = this.range;
    const { bolts } = this;
    for (const o of game.blaster.bolts) {
      if (!o.live) { bolts.delete(o); continue; }
      const seen = bolts.get(o);
      const turned = o.back && seen && !seen.back; // slått tilbake med sverdet
      const fresh = !seen || o.gone < seen.gone;
      bolts.set(o, { gone: o.gone, back: o.back });
      if (match.state !== 'runde' || !(turned || (fresh && !o.who?.net))) continue;
      const from = turned ? o.at : o.at.clone().addScaledVector(o.way, -o.gone);
      this.tell('skudd', { b: this.wire(o.mine || o.back ? 'you' : o.who?.name ?? 'you'), k: 'kule', p: list(from), v: list(o.way.clone().multiplyScalar(10)), q: short(o.speed), s: o.heavy ? short(o.heavy) : undefined });
    }
    const send = (f, k, p, v, g) => {
      if (f.told) return;
      f.told = true;
      this.tell('skudd', { b: this.wire(f.who ?? 'you'), k, p: list(p), v: list(v), g });
    };
    for (const f of throws?.flying ?? []) send(f, f.kind, f.mesh.position, f.speed);
    for (const f of arms?.rockets.flying ?? []) send(f, 'rakett', f.mesh.position, f.way.clone().multiplyScalar(10), f.goal ? list(f.goal.position) : undefined);
    for (const f of game.bow.flying) send(f, 'arrows', f.at, f.speed);
  }

  dispose() {
    if (this.room.inside && !this.room.alone) this.tell('gikk');
    for (const f of this.off) f();
    for (const seat of [...this.peers.keys()]) this.lose(seat);
  }
}
