// Build to survive: pass på ti gullkokosnøtter til sola står opp. Monstrene kommer i korte bølger langs tre stier, tar en nøtt og løper mot skogen.
// Tar du tyven i tide, kommer nøtta hjem igjen. Er alle borte, har du tapt. Kjempen kommer i den femte bølgen, og slår du den, er natta vunnet.
// Du slåss med klubbe og bue, slipper stokkene i portene, og bruker skrapjernet monstrene mister på feller, tårn, bygninger og bedre våpen.
// Hver bølge gir opptil tre stjerner. Skrapjernet heter bananas i koden, for det gjør det også i meldingene mellom spillere og i appen.
// Borgen og stiene er i borg.js, skiltene og pilene i borgskilt.js, feller og tårn i forsvar.js, monstrene i horde.js, kortene i kort.js og buen i bambusbue.js.
import * as THREE from 'three';
import { Archery } from './bambusbue.js';
import { CELL } from './bane.js';
import { BASE, BENCH, CORE, DENS, FIRST_SLOT, LANES, TORCHES, VINES, castle, mow } from './borg.js';
import { CastleNet } from './borgnett.js';
import { Armoury, LEVELS } from './borgvaapen.js';
import { WarMap } from './borgkart.js';
import { GEAR } from './borgliste.js';
import { SHAPES } from './byggedeler.js';
import { POLES, RAILS, fort } from './festning.js';
import { BARK, DARK, GREY, ROUGH, hoop, rough, sack } from './raavirke.js';
import { Tokens, Warnings } from './borgskilt.js';
import { rich } from './dagslys.js';
import { Defence } from './forsvar.js';
import { note } from './funn.js';
import { named } from './handkontroll.js';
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
import { livesIn, pick } from './valg.js';
import { TREE, giantTree } from './kjempetre.js';
import { RICH } from './svake.js';

const KEY = 'overlev';
const UP = new THREE.Vector3(0, 1, 0);
const GATE = { x: 25.2, y: 60.5, turn: 1 };
const START = { x: 27.9, y: 57.9, turn: 1 }; // på bakken, med reiret foran deg til venstre og den første stien rett fram
const PURSE = 60;         // skrapjernet du begynner med
const BONUS = [12, 3];    // det du får for en bølge, og så mye mer for hver
const MINE = 1;           // ekstra når det var du som slo den
const CHAIN = [3, 4];     // slår du så mange på så mange sekunder, får du mer
const NUT = 10;           // health er hvor mye som ligger i reiret, og hver nøtt teller så mye
const WHOLE = 10 * NUT;
const HOME = 1.1;         // sekunder en nøtt bruker på veien hjem
const RETURNED = 3;       // skrapjern for hver nøtt du får tilbake
const MEND = 12;          // sekunder uten et slag før du får et hjerte tilbake
const WARM = 0.35;        // så mye av den tiden når leirbålet brenner
const SAFE = 1.4;         // sekunder du er i fred etter et slag
const AWAKE = 5;          // sekunder du er i fred når du har vært nede
const [READY, PAUSE] = [30, 24]; // sekunder før den første bølgen, og mellom de andre
const ARROW = [1.5, 2.6]; // skaden fra en pil, ved et kort klikk og når buen er helt trukket
const HEAD = 1.5;         // og så mye mer i hodet
const STICKY = 1.5;       // så mye hardere du treffer dem som står fast i honning
const [SCOUT, OUT] = [3.2, 16]; // sekunder før den første tyven kommer, og hvor langt ute på stien
const [AIM, AFAR] = [1.6, 24];    // det samme for den du skal skyte
const SHOOTS = 30;        // sekunder du har på deg til å treffe den
const EARLY = ['se', 'tyv', 'bue']; // de stegene i begynnelsen der du ikke kan bygge
const GOLD = [1, 0.68, 0.16]; // fargen på lyset over reiret og tyvene
const CHEER = 8;          // sekunder du feirer når alle bølgene er slått
const LEARN = 40;         // sekunder Mango venter på at du skal bygge noe
const [SMALL, LAGOON_END] = [6, 68]; // meter: små ting hviler nærmere enn store, og alt ved lagunen står bak skogen
const [SHADE, NIGHT, DAWN] = [2, 5, 6]; // stegene i DAY i villnatt.js

// Det du kan gjøre bedre på arbeidsbenken. Hvert nivå av sverdet og buen har sitt eget navn, se borgvaapen.js. Brannpilene kan kjøpes to ganger.
const TOOLS = [
  { key: 'sword', levels: LEVELS.sword },
  { key: 'bow', levels: LEVELS.bow },
  { key: 'fire', levels: [{ name: 'FIRE ARROWS', note: 'Light the honey!', price: 35 }, { name: 'FIRE ARROWS', note: 'Burns longer', price: 55 }] },
];
const FIRE = 3.5;         // sekunder de brenner for hvert kjøp
const BY_BENCH = 2.8;     // er du så nær benken, åpner kartet seg med våpnene framme
const WIDE = 0.9;         // så langt til siden når et bredt sverd den neste

