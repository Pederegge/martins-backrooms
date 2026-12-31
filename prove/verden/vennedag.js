// Dagen til Pip, Bo og Kiki på toppen av jungelen etter historien. Hver av dem har sine egne ting: Bo trommer, griller og løfter, Kiki danser og løper, Pip mikser og skrur.
// De erter hverandre og deg: Pip lurer Bo, Kiki jukser og stikker av, og Bo er den kule som vil ha high five. Den som ble lurt sist, vinner neste gang. Se guiden i fakter.js og ablegoyer.js.
// De gjør også ting sammen, og de merker hva du gjør: vinker du, vinker de, slår du på brystet, svarer Bo, og setter du deg, kommer en av dem.
// Er dere flere på toppen, bestemmer den som kom først i rommet hva vennene gjør, og de andre får det tilsendt. Bevegelsene står i vennevaner.js, og det du gjør mot dem i hilsing.js.
import * as THREE from 'three';
import { keepsake } from './pynt.js';
import { Pile } from './ruinlys.js';
import { SOFT, SUN, seatOf } from './sitteplass.js';
import { between, gap, pick } from './smaatt.js';
import { CAFE, DRUMS, JARS, RACKS, SITS } from './toppkrok.js';
import { clashes } from './fakter.js';
import { FIRE } from './toppkart.js';
import { open, route, zoneOf } from './toppveier.js';
import { owner } from './flokk.js';
import { Hello } from './hilsing.js';
import { chatter, talk } from './venneprat.js';
import { seatAt } from './vennevaner.js';
import { night } from './villstoff.js';

export const [BO, KIKI, PIP] = [0, 1, 2];
const FLOOR = { pav: 40, fire: 33.5, cafe: 32 };
const [STROLL, HURRY, CHASE] = [2.2, 3.4, 4.6]; // meter i sekundet
const ALONE = 14;            // sekunder du kan være et sted før en av dem kommer dit
const [DUETS, INVITES] = [[28, 50], 80]; // sekunder mellom hver gang to av dem finner på noe, og mellom hver gang de vil ha med deg
const FED = [90, 200];       // og før Kiki stjeler en marshmallow igjen
const TEMPO = 76;            // slag i minuttet når musikken er stille
const SENDS = 0.22;          // sekunder mellom hver gang de andre får vite hvor vennene er
const PLACES = {             // der de står når de gjør noe eget. Hvert sted har plass til ansiktet mot deg
  pav: [[52.6, 24.2], [54.6, 28.6], [59.4, 27.4]],
  fire: [[59.5, 53.6], [50.2, 57.4], [58, 51.4]],
  cafe: [[56, 83.2], [54.8, 81.6], [57.2, 87.6]],
};
const RADIO = { pav: [51.6, 27.2], fire: [61.6, 53.4], cafe: [58.2, 82.4] };
const SCOPE = { pav: [53.4, 20.8], fire: [49.2, 59.8], cafe: [52.4, 81] };
const LOG = { x: 53.8, y: FLOOR.fire + 0.09, z: 50.1 };
const ITEMS = ['pinne', 'kopp', 'lykt', 'stokk', 'radio', 'kikkert', 'briller'];
const ACTS = new Set(['sit', 'drumming', 'roast', 'raise', 'bears', 'snooze', 'settle', 'lounge', 'brew', 'tinker', 'scope', 'upon', 'sulk', 'handstand', 'dance', 'lamp', 'munch', 'sip', 'startle', 'wave', 'nods', 'shrug', 'point', 'five', 'offer', 'clap', 'beat', 'hop', 'tumble', 'groom', 'touch', 'seek', 'beckon', 'scratch', 'peek', 'shield', 'cower', 'chill', 'lean', 'taunt', 'scheme', 'clash', 'kiss']);
const BLOWS = 0.3; // så ofte Kiki slenger et kyss før hun stikker av
const TALKS = ['hei', 'jubel', 'kom', 'undring', 'redd'];
const LOCAL = new Set(['pat', 'clap']); // det du får dem til selv, og som bare du ser
const V = (...a) => new THREE.Vector3(...a);
const sure = (x, most = 500) => Number.isFinite(x) && Math.abs(x) < most;
const short = (x) => Math.round(x * 100) / 100;

// Stokken til Bo og kikkerten til Pip.
function log() {
  const p = new Pile();
  p.rod([0, 0, -0.95], [0, 0, 0.95], 0.1, [0.62, 0.46, 0.32], 12);
  for (const k of [-0.955, 0.955]) p.rod([0, 0, k - 0.004], [0, 0, k + 0.004], 0.085, [1.7, 1.3, 0.8], 12);
  p.rod([0, 0.08, 0.3], [0.04, 0.2, 0.36], 0.03, [0.55, 0.42, 0.3], 6);
  return p.geometry();
}
function scope() {
  const p = new Pile();
  p.rod([0, 0, 0.02], [0, 0, -0.2], 0.03, [1.6, 1.5, 0.6], 10);
  p.rod([0, 0, -0.18], [0, 0, -0.42], 0.042, [1.3, 1.3, 0.5], 10);
  for (const [k, r] of [[0.02, 0.036], [-0.19, 0.048], [-0.42, 0.05]]) p.rod([0, 0, k - 0.012], [0, 0, k + 0.012], r, [2.6, 1.5, 0.5], 10);
  return p.geometry();
}

export class Day {
  // settled er sant når dere kommer rett fra slutten av historien. Da sitter alle i sekkene først.
  constructor(life, { settled = false } = {}) {
    const { game, top, mates } = life;
    Object.assign(this, { life, game, top, mates, time: 0, delta: 0, scripts: [], keys: 0, duet: between(...DUETS) * (settled ? 1.6 : 0.6), ask: INVITES * 0.6, ignored: 0, fooled: Math.random() < 0.5 ? BO : PIP, first: false, steal: 40, sent: 0, away: 0, settled, fresh: !settled, notes: [], all: [] });
    this.hello = new Hello(this);
    const [m] = mates;
    this.old = { ...m.place };
    Object.assign(m.place, {
      route, room: 1.2,
      free: (x, z, w) => Math.abs(m.place.ground(x, z, w) - (w?.chimp?.ground ?? 40)) < 0.7 && open(x, z, w, w?.goal),
    });
    const { group } = this.play;
    const { wood } = top.look.mats;
    this.props = { stokk: new THREE.Mesh(log(), wood), kikkert: new THREE.Mesh(scope(), wood), radio: keepsake('radio', 0.7), briller: keepsake('glasses', 0.9) };
    this.props.radio.scale.setScalar(1.15);
    for (const [kind, p] of Object.entries(this.props)) { p.visible = kind === 'stokk' || kind === 'radio'; group.add(p); }
    for (const w of mates) Object.assign(w, { spec: null, react: null, item: null, ended: null, lay: (mesh, kind, form, grip) => this.lay(mesh, kind, form, grip), goal: null });
    this.settle();
  }

  get play() { return this.life.chapter.play; }
  get room() { const { room } = this.game.together ?? {}; return room?.inside && !room.alone ? room : null; }
  get mine() { return this.room?.seat ?? 0; }
  get seats() { return SITS; }
  get dark() { return night.value > 0.55; }

  // Alle som er her oppe, du først.
  people() {
    const { game, play } = this;
    const list = [{ me: true, seat: this.mine, head: game.head, forward: game.forward, holds: play.held, sits: play.resting?.s ?? null }];
    for (const g of play.guests()) if (g.head.y > 30.5 && !g.away) list.push({ seat: g.seat, head: g.head, forward: g.forward, holds: play.theirs.get(g.seat) ?? {}, sits: SITS.find((s) => gap(s, g.head) < 0.5 && Math.abs(g.head.y - s.y - 0.62) < 0.4) ?? null });
    return list;
  }

  get host() { return this.people().every((p) => p.me || p.seat > this.mine); }

  nearest(m, most = Infinity) { let best = null; for (const p of this.all) { const d = gap(p.head, m); if (d < most && Math.abs(p.head.y - m.chimp.ground) < 3 && (!best || d < best.d)) best = { ...p, d }; } return best; }
  person(seat) { return this.all.find((p) => p.seat === seat) ?? null; }

  // --- Å be dem gjøre noe ---

  // Det vennen skal gjøre nå: en bevegelse, et sted, og det som hører til. Alt er tall og ord, så det kan sendes til de andre.
  spec(m, a, { at = m, close = 0.35, speed = STROLL, args = {}, who = null, long = null } = {}) {
    return { k: `${this.mine}.${++this.keys}`, a, x: short(at.x), z: short(at.z), c: close, v: speed, g: args, w: who, l: long };
  }

