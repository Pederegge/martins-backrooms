// Kampen i arenaen: ta sverdet fra bøddelen, se boddel.js, slå bølge etter bølge, og ta delen som ligger igjen etter hver av dem.
// Vaktene som holdt Bo, reiser seg igjen og er med fra den første bølgen.
// Mellom bølge 2 og 3 kommer en boss med en blaster. I bølge 3 skal Kiki ned, og da går alarmen og vaktene strømmer til.
// Etter bølge 4 kommer den siste, store kampen: Pip hacker seg inn mens dere andre holder fiendene unna, se hacking.js, og så brytes illusjonen, se illusjonsfilm.js.
// Bak den er romskipet du har vært i hele tiden. Vennene dine er med hele veien, og monstrene går etter dem også, se venner.js.
import { Survived } from './overlevd.js';
import * as THREE from 'three';
import { CELL } from './bane.js';
import { Friends } from './venner.js';
import { CALM } from '../monstre/flokk.js';
import { earn, feat } from './laaser.js';
import { callPartner, hasPartner } from './kampdyr.js';
import { Offering } from './ofring.js';
import { Headsman } from './boddel.js';
import { Hack } from './hacking.js';
import { IllusionFilm } from './illusjonsfilm.js';
import { FindFilm } from './oppdagelse.js';
import { shaft } from './mellomfilm.js';
import { fetchReel } from './kino.js';
import { loaded, piece } from './teknikk.js';
import { readySwordParts } from '../monstre/sverd.js';

// kinds er rekkefølgen de kommer i, og most er hvor mange som kan være oppe samtidig.
// prize er det som ligger igjen etterpå. Etter bølge 2 er det ingenting, for der kommer bossen med blasteren rett etter.
// Du har ikke skjold her, bare i Gladiator og Boss rush. Det ble for mye å holde styr på sammen med blasteren.
// pace er hvor hissige de er til å angripe, se monstre/flokk.js. Gladiator er hissigere enn dette, se gladiator.js.
const WAVES = [
  { kinds: ['boddel', 'vakt', 'vakt', 'liten', 'vakt', 'kryper'], most: 3, prize: 'sverddel', pace: { pause: 0.9, windup: 1.1 } },
  { kinds: ['kryper', 'vakt', 'sag', 'liten', 'vakt', 'stor', 'skjold'], most: 3, pace: { pause: 0.7, windup: 1.05, steady: 1 } },
  { kinds: ['miniboss'], most: 1, prize: 'blaster', boss: true, pace: { pause: 1.1, windup: 1.15 } },
  { kinds: ['spytter', 'vakt', 'stor', 'liten'], most: 3, prize: 'sverddel', pace: { pause: 0.55, windup: 1, steady: 1, together: 2, tricks: 0.4 } },
  { kinds: ['hornet', 'vakt', 'sag', 'skjold', 'vakt', 'kjempe'], most: 3, pace: { pause: 0.7, windup: 1.1, steady: 1, tricks: 0.6 } },
];
// Alle slagene som trengs, så figurene er hentet før kampen begynner.
export const CASTING = [...new Set(WAVES.flatMap((w) => w.kinds))].filter((k) => !['miniboss', 'boddel'].includes(k));
const MANY = WAVES.filter((w) => !w.boss).length;
const THROWN = [0, 2]; // de som kastes ned sammen med deg, se FRIENDS i apeliv.js. Kiki henger i kjettinger, se ofring.js
const AT_CHAIN = 2.6; // så nær et feste holder du på med det
const RESCUE = 4;     // i denne av bølgene, som heter runde tre, kommer festene opp og Kiki kan reddes
// Vaktene vil ikke at du skal ta Kiki. Når du slår på det første festet, går alarmen, og så kommer de én etter én så lenge hun henger der.
const GUARDS = ['vakt', 'vakt', 'kriger', 'vakt', 'skjold', 'vakt', 'vakt', 'kriger'];
const RUSH = [2.5, 6]; // sekunder mellom de to første, og mellom dem som kommer etter
const CROWD = 3;      // så mange fiender er oppe på en gang da
const LULL = 7;       // sekunder fra det er tomt til en kommer selv om du ikke har rørt festene
const ALARM = 0.6;    // så sterkt lyser alarmen da
const RISEN = 4.5;    // så lenge har du bøddelen for deg selv, før vaktene som holdt Bo, kommer seg på beina
const LANDS = [[-1.7, -1.1], [1.7, -0.9], [-0.7, -2.6], [1, -2.9]]; // der vennene havner når dere kastes ned, målt fra deg
const REST = 3.5;     // sekunder mellom delen er tatt og neste bølge
const NUDGE = 14;    // sekunder før du får et hint til
const [HOVERS, RISES] = [0.55, 1.6]; // så høyt over steinen svever delen, og så lenge bruker den opp
const SIZES = { sverddel: 1.9, blaster: 1.6 }; // og så stor er den, så den synes langt unna
const [LINGERS, DRIFTS] = [20, 1.4]; // så lenge ligger delen og venter. Så kommer den til deg, i meter i sekundet, for kampen går ikke videre uten
const [BREATH, MARVEL] = [2.4, 4]; // sekunder fra den siste er slått til filmen, og til reisen prøves igjen hvis den ikke gikk
// Hver gang du mister et liv i en bølge, går den litt roligere for seg: lengre varsel, lengre pauser og færre oppe samtidig.
const LAST = 3;       // er det så få igjen, og høyst halve bølgen, går de rett på deg, og de som er langt unna, lyser
const HASTE = { pause: 0.6, together: 2, rush: 0.7 }; // og så hissige er de da. rush er hvor mye fortere de løper når de er langt unna
const SPARES = 2;
const MERCY = { windup: 0.2, pause: 0.5, most: 3 }; // og ikke roligere enn etter så mange liv