// Premiene når kjempen er slått. most er hvor mange ganger du kan ta den.
const PERKS = [
  { key: 'rate', art: 'speed', name: 'FAST TOWERS', note: 'All shoot faster', most: 3, take: (c) => { c.boost.rate *= 1.4; } },
  { key: 'traps', art: 'spikes', name: 'SHARP TRAPS', note: 'All traps hurt more', most: 3, take: (c) => { c.boost.traps *= 1.6; } },
  { key: 'logs', art: 'log', name: 'QUICK LOGS', note: 'Ready twice as fast', most: 2, take: (c) => { c.boost.reload *= 0.5; } },
  { key: 'heart', art: 'heart', name: 'MORE HEARTS', note: 'Two extra hearts', most: 2, take: (c) => { c.most += 2; c.hearts = c.most; } },
  { key: 'heal', art: 'nut', name: 'COCONUTS', note: '4 new ones', most: 99, able: (c) => c.health <= WHOLE - 2 * NUT, take: (c) => { c.health = Math.min(WHOLE, c.health + 4 * NUT); } },
  { key: 'bananas', art: 'bananas', name: 'SCRAP', note: '100 right now', most: 99, take: (c) => { c.bananas += 100; } },
];

// Det du får vite første gang et nytt slag kommer.
const NEWS = { kryper: 'Climbers!\nThey jump over walls.', stor: 'Big ones!\nWatch out for rocks.', hornet: 'Horned ones!\nHit them yourself.' };

export const map = () => wildMap({ name: 'Build to survive', key: KEY, start: START, gate: GATE, chapter: (quest) => new Survival(quest) });

export class Survival extends Secret {
  constructor(quest) {
    const { bane } = quest;
    bane.trunks = [];
    super(quest, { hello: '', nuggets: [], slings: { list: VINES, ...bane.vines } });
    this.hello = 'Keep the golden coconuts\nsafe until sunrise!';
    Object.assign(this, { homing: [], shiver: 0, lesson: 'se', learnt: 0 });
    setAside(quest);
    openList(KEY);
    // Det mørkner mens bølgene kommer, og blir morgen når kjempen er slått.
    this.night = new Nightfall(this, (step) => (step === NIGHT ? 0 : step >= DAWN || step === 0 ? 3 : 0.42));
    this.night.told = true;
    this.stuff = new Stuff({ kept: false });
    this.hut = new Hut(this, { size: 0 }, this.stuff, { kept: false, first: BASE, shapes: { ...SHAPES, ...ROUGH }, material: rough(bane.scenery.plank) });
    this.gathering = new Gathering(this, this.stuff, { idle: true });
    this.core = { ...CORE, h: bane.earth(CORE.x, CORE.z) };
    this.group.add(castle(bane.scenery, fort));
    if (RICH) { this.group.add(giantTree()); bane.plant({ x: TREE.x, z: TREE.z, r: TREE.r }); }
    for (const t of POLES) bane.plant(t);
    for (const w of [...RAILS, ...DENS]) bane.raise(w);
    this.clear();
    this.net = new CastleNet(this);
    this.horde = new Horde(this, {
      net: this.net,
      hut: this.hut, core: this.core, onCore: (foe) => this.robbed(foe), onAway: (foe) => this.escaped(foe), onDrop: (foe) => this.recovered(foe), onPlayer: (foe) => this.wounded(foe), onFell: (foe) => this.beaten(foe),
      wallAt: (foe, out) => this.defence.wallAt(foe, out), onWall: (wall, much, foe) => this.defence.batter(wall, much, foe),
    });
    this.boost = {};
    this.defence = new Defence(this, { horde: this.horde, purse: this, boost: this.boost, net: this.net });
    this.archery = new Archery(this, { horde: this.horde, strength: () => this.armoury.string, onHit: (...hit) => this.shot(...hit), onLand: (at) => { if (this.boost.fire) this.defence.light(at); } });
    this.armoury = new Armoury(this);
    this.warnings = new Warnings(this.group);
    this.tokens = new Tokens(this.group, 6);
    this.cards = new Cards(this.game, this.group);
    this.table = new WarMap(this);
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

  // Det som står så langt borte at trærne skjuler det, hviler til du kommer nærmere. Da er det plass til flere monstre.
  clear() {
    const { bane } = this;
    mow(bane.scenery, POLES);
    const box = new THREE.Box3();
    const ball = new THREE.Sphere();
    // Himmelen og dyrene ligger i origo og flyttes av skyggeleggeren, så de skal være med hele tiden.
    for (const o of bane.scenery.reflection.group.children) {
      if (!o.isMesh || o.isInstancedMesh || o.geometry.isInstancedBufferGeometry || o.geometry.attributes.mixed) continue; // bakken er med hele tiden
      box.setFromObject(o).getBoundingSphere(ball);
      const { center: { x, z }, radius } = ball;
      if (Math.hypot(x, z) < 20 || radius > 60) continue;
      const far = radius + (radius < SMALL ? 26 : box.max.z < LAGOON_END && !o.name.startsWith('leaf') ? 14 : 40);
      const rest = bane.rests.list.find((r) => r.object === o);
      if (rest) Object.assign(rest, { far: Math.min(rest.far, far), low: Infinity }); else bane.rests.add(o, x, z, far);
    }
    for (const n of [0, 1, 2]) this.gathering.kinds[n].mesh.visible = false;
    for (const n of this.gathering.nodes) if (n.trunk) bane.plant(n.trunk, true);
    this.night.gong.visible = false;
    const { king, parrots, pollen } = this.bane.scenery;
    for (const o of [king, parrots.group, pollen]) o.traverse((q) => q.layers.disableAll());
  }

  // --- Nøttene ---

  makeCore() {
    const { plank } = this.bane.scenery;
    const p = new Pile();
    // En stubbe med et rede av bambus og blader på, og nøttene oppi.
    p.tube([0, -0.55, 0], [0, 0.06, 0], 0.78, BARK, 16, 0.7);
    p.tube([0, 0.05, 0], [0, 0.07, 0], 0.66, [1.5, 1.15, 0.76], 16);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; const [r, y] = [0.68, 0.05 * (i % 2)]; p.tube([Math.cos(a) * r, 0.07 + y, Math.sin(a) * r], [Math.cos(a + 0.6) * r, 0.14 + y, Math.sin(a + 0.6) * r], 0.05, i % 3 ? GREY : DARK, 7); }
    for (const [y, r] of [[-0.42, 0.79], [-0.12, 0.745]]) hoop(p, [0, y, 0], [0, y + 0.07, 0], r, y * 9);
    for (let i = 0; i < 11; i++) if (i !== 2 && i !== 7) { const a = i * 0.571; for (let k = 0; k < 2; k++) sack(p, [1.02 * Math.cos(a + k * 0.28), -0.53 + k * 0.18, 1.02 * Math.sin(a + k * 0.28)], -a - k * 0.28 + Math.PI / 2, i * 5 + k); }
    this.statue = new THREE.Group();
    this.shaft = shaft();
    this.statue.add(p.mesh(rich(grit(plank, { pale: 0.84, bright: 3 }), { relief: 0.024, moss: 0.05, worn: 0.4, kinds: true })), this.shaft);
    this.bar = bar(1.5, WHOLE / NUT);
    this.bar.position.y = 1.55;
    this.statue.add(this.bar);
    this.statue.position.set(this.core.x, this.core.h + 0.5, this.core.z);
    this.group.add(this.statue);
    // Lyset over en tyv, så du ser den mellom trærne. Merkene over dem som er langt unna, er i borgskilt.js.
    this.flares = [0, 1, 2].map(() => { const m = shaft(0.8, 5); m.visible = false; this.group.add(m); return m; });
    // Kjempen har også en strek.
    this.rage = bar(1.5);
    this.rage.visible = false;
    this.group.add(this.rage);
  }