  set(m, a, more) {
    m.spec = this.spec(m, a, more);
    if (this.fresh) { // toppen har nettopp åpnet seg, så den er alt på plass
      const zone = zoneOf(m.spec);
      Object.assign(m.chimp, { x: m.spec.x, z: m.spec.z, ground: FLOOR[zone] ?? m.chimp.ground });
      m.was = m.chimp.ground;
    }
    return m.spec;
  }

  // Noe den gjør med en gang, der den er. Etterpå fortsetter den med sitt.
  respond(m, a, { long = 3, args, who = null, then = null } = {}) {
    if (m.react?.a === a && m.react.w === who) return false;
    if (m.act?.name === 'upon' || m.act?.name === 'bears') return false;
    m.react = this.spec(m, a, { close: 99, long, args, who });
    m.react.then = then;
    return true;
  }

  // Alt en bevegelse trenger for å virke, laget av det korte som sendes.
  parts(m, { a, g = {}, w }) {
    const { play, game } = this;
    const seated = Number.isInteger(g.n) && SITS[g.n] ? seatAt(g.n) : { ...seatOf(m), h: FLOOR.pav + SOFT, to: null };
    switch (a) {
      case 'drumming': return { at: DRUMS[g.i] ?? DRUMS[0], beat: () => this.beat(), hit: (hard, i) => play.drum(i ?? g.i ?? 0, hard, false, 0.6) };
      case 'dance': case 'chill': return { beat: () => this.beat() };
      case 'clash': return { pal: this.mates[g.i], misses: g.times ?? 0, onHit: (at) => { game.sound?.from('klapp-2', at.toArray(), { level: 1, rate: 1, reach: 6 }); game.spark?.(at, 8); } };
      case 'kiss': return { onBlow: (at) => game.spark?.(at, 5) };
      case 'roast': return { at: { ...FIRE, y: FLOOR.fire + 0.1 } };
      case 'snooze': case 'settle': return { seat: seated };
      case 'lounge': return { at: { ...seatOf(m), h: FLOOR.pav } };
      case 'brew': return { at: { x: CAFE.x, z: g.z ?? CAFE.z } };
      case 'tinker': return { at: V(g.x, g.y, g.z), zap: () => { game.spark?.(V(g.x, g.y + 0.2, g.z), 14); play.sound('energi', { x: g.x, y: g.y, z: g.z }, { level: 0.3, rate: 2.4, reach: 3 }); } };
      case 'shield': return { from: V(g.x, g.y, g.z) };
      case 'scope': case 'point': return { to: V(g.x, g.y, g.z) };
      case 'startle': case 'sulk': case 'peek': case 'touch': case 'scheme': return sure(g.x) ? { at: V(g.x, g.y, g.z) } : {};
      case 'upon': return { on: this.mates[BO] };
      case 'groom': return { pal: this.mates[g.i] ?? this.mates[BO] };
      case 'lamp': return { flies: (at) => { this.drop(m); play.release(at.toArray()); } };
      case 'munch': return { sour: g.sour };
      case 'clap': return { times: g.times ?? 1, wait: 0.3 };
      case 'five': return { times: g.times ?? 1, tease: g.tease, asks: g.asks, ...this.hello.fives(m, w, g.asks) };
      default: return {};
    }
  }

  // Hvor langt musikken er kommet, i slag. Er det stille, går en egen klokke.
  beat() {
    const { sound } = this.game;
    const now = sound?.context.currentTime ?? this.time;
    const heart = sound?.score?.hearts?.get(this.top.mood.theme);
    const { pulse } = heart ?? {};
    if (pulse && heart.rest < 0.5) return pulse.beat - ((pulse.next - now) * pulse.tempo) / 60;
    return (now * TEMPO) / 60;
  }

  // --- Det de holder ---

  give(m, kind, form = 0) {
    if (m.item?.kind === kind) { m.item.form = form; return; }
    this.drop(m);
    m.item = { kind, form, mesh: this.props[kind] ?? (kind === 'lykt' ? null : this.play.prop()), at: V() };
    if (m.item.mesh) m.item.mesh.visible = true;
    if (kind === 'briller') { const { also } = this.mates[PIP]; if (also) also.visible = false; }
  }

  drop(m) {
    const { item } = m;
    if (!item) return;
    m.item = null;
    if (!this.props[item.kind]) { item.mesh?.removeFromParent(); return; }
    if (item.kind === 'stokk') this.rest();
    if (item.kind === 'kikkert' || item.kind === 'briller') item.mesh.visible = false;
    if (item.kind === 'briller') { const { also } = this.mates[PIP]; if (also) also.visible = true; }
    if (item.kind === 'radio') { const { x, z, chimp } = m; item.mesh.position.set(x + 0.42 * Math.sin(chimp.heading), chimp.ground, z + 0.42 * Math.cos(chimp.heading)); }
  }

  // Stokken ligger ved kanten når Bo ikke har den, og radioen står der Pip satte den.
  rest() { const { stokk } = this.props; stokk.position.set(LOG.x, LOG.y, LOG.z); stokk.rotation.set(0, 1.5, 0); }

  settle() { this.rest(); const [x, z] = RADIO.fire; this.props.radio.position.set(x, FLOOR.fire, z); this.props.radio.rotation.y = -1.2; }

  lay(mesh, kind, form, grip) {
    if (kind === 'pinne' || kind === 'kopp') { this.play.lay(mesh, kind, form, grip); return; }
    mesh.position.copy(grip.at);
    if (kind === 'stokk' || kind === 'kikkert') mesh.quaternion.setFromUnitVectors(V(0, 0, -1), grip.way);
    else { mesh.position.y -= kind === 'radio' ? 0.14 : 0.05; mesh.rotation.set(0, Math.atan2(grip.way.x, grip.way.z), 0); }
  }

  // Lyktene de holder, til toppleker.js som tegner dem.
  get lamps() { return this.mates.filter((m) => m.item?.kind === 'lykt' && m.chimp.root.visible).map((m) => m.item.at.clone().add(V(0, -0.12, 0))); }

  // Det de rekker fram, så du kan ta det.
  *offers() { for (const m of this.mates) if (m.act?.name === 'offer' && !m.act.given && m.item && m.act.time > 0.5) yield { what: 'take', hand: true, near: true, at: m.item.at.clone(), friend: m, kind: m.item.kind, form: m.item.form }; }

  // En av dere tok det.
  took(m, seat) { this.drop(m); m.taker = seat; if (m.act?.name === 'offer') m.act.given = true; }

  // --- Å si noe ---

  say(m, text, what = 'hei') { talk(this.game, m, text, what); this.play.tell('sier', { i: m.id, t: text, w: what }); }
  laugh(m) { chatter(this.game, m, 'latter'); }

  // --- Det de finner på, som små fortellinger. Hver yield er ett bilde ---

  *wait(seconds) { for (let t = seconds; t > 0; t -= this.delta) yield; }

  // Går dit og begynner. Svarer nei hvis den aldri kom fram.
  *go(m, a, more) {
    const s = this.set(m, a, more);
    for (let t = 0; m.spec === s && m.key !== s.k || !m.act || m.act.name !== a; t += this.delta) { if (t > 60 || m.spec !== s || m.blocked > 6) return false; if (m.ended === s.k) return true; yield; }
    return true;
  }

  *does(m, a, seconds, more) { if (!(yield* this.go(m, a, more))) return false; const { spec } = m; for (let t = seconds; t > 0 && m.ended !== spec.k; t -= this.delta) yield; return true; }

  zoneFor(m) { return this.focus ?? zoneOf(m) ?? 'fire'; }
  spotIn(zone, m) { const free = PLACES[zone].filter(([x, z]) => this.all.every((p) => gap(p.head, { x, z }) > 1.4) && this.mates.every((o) => o === m || gap(o, { x, z }) > 1.2)); const near = this.all[0] && ((o) => gap(this.all[0].head, { x: o[0], z: o[1] })); const [x, z] = (free.length ? free : PLACES[zone]).sort((a, b) => near(a) - near(b))[Math.random() < 0.7 ? 0 : (free.length || 3) - 1]; return { x, z }; } // helst nær deg, så du ser det
  log() { const free = [18, 19, 20, 21].filter((n) => !this.play.taken(SITS[n]) && this.mates.every((m) => gap(m, SITS[n]) > 0.8)); return free.length ? pick(free) : null; }
  close(m, more = 0) { return m.chimp.build.room + 1.35 + more; }

