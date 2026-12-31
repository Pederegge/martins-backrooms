// Alle mot alle i fire minutter, og den med flest dunk vinner. Banene er klipt ut av dem i historien, og du velger på tavla ved siden av skiltet.
// Midt i runden dukker gullkokosnøtten opp. Den som tar den, blir gullapen: et treff er nok, men alle ser hvor den er.
// Banene er i duellbaner.js, reglene i duellregler.js, apene i duellanter.js, våpnene i duellvaapen.js, tingene i duellting.js, og tallene er DUEL i lett.js.
import { NAMES, along } from './flokk.js';
import * as THREE from 'three';
import { named } from './handkontroll.js';
import { CELL } from './bane.js';
import { build, choose, chosen, fresh, keysOf, nameOf, plan } from './duellbaner.js';
import { DuelNet } from './duellnett.js';
import { hangUp, decksOf } from './duelltau.js';
import { Gallery } from './figurvegg.js';
import { Bubbles } from './duellboble.js';
import { GIVES, Match, strike } from './duellregler.js';
import { Duellists } from './duellanter.js';
import { BombSite, Flags, campsOf, inCamp, midway } from './duellag.js';
import { SIDES } from './lagfarger.js';
import { Beam, Board, GOLD, Gauge, Marks, Pickups, Sign, Sting, crates, decking } from './duellting.js';
import { Arsenal, Throws } from './duellvaapen.js';
import { reach } from './kokos.js';
import { DUEL, DUEL_BUBBLE, DUEL_NAME } from './lett.js';
import { beat, giveBack, recordOf, setAside } from './moduser.js';
import { Puffs, air, picture, setMood } from './ruinlys.js';
import { shared } from './flater.js';
import { chosen as current } from './figurer.js';
import { LEAF } from './tavlestil.js';
import { Standing } from './stilling.js';
import { enter, leaderOf, openList } from './toppliste.js';
import { pick as chosenOf } from './valg.js';
import { passes } from '../monstre/blaster.js';

const V = (...a) => new THREE.Vector3(...a);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const WAITS = 10;   // så lenge dere venter på hverandre når den første er klar, i sekunder
const AWAY = 1;     // og så mye lenger det telles ned når alle flyttes til hver sin plass
const level = (a, y) => Math.abs((a.y ?? y) - y) < 1.1; // er dette på det samme nivået?
const BULLET = 21; // farten på kulene dine, som i blaster.js
const COLOUR = { rør: '#ff9a6a', pistol: '#fff3dc', stor: '#7fd8ff', nøtt: '#ffb35c', rakett: '#ff7a4a', dask: '#ff8fc4', sverd: '#7fe4ff', hammer: '#ff5a48', spyd: '#8ff0c8', granat: '#ffd23c', pil: '#ff9a3c', skjold: '#c8d8ff', gatling: '#ffc24a', mine: '#ff6a3a', gass: '#b6e84a' };
// Det du ser når du finner noe, og når du dunker noen med det.
const FOUND = { pipe: 'IRON PIPE!', nuts: 'COCONUTS', pines: 'PINEAPPLES', spears: 'SPEARS', bow: 'BOW!', bazooka: 'BAZOOKA!', sword: 'SWORD!', hammer: 'BAN HAMMER!', shield: 'SHIELD!', gatling: 'NUT GATLING!', mines: 'COCO MINES', gas: 'STINK FRUIT' };
const GLOWS = { pipe: '#ff9a6a', ammo: '#7fd8ff', nuts: '#ffb35c', bazooka: '#ff7a4a', bananas: '#ffe14a', pines: '#ffd23c', spears: '#8ff0c8', bow: '#ff9a3c', sword: '#7fe4ff', hammer: '#ff5a48', shield: '#c8d8ff', gatling: '#ffc24a', mines: '#ff6a3a', gas: '#b6e84a' };
const SAYS = { rør: 'CLANG!', pistol: 'BONK!', gatling: 'NUTS!', dask: 'SLAP!', sverd: 'SWISH!', hammer: 'WHAM!', spyd: 'POKE!', skjold: 'CLONK!', granat: 'FRUIT SALAD!', mine: 'WATCH YOUR STEP!', gass: 'PEE-YEW!' };

