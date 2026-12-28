// Build to survive: forsvar gullkokosnøtten fra en borg i trærne. Monstrene kommer i korte bølger langs tre stier.
// Du slåss med klubbe og bue, slipper stokkene i portene, og bruker bananene du tjener på feller og tårn. Etter hver bølge velger du én forbedring.
// Borgen og stiene er i borg.js, feller og tårn i forsvar.js, monstrene i horde.js, kortene i kort.js og buen i bambusbue.js.
import * as THREE from 'three';
import { Archery } from './bambusbue.js';
import { CELL } from './bane.js';
import { BASE, CORE, LANES, TORCHES, VINES, castle } from './borg.js';
import { CastleNet } from './borgnett.js';
import { SHAPES } from './byggedeler.js';
import { rich } from './dagslys.js';
import { Defence } from './forsvar.js';
import { note } from './funn.js';
import { Secret } from './hemmelig.js';
import { FIRST, Horde } from './horde.js';
import { Hut } from './hytte.js';
import { Marks } from './kokos.js';
import { Cards } from './kort.js';
import { beat, giveBack, setAside } from './moduser.js';
import { did } from './oppgaver.js';
import { Pile, air, grit } from './ruinlys.js';
import { Slings } from './slenge.js';
import { gap, shuffled } from './smaatt.js';
import { Bounce } from './sprett.js';
import { Race } from './rekordjakt.js';
import { enter, openList } from './toppliste.js';
import { MUSHROOMS, wildMap } from './villmark.js';
import { Nightfall } from './villnatt.js';
import { Critters } from './villdyr.js';
import { Gathering, Stuff } from './villsanking.js';
import { Plank } from './villskilt.js';
import { night } from './villstoff.js';
import { livesOf } from './nivaa.js';
import { livesIn } from './valg.js';

const KEY = 'overlev';
const GATE = { x: 21, y: 31, turn: 2 };
const START = { x: 14, y: 39, turn: 0 }; // på bakken, med gullkokosnøtta rett foran deg
const PURSE = 60;         // bananene du begynner med
const BONUS = [12, 3];    // det du får for en bølge, og så mye mer for hver
const MINE = 1;           // ekstra når det var du som slo den
const CHAIN = [3, 4];     // slår du så mange på så mange sekunder, får du mer
const WHOLE = 100;        // så mye tåler kokosnøtten
const MEND = 12;          // sekunder uten et slag før du får et hjerte tilbake
const SAFE = 1.4;         // sekunder du er i fred etter et slag
const AWAKE = 5;          // sekunder du er i fred når du har vært nede
const DOWN = 10;          // så mye mister kokosnøtten når du går i bakken
const [READY, PAUSE] = [30, 16]; // sekunder før den første bølgen, og mellom de andre
const ASKED = 9;          // sekunder kortene er framme når du ber om dem midt i en bølge
const CALLS = 7;          // sekunder Mango viser deg kokosnøtten når den blir spist på
const LOOK = 11;          // så langt unna kan du sette noe på en plass
const [SHADE, NIGHT, DAWN] = [2, 5, 6]; // stegene i DAY i villnatt.js

// Forbedringene. most er hvor mange ganger du kan ta den.
const PERKS = [
  { key: 'club', art: 'club', name: 'BIG CLUB', note: 'Hit harder', most: 3, take: (c) => { c.boost.club += 0.8; } },
  { key: 'spear', art: 'spear', name: 'STONE SPEAR', note: 'Longer reach', most: 1, take: (c) => { c.gathering.sharpen(); c.boost.club += 0.5; } },
  { key: 'bow', art: 'bow', name: 'STRONG BOW', note: 'Arrows hurt more', most: 3, able: (c) => c.archery.known, take: (c) => { c.boost.bow += 1; } },
  { key: 'fire', art: 'fire', name: 'FIRE ARROWS', note: 'They burn!', most: 2, able: (c) => c.archery.known, take: (c) => { c.boost.fire += 3.5; } },
  { key: 'rate', art: 'speed', name: 'FAST TOWERS', note: 'Shoot faster', most: 3, take: (c) => { c.boost.rate *= 1.3; } },
  { key: 'traps', art: 'spikes', name: 'SHARP TRAPS', note: 'Traps work better', most: 3, take: (c) => { c.boost.traps *= 1.5; } },
  { key: 'logs', art: 'log', name: 'QUICK LOGS', note: 'Ready sooner', most: 2, take: (c) => { c.boost.reload *= 0.6; } },
  { key: 'heart', art: 'heart', name: 'MORE HEART', note: 'One extra heart', most: 3, take: (c) => { c.most++; c.hearts = c.most; } },
  { key: 'heal', art: 'nut', name: 'FIX COCONUT', note: 'Heals 40', most: 99, able: (c) => c.health < WHOLE - 15, take: (c) => { c.health = Math.min(WHOLE, c.health + 40); } },
  { key: 'bananas', art: 'bananas', name: 'BANANAS', note: '40 right now', most: 99, take: (c) => { c.bananas += 40; } },
];