  // Bort til en av dere, og stopper et lite stykke fra.
  *near(m, seat, far = 1.45) {
    const s = this.set(m, 'sit', { at: m, close: far, speed: HURRY });
    for (let t = 0; t < 25; t += this.delta) {
      const p = this.person(seat);
      if (!p) return false;
      Object.assign(s, { x: short(p.head.x), z: short(p.head.z), v: gap(p.head, m) > 6 ? CHASE : HURRY });
      if (m.blocked > 6) return false;
      if (gap(p.head, m) < far + 0.35 && Math.abs(p.head.y - m.chimp.ground) < 2.5) return true;
      yield;
    }
    return false;
  }

  // Rekker deg det den holder. Tar du det ikke, tar den det selv.
  *hand(m, seat, seconds = 11) {
    if (!(yield* this.near(m, seat))) return false;
    m.taker = null;
    const s = this.set(m, 'offer', { close: 1.9, who: seat });
    for (let t = seconds; t > 0 && m.taker === null; t -= this.delta) { const p = this.person(seat); if (!p || gap(p.head, m) > 3.2) break; Object.assign(s, { x: short(p.head.x), z: short(p.head.z) }); yield; }
    if (m.taker === null) return false;
    yield* this.wait(1.2);
    this.set(m, 'nods', { long: 1.4 });
    yield* this.wait(1.4);
    return true;
  }

  // Bo

  *drums(bo) {
    const i = pick([0, 1]);
    const d = DRUMS[i];
    const out = (d.r + 0.42 + 0.16) / gap(d, FIRE);
    yield* this.does(bo, 'drumming', between(35, 55), { at: { x: d.x + (d.x - FIRE.x) * out, z: d.z + (d.z - FIRE.z) * out }, args: { i } });
  }

  *roasts(m, seat = null) {
    const a = pick([3.3, 2.35]);
    const jar = JARS.at(-1);
    yield* this.go(m, 'peek', { at: { x: jar.x + 0.3, z: jar.z - 0.45 }, args: { x: jar.x, y: jar.h + 0.4, z: jar.z } });
    yield* this.wait(0.9);
    this.give(m, 'pinne', 0);
    yield* this.does(m, 'roast', 7.5, { at: { x: FIRE.x + 1.42 * Math.cos(a), z: FIRE.z + 1.42 * Math.sin(a) }, close: 0.2 });
    this.give(m, 'pinne', 2);
    const p = seat === null ? this.nearest(m, 9) : this.person(seat);
    if (p && !p.holds.R && !p.holds.L && (yield* this.hand(m, p.seat))) return;
    if (m.item) yield* this.does(m, 'munch', 3.2, { long: 3.2 });
    this.drop(m);
  }

  *lifts(bo) {
    yield* this.go(bo, 'peek', { at: { x: LOG.x, z: LOG.z + 0.75 }, args: { x: LOG.x, y: LOG.y, z: LOG.z } });
    yield* this.wait(0.7);
    this.give(bo, 'stokk');
    yield* this.does(bo, 'raise', 9, { at: { x: LOG.x + 1.1, z: LOG.z + 2.4 }, close: 0.5 });
    yield* this.does(bo, 'chill', 2.4, { long: 2.4 });
    this.set(bo, 'peek', { at: { x: LOG.x, z: LOG.z + 0.75 }, args: { x: LOG.x, y: LOG.y, z: LOG.z }, close: 0.3 });
    yield* this.wait(1.6);
    this.drop(bo);
    yield* this.wait(0.8);
  }

  *naps(bo) { yield* this.does(bo, 'snooze', between(40, 60), { at: seatOf(bo), close: 0.5 }); }

  // Kiki

  *flips(kiki) {
    const at = this.spotIn(this.zoneFor(kiki), kiki);
    yield* this.go(kiki, 'hop', { at, long: 1 });
    yield* this.does(kiki, 'tumble', 1, { long: 0.95 });
    yield* this.does(kiki, 'handstand', 6, { long: 6 });
    yield* this.does(kiki, 'tumble', 1, { long: 0.95 });
    yield* this.does(kiki, 'handstand', 4.5, { long: 4.5 });
    yield* this.does(kiki, 'hop', 1.6, { long: 1.6 });
  }

  *dances(kiki, long = between(20, 32)) { yield* this.does(kiki, 'dance', long, { at: { x: 50.1, z: 56.9 }, speed: HURRY }); }

  *lantern(kiki) {
    const [r] = RACKS;
    yield* this.go(kiki, 'peek', { at: { x: r.x - 0.1, z: r.z + 0.75 }, args: { x: r.x, y: r.h + 1, z: r.z } });
    yield* this.wait(0.9);
    this.give(kiki, 'lykt');
    yield* this.does(kiki, 'lamp', 8, { at: { x: 58.2, z: 52.2 }, long: 8 });
    this.drop(kiki);
  }

  // Pip

  // seat er den som ringte på bjella, om noen.
  *mixes(pip, seat = null) {
    const taste = pick([0, 1, 2]);
    this.give(pip, 'kopp', 3);
    yield* this.does(pip, 'brew', seat === null ? 18 : 5.9, { at: { x: CAFE.x + 0.82, z: CAFE.z + 0.15 }, speed: seat === null ? HURRY : CHASE, args: { z: CAFE.z + 0.15 } });
    this.give(pip, 'kopp', taste);
    const p = seat === null ? this.nearest(pip, 7) : this.person(seat);
    if (p && !p.holds.R && !p.holds.L && (yield* this.hand(pip, p.seat, 14))) return;
    if (pip.item) yield* this.does(pip, 'sip', 2.8, { long: 2.8 });
    this.drop(pip);
  }

  *tinkers(pip) {
    const { radio } = this.props;
    const zone = this.zoneFor(pip);
    const [x, z] = RADIO[zone];
    if (gap(radio.position, { x, z }) > 1) { // han tar den med seg
      yield* this.go(pip, 'peek', { at: { x: radio.position.x - 0.4, z: radio.position.z + 0.3 }, args: { x: radio.position.x, y: radio.position.y, z: radio.position.z } });
      yield* this.wait(0.7);
      this.give(pip, 'radio');
    }
    const at = { x: x - 0.42, z: z + 0.1 };
    if (!(yield* this.go(pip, 'sit', { at, close: 0.2 }))) return;
    this.drop(pip);
    radio.position.set(x, FLOOR[zone], z);
    radio.rotation.set(0, Math.PI / 2 - 0.5, 0);
    yield* this.does(pip, 'tinker', between(32, 48), { at, close: 0.4, args: { x, y: FLOOR[zone], z } });
  }

  *gazes(pip) {
    const zone = this.zoneFor(pip);
    const [x, z] = SCOPE[zone];
    this.give(pip, 'kikkert');
    const to = this.dark ? [x - 30, FLOOR[zone] + 26, z - 40] : [x - 60, FLOOR[zone] + 3, z - 70];
    yield* this.does(pip, 'scope', between(24, 38), { at: { x, z }, args: { x: to[0], y: to[1], z: to[2] } });
    this.drop(pip);
  }

  // Alle

  *sits(m, seconds = between(26, 42)) {
    const n = zoneOf(m) !== 'pav' || this.focus === 'fire' ? this.log() : null;
    if (n === null) yield* this.does(m, 'settle', seconds, { at: seatOf(m), close: 0.5 });
    else yield* this.does(m, 'settle', seconds, { at: SITS[n], close: 0.5, args: { n } });
  }

  // Du satte deg, og en av dem setter seg ved siden av. Den blir så lenge du blir.
  *joins(m, seat, n) {
    yield* this.go(m, 'settle', { at: n === null ? seatOf(m) : SITS[n], close: 0.5, speed: HURRY, args: n === null ? {} : { n }, who: seat });
    for (let t = 0; t < 75 && this.person(seat)?.sits; t += this.delta) yield;
    yield* this.wait(2);
  }

  // Du ba den bli med. Den går etter deg, setter seg når du setter deg, og gjør noe eget når du står stille.
  *tags(m, seat) {
    const own = { [BO]: ['chill', 'chill', 'scratch'], [KIKI]: ['taunt', 'tumble', 'lean'], [PIP]: ['scheme', 'nods', 'scratch'] }[m.id];
    for (let calm = between(5, 9); ; calm -= this.delta) {
      const p = this.person(seat);
      if (!p) { yield; continue; }
      const far = gap(p.head, m);
      if (p.sits && far < 9) { const n = this.hello.seatNear(p.sits); if (n !== undefined) yield* this.joins(m, seat, n); }
      if (far > 2.7) { calm = between(5, 9); if (!(yield* this.near(m, seat, 1.7)) && this.person(seat)) this.beside(m, p); } else if (calm < 0) { calm = between(7, 14); yield* this.does(m, pick(own), 1.6, { long: 1.6 }); }
      yield;
    }
  }