// Det som dukker opp midt i kampen. Det ligger her usynlig fra starten, så det er bygget og kjent for skjermkortet når det trengs. Ellers rykker bildet.
function readyStock({ group, game }) {
  const stock = new THREE.Group();
  stock.visible = false;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 4, height: 4 })), fog: false }));
  stock.add(...readySwordParts(), screen);
  // Et liv, og maskinen til Pip, se hacking.js. De kan ikke gjøres klare før formene er lastet ned.
  for (const [file, name] of [['teknikk', 'ampulle'], ['kontroll', 'datamaskin']]) loaded(file, game.renderer).then(() => stock.add(piece(file, name))).catch(() => {});
  group.add(stock);
  return stock;
}

export class Fight {
  // cut er hvor mange av kjettingene til Kiki som er av.
  // Med wave er de første bølgene alt slått, og sverdet er ditt. owed sier at delen etter den siste av dem ligger igjen, og friends er de som er med.
  constructor(quest, spot, wave = 0, { owed = false, friends, falls = 0, left = null, boss = Infinity, cut = 0 } = {}) {
    wave = Math.min(wave, WAVES.length);
    this.quest = quest;
    this.shore = spot;         // foran steinen, der bazookaen ligger
    this.spot = this.onStone(spot); // der delene til sverdet dukker opp
    this.beam = shaft();
    this.beam.visible = false;
    this.beam.position.set(this.spot.x, 0, this.spot.z);
    this.beam.scale.set(2.6, 7, 1);
    quest.group.add(this.beam);
    this.whirl = 1;            // det er bare to deler til sverdet her: snurreangrepet kommer med den første
    this.storm = 2;            // og lynet med den siste
    this.wave = wave;          // hvor mange bølger som har begynt, med bossen
    this.state = 'sverd';      // sverd, pause, valg, slag, del, hack, konsoll og ferdig
    this.wait = 0;
    this.falls = falls;        // liv du har mistet i denne bølgen
    this.left = left;          // fiendene som var igjen da du mistet det siste
    this.block = quest.game.onBlock = () => { if (this.state === 'slag') feat('blokk'); };
    this.sent = 0;             // vaktene som er sendt
    this.boss = boss;          // det bossen har igjen å gå på
    const from = quest.bane.start();
    const [x, z] = [(from.x + 0.5) * CELL, (from.y + 0.5) * CELL];
    // Kiki er ikke med før hun er løs. De som ble lagret av en eldre utgave, kan ha mistet noen, men nå er alle med uansett.
    const free = cut >= 3 || wave === WAVES.length || Boolean(friends?.includes(1) && wave >= RESCUE);
    const ids = free ? [0, 1, 2] : THROWN;
    this.cut = free ? 3 : cut;
    this.friends = quest.friends = new Friends(quest, LANDS.map(([a, b]) => [x + a, z + b]), { home: { x, z, r: 4.5 }, ids, fights: true, thrown: Boolean(quest.game.travelling?.target.thrown) });
    // Max eller dyret ditt er med hvis du har dem, men ikke i Ett liv, for der er det en toppliste.
    if (hasPartner() && !quest.single) this.whistle({ x, z }).catch((error) => { console.error(error); });
    this.offering = free ? null : new Offering(this, { cut, out: wave >= RESCUE || cut > 0 });
    this.headsman = quest.game.world.arena && !quest.single && !wave ? new Headsman(this) : null;
    this.stock = readyStock(quest);
    this.kept = null;          // det som lagres, så du kan gå ut og fortsette etter den siste bølgen du slo
    if (wave) this.keep(owed);
    const prize = owed && WAVES[wave - 1]?.prize;
    if (prize) { this.state = 'del'; this.raise(prize); this.wait = 6; }
    const { arena } = quest.game.world;
    arena?.illusion.mend();
    if (arena && !quest.single) this.lived = new Survived(quest);
    quest.game.world.setAlarm(false);
    if (arena && !this.headsman && !wave) quest.game.recruit?.('boddel').then((learn) => { if (!this.gone) learn(); }).catch((error) => { console.error(error); });
    // Mesteren er med i den siste kampen. Kroppen hentes nå, og bygges i den første pausen, så det ikke rykker mens du slåss.
    if (arena) quest.game.recruit?.('mester').then((learn) => { this.learn = learn; }).catch((error) => { console.error(error); });
  }