  // Nøttene som er igjen, også dem tyvene bærer på.
  get nuts() { return Math.round(this.health / NUT) + this.horde.loot; }

  // Tegner alle nøttene: dem i reiret, dem som er på vei hjem, og dem tyvene bærer.
  golds(put) {
    const { core, horde, time } = this;
    const y = core.h + 0.5;
    const lying = Math.max(0, Math.round(this.health / NUT) - this.homing.length);
    for (let i = 0; i < lying; i++) {
      const [ring, n, high] = i < 6 ? [0.42, i / 6, 0.25] : i < 9 ? [0.24, (i - 6) / 3 + 0.08, 0.55] : [0, 0, 0.84];
      const a = n * 6.283;
      put(core.x + ring * Math.cos(a), y + high + 0.02 * this.shiver * Math.sin(time * 40 + i), core.z + ring * Math.sin(a), i * 2.3, 1.05);
    }
    for (const h of this.homing) {
      const t = h.time / HOME;
      put(h.x + (core.x - h.x) * t, h.y + (y + 0.6 - h.y) * t + 9 * t * (1 - t), h.z + (core.z - h.z) * t, time * 9, 1.05);
    }
    for (const f of horde.foes) if (f.there) for (let i = 0; i < f.loot; i++) {
      const { x, y: up, z } = f.m.root.position;
      const a = i * 2.09 + time * 1.5;
      const r = f.loot > 1 ? 0.3 : 0;
      put(x + r * Math.cos(a), up + 1.62 * f.size + 0.25 + 0.05 * Math.sin(time * 9), z + r * Math.sin(a), time * 2, 1.25);
    }
  }

  sway(delta) {
    const { game, rage, horde } = this;
    this.shiver = Math.max(0, this.shiver - delta * 2.5);
    for (const h of this.homing) h.time += delta;
    if (this.homing.some((h) => h.time >= HOME)) { this.homing = this.homing.filter((h) => h.time < HOME); this.shiver = 0.6; game.sound?.from('kokos', [this.core.x, this.core.h + 0.9, this.core.z], { level: 0.8, rate: 1.3, reach: 8 }); }
    const turn = (m, { x, z }) => { m.rotation.y = Math.atan2(game.head.x - x, game.head.z - z); };
    turn(this.shaft, this.core);
    const lit = horde.foes.filter((f) => f.there && f.loot);
    this.tokens.update(horde.foes, game.head, this.time);
    this.flares.forEach((m, i) => { const f = lit[i]; m.visible = Boolean(f); if (f) { m.position.set(f.x, f.h + 1.2 * f.size, f.z); turn(m, f); } });
    fill(this.bar, this.health / WHOLE, delta, this.shiver, game.head);
    const boss = horde.foes.find((f) => f.there && f.breed.boss);
    rage.visible = Boolean(boss);
    if (!boss) { this.greeted = null; return; }
    if (this.greeted !== boss) this.greet(boss);
    rage.position.copy(boss.middle()).y += 1.15 * boss.size;
    fill(rage, boss.life / boss.full, delta, boss.m.hurt, game.head);
    // Når den er halvveis, roper den på hjelp.
    if (boss.life > boss.full / 2 || boss.called) return;
    boss.called = true;
    boss.m.voice.once('uhyre', 1.6);
    if (!this.net.follows) this.horde.queue.push('liten', 'liten', 'liten', 'liten');
    game.say('It calls for help!', 2.5);
  }

