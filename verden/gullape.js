// Alle mot alle i fire minutter, og den med flest dunk vinner. Banen er betongrommene fra Martins eget kart, med kasser å gjemme seg bak.
// Midt i runden dukker gullkokosnøtten opp. Den som tar den, blir gullapen: et treff er nok, men alle ser hvor den er.
// Reglene er i duellregler.js, apene i duellanter.js, våpnene i duellvaapen.js, tingene i duellting.js, og tallene er DUEL i lett.js.
import * as THREE from 'three';
import { Bane, CELL, HEIGHT, SIZE, cellIndex, edgeIndex } from './bane.js';
import { Match } from './duellregler.js';
import { Duellists } from './duellanter.js';
import { GOLD, Gauge, Marks, Pickups, Sign, Sting, crates } from './duellting.js';
import { Arsenal, Throws } from './duellvaapen.js';
import { reach } from './kokos.js';
import { DUEL as D, DUEL_NAME } from './lett.js';
import { beat, giveBack, recordOf, setAside } from './moduser.js';
import { Furniture } from './moebler.js';
import { signing } from './navn.js';
import { Puffs, air, picture, setMood } from './ruinlys.js';
import { shared } from './flater.js';
import { sameJson } from './samme.js';
import { enter, leaderOf, openList } from './toppliste.js';
import { passes } from '../monstre/blaster.js';

const V = (...a) => new THREE.Vector3(...a);
const at = (x, y) => ({ x: (x + 0.5) * CELL, z: (y + 0.5) * CELL });
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const COLOUR = { pistol: '#fff3dc', stor: '#7fd8ff', nøtt: '#ffb35c', rakett: '#ff7a4a', dask: '#ff8fc4', sverd: '#7fe4ff', hammer: '#ff5a48', spyd: '#8ff0c8', granat: '#ffd23c', pil: '#ff9a3c', skjold: '#c8d8ff' };
// Det du ser når du finner noe, og når du dunker noen med det.
const FOUND = { nuts: 'COCONUTS', pines: 'PINEAPPLES', spears: 'SPEARS', bow: 'BOW!', bazooka: 'BAZOOKA!', sword: 'SWORD!', hammer: 'BAN HAMMER!', shield: 'SHIELD!' };
const GLOWS = { ammo: '#7fd8ff', nuts: '#ffb35c', bazooka: '#ff7a4a', bananas: '#ffe14a', pines: '#ffd23c', spears: '#8ff0c8', bow: '#ff9a3c', sword: '#7fe4ff', hammer: '#ff5a48', shield: '#c8d8ff' };
const SAYS = { pistol: 'BONK!', dask: 'SLAP!', sverd: 'SWISH!', hammer: 'WHAM!', spyd: 'POKE!', skjold: 'CLONK!', granat: 'FRUIT SALAD!' };

// --- Banen ---

// Rommene av betong i Martins kart, fra hjørnet øverst til høyre. Resten av kartet er ikke med.
const PART = { x: 15, bottom: 14, style: 3 };
const START = { x: 24, y: 2, turn: 2 };
const HOME = { x: 24, y: 0 };
// Vegger som er åpnet, så det alltid er mer enn én vei ut: [loddrett, x, y].
const OPENED = [[1, 24, 13], [1, 26, 3], [0, 16, 5]];
// Kassene, i meter. De lave kan man se og skyte over, de høye skjuler alt.
const LOW = { high: 0.52, wide: 1 };
const TALL = { high: 1.15, wide: 1.1 };
const BOXES = [
  [46, 14.6, 0.1, TALL], [47.15, 14.9, 0.5, LOW], [44.9, 15.2, -0.3, LOW], [41.6, 11.2, 0.3, LOW], [50.4, 10.8, 0.15, TALL], [42.2, 19.2, -0.2, TALL], [50.6, 19, 0.4, LOW],
  [37, 13, 0.2, LOW], [33.4, 17.6, 0.05, TALL], [36.4, 19.6, 0.6, LOW], [55.2, 14, -0.25, LOW], [57.4, 10.9, 0.1, TALL], [57, 18.6, 0.35, TALL], [60.8, 15.6, -0.1, LOW], [46.2, 8.8, 0.2, LOW], [55.4, 22.6, 0.15, LOW], [58.9, 25.2, -0.3, TALL], [42.6, 26.6, 0.1, LOW], [34.6, 9.2, 0.4, LOW], [53.6, 7, 0.2, LOW],
].map(([x, z, turn, size]) => ({ x, z, turn, deep: size.wide, ...size }));
const PICKUPS = [
  ['ammo', 18, 4], ['ammo', 28, 3], ['ammo', 24, 7], ['ammo', 21, 12], ['ammo', 28, 11], ['nuts', 16, 10], ['nuts', 22, 5], ['nuts', 26, 13], ['bananas', 17, 3], ['bananas', 25, 14], ['bananas', 30, 9],
  ['bazooka', 31, 7], ['sword', 20, 4], ['hammer', 29, 14], ['bow', 15, 8], ['spears', 27, 4], ['pines', 20, 13], ['pines', 24, 10], ['shield', 24, 1],
].map(([kind, x, y]) => ({ kind, ...at(x, y) }));
const PLACES = [[17, 4], [19, 5], [28, 4], [30, 8], [15, 9], [18, 10], [20, 13], [29, 14], [27, 12], [24, 5], [31, 6], [25, 10], [20, 9], [28, 9], [23, 13]].map((c) => at(...c));
// Her kommer apene inn: ute i kantene av banen, og aldri rett ved deg.
const DOORS = [[17, 4], [30, 8], [15, 9], [29, 14], [20, 13], [28, 4], [23, 13], [19, 5]].map((c) => at(...c));
const GOLDEN = [[23, 8], [21, 7], [26, 6], [24, 10], [19, 7]].map((c) => at(...c));