  // Rett bort til en av dere, når den har vært et annet sted eller ikke finner fram.
  beside(m, p) {
    const h = m.place.ground(p.head.x, p.head.z, { chimp: { ground: p.head.y - 0.7 } });
    const way = Math.atan2(p.forward.x, p.forward.z);
    const at = [2.6, -2.6, 3.14, 1.4, -1.4].map((a) => ({ x: p.head.x + 1.5 * Math.sin(way + a), z: p.head.z + 1.5 * Math.cos(way + a) })).find((o) => open(o.x, o.z, m) && Math.abs(m.place.ground(o.x, o.z, { chimp: { ground: h } }) - h) < 0.4) ?? { x: p.head.x, z: p.head.z };
    Object.assign(m.chimp, { ...at, ground: h });
    m.was = h;
  }

  // Hvem som følger hvem, og hvem som ikke er her fordi den er med noen et annet sted.
  tagging() {
    for (const m of this.mates) {
      const seat = owner(m.id, this.mine);
      const p = seat === null ? null : this.person(seat);
      const out = seat !== null && !p;
      if (m.out && !out && p && gap(p.head, m) > 5) this.beside(m, p);
      m.out = out;
      if (!this.leads || seat === (m.tied ?? null)) continue;
      m.tied = seat;
      m.wanted = seat !== null;
      if (seat === null) this.stop(m); else this.start([m], this.tags(m, seat));
    }
  }

  // --- To eller tre sammen ---

  // Kiki tar brillene til Pip, og så løper de.
  *glasses(kiki, pip) {
    const zone = zoneOf(pip) ?? 'fire';
    this.set(pip, 'scratch', { long: null });
    const s = this.set(kiki, 'hop', { at: pip, close: 0.95, speed: HURRY });
    for (let t = 0; gap(kiki, pip) > 1.15; t += this.delta) { if (t > 30) return; Object.assign(s, { x: short(pip.x), z: short(pip.z) }); yield; }
    this.give(kiki, 'briller');
    this.laugh(kiki);
    pip.cry('sjimp-klynk2', 1);
    const ring = [...PLACES[zone]].sort((a, b) => gap(kiki, { x: b[0], z: b[1] }) - gap(kiki, { x: a[0], z: a[1] }));
    for (const [i, [x, z]] of [...ring, ring[0]].entries()) {
      const run = this.set(kiki, 'hop', { at: { x, z }, speed: CHASE, close: 0.5 });
      const after = this.set(pip, 'sulk', { at: kiki, speed: CHASE * 0.92, close: 1.1, args: {} });
      for (let t = 0; t < 7 && (gap(kiki, run) > 0.9 || gap(kiki, pip) > 2.7); t += this.delta) { Object.assign(after, { x: short(kiki.x), z: short(kiki.z) }); yield; }
      if (i === 0) this.say(kiki, 'Catch me, genius!', 'kom');
      if (i === 1) this.say(pip, 'My glasses! Kiki!', 'redd');
    }
    // og så får han dem tilbake.
    this.set(kiki, 'touch', { args: { x: pip.x, y: pip.chimp.ground + 0.6, z: pip.z } });
    this.set(pip, 'hop', { long: null });
    yield* this.wait(0.7);
    this.drop(kiki);
    this.say(pip, 'I LET you take them.', 'hei');
    this.set(kiki, 'taunt');
    yield* this.wait(2.2);
  }

  // Pip vil se bedre, så Bo løfter ham opp.
  *shoulders(bo, pip) {
    const zone = this.zoneFor(bo);
    const at = this.spotIn(zone, bo);
    this.set(pip, 'beckon', { at: { x: at.x + 0.9, z: at.z + 0.2 }, speed: HURRY });
    if (!(yield* this.go(bo, 'bears', { at, speed: HURRY }))) return;
    for (let t = 0; gap(pip, bo) > 1.7; t += this.delta) { if (t > 20) return; yield; }
    this.set(pip, 'upon', { at: bo, close: 99 });
    yield* this.wait(4);
    this.say(pip, pick(['Faster, Bo!', 'I am the captain!', 'Finally. Fresh air.']), 'jubel');
    yield* this.wait(3);
    for (const [x, z] of PLACES[zone]) { if (gap(bo, { x, z }) < 1) continue; yield* this.go(bo, 'bears', { at: { x, z }, speed: 1.7 }); yield* this.wait(3.5); }
    this.set(pip, 'hop', { at: { x: bo.x + 0.8, z: bo.z + 0.4 }, close: 1.2 });
    this.set(bo, 'chill', { long: 2 });
    this.say(bo, 'You weigh a banana.', 'hei');
    yield* this.wait(2.2);
  }

  // Bo sover, og Kiki klarer ikke å la være.
  *poke(kiki, bo) {
    if (bo.act?.name !== 'snooze') { this.set(bo, 'snooze', { at: seatOf(bo), close: 0.5 }); for (let t = 0; bo.act?.name !== 'snooze'; t += this.delta) { if (t > 40) return; yield; } yield* this.wait(4); }
    const side = { x: bo.x - 0.55 * SUN.z + 0.75 * SUN.x, z: bo.z + 0.55 * SUN.x + 0.75 * SUN.z };
    yield* this.go(kiki, 'touch', { at: side, args: { x: bo.x, y: bo.chimp.ground + 0.55, z: bo.z }, speed: HURRY, close: 0.3 });
    yield* this.wait(2.6);
    this.set(bo, 'startle', { long: 1.8, args: { x: kiki.x, y: kiki.chimp.ground + 0.6, z: kiki.z } });
    yield* this.wait(0.7);
    this.set(kiki, 'taunt');
    this.say(kiki, 'Morning, sleepy!', 'jubel');
    yield* this.wait(1.9);
    this.set(bo, 'chill', { long: 2.2 });
    this.say(bo, 'I was winning a dream.', 'hei');
    yield* this.wait(2);
    this.laugh(kiki);
    yield* this.wait(1.4);
  }

  // Noe knaker i løvet. Pip gjemmer seg bak Bo, og Bo stiller seg foran. Så var det bare en grein.
  *scare(pip, bo) {
    const zone = this.zoneFor(bo);
    const at = this.spotIn(zone, bo);
    this.set(bo, 'sit', { at, speed: HURRY });
    this.set(pip, 'sit', { at: { x: at.x + 1.1, z: at.z + 0.5 }, speed: HURRY });
    for (let t = 0; gap(bo, at) > 1 || gap(pip, bo) > 2.4; t += this.delta) { if (t > 25) return; yield; }
    yield* this.wait(1.5);
    const noise = { x: at.x + (at.x < 56 ? -9 : 9), y: FLOOR[zone] + 0.5, z: at.z + 2 };
    this.play.tell('knak', { p: [noise.x, noise.y, noise.z].map(short) });
    this.creak([noise.x, noise.y, noise.z]);
    yield* this.wait(0.25);
    this.set(pip, 'startle', { long: 1.1, args: noise });
    yield* this.wait(1);
    const far = gap(noise, bo);
    const behind = { x: bo.x - ((noise.x - bo.x) / far) * 0.95, z: bo.z - ((noise.z - bo.z) / far) * 0.95 };
    this.say(pip, 'What was that?', 'redd');
    this.set(bo, 'shield', { args: noise });
    this.set(pip, 'cower', { at: behind, speed: CHASE, close: 0.3 });
    yield* this.wait(3.6);
    this.set(bo, 'shrug', { long: 1.5 });
    this.say(bo, 'Just a branch.', 'hei');
    yield* this.wait(1.6);
    this.set(bo, 'touch', { args: { x: pip.x, y: pip.chimp.ground + 0.75 * pip.size, z: pip.z } }); // og en hånd på hodet
    this.say(pip, 'I was NOT scared.', 'hei');
    this.set(pip, 'shrug', { long: 1.6 });
    yield* this.wait(2.2);
    this.set(bo, 'chill', { long: 1.8 });
    this.say(bo, 'Sure, boss.', 'hei');
    yield* this.wait(1.9);
  }

  creak(at) { this.game.sound?.from('knirk', at, { level: 1, rate: 0.8, reach: 9 }); this.game.sound?.from('blader', at, { level: 0.9, rate: 0.7, reach: 9 }); }