  async whistle({ x, z }) {
    const { game, group } = this.quest;
    const { place } = this.friends;
    const spots = [1.4, -1.4, 2.2, -2.2, 3.1].map((a) => ({ x: x + 1.5 * Math.sin(a), z: z + 1.5 * Math.cos(a), heading: a + Math.PI }));
    const max = await callPartner(game, group, place, spots.find((s) => place.free(s.x, s.z)) ?? { x, z });
    if (this.gone) { max.dispose(); return; }
    this.max = max;
    max.cheer();
  }

  keep(owed) { this.kept = { wave: this.wave, owed, friends: [...this.friends.ids], cut: this.chains }; }

  // Det du skal bort til nå, når det ikke er kamp. Mango flyr dit.
  get wanted() {
    if (this.headsman?.part === 'løper') return [new THREE.Vector3(this.headsman.at.x, 1.4, this.headsman.at.z)];
    if (this.state === 'del') return this.part.taken ? [] : [this.part.home];
    const at = this.state === 'valg' || (this.chained && !this.quest.game.foes) ? this.offering?.grip : null;
    return at ? [at] : [];
  }

  // Hvor mange av kjettingene er av?
  get chains() { return this.offering && !this.offering.done ? this.offering.cut : 3; }

  // Henger Kiki der fortsatt, i bølgen der hun skal ned?
  get chained() { return this.state === 'slag' && this.wave === RESCUE && this.offering?.phase === 'fester'; }

  // Står du ved et feste og hogger, eller er Kiki på vei ned? Da skal ingen råd om noe annet komme.
  get atChain() {
    const { offering: o } = this;
    const { head } = this.quest.game;
    return this.state === 'slag' && (o?.phase === 'faller' || (this.chained && o.left.some((a) => Math.hypot(a.x - head.x, a.z - head.z) < AT_CHAIN)));
  }

