// Sandbox: velg en bane og lek. Ingen klokke og ingen poeng. Monstrene kan drepe deg når dere har valgt det, og da er du tilbake med en gang. Alle våpnene er med. I lekeboksen (X, eller G på skjerm)
// ligger leker, monstre, månehopp, ubegrenset ammo og reglene. Banene, apene og våpnene er de samme som i Gun Ape PvP, så kapittelet bygger på Duel i gullape.js.
// Den grønne portalen fører til den neste banen, og i Endless halls til etasjen under. Valgene, monstrene og vennene blir med.
// Lekene er i lekeplass.js, monstrene i lekedyr.js og panelet i lekeboks.js. Opptil fire venner i det samme rommet leker sammen, og valgene gjelder for alle.
import { CELL } from './bane.js';
import { along } from './flokk.js';
import * as THREE from 'three';
import { ROUNDS, passes } from '../monstre/blaster.js';
import { SKILLS } from '../monstre/evner.js';
import { build, chosen, floorOf, isGround } from './duellbaner.js';
import { DuelNet } from './duellnett.js';
import { Match } from './duellregler.js';
import { named } from './handkontroll.js';
import { Duel } from './gullape.js';
import { ToyBox } from './lekeboks.js';
import { Beasts, MOODS, MOST as MONSTERS } from './lekedyr.js';
import { Playground, sizeOf } from './lekeplass.js';
import { GEAR, Gear } from './remedier.js';
import { Games } from './spillelek.js';
import { DUEL as D } from './lett.js';
import { Furniture } from './moebler.js';
import { SURFACE } from './vann.js';
import { pick } from './valg.js';
import { play } from './oppgaver.js';

const FUN = 180;        // sekunder med lek før det gir poeng, én gang om dagen
const MOON = 0.22;     // så hardt månen drar i deg, der 1 er som ellers
const REMINDS = 3;     // sekunder mellom hver gang lederen sier hva som er valgt
const APES = 3;
const OPEN = 7;        // så høyt kan du komme der det ikke er tak
const FEARS = 12;      // så nær må et monster være for å bli redd brølet
const SPLATS = 2;      // så mange klyser fra spytteren tåler du når monstrene kan drepe deg
const WASHES = 12;     // og så mange sekunder før den forrige er glemt
const FOLLOWS = 3;     // sekunder fra en venn går videre til du kommer etter
const STAYS = 20;      // så lenge går du ikke tilbake til en venn som ikke er kommet etter ennå
// Med ubegrenset ammo: så tett kan de kastes, og så mange får være i lufta. Den eldste smeller når det blir flere.
const SPAM = Object.assign(Object.create(D), { pace: { nuts: 0.12, pines: 0.12, spears: 0.12, mines: 0.3, gas: 0.3, all: 0.12 } });
const FLYING = 16;
const WADES = 0.28;    // sekunder mellom hver skvett rundt noen som går i vannet
const ARRIVES = 3;     // sekunder til monstrene som ble med videre, dukker opp

const V = (...a) => new THREE.Vector3(...a);
const between = (a, b) => a + (b - a) * Math.random();
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const taught = {}; // det du har fått vist siden du åpnet spillet
let kept = null; // det som blir med gjennom den grønne portalen

// Banene er laget for Gun Ape PvP, og der kan det stå en stamme eller en kasse helt inntil start. Her begynner du der det er plass rundt deg.
const ROOM = 1.6; // så langt er det til det nærmeste, i meter
function roomy(bane) {
  const start = bane.start();
  const boxes = bane.furniture?.boxes ?? [];
  const middle = (c) => (c + 0.5) * CELL;
  const free = (x, y) => boxes.every((b) => Furniture.distance(b, middle(x), middle(y)) >= ROOM);
  const spots = [];
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) spots.push({ x: start.x + x, y: start.y + y, far: Math.hypot(x, y) });
  const best = free(start.x, start.y) ? null : spots.sort((a, b) => a.far - b.far)
    .find((p) => bane.floorAt(p.x, p.y) && !bane.wallsBetween(middle(start.x), middle(start.y), middle(p.x), middle(p.y)) && free(p.x, p.y));
  if (best) Object.assign(bane.things.find((t) => t.type === 'start'), { x: best.x, y: best.y });
  return bane.start();
}