// Det du får vite første gang et nytt slag kommer.
const NEWS = { kryper: 'Climbers!\nThey jump over walls.', stor: 'Big ones!\nWatch out for rocks.', hornet: 'Horned ones!\nHit them yourself.', kjempe: 'THE GIANT!\nDrop the logs on it!' };

export const map = () => wildMap({ name: 'Build to survive', key: KEY, start: START, gate: GATE, chapter: (quest) => new Survival(quest) });

export class Survival extends Secret {
  constructor(quest) {
    const { bane } = quest;
    bane.trunks = [];
    super(quest, { hello: '', nuggets: [], slings: { list: VINES, ...bane.vines } });
    this.hello = 'Guard the golden coconut!\nLook at a plate to build.';
    setAside(quest);
    openList(KEY);
    // Det mørkner mens bølgene kommer, og blir morgen når kjempen er slått.
    this.night = new Nightfall(this, (step) => (step === NIGHT ? 0 : step >= DAWN || step === 0 ? 3 : 0.42));
    this.night.told = true;
    this.stuff = new Stuff({ kept: false });
    this.hut = new Hut(this, { size: 0 }, this.stuff, { kept: false, first: BASE });
    this.gathering = new Gathering(this, this.stuff, { idle: true });
    this.core = { ...CORE, h: bane.earth(CORE.x, CORE.z) };
    this.group.add(castle(bane.scenery));
    this.clear();
    this.net = new CastleNet(this);
    this.horde = new Horde(this, {
      net: this.net,
      hut: this.hut, core: this.core, onCore: (much, foe) => this.bitten(much, foe), onPlayer: (foe) => this.wounded(foe), onFell: (foe) => this.beaten(foe),
      wallAt: (foe) => this.defence.wallAt(foe), onWall: (wall, much) => this.defence.batter(wall, much),
    });
    this.boost = {};
    this.defence = new Defence(this, { horde: this.horde, purse: this, boost: this.boost, net: this.net });
    this.archery = new Archery(this, { horde: this.horde, onHit: (foe, way, full, at) => this.shot(foe, way, full, at) });
    this.cards = new Cards(this.game, this.group);
    this.marks = new Marks(this.group);
    this.race = new Race(this.game, this.group, KEY, { value: (r) => r.felled ?? 0 });
    this.critters = new Critters(this, { herd: false });
    this.plank = new Plank(this.game, this.group);
    this.bounce = new Bounce(this.game, bane, {
      targets: [...bane.all].filter((t) => t.bounce),
      hit: ({ x, z }) => { const i = MUSHROOMS.findIndex(([a, b]) => a === x && b === z); if (i >= 0) bane.scenery.mushrooms.hit(i, air.uTime.value); },
    });
    this.makeCore();
    this.relamp();
    this.begin();
  }

  // Det som står så langt borte at trærne skjuler det, tegnes ikke. Da er det plass til flere monstre.
  clear() {
    for (const o of this.game.world.group.children) {
      const [kind, i] = o.name.split(' ');
      if ({ rock: 2, wood: 1, bark: 3, leaf: 3 }[kind] <= Number(i) || ['leaf 2 0', 'bark 2 0'].includes(o.name)) o.visible = false;
    }
    for (const n of [1, 2]) this.gathering.kinds[n].mesh.visible = false;
    this.night.gong.visible = false;
    const { king, parrots, pollen } = this.bane.scenery;
    for (const o of [king, parrots.group, pollen]) o.traverse((q) => q.layers.disableAll());
  }

  // --- Kokosnøtten ---

