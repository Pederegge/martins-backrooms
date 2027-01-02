// Be the monster: noen er monstre, resten er aper som gjemmer seg eller løper. Rollene går på omgang, og den som blir tatt, jakter på de andre.
// Før hver runde velger alle et monster på skjermen i startrommet, og alle ser hva de andre velger.
// Reglene står i jaktregler.js og vet ikke hvem som er ekte og hvem som er en ape her inne. Apene står i bytte.js, monsteret i leteren.js, skjermen i monstertavle.js.
// Med venner over nett leder en av dere, se monsternett.js. Hos de andre går verken reglene, apene eller monstrene av seg selv.
// En omgang er fire runder. Tallene står som CATCH i lett.js.
import * as THREE from 'three';
import * as look from './flater.js';
import { cellIndex } from './bane.js';
import { Marks } from './duellting.js';
import { dress } from './gangrom.js';
import { Curtains, Gate, halls, shuffled } from './ganger.js';
import { newSeed, same } from './froe.js';
import { BEASTS, Prey } from './bytte.js';
import { Hunt } from './jaktregler.js';
import { Seeker } from './leteren.js';
import { CATCH } from './lett.js';
import { ASIDE, MonsterNet, Puppet, figureOf, seenAs } from './monsternett.js';
import { Badge, COLOURS, MonsterBoard } from './monstertavle.js';
import { beat, clock, giveBack, setAside } from './moduser.js';
import { beasts, chosenBeast, hintOf, meet, met, wishFor } from './figurer.js';
import { staff } from './familie.js';
import * as ladder from './monsterrekke.js';
import { nameOf } from './slagene.js';
import { passes } from '../monstre/blaster.js';
import { heldOut } from '../monstre/forkledning.js';
import { KINDS } from '../monstre/monster.js';
import { powerOf } from '../monstre/monsterevner.js';
import { Standing } from './stilling.js';
import { mood as gaze } from './monsterhull.js';
import { RICH } from './svake.js';
import { enter, openList } from './toppliste.js';
import { pick } from './valg.js';

// Slik er du som monster. speed er farten din, reach hvor langt unna du kan ta en ape, og roar hvor langt brølet når. De andre er omtrent som den store.
const BODIES = {
  vanlig: { speed: 1.15, reach: 1.15, roar: 12, pitch: 1.05 }, liten: { speed: 1.35, reach: 0.95, roar: 10, pitch: 1.4 },
  sagmann: { speed: 1.35, reach: 1.25, roar: 13, pitch: 0.95 }, sag: { speed: 1.3, reach: 1, roar: 11, pitch: 0.9 },
  stor: { speed: 1.1, reach: 1.3, roar: 18, pitch: 0.7 }, mutant: { speed: 1.2, reach: 1.1, roar: 13, pitch: 0.65 },
  hornet: { speed: 1.2, reach: 1.1, roar: 15, pitch: 0.6 }, kryper: { speed: 1.4, reach: 0.95, roar: 10, pitch: 1.5 },
};
const bodyOf = (kind) => BODIES[kind] ?? { speed: 1.2, reach: 1.25, roar: 15, pitch: Math.max(0.5, KINDS[kind]?.pitch ?? 0.6) };

// Stedet er en åpen hall med et tårn av møbler i midten, og fire hjørner rundt. Du kjenner hjørnene på veggene, gulvet og tingene, ikke på sterke farger:
// her skal det være mørkt og skummelt. Lyset er matt og svakt, og noen av lampene er døde. Hallen er lysest, så du finner alltid tilbake dit.
const PLACES = [
  { style: 1, colour: 'sot', fogColour: 'gra', darkness: 0.28, fog: 0.18 },
  { style: 1, colour: 'syk', fogColour: 'gra', darkness: 0.24, fog: 0.18 },
];
const CORNERS = [{ style: 2, colour: 'syk', lamps: 0.82, flicker: 0.2 }, { style: 3, colour: 'kald', lamps: 0.82, flicker: 0.12 }, { style: 4, colour: 'rust', lamps: 0.82, flicker: 0.16 }, { style: 1, colour: 'sot', lamps: 0.82, flicker: 0.24 }];

const ME = 'du';         // navnet ditt i reglene
const [LUNGE, GRASP] = [0.35, 2.3]; // på skjerm: sekunder et grep varer, og hvor langt det når
const CLOSE = 1.6;       // så nær må en ape være for at du tar den når du stormer eller hopper
const HAND = 0.5;        // så nær en ape må hånda di være
const ROAR = 11;         // sekunder før du kan brøle igjen
const POWER = 2.5;       // sekunder mellom hver gang du kan bruke evnene her
const EARLY = 20;        // så lenge etter at jakten begynte er det tidlig
const HID = 4;           // sekunder etter at en ape forlot forhenget sitt, der det fortsatt var der du fant den
const SHOWS = 3;         // og så lenge skinner apene gjennom veggene etterpå
const WAITS = 15;        // sekunder før det begynner med de apene som er kommet
const QUIET = 20;        // sekunder uten å se noen før en av dem røper seg
const HINTS = 8;         // og så lenge er det til neste gang
const FRESH = 1.5;       // sekunder fra du ble et monster til du kan ta noen
const CLOSED = 0.35;     // er forhenget mer åpent enn dette, synes du
const SLIT = 0.09;       // sprekken midt i forhenget, som du kan kikke ut gjennom
const [BRIGHT, DARK] = [1.45, 0.52]; // hvor lyst det er mens alle velger, og i mørket når du gjemmer deg, der 1 er vanlig

const V = (...a) => new THREE.Vector3(...a);
// Hvilke monstre du kan velge her. Med bryteren bak speilet på kan du også være det du har på deg.
const mayBe = (kind) => met(kind) || (staff() && kind === chosenBeast());
const AFTER = { webbed: ['STUCK!', '#f4f1e6'], slow: ['SLOW!', '#a8e04a'], dizzy: ['DIZZY!', '#ffb84a'] };
const { clamp, lerp } = THREE.MathUtils;

