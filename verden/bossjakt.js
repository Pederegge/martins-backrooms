// Bossjakt: de største monstrene etter hverandre i arenaen, på tid. Klokka går bare mens du slåss.
// Rekkefølgen og hvor vanskelig det er, står som BOSSES i lett.js, og hva hver av dem kan, i monstre/bosser.js.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { HUGE, MIDDLE, arenaMap, openGate, shutGate, standBoard } from './gladiator.js';
import { number } from './fellesskap.js';
import { FightNet } from './kampnett.js';
import { BOSSES, onScreen, TEAM } from './lett.js';
import { Tide } from './medgang.js';
import { level, livesOf, rules } from './nivaa.js';
import { beat, clock, giveBack, recordOf, setAside } from './moduser.js';
import { Race } from './rekordjakt.js';
import { enter, openList, unlisted } from './toppliste.js';
import * as style from './tavlestil.js';
import { Team } from './lagkamerater.js';
import { SKILLS } from '../monstre/evner.js';
import { CALM } from '../monstre/flokk.js';
import { PACKED } from '../monstre/kampspill.js';
import { Meal } from '../monstre/sluk.js';
import { KINDS } from '../monstre/monster.js';
import { Brood } from '../monstre/yngel.js';
import { counts, livesIn, pick } from './valg.js';

const LATER = ['golem', 'sag', 'bamse', 'edderkopp', 'krabbe', 'kryper', 'bukk', 'kriger', 'sagmann', 'orm', 'flaggermus', 'mutant', 'romvesen', 'kjempe', 'liten']; // hentes mens du spiller, i den rekkefølgen de trengs
const ALL = BOSSES.order.length;
const RECORD = 'bossjakt15'; // en ny rekord begynner når det blir flere bosser
const LONG = 'bossjaktlang'; // flest bosser på rad når dere spiller flere runder. Den ligger bare på enheten
const LAPS = { one: 1, two: 2, three: 3, endless: Infinity };
// Hvor sterkt sverdet er når en boss kommer i den første runden, og etter den siste sverddelen. I runde to har du alle, og da må de tåle mer.
const powerAt = (i) => BOSSES.power + BOSSES.order.slice(0, i).filter((b) => b.prize === 'sverddel').length;
const bite = (i) => 1 + 0.5 * powerAt(i);
const SHIELDS = [2, 6, 10]; // etter disse bossene ligger det en del til skjoldet i sanden, aldri samtidig med en sverddel
const PATIENCE = 14;     // så lenge venter dere på en venn som ikke tar sverdet eller premien, i sekunder
const LIES = 12;         // så lenge ligger blasteren før du får den uansett, så ingen blir stående
const HINT = 14;         // sekunder før du får høre om sverdet igjen

export const map = () => arenaMap('Boss rush', 'bossjakt', (quest) => new BossRush(quest));