export async function map(portal = null) {
  const bane = await build(portal?.ground ?? chosen('sandbox'), { onward: true });
  Object.assign(bane, { key: 'sandbox', name: 'Sandbox' });
  // Monstrene hentes sammen med banen, og ligger klare til du setter dem ut.
  const start = roomy(bane);
  for (let i = 0; i < MONSTERS; i++) bane.things.push({ type: 'monster', x: start.x, y: start.y, kind: 'vanlig' });
  bane.chapter = (quest) => new Sandbox(quest);
  return bane;
}

// Reglene uten slutt. Når dere bare leker, kan ingen treffe deg eller vennene dine.
export class Endless extends Match {
  constructor(range, how) { super(how); this.range = range; }

  update(delta) {
    this.time = D.time;
    super.update(delta);
  }

  golden() {} // ingen gullkokosnøtt her

  guard() { for (const p of this.players.values()) if (p.id === 'you' || /^p\d$/.test(p.id)) p.safe = Math.max(p.safe, 1); }
}

export class SandNet extends DuelNet {
  constructor(range) { super(range); this.reminded = 0; }

  get settled() { return this.company; }

  heard(d, seat, pal) {
    const { range } = this;
    const { toys, beasts } = range;
    if (d.a === 'leke') toys?.heard(d, seat);
    else if (d.a === 'vekk') { if (typeof d.i === 'string') toys?.remove(d.i); }
    else if (d.a === 'sett') range.gear?.heard(d, seat);
    else if (d.a === 'borte') { if (typeof d.i === 'string') range.gear?.remove(d.i); }
    else if (d.a === 'skyt') range.gear?.shot(d);
    else if (d.a === 'rydd') range.tidy();
    else if (d.a === 'fest') range.party();
    else if (d.a === 'evne') { if (this.claim) range.felt(d.e, pal); }
    else if (d.a === 'videre') this.goes(pal, d.g);
    else if (d.a === 'valg') range.takes(d);
    else if (d.a === 'spill') { if (seat === this.boss) range.games?.hears(d); }
    else if (d.a === 'ber') { if (this.claim) range.games?.asked(d.k); }
    else if (d.a === 'dyr') { if (this.claim) beasts?.asked(d); }
    else if (d.a === 'loft') { if (this.claim) beasts?.lifted(d, seat); }
    else if (d.a === 'felt') { if (this.claim) beasts?.felled(d); }
    else if (d.a === 'dyrene') { if (seat === this.boss) beasts?.follow(d); }
    else if (d.a === 'tatt') { if (seat === this.boss) range.caught(this.game.monsters[d.i]); }
    else super.heard(d, seat, pal);
  }

  lead(delta) {
    super.lead(delta);
    if ((this.reminded -= delta) > 0) return;
    this.reminded = REMINDS;
    this.range.announce();
  }

  // Går en av dere gjennom den grønne portalen, kommer de andre etter.
  update(delta) {
    super.update(delta);
    const { game, range } = this;
    const { target } = game.trip ?? game.travelling ?? {};
    if (target?.onward && !target.follows && !this.told) { this.told = true; if (this.company) this.tell('videre', { g: target.ground }); }
    if (!this.next || game.trip || game.travelling || game.scare || game.light) return;
    if ((this.next.left -= delta) > 0) return;
    const { ground } = this.next;
    this.next = null;
    game.startTrip('kart', { ...range.onward, ground, follows: true, turn: 0 });
  }

  goes(pal, ground) {
    const { game } = this;
    if (this.next || game.travelling || !isGround(ground) || ground === this.ground) return;
    this.next = { ground, left: FOLLOWS };
    if (!game.trip) game.say(`${pal.name} found the portal!\nHere we go.`, FOLLOWS);
  }

  met(p, d, seat) {
    super.met(p, d, seat);
    if (d.g === this.range.onward.ground) this.goes(p, d.g);
  }

  // Den som gikk først, venter på de andre i stedet for å gå tilbake til dem.
  go(ground) { if (ground !== this.range.from || this.age > STAYS) super.go(ground); }