  // Kjempen kommer til slutt, når de andre er på vei, og alle får vite det.
  greet(boss) {
    const { game } = this;
    this.greeted = boss;
    game.sound?.once('horn');
    game.shudder?.(0.7, 400);
    game.say('THE GIANT!\nDrop the logs on it!', 4);
  }

  // Mango flyr til det som er viktigst: tyven som er nærmest skogen, eller den første plassen du kan bygge på.
  point() {
    const { game, horde, defence } = this;
    const at = (this.mango ??= new THREE.Vector3());
    const thief = horde.thief ?? (this.lesson === 'bue' && this.first?.there ? this.first : null);
    const slot = this.showing ? defence.slots[FIRST_SLOT] : null;
    if (thief) at.set(thief.x, thief.h + 1.7 * thief.size + 1.1, thief.z);
    else if (slot) at.set(slot.x, slot.y + 1.7, slot.z);
    game.beckon = !this.over && !game.trip && (thief || slot) ? at : null;
  }

  // --- De første sekundene ---

  // Først en liten tyv, så du ser hva de er ute etter. Så lyser den første plassen, og når noe står der, får du buen og en tyv langt ute å skyte på.
  // Klokka går først etterpå.
  // Kan du bygge nå? Da hopper det piler over de tomme plassene.
  get plotting() { return this.state === 'pause' && !this.offer && !this.over && !EARLY.includes(this.lesson); }

  get showing() { return this.lesson === 'bygg'; }

  // Går til neste steg, og sier hva som skjer. Vennene får det samme fra den som leder.
  heed(lesson) {
    const { game } = this;
    if (lesson === this.lesson) return;
    const was = this.lesson;
    Object.assign(this, { lesson, learnt: 0 });
    this.net.stated = 0;
    if (lesson === 'tyv') game.say(`A coconut thief!\n${this.archery.drawn ? 'Shoot it!' : game.inVR ? 'Hit it with your club!' : 'Click to hit it!'}`, 4);
    else if (lesson === 'bygg') game.say(`More are coming!\nPress ${game.inVR ? 'A' : named('F')} for your map.`, 6);
    else if (lesson === 'bue') { this.table.hide(); this.archery.ready(); game.say(game.inVR ? 'One more, far away!\nPull the string and let go.' : 'One more, far away!\nHold, aim and let go.', 6); }
    else if (!lesson && was === 'bue') game.say(`${this.sharp ? 'Great shot!' : 'Get ready!'}\nMap: press ${game.inVR ? 'A' : named('F')}`, 4.5);
  }

  teach(delta) {
    const { horde, defence } = this;
    this.learnt += delta;
    if (this.lesson === 'se' && horde.ready && this.learnt > SCOUT) {
      this.first = horde.scout(OUT);
      this.heed(this.first ? 'tyv' : 'bygg');
    } else if (this.lesson === 'tyv' && !(this.first?.up && this.first.life > 0) && this.learnt > 1) {
      this.first = null;
      this.heed('bygg');
    } else if (this.lesson === 'bygg' && (defence.any || this.learnt > LEARN)) this.heed('bue');
    else if (this.lesson === 'bue' && !this.first) {
      if (this.learnt > AIM) this.first = horde.scout(AFAR);
      if (this.learnt > AIM + 3) this.trained();
    } else if (this.lesson === 'bue' && (!(this.first.up && this.first.life > 0) || this.learnt > SHOOTS)) this.trained();
  }

  trained() {
    this.first = null;
    this.left = READY;
    this.heed(null);
  }

  // Er de helt inntil deg mens du har buen, får du vite hvordan du tar klubba, og omvendt når de er langt unna.
  arm() {
    const { game, archery } = this;
    const { drawn, known } = archery;
    if (this.taught || this.lesson || this.state !== 'bølge' || game.note.visible || !this.horde.near(game.head, drawn ? 4.5 : 16) || (!drawn && known)) return;
    this.taught = true;
    game.say(`Press ${game.inVR ? 'X' : 'G'} for your ${!drawn ? 'bow' : this.owns.sword ? 'sword' : 'club'}!`, 3);
  }

  // Et monster er framme ved reiret. Svarer hvor mange nøtter den fikk med seg.
  robbed(foe) {
    const took = Math.min(foe.breed.grabs ?? 1, Math.round(this.health / NUT));
    if (this.over || !took) return 0;
    this.health -= took * NUT;
    this.nibbled(foe);
    return took;
  }

  nibbled(foe = null) {
    this.shiver = 1;
    const { core, game } = this;
    if (foe) game.sound?.from('bit', [core.x, core.h + 0.8, core.z], { level: 1, rate: 0.9 + 0.2 * Math.random(), reach: 8 });
    if (this.lesson || this.time - this.warned < 9) return;
    this.warned = this.time;
    game.say(this.health > 0 ? 'Thief! Get it back!' : 'The nest is empty!\nStop the thieves!', 2.5);
  }

  // Tyven kom seg unna.
  escaped(foe) {
    const { loot } = foe;
    foe.loot = 0;
    this.net.all('vekk', { n: loot, l: this.nuts });
    this.fled(loot);
  }

  fled(loot, left = this.nuts) {
    const { game } = this;
    game.sound?.once('gisp');
    if (left > 0) game.say(`${loot > 1 ? `${loot} coconuts` : 'One coconut'} gone!\n${left} left.`, 2.8);
  }

