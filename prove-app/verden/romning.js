// ESCAPE, det andre valget i portalen til Be the monster. Én er vakt, og de andre apene sitter i et bur. De skal finne to nøkkelkort, åpne portene og komme seg til båten.
// Vakten kaster nett. Den som blir fanget, havner i buret, og en venn kan snike seg tilbake og åpne det.
// Reglene står i romningsregler.js, øya i romningsoy.js, apene og vakten i romningsaper.js, porter og kort i romningsting.js, og vennene over nett i romningsnett.js. Tallene er ESCAPE i lett.js.
import * as THREE from 'three';
import { build } from './duellbaner.js';
import { Levels } from './duellhoyder.js';
import { Marks, decking } from './duellting.js';
import { Paths } from './duellvei.js';
import { newSeed } from './froe.js';
import { ESCAPE as E } from './lett.js';
import { clock, giveBack, setAside } from './moduser.js';
import { ASIDE } from './monsternett.js';
import { Fugitives, Keeper, Nets, covered, pace, sightline, web } from './romningsaper.js';
import { EscapeNet } from './romningsnett.js';
import { BOAT, CARDS, FENCE, GATES, PEN, ground } from './romningsoy.js';
import { Escape } from './romningsregler.js';
import { Cards, Works } from './romningsting.js';
import { guardKind } from './romningsvakt.js';
import { air, grit, picture, setMood } from './ruinlys.js';
import { Standing } from './stilling.js';
import { enter, openList } from './toppliste.js';
import { loadGuards } from './vakter.js';

const ME = 'du';
const V = (...a) => new THREE.Vector3(...a);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const { clamp } = THREE.MathUtils;
const WAITS = 12;                     // sekunder før det begynner med de apene som er kommet
const POST = { x: 32, z: 41.6 };      // her begynner vakten
const [TAKES, BOARDS] = [1.05, 2.5];  // så nær et kort og båten må du være
const [RUNS, STUCK] = [1.12, 0.04];   // farten din som vakt, og når du sitter i nettet
const SHOUT = { every: 9, far: 20 };  // som ape kan du rope, så vakten kommer dit du er
const cell = (v) => v / 2 - 0.5;

export async function map(portal = null) {
  const shared = /^romning:\d{1,6}$/.test(portal?.ground) ? portal.ground : `romning:${newSeed()}`;
  const bane = await build('romning');
  Object.assign(bane, { name: 'Escape', key: 'monsteret', shared });
  bane.chapter = (quest) => new Breakout(quest);
  const start = bane.things.find((t) => t.type === 'start');
  if (ASIDE[portal?.seat]) bane.arrival = { ...start, x: start.x + ASIDE[portal.seat] };
  return bane;
}