  tick(delta) { super.tick(delta); if (!this.range.bonks) this.range.match.guard(); }
}

export class Sandbox extends Duel {
  constructor(quest) {
    super(quest);
    const { game } = this;
    this.onward = this.bane.things.find((t) => t.onward);
    const { bonks, moon, apes, spam, opened, from, monsters = [] } = kept ?? {};
    this.bonks = bonks ?? pick('sandbox', 'rules') === 'bonks';
    this.moon = moon ?? pick('sandbox', 'gravity') === 'moon';
    this.apesWanted = apes ?? pick('sandbox', 'apes');
    this.spam = !game.together.room.open && (spam ?? pick('sandbox', 'ammo') === 'endless');
    this.wet = new Map();
    Object.assign(this, { opened, from, brings: monsters });
    this.fell = game.onFell; // monstrene du setter ut selv, gir ingen poeng
    game.onFell = () => {};
    this.toys = new Playground(this);
    this.beasts = new Beasts(this);
    this.gear = new Gear(this);
    this.games = new Games(this);
    // Arenaen har ikke tak, så der kan du sprette høyere enn i Gun Ape.
    const { bane } = this;
    if (this.ground.key === 'arena') for (const roof of ['headroomAt', 'roofOver']) { const own = bane[roof]; bane[roof] = (x, z, ...more) => (bane.lofts.at(x, z) ? own(x, z, ...more) : bane.groundAt(x, z) + OPEN); }
    if (bane.wilds) this.wilds = bane.wilds(this); // den store jungelen, se sandjungel.js
    if (kept) this.beasts.mood = kept.mood;
    kept = null;
    this.box = new ToyBox(this);
    this.doors = { panel: this.box, get open() { return this.panel.open; }, update() {}, dispose() {} }; // slik får panelet tastene og klikkene, se spill.js
    this.match.state = 'runde';
    this.fill();
  }

  get mode() { return 'sandbox'; }

  get theme() { return 'kokos'; }

  get most() { return APES; }

  get many() { return Math.max(this.apesWanted ?? pick('sandbox', 'apes'), along().length); }

  rules(how) { return new Endless(this, how); }

  link() { return new SandNet(this); }

  pick() {} // banen velges ved portalen

  stand() {}

  coach() {}

  async dress() {
    await super.dress();
    if (this.wilds && !this.gone) this.slings = this.game.slings = this.wilds.ropes();
    if (!this.apes) return;
    this.apes.shared = true; // apene kommer inn mens dere leker
    const think = this.apes.think.bind(this.apes);
    this.apes.think = (b, p, delta) => (b.pause > 0 ? null : this.games.wish(b)) ?? think(b, p, delta);
  }

  get playing() { return super.playing && !this.box?.open; }

  // Høyre hånd holder en leke, og da er våpenet borte så lenge.
  get handful() { return Boolean(this.toys?.held.R); }

  get play() { return this.toys; } // spillet ser etter det du har i hendene her, og da klatrer du ikke

  get law() { return this.spam ? SPAM : D; }

  // Pistolen legges bort mens lekeboksen er åpen. Den har like mange skudd når den er tilbake.
  arm() {
    const { blaster } = this.game;
    const rounds = this.me?.rounds;
    super.arm();
    if (rounds === undefined || !('spare' in blaster)) return;
    blaster.rounds = Math.min(blaster.rounds, rounds);
    blaster.spare = rounds - blaster.rounds;
  }

  // Full sekk. Det får du når du kommer, og hele tiden når ammoen er ubegrenset. Ellers tar den slutt, og da finner du mer på banen.
  fill() {
    const { me, game: { blaster } } = this;
    for (const [what, { most }] of Object.entries(D.carry)) if (what !== 'shield' && what !== 'gatling') me[what] = most;
    // Ubegrenset er også at du aldri må lade.
    if (this.spam && 'spare' in blaster && blaster.busy <= 0 && blaster.grip === null) blaster.rounds = ROUNDS;
    if ('spare' in blaster) blaster.spare = Math.max(blaster.spare, D.rounds.most - blaster.rounds);
    me.rounds = D.rounds.most;
    if (this.spam && me.gatling > 0) me.gatling = D.carry.gatling.most;
  }