  // Den mistet det den bar på, og nøttene flyr hjem.
  recovered(foe) {
    this.health = Math.min(WHOLE, this.health + foe.loot * NUT);
    this.homeward(foe);
  }

  homeward(foe) {
    const { x, z, h } = foe;
    for (let i = 0; i < foe.loot; i++) this.homing.push({ x, y: h + 1.4, z, time: -0.12 * i });
    foe.loot = 0;
    this.marks.show(new THREE.Vector3(x, h + 2.6 * foe.size, z), 'SAVED!', '#8dfbe0', this.game.head);
    this.game.sound?.once('nokkel');
  }

  // --- Runden ---

  begin() {
    this.net.tide.set(0);
    if (this.net.leads) this.net.run = 1 + Math.floor(Math.random() * 1e6);
    this.most = livesIn('overlev', livesOf); // så mange slag tåler du før du går i bakken
    Object.assign(this, { waves: 0, health: WHOLE, hearts: this.most, bananas: PURSE, state: 'pause', left: READY, played: 0, over: false, calm: 0, hit: 0, warned: -99, perks: {}, owns: {}, homing: [], offer: null, streak: [], better: false, stars: 0, graded: null, slip: false, combined: false });
    Object.assign(this.boost, { sword: 0, bow: 0, fire: 0, rate: 1, traps: 1, towers: 1, reload: 1 });
    this.horde.clear();
    this.horde.felled = 0;
    this.horde.lanes = [];
    this.plot(1);
    this.table?.hide();
    this.defence.reset();
    this.archery.reset();
    this.armoury.fit(this.owns);
    this.archery.drawn = Boolean(this.archery.known); // den du kan, har du klar
    this.cards.hide();
    this.night.jump(SHADE);
  }

  // Neste bølge blir bestemt, og skiltene viser hvem som kommer hvor. Kjempen kommer alltid på den første stien.
  plot(wave) {
    const { horde } = this;
    horde.plot(wave);
    this.tally();
  }

  // Skiltene ved stiene.
  tally() {
    const { horde } = this;
    const counts = LANES.map(() => null);
    horde.coming.forEach((kind, i) => {
      const lane = kind === 'kjempe' ? 0 : horde.booker?.lane(kind) ?? horde.lanes[i % horde.lanes.length];
      (counts[lane] ??= {})[kind] = (counts[lane][kind] ?? 0) + 1;
    });
    this.warnings.tell(counts);
    this.tide = counts;
  }

  send() {
    const wave = this.waves + 1;
    this.horde.send(wave);
    this.had = this.nuts;
    this.open(wave, Object.keys(NEWS).find((k) => this.horde.queue.includes(k) && !this.met?.has(k)));
    this.net.stated = 0;
  }

  // Bølgen begynner. news er et slag som ikke har vært her før.
  open(wave, news) {
    const { game } = this;
    Object.assign(this, { state: 'bølge', offer: null, lesson: null, fresh: news, slip: false, combined: false, graded: null });
    this.cards.hide();
    this.table.hide();
    game.sound?.once('horn');
    const fresh = Object.hasOwn(NEWS, news ?? '') ? news : null;
    if (fresh) (this.met ??= new Set()).add(fresh);
    game.say(fresh ? NEWS[fresh] : `Wave ${wave} of ${this.goal}\nHere they come!`, 4);
  }