  makeCore() {
    const { plank } = this.bane.scenery;
    const p = new Pile();
    // En stubbe med et rede av bambus og blader på, og kokosnøtten oppi.
    p.tube([0, -0.55, 0], [0, 0.06, 0], 0.62, [1.1, 0.7, 0.36], 14, 0.55);
    p.tube([0, 0.05, 0], [0, 0.07, 0], 0.5, [2.1, 1.6, 1.0], 14);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; p.tube([Math.cos(a) * 0.5, 0.07 + 0.05 * (i % 2), Math.sin(a) * 0.5], [Math.cos(a + 0.62) * 0.5, 0.14 + 0.05 * (i % 2), Math.sin(a + 0.62) * 0.5], 0.045, i % 3 ? [1.35, 1.1, 0.5] : [0.8, 1.2, 0.4], 7); }
    const nest = p.mesh(rich(grit(plank, { pale: 0.86, bright: 2.7 }), { relief: 0.02, moss: 0.05, worn: 0.25 }));
    const g = new Pile();
    SHAPES.gull(g);
    const gold = g.geometry();
    gold.computeBoundingBox();
    const size = gold.boundingBox.getSize(new THREE.Vector3());
    const big = 1.35 / Math.max(size.x, size.y, size.z);
    this.nut = new THREE.Mesh(gold, rich(grit(plank, { pale: 1, bright: 3.4 }), { relief: 0.004, moss: 0, worn: 0.05 }));
    this.nut.scale.setScalar(big);
    this.nut.position.y = 0.82;
    this.statue = new THREE.Group();
    this.shaft = shaft();
    this.statue.add(nest, this.nut, this.shaft);
    this.bar = bar();
    this.bar.position.y = 1.85;
    this.statue.position.set(this.core.x, this.core.h + 0.5, this.core.z);
    this.statue.add(this.bar);
    this.group.add(this.statue);
    // Kjempen har også en strek.
    this.rage = bar(1.5);
    this.rage.visible = false;
    this.group.add(this.rage);
  }

  sway(delta) {
    const { game, rage } = this;
    this.shiver = Math.max(0, (this.shiver ?? 0) - delta * 2.5);
    this.nut.rotation.y = this.time * 0.5;
    this.nut.rotation.z = 0.2 * this.shiver * Math.sin(this.time * 34);
    this.shaft.rotation.y = Math.atan2(game.head.x - this.core.x, game.head.z - this.core.z);
    fill(this.bar, this.health / WHOLE, delta, this.shiver, game.head);
    const boss = this.horde.foes.find((f) => f.there && f.breed.boss);
    rage.visible = Boolean(boss);
    if (!boss) return;
    rage.position.copy(boss.middle()).y += 1.15 * boss.size;
    fill(rage, boss.life / boss.full, delta, boss.m.hurt, game.head);
    // Når den er halvveis, roper den på hjelp.
    if (boss.life > boss.full / 2 || boss.called) return;
    boss.called = true;
    boss.m.voice.once('uhyre', 1.6);
    if (!this.net.follows) this.horde.queue.push('liten', 'liten', 'liten', 'liten');
    game.say('It calls for help!', 2.5);
  }

  // Kokosnøtten står under dekket du begynner på. Mango flyr dit til du har sett den, og hver gang den blir spist på.
  point(delta) {
    const { game, core } = this;
    const at = (this.mango ??= new THREE.Vector3(core.x, core.h + 2.7, core.z));
    if (!this.found) {
      const seen = this.nut.getWorldPosition(new THREE.Vector3()).sub(game.head);
      if (seen.length() < 10 && seen.normalize().dot(game.forward) > 0.95) this.stared = (this.stared ?? 0) + delta;
      this.found = this.stared > 1;
    }
    this.call = gap(game.head, core) < 4 ? 0 : Math.max(0, (this.call ?? 0) - delta);
    game.beckon = !this.over && !game.trip && (!this.found || this.call) ? at : null;
  }

  // Første gang monstrene er på vei, får du vite at du har en bue.
  arm() {
    const { game, archery } = this;
    if (archery.known || this.taught || this.state !== 'bølge' || game.note.visible || !this.horde.near(game.head, 16)) return;
    this.taught = true;
    game.say(game.inVR ? 'Press X for your bow!' : 'Press G for your bow!', 3);
  }

  bitten(much, foe = null) {
    if (this.over || this.health <= 0) return;
    if (this.net.asks('nede', { m: much })) return;
    this.health = Math.max(0, this.health - much);
    this.nibbled(foe);
    if (this.health <= 0) this.lost();
  }

  // Den ble spist på.
  nibbled(foe = true) {
    this.shiver = 1;
    const { core, game } = this;
    if (foe) game.sound?.from('bit', [core.x, core.h + 0.8, core.z], { level: 1, rate: 0.9 + 0.2 * Math.random(), reach: 8 });
    if (this.health > 0 && this.time - (this.warned ?? -99) > 14) { this.warned = this.time; this.call = CALLS; game.say('They are eating the coconut!', 2.5); }
  }

  // --- Runden ---

  begin() {
    if (this.net.leads) this.net.run = 1 + Math.floor(Math.random() * 1e6);
    this.most = livesIn('overlev', livesOf); // så mange slag tåler du før du går i bakken
    Object.assign(this, { waves: 0, health: WHOLE, hearts: this.most, bananas: PURSE, state: 'pause', left: READY, played: 0, over: false, calm: 0, hit: 0, warned: -99, asked: 0, perks: {}, offer: null, streak: [], better: false });
    Object.assign(this.boost, { club: 0, bow: 0, fire: 0, rate: 1, traps: 1, towers: 1, reload: 1 });
    this.horde.clear();
    this.horde.felled = 0;
    this.horde.lanes = [];
    this.horde.plot(1);
    this.defence.reset();
    this.archery.reset();
    if (this.gathering.sharp) this.gathering.sharpen(false);
    this.cards.hide();
    this.night.jump(SHADE);
  }

  send() {
    const wave = this.waves + 1;
    this.horde.send(wave);
    this.open(wave, Object.keys(NEWS).find((k) => this.horde.queue.includes(k) && !this.met?.has(k)));
    this.net.stated = 0;
  }

  // Bølgen begynner. news er et slag som ikke har vært her før.
  open(wave, news) {
    const { game } = this;
    Object.assign(this, { state: 'bølge', asked: 0, offer: null, fresh: news });
    this.cards.hide();
    game.sound?.once('horn');
    const fresh = Object.hasOwn(NEWS, news ?? '') ? news : null;
    if (fresh) (this.met ??= new Set()).add(fresh);
    game.say(fresh ? NEWS[fresh] : `Wave ${wave}\nHere they come!`, 4);
  }

  // Bølgen er over når den siste er slått.
  survived() {
    const { game } = this;
    this.waves++;
    const gift = BONUS[0] + BONUS[1] * this.waves;
    Object.assign(this, { state: 'pause', left: PAUSE, asked: 0, bananas: this.bananas + gift, hearts: this.most });
    this.better = beat(KEY, { night: this.waves }) || this.better;
    this.cards.hide();
    did('overlevd', this.waves);
    this.defence.mend();
    this.horde.plot(this.waves + 1);
    game.sound?.once('jubel');
    const saved = this.waves % FIRST === 0;
    if (saved) { this.night.jump(DAWN); this.health = Math.min(WHOLE, this.health + 30); }
    game.say(saved ? 'You beat the giant!\nThe coconut is safe... for now.' : `Wave ${this.waves} done!\n+${gift} bananas. Pick one!`, 4.5);
    const able = PERKS.filter((p) => (this.perks[p.key] ?? 0) < p.most && (!p.able || p.able(this)));
    this.offer = shuffled(able).slice(0, 3).map((p) => ({ ...p, can: true }));
    this.offered = 2.4;
  }

  // En venn tok et kort som gjelder borgen.
  shares(key, name) {
    const perk = PERKS.find((p) => p.key === key);
    perk.take(this);
    this.game.say(`${name}: ${perk.name}!`, 1.8);
  }

  choose(perk) {
    const { game } = this;
    this.net.picks(perk.key);
    perk.take(this);
    this.perks[perk.key] = (this.perks[perk.key] ?? 0) + 1;
    this.offer = null;
    this.cards.hide();
    game.sound?.once('nokkel');
    game.say(`${perk.name}!`, 1.8);
  }

  lost() {
    const { game, waves } = this;
    if (this.net.leads) this.net.all('tapt', { w: waves });
    this.over = true;
    this.cards.hide();
    game.sound?.from('kroppsfall', [this.core.x, this.core.h, this.core.z], { level: 1.3, rate: 0.6, reach: 9 });
    const place = this.list();
    const words = `${this.better ? 'New record!' : place ? `Number ${place} on the list!` : 'They ate the coconut!'}\n${waves} ${waves === 1 ? 'wave' : 'waves'}. Try again!`;
    // Alt begynner på nytt mens det er mørkt.
    this.safe = this.starting;
    this.fall();
    this.after = () => { this.begin(); game.say(words, 6); };
  }

  list() { return enter(KEY, { night: this.waves, felled: this.horde.felled, time: this.played }); }

  // Noen slo deg, eller en stein traff.
  wounded(foe) {
    const { game } = this;
    if (this.hit > 0 || this.over || game.trip) return;
    this.hit = SAFE;
    this.calm = 0;
    this.hearts--;
    game.shudder?.(1, 200);
    const { x, y, z } = game.head;
    game.sound?.from('stot', [x, y - 0.3, z], { level: 1, rate: 0.8, reach: 3 });
    if (this.hearts > 0) { game.say(this.hearts === 1 ? 'One heart left!\nGet away!' : `${this.hearts} hearts left`, 2); return; }
    if (foe) foe.rest = 2;
    this.hearts = this.most;
    this.safe = this.starting;
    this.fall('Knocked out!');
    this.hit = AWAKE;
    if (!game.inVR) this.horde.peace = AWAKE + 2; // på skjerm rekker du å se deg om før noen går mot deg igjen
    this.bitten(DOWN);
  }

  beaten(foe) {
    const { breed } = foe;
    const mine = ['du', 'ild', 'stokk'].includes(foe.by);
    const pay = breed.pays + (mine ? MINE : 0);
    if (mine) this.streak = [...this.streak.filter((t) => this.time - t < CHAIN[1]), this.time];
    const combo = mine && this.streak.length >= CHAIN[0]; // flere på rad gir mer
    if (combo) this.streak = [];
    this.bananas += pay + (combo ? 5 : 0);
    this.net.all('falt', { i: this.horde.foes.indexOf(foe), p: pay, m: mine, c: combo, x: foe.way?.x ?? null, z: foe.way?.z ?? null });
    this.reward(foe, pay, mine, combo);
  }

  reward(foe, pay, mine, combo) {
    const { x, z, h } = foe;
    const { game } = this;
    note(`monster-${foe.kind}`); // til samleboka
    this.marks.show(new THREE.Vector3(x, h + 1.4 * foe.size, z), `+${pay}`, mine ? '#ffe27a' : '#e6d9b8', game.head);
    if (!combo) return;
    this.marks.show(new THREE.Vector3(x, h + 2.1 * foe.size, z), 'COMBO +5', '#8dfbe0', game.head);
    game.sound?.once('ping');
  }

  // Treff med klubba: stedet det traff, og veien det svingte.
  smite(at, way, far, force) {
    const foe = this.horde.at(at, far);
    if (!foe) return false;
    const push = new THREE.Vector3(way.x, 0, way.z).normalize();
    foe.hurt((1.2 + this.boost.club) * (force > 1.1 ? 1.5 : 1), push, 1.2);
    this.struck(at);
    this.game.struck?.(foe.life, foe.full);
    this.game.shudder?.(0.9, 90, 'R');
    return true;
  }

  shot(foe, way, full, at) {
    if (this.boost.fire) foe.burning = this.boost.fire;
    foe.hurt((full ? 2 : 1.2) + this.boost.bow, way, 0.9);
    this.struck(at);
    this.game.struck?.(foe.life, foe.full);
  }

  struck(at) {
    this.game.spark?.(at, 6);
    this.game.sound?.from('kokos', at.toArray(), { level: 1, rate: 0.8, reach: 5 });
  }

  // --- Det resten av spillet spør om ---

  get mood() {
    const fight = this.state === 'bølge' && !this.over;
    return { tension: fight ? 0.6 : 0.2 + 0.15 * night.value, hunted: fight && this.horde.near(this.game.head, 13), heat: Math.min(1, this.waves / 6) };
  }

  get lines() {
    const purse = `${this.bananas} bananas`;
    if (this.state === 'bølge') return [`Wave ${this.waves + 1}   ${purse}`, `${this.horde.left} left`];
    return [`${purse}`, this.offer ? 'Pick one!' : `Wave ${this.waves + 1} in ${Math.ceil(this.left)}`];
  }

  // Hjertene er livene på klokka.
  get hearts() { return this.quest.lives; }

  set hearts(n) { this.quest.lives = n; }

  // Er det noen å slå på i nærheten?
  get wary() { return this.state === 'bølge' && !this.archery.drawn && !this.cards.open && this.horde.near(this.game.head, 12); }

  armedWith() { return this.archery.drawn; }

  get shut() { return ''; }

  get done() { return null; }

  // Huskene i den frie byggingen. Her er lianene faste.
  hang() {}

  relamp() { if (this.hut) this.night.relamp([...this.hut.lights, ...TORCHES]); }

  relit() { for (const f of this.horde?.foes ?? []) f.m.figure.samples = null; }

  rebuilt() {}

  built() {}

  // --- Knappene ---

  // A: send neste bølge med en gang, eller få fram kortene midt i en bølge.
  pressUse() {
    if (this.over || this.offer) return;
    if (this.state === 'bølge') { this.asked = this.asked ? 0 : ASKED; if (!this.asked) this.cards.hide(); return; }
    if (!this.net.asks('na')) this.rush();
  }

  // Evnen din når du er et monster, for A er opptatt.
  pressSwap() { return this.game.cast.roar(); }

  // Neste bølge med en gang.
  rush() { if (this.state === 'pause' && !this.over && this.horde.ready && this.played > 2) { this.bananas += Math.floor(this.left / 3); this.left = 0; } }

  pressNext() { this.archery.swap(); return true; }

  pressSwing() {
    if (this.game.inVR) return false;
    const card = this.cards.click();
    if (card >= 0) { this.take(card); return true; }
    const log = this.defence.handle();
    if (log && this.defence.pull(log)) return true;
    return this.archery.pull() || this.gathering.click();
  }

  // På skjerm er det klikket som også velger kort og drar i spaken.
  pressFire() { return this.game.inVR ? this.archery.pull() : this.pressSwing(); }

  // Et kort ble valgt.
  take(i) {
    if (this.offer) { this.choose(this.offer[i]); return; }
    const { spot } = this;
    if (!spot) return;
    if (this.defence.buy(spot, this.cards.list[i])) { this.cards.hide(); this.spot = null; this.rested = 0.7; } else this.cards.show(this.defence.cards(spot), null, this.cards.tag);
  }

  // Hvilke kort som henger foran deg nå.
  deal(delta) {
    const { cards, defence, game } = this;
    this.asked = Math.max(0, this.asked - delta);
    this.rested = Math.max(0, (this.rested ?? 0) - delta);
    const free = !this.over && !game.trip && !game.slings?.hanging;
    if (this.offer) {
      this.offered -= delta;
      defence.eyed = null;
      if (!free || this.offered > 0) { cards.hide(); return; }
      if (cards.left) cards.hide(); // de kommer etter deg
      if (!cards.open) cards.show(this.offer, null, 'valg');
      return;
    }
    if (!free || (this.state === 'bølge' && !this.asked)) { cards.hide(); defence.eyed = this.spot = null; return; }
    if (cards.open && (cards.left || gap(this.spot, game.head) > LOOK + 1)) { cards.hide(); this.spot = null; }
    const seen = this.rested ? null : defence.look(LOOK);
    if (!cards.open && seen) { this.spot = seen; cards.show(defence.cards(seen), { x: seen.x - game.head.x, z: seen.z - game.head.z }, `plass${seen.x}`); }
    defence.eyed = cards.open ? this.spot : null;
  }

  armed(delta, hands, camera) {
    this.deal(delta);
    const card = this.cards.update(delta, hands);
    if (card >= 0) this.take(card);
    if (this.game.inVR && !this.game.trip) this.defence.reach(hands);
    this.archery.carry(delta, hands, camera, this.cards.open);
    this.gathering.carry(delta, hands, camera, false);
    this.hut.update(delta, hands, camera);
  }

  update(delta) {
    const { game, bane } = this;
    bane.gather(game.head.x, game.head.z, game.inVR ? undefined : game.head.y);
    super.update(delta);
    this.bounce.update(delta);
    this.starting ??= { ...this.safe };
    this.night.update(delta);
    this.gathering.update(delta);
    this.marks.update(delta);
    this.race.race(delta, this.waves > 0 && !game.scare, this.horde.felled, { team: this.net.company });
    this.horde.update(delta);
    this.defence.update(delta);
    this.sway(delta);
    this.point(delta);
    this.arm();
    this.critters.update(delta);
    // Skiltet kommer når noe er nytt, og står framme når du er hos kokosnøtten.
    this.plank.update(delta, {
      lines: this.lines, hearts: Math.max(0, this.hearts), most: this.most, news: `${this.state} ${this.hearts} ${Math.ceil(this.health / 10)} ${this.state === 'pause' ? `${this.left < 6} ${this.bananas}` : this.horde.left}`,
      keep: gap(game.head, this.core) < 2.2,
    });
    this.hit = Math.max(0, this.hit - delta);
    // Det blir mørkt midt i fallet. Da settes alt opp på nytt.
    if (this.after && (!game.trip || game.trip.moved)) { this.after(); this.after = null; }
    if (this.over) return;
    this.played += delta;
    this.calm += delta;
    if (this.calm > MEND && this.hearts < this.most) { this.calm = 0; this.hearts++; }
    if (this.state === 'pause') {
      if (!this.net.choosing(delta)) this.left = Math.max(0, this.left - delta);
      if (!this.left && this.horde.ready && !this.net.follows) this.send();
    } else if (!this.horde.left && !this.net.follows) this.survived();
    this.quest.refresh?.();
  }

  leave() {
    this.game.beckon = null;
    if (!this.over) this.list();
    this.bane.tick = null;
    this.bounce.leave();
    this.night.leave();
    this.net.dispose();
    this.horde.dispose();
    this.archery.dispose();
    this.defence.dispose();
    this.cards.dispose();
    this.hut.dispose();
    this.gathering.dispose();
    this.marks.dispose();
    this.race.dispose();
    this.critters.dispose();
    this.plank.dispose();
    giveBack(this.quest);
    super.leave();
  }
}