  // --- Lekeboksen ---

  pressNext() {
    if (!this.box.waits) this.box.toggle();
    this.box.waits = false;
    this.opened = true;
    return true;
  }

  // En leke kommer ut ved siden av panelet, på høyre side.
  gives(kind) {
    const { game } = this;
    if (GEAR[kind]) { this.gear.place(kind); this.box.close(); return; }
    if (D.carry[kind]) { // noe å kaste. Det kommer rett i hånden
      this.me[kind] = D.carry[kind].most;
      this.arms.held = kind;
      this.box.close();
      return;
    }
    const way = game.forward.clone().setY(0).normalize();
    const { r } = sizeOf(kind);
    const at = game.head.clone().addScaledVector(way, 1.2 + 1.5 * r).addScaledVector(V(-way.z, 0, way.x), 0.95 + 0.6 * r);
    if (this.bane.wallsBetween(game.head.x, game.head.z, at.x, at.z) || !this.bane.isInside(at.x, at.z)) at.copy(game.head).addScaledVector(way, 0.6);
    this.toys.add(kind, at, way.multiplyScalar(between(0.5, 1.2)).setY(1.4));
    game.sound.from('gjennom', at.toArray(), { level: 0.4, rate: 1.6 });
  }

  // En evne fra lekeboksen. Den virker med en gang og er borte igjen når den er brukt.
  power(id) {
    const { game, net } = this;
    const { skills } = game;
    skills.clear();
    skills.earn(id);
    if (!SKILLS[id].passive) { skills.use(id); game.castPower(id); }
    this.box.close();
    game.say(`${SKILLS[id].name}!\n${SKILLS[id].about}`, 2.5);
    if (!net.leads) net.tell('evne', { e: id }, net.boss); // lederen styrer monstrene
  }

  // En av de andre brukte en evne som virker på monstrene.
  felt(id, pal) {
    for (const { monster: { hunter }, ready } of this.beasts.list) {
      if (!ready) continue;
      if (id === 'frys') hunter.stun = Math.max(hunter.stun, SKILLS.frys.time);
      if (id === 'brol' && gap(hunter, pal.at) < FEARS) hunter.fear = 7;
    }
    if (id === 'usynlig') pal.unseen = this.clock + SKILLS.usynlig.time;
  }

  tidy(tell = false) {
    this.toys.clear();
    this.beasts.clear();
    this.gear.clear();
    if (this.games.now && this.net.leads) this.games.end();
    this.game.sound.once('kast');
    if (tell) this.net.tell('rydd');
  }

  party(tell = false) {
    const { game, apes } = this;
    if (this.clock - (this.partied ?? -9) < 2.5) return;
    this.partied = this.clock;
    game.sound.once('jubel');
    game.shudder(0.6, 250);
    for (const f of this.fighters) if (!f.down) this.confetti(f.id === 'you' ? game.head.clone().addScaledVector(game.forward, 1.2) : f.chest);
    if (this.net.leads) for (const b of apes?.bots ?? []) if (!b.act) b.stop('beat', 3);
    for (const t of this.toys.toys) if (!t.holder && t.owner === this.toys.seat) this.toys.push(t, V(between(-2, 2), 6, between(-2, 2)), null);
    if (tell) this.net.tell('fest');
  }

  confetti(at) {
    this.game.sparks?.burst(30, 0, (d) => {
      d.at.copy(at);
      d.speed.set(between(-3, 3), between(1, 5), between(-3, 3));
    });
    for (let i = 0; i < 3; i++) this.puffs.puff(at.x, at.y, at.z, 0.2, 0.7, between(-1, 1), 0.5, between(-1, 1));
  }

  // Noen byttet noe i lekeboksen. Det gjelder for alle.
  set(more) {
    this.takes({ r: more.bonks, g: more.moon, h: more.mood, n: more.apes, s: more.spam, d: more.dark });
    this.announce();
  }