  // Bølgen er over når den siste er slått.
  survived() {
    const { game } = this;
    this.waves++;
    if (!this.net.follows) this.net.tide.judge(this.had - this.nuts, this.net.pals.length + 1);
    const gift = BONUS[0] + BONUS[1] * this.waves + (this.defence.has('mill') ? GEAR.mill.power : 0);
    this.graded = this.net.graded ?? this.goals;
    this.net.graded = null;
    const stars = this.graded.filter(Boolean).length;
    this.stars += stars;
    const fresh = Object.values(GEAR).filter((g) => g.from === this.waves + 1).map((g) => g.name);
    Object.assign(this, { state: 'pause', left: PAUSE, bananas: this.bananas + gift, hearts: this.most });
    this.better = beat(KEY, { night: this.waves }) || this.better;
    this.cards.hide();
    did('overlevd', this.waves);
    this.defence.mend();
    this.plot(this.waves + 1);
    game.sound?.once('jubel');
    if (this.waves === this.limit) { this.won(); return; }
    const saved = this.waves % FIRST === 0;
    if (saved) { this.night.jump(DAWN); this.health = Math.min(WHOLE, this.health + 3 * NUT); }
    game.say(saved ? 'The sun is up. YOU DID IT!\nPick your prize!' : `Wave ${this.waves} done! ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}\n${fresh.length ? `New: ${fresh.join(', ')}!` : `+${gift} scrap. Map: press ${game.inVR ? 'A' : named('F')}`}`, saved ? 5 : 3.5);
    if (!saved) return;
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

  // Kortene på arbeidsbenken: det neste nivået av hvert våpen.
  tools() {
    return TOOLS.map(({ key, levels }) => {
      const has = this.owns[key] ?? 0;
      const next = levels[has];
      if (next && this.locked(key)) return { ...next, note: 'Build a FORGE', key, art: key, level: has, most: levels.length, price: 0, can: false };
      return next ? { ...next, key, art: key, level: has, most: levels.length, can: next.price <= this.bananas } : { key, art: key, name: levels.at(-1).name, note: 'Strongest!', level: has, most: levels.length, price: 0, can: false };
    });
  }

  // Det sterkeste sverdet og den sterkeste buen lages bare i en smie.
  locked(key) { const { levels } = TOOLS.find((t) => t.key === key); return key !== 'fire' && (this.owns[key] ?? 0) === levels.length - 1 && !this.defence.has('forge'); }

  // Har du råd til et bedre våpen?
  get rich() { return TOOLS.some(({ key, levels }) => !this.locked(key) && levels[this.owns[key] ?? 0]?.price <= this.bananas); }

  // Et bedre våpen. Det er ditt eget, men skrapjernet er felles.
  forge(card) {
    this.net.asks('verk', { p: card.price });
    this.bananas -= card.price;
    this.owns[card.key] = (this.owns[card.key] ?? 0) + 1;
    if (card.key === 'fire') this.boost.fire += FIRE; else this.boost[card.key] += card.more;
    this.armoury.fit(this.owns);
    this.net.stated = 0;
    this.game.sound?.once('nokkel');
    this.game.say(card.key === 'fire' && this.owns.fire === 1 ? 'Fire arrows!\nShoot the honey!' : `${card.name}!\n${card.note}`, 2.4);
    return true;
  }

  // Så mange bølger er valgt i portalen, eller null for uten slutt.
  get limit() { return pick('overlev', 'waves'); }

  // Alle bølgene du valgte, er slått. Sola står opp, og så begynner det på nytt.
  won() {
    const { game, waves } = this;
    if (this.net.leads) this.net.all('vant', { w: waves });
    this.over = true;
    this.table.hide();
    this.night.jump(DAWN);
    this.list();
    game.say(`${this.horde.stage?.v >= 4 ? 'EPIC WIN!' : 'YOU WON!'}\n★ ${this.stars} of ${3 * waves} stars, ${this.nuts} coconuts left!`, 7);
    this.cheer = CHEER;
  }

  // Bølgen kjempen kommer i, og natta er vunnet.
  get goal() { return this.limit || FIRST * Math.ceil((this.waves + 1) / FIRST); }

  lost() {
    this.table.hide();
    const { game, waves } = this;
    if (this.net.leads) this.net.all('tapt', { w: waves });
    this.over = true;
    this.cards.hide();
    game.sound?.from('kroppsfall', [this.core.x, this.core.h, this.core.z], { level: 1.3, rate: 0.6, reach: 9 });
    const place = this.list();
    const words = `${this.better ? 'New record!' : place ? `Number ${place} on the list!` : 'They took every coconut!'}\n${waves} ${waves === 1 ? 'wave' : 'waves'}. Try again!`;
    // Alt begynner på nytt mens det er mørkt.
    this.safe = this.starting;
    this.fall();
    this.after = () => { this.begin(); game.say(words, 6); };
  }

  list() { return enter(KEY, { night: this.waves, felled: this.horde.felled, nuts: this.nuts, time: this.played }); }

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
    this.slipped();
    this.net.all('nede');
    this.hearts = this.most;
    this.safe = this.starting;
    this.fall('Knocked out!');
    this.hit = AWAKE;
    if (!game.inVR) this.horde.peace = AWAKE + 2; // på skjerm rekker du å se deg om før noen går mot deg igjen
  }

  // Noen på laget gikk i bakken.
  slipped() { this.slip = true; }

  // De tre stjernene: ingen nøtt er borte, ingen har ligget nede, og dere har brukt to ting sammen.
  get goals() { return [this.nuts >= (this.had ?? this.nuts), !this.slip, this.combined]; }

  // To ting virket sammen, som ild i honningen eller lyn på en som er våt.
  combo(words, foe) {
    const { game } = this;
    if (this.state === 'bølge') { if (!this.combined) this.net.stated = 0; this.combined = true; }
    if (this.time - (this.combos?.[words] ?? -9) < 2.5) return;
    (this.combos ??= {})[words] = this.time;
    this.marks.show(foe.middle().addScaledVector(UP, 1.3 * foe.size), words, '#8dfbe0', game.head);
    game.sound?.once('ping');
  }

  beaten(foe) {
    const { breed } = foe;
    const mine = ['du', 'ild', 'stokk'].includes(foe.by);
    const pay = breed.pays + (mine ? MINE : 0);
    if (mine) this.streak = [...this.streak.filter((t) => this.time - t < CHAIN[1]), this.time];
    const combo = mine && this.streak.length >= CHAIN[0]; // flere på rad gir mer
    if (combo) { this.streak = []; this.combined = true; }
    this.bananas += pay + (combo ? 5 : 0);
    this.net.all('falt', { i: this.horde.foes.indexOf(foe), p: pay, m: mine, c: combo, x: foe.way?.x ?? null, z: foe.way?.z ?? null });
    if (foe.loot) { this.bananas += RETURNED * foe.loot; this.health = Math.min(WHOLE, this.health + foe.loot * NUT); }
    this.reward(foe, pay, mine, combo);
    if (!mine) this.horde.booker?.spills?.(foe);
  }

  reward(foe, pay, mine, combo) {
    const { x, z, h } = foe;
    const { game } = this;
    note(`monster-${foe.kind}`); // til samleboka
    this.marks.show(new THREE.Vector3(x, h + 1.4 * foe.size, z), `+${pay}`, mine ? '#ffe27a' : '#e6d9b8', game.head);
    this.defence.spill(foe.middle(), 1 + Math.round(pay / 3));
    if (foe.loot) this.homeward(foe);
    if (!combo) return;
    this.marks.show(new THREE.Vector3(x, h + 2.1 * foe.size, z), 'COMBO +5', '#8dfbe0', game.head);
    game.sound?.once('ping');
  }