  // Bølgene som er slått.
  get beaten() { return this.hack ? this.wave : Math.max(0, this.wave - 1); }

  // Kiki er løs.
  freed() {
    this.keep(this.state === 'del' && !this.part.taken);
    if (this.state === 'slag' && !this.hack) this.kept = { ...this.kept, wave: this.wave - 1, owed: false }; // bølgen er ikke slått ennå
    this.quest.save();
    if (this.state === 'valg') this.release();
  }

  get done() { return this.state === 'ferdig'; }

  // Hvilken bølge er dette når bossen ikke teller med?
  get number() { return WAVES.slice(0, this.wave).filter((w) => !w.boss).length; }

  // Hvor mye av kampen er unnagjort, fra 0 til 1?
  get share() { return this.done ? 1 : Math.max(0, this.wave - 1) / WAVES.length; }

  // To korte linjer til klokka på håndleddet.
  get lines() {
    const boss = WAVES[this.wave - 1]?.boss;
    return {
      sverd: this.headsman ? this.headsman.helped ? ['Take', 'his sword'] : this.headsman.part === 'løper' ? ['Help', 'Bo'] : ['Save', 'Pip'] : ['Pull out', 'the sword'], pause: ['Get', 'ready'], valg: ['Break', 'the chains'], slag: this.hack ? ['Protect', 'Pip'] : [boss ? 'Beat the boss' : `Wave ${this.number} of ${MANY}`, this.offering?.phase === 'fester' ? `${3 - this.chains} chain${this.chains < 2 ? 's' : ''}` : `${this.quest.game.foes} left`],
      del: boss ? ['Take', 'the blaster'] : ['Take', 'the part'], ferdig: ['All of', 'you!'],
    }[this.state];
  }