  announce() { this.net.tell('valg', { r: this.bonks, g: this.moon, h: this.beasts.mood, n: this.many, s: this.spam, ...(this.wilds && { d: this.wilds.dark }) }); }

  takes({ r, g, h, n, s, d }) {
    const { game } = this;
    if (game.together.room.open) { r = s = false; if (h === 'deadly') h = 'hungry'; } // blant fremmede er det bare lek
    const words = [];
    if (typeof r === 'boolean' && r !== this.bonks) { this.bonks = r; for (const p of this.match.players.values()) p.safe = 0; words.push(r ? 'Bonks on!' : 'Just play!'); }
    if (typeof g === 'boolean' && g !== this.moon) { this.moon = g; words.push(g ? 'Moon jumps!' : 'Back on Earth!'); }
    if (typeof s === 'boolean' && s !== this.spam) { this.spam = s; words.push(s ? 'Unlimited ammo!' : 'Ammo runs out!'); }
    if (typeof d === 'boolean' && this.wilds && d !== this.wilds.dark) { this.wilds.dark = d; words.push(d ? 'Good night!' : 'Good morning!'); }
    if (MOODS.includes(h) && h !== this.beasts.mood) { this.beasts.mood = h; words.push({ friendly: 'Monsters are friendly!', hungry: 'Monsters are hungry!', deadly: 'Monsters can kill you!' }[h]); }
    if (Number.isInteger(n) && n >= 0 && n <= APES) this.apesWanted = n;
    if (this.box?.open) this.box.draw(); // der står det alt, så Mango slipper å stille seg foran
    else if (words.length) game.say(words[0], 1.6);
  }

  // Et fritt sted omtrent så langt foran deg.
  spotAhead(far) {
    const { head, forward } = this.game;
    const way = Math.atan2(forward.x, forward.z);
    for (const d of [far, far * 0.75, far * 0.55]) for (const off of [0, 0.35, -0.35, 0.7, -0.7, 1.2, -1.2, 2, -2, 3.1]) {
      const p = { x: head.x + Math.sin(way + off) * d, z: head.z + Math.cos(way + off) * d };
      if (this.apes?.free(p.x, p.z) && !this.beasts.list.some((b) => gap(b.at, p) < 1.6) && !this.bane.wallsBetween(head.x, head.z, p.x, p.z)) return p;
    }
    return [...this.places].sort((a, b) => Math.abs(gap(a, head) - far) - Math.abs(gap(b, head) - far))[0];
  }

  // Et monster nådde deg. Et sultent gir en støkk og slipper deg igjen. Er de satt til DEADLY, dreper det deg, med den samme skremmen som i historien.
  caught(m) {
    const { game } = this;
    if (!m || game.scare) return true;
    if (this.beasts.deadly) {
      if (this.clock - (this.woke ?? -9) > 2.5 && !game.trip) {
        if (this.box.open) this.box.close();
        for (const side of ['L', 'R']) this.toys.release(side);
        game.startScare(m, m.kind.chains ? 'sagene' : undefined);
      }
      if (this.net.leads) this.beasts.rest(m, game.head);
      return true;
    }
    if (this.clock - (this.grabbed ?? -9) > 2) {
      this.grabbed = this.clock;
      game.shudder(1, 260);
      game.sound.once('stot');
      m.voice.once('hyl2', 0.6);
      game.say('Gotcha!', 1.4);
      this.sting.hit({ x: m.hunter.x, z: m.hunter.z });
    }
    if (this.net.leads) this.beasts.rest(m, game.head);
    return true;
  }

  // Skremmer finnes her bare når monstrene kan drepe deg.
  get deadly() { return this.beasts.deadly; }

  get endless() { return true; }

  // Du ble drept, og kommer inn igjen et sted langt fra monstrene.
  revives() {
    this.woke = this.clock;
    this.fill();
    const others = this.fighters.filter((f) => f.id !== 'you' && !f.down).map((f) => f.at);
    return this.entry(this.match.spawn(this.places, [...others, ...this.beasts.list.map((b) => b.at)], (a, e) => this.apes?.clear(a, e) ?? true));
  }

  restart() { this.beasts.again(); return true; }