  // Kiki løper om kapp med Bo når du ikke vil. Hun tyvstarter. Annenhver gang gidder ikke Bo å løpe, og siden de skal tilbake til start, var han der først.
  *rivals(kiki, bo) {
    const lazy = this.last === 'bo';
    this.last = lazy ? 'kiki' : 'bo';
    const ends = { pav: [{ x: 53.6, z: 27.6 }, { x: 59, z: 27.8 }], cafe: [{ x: 54, z: 81.4 }, { x: 57, z: 87.6 }], fire: [{ x: 58.6, z: 51.2 }, { x: 62.8, z: 63 }] }[this.zoneFor(kiki)];
    const beside = (p, k) => ({ x: p.x + k, z: p.z });
    this.set(bo, 'beat', { at: beside(ends[0], -0.7), speed: HURRY });
    if (!(yield* this.go(kiki, 'hop', { at: beside(ends[0], 0.6), speed: HURRY }))) return;
    for (let t = 0; bo.act?.name !== 'beat'; t += this.delta) { if (t > 20) return; yield; }
    yield* this.wait(1.2);
    this.say(kiki, 'Ready, banana, GO!', 'kom');
    if (lazy) this.set(bo, 'chill');
    for (const to of [ends[1], ends[0]]) {
      if (!lazy) this.set(bo, 'sit', { at: beside(to, -0.7), speed: 3.1 });
      if (!(yield* this.go(kiki, 'hop', { at: beside(to, 0.6), speed: CHASE }))) return;
    }
    this.say(kiki, 'I won!', 'jubel');
    if (lazy) { yield* this.wait(1.8); this.say(bo, 'I was here first.', 'hei'); this.set(kiki, 'shrug', { long: 1.6 }); yield* this.wait(2.2); this.laugh(kiki); return; }
    for (let t = 0; t < 6 && bo.act?.name !== 'sit'; t += this.delta) yield;
    this.set(bo, 'chill', { long: 2 });
    this.say(bo, 'You cheated.', 'hei');
    yield* this.wait(1.8);
    this.set(kiki, 'taunt', { long: 1.8 });
    this.say(kiki, 'Prove it!', 'jubel');
    yield* this.wait(1.8);
  }

  // Pelsen til Bo trenger alltid litt stell.
  *grooms(m, bo) {
    const at = this.spotIn(this.zoneFor(bo), bo);
    yield* this.go(bo, 'sit', { at });
    yield* this.does(m, 'groom', 14, { at: { x: at.x + 0.9, z: at.z + 0.9 }, args: { i: BO }, close: 0.8 });
    this.set(m, 'nods', { long: 1.4 });
    yield* this.wait(1.4);
  }

  // Bo trommer, Kiki danser, og Pip klapper med.
  *band(bo, kiki, pip) {
    const [d] = DRUMS;
    const out = (d.r + 0.58) / gap(d, FIRE);
    this.set(bo, 'drumming', { at: { x: d.x + (d.x - FIRE.x) * out, z: d.z + (d.z - FIRE.z) * out }, args: { i: 0 }, speed: HURRY });
    this.set(kiki, 'dance', { at: { x: 50.1, z: 56.9 }, speed: HURRY });
    const n = this.log();
    if (n !== null) this.set(pip, 'settle', { at: SITS[n], args: { n }, speed: HURRY, close: 0.5 });
    for (let t = 45; t > 0; t -= this.delta) { if (t < 32 && t + this.delta >= 32) this.set(pip, 'clap', { args: { times: 24 }, long: 12 }); yield; }
  }

  // Pip lurer Bo: mens Bo ser etter en banan som ikke finnes, tar Pip marshmallowen hans. Ble Bo lurt sist, har han brent den med vilje.
  *banana(pip, bo) {
    const knew = this.fooled === BO;
    const jar = JARS.at(-1);
    const a = 3.3;
    const by = { x: FIRE.x + 1.42 * Math.cos(a), z: FIRE.z + 1.42 * Math.sin(a) };
    const side = { x: by.x - 0.5, z: by.z + this.close(bo, 0.1) };
    this.set(pip, 'scheme', { at: side, args: { x: by.x, y: FLOOR.fire + 0.7, z: by.z } });
    yield* this.go(bo, 'peek', { at: { x: jar.x + 0.3, z: jar.z - 0.45 }, args: { x: jar.x, y: jar.h + 0.4, z: jar.z }, speed: HURRY });
    yield* this.wait(0.9);
    this.give(bo, 'pinne', 0);
    if (!(yield* this.does(bo, 'roast', 6.5, { at: by, close: 0.2 }))) return;
    this.give(bo, 'pinne', knew ? 3 : 2);
    for (let t = 0; pip.act?.name !== 'scheme'; t += this.delta) { if (t > 12) return; yield; }
    const far = { x: by.x - 6, y: FLOOR.fire + 1, z: by.z - 5 };
    this.set(pip, 'point', { args: far });
    this.say(pip, pick(['Bo! Is that a banana?', 'Bo! A flying banana!']), 'kom');
    yield* this.wait(1.7);
    this.set(bo, 'peek', { args: far, long: 9 }); // han snur seg, og da er veien fri
    yield* this.wait(0.8);
    this.set(pip, 'touch', { args: { x: bo.x, y: bo.chimp.ground + 0.45, z: bo.z } });
    yield* this.wait(0.6);
    this.drop(bo);
    this.give(pip, 'pinne', knew ? 3 : 2);
    this.laugh(pip);
    this.set(pip, 'munch', { at: { x: side.x + 0.4, z: side.z + 1.5 }, speed: CHASE, long: 3.2, args: { sour: knew ? 1 : 0 } });
    yield* this.wait(0.8);
    this.set(bo, 'scratch', { long: null });
    this.say(bo, 'No banana.', 'undring');
    for (let t = 0; t < 8 && pip.act?.name !== 'munch'; t += this.delta) yield;
    yield* this.wait(knew ? 1.4 : 2.4);
    if (knew) {
      this.set(bo, 'chill', { long: 4 });
      this.say(bo, 'I burned that one.', 'jubel');
      yield* this.wait(2.2);
      this.drop(pip);
      this.set(pip, 'shrug', { long: 1.6 });
      this.say(pip, 'Yuck! Well played.', 'redd');
    } else {
      this.drop(pip);
      this.set(pip, 'scheme', { args: {} });
      this.say(pip, 'I am a genius.', 'jubel');
      yield* this.wait(1.9);
      this.set(bo, 'shrug', { long: 1.6 });
      this.say(bo, 'I was full anyway.', 'hei');
    }
    this.fooled = knew ? PIP : BO;
    yield* this.wait(2);
  }

  // Pip prikker Bo på den ene skulderen og står på den andre siden. Ble Bo lurt sist, snur han seg rett mot Pip.
  *behind(pip, bo) {
    const knew = this.fooled === BO;
    const at = this.spotIn(this.zoneFor(bo), bo);
    if (!(yield* this.go(bo, 'chill', { at }))) return;
    yield* this.wait(0.8);
    const way = bo.chimp.heading;
    const out = this.close(bo, -0.35);
    const spot = (turn) => ({ x: bo.x + out * Math.sin(way + turn), z: bo.z + out * Math.cos(way + turn) });
    const body = { x: bo.x, y: bo.chimp.ground + 0.7 * bo.size, z: bo.z };
    if (!(yield* this.go(pip, 'touch', { at: spot(2), args: body, speed: HURRY, close: 0.3 }))) return;
    yield* this.wait(0.9);
    if (!knew) {
      const empty = spot(1.6);
      this.set(bo, 'peek', { args: { x: empty.x, y: body.y, z: empty.z }, long: 6 });
      yield* this.go(pip, 'scheme', { at: spot(-2), args: body, speed: CHASE, close: 0.3 });
      this.say(bo, 'Who did that?', 'undring');
      yield* this.wait(2);
      this.say(pip, 'A ghost, maybe.', 'hei');
      yield* this.wait(2);
      this.laugh(pip);
    } else {
      this.set(bo, 'peek', { args: { x: pip.x, y: pip.chimp.ground + 0.6, z: pip.z }, long: 6 });
      this.say(bo, 'Boo.', 'hei');
      yield* this.wait(0.5);
      this.set(pip, 'startle', { long: 1.6, args: body });
      yield* this.wait(1.7);
      this.set(pip, 'shrug', { long: 1.6 });
      this.say(pip, 'I was NOT scared.', 'redd');
      this.set(bo, 'chill', { long: 2.4 });
      yield* this.wait(1.8);
      this.laugh(bo);
    }
    this.fooled = knew ? PIP : BO;
    yield* this.wait(1.4);
  }