// Stedet er nytt hver gang, men likt for alle som har det samme tallet.
export async function map(portal = null) {
  if (portal?.ground ? portal.ground.startsWith('romning:') : pick('monsteret', 'play') === 'escape') return (await import('./romning.js')).map(portal);
  const seed = /^monsteret:\d{1,6}$/.test(portal?.ground) ? Number(portal.ground.split(':')[1]) : newSeed();
  const bane = same(seed, () => make(`monsteret:${seed}`));
  if (RICH) { // hullet over hallen
    const { gather, hallOf, nest } = await import('./monsterhull.js'), got = await gather();
    if (got) { const tall = hallOf(bane); bane.dressed.tall = tall; Object.assign(bane, { tallRoom: (x, y) => tall.has(cellIndex(x, y)), above: () => nest(bane, got) }); }
  }
  const start = bane.things.find((t) => t.type === 'start');
  if (ASIDE[portal?.seat]) bane.arrival = { ...start, x: start.x + ASIDE[portal.seat] };
  return bane;
}

function make(shared) {
  const { style, colour, ...settings } = PLACES[Math.floor(Math.random() * PLACES.length)];
  const bane = halls({ wide: 14, high: 13, shape: 'quarters', wings: shuffled(CORNERS), style, colour, nooks: 8, solid: 3, open: 0.17, lamps: 1, flicker: 0.05 });
  // Kroppene til apene som er monstre. De ligger nede i gulvet til jakten begynner.
  for (const { x, y } of [...bane.inside].sort((a, b) => b.far - a.far).slice(0, CATCH.most_bodies)) bane.things.push({ type: 'monster', kind: 'vanlig', x, y });
  Object.assign(bane, { hides: true, name: 'Be the monster', key: 'monsteret', shared, gentle: { calm: 0, closer: 0.5 } });
  dress(bane, { share: 0.28, tower: bane.hall });
  bane.settings = { ...bane.settings, ...settings, music: '', surprises: 0, danger: 0 };
  bane.chapter = (quest) => new BeTheMonster(quest);
  return bane;
}