export async function map() {
  const all = Bane.from(await sameJson(new URL('./rom/martins-kart.json', import.meta.url)));
  const bane = new Bane();
  Object.assign(bane, { name: DUEL_NAME, key: 'duell' });
  const inside = (x, y) => x >= PART.x && y <= PART.bottom && all.floorAt(x, y) === PART.style;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (inside(x, y)) bane.floor[cellIndex(x, y)] = PART.style;
  for (let y = 0; y <= SIZE; y++) for (let x = 0; x <= SIZE; x++) {
    const here = inside(x, y);
    // Der resten av kartet begynte, er det vegg nå.
    for (const [walls, vertical, other] of [[bane.wallV, true, inside(x - 1, y)], [bane.wallH, false, inside(x, y - 1)]]) if (here !== other || (here && all.edge(vertical, x, y))) walls[edgeIndex(x, y)] = 1;
  }
  for (const [vertical, x, y] of OPENED) (vertical ? bane.wallV : bane.wallH)[edgeIndex(x, y)] = 0;
  const lamps = all.things.filter((t) => t.type === 'lampe' && inside(t.x, t.y)).map((t) => ({ ...t, mode: t.mode === 'odelagt' ? 'flimrer' : t.mode }));
  bane.things = [{ type: 'start', ...START }, { type: 'portal', ...HOME, turn: 0, colour: 'varm', to: 'martins-kart' }, ...lamps];
  // Litt mer farge enn i historien: varmt i midten, og blått og rødt ute i rommene, så du kjenner igjen hvor du er.
  for (const [x, y, colour] of [[21, 5, 'varm'], [24, 9, 'varm'], [22, 8, 'varm'], [18, 7, 'bla'], [16, 9, 'bla'], [17, 4, 'bla'], [30, 7, 'rod'], [28, 6, 'varm'], [28, 9, 'rod'], [28, 3, 'gronn'], [22, 13, 'lilla'], [29, 13, 'gronn'], [28, 11, 'varm'], [25, 13, 'lilla'], [24, 1, 'varm'], [24, 4, 'varm']]) {
    bane.things = bane.things.filter((t) => t.type !== 'lampe' || Math.abs(t.x - x) + Math.abs(t.y - y) > 1);
    bane.things.push({ type: 'lampe', x, y, colour, mode: '' });
  }
  bane.settings = { darkness: 0.1, fog: 0.08, fogColour: 'gra', music: '', surprises: 0, danger: 0 };
  bane.friendly = true; // ingen monstre og ingen skremmer her
  bane.furniture = new Furniture(BOXES);
  bane.solidAt = (x, y, z) => bane.furniture.touches(x, y, z);
  bane.chapter = (quest) => new Duel(quest);
  return bane;
}

// --- Runden ---