  // Bo skryter aldri av seg selv, så de andre gjør det for ham. Da blir han flau.
  *brags(kiki, pip, bo) {
    const at = this.spotIn(this.zoneFor(bo), bo);
    const you = this.all[0]?.head ?? { x: at.x, z: at.z + 3 };
    const way = Math.atan2(you.x - at.x, you.z - at.z);
    const out = this.close(bo, -0.1);
    const spot = (turn) => ({ x: at.x + out * Math.sin(way + turn), z: at.z + out * Math.cos(way + turn) });
    const body = { x: at.x, y: FLOOR[this.zoneFor(bo)] + 0.7, z: at.z };
    this.set(bo, 'chill', { at, speed: HURRY });
    this.set(kiki, 'lean', { at: spot(1.4), speed: HURRY });
    this.set(pip, 'scheme', { at: spot(-1.4), speed: HURRY, args: body });
    for (let t = 0; [bo, kiki, pip].some((m) => !['chill', 'lean', 'scheme'].includes(m.act?.name)); t += this.delta) { if (t > 20) return; yield; }
    yield* this.wait(0.8);
    this.set(kiki, 'point', { args: body });
    this.say(kiki, 'Bo lifts ten logs!', 'jubel');
    yield* this.wait(2.4);
    this.set(pip, 'point', { args: body });
    this.say(pip, 'Twelve! I counted.', 'jubel');
    yield* this.wait(2.4);
    this.set(bo, 'scratch', { long: null });
    this.say(bo, 'Stop it.', 'hei');
    yield* this.wait(1.6);
    this.say(kiki, 'He is blushing!', 'jubel');
    this.set(kiki, 'taunt');
    yield* this.wait(2.2);
  }

  // High five mellom to av dem. Pip når ikke opp før på tredje forsøk.
  *uptop(bo, m) {
    const at = this.spotIn(this.zoneFor(bo), bo);
    const misses = m.id === PIP ? 2 : 0;
    this.set(bo, 'chill', { at });
    for (let t = 0; bo.act?.name !== 'chill'; t += this.delta) { if (t > 20) return; yield; }
    const you = this.all[0]?.head ?? { x: at.x, z: at.z + 3 };
    const way = Math.atan2(you.x - bo.x, you.z - bo.z) + 1.35;
    const out = bo.chimp.build.room + m.chimp.build.room + 0.72;
    if (!(yield* this.go(m, 'sit', { at: { x: bo.x + out * Math.sin(way), z: bo.z + out * Math.cos(way) }, close: 0.2, speed: HURRY }))) return;
    this.say(bo, 'Up top!', 'jubel');
    this.set(bo, 'clash', { args: { i: m.id, times: misses } });
    this.set(m, 'clash', { args: { i: BO, times: misses } });
    const long = clashes(misses);
    yield* this.wait(misses ? 2.2 : long);
    if (misses) { this.say(m, 'Lower, Bo! LOWER!', 'redd'); yield* this.wait(long - 2.2); }
    this.set(bo, 'chill', { long: 2 });
    this.set(m, m.id === PIP ? 'nods' : 'hop', { long: 1.5 });
    if (misses) this.say(m, 'Easy.', 'hei');
    yield* this.wait(2);
  }

  // --- Med deg ---

  // Du står stille og ser på en av dem. Bo vil ha high five, Kiki erter, og Pip viser deg hvordan man lurer Bo.
  visits(m, seat) {
    const bo = this.mates[BO];
    const pal = m.id === PIP && !bo.wanted && !bo.react && !bo.item && gap(bo, m) < 25;
    const cast = pal ? [m, bo] : [m];
    for (const c of cast) c.wanted = true;
    this.start(cast, m.id === BO ? this.tops(m, seat) : m.id === KIKI ? this.boops(m, seat) : pal ? this.cons(m, bo, seat) : this.plans(m, seat));
  }

  // Bo holder opp hånda og venter. Slår du ikke, tar han seg av det selv.
  *tops(bo, seat) {
    if (!(yield* this.near(bo, seat, 1.35))) return;
    const s = this.set(bo, 'five', { who: seat, args: { times: 1, asks: 1 }, long: 7 });
    this.say(bo, 'Up top!', 'jubel');
    yield* this.wait(0.2);
    let hit = false;
    for (let t = 0; t < 8 && bo.ended !== s.k; t += this.delta) { hit ||= Boolean(bo.act?.hit); yield; }
    if (!hit) { this.set(bo, 'clap', { args: { times: 1 }, long: 1.4 }); yield* this.wait(1.2); this.say(bo, 'Fine. I got it.', 'hei'); }
    yield* this.does(bo, 'chill', 2.6, { long: 2.6, who: seat });
  }

  // Kiki kommer helt bort, sier noe frekt og stikker av. Tar du henne igjen, må hun gi seg.
  *boops(kiki, seat) {
    if (!(yield* this.near(kiki, seat, 1.35))) return;
    this.set(kiki, 'lean', { who: seat });
    this.say(kiki, pick(['Did you miss me?', 'Boop!', 'You again? Good.', 'Do not blink.']), 'hei');
    yield* this.wait(2.4);
    const blows = Math.random() < BLOWS; // et slengkyss for å distrahere, og så løper hun
    if (blows) { this.set(kiki, 'kiss', { who: seat, long: 1.7 }); yield* this.wait(1.2); } else this.set(kiki, 'taunt', { who: seat });
    this.say(kiki, 'Catch me, slowpoke!', 'kom');
    yield* this.wait(blows ? 0.5 : 1.4);
    const zone = zoneOf(kiki) ?? 'fire';
    const ring = [...PLACES[zone]].sort((a, b) => gap(kiki, { x: b[0], z: b[1] }) - gap(kiki, { x: a[0], z: a[1] }));
    let got = false;
    for (const [x, z] of ring.slice(0, 2)) {
      const s = this.set(kiki, 'taunt', { at: { x, z }, speed: CHASE, close: 0.5 });
      for (let t = 0; t < 6 && !got; t += this.delta) { const p = this.person(seat); if (!p) return; got = t > 0.8 && gap(p.head, kiki) < 1.7 && kiki.spec === s; yield; }
      if (got) break;
    }
    this.set(kiki, got ? 'hop' : 'lean', { who: seat });
    this.say(kiki, got ? 'OK, OK! You got me!' : 'Too slow!', 'jubel');
    yield* this.wait(2.4);
  }

  // Pip vil ha deg med på en spøk, og så lurer han Bo mens du ser på.
  *cons(pip, bo, seat) {
    this.set(bo, 'chill', { long: null });
    if (!(yield* this.near(pip, seat, 1.45))) return;
    this.set(pip, 'scheme', { who: seat, args: { x: bo.x, y: bo.chimp.ground + 0.7, z: bo.z } });
    this.say(pip, pick(['Psst. Watch this.', 'Want to fool Bo?']), 'hei');
    yield* this.wait(2.6);
    yield* this.behind(pip, bo);
  }

  *plans(pip, seat) {
    if (!(yield* this.near(pip, seat, 1.45))) return;
    this.set(pip, 'scheme', { who: seat, args: {} });
    this.say(pip, pick(['I have a plan.', 'Trust me. I am a genius.', 'Do not tell Bo.']), 'hei');
    yield* this.wait(2.8);
  }