  update(delta) {
    const { quest, state } = this;
    const { game } = quest;
    this.wait -= delta;
    if (this.learn && this.wave && state !== 'slag') { this.learn(); this.learn = null; }
    this.friends.update(delta);
    this.offering?.update(delta);
    if (this.max) {
      if (state === 'slag') this.max.fight(delta, game.monsters.filter((m) => m.root.visible && m.sunk < 0.5 && m.away <= 0)); else this.max.follow(delta);
    }
    this.headsman?.update(delta);
    this.lived?.update(delta, state !== 'ferdig');
    if (state === 'sverd' && game.sword?.owned) {
      if (this.wave < WAVES.length) this.rest(this.headsman ? 2.4 : 6);
      else this.breach();
    }
    // Rett før runde tre kommer festene opp. Og den siste bølgen begynner ikke før Kiki er løs, se ofring.js.
    if (state === 'pause' && this.wait <= 0 && this.offering && !this.offering.done) {
      if (this.wave === RESCUE - 1 && this.offering.phase === 'henger') { this.state = 'valg'; this.offering.begin(); return; }
      if (this.wave >= RESCUE) { this.state = 'valg'; this.wait = 0; }
    }
    if (state === 'valg' && this.offering?.phase === 'fester' && this.wait <= 0) {
      this.wait = NUDGE;
      game.say('Break the chains!', 4);
    }
    if (this.state === 'pause' && this.wait <= 0) {
      const { boss, pace: hard, ...w } = WAVES[this.wave];
      const can = game.monsters.some((m) => m.boss && m.figures.boddel); // kom ikke figuren fram, blir det en av de vanlige
      const kinds = (this.left ?? w.kinds).map((k) => (k === 'boddel' && !can ? 'vanlig' : k));
      const falls = Math.min(MERCY.most, this.falls);
      const most = falls > 1 ? Math.min(2, w.most) : w.most;
      const pace = { ...hard, windup: hard.windup + MERCY.windup * falls, pause: hard.pause + MERCY.pause * falls, together: falls ? 1 : hard.together ?? 1, steady: falls > 1 ? 0 : hard.steady ?? 0 };
      this.wave++;
      if (this.wave >= RESCUE - 1 && game.world.arena) fetchReel('illusjon'); // klar til siste vakt faller
      this.state = 'slag';
      this.wait = 2;
      this.cheer(5);
      game.sound.once('horn');
      game.sound.shine(boss ? 'stor' : 'jakt', boss ? 24 : 14);
      if (game.crowd) game.crowd.pace = { ...CALM, ...pace };
      if (game.gunner) game.gunner.goal = WAVES[this.wave - 1].prize === 'blaster' ? this.spot.clone().setY(this.spot.y - quest.bane.groundAt(this.spot.x, this.spot.z)) : null; // der blasteren hans lander
      const alone = kinds.includes('boddel');
      game.wave(kinds.length, kinds, alone ? 1 : most); // bøddelen møter du alene først
      this.after = alone ? most : 0;
      this.duel = 0;
      this.joined = false;
      if (this.headsman?.ready && kinds[0] === 'boddel') { game.queue.shift(); this.headsman.become(game.monsters.find((m) => m.boss)); }
      const name = `Wave ${this.number}`;
      game.say(kinds.includes('miniboss') ? 'He has a blaster!\nHit his shots back\nwith the sword!' : falls ? `${name}\n${kinds.length} left` : name, boss ? 5 : 3);
    }
    if (this.hack && this.state === 'slag') {
      this.hack.update(delta);
      if (this.hack.done) this.win();
      return;
    }
    if (this.hack) this.hack.flicker(delta);
    if (state === 'slag') this.wearDown();
    if (this.after && !this.joined && (this.duel += delta) > RISEN) this.join();
    if (this.after && this.joined && !this.headsman?.wakes) { game.most = this.after; this.after = 0; }
    if (this.chained) this.guard(delta); else if (this.ringing) this.alarm(false);
    this.hasten();
    if (state === 'slag' && this.wait <= 0 && game.foes === 0 && !this.chained && this.offering?.phase !== 'faller') {
      if (WAVES[this.wave - 1].boss && !this.falls) earn('bossjakt');
      Object.assign(this, { falls: 0, left: null, boss: Infinity });
      this.cheer(7);
      this.friends.rest();
      this.max?.cheer();
      const { prize } = WAVES[this.wave - 1];
      if (prize) {
        this.state = 'del';
        this.raise(prize);
        this.wait = 0;
      } else if (this.wave < WAVES.length) this.rest(REST);
      else this.over = true;
      if (this.wave === WAVES.length - 1) game.offerBazooka?.(this.shore.clone().setX(this.shore.x - 1.9)); // til den siste bølgen
      this.keep(Boolean(prize));
      quest.save();
      if (this.over) { this.breach(); return; }
    }
    if (this.state === 'del' && this.part.taken) {
      this.keep(false);
      quest.save();
      this.rest(REST);
    }
    else if (this.state === 'del' && this.wait <= 0) {
      this.wait = NUDGE;
      game.say(this.part.kind === 'blaster' ? 'He dropped his\nblaster. Take it!' : 'Take the sword part.', 4);
    }
    this.lift(delta);
    this.lain = this.state === 'del' && !this.part.taken ? (this.lain ?? 0) + delta : 0;
    if (this.lain > LINGERS) this.bring(delta);
    if (state === 'ferdig' && this.wait <= 0) {
      this.wait = MARVEL;
      const on = () => game.whisk({ to: 'romskip', dark: true });
      this.hack?.dispose();
      this.hack = null;
      if (game.world.arena && !this.told) { this.told = true; quest.finale = new IllusionFilm(game, quest.group, on); } else on();
    }
  }

  // Toppen av steinen midt i vannet, så delen synes fra hele arenaen.
  onStone(spot) {
    const { rock } = this.quest.game.world.arena ?? {};
    if (!rock) return spot;
    rock.geometry.computeBoundingBox();
    return new THREE.Vector3(rock.position.x, rock.position.y + rock.geometry.boundingBox.max.y + HOVERS, rock.position.z);
  }

  raise(prize) {
    const { game } = this.quest;
    this.part = this.quest.addItem(prize, this.spot);
    this.risen = 0;
    this.lift(0);
    game.sound.from('holo', this.spot.toArray(), { level: 1.4, rate: 0.8, reach: 16 });
  }