  // --- Det som er annerledes enn i PvP ---

  pressSwing() {
    if (this.toys.click() || this.wilds?.click()) return true;
    return super.pressSwing();
  }

  pressFire() { return this.box.open || super.pressFire(); }

  // Er du et monster, bruker knappen evnen din. Da byttes våpnene med trykk på venstre stikke, eller B og hjulet på skjerm.
  pressUse() {
    if (this.box.open) return;
    if (this.game.cast.on) this.game.cast.act(); else super.pressUse();
  }

  pressSwap() {
    if (!this.game.cast.on || this.box.open) return false;
    this.arms?.step(1);
    return true;
  }

  // Det evnene dine kan treffe når du er et monster: monstrene dere har satt ut, og de andre når bonk er på.
  get preys() {
    const beasts = this.beasts.list.filter((b) => b.ready && b.monster.away <= 0).map((b) => {
      const { monster: m } = b;
      return {
        key: b, at: V(m.hunter.x, (m.root.position.y ?? 0) + 0.7 * m.kind.size, m.hunter.z),
        hit: (force) => { if (this.game.wound(m, 1, force, 0.8, () => false)) this.game.fell(m); },
        hold: (x, z) => { m.hunter.stun = Math.max(m.hunter.stun, 0.3); if (!this.bane.wallsBetween(m.hunter.x, m.hunter.z, x, z)) Object.assign(m.hunter, { x, z }); },
      };
    });
    const others = this.fighters.filter((f) => f.id !== 'you' && !f.down && !f.safe).map((f) => ({ key: f.id, at: f.chest, hit: (force) => this.land(f, 'you', 'hammer', this.game.head, 1.3 * force) }));
    return [...beasts, ...others];
  }

  armed(delta, hands, camera) {
    this.toys.carry(delta, hands, camera);
    super.armed(delta, hands, camera);
  }

  // Spytteren traff deg. Når monstrene kan drepe deg, tåler du én klyse, og den neste tar deg.
  spat(m) {
    const { game } = this;
    this.splats = this.clock - (this.splat ?? -99) < WASHES ? this.splats + 1 : 1;
    this.splat = this.clock;
    game.spark(game.head.clone().addScaledVector(game.forward, 0.4), 30);
    game.flat('spytt', 0.9);
    game.shudder(1, 250);
    this.sting.hit({ x: m.hunter.x, z: m.hunter.z });
    if (this.beasts.deadly && this.splats >= SPLATS) { this.splats = 0; this.caught(m); } else game.say('Yuck!', 1.2);
  }

  impact(bolt, from, wall) {
    if (bolt.spit && !bolt.mine && !bolt.back) {
      if (this.arms.parries(bolt)) return false;
      const { at } = bolt;
      if (this.playing && passes(from, at, this.game.head) < 0.35) {
        if (this.me.shield && this.game.kite.stops(from, at, passes, bolt.size)) this.game.shielded(at.clone());
        else if (!this.game.scare) this.spat(bolt.who);
        return true;
      }
      return wall || this.bane.lofts.between(from, at) || this.bane.wallsBetween(from.x, from.z, at.x, at.z) > 0 || this.boxed(at);
    }
    if (this.toys?.shot(bolt, from)) { this.game.spark(bolt.at, 10); return true; }
    // Svarer vi ingenting, ser spillet selv om kula traff et monster.
    return super.impact(bolt, from, wall) || (this.beasts?.list.length && (bolt.mine || bolt.back) ? undefined : false);
  }

  // --- Vannet ---

  // Noe treffer flaten her. hard går fra 0 til 1.
  splash(at, hard, push = null) {
    this.game.water.spray.burst(at.x, SURFACE, at.z, hard, push);
    if (this.clock - (this.splashed ?? -9) < 0.08) return;
    this.splashed = this.clock;
    this.game.sound?.from('plaskstor', [at.x, SURFACE, at.z], { level: 0.2 + 0.7 * hard, rate: 1.7 - 0.7 * hard, reach: 4 });
  }