// Lyset fra gullet. Det står som en søyle, så du ser hvor kokosnøtten er selv om et dekk er i veien.
function shaft() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 9).translate(0, 5.1, 0), new THREE.ShaderMaterial({
    uniforms: { uTime: air.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vUv; void main() {
      float x = abs(vUv.x - 0.5) * 2.0; float wide = 0.35 + 0.65 * vUv.y;
      float light = pow(max(0.0, 1.0 - x / wide), 1.6) * pow(1.0 - vUv.y, 1.3) * smoothstep(0.0, 0.03, vUv.y);
      light *= 0.85 + 0.15 * sin(uTime * 1.3 + vUv.y * 7.0);
      gl_FragColor = vec4(vec3(1.0, 0.68, 0.16) * light * 0.75, 1.0); }`,
  }));
  mesh.renderOrder = 12;
  return mesh;
}

// En strek som viser hvor mye som er igjen.
function bar(wide = 1.1) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, 0.13), new THREE.ShaderMaterial({
    uniforms: { uLeft: { value: 1 }, uHit: { value: 0 }, uWide: { value: wide } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uLeft, uHit, uWide; varying vec2 vUv; void main() {
      vec2 p = abs(vUv - 0.5) * vec2(uWide, 0.13); float edge = length(max(p - vec2(uWide * 0.5 - 0.065, 0.0), 0.0)); if (edge > 0.065) discard;
      vec3 full = mix(vec3(0.85, 0.16, 0.06), vec3(1.0, 0.72, 0.1), smoothstep(0.15, 0.6, uLeft));
      vec3 c = edge > 0.05 ? vec3(0.03, 0.02, 0.01) : vUv.x < 0.045 + 0.91 * uLeft ? full * (0.8 + 0.4 * vUv.y) + uHit * 0.5 : vec3(0.09, 0.06, 0.04);
      gl_FragColor = vec4(c, 0.95); }`,
  }));
  mesh.renderOrder = 13;
  return mesh;
}

function fill(mesh, left, delta, hit, head) {
  const { uLeft, uHit } = mesh.material.uniforms;
  uLeft.value += (left - uLeft.value) * Math.min(1, delta * 8);
  uHit.value = hit;
  mesh.lookAt(head.x, mesh.getWorldPosition(new THREE.Vector3()).y, head.z);
}