  // Treff med klubba: stedet det traff, og veien det svingte.
  smite(at, way, far, force) {
    const { wide } = this.armoury.blade;
    if (!this.game.inVR && this.owns.sword) far += 0.3; // på skjerm når et sverd lenger enn klubba
    const foe = this.horde.at(at, far);
    if (!foe) {
      if (!this.defence.whack(at, far)) return false;
      this.game.shudder?.(0.8, 80, 'R');
      return true;
    }
    const push = new THREE.Vector3(way.x, 0, way.z).normalize();
    for (const f of [foe, wide ? this.horde.at(at, far + WIDE, foe) : null]) if (f) {
      f.hurt((1.2 + this.boost.sword) * (force > 1.1 ? 1.5 : 1) * (f.sticky ? STICKY : 1), push, 1.2);
    }
    this.struck(at);
    if (this.armoury.sword) this.game.sound?.from('ftreff', at.toArray(), { level: 0.75, rate: 1.1 - 0.05 * this.armoury.sword, reach: 5 });
    if (this.armoury.sword) this.game.ching?.(at, foe.life <= 0 ? 0.9 : 0.5); // stålet synger, høyest når den faller
    this.game.struck?.(foe.life, foe.full);
    this.armoury.flash();
    this.game.shudder?.(0.9, 90, 'R');
    return true;
  }

  // En pil traff. I hodet gjør den mer.
  shot(foe, way, full, at, head = false, part = 1) {
    if (this.boost.fire) { foe.burning = this.boost.fire; if (foe.sticky) this.defence.light(at); }
    foe.hurt(((full ? ARROW[1] : ARROW[0]) + this.boost.bow) * part * (head ? HEAD : 1) * (foe.sticky ? STICKY : 1), way, 0.9);
    if (head) { this.marks.show(foe.brow().addScaledVector(UP, 0.5), 'HEADSHOT!', '#ffb14a', this.game.head); this.game.sound?.once('ping'); }
    if (foe === this.first) this.sharp = true;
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
    const last = this.limit && this.waves >= this.limit - 1;
    const stage = this.over ? (this.limit && this.waves >= this.limit ? 'seier' : 'tap') : !fight ? 'bygge' : last ? 'siste' : 'kamp'; // delen av låta, se bygglaat.js
    return { stage, tension: fight ? 0.6 : 0.2 + 0.15 * night.value, hunted: fight && this.horde.near(this.game.head, 13), heat: Math.min(1, this.waves / 6) };
  }

  get lines() {
    const purse = `${this.bananas} scrap${this.stars ? `   ★ ${this.stars}` : ''}`;
    if (this.state === 'bølge') return [`Wave ${this.waves + 1} of ${this.goal}   ${purse}`, `${this.horde.left} left`];
    return [`${purse}`, this.offer ? 'Pick a prize!' : this.lesson ? 'Guard the nuts!' : `Wave ${this.waves + 1} in ${Math.ceil(this.left)}`];
  }

  // Hjertene er livene på klokka.
  get hearts() { return this.quest.lives; }

  set hearts(n) { this.quest.lives = n; }

  // Er det noen å slå på i nærheten?
  get wary() { return (this.state === 'bølge' || this.lesson === 'tyv') && !this.archery.drawn && !this.cards.open && !this.table.open && (this.horde.near(this.game.head, 12) || Boolean(this.defence.within(this.game.head.clone().setY(this.game.head.y - 0.5), 1.2))); }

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

  // A, eller F på skjerm: kartet du bygger på. Det kommer bare når du ber om det, så du kan slåss i fred.
  pressUse() { if (!this.over && !this.offer && !this.game.trip && !EARLY.includes(this.lesson)) this.table.toggle(gap(this.game.head, BENCH) < BY_BENCH); }

  // Tasten på skjerm, til linja nederst.
  get keys() { return this.offer || EARLY.includes(this.lesson) ? [] : [['F', 'Map and build']]; }

  // Resten av spillet vet at det er noe å peke på når denne er åpen.
  get box() { return this.table?.open ? this.table : undefined; }

  // På skjerm skal ikke hendene dine dekke kartet.
  get bodiless() { return Boolean(this.table?.open) && !this.game.inVR; }

  // Knappen på kartet.
  start() { if (!this.net.asks('na')) this.rush(); }

  // Evnen din når du er et monster, for A er opptatt.
  pressSwap() { return this.game.cast.roar(); }

  // Neste bølge med en gang.
  rush() { if (this.state === 'pause' && !this.over && this.horde.ready && this.played > 2 && !EARLY.includes(this.lesson)) { this.lesson = null; this.bananas += Math.floor(this.left / 3); this.left = 0; } }

  pressNext() { if (this.table.open) { this.table.hide(); return true; } this.archery.swap(); this.taught = true; return true; }

  pressSwing() {
    if (this.game.inVR) return false;
    if (this.table.click()) return true;
    const card = this.cards.click();
    if (card >= 0) { this.choose(this.offer[card]); return true; }
    const log = this.defence.handle();
    if (log && this.defence.pull(log)) return true;
    return this.archery.pull() || this.gathering.click();
  }

  // På skjerm er det klikket som også velger kort og drar i spaken.
  pressFire() { return this.game.inVR ? !this.table.open && this.archery.pull() : this.pressSwing(); }