  // Det som kastes ut i vannet, og de som går i det. Deg selv tar spillet seg av, se vann.js.
  splashes(delta) {
    if (!this.ground.wet) return;
    const { throws, toys, beasts, fighters } = this;
    const before = this.wet;
    this.wet = new Map();
    const meets = (key, at, speed, size) => {
      const under = at.y - size < SURFACE && this.sunk(at.x, at.z) > 0;
      this.wet.set(key, under);
      if (under && before.get(key) === false) this.splash(at, THREE.MathUtils.clamp(size + 0.07 * speed.length(), 0.12, 1), { x: speed.x * 0.3, z: speed.z * 0.3 });
    };
    for (const f of throws?.flying ?? []) meets(f, f.mesh.position, f.speed, 0.08);
    for (const t of toys.toys) meets(t, t.at, t.speed, t.r);
    if ((this.waded = (this.waded ?? 0) - delta) > 0) return;
    this.waded = WADES;
    const walking = [...fighters.filter((f) => f.id !== 'you' && !f.down).map((f) => [f.id, f.at, 0.12]), ...beasts.list.filter((b) => b.ready).map((b) => [b, b.monster.hunter, 0.2])];
    this.walked = new Map(walking.map(([key, at, hard]) => {
      const was = this.walked?.get(key);
      if (was && this.sunk(at.x, at.z) && gap(at, was) > 0.12) this.splash(at, hard, { x: 2 * (at.x - was.x), z: 2 * (at.z - was.z) });
      return [key, { x: at.x, z: at.z }];
    }));
  }

  blow(p, how, by, direct) {
    if (this.sunk(p.x, p.z) && p.y < 0.6) this.splash(p, 1);
    super.blow(p, how, by, direct);
    this.toys.blast(p, D.blast[how]);
    for (const { monster: m, ready } of [...this.beasts.list]) {
      const far = Math.hypot(m.hunter.x - p.x, m.hunter.z - p.z);
      if (ready && far < D.blast[how] + 0.4 && by === 'you' && this.game.wound(m, 1, D.harm[how] * 0.7, 0.8, () => false)) this.game.fell(m);
    }
  }

  // Går et monster eller en leke på minen? Se duellvaapen.js.
  treads(p, near) {
    return this.beasts.list.some((b) => b.ready && b.monster.away <= 0 && gap(b.monster.hunter, p) < near && Math.abs(b.monster.hunter.y - p.y) < 0.6)
      || this.toys.toys.some((t) => !t.holder && t.at.distanceTo(p) < near * 0.5 + t.r && t.speed.length() > 0.6);
  }

  // Monstrene i stanken hoster og løper sin vei.
  reeks(c) {
    if (!this.net.leads) return;
    for (const { monster: { hunter }, ready, fly } of this.beasts.list) if (ready && !fly && gap(hunter, c.at) < c.reach) { hunter.fear = Math.max(hunter.fear, 3.5); hunter.stun = 0; }
  }

  // Ingen skal bli skutt på når dere bare leker.
  look(delta) {
    super.look(delta);
    if (this.game.scare) this.fighters[0].down = true;
    if (this.bonks) return;
    this.match.guard?.();
    for (const f of this.fighters) if (!f.bot) f.safe = true;
    if (this.apes) this.apes.peace = true;
  }

  update(delta) {
    const { game, quest } = this;
    if (!quest.gates) quest.gates = this.doors;
    game.arms.pull = (this.moon ? MOON : 1) * [1, 0.45, 0.2][this.toys.aloft] * (this.wilds?.soft ?? 1); // ballongene i hendene gjør deg lett
    if (this.apes) this.apes.peace = !this.bonks;
    // Panelet skal ikke ha pistolen foran seg.
    this.unarmed = this.box.open;
    if (this.unarmed) game.blaster.owned = false;
    if (this.playing && (this.played = (this.played ?? 0) + delta) > FUN) play('sandkasse', game.head);
    // Tilbake etter et bonk har du alt igjen.
    this.me.endless = this.spam;
    if (this.spam || (this.fallen && this.me.down <= 0)) this.fill();
    this.fallen = this.me.down > 0;
    for (const id of game.skills.owned.keys()) if (!game.skills.active(id) && !game.skills.ready(id)) { game.skills.clear(); break; } // brukt opp. Den ligger i lekeboksen
    this.wilds?.update(delta);
    super.update(delta);
    const flying = (this.throws?.flying ?? []).filter((f) => !f.lamp); // minene ligger der de er lagt
    for (const f of flying.slice(0, Math.max(0, flying.length - FLYING))) f.left = 0;
    this.box.update(delta);
    this.teach(delta);
    this.toys.update(delta);
    this.beasts.update(delta);
    this.gear.update(delta);
    this.games.update(delta);
    this.splashes(delta);
    this.bring();
    this.hints(delta);
  }