export class Duel {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, clock: 0, cheers: 0, out: 0, clicked: false, last: null, places: PLACES, around: { x: 52, z: 9.8 }, drift: V(0, 0, 0), was: null, prey: [], told: null });
    this.best = recordOf('duell').score ?? 0;
    openList('duell');
    setAside(quest);
    this.arm();
    setMood('by');
    air.uDim.value = 1;
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.match = new Match({ spots: PICKUPS, on: (what, data) => this.happens(what, data) });
    this.me = this.match.join('you', 'You');
    this.marks = new Marks(this.group);
    this.gauge = new Gauge(game, this.group);
    this.sting = new Sting(game, this.group);
    this.sign = new Sign(this.group);
    this.sign.put(V(49, 1.25, 8.6), V(49, 0.8, 5));
    this.puffs = new Puffs(shared.uNoise, 60, [0.7, 0.66, 0.6]);
    this.group.add(this.puffs.mesh);
    game.sound.prepare?.('eksplosjon', 'bazooka', 'kokos', 'kast', 'horn', 'jubel', 'ping', 'nokkel', 'metall', 'stot', 'bit', 'knapp', 'liv', 'alarm', 'gjennom', 'publikum-bra', 'publikum-gisp');
    this.dress().catch((error) => { console.error(error); });
    // Kulene spør her først om de har truffet noe, se impact i kampspill.js.
    this.impact = this.impact.bind(this);
  }

  // Bildet på kassene hentes, og lyset fra lampene regnes inn. Lyset kommer først etter at kapittelet er laget.
  async dress() {
    const planks = await picture('hus-gulv', { renderer: this.game.renderer, along: 4 });
    while (!this.game.figureLight && !this.gone) await new Promise((next) => setTimeout(next, 50));
    if (this.gone) return;
    const light = this.light = this.game.figureLight;
    this.group.add(crates(BOXES, light, planks));
    this.pickups = new Pickups(this.group, this.match.spots, light, planks);
    this.arms = new Arsenal(this, planks);
    this.throws = new Throws(this, this.arms.mats);
    this.apes = new Duellists(this, at(24, 4));
    this.game.cold = true;
  }

  get hello() { return ''; } // skiltet sier det

  // Pistolen i venstre hånd, med fullt magasin og litt i reserve.
  arm() {
    const { blaster } = this.game;
    blaster.owned = true;
    blaster.reset();
    if ('spare' in blaster) blaster.spare = D.rounds.start - blaster.rounds;
  }

  get playing() { return this.match.state === 'runde' && this.me.down <= 0 && !this.game.trip; }

  // --- Hvem som er hvor ---

  // Alle som er med, slik både apene og skuddene ser dem. En ekte spiller kan stå i den samme lista.
  look(delta) {
    const { game, match, me } = this;
    const { head } = game;
    if (this.was && delta > 0) this.drift.lerp(V(head.x - this.was.x, 0, head.z - this.was.z).divideScalar(delta).clampLength(0, 5), Math.min(1, delta * 6));
    this.was = { x: head.x, z: head.z };
    this.fighters = [{ id: 'you', at: { x: head.x, z: head.z }, low: head.y - 0.7, top: head.y + 0.1, chest: V(head.x, head.y - 0.22, head.z), speed: this.drift, down: me.down > 0 || Boolean(game.trip), safe: me.safe > 0, gold: match.isGold('you') }];
    for (const b of this.apes?.bots ?? []) {
      const p = match.get(b.name);
      if (!p) continue;
      b.pushed ??= V(0, 0, 0);
      if (b.spot && delta > 0) b.pushed.lerp(V(b.x - b.spot.x, 0, b.z - b.spot.z).divideScalar(delta).clampLength(0, 5), Math.min(1, delta * 6));
      b.spot = { x: b.x, z: b.z };
      this.fighters.push({ id: b.name, bot: b, at: b.spot, low: b.chimp.ground, top: b.chimp.ground + b.tall, chest: b.chest, speed: b.pushed, down: p.down > 0, safe: p.safe > 0, gold: match.isGold(b.name) });
    }
    // Det siktet ditt kan finne.
    this.prey = this.fighters.filter((f) => f.id !== 'you' && !f.down).map((f) => ({ position: f.chest, radius: 0.27 * f.bot.size }));
    game.targets = this.match.state === 'runde' ? this.prey : this.sign.open ? [{ position: this.sign.root.position, radius: 0.6 }] : [];
  }

  find(id) { return this.fighters.find((f) => f.id === id); }

  // Gikk noe fra from til to gjennom kroppen til denne?
  touches(f, from, to, room = 0) {
    const y = THREE.MathUtils.clamp((from.y + to.y) / 2, f.low + 0.1, f.top - 0.08);
    return passes(from, to, V(f.at.x, y, f.at.z)) < 0.27 + room;
  }

  // Stopper en vegg eller en kasse det?
  wall(from, to) { return this.bane.wallsBetween(from.x, from.z, to.x, to.z) > 0 || this.bane.furniture.touches(to.x, to.y, to.z, 0.02); }

  // --- Skuddene ---

  pressFire() {
    const { match, game } = this;
    if (match.state !== 'runde') return Boolean(game.trip);
    if (!this.playing) return true;
    if (this.arms?.shown === 'arrows') return false; // buen har den samme knappen
    if (this.me.rounds > 0) return game.blaster.busy > 0 && game.blaster.empty; // midt i en lading skjer det ingenting
    // Helt tomt. Ammoen på banen lyser sterkere til du har funnet noe, og du kan alltids daske.
    game.flat('klikk', 0.5);
    if (this.clock - (this.nagged ?? -9) > 5) { this.nagged = this.clock; game.say('Find ammo!', 1.6); }
    return true;
  }

  // Et dask med hånden når du er helt nær. I brillene må du slå, og på skjermen er det venstre klikk uten noe i hånden.
  slap(delta, hands) {
    const { game } = this;
    this.palm = Math.max(0, (this.palm ?? 0) - delta);
    const blows = [];
    const { full } = this;
    for (const side of ['L', 'R']) {
      const h = game.inVR && !(side === 'R' ? full : this.me.shield) ? hands[side] : null; // det du holder, slår på sin egen måte
      const before = this.fists?.[side];
      // Farten måles mot kroppen din, så det ikke er et slag å gå fort.
      const now = h ? h.position.clone().sub(game.head) : null;
      if (now && before && delta > 0 && now.distanceTo(before) / delta > 2.2) blows.push(h.position);
      (this.fists ??= {})[side] = now;
    }
    if (!game.inVR && this.clicked && !full) blows.push(game.head.clone().addScaledVector(game.forward, 0.8).setY(game.head.y - 0.5));
    if (this.palm > 0 || !blows.length || !this.playing) return;
    const f = this.fighters.find((o) => o.bot && !o.down && blows.some((p) => p.y > o.low - 0.15 && p.y < o.top + 0.2 && Math.hypot(p.x - o.at.x, p.z - o.at.z) < (game.inVR ? 0.42 : 0.8)));
    if (!f) return;
    this.palm = 0.45;
    game.sound.from('stot', f.chest.toArray(), { level: 1.1, rate: 1.5, reach: 6 });
    game.shudder(1, 90);
    this.land(f, 'you', 'dask', game.head);
  }

  // Er høyre hånd opptatt av noe du ikke kan daske med?
  get full() { return ['sword', 'hammer', 'arrows', 'rockets'].includes(this.arms?.shown); }

  // Står det noen så nær at et klikk er et dask?
  close() { const { head, forward } = this.game; return !this.game.inVR && !this.full && this.fighters.some((f) => f.bot && !f.down && gap(f.at, { x: head.x + 0.7 * forward.x, z: head.z + 0.7 * forward.z }) < 0.7); }

  // Sverdet og skjoldet svinges av spillet selv.
  pressSwing() {
    const { game, arms, me } = this;
    if (this.playing && (arms?.shown === 'sword' || (me.shield && game.keys.has('KeyX')))) return false;
    this.clicked = true;
    return true;
  }

  // A tar det neste du bærer, og X det forrige.
  pressUse() { this.arms?.step(1); }

  pressNext() { this.arms?.step(-1); return true; }

  sheathe() { this.arms?.sheathe(); }

  // Kalles når hendene er på plass.
  armed(delta, hands, camera) {
    if (!this.arms) return;
    this.slap(delta, hands);
    this.arms.update(delta, hands, camera, this.clicked && !this.close());
    this.clicked = false;
  }

  // Et skudd fra en av apene.
  shot(b, from, way, how) {
    const { game } = this;
    if (how === 'rakett') { this.arms.rockets.send(from, way, b.name); return; }
    const { blaster } = game;
    blaster.send(from, way, false, D.bolt, 0.15, 0, { who: b });
    const bolt = blaster.bolts.findLast((o) => o.live && o.who === b && o.gone === 0);
    const { r, g, b: blue } = new THREE.Color(this.match.isGold(b.name) ? '#ffc23a' : b.tone);
    bolt?.mesh.material.uniforms.uColour.value.set(r, g, blue);
    const near = game.hitVoice(from);
    near?.once('plasma', 0.55, undefined, 0.8 + 0.5 / b.size - 0.2);
  }

  lobbed(b, from, to, kind) {
    const far = from.distanceTo(to);
    this.throws.send(from, reach(from, to, Math.max(kind === 'spears' ? 0.2 : 0.45, far / (kind === 'spears' ? 15 : 9))), b.name, kind);
  }

  // En av apene slår. Skjoldet stopper det, og et sverd på tvers gjør det også.
  whack(b, f, how) {
    const { game, arms } = this;
    game.sound.from('stot', f.chest.toArray(), { level: 1.1, rate: how === 'hammer' ? 0.7 : 1.3, reach: 6 });
    if (f.id === 'you') {
      if (this.blocks(f, b.chest, f.chest, how === 'hammer' ? 2 : 1)) return;
      if (arms.shown === 'sword' && game.guard.meets({ root: { position: b.chest } }, game.sword, game.head, game.forward)) {
        game.glint(game.sword.end, 24);
        game.flat('etenn', 0.6, 1.3);
        game.shudder(1, 120, 'R');
        b.stop('flinch', 0.9, { from: game.head.clone() });
        return;
      }
    }
    this.land(f, b.name, how, b.chest);
  }

  // Er skjoldet ditt i veien for det som kommer?
  blocks(f, from, to, much = 1) {
    const { kite, head } = this.game;
    if (f.id !== 'you' || !this.me.shield || !(kite.stops(from, to, passes, 0.12) || kite.meets(from, head))) return false;
    this.game.shielded(kite.middle.clone(), much);
    return true;
  }

  // Kulene spør om de har truffet noe. Svarer ja når de skal stoppe.
  impact(bolt, from, wall) {
    const to = bolt.at;
    const by = bolt.mine || bolt.back ? 'you' : bolt.who?.name;
    if (this.match.state !== 'runde') {
      const { sign } = this;
      if (!bolt.mine || !sign.open || to.y > sign.root.position.y + 0.85 || passes(from, to, V(sign.root.position.x, to.y, sign.root.position.z)) > 0.9) return this.boxed(to);
      this.ring();
      return true;
    }
    if (this.arms.parries(bolt)) return false;
    if (by !== 'you' && this.playing && this.me.shield && this.game.kite.stops(from, to, passes, bolt.size)) { this.game.shielded(to.clone()); return true; }
    for (const f of this.fighters) {
      if (f.id === by || f.down || !this.touches(f, from, to, bolt.size * 0.6)) continue;
      if (wall && this.bane.wallsBetween(from.x, from.z, f.at.x, f.at.z)) continue; // den står på den andre siden
      if (f.safe) { this.game.spark(to, 8); return true; }
      if (bolt.heavy) { this.blow(to.clone(), 'stor', by, f); return true; }
      this.land(f, by, 'pistol', from);
      return true;
    }
    if (!wall && !this.boxed(to)) return false;
    if (bolt.heavy) this.blow(from.clone(), 'stor', by);
    return true;
  }

  boxed(to) { return this.bane.furniture.touches(to.x, to.y, to.z, 0); }

  // Noen fikk noe på seg. from er der det kom fra.
  land(f, by, how, from, much) {
    const shooter = this.find(by);
    const far = shooter ? gap(shooter.at, f.at) : 0;
    this.hitFrom = shooter && shooter !== f ? shooter.at : from;
    const inn = this.match.hurt(f.id, by, how, { far, ...(much !== undefined && { much }) });
    if (inn) this.game.spark(f.chest, how === 'pistol' ? 12 : 24);
    return inn;
  }

  // Et smell. Det tar alle rundt, også den som gjorde det, men ikke gjennom vegger.
  blow(p, how, by, direct = null) {
    const { game } = this;
    const wide = D.blast[how];
    const big = how !== 'stor';
    const huge = ['rakett', 'granat', 'pil'].includes(how);
    if (big) {
      this.arms.rockets.blasts.burst(p, huge ? 2.6 : 1.8, false);
      for (let i = 0; i < 7; i++) this.puffs.puff(p.x, p.y, p.z, wide * 0.4, 1.2, Math.cos(i * 0.9) * wide, 0.7, Math.sin(i * 0.9) * wide);
      game.sound.from('eksplosjon', p.toArray(), { level: huge ? 2.2 : 1.5, rate: huge ? 0.95 : 1.35, reach: 9 });
      game.shudder(Math.max(0.15, 1 - p.distanceTo(game.head) / 12), huge ? 260 : 160);
    } else game.sound.from('eksplosjon', p.toArray(), { level: 0.7, rate: 1.8, reach: 7 });
    for (const f of [...this.fighters]) {
      if (f.down || f.safe) continue;
      const far = f === direct ? 0 : f.chest.distanceTo(p);
      if (far > wide || (f !== direct && this.bane.wallsBetween(p.x, p.z, f.at.x, f.at.z))) continue;
      this.land(f, by, how, p, D.harm[how] * (1 - 0.55 * far / wide));
    }
  }

  // --- Det som skjer ---

  ring() {
    const { sign, game, match } = this;
    if (match.state === 'teller' || !this.apes || signing()) return;
    sign.hit = 1;
    game.sound.from('metall', sign.position.toArray(), { level: 1.2, rate: 0.7, reach: 9 });
    sign.want = 0;
    this.arm();
    this.apes.ease = 1;
    match.start();
    this.last = null;
  }

  happens(what, d) { this[{ tell: 'counts', kjør: 'goes', igjen: 'remains', tikk: 'ticks', treff: 'hit', dunk: 'bonk', tilbake: 'back', tok: 'took', ligger: 'lies', gullnøtt: 'appears', gullape: 'crowned', gulltapt: 'dropped', gulltatt: 'faded', slutt: 'ends' }[what]]?.(d); }

  counts({ n }) { this.game.sound.once('ping'); this.game.say(String(n), 0.9); }

  goes() {
    const { game, match, apes } = this;
    game.sound.once('horn');
    game.shudder(0.6, 120);
    game.say('Go!', 1);
    // Apene er spredt rundt på banen fra begynnelsen.
    for (const b of apes.bots) {
      if (!match.get(b.name)) match.join(b.name);
      apes.enter(b, this.door());
    }
  }

  remains({ seconds }) { this.game.say(seconds === 60 ? '1 minute!' : '10 seconds!', 1.6); }

  ticks() { this.game.sound.once('ping'); }

  hit({ who, by, how }) {
    const { game } = this;
    if (who === this.me) {
      this.sting.hit(this.hitFrom);
      game.shudder(0.9, 140);
      game.sound.once('sjimp-klynk2');
      return;
    }
    const b = this.find(who.id)?.bot;
    if (b) this.apes.hurt(b, this.hitFrom, by?.id);
    if (by !== this.me) return;
    // Et kort knepp hver gang du treffer, høyere jo mindre den har igjen.
    game.flat('klikk', 0.5, 1.2 + 0.25 * (D.health - who.health));
    game.shudder(0.4, 40);
  }

  bonk({ who, by, how, said, golden }) {
    const { game, me } = this;
    const f = this.find(who.id);
    if (f?.bot) this.apes.knock(f.bot, this.hitFrom, how);
    if (by && by !== me && by.id !== who.id) { const b = this.find(by.id)?.bot; if (b) b.load = Math.max(b.load, 0.8); }
    if (who === me) {
      this.sting.hit(this.hitFrom);
      this.out = 1.3;
      game.shudder(1, 420);
      game.sound.once('sjimp-skrik');
      game.sound.once('stot');
      game.spark(game.head.clone().addScaledVector(game.forward, 0.7), 30);
      game.say(by ? `${by.name} bonked you!` : 'You bonked yourself!', 2.4);
      return;
    }
    if (by !== me) return;
    const words = said.includes('gull') ? `GOLDEN BONK +${D.gold.prize}` : said.includes('tre') ? 'TRIPLE BONK!' : said.includes('to') ? 'DOUBLE BONK!' : said.includes('hevn') ? 'REVENGE!' : said.includes('fem') ? 'ON FIRE!' : said.includes('første') ? 'FIRST BONK!' : SAYS[how] ?? 'KABONK!';
    const loud = said.length > 0;
    this.marks.show(f.chest, words, golden ? GOLD : loud ? '#ff9a4a' : COLOUR[how], game.head, { big: loud ? 1.35 : 1, long: loud ? 1.6 : 1.1 });
    game.sound.once('ping');
    game.sound.from('stot', f.chest.toArray(), { level: 1, reach: 8 });
    if (loud) game.sound.once('publikum-bra');
    game.shudder(0.9, 110);
  }

  back({ who }) {
    if (who === this.me) { this.arm(); return; }
    const b = this.apes.bots.find((o) => o.name === who.id);
    if (!b) return;
    this.apes.enter(b, this.door());
    b.cry('sjimp-rop', 1); // du hører hvor den kommer fra
  }

  // Inngangen til den neste apen: et stykke å gå fra deg, utenfor synet ditt, og ikke den samme som sist.
  door() {
    const { apes, game } = this;
    const steps = apes.steps(game.head);
    const worth = (p) => {
      const n = steps[cellIndex(Math.floor(p.x / CELL), Math.floor(p.z / CELL))];
      const near = Math.min(...apes.bots.filter((b) => !b.away).map((b) => gap(b, p)), 9);
      return Math.min(n < 0 ? 0 : n, D.fair.far) * 3 - (apes.clear(p, game.head) ? 12 : 0) - 4 * (p.used ?? 0) + 0.4 * near + 2 * Math.random();
    };
    const best = DOORS.map((p) => [worth(p), p]).sort((a, b) => b[0] - a[0])[0][1];
    for (const p of DOORS) p.used = p === best ? 2 : Math.max(0, (p.used ?? 0) - 1);
    return best;
  }

  took({ who, spot, what, fresh }) {
    const { game } = this;
    const where = V(spot.x, 0.6, spot.z);
    if (who !== this.me) { game.sound.from('bit', where.toArray(), { level: 0.5, reach: 4 }); return; }
    const { kind } = spot;
    game.sound.once(kind === 'bananas' ? 'liv' : 'bit');
    game.shudder(0.5, 60);
    if (kind === 'ammo') { if (game.refill) game.refill(D.rounds.box); else game.blaster.reset(); }
    if (kind === 'shield') game.gainShield(); else if (what) this.arms.got(what, fresh);
    const words = { ammo: `+${D.rounds.box} AMMO`, bananas: 'YUM!' }[kind] ?? (/!$/.test(FOUND[kind]) ? FOUND[kind] : `+${D.carry[what].pile} ${FOUND[kind]}`);
    this.marks.show(where, words, GLOWS[kind], game.head, { big: 0.9 });
    this.teach(kind);
  }

  // Hvordan man bruker det, første gangen.
  teach(kind) {
    this.taught ??= new Set();
    const { inVR } = this.game;
    // Har du nettopp fått noe å velge mellom, er det viktigst å vite hvordan du bytter.
    if (this.arms.list.length > 2 && !this.told) { this.told = true; this.later = { left: 3.2, words: inVR ? 'A: switch weapon' : 'Wheel: switch weapon' }; }
    const toss = inVR ? 'Hold right trigger,\nthrow, let go!' : 'Left click to throw!';
    const words = { nuts: toss, pines: `Pineapple bomb!\nThrow it and run!`, spears: toss, bazooka: inVR ? 'Right trigger!' : 'Left click!', sword: inVR ? 'Swing it hard!' : 'Left click!', hammer: inVR ? 'Swing it hard!' : 'Left click!', bow: inVR ? 'Grab the string:\nright trigger. Let go!' : 'Hold right click.\nLet go to shoot!' }[kind];
    if (!words || this.taught.has(kind)) return;
    this.taught.add(kind);
    this.game.say(words, 3);
  }

  lies({ spot }) { this.game.sound.from('ping', [spot.x, 0.5, spot.z], { level: 0.35, rate: 1.4, reach: 4 }); }

  appears({ gold }) {
    const far = (s) => Math.min(...this.fighters.filter((f) => !f.down).map((f) => gap(f.at, s)));
    gold.spot = GOLDEN.map((s) => [far(s) + 2 * Math.random(), s]).sort((a, b) => b[0] - a[0])[0][1];
    this.game.sound.once('alarm');
    this.game.say('The golden coconut!\nFind the glow.', 3);
  }

  crowned({ who }) {
    const { game } = this;
    game.sound.once('nokkel');
    if (who === this.me) {
      game.sound.once('jubel');
      game.shudder(1, 400);
      game.say(`You are the\nCOCONUT KING!`, 3);
      return;
    }
    const b = this.find(who.id)?.bot;
    if (b) { b.stop('beat', 0.8); this.apes.flash(b, 2.4); }
    game.say(`${who.name} is the\nCOCONUT KING!`, 2.6);
  }

  // Gullnøtten ligger der gullapen falt.
  dropped({ gold }) {
    const f = this.find(gold.at);
    gold.spot = f ? { x: f.at.x, z: f.at.z } : GOLDEN[0];
    this.game.sound.from('nokkel', [gold.spot.x, 0.5, gold.spot.z], { level: 1, rate: 0.8, reach: 12 });
  }

  faded({ who }) {
    if (who === this.me) this.game.say('The gold wore off.', 2);
    this.game.sound.once('publikum-gisp');
  }

  get goldAt() {
    const { gold } = this.match;
    if (!gold) return null;
    if (gold.owner) { const f = this.find(gold.owner); return f ? V(f.at.x, f.top + 0.15, f.at.z) : null; }
    return gold.spot ? V(gold.spot.x, 0.62, gold.spot.z) : null;
  }

  ends({ table, awards }) {
    const { game, me } = this;
    this.cheers = 5;
    this.out = 0;
    const record = beat('duell', { score: me.score });
    enter('duell', { score: me.score, bonked: me.bonked, bonks: me.bonks });
    this.best = Math.max(this.best, me.score);
    this.last = { table, awards, record };
    game.sound.once('horn');
    if (table[0] === me || record) game.sound.once('jubel');
    game.say(table[0] === me ? 'You win!' : `${table[0].name} wins!`, 3);
    // Skiltet kommer til deg.
    const { head, forward } = game;
    const way = Math.atan2(forward.x, forward.z);
    let best = null;
    for (const off of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, 3.1]) for (const far of [2.6, 2]) {
      const p = { x: head.x + Math.sin(way + off) * far, z: head.z + Math.cos(way + off) * far };
      const side = [Math.cos(way + off) * 1.1, -Math.sin(way + off) * 1.1];
      if (!best && [-1, 0, 1].every((s) => this.apes.free(p.x + s * side[0], p.z + s * side[1]) && !this.bane.wallsBetween(head.x, head.z, p.x + s * side[0], p.z + s * side[1]))) best = p;
    }
    best ??= at(24, 4);
    this.sign.put(V(best.x, 1.2, best.z), head);
    this.sign.want = 1;
    this.around = { x: (head.x + best.x) / 2, z: (head.z + best.z) / 2 };
    for (const b of this.apes.bots) if (b.act?.name === 'bonked' || b.away) this.apes.enter(b, this.apes.free(this.around.x, this.around.z) ? { ...this.apes.near(this.around) } : PLACES[0]);
    if (me.down > 0) { me.down = 0; }
    this.arm();
  }

  // --- Hvert bilde ---

  update(delta) {
    const { game, match, me } = this;
    const { blaster, head } = game;
    this.clock += delta;
    if (!blaster.owned) this.arm(); // oppdraget rydder våpnene når banen åpnes
    air.uTime.value += delta;
    this.look(delta);
    // Pistolen har sitt eget magasin. Reglene får bare vite hvor mye som er igjen til sammen.
    if (match.isGold('you') && blaster.rounds !== undefined) blaster.rounds = Math.max(blaster.rounds, 8);
    if (match.state !== 'runde' && blaster.rounds !== undefined && blaster.spare < 8) blaster.spare = 8;
    if (blaster.rounds !== undefined) { const have = blaster.rounds + blaster.spare; if (have < me.rounds) me.fired += me.rounds - have; me.rounds = have; }
    this.waits(delta);
    match.update(game.trip && match.state === 'teller' ? 0 : delta);
    this.look(0);
    if (this.playing) this.gather();
    for (const b of this.apes?.bots ?? []) {
      if (match.state !== 'runde' || !match.up(b.name)) continue;
      for (const s of match.spots) if (s.away <= 0 && gap(s, b) < 0.75 && this.apes.uses(s)) match.take(b.name, s);
      if (match.gold && !match.gold.owner && match.gold.spot && gap(match.gold.spot, b) < 0.75) match.takeGold(b.name);
    }
    // Ligger du godt an, sikter de litt bedre på deg. Ligger du bak, bommer de mer.
    if (this.apes) {
      const first = Math.max(0, ...match.table.filter((p) => p !== me).map((p) => p.score));
      this.apes.ease = THREE.MathUtils.clamp(1 + 0.1 * (first - me.score), 0.8, 1.9);
      this.apes.update(delta);
      this.throws.update(game.trip || (signing() && !game.inVR) ? 0 : delta);
      this.arms.rockets.fly(delta);
      const glow = this.goldAt;
      this.pickups.update(delta, match.state === 'runde', glow && !match.isGold('you') ? { at: glow, held: Boolean(match.gold.owner) } : null, head, me);
    }
    this.shine(delta);
    this.marks.update(delta);
    this.sting.update(delta);
    if (this.later && (this.later.left -= delta) < 0) { game.say(this.later.words, 3); this.later = null; }
    this.gauge.update(match.state === 'runde' && me.down <= 0, me, match.isGold('you'), this.arms?.list ?? [], this.arms?.held);
    this.cheers = Math.max(0, this.cheers - delta);
    this.board();
    this.sign.update(delta);
  }

  // Du går bort til det, og så har du det. I brillene kan du også strekke ut en hånd.
  gather() {
    const { game, match } = this;
    const hands = game.inVR ? Object.values(game.hands()).map((h) => h.position) : [];
    const near = (s) => gap(s, game.head) < 0.8 || hands.some((h) => gap(s, h) < 0.4);
    for (const s of match.spots) if (s.away <= 0 && near(s)) match.take('you', s);
    if (match.gold && !match.gold.owner && match.gold.spot && near(match.gold.spot)) match.takeGold('you');
  }

  // Du er dunket. Etter et øyeblikk blir det mørkt, og du kommer inn igjen et annet sted.
  waits(delta) {
    const { game, match } = this;
    if (this.out <= 0) return;
    this.out -= delta;
    if (this.out > 0 || game.trip || match.state !== 'runde') return;
    const place = match.spawn(PLACES, this.fighters.filter((f) => f.id !== 'you' && !f.down).map((f) => f.at), (a, e) => this.apes.clear(a, e));
    const [x, y] = [Math.floor(place.x / CELL), Math.floor(place.z / CELL)];
    // Du ser mot midten av banen: 0 er mot mindre z, 1 mot større x, 2 mot større z og 3 mot mindre x.
    const [dx, dz] = [46 - place.x, 15 - place.z];
    const turn = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0;
    game.fallSpeed = 0;
    game.trip = { kind: 'portal', target: { x, y, turn }, time: 0, moved: false, speed: 0, plain: true };
  }

  // Armene dine er av gull så lenge du er gullapen.
  shine() {
    const aura = this.game.me?.figure.uniforms.uAura?.value;
    if (!aura) return;
    const on = this.match.isGold('you');
    if (on) { const much = 0.4 + 0.1 * Math.sin(this.clock * 7); aura.set(much, 0.6 * much, 0.04 * much); } else if (this.shone) aura.set(0, 0, 0);
    this.shone = on;
  }

  board() {
    const { sign, last, match, game } = this;
    if (!sign.want) return;
    const again = this.cheers <= 0 && !signing();
    const leader = leaderOf('duell');
    const seen = last ? `r${again}` : `w${game.inVR}${leader?.who}${leader?.text}${this.best}`;
    if (seen === sign.seen) return;
    sign.seen = seen;
    if (last) sign.result(last.table, last.awards, this.me, last.record, again); else sign.welcome(this.best, leader, game.inVR);
  }

  // --- Det resten av spillet spør om ---

  // Samleboka ser etter hva du har brukt.
  get nuts() { return this.throws; }

  get gun() { return this.arms?.rockets; }

  get lines() {
    const { match, me } = this;
    if (match.state !== 'runde') return ['Shoot', 'the sign'];
    const place = match.table.indexOf(me) + 1;
    return [`${['1st', '2nd', '3rd', '4th', '5th'][place - 1]}  ${me.score}`, `${Math.floor(match.time / 60)}:${String(Math.floor(match.time % 60)).padStart(2, '0')}`];
  }

  get below() { return this.match.isGold('you') ? 'Coconut king!' : this.best ? `Best ${this.best}` : 'Bonks'; }

  get mood() {
    const { match } = this;
    const on = match.state === 'runde';
    const part = 1 - match.time / D.time;
    return { tension: on ? 0.55 + 0.35 * part : 0.15, hunted: on && (match.time < 30 || Boolean(match.gold?.owner)), heat: on ? Math.min(1, 0.35 + 0.45 * part + (match.gold?.owner ? 0.3 : 0)) : 0.1 };
  }

  lose() { return false; }

  reset() {}

  leave() {
    const { game } = this;
    this.gone = true;
    this.throws?.dispose();
    this.arms?.dispose();
    this.apes?.dispose();
    this.pickups?.dispose();
    this.marks.dispose();
    this.gauge.dispose();
    this.sign.dispose();
    game.targets = [];
    if (this.shone) game.me?.figure.uniforms.uAura.value.set(0, 0, 0);
    giveBack(this.quest);
  }
}