// Hvor langt q er fra linja mellom a og b.
function away(q, a, b) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const k = THREE.MathUtils.clamp(((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(q.x - a.x - k * dx, q.z - a.z - k * dz);
}

// portal er den du kom gjennom. Den kan si hvilken bane du har valgt på tavla.
export async function map(portal = null) {
  const bane = await build(portal?.ground ?? chosen());
  bane.chapter = (quest) => new Duel(quest);
  return bane;
}

// --- Runden ---

export class Duel {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, clock: 0, cheers: 0, out: 0, clicked: false, last: null, ground: bane.duel, places: bane.duel.places, around: bane.duel.start, drift: V(0, 0, 0), was: null, prey: [], told: null });
    bane.raised = true; // banen er bygd, og nå gjelder høydene
    bane.eyes = () => game.aloft;
    this.home = bane.things.find((t) => t.type === 'portal');
    this.best = recordOf(this.mode).score ?? 0;
    if (this.mode === 'duell') openList('duell');
    setAside(quest);
    this.arm();
    setMood(bane.duel.mood);
    air.uDim.value = 1;
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.match = this.rules({ spots: bane.duel.pickups, law: this.law, on: (what, data) => { this.happens(what, data); this.net.told(what, data); } });
    Object.assign(this.match, { teams: this.teams, bombs: this.bombs, keen: along().map((id) => NAMES[id]) });
    this.me = this.match.join('you', 'You');
    this.camps = this.teams ? campsOf(this.places, this.ground.camps) : null;
    this.net = this.link(); // venner over nett
    this.marks = new Marks(this.group);
    this.gauge = new Gauge(game, this.group, this.law);
    this.standing = new Standing(game, this.group);
    this.sting = new Sting(game, this.group);
    this.sign = new Sign(this.group);
    this.board = new Board(this.group);
    this.gallery = this.mode === 'duell' ? new Gallery(game, this.group, () => this.net.pals.map((p) => ({ figure: p.guest?.look?.beast ?? p.guest?.look?.ape, name: p.title, tone: p.tone }))) : null;
    this.pick(this.ground.key);
    this.stand(this.ground.sign, this.ground.start);
    this.puffs = new Puffs(shared.uNoise, 60, [0.7, 0.66, 0.6]);
    this.group.add(this.puffs.mesh);
    game.sound.prepare?.('eksplosjon', 'bazooka', 'kokos', 'kast', 'horn', 'jubel', 'ping', 'nokkel', 'metall', 'stot', 'bit', 'knapp', 'liv', 'alarm', 'gjennom', 'publikum-bra', 'publikum-gisp', 'lampeknus', 'energi', 'syretreff', 'susing', 'bobler');
    this.dressed = this.dress().then(() => this.apes?.settle()).catch((error) => { console.error(error); }); // turen hit venter på dette, se travel i spill.js
    // Kulene spør her først om de har truffet noe, se impact i kampspill.js.
    this.impact = this.impact.bind(this);
  }

  // Sandbox er bygd på denne, og har sitt eget av disse. Se sandkasse.js.
  get mode() { return 'duell'; }

  // Tallene som gjelder her. Noen baner har regler med boble.
  get law() { return this.mode === 'duell' && this.ground.bubble ? DUEL_BUBBLE : DUEL; }

  // Mango holder seg unna mens du slåss, så den ikke er i veien for siktet.
  get alone() { return this.mode === 'duell' && ['teller', 'runde'].includes(this.match?.state); }

  // Så mange liv alle har. 0 er uten grense. Det velges ved portalen, se valg.js.
  get lives() { return this.mode === 'duell' ? chosenOf('duell', 'lives') : 0; }

  // Så mange poeng det er til man har vunnet. Med liv vinner den som er igjen til slutt.
  get goal() { return this.lives ? null : this.match.goal; }

  // To lag med så mange på hvert, eller 0 når alle er mot alle. Det velges også ved portalen.
  get teams() { return this.mode === 'duell' ? chosenOf('duell', 'teams') : 0; }

  // Med lag kan dere spille om bomben i stedet for å telle dunk.
  get bombs() { return Boolean(this.teams) && chosenOf('duell', 'play') === 'bomb'; }

  get many() { return this.teams ? 2 * this.teams - 1 : Math.max(this.law.bots, along().length); } // så mange aper styres av spillet

  rules(how) { return new Match(how); }

  link() { return new DuelNet(this); }

  // Bildet på kassene hentes, og lyset fra lampene regnes inn. Lyset kommer først etter at kapittelet er laget.
  async dress() {
    const planks = await picture('hus-gulv', { renderer: this.game.renderer, along: 4 });
    const bark = ['jungelen', 'oya'].includes(this.ground.key) ? await picture('bark', { renderer: this.game.renderer, along: 4 }) : null; // der henger det lianer
    while (!this.game.figureLight && !this.gone) await new Promise((next) => setTimeout(next, 50));
    if (this.gone) return;
    const light = this.light = this.game.figureLight;
    const { game, ground } = this;
    if (ground.crates.length) this.group.add(crates(ground.crates, light, planks));
    if (ground.fences.length) this.group.add(decking(ground.decks, ground.fences, light, planks, ground.slopes, ground.lofts, { steel: this.bane.looks === 'kopiene', flat: !this.bane.air && !this.bane.hills.length }));
    this.slings = game.slings = hangUp(game, this.group, ground.ropes, { light, planks, bark, lands: decksOf(ground.lofts) });
    this.pickups = new Pickups(this.group, this.match.spots, light, planks);
    this.arms = new Arsenal(this, planks);
    this.throws = new Throws(this, this.arms.mats);
    this.apes = new Duellists(this, ground.start);
    if (this.law.bubble) this.bubbles = new Bubbles(this);
    if (this.teams) this.flags = new Flags(this.group, light);
    if (this.bombs) this.site = new BombSite(this.group, this.camps, planks, (x, z, y) => this.floor(x, z, y), (x, z, y) => this.roof(x, z, y));
    const big = this.match.spots.find((s) => s.big);
    if (big) this.beam = new Beam(this.group, big, Math.min(4, this.roof(big.x, big.z, big.y + 0.5) - big.y));
    this.game.cold = true;
  }

  get hello() { return ''; } // skiltet sier det

  // Pistolen i venstre hånd, med fullt magasin og litt i reserve.
  arm() {
    const { blaster } = this.game;
    blaster.owned = true;
    blaster.reset();
    if ('spare' in blaster) blaster.spare = this.law.rounds.start - blaster.rounds;
  }

  // Høyden på gulvet, og så høyt noe kan fly før det treffer taket.
  // from er høyden det kom fra, for det som flyr. Uten den gjelder det der du er.
  floor(x, z, from) { return (from === undefined ? this.bane.groundAt(x, z) : this.bane.floorUnder(x, z, from)) - this.sunk(x, z); }

  // Så dypt vannet er her. Bare i bassengene i Sandbox.
  sunk(x, z) { return this.ground.wet ? this.bane.depthAt(Math.floor(x / CELL), Math.floor(z / CELL)) : 0; }

  roof(x, z, from) { return this.bane.roofOver(x, z, from ?? this.game.level); }

  // Setter opp skiltet, med tavla for banene ved siden av der det er plass.
  stand(p, eye) {
    this.sign.put(V(p.x, this.floor(p.x, p.z) + 1.25, p.z), eye);
    const way = Math.atan2(eye.x - p.x, eye.z - p.z);
    const free = (q) => this.bane.isInside(q.x, q.z) && !this.bane.wallsBetween(p.x, p.z, q.x, q.z) && !this.bane.furniture.touches(q.x, this.floor(q.x, q.z) + 0.6, q.z, 0.35);
    const spots = [1, -1].map((s) => ({ x: p.x + Math.cos(way) * 1.95 * s + Math.sin(way) * 0.45, z: p.z - Math.sin(way) * 1.95 * s + Math.cos(way) * 0.45 }));
    const best = spots.find(free);
    this.board.want = best ? 1 : 0;
    if (best) this.board.put(V(best.x, this.floor(best.x, best.z) + 1.2, best.z), eye);
    const other = best === spots[1] ? 1 : -1;
    const hung = this.hang(p, eye, way, best, other);
    // De andre apene samler seg ved enden av rekka, så de ikke står foran noe.
    const places = [[-4, 0.2], [4.2, 0.2], [3.4, 1.2], [2.6, 1.2], [-3.9, 0.9], [2.4, -1.5], [-3, -1.8], [0, -2.4]].map(([far, out]) => ({ x: p.x + Math.cos(way) * far * other + Math.sin(way) * out, z: p.z - Math.sin(way) * far * other + Math.cos(way) * out }));
    // Er det trangt, står de ved siden av deg eller bak deg, aldri mellom deg og skiltet.
    const shows = [p, best, hung].filter(Boolean);
    const clear = (q) => shows.every((s) => away(q, eye, s) > 0.75);
    const beside = [[1.5, 0.5], [-1.5, 0.5], [1.7, -0.6], [-1.7, -0.6], [0, -1.6]].map(([far, out]) => ({ x: eye.x + Math.cos(way) * far - Math.sin(way) * out, z: eye.z - Math.sin(way) * far - Math.cos(way) * out }));
    const open = (q) => this.bane.isInside(q.x, q.z) && !this.bane.wallsBetween(eye.x, eye.z, q.x, q.z) && !this.bane.furniture.touches(q.x, this.floor(q.x, q.z) + 0.6, q.z, 0.35);
    this.around = places.find((q) => free(q) && clear(q)) ?? beside.find((q) => open(q) && clear(q)) ?? beside.find(open) ?? { x: p.x, z: p.z };
    this.around.y = this.floor(this.around.x, this.around.z);
  }

  // Henger opp galleriet på den andre siden av skiltet, eller der det ellers er plass rundt deg. Er det trangt, tar det plassen til banetavla.
  hang(p, eye, way, board, other) {
    const { gallery, bane } = this;
    if (!gallery) return null;
    const beside = { x: p.x + Math.cos(way) * 2.05 * other + Math.sin(way) * 0.5, z: p.z - Math.sin(way) * 2.05 * other + Math.cos(way) * 0.5 };
    const far = Math.max(2, Math.min(2.7, gap(p, eye)));
    const back = way + Math.PI;
    const around = [1, -1].flatMap((s) => [0.95, 1.2, 1.5, 1.9, 2.4, 2.9].map((a) => s * a * other)).sort((a, b) => Math.abs(a) - Math.abs(b)).flatMap((a) => [far, 1.8].map((r) => ({ x: eye.x + Math.sin(back + a) * r, z: eye.z + Math.cos(back + a) * r })));
    const fits = (q) => {
      const turn = Math.atan2(eye.x - q.x, eye.z - q.z);
      if (gap(q, p) < 1.85 || (board && gap(q, board) < 1.45)) return false;
      return [-0.75, 0, 0.75].every((s) => {
        const e = { x: q.x + Math.cos(turn) * s, z: q.z - Math.sin(turn) * s };
        return bane.isInside(e.x, e.z) && !bane.wallsBetween(eye.x, eye.z, e.x, e.z) && !bane.furniture.touches(e.x, this.floor(e.x, e.z) + 0.6, e.z, 0.2) && Math.abs(this.floor(e.x, e.z) - this.floor(eye.x, eye.z)) < 0.7;
      });
    };
    const at = [beside, ...around].find(fits) ?? board ?? null;
    if (at === board) this.board.want = 0;
    gallery.want = at ? 1 : 0;
    if (at) gallery.put(V(at.x, this.floor(at.x, at.z) + 1.28, at.z), eye);
    return at;
  }

  // Velger banen du skal spille på neste gang.
  pick(key) {
    this.picked = key;
    plan(key).then((map) => { if (!this.gone && this.picked === key) this.board.show(map, key, key === this.ground.key, this.game.inVR, keysOf(this.mode).indexOf(key), keysOf(this.mode).length); }, console.error);
  }

  // Du byttet mellom håndkontroll og taster, så skiltene må tegnes på nytt.
  relabel() {
    this.sign.seen = null;
    this.pick(this.picked);
  }

  turnPage() {
    const { game, board } = this;
    if (this.match.state === 'teller') return;
    board.hit = 1;
    game.sound.from('metall', board.position.toArray(), { level: 0.9, rate: 1.1, reach: 9 });
    const keys = keysOf(this.mode);
    this.pick(keys[(keys.indexOf(this.picked) + 1) % keys.length]);
  }

  get playing() { return this.match.state === 'runde' && this.me.down <= 0 && !this.game.trip; }

  // --- Hvem som er hvor ---

  // Alle som er med, slik både apene og skuddene ser dem. En ekte spiller kan stå i den samme lista.
  look(delta) {
    const { game, match, me } = this;
    const { head } = game;
    if (this.was && delta > 0) this.drift.lerp(V(head.x - this.was.x, 0, head.z - this.was.z).divideScalar(delta).clampLength(0, 5), Math.min(1, delta * 6));
    this.was = { x: head.x, z: head.z };
    this.fighters = [{ id: 'you', at: { x: head.x, y: this.floor(head.x, head.z), z: head.z }, low: game.level - 0.7, top: head.y + 0.1, chest: V(head.x, head.y - 0.22 - 0.3 * game.lift, head.z), speed: this.drift, down: me.down > 0 || Boolean(game.trip), safe: me.safe > 0, gold: match.isGold('you') }];
    for (const b of this.apes?.bots ?? []) {
      const p = match.get(b.name);
      if (!p) continue;
      b.pushed ??= V(0, 0, 0);
      if (b.spot && delta > 0) b.pushed.lerp(V(b.x - b.spot.x, 0, b.z - b.spot.z).divideScalar(delta).clampLength(0, 5), Math.min(1, delta * 6));
      b.spot = { x: b.x, y: b.chimp.ground, z: b.z };
      this.fighters.push({ id: b.name, bot: b, at: b.spot, low: b.chimp.ground, top: b.chimp.ground + b.tall, chest: b.chest, speed: b.pushed, down: p.down > 0, safe: p.safe > 0, gold: match.isGold(b.name) });
    }
    for (const p of this.net.pals) { const f = p.fighter(match); if (f) this.fighters.push(f); }
    // Det siktet ditt kan finne.
    this.prey = this.foes('you').filter((f) => !f.down).map((f) => ({ position: f.chest, radius: 0.27 * (f.bot?.size ?? 1), lead: game.inVR ? null : f.chest.clone().addScaledVector(f.speed, gap(f.at, head) / BULLET) })); // lead er der den er når kula er framme
    game.targets = this.match.state === 'runde' ? this.prey : [...[this.sign, this.board].filter((s) => s.open).map((s) => ({ position: s.root.position, radius: 0.6 })), ...[this.gallery?.spot].filter(Boolean)];
  }

  find(id) { return this.fighters.find((f) => f.id === id); }

  // Alle denne kan treffe. De på samme lag går skuddene rett forbi.
  foes(id) { return this.fighters.filter((f) => f.id !== id && !this.match.mates(id, f.id)); }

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
    if (this.arms?.shown === 'gatling') return true; // den ser selv at knappen er nede
    if (this.me.rounds > 0) return game.blaster.busy > 0 && game.blaster.empty; // midt i en lading skjer det ingenting
    // Helt tomt. Ammoen på banen lyser sterkere til du har funnet noe, og du kan alltids daske.
    game.flat('klikk', 0.5);
    if (this.clock - (this.nagged ?? -20) > 12) { this.nagged = this.clock; game.say('Find ammo!', 1.6); }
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
    const f = this.foes('you').find((o) => !o.down && blows.some((p) => p.y > o.low - 0.15 && p.y < o.top + 0.2 && Math.hypot(p.x - o.at.x, p.z - o.at.z) < (game.inVR ? 0.42 : 0.8)));
    if (!f) return;
    this.palm = 0.45;
    game.sound.from('stot', f.chest.toArray(), { level: 1.1, rate: 1.5, reach: 6 });
    game.shudder(1, 90);
    this.land(f, 'you', 'dask', game.head);
  }

  // Er høyre hånd opptatt av noe du ikke kan daske med?
  get full() { return ['pipe', 'sword', 'hammer', 'arrows', 'rockets', 'gatling'].includes(this.arms?.shown); }

  // Så fort du går, der 1 er det vanlige. Det tyngste våpenet gjør deg langsom.
  get burden() { return (this.arms?.gat.burden ?? 1) * (this.match.bomb?.owner === 'you' ? this.law.bomb.slow : 1); }

  // Står det noen så nær at et klikk er et dask?
  close() { const { head, forward } = this.game; return !this.game.inVR && !this.full && this.foes('you').some((f) => !f.down && gap(f.at, { x: head.x + 0.7 * forward.x, z: head.z + 0.7 * forward.z }) < 0.7); }

  // Sverdet og skjoldet svinges av spillet selv.
  pressSwing() {
    const { game, arms, me } = this;
    if (this.playing && (arms?.shown === 'sword' || (me.shield && game.keys.has('KeyX')))) return false;
    this.clicked = true;
    return true;
  }

  // Et vanlig klikk på skiltet eller tavla er like godt som et skudd.
  tap() {
    const { head, forward } = this.game;
    const aimed = ({ root, open }, wide) => {
      if (!open) return 0;
      const to = root.position.clone().sub(head);
      const far = to.length();
      return far < 12 && to.angleTo(forward) < Math.atan(wide / far) ? 1 / to.angleTo(forward) : 0;
    };
    if (this.change()) return;
    const [sign, board] = [aimed(this.sign, 1.25), aimed(this.board, 0.8)];
    if (board > sign) this.turnPage(); else if (sign && !this.joins(head, forward)) this.ring();
  }

  // Traff du et av lagene på skiltet, er du med på det. Svarer ja når det ikke var startknappen.
  joins(from, way) {
    const { sign, match, game, net, last } = this;
    if (!match.teams || last || this.picked !== this.ground.key || this.muster?.ids.has('you')) return false;
    const side = sign.sideAt(from, way);
    if (!side) return false;
    if (side === this.me.side) return true;
    if (net.leads ? match.swap('you', side) : net.tell('lag', { t: side }, net.boss) ?? true) {
      game.sound.from('ping', sign.position.toArray(), { level: 0.9, reach: 6 });
      game.shudder(0.5, 80);
    } else { game.flat('klikk', 0.5, 0.8); game.say('That team is full!', 1.8); }
    return true;
  }

  // Skuddet gikk i galleriet: du blir den du sikter på.
  change() {
    const { gallery, game } = this;
    if (!gallery?.open || gallery.at === null) return false;
    const f = gallery.take(gallery.at);
    const at = gallery.position.toArray();
    if (f) { game.sound.from('ping', at, { level: 0.9, reach: 6 }); game.sound.from('metall', at, { level: 0.6, rate: 1.4, reach: 6 }); game.shudder(0.5, 80); } else game.flat('klikk', 0.5, 0.8);
    return true;
  }

  // Står q mellom noen av dere og noe dere skal lese eller skyte på?
  inTheWay(q) {
    const people = [this.game.head, ...this.net.pals.filter((p) => p.guest?.shown).map((p) => p.at)];
    return [this.sign, this.board, this.gallery].some((s) => s?.open && people.some((at) => gap(s.position, at) < 7 && away(q, at, s.position) < 0.85));
  }

  // Hvilket bilde i galleriet du sikter på nå.
  points() {
    const { gallery, game } = this;
    if (!gallery?.open) return;
    const [from, way] = [game.head.clone(), game.forward.clone()];
    if (game.inVR) { if (!game.blaster.root.visible) { gallery.at = null; return; } game.blaster.barrel(from, way); }
    gallery.look(from, way);
  }

  // Det nye spillere ikke finner ut selv: hvilken knapp som skyter, og at skuddet kan lades.
  coach(delta) {
    const { game, match } = this;
    if (!this.playing) return;
    if (game.blaster.charge > 0.55) this.charged = true;
    this.fired ||= this.me.fired > 0;
    this.lesson = (this.lesson ?? 0) + delta;
    this.shows(delta);
    if (game.note.visible) return;
    if (!this.fired && !this.toldFire && this.lesson > 4) { this.toldFire = true; game.say(game.inVR ? `${game.gunHand === 'R' ? 'Right' : 'Left'} trigger shoots!` : 'Click to shoot!', 3); }
    if (this.fired && !this.charged && (this.toldCharge ?? 0) < 2 && this.lesson > 14 + 40 * (this.toldCharge ?? 0)) {
      this.toldCharge = (this.toldCharge ?? 0) + 1;
      game.say(game.inVR ? 'Hold the trigger.\nLet go for a BIG shot!' : 'Hold click.\nLet go for a BIG shot!', 4);
    }
  }

  // Bærer du to ting i høyre hånd, må du vite hvordan du bytter. Rådet kommer til du har gjort det, høyst tre ganger, og knappen lyser på hånden så lenge.
  shows(delta) {
    const { game } = this;
    if (this.switched || this.arms.list.length < 2 || this.lesson < 9) { this.swapping = 1.5; return; } // først må du få vite hvordan du skyter
    if ((this.glow = (this.glow ?? 0) - delta) > 0) game.keyshow?.need('a', 'R');
    if ((this.swapping -= delta) > 0 || (this.toldSwap ?? 0) >= 3 || game.note.visible) return;
    this.toldSwap = (this.toldSwap ?? 0) + 1;
    this.swapping = 20;
    this.glow = 4;
    game.say(game.inVR ? 'Press A to\nswitch weapon!' : 'Press F to\nswitch weapon!', 3);
  }

  // A tar det neste du bærer, og X det forrige.
  // Står du ved et annet våpen enn det du har, bytter A til det.
  pressUse() {
    const { offer, me } = this;
    if (!offer || !this.playing) { this.turns(1); return; }
    me.trade = true;
    this.net.pickUp(offer);
    me.trade = false;
    this.offer = null;
  }

  pressNext() { this.turns(-1); return true; }

  turns(way) {
    if (this.playing && this.arms?.list.length > 1) this.switched = true;
    this.arms?.step(way);
  }

  sheathe() { this.arms?.sheathe(); }

  // Kalles når hendene er på plass.
  armed(delta, hands, camera) {
    if (!this.arms) return;
    this.slap(delta, hands);
    if (this.clicked && this.match.state !== 'runde') { this.tap(); this.clicked = false; }
    this.points();
    this.arms.update(delta, hands, camera, this.clicked && !this.close());
    this.clicked = false;
  }

  // Et skudd fra en av apene.
  shot(b, from, way, how) {
    const { game } = this;
    if (how === 'rakett') { this.arms.rockets.send(from, way, b.name); return; }
    const { blaster } = game;
    blaster.send(from, way, false, this.law.bolt, 0.15, 0, { who: b });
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
    if (this.match.mates(b.name, f.id)) return;
    if (this.net.passes(b, f, how)) return;
    game.sound.from('stot', f.chest.toArray(), { level: 1.1, rate: how === 'hammer' ? 0.7 : 1.3, reach: 6 });
    if (f.id === 'you') {
      if (this.blocks(f, b.chest, f.chest, how === 'hammer' ? 2 : 1)) return;
      if (arms.shown === 'sword' && (this.fends(b) || game.guard.meets({ root: { position: b.chest } }, game.sword, game.head, game.forward))) {
        game.glint(game.sword.end, 24);
        game.flat('etenn', 0.6, 1.3);
        game.shudder(1, 120, 'R');
        b.stop('flinch', 0.9, { from: game.head.clone() });
        return;
      }
    }
    this.land(f, b.name, how, b.chest, f.id === 'you' && b.guest ? strike(this.law, how, b.guest.inVR, !game.inVR) : undefined);
  }

  // På skjerm kan du ikke holde sverdet på tvers. Ser du mot den som slår, tar det imot av seg selv, men ikke to ganger på rad.
  fends(b) {
    const { game } = this;
    const [x, z] = [b.chest.x - game.head.x, b.chest.z - game.head.z];
    if (game.inVR || this.clock - (this.guarded ?? -9) < this.law.guard || x * game.forward.x + z * game.forward.z < 0.6 * Math.hypot(x, z)) return false;
    this.guarded = this.clock;
    return true;
  }

  // Med mus og tastatur hjelper siktet mer og ser lenger, akkurat som i Coconut throw.
  get steady() { return 4.5; }

  get outlook() { return 34; }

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
      const { gallery } = this;
      if (bolt.mine && gallery?.open) {
        const i = gallery.under(from, to.clone().sub(from).normalize());
        const past = gallery.root.worldToLocal(to.clone()).z < 0.12;
        if (i !== null && past) { gallery.at = i; this.change(); return true; } // der kula traff, for våpenet hopper når du skyter
      }
      const met = (s, wide) => bolt.mine && s.open && Math.abs(to.y - s.root.position.y) < 0.85 && passes(from, to, V(s.root.position.x, to.y, s.root.position.z)) < wide;
      const [sign, board] = [met(this.sign, 1.1), met(this.board, 0.75)];
      if (!sign && !board) return this.boxed(to);
      const near = (s) => passes(from, to, V(s.root.position.x, to.y, s.root.position.z));
      if (board && !(sign && near(this.sign) < near(this.board))) this.turnPage(); else if (!this.joins(from, to.clone().sub(from).normalize())) this.ring();
      return true;
    }
    if (this.arms.parries(bolt)) return false;
    if (this.throws.shot(from, to)) return true;
    wall ||= this.bane.lofts.between(from, to);
    wall ||= this.bane.wallsBetween(from.x, from.z, to.x, to.z) > 0; // oppe på bakkene er veggene høyere enn kulene tror
    if (by !== 'you' && this.playing && this.me.shield && this.game.kite.stops(from, to, passes, bolt.size)) { this.game.shielded(to.clone()); return true; }
    for (const f of this.foes(by)) {
      if (f.down || !this.touches(f, from, to, bolt.size * 0.6)) continue;
      if (wall && this.bane.wallsBetween(from.x, from.z, f.at.x, f.at.z)) continue; // den står på den andre siden
      if (f.safe) { this.game.spark(to, 8); return true; }
      if (bolt.heavy) { this.blow(to.clone(), 'stor', by, f); return true; }
      this.land(f, by, bolt.kind === 'gatling' ? 'gatling' : 'pistol', from);
      return true;
    }
    if (!wall && !this.boxed(to)) return false;
    if (bolt.heavy) this.blow(from.clone(), 'stor', by);
    return true;
  }

  boxed(to) { return this.bane.furniture.touches(to.x, to.y, to.z, 0); }

  // Noen fikk noe på seg. from er der det kom fra.
  land(f, by, how, from, much) {
    if (this.match.mates(by, f.id)) return false;
    const shooter = this.find(by);
    const far = shooter ? gap(shooter.at, f.at) : 0;
    this.hitFrom = shooter && shooter !== f ? shooter.at : from;
    const inn = this.net.hurts(f, by, how, { far, ...(much !== undefined && { much }) });
    if (inn) this.game.spark(f.chest, how === 'pistol' ? 12 : how === 'gatling' ? 6 : 24);
    if (inn && by === 'you' && f.id !== 'you' && !this.game.inVR) { const p = this.match.get(f.id); if (p) this.game.struck?.(p.health + p.bubble, this.law.health + (this.law.bubble?.holds ?? 0)); }
    return inn;
  }

  // Et smell. Det tar alle rundt, også den som gjorde det, men ikke gjennom vegger.
  blow(p, how, by, direct = null) {
    const { game } = this;
    const wide = this.law.blast[how];
    const big = how !== 'stor';
    const huge = ['rakett', 'granat', 'pil', 'mine'].includes(how);
    if (big) {
      this.arms.rockets.blasts.burst(p, huge ? 2.6 : 1.8, false, this.floor(p.x, p.z, p.y + 0.3));
      for (let i = 0; i < 9; i++) this.puffs.puff(p.x, p.y, p.z, wide * 0.36, 1.5, Math.cos(i * 0.7) * wide * 1.7, 0.35, Math.sin(i * 0.7) * wide * 1.7);
      game.sound.from('eksplosjon', p.toArray(), { level: huge ? 2.2 : 1.5, rate: huge ? 0.95 : 1.35, reach: 9 });
      game.shudder(Math.max(0.15, 1 - p.distanceTo(game.head) / 12), huge ? 260 : 160);
    } else game.sound.from('eksplosjon', p.toArray(), { level: 0.7, rate: 1.8, reach: 7 });
    this.throws.shaken(p, wide);
    for (const f of [...this.fighters]) {
      if (f.down || f.safe) continue;
      const far = f === direct ? 0 : f.chest.distanceTo(p);
      if (far > wide || (f !== direct && (this.bane.wallsBetween(p.x, p.z, f.at.x, f.at.z) || this.bane.lofts.between(p, f.chest)))) continue;
      this.land(f, by, how, p, this.law.harm[how] * (1 - 0.55 * far / wide));
    }
  }

  // --- Det som skjer ---

  ring() {
    const { sign, game, match } = this;
    if (match.state === 'teller' || !this.apes) return;
    sign.hit = 1;
    game.sound.from('metall', sign.position.toArray(), { level: 1.2, rate: 0.7, reach: 9 });
    if (!this.net.leads) { this.net.tell('start', { g: this.picked }, this.net.boss); return; } // den som leder, setter i gang
    if (this.picked !== this.ground.key) {
      // Du har valgt en annen bane. Da går turen dit, og skiltet står klart der.
      choose(this.picked);
      const ground = fresh(this.picked);
      this.net.tell('reis', { g: ground });
      game.startTrip('kart', { ...this.home, to: 'duell', ground, turn: 0 });
      return;
    }
    this.ready('you');
  }

  // Er dere flere, begynner runden når alle har skutt på skiltet, eller når tiden er ute. Da rekker alle å velge hvem de er.
  ready(id) {
    const { net } = this;
    if (!this.apes || ['teller', 'runde'].includes(this.match.state)) return;
    if (net.company && this.mode === 'duell') {
      this.muster ??= { left: WAITS, ids: new Set(), told: 0 };
      this.muster.ids.add(id);
      this.muster.told = 0;
      this.game.sound.once('ping');
      if (net.pals.some((p) => !this.muster.ids.has(p.name)) || !this.muster.ids.has('you')) return;
    }
    this.launch();
  }

  launch() {
    this.muster = null;
    const starts = this.mode === 'duell' ? this.spread() : null;
    this.opens(starts);
    this.net.told('start', { starts });
  }

  gathers(delta) {
    const { muster, net } = this;
    if (!muster) return;
    muster.left -= delta;
    if (!net.leads) { if (muster.left < -2) this.muster = null; return; }
    if (muster.left <= 0 || !net.company || (muster.ids.has('you') && net.pals.every((p) => muster.ids.has(p.name)))) { this.launch(); return; }
    if ((muster.told -= delta) < 0) { muster.told = 1; net.tell('klar', { t: Math.round(muster.left * 10) / 10, l: [...muster.ids].map((i) => net.wire(i)) }); }
  }

  // Hvor alle begynner: hver sin plass, så langt fra hverandre som banen gir plass til, og helst uten å se hverandre.
  spread() {
    const { places, apes, match } = this;
    const ids = [...new Set(['you', ...this.net.pals.map((p) => p.name), ...apes.bots.map((b) => b.name)])].filter((id) => match.get(id) || apes.bots.some((b) => b.name === id));
    if (match.teams) return this.lined(ids);
    this.apart ??= places.map((a) => places.map((b) => (a === b ? 0 : gap(a, b) + 2 * Math.abs((a.y ?? 0) - (b.y ?? 0)) - (apes.clear(a, b) ? 9 : 0))));
    const least = (i, set) => Math.min(99, ...set.map((j) => Math.min(this.apart[i][j], this.apart[j][i])));
    const sets = places.map((_, first) => {
      const set = [first];
      while (set.length < Math.min(ids.length, places.length)) {
        let [best, much] = [null, -Infinity];
        places.forEach((__, i) => { if (!set.includes(i) && least(i, set) > much) [best, much] = [i, least(i, set)]; });
        set.push(best);
      }
      return { set, worth: Math.min(...set.map((i, k) => least(i, set.filter((__, n) => n !== k)))) };
    }).sort((a, b) => b.worth - a.worth);
    // Ikke den samme starten hver gang, men alltid en av de gode.
    const good = sets.filter((s) => s.worth >= sets[0].worth - 3);
    const { set } = good[Math.floor(Math.random() * good.length)];
    const order = set.map((i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
    return new Map(ids.map((id, k) => [id, places[order[k % order.length]]]));
  }

  // Med lag begynner alle på hvert lag samlet i leiren sin, hver på sin plass. Menneskene står fremst i køen.
  lined(ids) {
    const { match, apes, camps } = this;
    const out = new Map();
    for (const side of [1, 2]) {
      const camp = camps[side];
      const far = (p) => gap(p, camp) + 2 * Math.abs((p.y ?? 0) - (camp.y ?? 0));
      const spots = [...this.places, ...this.ground.doors].sort((a, b) => far(a) - far(b));
      const ours = ids.filter((id) => (match.get(id)?.side ?? 0) === side).sort((a, b) => Boolean(apes.bots.find((o) => o.name === a)) - Boolean(apes.bots.find((o) => o.name === b)));
      const taken = [];
      for (const id of ours) {
        const near = [camp];
        // Rett ved siden av leiren er det beste. Er det ikke plass der, tar den neste sted.
        for (let k = 0; k < 16; k++) { const a = k * 0.785 + (k > 7 ? 0.39 : 0); const r = k > 7 ? 2.5 : 1.5; const p = { x: camp.x + Math.sin(a) * r, y: camp.y, z: camp.z + Math.cos(a) * r }; if (apes.free(p.x, p.z, p) && !this.bane.wallsBetween(camp.x, camp.z, p.x, p.z)) near.push(p); }
        const at = [...near, ...spots].find((p) => taken.every((o) => gap(o, p) > 1.1)) ?? camp;
        taken.push(at);
        out.set(id, at);
      }
    }
    return out;
  }

  // Det blir mørkt et øyeblikk, og så står du der.
  move(place) {
    const { game } = this;
    game.fallSpeed = 0;
    game.trip = { kind: 'portal', target: this.entry(place), time: 0, moved: false, speed: 0, plain: true };
  }

  // Runden begynner, her eller hos den som leder.
  // starts er hvor hver av dere begynner. Kommer du midt i en runde, finner spillet et sted til deg.
  opens(starts = null) {
    const { match } = this;
    this.muster = null;
    this.starts = starts;
    if (this.gallery) this.gallery.want = 0;
    this.sign.want = 0;
    this.board.want = 0;
    this.arm();
    if (this.apes) this.apes.ease = 1;
    Object.assign(match, { lives: this.lives, teams: this.teams, bombs: this.bombs });
    match.start();
    this.throws?.pluck();
    this.last = null;
    if (this.mode !== 'duell') return;
    const mine = starts?.get('you');
    if (mine) { match.wait += AWAY; if (!this.game.trip) this.move(mine); } else this.out = 0.2;
  }

  happens(what, d) { this[{ tell: 'counts', kjør: 'goes', igjen: 'remains', tikk: 'ticks', treff: 'hit', dunk: 'bonk', tilbake: 'back', tok: 'took', ligger: 'lies', gullnøtt: 'appears', gullape: 'crowned', gulltapt: 'dropped', gulltatt: 'faded', slutt: 'ends', snart: 'coming', bombe: 'arrives', bombetatt: 'carried', bombemist: 'spilled', bombesmell: 'blasts' }[what]]?.(d); }

  counts({ n }) { this.game.sound.once('ping'); this.game.say(String(n), 0.9); }

  goes() {
    const { game, match, apes } = this;
    game.sound.once('horn');
    game.shudder(0.6, 120);
    game.say(match.teams ? `Team ${SIDES[this.me.side]?.name ?? ''}.\nGo!` : 'Go!', match.teams ? 1.8 : 1);
    // Apene er spredt rundt på banen fra begynnelsen.
    for (const b of apes?.bots ?? []) {
      if (!match.get(b.name)) match.join(b.name);
      apes.enter(b, this.starts?.get(b.name) ?? this.door(b.name));
    }
  }

  remains({ seconds }) { this.game.say(seconds === 60 ? '1 minute!' : '10 seconds!', 1.6); }

  ticks() { this.game.sound.once('ping'); }

  hit({ who, by, how }) {
    const { game } = this;
    if (who === this.me) {
      this.sting.hit(this.hitFrom);
      game.shudder(0.9, 140);
      if (how === 'rør') this.reels();
      if (who.bubble > 0) game.sound.from('metall', game.head.toArray(), { level: 0.5, rate: 1.8 }); else game.sound.once('sjimp-klynk2');
      return;
    }
    const b = this.find(who.id)?.bot;
    if (b) this.apes.hurt(b, this.hitFrom, by?.id);
    if (b && how === 'rør' && this.net.leads) this.apes.shove(b, this.hitFrom);
    if (by !== this.me) return;
    // Et kort knepp hver gang du treffer, høyere jo mindre den har igjen.
    game.flat('klikk', 0.5, 1.2 + 0.25 * (this.law.health - who.health + (this.law.bubble?.holds ?? 0) - who.bubble));
    game.shudder(0.4, 40);
  }

  // Jernrøret slo deg bakover. I brillene kjenner du det bare i hendene, for å bli flyttet gjør folk kvalme.
  reels() {
    const { game, hitFrom } = this;
    game.sound.from('rorslag', game.head.toArray(), { level: 1.2, reach: 4 });
    game.shudder(1, 320);
    if (game.inVR || !hitFrom) return;
    const way = V(game.head.x - hitFrom.x, 0, game.head.z - hitFrom.z);
    if (way.lengthSq() < 1e-4) return;
    way.setLength(this.law.shove.you);
    game.fallSpeed = -2.2; // du letter så vidt, og lander et par skritt unna
    game.gliding = { x: way.x, z: way.z };
  }

  bonk({ who, by, how, said, golden }) {
    const { game, me, match } = this;
    const f = this.find(who.id);
    if (f?.bot) this.apes.knock(f.bot, this.hitFrom, how); else if (f?.pal) { this.apes?.flash(f.at, 1.6); game.sound.from('sjimp-skrik', f.chest.toArray(), { level: 1, reach: 8 }); }
    if (by && by !== me && by.id !== who.id) { const b = this.find(by.id)?.bot; if (b) b.load = Math.max(b.load, 0.8); }
    if (who === me) {
      this.sting.hit(this.hitFrom);
      this.out = who.out ? 0 : 1.3;
      game.shudder(1, 420);
      game.sound.once('sjimp-skrik');
      game.sound.once('stot');
      game.spark(game.head.clone().addScaledVector(game.forward, 0.7), 30);
      const left = match.left(who);
      const words = by ? `${by.name} bonked you!` : 'You bonked yourself!';
      game.say(who.out ? `${words}\nYou are out.` : left < Infinity ? `${words}\n${left} ${left === 1 ? 'life' : 'lives'} left` : words, 2.4);
      return;
    }
    const left = match.teams ? Infinity : (this.goal ?? Infinity) - (by?.score ?? 0);
    if (match.teams && !match.bombs && by && this.goal && this.goal - match.tally[by.side] === 1) this.later = { left: 1, words: by.side === me.side ? 'One more to win!' : `${SIDES[by.side].name} needs\none more!` };
    if (left === 1) this.later = { left: 1, words: by === me ? 'One more to win!' : `${by.name} needs\none more!` };
    if (by !== me || !f) return;
    const words = who.out ? 'OUT!' : said.includes('gull') ? `GOLDEN BONK +${this.law.gold.prize}` : said.includes('tre') ? 'TRIPLE BONK!' : said.includes('to') ? 'DOUBLE BONK!' : said.includes('hevn') ? 'REVENGE!' : said.includes('fem') ? 'ON FIRE!' : said.includes('første') ? 'FIRST BONK!' : SAYS[how] ?? 'KABONK!';
    const loud = said.length > 0 || who.out > 0;
    this.marks.show(f.chest, words, golden ? GOLD : loud ? '#ff9a4a' : COLOUR[how], game.head, { big: loud ? 1.35 : 1, long: loud ? 1.6 : 1.1 });
    game.sound.once('ping');
    game.sound.from('stot', f.chest.toArray(), { level: 1, reach: 8 });
    if (loud) game.sound.once('publikum-bra');
    game.shudder(0.9, 110);
  }

  back({ who, at }) {
    if (who === this.me) { this.arm(); return; }
    const b = this.apes?.bots.find((o) => o.name === who.id);
    if (!b) return;
    this.apes.enter(b, at ?? this.door(b.name));
    b.cry('sjimp-rop', 1); // du hører hvor den kommer fra
  }

  // Inngangen til den neste apen: et stykke å gå fra alle dere som spiller, utenfor synet ditt, og ikke den samme som sist.
  // Med lag er det bare de andre den holder seg unna, og den kommer helst inn på sin egen side. id er hvem det gjelder.
  door(id) {
    const { apes, game, match } = this;
    const ours = match.teams ? match.get(id)?.side : 0;
    const all = [{ id: 'you', x: game.head.x, y: this.floor(game.head.x, game.head.z), z: game.head.z }, ...this.net.pals.filter((p) => p.guest?.shown).map((p) => ({ id: p.name, ...p.at }))];
    const people = ours ? this.foes(id).filter((f) => !f.down).map((f) => ({ x: f.at.x, y: f.at.y ?? this.floor(f.at.x, f.at.z), z: f.at.z })) : all;
    const maps = people.map((at) => apes.ranges(at));
    const steps = (p) => Math.min(...maps.map((far) => far(p)).map((n) => (n < 0 ? 99 : n))); // til den nærmeste av dere
    const worth = (p) => {
      const n = steps(p);
      const near = Math.min(...apes.bots.filter((b) => !b.away).map((b) => gap(b, p)), 9);
      return Math.min(n === 99 ? 0 : n, this.law.fair.far) * 3 - (people.some((at) => apes.clear(p, at)) ? 12 : 0) - 4 * (p.used ?? 0) + 0.4 * near + 2 * Math.random() - (ours ? 0.6 * gap(p, this.camps[ours]) : 0);
    };
    const { doors } = this.ground;
    const best = doors.map((p) => [worth(p), p]).sort((a, b) => b[0] - a[0])[0][1];
    for (const p of doors) p.used = p === best ? 2 : Math.max(0, (p.used ?? 0) - 1);
    return best;
  }

  took({ who, spot, what, fresh }) {
    const { game } = this;
    const where = V(spot.x, spot.y + 0.6, spot.z);
    if (who !== this.me) { game.sound.from('bit', where.toArray(), { level: 0.5, reach: 4 }); return; }
    const { kind } = spot;
    game.sound.once(kind === 'bananas' ? 'liv' : 'bit');
    game.shudder(0.5, 60);
    if (kind === 'ammo') { if (game.refill) game.refill(this.law.rounds.box); else game.blaster.reset(); }
    if (kind === 'shield') game.gainShield(); else if (what) this.arms.got(what, fresh);
    const words = { ammo: `+${this.law.rounds.box} AMMO`, bananas: 'YUM!' }[kind] ?? (/!$/.test(FOUND[kind]) ? FOUND[kind] : `+${this.law.carry[what].pile} ${FOUND[kind]}`);
    this.marks.show(where, words, GLOWS[kind], game.head, { big: 0.9 });
    this.teach(kind);
  }

  // Hvordan man bruker det, første gangen.
  teach(kind) {
    this.taught ??= new Set();
    const { inVR } = this.game;
    const trigger = this.game.blaster?.owned ? 'left' : 'right'; // når du kaster, er pistolen i høyre hånd
    const toss = inVR ? `Hold ${trigger} trigger.\nAim. Let go!` : 'E to throw!';
    const words = { nuts: toss, pines: inVR ? `Pineapple bomb!\n${toss}` : 'Pineapple bomb!\nE to throw!', spears: toss, bazooka: inVR ? 'Right trigger!' : 'E to fire!', gatling: inVR ? 'Left hand: turn the crank!\nRight hand: aim!' : 'Hold click!', sword: inVR ? 'Swing it hard!' : 'E to hit!', hammer: inVR ? 'Swing it hard!' : 'E to hit!', pipe: inVR ? 'Swing it hard!\nIt knocks them back.' : 'E to hit!\nIt knocks them back.', mines: inVR ? `Coco mine!\nHold ${trigger} trigger.\nDrop it and run!` : 'Coco mine!\nE to drop!', gas: inVR ? `Stink fruit!\n${toss}` : 'Stink fruit!\nE to throw!', bow: inVR ? 'Grab the string:\nright trigger. Let go!' : 'Hold click.\nLet go to shoot!' }[kind];
    if (!words || this.taught.has(kind)) return;
    this.taught.add(kind);
    this.game.say(words, 3);
  }

  // Hornet går, og lyset i midten blinker. Det store våpenet er på vei.
  coming({ spot }) {
    this.due = this.law.big.horn;
    this.game.sound.from('horn', [spot.x, spot.y + 1.5, spot.z], { level: 1.6, rate: 0.8, reach: 40 });
    this.game.say(`${FOUND[spot.kind].replace('!', '')}\nin the middle soon!`, 2.4);
  }

  // Veien til det store våpenet, på skjerm. Se skjermsikte.js.
  get beacon() {
    const { match, game } = this;
    if (game.inVR || match.state !== 'runde') return null;
    if (match.bomb) {
      if (match.bomb.owner === 'you') { const c = this.camps[3 - this.me.side]; return { x: c.x, y: c.y + 1, z: c.z, name: `${SIDES[3 - this.me.side].name} CAMP` }; }
      const at = this.bombAt;
      return at && gap(at, game.head) > 2 ? { x: at.x, y: at.y + 0.3, z: at.z, name: 'BOMB' } : null;
    }
    const s = match.spots.find((o) => o.big && (o.away <= 0 || this.due > 0));
    return s && gap(s, game.head) > 2 ? { x: s.x, y: s.y + 1, z: s.z, name: FOUND[s.kind].replace('!', '') } : null;
  }

  lies({ spot }) {
    if (!spot.big) { this.rings(spot); return; }
    this.due = 0;
    this.game.sound.from('nokkel', [spot.x, spot.y + 0.8, spot.z], { level: 1.6, reach: 40 });
  }

  rings(spot) { this.game.sound.from('ping', [spot.x, spot.y + 0.5, spot.z], { level: 0.35, rate: 1.4, reach: 4 }); }

  appears({ gold }) {
    const far = (s) => Math.min(...this.fighters.filter((f) => !f.down).map((f) => gap(f.at, s)));
    gold.spot ??= this.ground.golden.map((s) => [far(s) + 2 * Math.random(), s]).sort((a, b) => b[0] - a[0])[0][1];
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

  // --- Bomben ---

  arrives({ bomb }) {
    bomb.spot ??= midway(this.ground.golden, this.camps);
    this.game.sound.from('horn', [bomb.spot.x, bomb.spot.y + 1, bomb.spot.z], { level: 1.4, rate: 0.9, reach: 40 });
    if (this.shownBomb) this.game.say('A new bomb!', 1.6); else this.game.say('Get the bomb!\nCarry it to their camp.', 3.4);
    this.shownBomb = true;
  }

  carried({ who }) {
    const { game, me } = this;
    const at = this.find(who.id)?.chest ?? game.head;
    game.sound.from('nokkel', at.toArray(), { level: 1.2, reach: 25 });
    if (who === me) { game.shudder(1, 260); game.say(`You have the bomb!\nRun to the ${SIDES[3 - me.side].name.toLowerCase()} light.`, 3); return; }
    game.say(who.side === me.side ? `${who.name} has it.\nHelp them!` : `${who.name} has the bomb!\nStop them!`, 2.4);
  }

  // Bomben ligger der den som bar den, falt.
  spilled({ bomb }) {
    const f = this.find(bomb.at);
    bomb.spot ??= f ? { x: f.at.x, y: f.at.y, z: f.at.z } : midway(this.ground.golden, this.camps);
    this.game.sound.from('stot', [bomb.spot.x, bomb.spot.y + 0.4, bomb.spot.z], { level: 1.2, rate: 0.8, reach: 14 });
    this.game.say('Bomb dropped!', 1.6);
  }

  blasts({ who }) {
    const { game, me, match } = this;
    const camp = this.camps[3 - who.side];
    const p = V(camp.x, camp.y + 0.5, camp.z);
    this.arms.rockets.blasts.burst(p, 3.4, false, camp.y);
    for (let i = 0; i < 12; i++) this.puffs.puff(p.x, p.y, p.z, 1.3, 1.9, Math.cos(i * 0.52) * 5.5, 0.6, Math.sin(i * 0.52) * 5.5);
    game.sound.from('eksplosjon', p.toArray(), { level: 2.6, rate: 0.8, reach: 40 });
    game.shudder(Math.max(0.35, 1 - p.distanceTo(game.head) / 25), 420);
    game.sound.once(who.side === me.side ? 'publikum-bra' : 'publikum-gisp');
    const { tally } = match;
    game.say(`${who === me ? 'BOOM! You did it!' : `BOOM! Point for ${SIDES[who.side].name.toLowerCase()}.`}\n${tally[me.side]} : ${tally[3 - me.side]}`, 3);
  }

  // Der bomben er: på ryggen til den som bærer den, eller der den ligger.
  get bombAt() {
    const { bomb } = this.match;
    if (!bomb) return null;
    if (bomb.owner) { const f = this.find(bomb.owner); return f ? V(f.at.x, f.top + 0.22, f.at.z) : null; }
    return bomb.spot ? V(bomb.spot.x, bomb.spot.y + 0.45, bomb.spot.z) : null;
  }

  // Den som leder, ser hvem som tar bomben, og når den er framme.
  hauls() {
    const { match, net, camps } = this;
    if (!match.bomb || match.state !== 'runde' || !net.leads) return;
    if (match.bomb.owner) { const f = this.find(match.bomb.owner); if (f && inCamp(camps[3 - match.get(f.id).side], f.at)) match.plant(); return; }
    const { spot } = match.bomb;
    const b = spot && this.apes.bots.find((o) => match.up(o.name) && gap(spot, o) < 0.8 && level(spot, o.chimp.ground));
    if (b) match.takeBomb(b.name);
  }

  // Flaggene på ryggen til alle andre, og fargen på laget i våpnene deres.
  wave(delta) {
    const { flags, match, apes, net } = this;
    if (!flags) return;
    const list = [];
    for (const b of apes?.bots ?? []) {
      const side = match.get(b.name)?.side;
      if (!side) continue;
      b.wears(SIDES[side].tone);
      if (b.chimp.root.visible && b.shape > 0.9 && b.act?.name !== 'bonked') list.push({ id: b.name, at: b.chimp.figure.bones.Bryst.getWorldPosition(V()), way: b.chimp.heading, side, size: b.size });
    }
    for (const p of net.pals) {
      const { guest } = p;
      const side = match.get(p.name)?.side;
      if (!side || !guest) continue;
      p.tone = SIDES[side].tone;
      const bones = (guest.beast?.on ? guest.beast : guest.body)?.figure.bones;
      if (guest.shown && !guest.ghost && bones?.Bryst) list.push({ id: p.name, at: bones.Bryst.getWorldPosition(V()), way: Math.atan2(guest.forward.x, guest.forward.z), side });
    }
    flags.update(delta, list);
  }

  // Gullnøtten ligger der gullapen falt.
  dropped({ gold }) {
    const f = this.find(gold.at);
    gold.spot ??= f ? { x: f.at.x, y: f.at.y, z: f.at.z } : this.ground.golden[0];
    this.game.sound.from('nokkel', [gold.spot.x, gold.spot.y + 0.5, gold.spot.z], { level: 1, rate: 0.8, reach: 12 });
  }

  faded({ who }) {
    if (who === this.me) this.game.say('The gold wore off.', 2);
    this.game.sound.once('publikum-gisp');
  }

  get goldAt() {
    const { gold } = this.match;
    if (!gold) return null;
    if (gold.owner) { const f = this.find(gold.owner); return f ? V(f.at.x, f.top + 0.15, f.at.z) : null; }
    return gold.spot ? V(gold.spot.x, gold.spot.y + 0.62, gold.spot.z) : null;
  }

  // Runden settes inn i topplista. Svarer ja når det er en rekord.
  enlisted() {
    const { me } = this;
    const record = beat('duell', { score: me.score });
    enter('duell', { score: me.score, bonked: me.bonked, bonks: me.bonks });
    return record;
  }

  ends({ table, awards }) {
    const { game, me } = this;
    this.later = null; // skiltet sier hvem som vant, så ingenting skal stå foran det
    this.cheers = 5;
    this.out = 0;
    const record = this.enlisted();
    this.best = Math.max(this.best, me.score);
    const { match } = this;
    const won = match.teams ? match.ahead === me.side : table[0] === me;
    this.last = { table, awards, record, ...(match.teams && { ahead: match.ahead, tally: match.lives && match.lasts(1) !== match.lasts(2) ? [0, match.lasts(1), match.lasts(2)] : [...match.tally], teams: [...match.players.values()].map((p) => ({ id: p.id, name: p.name, side: p.side, score: p.score })).sort((a, b) => b.score - a.score) }) };
    game.sound.once('horn');
    if (won || record) game.sound.once('jubel');
    // Skiltet kommer til deg.
    const { head, forward } = game;
    const way = Math.atan2(forward.x, forward.z);
    let best = null;
    // Helst et sted uten stolper og kasser mellom deg og skiltet, og ikke på den andre siden av kanten på et loft.
    const under = (q) => this.roof(q.x, q.z) - this.floor(q.x, q.z) < 2.6;
    const seen = (p, side) => [-1, -0.6, -0.25, 0.25, 0.6, 1].map((s) => ({ x: p.x + s * side[0], z: p.z + s * side[1] })).every((q) => this.apes.clear(head, q) && under(q) === under(head));
    for (const open of [true, false]) for (const off of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, 3.1]) for (const far of [2.6, 2]) {
      const p = { x: head.x + Math.sin(way + off) * far, z: head.z + Math.cos(way + off) * far };
      const side = [Math.cos(way + off) * 1.1, -Math.sin(way + off) * 1.1];
      if (!best && (!open || seen(p, side)) && [-1, 0, 1].every((s) => this.apes.free(p.x + s * side[0], p.z + s * side[1]) && !this.bane.wallsBetween(head.x, head.z, p.x + s * side[0], p.z + s * side[1]))) best = p;
    }
    best ??= this.ground.sign;
    const aside = Math.atan2(best.x - head.x, best.z - head.z) - way;
    if (!game.inVR && Math.cos(aside) < 0.85) game.say(match.teams ? (match.ahead ? (won ? 'YOUR TEAM WINS!' : `${SIDES[match.ahead].name} WINS!`) : 'A DRAW!') : table[0] === me ? `YOU WIN!\n${me.score} points` : `${table[0].name} wins!\nYou: number ${table.indexOf(me) + 1} of ${table.length}`, 5); // skiltet står utenfor bildet
    this.stand(best, head);
    this.sign.want = 1;
    for (const b of this.apes.bots) if (b.act?.name === 'bonked' || b.away) this.apes.enter(b, this.apes.free(this.around.x, this.around.z) ? { ...this.apes.near(this.around) } : this.places[0]);
    if (me.down > 0) me.down = 0;
    this.arm();
  }

  // --- Hvert bilde ---

  update(delta) {
    const { game, match, me } = this;
    const { blaster, head } = game;
    this.clock += delta;
    if (!blaster.owned && !this.unarmed) this.arm(); // oppdraget rydder våpnene når banen åpnes
    air.uTime.value += delta;
    this.net.update(delta);
    this.look(delta);
    this.gate(delta);
    // Pistolen har sitt eget magasin. Reglene får bare vite hvor mye som er igjen til sammen.
    if (match.isGold('you') && blaster.rounds !== undefined) blaster.rounds = Math.max(blaster.rounds, 8);
    if (match.state !== 'runde' && blaster.rounds !== undefined && blaster.spare < 8) blaster.spare = 8;
    if (blaster.rounds !== undefined) { const have = blaster.rounds + blaster.spare; if (have < me.rounds) me.fired += me.rounds - have; me.rounds = have; }
    this.gathers(delta);
    this.waits(delta);
    this.net.tick(game.trip && match.state === 'teller' && !this.net.company ? 0 : delta);
    this.look(0);
    if (this.playing) this.gather(); else this.offer = null;
    for (const b of this.apes?.bots ?? []) {
      if (!this.net.leads || match.state !== 'runde' || !match.up(b.name)) continue;
      for (const s of match.spots) if (s.away <= 0 && gap(s, b) < 0.75 && level(s, b.chimp.ground) && this.apes.uses(s)) match.take(b.name, s);
      if (match.gold && !match.gold.owner && match.gold.spot && gap(match.gold.spot, b) < 0.75 && level(match.gold.spot, b.chimp.ground)) match.takeGold(b.name);
    }
    this.hauls();
    // Ligger du godt an, sikter de litt bedre på deg. Ligger du bak, bommer de mer.
    if (this.apes) {
      const first = Math.max(0, ...match.table.filter((p) => p !== me).map((p) => p.score));
      this.apes.ease = THREE.MathUtils.clamp(1 + 0.1 * (first - me.score), 0.8, 1.9);
      this.apes.update(delta);
      this.throws.update(game.trip ? 0 : delta);
      this.arms.rockets.fly(delta);
      const glow = this.goldAt;
      this.pickups.update(delta, match.state === 'runde', glow && !match.isGold('you') ? { at: glow, held: Boolean(match.gold.owner) } : null, head, me);
    }
    this.wave(delta);
    this.bubbles?.update(delta);
    if (this.site) { const { bomb } = match; const owner = bomb?.owner && match.get(bomb.owner); this.site.update(delta, match.state === 'runde', this.bombAt, Boolean(owner), owner ? 3 - owner.side : 0, owner === me, head); }
    this.due = Math.max(0, (this.due ?? 0) - delta);
    this.beam?.update(delta, this.due > 0, match.state === 'runde' && match.spots.some((s) => s.big && s.away <= 0));
    this.net.watch();
    this.shine(delta);
    this.marks.update(delta);
    this.sting.update(delta);
    if (this.later && (this.later.left -= delta) < 0) { game.say(this.later.words, 3); this.later = null; }
    this.gauge.update(match.state === 'runde' && me.down <= 0 && !this.unarmed && !this.harmless, me, match.isGold('you'), this.arms?.list ?? [], this.arms?.held, this.throws?.ready(this.arms?.held) ?? true);
    this.standing.update(delta, this.ranked, this.tally());
    this.cheers = Math.max(0, this.cheers - delta);
    this.reads();
    this.sign.update(delta);
    this.coach(delta);
    this.board.update(delta);
    this.gallery?.update(delta);
  }

  // Portalen hjem står inne på banen. Midt i runden må du gå rett inn i den eller stå der et øyeblikk, så du ikke forsvinner fordi du løp forbi.
  gate(delta) {
    const { game, bane, home } = this;
    const near = gap({ x: (home.x + 0.5) * CELL, z: (home.y + 0.5) * CELL }, game.head) < 1.1;
    this.doorway = near ? (this.doorway ?? 0) + delta : 0;
    const stays = game.inVR ? 1.5 : 4; // på skjerm løper folk lett inn i den
    if (!game.inVR && this.match.state === 'runde' && this.doorway > 0.4 && this.doorway - delta <= 0.4) game.say('Leaving the game!\nStep out to stay.', 3);
    const open = this.match.state !== 'runde' || this.doorway > stays;
    if (open !== bane.things.includes(home)) bane.things = open ? [...bane.things, home] : bane.things.filter((t) => t !== home);
  }

  // Du går bort til det, og så har du det. I brillene kan du også strekke ut en hånd.
  gather() {
    const { game, match } = this;
    const hands = game.inVR ? Object.values(game.hands()).map((h) => h.position) : [];
    const floor = this.floor(game.head.x, game.head.z);
    const near = (s) => (gap(s, game.head) < (game.inVR ? 0.8 : 1.2) && level(s, floor)) || hands.some((h) => gap(s, h) < 0.4 && h.y > s.y - 0.1 && h.y < s.y + 1.4);
    let offer = null;
    for (const s of match.spots) {
      if (s.away > 0 || !near(s)) continue;
      if (match.other(this.me, GIVES[s.kind]) && !s.big) offer = s; else this.net.pickUp(s);
    }
    if (offer && offer !== this.offer) this.marks.show(V(offer.x, offer.y + 0.6, offer.z), `${game.inVR ? 'A' : 'F'}: ${FOUND[offer.kind].replace('!', '')}`, GLOWS[offer.kind], game.head, { big: 0.9, long: 1.8 });
    this.offer = offer;
    if (match.gold && !match.gold.owner && match.gold.spot && near(match.gold.spot)) this.net.pickGold();
    if (match.bomb && !match.bomb.owner && match.bomb.spot && near(match.bomb.spot)) this.net.pickBomb();
  }

  // Du er dunket. Etter et øyeblikk blir det mørkt, og du kommer inn igjen et annet sted.
  waits(delta) {
    const { game, match } = this;
    if (this.out <= 0) return;
    this.out -= delta;
    if (this.out > 0 || game.trip || match.state !== 'runde') return;
    const place = match.spawn(this.places, this.foes('you').filter((f) => !f.down).map((f) => f.at), (a, e) => this.apes.clear(a, e));
    this.move(place);
  }

  // Akkurat på stedet, for midten av ruta kan være inne i en skrå vegg. Du ser mot midten av banen: 0 er mot mindre z, 1 mot større x, 2 mot større z og 3 mot mindre x.
  entry(place) {
    const [dx, dz] = [this.ground.middle.x - place.x, this.ground.middle.z - place.z];
    let turn = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0;
    // På skjerm er det tungt å snu seg, så der ser du aldri rett i en vegg.
    const open = (t) => [6, 4, 2.5].find((far) => this.apes.clear(place, { x: place.x + [0, far, 0, -far][t], y: place.y, z: place.z + [-far, 0, far, 0][t] })) ?? 0;
    if (!this.game.inVR && open(turn) < 4) turn = [0, 1, 2, 3].reduce((a, b) => (open(b) > open(a) ? b : a), turn);
    return { x: place.x / CELL - 0.5, y: place.z / CELL - 0.5, turn };
  }

  // Armene dine er av gull så lenge du er gullapen.
  shine() {
    const aura = this.game.me?.figure.uniforms.uAura?.value;
    if (!aura) return;
    const on = this.match.isGold('you');
    const team = !on && this.match.teams && SIDES[this.me.side]; // hendene dine har et skjær av lagfargen
    if (team) { const { r, g, b } = new THREE.Color(team.tone); aura.set(r, g, b).multiplyScalar(0.16); this.shone = true; return; }
    if (on) { const much = 0.4 + 0.1 * Math.sin(this.clock * 7); aura.set(much, 0.6 * much, 0.04 * much); } else if (this.shone) aura.set(0, 0, 0);
    this.shone = on;
  }

  // Stillingen øverst: alle med fargen de har på banen.
  tally() {
    const { match, me } = this;
    if (match.teams) {
      const rows = [me.side, 3 - me.side].map((s) => ({ id: `lag${s}`, name: s === me.side ? 'YOUR TEAM' : SIDES[s].name, score: match.lives ? match.lasts(s) : match.tally[s], colour: SIDES[s].tone, team: true }));
      return { rows: rows[1].score > rows[0].score ? rows.reverse() : rows, time: match.time, goal: this.goal, rule: match.lives ? 'LIVES LEFT' : match.bombs ? `${this.goal} BOOMS WIN` : null };
    }
    const tone = (p) => this.apes?.bots.find((b) => b.name === p.id)?.tone ?? this.net.pals.find((o) => o.name === p.id)?.tone;
    return { rows: match.table.map((p) => ({ id: p.id, name: p.name, score: p.score, you: p === me, colour: tone(p), ...(match.lives && { lives: match.left(p) }) })), time: match.time, goal: this.goal, most: match.lives };
  }

  // Alle som er med, slik skiltet viser dem: deg først, så vennene og apene.
  get crew() {
    const side = (id) => this.match.get(id)?.side ?? 0;
    if (this.match.teams) return this.lineup().map((c) => ({ ...c, side: side(c.id), tone: SIDES[side(c.id)]?.tone ?? c.tone }));
    return this.lineup();
  }

  lineup() {
    const mine = { id: 'you', name: 'You', figure: current(), tone: LEAF, you: true };
    const pals = this.net.pals.map((p) => ({ id: p.name, name: p.title, figure: p.guest?.look?.beast ?? p.guest?.look?.ape, tone: p.tone }));
    return [mine, ...pals, ...(this.apes?.bots ?? []).map((b) => ({ id: b.name, name: b.name, figure: b.who.ape, tone: b.tone }))];
  }

  get harmless() { return false; } // der ingen kan bli truffet, trengs det ingen hjerter

  // Om stillingen står øverst nå.
  get ranked() { return this.match.state === 'runde' && this.mode === 'duell'; }

  reads() {
    const { sign, last, match, game } = this;
    if (!sign.want) return;
    const again = this.cheers <= 0;
    const leader = leaderOf('duell');
    const go = this.picked === this.ground.key ? null : nameOf(this.picked);
    const { muster } = this;
    const wait = muster && !go ? { left: Math.max(0, Math.ceil(muster.left)), me: muster.ids.has('you'), names: this.net.pals.filter((p) => muster.ids.has(p.name) !== muster.ids.has('you')).map((p) => p.title) } : null;
    const seen = wait ? `k${JSON.stringify(wait)}` : go ? `g${go}` : last ? `r${again}` : `w${game.inVR}${leader?.who}${leader?.text}${this.best}${this.crew.map((c) => c.figure + c.name + (c.side ?? ''))}`;
    if (seen === sign.seen) return;
    sign.seen = seen;
    if (wait) sign.gather(wait, game.inVR); else if (go) sign.travel(go, game.inVR); else if (last) sign.result(last.table, last.awards, this.me, last.record, again, game.inVR, this.crew, last.teams && last); else if (match.teams) sign.sides(this.crew, game.inVR, { goal: this.goal, lives: this.lives, bombs: match.bombs }); else sign.welcome(this.best, leader, game.inVR, this.goal, this.crew, this.lives);
  }

  // --- Det resten av spillet spør om ---

  // Samleboka ser etter hva du har brukt.
  get nuts() { return this.throws; }

  get gun() { return this.arms?.rockets; }

  get lines() {
    const { match, me } = this;
    if (match.state !== 'runde') return [this.game.inVR ? 'Shoot' : named('CLICK'), 'the sign'];
    const place = match.table.indexOf(me) + 1;
    return [`${['1st', '2nd', '3rd', '4th', '5th'][place - 1]}  ${me.score}`, `${Math.floor(match.time / 60)}:${String(Math.floor(match.time % 60)).padStart(2, '0')}`];
  }

  get below() { return this.match.isGold('you') ? 'Coconut king!' : this.best ? `Best ${this.best}` : 'Points'; }

  get mood() {
    const { match } = this;
    const on = match.state === 'runde';
    const part = 1 - match.time / this.law.time;
    return { tension: on ? 0.55 + 0.35 * part : 0.15, hunted: on && (match.time < 30 || Boolean(match.gold?.owner)), heat: on ? Math.min(1, 0.35 + 0.45 * part + (match.gold?.owner ? 0.3 : 0)) : 0.1 };
  }

  lose() { return false; }

  reset() {}

  leave() {
    const { game } = this;
    // Går du midt i runden, teller det du rakk. Skytebanen har ingen runder.
    if (this.mode === 'duell' && this.match.state === 'runde' && this.me.score > 0) this.enlisted();
    this.gone = true;
    this.net.dispose();
    this.throws?.dispose();
    this.arms?.dispose();
    this.apes?.dispose();
    this.pickups?.dispose();
    this.bubbles?.dispose();
    this.flags?.dispose();
    this.site?.dispose();
    this.beam?.dispose();
    this.slings?.dispose();
    this.marks.dispose();
    this.gauge.dispose();
    this.standing.dispose();
    this.sign.dispose();
    this.board.dispose();
    this.gallery?.dispose();
    game.targets = [];
    if (this.shone) game.me?.figure.uniforms.uAura.value.set(0, 0, 0);
    giveBack(this.quest);
  }
}