  // Monstrene som var ute der du kom fra, dukker opp et stykke unna.
  bring() {
    if (!this.brings.length || this.clock < ARRIVES || this.game.trip || this.net.asking) return;
    const kinds = this.brings;
    this.brings = [];
    if (!this.net.leads) return;
    const near = (p) => Math.min(...this.fighters.filter((f) => !f.bot).map((f) => gap(f.at, p)));
    const spots = [...this.places].sort((a, b) => near(b) - near(a));
    kinds.forEach((kind, i) => this.beasts.rise(kind, { ...spots[i] }));
  }

  // Hvordan man åpner lekeboksen, til man har gjort det én gang.
  hints(delta) {
    if (this.opened || this.game.trip || (this.hint = (this.hint ?? 1.5) - delta) > 0) return;
    if ((this.hinted = (this.hinted ?? 0) + 1) > 3) return;
    this.hint = 14;
    this.game.say(this.game.inVR ? 'Press X: toy box!' : 'Press G: toy box!', 4);
  }

  // Gripestrålen vises første gang noe er kommet ut, og størrelsen første gang du holder en leke.
  teach(delta) {
    const { game, toys, beasts } = this;
    if (this.box.open || game.trip || game.scare || this.games.now) return;
    const held = toys.held.R ?? toys.held.L;
    if (held) taught.pulls = true;
    const next = held && !held.beast && !held.pulls && !taught.sizes ? 'sizes' : !taught.pulls && (toys.toys.length || beasts.list.length) ? 'pulls' : null;
    if (!next) { this.lesson = 0; return; }
    if ((this.lesson = (this.lesson ?? 0) + delta) < 1.2) return;
    taught[next] = true;
    if (next === 'pulls') game.say(game.inVR ? 'Point and squeeze:\npull things to you!' : `Look at it and press ${named('T')}:\npull things to you!`, 4);
    else game.say(game.inVR ? 'Use both hands:\nstretch it bigger!' : 'Scroll:\nmake it bigger or smaller!', 4);
  }

  reads() {}

  get lines() { return this.games?.lines ?? [this.game.inVR ? 'Press X' : `Press ${named('G')}`, 'Toy box']; }

  // Navnet på stedet når du kommer dit gjennom den grønne portalen.
  get hello() {
    const floor = floorOf(this.ground.id);
    if (!this.from) return 'Green portal:\nnext place!';
    return floor > 1 ? `Floor ${floor}` : this.ground.name;
  }

  get below() { const floor = floorOf(this.ground.id); return floor > 1 ? `Floor ${floor}` : 'Sandbox'; }

  get mood() {
    const near = this.beasts.hungry && this.beasts.list.some((b) => b.monster.hunter.state === 'jager');
    return { tension: near ? 0.5 : 0.15, hunted: near, heat: this.bonks ? 0.4 : 0.15 };
  }

  leave() {
    const { game, quest } = this;
    const { target } = game.travelling ?? {};
    kept = target?.onward ? { bonks: this.bonks, moon: this.moon, apes: this.apesWanted, spam: this.spam, mood: this.beasts.mood, opened: this.opened, from: this.ground.id, monsters: target.follows ? [] : this.beasts.list.map((b) => b.kind) } : null;
    this.toys.dispose();
    this.beasts.dispose();
    this.gear.dispose();
    this.games.dispose();
    this.box.dispose();
    this.wilds?.leave();
    if (quest.gates === this.doors) quest.gates = null;
    game.arms.pull = 1;
    game.onFell = this.fell;
    super.leave();
  }
}