  // Den stiger opp av steinen, i en lysstråle som står der til du har tatt den.
  lift(delta) {
    const { part, beam, quest } = this;
    const lies = this.state === 'del' && !part.taken;
    if (!lies && !beam.visible) return;
    const { uShow } = beam.material.uniforms;
    const far = Math.hypot(quest.game.head.x - beam.position.x, quest.game.head.z - beam.position.z);
    const strong = 0.2 + 1.5 * THREE.MathUtils.smoothstep(far, 2, 9); // svakere når du står ved den, så du ser selve delen
    uShow.value += ((lies ? strong : 0) - uShow.value) * Math.min(1, delta * (lies ? 1.5 : 5));
    beam.visible = lies || uShow.value > 0.02;
    beam.position.set((part.home ?? this.spot).x, 0, (part.home ?? this.spot).z);
    beam.rotation.y = Math.atan2(quest.game.head.x - beam.position.x, quest.game.head.z - beam.position.z);
    if (!lies || this.risen >= 1) return;
    this.risen = Math.min(1, this.risen + delta / RISES);
    const t = 1 - (1 - this.risen) ** 3;
    part.mesh.scale.setScalar(SIZES[part.kind] * (0.3 + 0.7 * t));
    quest.move(part, this.spot.x, this.spot.y - HOVERS * (1 - t), this.spot.z);
  }

  // Delen svever bort til deg, til den er så nær at du tar den.
  bring(delta) {
    const { quest, part } = this;
    const { head } = quest.game;
    const { x, y, z } = part.home;
    const [dx, dy, dz] = [head.x - x, head.y - 0.2 - y, head.z - z];
    const step = Math.min(1, (DRIFTS * delta) / (Math.hypot(dx, dy, dz) || 1));
    quest.move(part, x + dx * step, y + dy * step, z + dz * step);
  }

  // Festene er oppe, eller Kiki er løs. Bølgen kommer med en gang.
  release() { Object.assign(this, { state: 'pause', wait: 0 }); }

  // Vaktene blander seg inn mens du slåss mot bøddelen. De to som holdt Bo, går rett på ham og Pip, så du må hjelpe.
  join() {
    const { game } = this.quest;
    const { friends, headsman } = this;
    const mates = [0, 2];
    const woke = headsman?.wakes && headsman.wake(() => {
      const at = game.queue.indexOf('vakt');
      const m = at < 0 ? null : game.monsters.find((o) => o.away === Infinity && o.sunk === 1 && !o.boss);
      if (!m) return null;
      game.queue.splice(at, 1);
      friends.next(m, mates.shift());
      return m;
    });
    if (headsman && !woke) headsman.wakes = false; // de er ikke der, så vaktene kommer opp av sanden i stedet
    this.joined = true;
    game.sound.once('horn');
    game.say('Guards!\nHelp your friends!', 3.5);
  }

  // Alarmen går mens du slår Kiki løs, og mens Pip hacker det siste.
  alarm(on) {
    if (Boolean(this.ringing) === Boolean(on)) return;
    this.ringing = Boolean(on);
    this.quest.game.world.setAlarm(on && ALARM);
    if (on) this.quest.game.sound.once('alarm');
  }

  // Sender vakter etter deg mens du slår løs på festene.
  guard(delta) {
    const { game } = this.quest;
    const struck = this.offering.anchors.filter((a) => a.state !== 'oppe' || a.health < a.full).length;
    this.lull = game.foes ? 0 : (this.lull ?? 0) + delta;
    if (this.lull > 0 && this.lull % NUDGE < delta) game.say('Break the chains!', 4);
    this.hold = (this.hold ?? 0) - delta;
    if (struck && !this.ringing) { this.alarm(true); game.say('ALARM! Guards!\nBreak the chains!', 3.5); }
    if (this.sent >= GUARDS.length || this.hold > 0 || (!struck && this.lull < LULL)) return;
    const up = game.monsters.filter((m) => m.away <= 0).length;
    if (up >= CROWD) return;
    game.queue.unshift(GUARDS[this.sent]);
    game.most = Math.max(game.most, up + 1);
    game.sound.once('horn');
    this.hold = RUSH[this.sent ? 1 : 0];
    this.sent++;
    this.lull = 0;
  }