  // Premiene når kjempen er slått. De henger foran deg til du har valgt.
  deal(delta) {
    const { cards, game } = this;
    if (!this.offer || this.over || game.trip || game.slings?.hanging || (this.offered -= delta) > 0) { cards.hide(); return; }
    if (cards.left) cards.hide(); // de kommer etter deg
    if (!cards.open) cards.show(this.offer, null, 'valg');
  }

  armed(delta, hands, camera) {
    this.deal(delta);
    const card = this.cards.update(delta, hands);
    if (card >= 0) this.choose(this.offer[card]);
    this.table.update(delta, hands);
    if (this.game.inVR && !this.game.trip && !this.table.open) this.defence.reach(hands);
    this.archery.carry(delta, hands, camera, this.cards.open || this.table.open);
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
    this.armoury.update(delta);
    this.marks.update(delta);
    this.race.race(delta, this.waves > 0 && !game.scare && !this.table.open, this.horde.felled, { team: this.net.company });
    this.horde.update(delta);
    this.defence.update(delta);
    this.sway(delta);
    this.point();
    this.warnings.update(delta, this.plotting, game.head);
    this.arm();
    this.critters.update(delta);
    // Skiltet kommer når noe er nytt, og står framme når du er hos kokosnøtten.
    this.plank.update(delta, {
      lines: this.lines, hearts: Math.max(0, this.hearts), most: this.most, news: `${this.state} ${this.hearts} ${this.health / NUT} ${this.state === 'pause' ? `${this.left < 6} ${this.bananas}` : this.horde.left}`,
      keep: gap(game.head, this.core) < 2.2,
    });
    this.hit = Math.max(0, this.hit - delta);
    // Det blir mørkt midt i fallet. Da settes alt opp på nytt.
    if (this.after && (!game.trip || game.trip.moved)) { this.after(); this.after = null; }
    if (this.over && this.cheer > 0 && (this.cheer -= delta) <= 0) { this.safe = this.starting; this.fall('Play again!'); this.after = () => this.begin(); }
    if (this.over) return;
    this.played += delta;
    this.calm += delta;
    if (this.calm > MEND * (this.defence.has('camp') ? WARM : 1) && this.hearts < this.most) { this.calm = 0; this.hearts++; }
    if (this.state === 'pause') {
      if (this.lesson) { if (!this.net.follows) this.teach(delta); } else if (!this.net.choosing(delta)) this.left = Math.max(0, this.left - delta);
      if (!this.left && this.horde.ready && !this.net.follows) this.send();
    } else if (!this.horde.left && !this.net.follows) this.survived();
    // Alt er borte, og ingen bærer på noe du kan ta tilbake.
    if (!this.nuts && !this.net.follows && !this.over) this.lost();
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
    this.table.dispose();
    this.warnings.dispose();
    this.tokens.dispose();
    this.hut.dispose();
    this.gathering.dispose();
    this.armoury.dispose();
    this.marks.dispose();
    this.race.dispose();
    this.critters.dispose();
    this.plank.dispose();
    giveBack(this.quest);
    super.leave();
  }
}

// Lyset fra gullet. Det står som en søyle, så du ser hvor det er selv om et dekk er i veien.
function shaft(wide = 1.5, high = 9) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, high).translate(0, high / 2 + 0.6, 0), new THREE.ShaderMaterial({
    uniforms: { uTime: air.uTime, uTint: { value: new THREE.Vector3(...GOLD) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform vec3 uTint; varying vec2 vUv; void main() {
      float x = abs(vUv.x - 0.5) * 2.0; float wide = 0.35 + 0.65 * vUv.y;
      float light = pow(max(0.0, 1.0 - x / wide), 1.6) * pow(1.0 - vUv.y, 1.3) * smoothstep(0.0, 0.03, vUv.y);
      light *= 0.85 + 0.15 * sin(uTime * 1.3 + vUv.y * 7.0);
      gl_FragColor = vec4(uTint * light * 0.75, 1.0); }`,
  }));
  mesh.renderOrder = 12;
  return mesh;
}

// En strek som viser hvor mye som er igjen. parts er hvor mange ruter den er delt i.
function bar(wide = 1.1, parts = 1) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, 0.13), new THREE.ShaderMaterial({
    uniforms: { uLeft: { value: 1 }, uHit: { value: 0 }, uWide: { value: wide }, uParts: { value: parts } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uLeft, uHit, uWide, uParts; varying vec2 vUv; void main() {
      vec2 p = abs(vUv - 0.5) * vec2(uWide, 0.13); float edge = length(max(p - vec2(uWide * 0.5 - 0.065, 0.0), 0.0)); if (edge > 0.065) discard;
      vec3 full = mix(vec3(0.85, 0.16, 0.06), vec3(1.0, 0.72, 0.1), smoothstep(0.15, 0.6, uLeft));
      vec3 c = edge > 0.05 ? vec3(0.03, 0.02, 0.01) : vUv.x < 0.045 + 0.91 * uLeft + step(0.995, uLeft) ? full * (0.8 + 0.4 * vUv.y) + uHit * 0.5 : vec3(0.09, 0.06, 0.04);
      if (uParts > 1.5) { float t = (vUv.x - 0.045) / 0.91 * uParts; if (t > 0.5 && t < uParts - 0.5 && abs(fract(t + 0.5) - 0.5) < 0.06) c = vec3(0.03, 0.02, 0.01); }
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