export class BossRush {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, giants: {}, waiting: [], kinds: new Set(['vanlig', 'stor']), hello: 'Pull out the sword.\nBeat all the bosses!' });
    openList('bossjakt');
    setAside(quest);
    this.board = standBoard(quest);
    this.race = new Race(game, game.world.group, 'bossjakt', { value: (r) => r.beaten ?? 0 });
    const water = bane.things.find((t) => t.type === 'sverd');
    this.spot = new THREE.Vector3((water.x + 0.5) * CELL, 0.6, (water.y + 0.5) * CELL + 3.4); // her dukker premiene opp
    this.fetch();
    this.team = new Team(this);
    this.meal = new Meal(game, this.team);
    this.brood = new Brood(game);
    this.net = new FightNet(this);
    this.tide = new Tide();
    this.begin();
  }

  // Henter figurene, én om gangen. Kommer en av dem ikke fram, hoppes den bossen over.
  async fetch() {
    for (const kind of LATER) {
      const learn = await this.game.recruit(kind).catch((error) => console.warn(kind, error));
      if (this.gone) return;
      if (learn) this.waiting.push([kind, learn]);
      else this.kinds.add(`uten ${kind}`);
    }
    for (const [name, Kind] of Object.entries(HUGE)) {
      const one = await Kind.make(this.game).catch((error) => console.warn(name, error));
      if (this.gone) { one?.dispose(); return; }
      if (one) this.waiting.push([name, () => { this.giants[name] = one; }]);
      else this.kinds.add(`uten ${name}`);
    }
  }

  begin() {
    const { game, quest } = this;
    Object.assign(this, { order: BOSSES.order, mixed: false, state: 'sverd', beaten: 0, geared: false, time: 0, wait: HINT, waited: 0, health: 1, short: false, listed: false, paid: undefined, goal: ALL * LAPS[pick('bossjakt', 'rounds')], long: recordOf(LONG).beaten ?? 0, best: recordOf(RECORD).time ?? 0 });
    this.dropPrize();
    this.drop(this.pistol);
    this.pistol = quest.addItem('blaster', this.spot.clone().add(new THREE.Vector3(-1.1, 0.1, -2.6))); // den ligger ved steinen fra starten
    this.drop(this.shield);
    this.shield = null;
    this.meal.reset();
    this.brood.stop();
    this.huge?.clear();
    game.clearFoes();
    this.net.empty();
    game.loseSkills();
    game.resetSword({ owned: false, power: 0 });
    this.tide.set(0);
    this.net.start(livesIn('bossjakt', livesOf));
    this.team.begin();
    game.unlock();
  }

  // Hvilken runde dere er i, fra 0, og hvilken boss i den.
  get lap() { return Math.floor(Math.min(this.beaten, this.goal - 1) / ALL); }
  get at() { return Math.min(this.beaten, this.goal - 1) % ALL; }
  get boss() { return this.order[this.at]; }

  // Produsenten kan bestemme hvem av dem som er igjen i runden, som kommer nå, se tvboss.js. De to bytter plass. Premien og tempoet hører til plassen, og den får så mye å tåle at det passer med sverdet du har.
  bring(kind) {
    const to = this.order.findIndex((b) => b.kind === kind);
    if (to <= this.at || this.state === 'slag') return;
    const kinds = this.order.map((b) => b.kind);
    [kinds[this.at], kinds[to]] = [kinds[to], kinds[this.at]];
    this.arrange(kinds);
  }

  arrange(kinds) {
    const { order } = BOSSES;
    if (!Array.isArray(kinds) || kinds.length !== ALL || !order.every((b) => kinds.includes(b.kind))) return;
    this.order = order.map((spot, i) => {
      const own = order.findIndex((b) => b.kind === kinds[i]);
      if (own === i) return spot;
      const huge = kinds[i] in HUGE || spot.kind in HUGE;
      return { ...order[own], prize: spot.prize, danger: spot.danger, pace: huge ? order[own].pace : spot.pace, fit: bite(i) / bite(own) };
    });
    this.mixed = this.order.some((b, i) => b !== order[i]);
  }

  get friends() { return this.net.company ? this.net.pals.length : 0; }

  // Sekunder før en boss kan snu seg mot en annen av dere, se kampnett.js.
  get keeps() { return BOSSES.keeps; }

  // Hvor mye mer bossen tåler enn det som står i bosser.js: graden, hvor mange dere er, om det er folk eller boter, og runden.
  get bulk() {
    const bots = this.friends ? 0 : Math.max(0, this.team.bots.length - 2);
    const again = this.lap ? (bite(ALL) / bite(BOSSES.order.findIndex((b) => b.kind === this.boss.kind))) * (1 + BOSSES.laps.tough * this.lap) : 1;
    return (this.lap ? 1 : this.boss.fit ?? 1) * BOSSES.grades[level()].tough * (1 + BOSSES.friend * this.friends ** 0.7 + BOSSES.bot * bots) * again * (this.friends ? this.tide.foes : 1);
  }

  // Slaget livvakten er av, og hvor mye mer den tåler enn de små, som tåler ett slag. Se BOSSES.guards.
  get guard() {
    const { kinds } = BOSSES.guards;
    const ready = kinds.slice(0, 1 + Math.floor(((this.lap ? ALL - 1 : this.at) / ALL) * kinds.length)).filter((k) => this.kinds.has(KINDS[k].figure ?? k));
    return ready.at(-1) ?? 'vanlig';
  }

  get grit() { return this.friends && BOSSES.guards.kinds.includes(this.game.queue[0]) ? BOSSES.guards.tough * bite(this.lap ? ALL : this.at) : 1; }

  // Slipper opp en livvakt til når det mangler en.
  escort(delta, boss) {
    const { game, friends } = this;
    if (!friends) return;
    const { kinds, every } = BOSSES.guards;
    const up = game.monsters.filter((m) => m.away <= 0 && kinds.includes(m.name)).length + game.queue.filter((k) => kinds.includes(k)).length;
    if (up >= Math.min(friends + 1, this.net.pool - 2)) return; // én plass til bossen og én til de små
    this.relief -= delta;
    if (this.relief > 0 || game.trip) return;
    this.relief = every * this.tide.pause;
    const wide = 0.4 * boss.kind.size;
    game.nest = { near: 2.4, ring: [wide + 1.2, wide + 2.6], ...game.nest, x: boss.hunter.x, z: boss.hunter.z, guard: this.guard };
    game.queue.unshift(this.guard);
  }

  // Og hvor hardt den presser på.
  get pace() {
    const { laps, haste, grades } = BOSSES;
    const { stand, heave } = grades[level()];
    const pace = { ...CALM, ...this.boss.pace, stand, heave };
    if (this.lap) Object.assign(pace, { pause: Math.min(laps.pause, pace.pause) * laps.haste ** this.lap, windup: Math.max(0.55, Math.min(laps.windup, pace.windup) * laps.warning ** this.lap), steady: 1, firm: Math.max(1.8, pace.firm), tricks: true });
    if (this.friends) Object.assign(pace, { pause: pace.pause * haste * this.tide.pause, miss: BOSSES.miss * this.tide.pause, together: pace.together + 1, wide: 1, firm: pace.firm * (1 + BOSSES.firm * this.friends) });
    return pace;
  }

  // Alle rundene er like lange. Er det flere, står det hvilken dere er i.
  get step() { return `${this.lap ? `Round ${this.lap + 1}: ` : ''}Boss ${this.at + 1} of ${ALL}`; }

  get lines() {
    if (this.state === 'sverd') return ['Pull out', 'the sword'];
    if (this.state === 'ferdig') return ['All beaten', clock(this.time)];
    return [this.state === 'slag' ? this.boss.name : this.step, clock(this.time)];
  }

  get mood() {
    const fighting = this.state === 'slag';
    return { tension: fighting ? 0.7 + 0.05 * (this.lap ? ALL - 1 : this.at) : 0.2, hunted: fighting, heat: Math.min(1, this.beaten / (ALL - 1)) };
  }

  update(delta) {
    const { game } = this;
    this.wait -= delta;
    this.team.apart(this.net.company);
    this.team.update(delta);
    const { state } = this;
    this.race.race(delta, ['slag', 'pause', 'premie'].includes(state) && !game.scare, this.beaten, { team: this.net.company });
    this.meal.update(delta, state === 'slag');
    this.huge?.update(delta);
    if (this.shut && state === 'ferdig') this.shut = !openGate(game);
    // Nye figurer settes inn når ingen slåss, én for hvert bilde.
    if (state !== 'slag' && this.waiting.length) this.learnNow(this.waiting[0][0]);
    if (this.net.company) this.together(delta);
    if (state === 'sverd') {
      if (game.sword.owned) {
        if (!this.geared) this.gear();
        this.alone = (this.alone ?? 0) + delta;
        if (this.pistol && !this.pistol.taken && this.alone < LIES) return void this.draw();
        if (!game.blaster.owned) { game.gainBlaster(); this.drop(this.pistol); }
        if (!this.net.follows && this.all(delta)) this.rest();
      }
    } else if (this.net.follows) this.watch(delta);
    else if (state === 'pause' && this.wait <= 0 && this.all(delta)) this.next();
    else if (state === 'slag') this.fight(delta);
    this.draw();
  }

  gear() {
    this.geared = true;
    this.game.sword.power = Math.max(BOSSES.power, this.strong ?? 0);
    this.alone = 0;
    if (!this.game.blaster.owned) this.game.say('Take the blaster!', 4);
  }

  learnNow(kind) {
    const i = this.waiting.findIndex(([k]) => k === kind);
    if (i < 0) return;
    const [[, learn]] = this.waiting.splice(i, 1);
    learn();
    this.kinds.add(kind);
  }

  // --- Med venner over nett, se kampnett.js. Lederen slipper løs bossene, og her skjer det samme. ---

  // Har du det du trenger før neste boss?
  get ready() { return this.state !== 'slag' && this.game.sword.owned && (!this.prize || this.prize.taken); }

  // Er alle klare? Du slipper å vente lenge på en som ikke er det.
  all(delta) {
    this.waited += delta;
    return !this.net.company || (this.net.allReady && this.ready) || this.waited > PATIENCE;
  }

  // Titanen og sjømonsteret er for store til å være de samme hos alle. De hoppes over når dere er flere.
  together() {
    if (!this.huge) return;
    this.huge.clear();
    this.huge = null;
    this.brood.stop();
    if (this.net.leads && this.state === 'slag') { this.state = 'pause'; this.wait = 1; }
  }

  // Du kom midt i, eller er med på en kamp lederen styrer.
  watch(delta) {
    const { game } = this;
    if (game.sword.owned && !this.geared) this.gear();
    if (this.state !== 'slag') return;
    this.time += delta;
    const m = game.monsters.find((o) => o.name === this.boss.kind && o.away <= 0);
    if (m) this.health = Math.max(0, Math.min(1, m.health / (m.whole ?? m.kind.health)));
  }

  get standing() { return { s: this.state, n: this.beaten, t: Math.round(this.time * 10) / 10, v: Math.round(this.wait * 10) / 10, p: this.game.sword.power, k: this.short, h: this.tide.level, ...(this.mixed && { o: this.order.map((b) => b.kind) }) }; }

  // Det lederen sier.
  stands(d, fresh) {
    const beaten = number(d.n, 0, 9999);
    this.strong = number(d.p, 0, 9);
    this.time = number(d.t, 0, 1e5);
    this.short = d.k === true;
    this.tide.set(d.h);
    if (d.o) this.arrange(d.o);
    if (d.s === 'sverd') { if (this.state !== 'sverd') this.begin(); return; }
    if (this.state === 'sverd' && !fresh && !this.game.sword.owned && d.s === 'pause') return;
    if (beaten > this.beaten && !fresh && this.state === 'slag') { this.beaten = beaten - 1; this.down(); } else {
      const { lap } = this;
      this.beaten = beaten;
      if (this.lap > lap && !fresh && d.s !== 'ferdig') this.turn();
      if (fresh && this.lap) this.listed = true; // kom du etter at den første runden var over, var du ikke med på hele
    }
    if (d.s === 'slag' && this.state !== 'slag') this.open();
    else if (d.s === 'pause' && this.state !== 'pause') { this.state = 'pause'; this.wait = number(d.v, 0, 20); }
    else if (d.s === 'ferdig' && this.state !== 'ferdig') this.win();
  }

  rest() {
    this.waited = 0;
    this.state = 'pause';
    this.wait = this.booker?.waits ?? BOSSES.rest;
    this.cheer(4);
  }

  next() {
    const { figure = this.boss.kind } = KINDS[this.boss.kind] ?? {};
    if (this.net.company && this.boss.kind in HUGE) { this.short = true; this.skip(); return; }
    if (this.kinds.has(`uten ${figure}`)) { this.skip(); return; }
    if (!this.kinds.has(figure)) return; // ikke hentet ennå. Klokka står
    const { game, boss } = this;
    this.open();
    this.huge?.clear();
    this.huge = this.giants[boss.kind] ?? null;
    const { huge } = this;
    const kinds = huge ? [] : [boss.kind];
    game.wave(kinds.length, kinds, PACKED + Math.min(TEAM.extra, this.friends));
    this.had = this.quest.lives;
    this.relief = BOSSES.guards.first;
    const { friends } = this;
    const soon = BOSSES.soon ** Math.min(1, friends) * (friends ? this.tide.pause : 1);
    const small = boss.brood && { ...boss.brood, most: boss.brood.most + BOSSES.more * friends, first: boss.brood.first * soon, every: boss.brood.every * soon, spare: friends };
    this.brood.begin(boss.brood && this.kinds.has(KINDS[boss.brood.kind].figure ?? boss.brood.kind) ? small : null);
    if (huge) huge.rouse(boss.blows * rules().tough * this.bulk, MIDDLE);
  }

  // Denne bossen er ikke med.
  skip() {
    this.beaten++;
    if (this.beaten >= this.goal) this.win(); else if (this.at === 0) this.turn();
  }

  // En hel runde er over, og så kommer de igjen, sterkere.
  turn() {
    this.score();
    this.shield = null;
    this.wait = BOSSES.rest;
    this.game.say(`Round ${this.lap + 1}!\nNow they are stronger.`, 5);
    this.game.sound.shine('stor', 16);
  }

  open() {
    const { game, boss } = this;
    this.state = 'slag';
    this.left = Infinity;
    this.health = 1;
    this.bane.settings.danger = boss.danger;
    shutGate(game);
    const { bulk } = this;
    for (const m of game.monsters) m.bulk = bulk; // tas i bruk når bossen kommer opp
    game.crowd.pace = onScreen(this.pace, game.inVR);
    game.sound.mark('bolge');
    game.sound.shine('stor', 24);
    this.cheer(5);
    game.say(boss.kind === 'sagboss' ? `${boss.name}!\nHit his shots back!` : `${boss.name}!`, 4);
  }

  fight(delta) {
    const { game, boss } = this;
    this.time += delta;
    const { huge } = this;
    if (huge?.alive) {
      this.health = huge.boss.health / huge.boss.whole;
      this.brood.update(delta, huge.state === 'opp' ? null : { x: huge.x, z: huge.z, angry: huge.boss.fury, wide: 2 });
      return;
    }
    const m = game.monsters.find((o) => o.name === boss.kind && o.away <= 0);
    if (m) {
      // Mister du et liv, er bossen like skadet når den kommer igjen.
      this.left = m.health = Math.min(m.health, this.left);
      this.health = Math.max(0, m.health / (m.whole ?? m.kind.health));
      if (!(m.sunk > 0)) this.escort(delta, m);
      this.brood.update(delta, m.sunk > 0 ? null : { x: m.hunter.x, z: m.hunter.z, angry: m.fury, wide: 0.4 * m.kind.size });
      return;
    }
    if (game.queue.includes(boss.kind)) return;
    // Bossen er slått, og da gir de små seg også.
    game.queue.length = 0;
    this.brood.stop();
    for (const o of game.monsters) if (o.away <= 0) game.fell(o, null, false);
    this.down();
  }

  down() {
    const { game, boss } = this;
    this.dropPrize();
    if (!this.net.follows) this.tide.judge(this.had - this.quest.lives, this.friends + 1);
    this.beaten++;
    this.waited = 0;
    this.team.won();
    this.health = 0;
    this.cheer(7);
    game.sound.mark('seier');
    if (this.beaten >= this.goal) { this.win(); return; }
    const again = this.beaten > ALL;
    const wins = this.at === 0 || (again && boss.prize === 'sverddel') ? 'liv' : boss.prize; // sverdet er helt etter den første runden
    if (wins) {
      const free = Object.keys(SKILLS).filter((id) => !game.skills.owned.has(id) && !game.bracelet.waiting.includes(id));
      const prize = wins === 'evne' && !free.length ? 'liv' : wins; // har du alle evnene, får du et liv
      this.prize = this.quest.addItem(prize, this.spot, prize === 'evne' ? free[Math.floor(Math.random() * free.length)] : undefined);
    }
    // Ligger det en fra før, får den ligge. Den du ikke har tatt, er ikke borte.
    if (game.gainShield && SHIELDS.includes(this.beaten) && (!this.shield || this.shield.taken)) this.shield = this.quest.addItem('skjold', this.spot.clone().add(new THREE.Vector3(1.6, 0.35, 0)));
    if (this.at === 0) this.turn(); else game.say(`${again ? `${this.beaten}` : `${this.beaten} of ${ALL}`} beaten!`, 3);
    game.refill?.(); // fullt magasin til neste boss
    this.state = 'pause';
    this.wait = this.booker?.waits ?? BOSSES.rest;
  }

  // Setter runden inn på lista. Bare den første runden teller der, så alle kan sammenlignes. Resten gir poeng, og blir den lange rekka di.
  score() {
    const { beaten, time } = this;
    if (counts('bossjakt')) beat(LONG, { beaten });
    this.long = recordOf(LONG).beaten ?? 0;
    if (this.listed) return { place: 0, better: false };
    this.listed = true;
    this.paid = Math.min(beaten, ALL);
    if (beaten < ALL) { beat(RECORD, { beaten }); return { place: enter('bossjakt', { beaten, time }), better: false }; }
    if (this.short) { unlisted('bossjakt', { beaten: ALL, time }); return { place: 0, better: false }; } // uten de to største teller tiden ikke
    const had = recordOf(RECORD).time;
    const better = beat(RECORD, { time, beaten: ALL }, ['time']) && (!had || time < had);
    this.best = recordOf(RECORD).time;
    return { place: enter('bossjakt', { beaten: ALL, time }), better };
  }

  // Poengene for bossene etter den første runden.
  extra() {
    const more = this.beaten - (this.paid ?? this.beaten);
    if (more > 0) { unlisted('bossjakt', { beaten: more, time: this.time }); this.paid = this.beaten; }
  }

  win() {
    const { game } = this;
    const { place, better } = this.score();
    this.extra();
    this.state = 'ferdig';
    this.last = { better };
    this.shut = true;
    game.sound.shine('stor', 16);
    game.sound.once('nokkel');
    game.say(`${place === 1 ? 'New record!' : 'You beat them all!'}\n${clock(this.time)}`, 9);
  }

  // Svarer ja når det var det siste livet.
  lose() {
    const { game, quest } = this;
    quest.lives--;
    if (quest.lives > 0) { game.say(`${quest.lives} ${quest.lives > 1 ? 'lives' : 'life'} left`, 4); return false; }
    if (this.net.company) return false; // lederen avgjør når det er slutt for alle
    this.defeated();
    return true;
  }

  // Livene er brukt opp.
  defeated() {
    const { game } = this;
    this.list();
    const { beaten } = this;
    this.begin();
    game.say(`${beaten >= ALL ? beaten : `${beaten} of ${ALL}`} beaten.\nTry again!`, 7);
  }

  // Runden stoppet før alle var slått.
  list() {
    this.score();
    this.extra();
  }

  reset() {}

  drop(item) {
    if (!item) return;
    this.quest.group.remove(item.mesh, item.halo);
    this.quest.items = this.quest.items.filter((i) => i !== item);
  }

  dropPrize() {
    this.drop(this.prize);
    this.prize = null;
  }

  cheer(seconds) {
    this.game.world.arena.react(seconds > 6 ? 'vunnet' : 'felt');
    this.game.world.arena.cheer(seconds);
  }

  // Tavla på tribunen: hvem du slåss mot, hvor mye den har igjen, og tiden.
  draw() {
    const { state, time, beaten, health, last, best, long, lap, at } = this;
    const seen = [state, Math.floor(time), beaten, Math.round(health * 40), best, long].join();
    if (seen === this.seen) return;
    this.seen = seen;
    const { pen, map } = this.board;
    const fights = state === 'slag';
    const waits = state === 'sverd';
    const full = (x, y, w, h, colour) => { pen.beginPath(); pen.roundRect(x, y, w, h, 10); pen.fillStyle = colour; pen.fill(); }; // helt fylt, så det synes tvers over arenaen
    style.backdrop(pen, 1024, 512);
    style.headline(pen, fights ? this.boss.name.toUpperCase() : state === 'ferdig' ? (last.better ? 'NEW RECORD!' : 'ALL BEATEN!') : 'BOSS RUSH', 512, 74, 96, fights ? style.RED : style.SUN, { room: 950 });
    if (waits) style.button(pen, 'PULL OUT THE SWORD', 132, 158, 760, 108, { mark: false });
    else {
      // Hvor mye bossen har igjen.
      if (fights) {
        style.panel(pen, 60, 134, 904, 46, { tone: style.RED, round: 23 });
        if (health > 0.02) full(66, 140, 892 * health, 34, style.RED);
      }
      style.write(pen, clock(time), 512, fights ? 256 : 212, fights ? 110 : 140, style.PALE, { align: 'center', weight: 900 });
    }
    style.write(pen, this.goal > ALL && state !== 'ferdig' ? `ROUND ${lap + 1}${this.goal < Infinity ? ` OF ${this.goal / ALL}` : ''}, ${beaten} BEATEN` : `${beaten} OF ${beaten > ALL ? beaten : ALL} BEATEN`, 512, 330, 36, style.SOFT, { align: 'center' });
    // En rute for hver boss. De du har slått, lyser.
    const step = 904 / ALL;
    for (let i = 0; i < ALL; i++) {
      const [x, wide] = [60 + i * step + 5, step - 10];
      if (i < at || state === 'ferdig') full(x, 358, wide, 34, style.LEAF);
      else if (fights && i === at) full(x, 358, wide, 34, style.RED);
      else style.panel(pen, x, 358, wide, 34, { round: 10 });
    }
    const record = this.goal > ALL ? long && `MOST: ${long} BOSSES` : best && `BEST: ${clock(best)}`;
    style.chip(pen, record || 'NO RECORD YET', 512, 450, 44, record ? style.SUN : style.ICE, { room: 950 });
    map.needsUpdate = true;
  }

  leave() {
    this.gone = true;
    this.brood.stop();
    this.net.dispose();
    for (const o of Object.values(this.giants)) o.dispose();
    this.team.dispose();
    this.race.dispose();
    if (this.beaten && this.state !== 'ferdig') this.list();
    this.board.map.dispose();
    giveBack(this.quest);
  }
}