  // Kiki vil løpe om kapp. Du sier ja ved å løpe.
  *race(kiki, seat) {
    if (!(yield* this.near(kiki, seat, 2))) return;
    const p = this.person(seat);
    const from = zoneOf(p.head);
    if (!from) return;
    const to = from === 'fire' ? pick(['pav', 'cafe']) : 'fire';
    const goal = to === 'pav' ? { x: 56, z: 29 } : to === 'cafe' ? { x: 56, z: 81.6 } : from === 'pav' ? { x: 57, z: 51.4 } : { x: 57.5, z: 63.8 };
    const start = { x: p.head.x, z: p.head.z };
    this.say(kiki, pick(['Race you, slowpoke!', 'Race me. Scared?']), 'kom');
    this.set(kiki, 'point', { args: { x: goal.x, y: FLOOR[to] + 1, z: goal.z } });
    // Annenhver gang tyvstarter hun mens hun teller.
    const cheats = this.first = !this.first;
    let yes = false;
    for (let t = 9; t > 0 && !yes; t -= this.delta) {
      if (cheats && t < 6.4 && t + this.delta >= 6.4) this.say(kiki, 'Three, two...', 'kom');
      if (cheats && t < 5) { this.say(kiki, 'GO! Ha!', 'jubel'); break; } const now = this.person(seat); if (!now) return; yes = gap(now.head, start) > 1.4 && gap(now.head, goal) < gap(start, goal) - 0.8; yield; }
    if (!yes && !cheats) { this.ignored++; this.set(kiki, 'taunt', { long: 1.8 }); this.say(kiki, 'I win, then!', 'jubel'); yield* this.wait(1.8); return; }
    this.ignored = 0;
    this.laugh(kiki);
    const run = this.set(kiki, 'hop', { at: goal, speed: CHASE, close: 0.7 });
    for (let t = 0; t < 45; t += this.delta) {
      const now = this.person(seat);
      if (!now) return;
      yes ||= gap(now.head, start) > 1.4 && gap(now.head, goal) < gap(start, goal) - 0.8;
      if (!yes && t > 4) { this.ignored++; this.say(kiki, 'I win! You slept!', 'jubel'); yield* this.does(kiki, 'taunt', 2, { long: 2 }); return; }
      const lead = gap(now.head, goal) - gap(kiki, goal);
      run.v = lead > 5 ? 2.4 : lead < -3 ? 5.6 : CHASE; // det skal være jevnt
      const [hers, yours] = [gap(kiki, goal) < 1.1, gap(now.head, goal) < 2];
      if (hers || yours) {
        if (yours) { this.set(kiki, 'lean', { long: 3 }); this.say(kiki, 'Lucky! Again!', 'jubel'); } else { this.set(kiki, 'taunt', { long: 3 }); this.say(kiki, 'Too slow, slowpoke!', 'jubel'); }
        this.play.tell('sammen', { i: KIKI, s: seat, w: 'races' });
        if (seat === this.mine) this.hello.did(kiki, 'races', yours ? 'You got lucky once.' : 'I won. Remember?');
        yield* this.wait(3);
        return;
      }
      yield;
    }
  }

  // Du har en gyllen marshmallow og bare holder den. Kiki tar den, og så angrer hun og lager en ny.
  *steals(kiki, seat) {
    if (!(yield* this.near(kiki, seat, 1.3))) return;
    const p = this.person(seat);
    const side = ['L', 'R'].find((s) => p?.holds[s]?.kind === 'pinne' && this.golden(p.holds[s]));
    if (!side) return;
    this.hello.lose(seat, side);
    this.give(kiki, 'pinne', 2);
    this.laugh(kiki);
    const away = this.spotIn(zoneOf(kiki) ?? 'fire', kiki);
    yield* this.go(kiki, 'munch', { at: away, speed: CHASE, long: 3.2 });
    yield* this.wait(3);
    this.drop(kiki);
    this.say(kiki, 'Finders keepers!', 'jubel');
    yield* this.does(kiki, 'lean', 2, { long: 2, who: seat });
    yield* this.roasts(kiki, seat);
  }

  golden(t) { return t.form === 2 || (t.cook > 4.5 && t.cook < 11 && !t.eaten); }

  // --- Hvem som gjør hva ---

  busy(m) { return this.scripts.some((s) => s.cast.includes(m)); }
  start(cast, gen) { for (const m of cast) this.stop(m); this.scripts.push({ cast, gen }); }

  // Avbryter det den holdt på med, også for den den gjorde det sammen med.
  stop(m) {
    for (const s of this.scripts.filter((o) => o.cast.includes(m))) { this.scripts.splice(this.scripts.indexOf(s), 1); for (const c of s.cast) { this.drop(c); c.spec = null; } }
  }

  // Noe nytt til en som er ledig. Det velges oftere der du er, og aldri det samme to ganger på rad.
  choose(m) {
    const { focus, dark } = this;
    const here = (zone) => (focus === zone ? 3 : focus ? 0.5 : 1);
    const list = {
      [BO]: [['drums', 3 * here('fire')], ['roasts', 2.4 * here('fire')], ['lifts', 1.6 * here('fire')], ['naps', 1.6 * here('pav')], ['sits', 0.7]],
      [KIKI]: [['flips', 3], ['dances', this.play.heat > 0.05 ? 7 : 1.2 * here('fire')], ['lantern', dark ? 2.6 * here('fire') : 0], ['sits', 0.4]],
      [PIP]: [['mixes', 2.4 * here('cafe')], ['tinkers', 3], ['gazes', dark ? 3 : 0.8], ['sits', 0.7]],
    }[m.id].filter(([name]) => name !== m.lately);
    let left = Math.random() * list.reduce((sum, [, w]) => sum + w, 0);
    const [name] = list.find(([, w]) => (left -= w) <= 0) ?? list[0];
    m.lately = name;
    this.start([m], this[name](m));
  }

  // To av dem finner på noe sammen, helst der du er.
  pair() {
    const [bo, kiki, pip] = this.mates;
    const list = [[[kiki, pip], 'glasses', 3], [[bo, pip], 'shoulders', 2.5], [[kiki, bo], 'poke', this.focus === 'pav' || bo.act?.name === 'snooze' ? 3 : 0], [[pick([kiki, pip]), bo], 'grooms', 1], [[pip, bo], 'scare', this.time > 40 ? 2.5 : 0], [[kiki, bo], 'rivals', 1.6], [[bo, kiki, pip], 'band', this.focus === 'fire' ? 2 : 0.3], [[pip, bo], 'banana', this.focus === 'fire' ? 5 : 0], [[pip, bo], 'behind', 3.5], [[kiki, pip, bo], 'brags', 2.5], [[bo, pick([kiki, pip])], 'uptop', 2.5]].filter(([cast, name]) => name !== this.lately && cast.every((m) => !m.react && !m.wanted));
    if (!list.length) return;
    let left = Math.random() * list.reduce((sum, [, , w]) => sum + w, 0);
    const [cast, name] = list.find(([, , w]) => (left -= w) <= 0) ?? list[0];
    this.lately = name;
    this.start(cast, this[name](...cast));
  }

  // Verten: finner på nye ting, og lar alle fortellingene gå ett bilde videre.
  lead(delta) {
    const { mates, all } = this;
    const [bo, kiki] = mates;
    const zones = all.map((p) => zoneOf(p.head));
    this.focus = zones.find(Boolean) ?? null;
    if (this.settled) { this.settled = false; for (const m of mates) this.start([m], this.sits(m, 14 + 7 * m.id)); }
    for (const s of [...this.scripts]) {
      if (s.cast.some((m) => m.react || this.touched(m))) continue;
      if (s.gen.next().done) { const i = this.scripts.indexOf(s); if (i >= 0) this.scripts.splice(i, 1); for (const m of s.cast) m.wanted = (m.tied ?? null) !== null; }
    }
    for (const m of mates) if (!this.busy(m) && !m.react) this.choose(m);
    // Er du alene et sted, kommer den som har holdt på lengst.
    this.away = this.focus && mates.every((m) => gap(m, all[0].head) > 16) ? this.away + delta : 0;
    if (this.away > ALONE) { this.away = 0; const m = pick(mates.filter((o) => !o.wanted && !o.out)); if (m) { m.lately = null; this.start([m], m.id === KIKI ? this.flips(m) : m.id === PIP ? this.tinkers(m) : this.focus === 'fire' ? this.drums(m) : this.sits(m)); } }
    this.duet -= delta;
    if (this.duet < 0) { this.duet = between(...DUETS); this.pair(); }
    // Kiki spør om du vil løpe. Svarer du ikke, spør hun ikke igjen før du har vært borte.
    if (!this.ignored) this.ask -= delta;
    if (this.ask < 0) {
      this.ask = INVITES * 1.5;
      const p = all.find((q) => zoneOf(q.head) && !q.sits && !q.holds.L && !q.holds.R);
      if (p && !kiki.wanted && !kiki.react) { kiki.wanted = true; this.start([kiki], this.race(kiki, p.seat)); }
    }
    this.steal -= delta;
    if (this.steal < 0 && !kiki.wanted) {
      const p = all.find((q) => gap(q.head, kiki) < 9 && ['L', 'R'].some((s) => q.holds[s]?.kind === 'pinne' && this.golden(q.holds[s])));
      if (p) { this.held = (this.held ?? 0) + delta; if (this.held > 4) { this.held = 0; this.steal = between(...FED); kiki.wanted = true; this.start([kiki], this.steals(kiki, p.seat)); } } else this.held = 0;
    }
    // Trommer du mens Bo trommer, hører han etter, og så gjentar han det du spilte.
    const { notes } = this;
    if (notes.length && this.time - notes.at(-1).at > 1.1) {
      const [first] = notes;
      if (bo.act?.name === 'drumming' && notes.length > 1) this.echo(notes.map((n) => ({ at: n.at - first.at, i: n.i, hard: n.hard })));
      this.notes = [];
    }
  }