export class Breakout {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, me: ME, time: 0, horned: 0, shouted: 0, webbed: new Map(), webs: [], told: new Set(), dark: false, mate: { id: ME, you: true, x: 0, y: 0, z: 0, tempo: 0, heading: 0 } });
    this.home = bane.things.find((t) => t.type === 'portal');
    bane.raised = true;
    bane.eyes = () => game.aloft;
    setAside(quest);
    quest.lives = undefined; // her er det ingen liv
    openList('romning');
    setMood(bane.duel.mood);
    air.uDim.value = 1;
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    // Hullene i murene er for lave for vakten. Derfor er det to utgaver av det som er i veien.
    this.boxes = { ape: bane.furniture, guard: new Levels([...bane.furniture.boxes, ...bane.duel.plugs], bane) };
    const seenBy = (furniture) => Object.assign(Object.create(bane), { furniture });
    this.guides = { ape: new Paths(seenBy(this.boxes.ape)), guard: new Paths(seenBy(this.boxes.guard)) };
    this.rules = new Escape({ spots: CARDS, on: (what, data) => { this.net?.told(what, data); this.happens(what, data); } });
    this.rules.join({ id: ME, name: 'YOU', real: true });
    this.marks = new Marks(this.group);
    this.standing = new Standing(game, this.group);
    this.nets = new Nets(game, (at) => this.lands(at));
    this.nets.preys = () => (this.guards ? this.free.filter((o) => !covered(o.x, o.z, o.y)).map((o) => ({ at: V(o.x, o.y - 0.2, o.z), hidden: !this.sees(o) })) : []);
    this.nets.touches = (p) => this.near(p, 0.6) || bane.furniture.touches(p.x, p.y, p.z, 0.03);
    this.net = new EscapeNet(this); // venner over nett
    this.apes = new Fugitives(this, null);
    this.cards = new Cards(game, this.group);
    for (const m of game.monsters) m.banish();
    game.dress(null);
    game.sound.prepare?.('port', 'porttung', 'liv', 'alarm', 'horn', 'ping', 'knapp', 'gjennom', 'plaskstor', 'kast', 'metall');
    this.dressed = this.dress().catch((error) => { console.error(error); });
  }

  // Tårnet, portene og vakten. Lyset kommer først etter at kapittelet er laget.
  async dress() {
    const { game, bane: { duel } } = this;
    const { renderer } = game;
    const [planks, wall, file] = await Promise.all([picture('hus-gulv', { renderer, along: 4 }), picture('ruin-vegg', { renderer }), loadGuards()]);
    while (!game.figureLight && !this.gone) await new Promise((next) => setTimeout(next, 50));
    if (this.gone) return;
    this.group.add(decking(duel.decks, duel.fences, game.figureLight, planks, duel.slopes, duel.lofts, { flat: false }));
    this.works = new Works(game, this.group, grit(wall, { pale: 0.9, bright: 0.75, wet: 0.35 }), this.boxes);
    this.keeper = new Keeper(this, file);
    this.webs = Array.from({ length: 5 }, () => { const m = web(); this.group.add(m); return m; });
    for (const which of ['pen', 'gates']) this.works.set(which, true, true);
    game.cold = true;
  }

  get hello() { return ''; }
  get alone() { return true; }

  // --- Hvordan det står ---

  get mine() { return this.rules.get(ME); }
  get state() { return this.rules.state; }
  get guards() { return Boolean(this.mine?.guard) && ['klar', 'runde', 'ferdig'].includes(this.state); }
  get disguised() { return this.guards; }
  get playing() { return ['klar', 'runde'].includes(this.state); }
  get busy() { return Boolean(this.then || !this.works); }
  get caged() { return this.playing && this.mine.at === 'bur'; }

  // Alle som er med, slik de er på øya akkurat nå. Den som er vakt, har sin egen kropp.
  get everyone() { return [this.mate, ...this.apes.walkers, ...this.net.pals.filter((p) => p.here)]; }
  get free() { return this.everyone.filter((o) => { const p = this.rules.get(o.id); return p && !p.guard && p.at === 'fri'; }); }
  find(id) { return this.everyone.find((o) => o.id === id) ?? null; }

  // Vakten, enten den er deg, en venn eller styrt av spillet.
  get guardAt() {
    const { guard } = this.rules;
    if (!guard) return null;
    if (guard.id === ME) return this.mate;
    return this.net.pals.find((p) => p.id === guard.id) ?? (this.keeper?.on2 ? this.keeper : null);
  }

  get hunted() { return !this.guards && this.keeper?.on2 && this.keeper.after === ME && this.mine.at === 'fri'; }

  get speed() {
    if (this.guards) return this.rules.early || this.state !== 'runde' ? STUCK : RUNS;
    return this.mine?.at === 'nett' ? STUCK : undefined;
  }

  get lines() {
    const { rules, mine } = this;
    if (rules.state === 'hjem') return ['Escape', '...'];
    if (rules.state === 'klar') return ['Get ready', String(Math.max(0, Math.ceil(rules.wait)))];
    if (!this.playing) return ['Points', String(mine.score)];
    const what = this.guards ? (rules.early ? 'Wait' : 'Catch') : mine.at === 'ute' ? 'Out!' : this.caged ? 'Caught' : this.hunted ? 'Run!' : this.hides ? 'Hidden' : rules.open ? 'Boat!' : 'Search';
    return [what, clock(Math.ceil(rules.clock)), `Cards ${rules.read}/2`, String(mine.score)];
  }

  get below() { return `Round ${Math.max(1, this.rules.round)} of ${E.rounds}`; }
  get hurry() { return this.state === 'runde' && this.rules.clock <= 10; }
  get keys() { return this.state !== 'runde' ? [] : this.guards ? [['F', 'Net'], ['Z', 'Horn']] : this.mine.at === 'fri' ? [['F', 'Shout']] : []; }
  get theme() { return this.playing && !this.guards ? 'gjemsel' : 'monsteret'; }
  get mood() {
    const { rules } = this;
    if (rules.state !== 'runde') return { tension: 0.2, hunted: false, heat: 0 };
    const heat = clamp((rules.open ? 0.5 : 0) + (rules.clock < 30 ? 0.3 : 0), 0, 1);
    if (this.guards) return { tension: 0.6, hunted: false, heat };
    const g = this.guardAt;
    return { tension: g ? clamp(1 - gap(g, this.mate) / 18, 0.25, 0.9) : 0.3, hunted: this.hunted, heat };
  }

  // Er du skjult i gresset?
  get hides() { const { mate } = this; return !this.guards && covered(mate.x, mate.z, mate.y); }

  sees(o) { const { head } = this.game; return gap(o, head) < 40 && sightline(this.bane, { x: head.x, y: head.y, z: head.z }, o); }

  near(p, room) { return this.guards || this.casts ? this.free.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < room && Math.abs(o.y - 0.2 - p.y) < 0.75) : false; }

  // --- Hvor du står ---

  get place() {
    const { room, company } = this.net;
    if (this.mine.guard && this.state !== 'hjem' && this.state !== 'slutt') return { x: cell(POST.x), y: cell(POST.z), turn: 0 };
    return { x: cell((PEN.x0 + PEN.x1) / 2) + (company ? ASIDE[room.seat] : 0), y: cell((PEN.z0 + PEN.z1) / 2), turn: 2 };
  }

  // Bildet blir mørkt, og du står der du skal. then skjer mens det er mørkt.
  move(then = () => {}) {
    const { game } = this;
    this.then = then;
    game.startTrip('hjem', { ...this.place, again: true });
  }

  // Kalles i hvert bilde mens du er på vei.
  sheathe(delta) {
    this.net.update(delta);
    this.runs(delta);
    if (!this.then || !this.game.trip?.moved) return;
    const { then } = this;
    this.then = null;
    this.dark = true;
    then();
    this.dark = false;
  }

  // --- Det som skjer i reglene ---

  happens(what, data) { this[`on_${what.replace('-', '_')}`]?.(data); }

  loud(name, at, level = 1, rate = 1, reach = 8) { this.game.sound.from(name, [at.x, at.y ?? ground.at(at.x, at.z) + 1, at.z], { level, rate, reach }); }

  on_klar({ guard }) {
    const { game, works, keeper, apes, mine } = this;
    works.set('pen', true, true);
    works.set('gates', true, true);
    works.read(0);
    this.webbed.clear();
    this.nets.clear();
    this.spoken = null;
    if (this.net.leads) apes.gather();
    keeper.hide();
    if (guard && guard.id !== ME && !guard.real) keeper.start(POST);
    this.bane.furniture = mine.guard ? this.boxes.guard : this.boxes.ape;
    this.guise = mine.guard ? guardKind() : null;
    game.dress(this.guise).catch((error) => console.warn(error));
    const { place } = this;
    if (this.dark) game.place(place); else if (Math.hypot(game.head.x - (place.x + 0.5) * 2, game.head.z - (place.y + 0.5) * 2) > 2.4) this.move();
    game.cold = true;
    const again = this.told.has(mine.guard ? 'vakt' : 'ape');
    this.told.add(mine.guard ? 'vakt' : 'ape');
    if (mine.guard) game.say(again ? 'You are the guard!' : `You are the guard!\n${game.inVR ? 'Press A, then throw!' : 'Click: throw a net'}`, 4.5);
    else game.say(again ? `${guard?.name ?? 'Someone'} is the guard.` : 'Find 2 key cards.\nThen run to the boat!', 4.5);
  }

  on_tell() { this.game.flat('klikk', 0.5); }

  on_runde() {
    const { game, works } = this;
    works.set('pen', false);
    this.loud('port', { x: 32, z: PEN.z1 }, 1, 1.3, 9);
    game.shudder(0.5, 160);
    if (this.guards) game.say('They are loose!\nWait...', E.head - 1); else game.say('Go!', 1.6);
  }

  on_slipp() {
    const { game, keeper } = this;
    this.loud('horn', this.guardAt ?? POST, 1.1, 1, 30);
    if (this.guards) { game.say(game.inVR ? 'Catch them!\nRight stick: horn' : 'Catch them!\nZ: horn shows apes', 3); game.shudder(0.7, 250); } else if (keeper?.on2 || this.guardAt) game.say('The guard is coming!', 2.4);
  }

  on_igjen_tid({ seconds }) { this.game.sound.once('alarm'); if (seconds === 30) this.game.say('30 seconds!', 2); }

  points(at, much, big = 1) { this.marks.show(V(at.x, (at.y ?? 1) + 0.35, at.z), `+${much}`, '#ffd84a', this.game.head, { big, long: 1.4 }); }

  // Rett foran deg, for poengene dine.
  get front() { const { head, forward } = this.game; return head.clone().addScaledVector(forward, 1.8); }

  on_kort({ who, first }) {
    const { game } = this;
    const at = this.find(who.id) ?? this.mate;
    this.loud('ping', at, 0.9, who.id === ME ? 1 : 1.2, 10);
    if (who.id === ME) {
      game.shudder(0.7, 180);
      if (first) this.points(this.front, E.points.card, 1.1);
      game.say(this.told.has('kort') ? 'Key card!' : 'Key card!\nBring it to a gate.', 2.8);
      this.told.add('kort');
    } else if (!this.guards) game.say(`${who.name} has a card!`, 2);
  }

  on_mistet({ who }) { if (!this.guards) this.game.say(`${who.id === ME ? 'You' : who.name} dropped\nthe card!`, 2.4); }

  on_lest({ who, gate, open }) {
    const { game, works } = this;
    const at = works.readers[gate].at;
    works.read(this.rules.read);
    this.loud('knapp', at, 1.2, 0.8, 14);
    this.loud('ping', at, 1, 1.4, 14);
    if (who.id === ME) { game.shudder(0.8, 220); this.points(this.front, E.points.open, 1.1); }
    if (!open) { game.say(this.guards ? 'One card used!\nStop the next.' : 'One more card!', 2.4); return; }
    works.set('gates', false);
    for (const { hinge } of works.leaves.filter((l) => l.s > 0)) this.loud('porttung', { x: hinge.position.x + 2, z: FENCE }, 1.2, 1, 26);
    if (this.keeper?.on2) this.keeper.rush();
    game.sound.once('alarm');
    game.shudder(1, 400);
    game.say(this.guards ? 'The gates are open!\nGuard the boat!' : 'The gates are open!\nRun to the boat!', 3);
  }

  on_fanget({ who }) {
    const { game } = this;
    const o = this.find(who.id);
    this.webbed.set(who.id, E.web);
    if (!o) return;
    this.loud('gjennom', o, 0.8, 1.7, 9);
    if (!o.you) this.loud('sjimp-klynk2', o, 1.1, 1.2, 9);
    if (o.you) { game.shudder(1, 400); game.say('Caught in the net!', 1.8); return; }
    if (this.guards) { game.shudder(0.9, 180); game.say(`Got ${who.name}!`, 1.8); } else game.say(`${who.name} got caught!`, 2);
  }

  on_bur({ who }) {
    const { works, apes } = this;
    this.webbed.delete(who.id);
    this.shuts = 0;
    if (who.id === ME) {
      this.move(() => { this.game.say(this.told.has('bur') ? 'Your friends are\non the way!' : 'You are in the cage.\nFriends can open it!', 3.4); this.told.add('bur'); });
      return;
    }
    const b = apes.bots.find((o) => o.id === who.id);
    if (b) { apes.flash(b, 1.2); if (this.net.leads) { apes.sit(b); apes.flash(b, 1.2); } }
    if (works.pen.shut) this.loud('metall', { x: 32, z: PEN.z1 }, 0.8, 0.9, 9);
  }

  on_sluppet({ who, out }) {
    const { game, works } = this;
    works.set('pen', false);
    this.shuts = 0;
    this.loud('port', { x: 32, z: PEN.z1 }, 1.2, 1.3, 18);
    for (const p of out) { const b = this.apes.bots.find((o) => o.id === p.id); if (b) Object.assign(b, { lag: Math.random() * 0.6, task: null }); }
    if (who.id === ME) { this.points(this.front, E.points.free * out.length, 1.3); game.shudder(0.9, 260); game.sound.once('liv'); }
    if (out.some((p) => p.id === ME)) { game.sound.once('liv'); game.shudder(0.9, 260); game.say(`${who.name} freed you!\nRun!`, 2.6); } else game.say(who.id === ME ? 'You freed them!' : this.guards ? `${who.name} opened the cage!` : `${who.name} freed them!`, 2.4);
    if (this.keeper?.on2) this.keeper.hear({ x: 32, z: 14 });
  }

  on_ute({ who, left }) {
    const { game } = this;
    const boat = { x: BOAT.x, y: 1, z: BOAT.z };
    this.loud('plaskstor', boat, 1, 0.9, 14);
    if (who.id === ME) { game.sound.once('liv'); game.shudder(0.9, 400); this.points(this.front, E.points.out, 1.5); game.say('You made it!', 3); } else if (left) game.say(`${who.name} got away!`, 1.8);
  }

  on_ferdig({ held, out, all }) {
    const { game, mine } = this;
    const won = this.guards ? held >= out : mine.at === 'ute';
    game.sound.once(won ? 'liv' : 'horn');
    game.shudder(0.6, 300);
    if (this.guards && held) this.points(this.front, E.points.hold * held + (all ? E.points.all : 0), 1.5);
    game.say(all ? (this.guards ? 'You caught them all!' : 'The guard got everyone!') : `${out} got away.\n${held} in the cage.`, 4);
  }

  on_hjem() { this.move(() => { if (this.net.leads) this.rules.begin(); }); }

  on_slutt({ table }) {
    this.save();
    const { game } = this;
    const n = table.findIndex((p) => p.id === ME) + 1;
    this.move(() => {
      this.keeper?.hide();
      this.bane.furniture = this.boxes.ape;
      game.dress(null);
      if (this.net.leads) this.apes.gather();
      game.sound.once(n === 1 ? 'liv' : 'ping');
      game.say(`${n === 1 ? 'You win!' : `${table[0].name} wins!`}\nYou: ${this.mine.score} points, number ${n}`, 7);
    });
  }

  on_igjen() { this.saved = false; this.move(() => { if (this.net.leads) this.rules.begin(); }); }

  save() {
    const { mine } = this;
    if (this.saved || !mine.score) return;
    this.saved = true;
    enter('romning', { score: mine.score, out: mine.out, freed: mine.freed, caught: mine.got });
  }

  // Den datastyrte vakten fikk øye på noen.
  spotted(id) {
    const { game, keeper } = this;
    if (id !== ME) return;
    this.loud('alarm', keeper, 0.8, 1.3, 12);
    game.shudder(0.8, 260);
    if (this.told.has('sett')) game.say('It sees you!', 1.6); else { this.told.add('sett'); game.say('It sees you!\nRun and hide.', 2.4); }
  }

  // --- Hvert bilde ---

  update(delta) {
    const { game, rules, works } = this;
    this.time += delta;
    game.glimt = 60; // ingen falske skremsler her
    this.net.update(delta);
    this.gate(delta);
    if (!works) return;
    if (!this.net.leads) { this.net.play(); this.match(); } else if (rules.state === 'hjem' && !this.then) this.wait(delta);
    if (this.then) return;
    this.runs(delta);
    this.acts(delta);
    this.marks.update(delta, game.head);
    const rows = rules.table.map((p) => ({ id: p.id, name: p.name, score: p.score, you: p.id === ME, colour: p.guard ? '#ff6a4d' : p.at === 'bur' ? '#8a8f94' : p.at === 'ute' ? '#7dffb8' : '#6fc3ff' }));
    this.standing.update(delta, ['klar', 'runde', 'ferdig', 'slutt'].includes(rules.state), { rows, time: this.playing ? Math.ceil(rules.clock) : null });
  }

  // Venter på apene den første gangen. Kommer ikke alle fram, begynner vi med dem som er her.
  wait(delta) {
    const { apes, rules } = this;
    if (this.net.asking || rules.round) return;
    this.arrives(delta);
    const late = this.time > WAITS;
    if (apes.bots.length && (!apes.waiting?.length || apes.bots.length >= apes.room) && (apes.fetched || late)) rules.begin();
  }

  arrives(delta) {
    const b = this.apes.arrive(delta);
    if (b) { this.rules.join({ id: b.id, name: b.name, ape: b.who.ape }); if (this.playing) this.rules.get(b.id).at = 'bur'; }
  }

  // Det som går også mens det er mørkt hos deg.
  runs(delta) {
    const { rules, net, apes, works, keeper, game, mate } = this;
    if (!works) return;
    const { head, forward } = game;
    Object.assign(mate, { x: head.x, y: head.y, z: head.z, heading: Math.atan2(forward.x, forward.z) });
    mate.tempo = pace(mate, delta);
    if (net.leads) {
      if (rules.round) this.arrives(delta); // en venn gikk, og en ape tar plassen
      for (const o of this.everyone) { const p = rules.get(o.id); if (p) Object.assign(p, { x: o.x, z: o.z, up: o.y - ground.at(o.x, o.z) > 2 }); }
      if (!this.then) rules.update(delta);
      this.decides(delta);
    } else if (rules.state === 'runde') rules.clock = Math.max(0, rules.clock - delta); else rules.wait = Math.max(0, rules.wait - delta);
    this.casts = net.leads && keeper.on2;
    apes.update(delta);
    if (keeper.on2) { if (!net.leads) net.march(keeper, delta); keeper.update(delta); }
    this.nets.update(delta);
    works.update(delta);
    this.cards.update(delta, this.playing ? rules.cards : [], (id) => { const o = this.find(id); return o && { x: o.x, y: o.y, z: o.z, heading: o.chimp?.heading ?? o.heading, you: o.you }; });
    this.wraps(delta);
  }

  // Den som leder, ser hvem som når kort og båt, hvem som er ferdig i nettet, og når buret skal stenges igjen.
  decides(delta) {
    const { rules, works } = this;
    if (rules.state !== 'runde') return;
    for (const [id, left] of [...this.webbed]) { if (left > 0) this.webbed.set(id, left - delta); else { this.webbed.delete(id); rules.jail(id); } }
    for (const o of this.free) {
      if (o !== this.mate && !o.pal) continue; // apene i spillet sier fra selv
      const n = rules.cards.findIndex((c) => !c.by && !c.used && Math.hypot(c.x - o.x, c.z - o.z) < TAKES && Math.abs((c.up ? 2.6 : ground.at(c.x, c.z)) + 0.75 - o.y) < 1.3);
      if (n >= 0) rules.grab(o.id, n);
      if (rules.open && Math.hypot(o.x - BOAT.x, o.z - BOAT.z) < BOARDS) rules.leave(o.id);
    }
    this.latch(delta);
  }

  // Buret stenges når noen er fanget og ingen andre står i det. Venter det for lenge, stenges det likevel.
  latch(delta) {
    const { rules, works } = this;
    if (works.pen.shut || !rules.caught.length) return;
    this.shuts = (this.shuts ?? 0) + delta;
    const inside = this.free.some((o) => o.x > PEN.x0 - 0.3 && o.x < PEN.x1 + 0.3 && o.z > PEN.z0 - 0.3 && o.z < PEN.z1 + 0.6);
    if (inside && this.shuts < 3) return;
    this.close();
  }

  close() {
    this.works.set('pen', true);
    this.loud('metall', { x: 32, z: PEN.z1 }, 1, 0.8, 12);
  }

  // Nettet rundt dem som er fanget.
  wraps() {
    const list = [...this.webbed.keys()].map((id) => this.find(id)).filter(Boolean);
    this.webs.forEach((m, i) => {
      const o = list[i];
      m.visible = Boolean(o);
      if (!o) { m.big = 0; return; }
      m.big = Math.min(1, (m.big ?? 0) + 0.12);
      m.position.set(o.x, (o.chimp?.ground ?? o.y - 0.75) - 0.04, o.z);
      m.rotation.y = i * 1.3 + 0.12 * Math.sin(this.time * 14);
      m.scale.set(1.5 - 0.5 * m.big, m.big, 1.5 - 0.5 * m.big);
    });
  }

  // Det du kan gjøre nå.
  acts(delta) {
    const { game, rules, works, mine, net } = this;
    this.horned = Math.max(0, this.horned - delta);
    this.shouted = Math.max(0, this.shouted - delta);
    this.cool = Math.max(0, (this.cool ?? 0) - delta);
    if (this.eager && !this.cool) { this.eager = false; this.pressUse(); } // trykket som kom litt for tidlig
    if (rules.state !== 'runde') return;
    if (!net.leads && works.pen.shut === false && rules.caught.length) this.latch(delta);
    // Slapp du ut av buret mens du er fanget, settes du inn igjen.
    if (mine.at === 'bur') { const { head } = game; if (head.x < PEN.x0 - 0.8 || head.x > PEN.x1 + 0.8 || head.z < PEN.z0 - 0.8 || head.z > PEN.z1 + 0.8) this.move(); return; }
    if (mine.at !== 'fri' || mine.guard) return;
    const carries = rules.cards.some((c) => c.by === ME);
    const done = works.press(delta, (what) => (what === 'bur' ? rules.caught.length > 0 && works.pen.shut : carries));
    if (done) {
      if (!net.leads) net.tell('plate', { w: done.what, n: done.n }, net.boss);
      else if (done.what === 'bur') rules.release(ME); else rules.use(ME, done.n);
    }
    this.whisper();
  }

  // Det du får vite underveis, én gang hver.
  whisper() {
    const { game, told, rules, mate } = this;
    if (this.hides && !told.has('gress')) { told.add('gress'); game.say('Tall grass hides you.\nMove slowly.', 2.8); }
    if (rules.caught.length && !told.has('fri') && Math.hypot(mate.x - 32, mate.z - 10) < 9) { told.add('fri'); game.say('Hold the plate\nto free them!', 2.8); }
    if (rules.cards.some((c) => c.by === ME) && !told.has('leser') && GATES.some(([a, b]) => Math.hypot(mate.x - (a + b) / 2, mate.z - FENCE) < 6)) { told.add('leser'); game.say('Hold the plate\nby the gate!', 2.8); }
  }

  // --- Knappene ---

  // Vakten kaster nett. En ape roper, så vakten kommer dit.
  pressUse() {
    const { game, rules, mine, nets, net } = this;
    if (rules.state !== 'runde' || this.then) return;
    if (!mine.guard) {
      if (mine.at !== 'fri' || this.shouted) { game.flat('klikk', 0.4); return; }
      this.shouted = SHOUT.every;
      game.flat('sjimp-rop', 1);
      game.shudder(0.4, 120);
      if (net.company) net.tell('rop');
      this.lure(this.mate);
      return;
    }
    if (rules.early || nets.held) return;
    if (this.cool) { this.eager = this.cool < 0.8; if (!this.eager) game.flat('klikk', 0.4); return; }
    nets.take('nett', () => {
      this.cool = E.cool;
      const f = nets.flying.at(-1);
      if (f && net.company) net.tell('kast', { p: f.mesh.position.toArray(), v: f.speed.toArray() });
    });
  }

  pressSwing() {
    if (this.game.inVR || !this.guards) return false;
    this.pressUse();
    return true;
  }

  second() {
    const { game, rules, mine } = this;
    if (rules.state !== 'runde' || !mine.guard || rules.early) return false;
    if (this.horned) { game.flat('klikk', 0.4); return true; }
    this.horned = E.horn.every;
    this.horn(this.mate);
    if (this.net.company) this.net.tell('horn');
    return true;
  }

  // Hornet til vakten. Apene i nærheten synes gjennom murene en liten stund.
  horn(at) {
    const { game } = this;
    this.loud('horn', at, 1.3, 0.85, 26);
    game.shudder(at.you ? 0.9 : 0.4, 400);
    let many = 0;
    for (const o of this.free) if (gap(o, at) < E.horn.far) { if (!o.you) o.shown = E.horn.shows; many++; }
    if (at.you && !many) game.say('Nobody near.', 1.8);
    if (!at.you && this.free.includes(this.mate) && gap(at, this.mate) < E.horn.far) game.say('The horn!\nIt can see you.', 2);
  }

  // En venn ropte.
  decoy(pal) { this.loud('sjimp-rop', pal, 1.2, 1, 12); this.lure(pal); }
  lure(at) { if (this.net.leads && this.keeper?.on2 && gap(at, this.keeper) < SHOUT.far) this.keeper.hear(at); }

  // --- Nettet ---

  // Vakten i spillet kaster.
  cast(from, speed) {
    this.nets.fly('nett', from, speed, true);
    this.loud('kast', from, 1.1, 0.8, 9);
    if (this.net.company) this.net.tell('kast', { p: from.toArray(), v: speed.toArray() });
  }

  // En annen kastet. Det synes, men det er ikke her det avgjøres.
  shows(from, speed) { this.nets.fly('nett', from, speed, false); this.loud('kast', from, 1.1, 0.8, 9); }

  // Nettet landet. Den nærmeste blir fanget.
  lands(at) {
    const { net, rules } = this;
    const hit = this.free.filter((o) => gap(o, at) < E.reach && Math.abs(o.y - 0.3 - at.y) < 1.3 && !this.bane.wallsBetween(at.x, at.z, o.x, o.z)).sort((a, b) => gap(a, at) - gap(b, at))[0];
    if (!hit) return;
    if (net.leads) rules.catch(hit.id); else if (net.may(hit.id)) net.tell('fang', { i: net.wire(hit.id) }, net.boss);
  }

  // --- Når dere er flere ---

  // Den som ledet, er borte, og nå går det her.
  leads() {
    const { rules, keeper } = this;
    if (rules.guard?.id && keeper && !rules.guard.real && this.playing && !keeper.on2) keeper.start(POST);
    for (const p of rules.apes) if (p.at === 'nett') this.webbed.set(p.id, 0.3);
    for (const b of this.apes?.bots ?? []) Object.assign(b, { task: null, mimics: null, lag: 0 });
    if (rules.state === 'hjem' && rules.round && !this.then) rules.begin();
  }

  // Vi kom midt i. Da settes alt slik det er hos den som leder.
  catchUp() {
    const { rules, works, keeper, mine, game } = this;
    this.match();
    keeper.hide();
    if (this.playing && rules.guard && !rules.guard.real && !mine.guard) keeper.start(POST);
    works.set('pen', rules.state !== 'runde' || rules.caught.length > 0, true);
    works.set('gates', !rules.open, true);
    works.read(rules.read);
    this.bane.furniture = this.guards ? this.boxes.guard : this.boxes.ape;
    this.guise = this.guards ? this.guise ?? guardKind() : null;
    if (this.guise !== (game.dressing ?? null)) game.dress(this.guise);
    if (this.playing && mine.at === 'bur') this.move();
  }

  // Apene som er med hos den som leder, er med her også.
  match() {
    const { apes, net } = this;
    const b = apes.follow(net.names);
    if (b) apes.sit(b);
  }

  // --- Slutt ---

  lose() { return false; }
  reset() {}

  // Portalen hjem står bak buret. Midt i en runde må du stå der litt, så ingen forsvinner fordi de løp forbi.
  gate(delta) {
    const { game, bane, home } = this;
    const near = Math.hypot((home.x + 0.5) * 2 - game.head.x, (home.y + 0.5) * 2 - game.head.z) < 1.1;
    const was = this.doorway ?? 0;
    this.doorway = near ? was + delta : 0;
    if (this.playing && was <= 0.4 && this.doorway > 0.4) game.say('Leaving the game!\nStep out to stay.', 2.4);
    const open = !this.playing || this.doorway > (game.inVR ? 2 : 4);
    if (open !== bane.things.includes(home)) bane.things = open ? [...bane.things, home] : bane.things.filter((t) => t !== home);
  }

  leave() {
    this.gone = true;
    this.save();
    this.net.dispose();
    this.nets.clear();
    this.works?.dispose();
    this.keeper?.dispose();
    this.standing.dispose();
    this.marks.dispose();
    this.apes.dispose();
    giveBack(this.quest);
  }
}