export class BeTheMonster {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, me: ME, time: 0, dark: 0, light: BRIGHT, power: 1, roared: 0, quiet: 0, fresh: 0, taught: 0, pace: 0, wave: 0, held: {}, eye: null, nook: null, seekers: [], badges: new Map(), told: new Set(), how: new Map(), using: null });
    setAside(quest);
    quest.lives = undefined; // her er det ingen liv
    openList('monsteret');
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.curtains = new Curtains(bane, this.group, [0.32, 0.3, 0.26], SLIT);
    for (const c of this.curtains.list) {
      const out = c.holder.position.clone().sub(c.middle).normalize();
      Object.assign(c, { out, front: c.holder.position.clone().addScaledVector(out, 0.6), stay: 0, visited: -99 });
    }
    this.gate = new Gate(bane, this.group);
    this.gate.set(false); // åpen til veiene er regnet ut. Den stenges når valget begynner
    this.marks = new Marks(this.group);
    this.standing = new Standing(game, this.group);
    this.start = { ...bane.den, y: bane.den.y + 1, turn: 0 };
    this.board = new MonsterBoard(game, this.group, { x: (this.start.x + 0.5) * 2, z: (this.start.y + 0.5) * 2 - 1.1 }, (what, kind) => this.press(what, kind));
    this.hunt = new Hunt({ on: (what, data) => {
      // Den som ikke rakk å velge, må ha et monster før vennene får vite det.
      if (what === 'gjemmer' && this.net.leads) {
        const free = BEASTS.filter(met);
        this.mine.kind ??= free[Math.floor(Math.random() * free.length)]; // du får aldri et du ikke har møtt
        this.hunt.settle(BEASTS);
      }
      this.net?.told(what, data);
      this.happens(what, data);
    } });
    this.hunt.join({ id: ME, name: 'YOU', real: true });
    this.net = new MonsterNet(this); // venner over nett
    this.pack = new Prey(this);
    for (const m of game.monsters) m.banish();
    game.dress(null);
    game.sound.prepare('port', 'liv', 'alarm', 'horn', 'ping', 'knapp', 'feltav', 'gjennom', 'bit');
    this.tint = look.shared.uGrade.value;
  }

  get hello() { return 'Catch the apes.\nThen hide from them!'; }

  // I den første runden er monsteret valgt ved portalen, og ingen skal velge en gang til.
  get quick() { return this.hunt.round === 1 && this.hunt.match === 1; }
  get wish() { return mayBe(chosenBeast()) ? chosenBeast() : beasts()[0].id; }

  // Det som skjer i reglene, vises her. Leder en venn, kommer det derfra.
  happens(what, data) { this[`on_${what.replace('-', '_')}`]?.(data); }

  get mine() { return this.hunt.get(ME); }
  get state() { return this.hunt.state; }
  get round() { return this.hunt.round; }
  get plan() { return this.hunt.plan; }
  get playing() { return ['gjemmer', 'jakt', 'ferdig'].includes(this.state); }

  // Er du monster nå?
  get beast() { return Boolean(this.changed); }
  get disguised() { return this.beast; }
  get speed() { return this.beast ? bodyOf(this.mine.kind).speed : undefined; }

  // Skjult for monstrene? De går aldri etter en av sine egne.
  get unseen() { return this.beast || this.state !== 'jakt' || (Boolean(this.nook) && this.nook.open < CLOSED && !this.spotted); }

  // Monstrene som løper etter deg.
  get hunted() { return this.seekers.some((s) => s.awake && s.after) || (!this.beast && this.pack.team.some((b) => b.known?.who.you)); }

  // Forhengene der noen som spiller selv, gjemmer seg, og de som ikke gjemmer seg.
  get hideouts() { return [...(!this.beast && this.nook ? [this.nook] : []), ...this.pack.pals.filter((p) => !p.team && !p.beast && p.nook).map((p) => p.nook)]; }
  get exposed() { return [...(!this.beast && !this.nook ? [this.game.head] : []), ...this.pack.pals.filter((p) => !p.team && !p.beast && !p.nook)]; }

  // Er det mørkt, eller er du midt i en skremmer? Da må det som skjer hos vennene, vente litt.
  get busy() { return Boolean(this.then || this.game.scare); }

  // Klokka på håndleddet.
  get lines() {
    const { hunt, mine } = this;
    if (hunt.state === 'hjem') return ['Be the monster', '...'];
    if (hunt.state === 'slutt') return ['Points', String(mine.score)];
    if (hunt.state === 'ferdig') return [`Round ${hunt.round}`, `${mine.score}`];
    const left = `${hunt.apes.length} left`;
    if (hunt.state === 'velger') return [this.quick ? 'Get ready' : 'Choose', String(Math.max(0, Math.ceil(hunt.wait)))];
    if (hunt.state === 'gjemmer') return [this.beast ? 'They hide' : 'Hide!', String(Math.max(0, Math.ceil(hunt.wait)))];
    const what = this.beast ? 'Hunt' : this.seekers.some((s) => s.smelled && s.smelled === this.nook) ? 'Move!' : this.seekers.some((s) => s.search?.own) ? 'Freeze!' : this.unseen ? 'Hidden' : 'Hide!';
    return [what, clock(Math.ceil(hunt.clock)), left, String(mine.score)];
  }

  // Det som står nede på skjermen om knappene.
  get keys() { return this.beast && this.state === 'jakt' ? [['F', powerOf(this.mine.kind)?.name ?? 'ROAR'], ['Z', powerOf(this.mine.kind, 1)?.name ?? 'Power']] : []; }

  get below() {
    const goal = this.playing && ladder.goal();
    if (goal) return `${goal.name.replace('THE ', '')} ${goal.done}/${goal.need}`;
    return `Round ${Math.max(1, this.round)} of ${CATCH.rounds}`;
  }
  get hurry() { return this.state === 'jakt' && this.hunt.clock <= 10; }

  // Som monster er det spenst i musikken. Når du gjemmer deg, er det nesten bare hjertet ditt.
  get theme() { return this.playing && !this.beast ? 'gjemsel' : 'monsteret'; }
  get mood() {
    const { hunt } = this;
    if (hunt.state !== 'jakt') return { tension: 0.2, hunted: false, heat: 0 };
    const last = hunt.clock < 20;
    const heat = Math.min(1, (hunt.round - 1) / 5 + (last ? 0.4 : 0));
    if (this.beast) return { tension: last ? 0.9 : 0.5, hunted: this.pack.left.some((a) => a.state === 'flykter' && a.seen), heat };
    const { head } = this.game;
    const near = Math.min(20, ...this.pack.threats.map((t) => Math.hypot(t.x - head.x, t.z - head.z)));
    return { tension: clamp(1 - near / 12, 0.25, 0.9), hunted: this.hunted, heat };
  }

  // --- Det som skjer i reglene ---

  // Det du trykket på skjermen.
  press(what, kind) {
    const { hunt, game } = this;
    if (what === 'velg' && !mayBe(kind)) { this.locked(kind); game.shudder?.(0.2, 30); return; }
    if (!this.net.leads) { this.net.tell(what, { k: kind }, this.net.boss); game.shudder?.(0.4, 40); return; }
    if (hunt.state === 'slutt') { if (what === 'klar') hunt.wait = 0; return; }
    if (what === 'velg' ? hunt.choose(ME, kind) : hunt.ready(ME)) game.shudder?.(0.4, 40);
  }

  // Du trykket på et som er låst. Da får du vite hva som skal til.
  locked(kind) {
    const goal = ladder.goal();
    this.game.say(goal?.kind === kind ? `${goal.name}\n${this.task(goal)}.` : `${nameOf(kind)} is locked.\n${goal ? `Get ${goal.name} first` : hintOf(kind)}.`, 3.5);
  }

  task({ words, as }) { return as ? `${words} as ${nameOf(as)}` : words; }

  // Noe som kan telle på veien mot det neste monsteret. at er stedet tallet vises.
  climb(on, facts, much, at = null) {
    const { game } = this;
    const now = ladder.did(on, { as: this.mine.kind, ...facts }, much);
    if (!now?.moved && !now?.open) return;
    if (!now.open) {
      if (on === 'gjemt' && now.done % 10) return;
      this.marks.show(at ? V(at.x, 1.5, at.z) : game.head.clone().addScaledVector(game.forward, 2), `${now.done}/${now.need}`, '#7dffb0', game.head, { big: 1.2, long: 1.6 });
      return;
    }
    game.sound.once('liv');
    game.shudder(0.8, 300);
    this.board.fresh = now.kind;
    this.board.stamp = '';
    const next = ladder.goal();
    this.gift = { left: 1.2, words: `NEW MONSTER!\n${now.name}`, then: next ? `Next: ${next.name}\n${this.task(next)}` : 'You have them all!' };
  }

  // Beskjeden om et nytt monster venter til den som står der, er lest.
  present(delta) {
    const { gift, game } = this;
    if (!gift || (gift.left -= delta) > 0 || game.scare || (this.after && !gift.told)) return;
    if (!gift.told) { gift.told = true; gift.left = 3.6; game.say(gift.words, 3.4); return; }
    this.gift = null;
    game.say(gift.then, 3.6);
  }

  on_velger({ round }) {
    const { game, pack, board, mine } = this;
    board.show(!this.quick);
    if (Math.hypot(game.head.x - board.at.x, game.head.z - board.at.z) > 2) game.place(this.start); // var du løpt ut, ville porten stengt deg ute fra tavla
    this.gate.set(true);
    game.relock(new Set());
    if (!mine.kind) this.press('velg', this.wish);
    if (this.net.leads) pack.gather();
    game.cold = true;
    if (round > 1) game.sound.once('ping');
  }

  on_valgte({ who, kind }) {
    const { game, board } = this;
    const own = who.id === ME;
    game.sound.from('knapp', board.root.position.toArray(), { level: own ? 0.9 : 0.5, rate: own ? 1 : 1.15, reach: 4 });
    if (own && met(kind)) { wishFor(kind); meet(kind); }
  }

  on_klar({ who }) { this.game.sound.from('ping', this.board.root.position.toArray(), { level: who.id === ME ? 0.8 : 0.45, rate: who.id === ME ? 1 : 1.2, reach: 4 }); }

  on_tell() { this.game.flat('klikk', 0.5); }

  on_gjemmer() {
    const { game, hunt, mine, pack, board } = this;
    board.show(false);
    if (this.quick && !this.net.leads && mine.kind !== this.wish) this.net.tell('velg', { k: this.wish }, this.net.boss); // kom du etter at valget var over
    ladder.begin();
    this.how.clear();
    // Figurene hentes mens de andre gjemmer seg.
    for (const p of hunt.monsters) if (p.id !== ME) this.fetch(figureOf(p.kind));
    if (mine.monster) {
      this.changed = mine.kind;
      this.then = () => { if (this.net.leads) pack.scatter(true); this.wear(); };
      game.startTrip('hjem', { ...this.place, again: true });
      return;
    }
    if (this.net.leads) pack.scatter(false);
    this.gate.set(false);
    game.sound.from('port', this.gate.mesh.position.toArray(), { level: 0.75, reach: 6 });
    game.shudder(0.5, 160);
    game.say(game.inVR || this.told.has('skjul') ? 'Run and hide!' : 'Run and hide!\nCurtains hide you.', 3);
  }

  fetch(figure) {
    const { game } = this;
    if (game.monsters.some((m) => m.figures[figure])) return;
    game.recruit(figure).then((learn) => { if (!this.gone) { learn(); game.cold = true; } }).catch((error) => console.warn(figure, error));
  }

  // Der du står i startrommet. Er dere flere, står dere ved siden av hverandre.
  get place() {
    const { room, company } = this.net;
    return { ...this.start, x: this.start.x + (company ? ASIDE[room.seat] : 0) };
  }

  // Kroppen til monsteret du valgte.
  wear() {
    const { game, mine } = this;
    this.changed = mine.kind;
    this.fresh = FRESH;
    game.dress(mine.kind).catch((error) => console.warn(error));
  }

  on_jakt() {
    const { game, pack, mine } = this;
    this.gate.set(false);
    this.quiet = this.roared = 0;
    for (const c of this.curtains.list) c.stay = 0;
    this.embody();
    for (const s of this.seekers) { pack.flash(s.hunter, 2); s.monster.voice.once('hyl2', 1); }
    game.sound.from('port', this.gate.mesh.position.toArray(), { level: 0.75, reach: 6 });
    if (this.beast) {
      game.shudder(0.6, 200);
      game.say(this.teaches(), 5);
      this.told.add('jakt').add(mine.kind);
    } else {
      game.sound.once('feltav');
      game.shudder(0.5, 300);
      game.say(this.told.has('skjul') ? 'Here it comes!' : 'Here it comes!\nCurtains hide you.', 3.5);
      this.told.add('skjul');
    }
  }

  // Første gang du er et nytt monster, får du vite hva det kan.
  teaches() {
    const { game, mine: { kind }, told } = this;
    if (told.has(kind)) return 'Hunt!';
    const keys = game.inVR ? ['A', 'Right stick'] : ['F', 'Z'];
    const powers = [0, 1].map((slot) => `${keys[slot]}: ${powerOf(kind, slot)?.name ?? 'ROAR'}`).join('\n');
    return told.has('jakt') ? powers : `${game.inVR ? 'Touch' : 'Click to grab'} them!\n${powers}`;
  }

  // Alle som er monster fra start, unntatt du, får en monsterkropp. Apene i spillet styres her hos den som leder, og vennene styrer sin egen.
  embody() {
    const { game, hunt, pack, net } = this;
    for (const s of this.seekers) s.leave();
    const free = [...game.monsters];
    this.seekers = [];
    for (const { id, kind } of hunt.monsters) {
      if (id === ME) continue;
      const who = this.find(id);
      if (who && !who.pal && hunt.get(id).first) who.team = false; // den kan ha vært tatt i forrige runde
      if (!free.length || !who || who.team || !hunt.get(id).first) continue;
      const figure = figureOf(kind);
      const monster = free.find((m) => m.figures[figure]) ?? free[0];
      free.splice(free.indexOf(monster), 1);
      const s = who.pal || !net.leads ? new Puppet(this, monster, id) : new Seeker(this, monster, id);
      if (!who.pal) who.beast = true;
      s.rise(monster.figures[figure] ? seenAs(kind) : 'vanlig', { x: who.x, z: who.z });
      this.seekers.push(s);
    }
  }

  find(id) { return id === ME ? this.mine : this.pack.everyone.find((o) => o.id === id); }

  on_igjen_tid({ seconds }) {
    if (seconds === 30) this.game.say('30 seconds!', 2);
    this.game.sound.once('alarm');
  }

  on_tatt({ who, by, left }) {
    const { game, pack, hunt } = this;
    if (who.id === ME) {
      if (this.beast) return; // det vet vi alt
      if (!game.scare) { pack.flash({ x: game.head.x, z: game.head.z }, 2.4); game.shudder?.(1, 300); game.sound.once('gjennom'); }
      this.wear();
      this.nook = null;
      if (left) game.say(`${by?.name ?? 'It'} got you!\nNow you hunt too.`, 4);
      return;
    }
    const b = this.find(who.id);
    if (!b) return;
    if (b.pal) pack.flash(b, 1.6); else pack.take(b);
    const at = [b.x, 0.8, b.z];
    game.sound.from('gjennom', at, { level: 0.8, rate: 1.7, reach: 4 });
    game.sound.from('sjimp-klynk2', at, { level: 1.1, rate: 1.3, reach: 4 });
    if (by?.id === ME) {
      game.sound.once('bit');
      game.shudder(0.9, 160);
      this.marks.show(V(b.x, 1.1, b.z), `+${CATCH.points.take}`, '#ffd84a', game.head, { big: 1.1 });
    }
    if (left) game.say(`${by?.id === ME ? 'Got' : `${by?.name ?? 'It'} got`} ${b.name}!${!game.inVR && by?.id === ME && !this.toldTeam ? ' Now they hunt too.' : ''}\n${left > 1 || this.beast ? `${left} left` : hunt.apes[0]?.id === ME ? 'Only you left!' : '1 left'}`, 2.4);
    if (by?.id === ME) { this.toldTeam = true; this.climb('tatt', this.how.get(who.id), 1, b); }
  }

  on_ferdig({ all, safe }) {
    const { game, mine } = this;
    const won = this.beast ? all : true;
    for (const s of this.seekers) s.leave();
    if (!won) game.sound.once('horn'); else game.sound.once('liv');
    if (!this.beast) this.marks.show(game.head.clone().addScaledVector(game.forward, 2), `+${CATCH.points.safe}`, '#ffd84a', game.head, { big: 1.3 });
    game.say(all ? (mine.first ? 'You got them all!' : 'Everyone is caught!') : this.beast ? `Time is up!\n${safe.length} got away.` : 'You made it!', 3.2);
    if (all && this.beast && mine.first) this.climb('alle');
    if (!all && !this.beast) this.climb('trygg');
    if (!game.inVR) this.after = { left: 3.2, words: `You: ${mine.score} points\nNumber ${this.hunt.table.indexOf(mine) + 1} of ${this.hunt.table.length}` };
  }

  on_hjem() { this.goHome(() => { if (this.net.leads) this.hunt.open(); }); }

  on_slutt({ table }) {
    this.save();
    if (table[0].id === ME && table[0].score > 0) this.climb('vant');
    this.goHome(() => { if (this.net.leads) this.pack.gather(); this.board.show(true); this.game.sound.once(table[0].id === ME ? 'liv' : 'ping'); });
  }

  on_igjen() { this.saved = false; if (this.net.leads) this.hunt.open(); }

  // Bildet blir mørkt, og alle står i startrommet igjen. then skjer mens det er mørkt.
  goHome(then) {
    const { game } = this;
    this.then = () => {
      for (const s of this.seekers) s.leave();
      this.seekers = [];
      this.changed = this.nook = null;
      this.dark = 0;
      this.gate.set(true);
      game.dress(null);
      then();
    };
    game.startTrip('hjem', { ...this.place, again: true });
  }

  // --- Når dere er flere ---

  // Den som ledet, er borte, og nå går det her.
  leads() {
    const { hunt, pack } = this;
    if (hunt.state === 'velger') pack.bots.forEach((b, i) => pack.home(b, i));
    else for (const b of pack.bots) {
      const p = hunt.get(b.id);
      if (!p) { pack.part(b); continue; }
      if (!p.monster) pack.start(b, null, false);
      else if (p.first) b.state = 'teller';
      else Object.assign(b, { team: true, state: 'jakter', known: null, goal: null, tries: 0, checked: new Set() });
    }
    if (hunt.state === 'jakt') this.embody();
  }

  // En annen leder. Alt vi holdt på med, kommer derfra nå.
  follows() {
    for (const s of this.seekers) s.leave();
    this.seekers = [];
  }

  // Vi kom midt i. Da settes alt slik det er hos den som leder.
  catchUp() {
    const { hunt, mine, board, game } = this;
    const { state } = hunt;
    for (const s of this.seekers) s.leave();
    this.seekers = [];
    board.show(false);
    for (const b of this.pack.bots) { const p = hunt.get(b.id); Object.assign(b, { beast: false, team: Boolean(p?.monster && !p.first && state !== 'velger') }); }
    if (this.changed && !(mine.monster && ['jakt', 'ferdig'].includes(state))) { this.changed = null; game.dress(null); }
    if (state === 'velger') this.on_velger(hunt);
    if (state === 'gjemmer') this.on_gjemmer();
    if (state === 'jakt') {
      for (const p of hunt.monsters) if (p.id !== ME && p.first) this.fetch(figureOf(p.kind));
      if (mine.monster && !this.beast) this.wear();
      this.on_jakt();
    }
    if (state === 'slutt') { this.pack.bots.forEach((b, i) => this.pack.home(b, i)); board.show(true); }
  }

  // Apene som er med hos den som leder, er med her også.
  match() {
    const { pack, net, hunt } = this;
    const b = pack.follow(net.names);
    if (!b) return;
    pack.home(b, pack.bots.indexOf(b));
    const p = hunt.get(b.id);
    if (hunt.state === 'jakt' && p?.monster && !p.first) b.team = true;
    if (hunt.state === 'jakt' && p?.monster && p.first) this.embody();
  }

  // Det går videre hos vennene dine mens det er mørkt her, eller mens et monster tar deg. Monstrene venter så lenge.
  behind(delta) {
    const { game, hunt, net, pack } = this;
    if (!net.company) return;
    const { scare } = game;
    if (scare && !this.beast && this.state === 'jakt' && !this.lost) {
      // Den som ble tatt, sier fra med en gang.
      this.lost = true;
      const s = this.seekers.find((o) => o.monster === scare.monster);
      if (!net.leads) net.tell('au', { b: s?.id }, net.boss);
    }
    this.sync();
    if (!net.leads) this.count(delta); else if (!(scare && hunt.state === 'ferdig')) hunt.update(delta);
    pack.update(delta);
    this.curtains.update(delta, this.passers, game.sound);
  }

  // Klokka går her også, mellom hver gang vi får høre hvordan det står.
  count(delta) {
    const { hunt } = this;
    if (hunt.state === 'jakt') hunt.clock = Math.max(0, hunt.clock - delta); else hunt.wait = Math.max(0, hunt.wait - delta);
  }

  get passers() { const { pack, seekers, game } = this; return [game.head, ...pack.walkers, ...pack.pals.filter((p) => !p.beast || this.state !== 'jakt'), ...seekers.filter((s) => s.pal || s.hunter.state === 'jager').map((s) => s.hunter)]; }

  // Noe et monster gjør med deg. Hos den som leder, kommer det fra leteren.js, og ellers derfra over nettet.
  smells({ hunter }) {
    const { game } = this;
    game.sound.from('pust', [hunter.x, 1.6, hunter.z], { level: 1.6, reach: 8 });
    game.shudder?.(0.4, 200);
    this.warned = 9; // da skal ingen si at du skal stå stille
    game.say('It smells you.\nMove!', 4);
  }

  sniffs() { if (this.taught < 3) { this.taught++; this.game.say('Hold still!', 2.5); } }

  // En venn som er monster, brøler.
  roarOf(pal, kind) {
    const body = bodyOf(kind);
    this.game.hitVoice(V(pal.x, 1.4, pal.z))?.once('hyl2', 1.2, undefined, body.pitch);
    this.pack.roar(body.roar, SHOWS, pal);
  }

  // Kalles i hvert bilde mens du er på vei.
  sheathe(delta) {
    this.net.update(delta);
    this.behind(delta);
    if (!this.then || !this.game.trip?.moved) return;
    const { then } = this;
    this.then = null;
    then();
  }

  save() {
    const { mine, hunt } = this;
    if (this.saved || !mine.score) return;
    this.saved = true;
    const row = { score: mine.score, caught: mine.got, hid: Math.round(mine.hid), safe: mine.safe, round: hunt.round };
    beat('monsteret', { score: row.score, caught: row.caught });
    enter('monsteret', row);
  }

  // --- Hvert bilde ---

  update(delta) {
    const { game, hunt, pack, board } = this;
    this.time += delta;
    this.fresh = Math.max(0, this.fresh - delta);
    this.roared = Math.max(0, this.roared - delta);
    if (this.eager && !this.roared) { this.eager = false; this.pressUse(); } // trykket som kom litt for tidlig
    this.lunge = Math.max(0, (this.lunge ?? 0) - delta);
    if (!game.inVR) this.whisper(delta);
    if (this.after && (this.after.left -= delta) <= 0) { game.say(this.after.words, 2.6); this.after = null; if (this.gift) this.gift.left = 2.6; }
    this.present(delta);
    game.glimt = 60; // ingen falske skremsler her
    this.net.update(delta);
    if (!this.net.leads) { this.net.play(); this.match(); if (this.then) return; }
    else if (hunt.state === 'hjem' && !this.then) this.wait(delta);
    if (this.net.leads && hunt.state === 'velger') { const b = pack.arrive(delta); if (b) hunt.join({ id: b.id, name: b.name, ape: b.who.ape }); }
    this.sync();
    if (!this.net.leads) this.count(delta);
    else hunt.update(delta);
    if (this.then) return; // på vei hjem
    this.shine(delta);
    this.gate.update(delta);
    board.update(delta, hunt, ME);
    this.feel(delta);
    if (hunt.state === 'jakt') {
      for (const s of this.seekers) s.update(delta);
      if (this.beast) this.search(delta);
      else if (this.nook && this.unseen && !game.scare) this.climb('gjemt', {}, delta);
    }
    pack.update(delta);
    this.reach();
    this.curtains.update(delta, this.passers, game.sound);
    this.marks.update(delta, game.head);
    this.standing.update(delta, ['gjemmer', 'jakt'].includes(this.hunt.state) && !game.scare, { rows: this.hunt.table.map((p) => ({ id: p.id, name: p.name, score: p.score, you: p === this.mine, colour: p.monster ? '#ff6a4d' : '#6fc3ff' })), time: Math.max(0, this.hunt.state === 'jakt' ? this.hunt.clock : this.hunt.wait) });
    this.wearBadges(delta);
  }

  // Venter på apene den første gangen. Kommer ikke alle fram, begynner vi med dem som er her.
  wait(delta) {
    const { pack, hunt, game } = this;
    if (this.net.asking) return; // kanskje en venn alt er i gang her
    const b = pack.arrive(delta);
    if (b) hunt.join({ id: b.id, name: b.name, ape: b.who.ape });
    const late = this.time > WAITS;
    if (pack.bots.length && (!pack.waiting?.length || pack.bots.length >= pack.room) && (pack.fetched || late)) hunt.open();
    else if (!this.alone && !pack.bots.length && (pack.fetched || this.time > 2 * WAITS)) { this.alone = true; game.say('No apes came.\nTry again later.', 6); }
  }

  // Reglene får vite hvor alle er.
  sync() {
    const { hunt, game, pack } = this;
    Object.assign(this.mine, { x: game.head.x, z: game.head.z, head: game.head });
    for (const b of pack.bots) { const p = hunt.get(b.id); if (p) Object.assign(p, { x: b.x, z: b.z }); }
  }

  shine(delta) {
    const { game } = this;
    const hiding = this.state === 'jakt' && !this.beast;
    this.dark += clamp((hiding ? 1 : 0) - this.dark, -delta / 1.2, delta / 1.2);
    const calm = ['velger', 'hjem', 'slutt'].includes(this.state) ? BRIGHT : 1.12;
    this.light += (calm - this.light) * Math.min(1, delta * 2);
    game.world.setPower(1 - 0.94 * this.dark * (2 - this.dark));
    if (RICH) gaze.uHunt.value += ((this.state === 'jakt' ? 1 : 0) - gaze.uHunt.value) * Math.min(1, delta * 1.5);
    game.world.setDim(1 - lerp(this.light, DARK, this.dark));
    this.curtains.shade(lerp(1.15, 0.3, this.dark));
    if (this.beast) this.tint.set(1.1, 0.96, 0.88); // slik ser et monster
  }

  // Er du skjult, og hvor mye rører du deg?
  feel(delta) {
    const { game } = this;
    const { head } = game;
    const nook = this.beast ? null : this.curtains.at(head.x, head.z) ?? null;
    // Så det deg gå inn, hjelper ikke forhenget.
    if (nook !== this.nook) this.spotted = Boolean(nook) && (this.seekers.some((s) => s.after && s.hunter.lost < 1) || this.pack.team.some((b) => b.known?.who.you && b.sees(head, 6)));
    if (!this.hunted) this.spotted = false;
    this.nook = nook;
    const { hideouts } = this;
    for (const c of this.curtains.list) c.stay = Math.max(0, c.stay + (hideouts.includes(c) && this.state === 'jakt' ? delta : -delta));
    let moved = this.eye ? head.distanceTo(this.eye) / Math.max(delta, 0.001) : 0;
    this.eye = (this.eye ?? V()).copy(head);
    if (moved > 12) moved = 0; // du ble flyttet
    this.pace = lerp(this.pace, moved, Math.min(1, delta * 8));
    let waved = 0;
    for (const [side, { position }] of Object.entries(game.hands())) {
      const last = (this.held[side] ??= position.clone());
      waved = Math.max(waved, position.distanceTo(last) / Math.max(delta, 0.001));
      last.copy(position);
    }
    this.wave = lerp(this.wave, Math.min(waved, 6), Math.min(1, delta * 8));
  }

  // På skjerm er det vanskeligere å høre hvor det er. Da sier vi fra når det er like ved, og når du er skjult.
  whisper(delta) {
    this.warned = Math.max(0, (this.warned ?? 0) - delta);
    if (this.beast || this.state !== 'jakt' || this.warned > 0 || this.hunted) return;
    const { head } = this.game;
    const near = this.seekers.some((s) => s.awake && Math.hypot(s.hunter.x - head.x, s.hunter.z - head.z) < 7);
    if (near) { this.warned = 12; this.game.say(this.unseen ? 'It is close!\nHold still.' : 'It is close!\nHide!', 2.2); }
    else if (this.unseen && !this.told.has('trygg')) { this.told.add('trygg'); this.warned = 4; this.game.say('You are hidden.\nHold still!', 2.4); }
  }

  // Er det lenge siden du så noen, røper en av dem seg.
  search(delta) {
    this.quiet = this.pack.left.some((b) => b.seen) ? 0 : this.quiet + delta;
    if (this.quiet < QUIET) return;
    this.quiet = QUIET - HINTS;
    this.pack.giveAway(SHOWS);
  }

  wearBadges(delta) {
    const { hunt, pack, badges } = this;
    const on = hunt.state === 'velger';
    if (!on && ![...badges.values()].some((b) => b.sprite.visible)) return;
    const all = hunt.all;
    for (const [id, badge] of badges) if (!pack.bots.some((b) => b.id === id)) { badge.dispose(); badges.delete(id); } // en venn tok plassen
    for (const b of pack.bots) {
      const p = hunt.get(b.id);
      if (!p) continue;
      if (!badges.has(b.id)) badges.set(b.id, new Badge(this.group));
      const badge = badges.get(b.id);
      if (p.kind) badge.set(p.kind, COLOURS[all.indexOf(p) % COLOURS.length]);
      badge.update(delta, { x: b.x, y: 1.2 * b.size + 0.12, z: b.z }, on);
    }
  }

  // --- Det du kan gjøre som monster ---

  // Brølet. Apene i nærheten skvetter, og et øyeblikk skinner de gjennom veggene.
  pressUse() {
    const { game } = this;
    if (this.state !== 'jakt' || !this.beast) return;
    const used = this.spend(0);
    if (this.roared > 0) { if (!used) { game.flat('klikk', 0.5); this.eager = !game.inVR && this.roared < 1.5; } return; }
    const body = bodyOf(this.mine.kind);
    this.roared = ROAR;
    game.flat('hyl2', 0.75, body.pitch);
    game.shudder(0.9, 500);
    this.pack.roar(body.roar, SHOWS);
    if (!game.inVR && !this.pack.left.some((b) => b.shown > 0)) game.say('Nobody near.\nTry somewhere else.', 2);
    if (this.net.company) this.net.tell('brol', { k: this.mine.kind });
  }

  // Den andre evnen til monsteret.
  second() {
    if (this.state !== 'jakt' || !this.beast) return false;
    this.spend(1);
    return true;
  }

  // Bruker en av evnene. Det du kaster, lander litt etterpå, så vi husker hva det var.
  spend(slot) {
    const { game, mine: { kind } } = this;
    const powers = game.cast?.powers;
    const held = powers?.throws.held;
    const before = this.using;
    if (!held) this.using = powerOf(kind, slot); // et smell treffer med en gang
    if (!powers?.use(kind, slot)) { this.using = before; return false; }
    if (held) return true;
    if (this.using.what !== 'kast' && !this.using.wings) powers.rest = Math.max(powers.rest, POWER);
    return true;
  }

  // Hvilken evne du er midt i når du tar noen.
  get via() {
    const { powers } = this.game.cast ?? {};
    return powers?.hug ? 'klem' : powers?.saw > 0 ? 'sag' : powers?.rush > 0 ? this.using?.what : undefined;
  }

  // Det evnene dine kan treffe: apene det ikke er en vegg foran. De du ikke ser, hjelper vi deg ikke å sikte på.
  get preys() {
    if (this.state !== 'jakt' || !this.beast || this.fresh > 0) return [];
    const { head } = this.game;
    return this.pack.left.filter((b) => !this.bane.wallsBetween(head.x, head.z, b.x, b.z)).map((b) => ({
      key: b, hidden: !b.seen, at: V(b.x, 0.7 * b.size, b.z),
      hit: () => this.strike(b),
      hold: (x, z) => {
        if (b.pal || !this.net.leads || this.bane.wallsBetween(b.x, b.z, x, z)) return;
        Object.assign(b.chimp, { x, z });
        if (!(b.pause > 0.1)) b.stop('freeze', 0.3, { fear: 1 });
      },
    }));
  }

  // Evnen din traff b. Er du helt inntil, har du den. Ellers blir den ør, treg eller sittende fast. Venner blir bare synlige.
  strike(b) {
    const { using, game, net, pack } = this;
    const { what, thing } = using ?? {};
    const far = Math.hypot(b.x - game.head.x, b.z - game.head.z);
    if (['klem', 'sag'].includes(what) || (['storm', 'hopp'].includes(what) && far < CLOSE)) { this.grip(b, what); return; }
    if (b.pal) { b.shown = SHOWS; return; }
    const how = thing === 'nett' ? 'nett' : what;
    if (!pack.daze(b, how)) return;
    if (!net.leads) net.tell('evne', { i: net.wire(b.id), w: how }, net.boss);
    const [words, colour] = AFTER[how === 'nett' ? 'webbed' : how === 'skudd' ? 'slow' : 'dizzy'];
    this.marks.show(V(b.x, 1, b.z), words, colour, game.head, { big: 0.9 });
    this.climb('traff', { via: what }, 1, b);
  }

  // Syren, boblene og lynet ditt. Svarer ja når de traff en ape.
  impact(bolt, from) {
    if (!bolt.mine) return undefined;
    const prey = this.preys.find((o) => passes(from, bolt.at, o.at) < 0.45 + bolt.size);
    prey?.hit();
    return Boolean(prey);
  }

  // Du har tak i b. Vi husker hvordan, for det neste monsteret kan kreve det.
  grip(b, via = this.via) {
    this.how.set(b.id, { via, stuck: b.webbed > 0, cloth: Boolean(b.nook) || this.time - (b.cloth ?? -99) < HID, early: this.plan.time - this.hunt.clock < EARLY });
    this.take(b.id, ME);
  }

  // På skjermen har du ingen hender. Da holder monsteret armene fram foran seg, og strekker dem når en ape er nær.
  paws(hands) {
    const { game } = this;
    if (game.inVR) return hands;
    this.grab = (this.grab ?? 0) + ((this.close || this.lunge > 0 ? 1 : 0) - (this.grab ?? 0)) * (this.lunge > 0 ? 0.3 : 0.12);
    return heldOut(game.head, game.forward, this.time, KINDS[game.dressing], this.grab);
  }

  // På skjerm griper du etter det du ser på med et klikk eller E, og når litt lenger enn når du bare går.
  pressSwing() {
    if (this.game.inVR || !this.beast || this.state !== 'jakt') return false;
    if (!(this.lunge > 0)) { this.lunge = LUNGE; this.game.flat('sveip', 0.4, 0.8); }
    return true;
  }

  // Har du tak i noen? En hånd på dem eller et langt skritt er nok.
  reach() {
    const { game } = this;
    const { head } = game;
    this.close = false;
    if (this.state !== 'jakt' || !this.beast || this.fresh > 0) return;
    const hands = game.inVR ? Object.values(game.hands()) : [];
    const { reach } = bodyOf(this.mine.kind);
    const ahead = (b, far) => ((b.x - head.x) * game.forward.x + (b.z - head.z) * game.forward.z) / (far * Math.hypot(game.forward.x, game.forward.z) || 1) > 0.8;
    for (const b of this.pack.left) {
      if (b.nook) b.cloth = this.time;
      if (game.cast?.powers.hug?.key === b) continue; // den slipper ikke unna, men klemmen skal bli ferdig
      const far = Math.hypot(b.x - head.x, b.z - head.z);
      if (far < 2.4 && b.seen) this.close = true;
      if (!game.inVR && far < GRASP && ahead(b, far) && b.seen) game.overButton = performance.now(); // prikken blir gul når et klikk når fram
      const touched = hands.some((h) => Math.hypot(h.position.x - b.x, h.position.z - b.z) < HAND && h.position.y < 1.9);
      if ((far < reach || touched || (this.lunge > 0 && far < GRASP && ahead(b, far))) && !this.bane.wallsBetween(head.x, head.z, b.x, b.z)) this.grip(b);
    }
  }

  // id ble tatt av by. Leder en venn, er det der det avgjøres.
  take(id, by) {
    const { net, hunt } = this;
    if (net.leads) return hunt.take(id, by);
    if (by === ME && net.may(id)) net.tell('ta', { i: net.wire(id) }, net.boss);
    return false;
  }

  // Et av monstrene tok deg. Du er i startrommet når det blir lyst, og nå jakter du sammen med dem.
  lose() {
    const s = this.seekers.find((o) => o.monster === this.game.scare?.monster) ?? this.seekers[0];
    this.lost = false;
    if (!this.net.leads) {
      if (!this.beast && this.state === 'jakt') { this.nook = null; this.wear(); this.game.say('It got you!\nNow you hunt too.', 4); }
      return false;
    }
    if (s) { s.monster.prey = null; Object.assign(s.hunter, { state: 'lusker', goal: null, stun: 1 }); s.choose(); }
    this.take(ME, s?.id);
    return false;
  }

  reset() {}

  leave() {
    this.gone = true;
    this.save();
    this.net.dispose();
    for (const s of this.seekers) s.leave();
    for (const badge of this.badges.values()) badge.dispose();
    this.board.dispose();
    this.standing.dispose();
    this.pack.dispose();
    this.curtains.dispose();
    giveBack(this.quest);
  }
}