  // Alle bølgene er slått. Pip finner datamaskinen, se oppdagelse.js, og så er det den siste, store kampen.
  breach() {
    const { quest } = this;
    if (!quest.game.world.arena) { this.win(); return; }
    this.state = 'slag';
    const on = () => { this.hack = new Hack(this); };
    if (this.found || quest.finale) { on(); return; }
    this.found = true;
    quest.finale = new FindFilm(quest.game, quest.group, () => {
      const { game } = quest;
      const { travelled } = game;
      game.travelled = false; // du står der du sto, midt i arenaen
      game.arrive(true);
      game.travelled = travelled;
      on();
    });
  }

  // Alt er over. Vennene kommer bort til deg, og så begynner filmen.
  win() {
    const { quest } = this;
    const { game } = quest;
    this.state = 'ferdig';
    quest.survivors = [...this.friends.ids];
    game.sound.shine('stor', 40);
    this.wait = BREATH;
    this.friends.stay = null; // de kommer bort til deg
  }

  // De siste i bølgen kommer til deg, så du slipper å lete etter dem. De lar vennene være i fred, se venner.js.
  get last() { return this.state === 'slag' && !this.hack && !WAVES[this.wave - 1].boss && this.wait <= 0 && this.quest.game.foes <= Math.min(LAST, Math.floor(WAVES[this.wave - 1].kinds.length / 2)); }

  hasten() {
    const { game } = this.quest;
    const { last } = this;
    game.finding = last;
    if (!last) { this.hurried = false; return; }
    for (const m of game.monsters) if (m.away <= 0) m.hunter.choices.rush = HASTE.rush;
    if (this.hurried) return;
    this.hurried = true;
    const { pace } = game.crowd;
    // Har du mistet liv i bølgen, angriper de fortsatt bare én om gangen.
    game.crowd.pace = { ...pace, pause: pace.pause * HASTE.pause, together: this.falls ? 1 : Math.max(HASTE.together, pace.together ?? 1) };
  }

  // Bossen er like skadet når den kommer igjen etter at du mistet et liv.
  wearDown() {
    for (const m of this.quest.game.monsters) if (m.name === 'miniboss' && m.away <= 0) this.boss = m.health = Math.min(m.health, this.boss);
  }

  // Du mistet et liv. Bølgen går videre med dem som er igjen. left er fiendene du ikke har slått.
  retry(left) {
    if (this.state !== 'slag') return;
    if (this.hack) { this.hack.again(); return; }
    if (this.chained && !left?.length) left = [GUARDS[0]];
    if (this.headsman) this.headsman.wakes = false; // de er med blant dem som er igjen
    this.wave--;
    this.falls++;
    this.left = left?.length ? left : null;
    // Fra det andre livet i samme bølge kommer det én færre for hvert liv, så alle når slutten til slutt. Det sies ikke høyt.
    if (this.falls >= SPARES && this.left?.length > 1) this.left = this.left.slice(1);
    this.rest(REST);
  }

  // Kampen lukkes eller begynner på nytt.
  dispose() {
    this.gone = true;
    this.quest.game.finding = false;
    if (this.quest.game.onBlock === this.block) this.quest.game.onBlock = null;
    this.stock.removeFromParent();
    this.beam.removeFromParent();
    this.beam.geometry.dispose();
    this.beam.material.dispose();
    this.max?.dispose();
    this.offering?.dispose();
    this.headsman?.dispose();
    this.lived?.dispose();
    this.hack?.dispose();
    this.friends.dispose();
  }

  rest(seconds) {
    this.state = 'pause';
    this.wait = seconds;
    this.cheer(4);
  }

  cheer(seconds) {
    this.quest.game.world.arena?.cheer(seconds);
    this.quest.game.sound.once('jubel');
  }
}