  // Svaret til Bo på trommene, hos alle.
  echo(notes, mine = true) {
    const bo = this.mates[BO];
    if (bo.act?.name !== 'drumming') return;
    bo.act.echo = { from: bo.act.time + 0.5, notes: notes.slice(-12) };
    if (mine) this.play.tell('ekko', { n: notes.slice(-12).map((n) => [short(n.at), n.i, short(n.hard)]) });
  }

  // Noen slo på en tromme.
  drummed(i, hard) {
    this.notes.push({ at: this.time, i, hard });
    if (this.notes.length > 14) this.notes.shift();
    const kiki = this.mates[KIKI];
    if (this.leads && this.notes.length === 4 && !kiki.wanted && kiki.act?.name !== 'dance' && gap(kiki, FIRE) < 30) this.start([kiki], this.dances(kiki, 16));
  }

  // Bjella på kafeen. Pip kommer løpende.
  rang(seat) { const pip = this.mates[PIP]; if (!this.leads || pip.wanted) return; pip.wanted = true; this.start([pip], this.mixes(pip, seat)); if (gap(pip, CAFE) > 5) this.say(pip, 'Coming!', 'hei'); }

  // Gjør du noe med dem akkurat nå?
  touched(m) { return LOCAL.has(m.act?.name) && (m.react ?? m.spec)?.a !== m.act.name; }

  // --- Hvert bilde ---

  update(delta) {
    this.time += delta;
    this.delta = delta;
    this.all = this.people();
    const { mates, game } = this;
    const was = this.leads;
    this.leads = this.host;
    if (this.leads && !was) for (const m of mates) { m.tied = null; if (!m.spec) m.wanted = false; }
    this.hello.update(delta);
    this.tagging();
    if (this.leads) this.lead(delta);
    for (const m of mates) {
      const { root } = m.chimp;
      root.visible = this.top.open && !m.out && gap(m, game.head) < 60;
      const now = m.react ?? m.spec;
      const who = (now?.w ?? null) !== null ? this.person(now.w) : null;
      const near = who ?? this.nearest(m);
      m.goal = now;
      const eye = near?.head ?? game.head;
      m.update(delta, eye, this.touched(m) ? null : now ? this.wish(m, now) : { x: m.x, z: m.z, act: 'sit', close: 99 });
      if (m.react && m.ended === m.react.k) { const { then } = m.react; m.react = null; if (this.leads) then?.(); }
      if (m.item?.mesh) m.item.mesh.visible = root.visible;
      if (!this.leads) this.follow(m, delta);
    }
    if (this.fresh) this.fresh = false;
    for (const p of [this.props.radio, this.props.briller]) p.children[0].material.color.setScalar(1 - 0.68 * night.value); // de er laget for dagslys
    this.share(delta);
  }

  wish(m, s) {
    if (m.ended === s.k && m.key === s.k) return { key: s.k, x: s.x, z: s.z, close: 99, act: 'sit' };
    return { key: s.k, x: s.x, z: s.z, close: s.c, speed: s.v, slack: 0.6, act: s.a, more: { ...this.parts(m, s), ...(s.l && { length: s.l }) } };
  }

  // --- Likt hos alle ---

  share(delta) {
    this.sent -= delta;
    if (!this.leads || !this.room || this.sent > 0) return;
    this.sent = SENDS;
    this.play.tell('venner', { v: this.mates.map((m) => { const { k, a, x, z, c, v, g, w, l } = m.react ?? m.spec ?? this.spec(m, 'sit'); return { p: [short(m.x), short(m.z), short(m.chimp.ground)], s: { k, a, x, z, c, v, g, w, l }, h: m.item ? [ITEMS.indexOf(m.item.kind), m.item.form] : null }; }) });
  }

  // Meldinger om vennene. Svarer ja når det var en av dem.
  hears(d, seat) {
    const m = this.mates[d.i];
    const g = d.g && typeof d.g === 'object' ? d.g : {};
    switch (d.d) {
      case 'venner': this.hear(d, seat); return true;
      case 'vil':
        if (!m || (g.kind !== undefined && !(ITEMS.indexOf(g.kind) >= 0 && ITEMS.indexOf(g.kind) < 3 && Number.isInteger(g.form) && g.form >= 0 && g.form < 5)) || (g.n != null && !SITS[g.n]) || ['x', 'y', 'z'].some((k) => g[k] !== undefined && !sure(g[k]))) return true;
        this.hello.grant(d.i, d.w, g, seat);
        return true;
      case 'slag': if (m) this.hello.forced[m.id] = Math.min(4, this.hello.forced[m.id] + 1); return true;
      case 'sier': if (m && typeof d.t === 'string' && /^[A-Za-z .,!?']{1,28}$/.test(d.t) && TALKS.includes(d.w)) talk(this.game, m, d.t, d.w); return true;
      case 'knak': if (Array.isArray(d.p) && d.p.length === 3 && d.p.every((n) => sure(n))) this.creak(d.p); return true;
      case 'mistet': if (d.til === this.mine) this.hello.lose(this.mine, d.s === 'L' ? 'L' : 'R'); return true;
      case 'sammen': if (m && d.s === this.mine && d.w === 'races') this.hello.did(m, 'races'); return true;
      case 'ekko': if (Array.isArray(d.n)) this.echo(d.n.slice(0, 12).filter((n) => Array.isArray(n) && n.every((x) => sure(x, 30)) && DRUMS[n[1]]).map(([at, i, hard]) => ({ at, i, hard })), false); return true;
      default: return false;
    }
  }

  // Det den andre bestemte.
  hear(d) {
    if (this.leads || !Array.isArray(d.v)) return;
    for (const [i, row] of d.v.slice(0, 3).entries()) {
      const m = this.mates[i];
      const { p, s, h } = row ?? {};
      if (!m || !s || !ACTS.has(s.a) || !Array.isArray(p) || !p.every((n) => sure(n)) || ![s.x, s.z, s.c, s.v].every((n) => sure(n)) || typeof s.k !== 'string') continue;
      const g = {};
      for (const k of ['i', 'n', 'x', 'y', 'z', 'times', 'sour', 'tease', 'asks']) if (sure(Number(s.g?.[k])) && s.g[k] !== null) g[k] = s.g[k];
      m.react = null;
      m.spec = { k: s.k.slice(0, 20), a: s.a, x: s.x, z: s.z, c: s.c, v: Math.min(8, s.v), g, w: Number.isInteger(s.w) ? s.w : null, l: sure(s.l) ? s.l : null };
      m.told = { x: p[0], z: p[1], h: p[2] };
      const kind = Array.isArray(h) && ITEMS[h[0]] && Number.isInteger(h[1]) && h[1] >= 0 && h[1] < 5 ? ITEMS[h[0]] : null;
      if (!kind) this.drop(m); else if (!(m.took > this.time - 1)) this.give(m, kind, kind === 'kopp' ? Math.min(3, h[1]) : h[1]);
    }
  }

  // Er vennen et annet sted hos deg enn hos den som bestemmer, glir den dit.
  follow(m, delta) {
    const { told, chimp } = m;
    if (!told || m.act?.name === 'upon') return;
    const far = gap(told, chimp);
    if (far > 5) { Object.assign(chimp, { x: told.x, z: told.z, ground: told.h }); m.was = told.h; return; }
    if (far > 0.9) { const go = Math.min(1, delta * 1.5); chimp.x += (told.x - chimp.x) * go; chimp.z += (told.z - chimp.z) * go; }
  }

  // UFO-en kommer. Alle slipper det de har, og er der de var da den kom sist.
  end() {
    this.scripts = [];
    for (const m of this.mates) {
      this.drop(m);
      m.leave();
      Object.assign(m, { spec: null, react: null, goal: null });
      if (zoneOf(m) !== 'pav') { const [x, z] = PLACES.pav[m.id]; Object.assign(m.chimp, { x, z, ground: FLOOR.pav }); m.was = FLOOR.pav; }
    }
    const { place } = this.mates[0];
    for (const k of ['route', 'room']) delete place[k];
    Object.assign(place, this.old);
  }

  leave() { for (const m of this.mates) this.drop(m); for (const p of Object.values(this.props)) p.removeFromParent(); for (const k of ['stokk', 'kikkert']) this.props[k].geometry.dispose(); }
}
