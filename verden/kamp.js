// Kampen i arenaen: ta sverdet fra bøddelen, se boddel.js, slå bølge etter bølge, og ta delen som ligger igjen etter hver av dem.
// Mellom bølge 2 og 3 kommer en boss med en blaster. I bølge 3 skal Kiki ned, og vaktene prøver å stoppe deg.
// Når alle er slått, hacker Pip seg inn mens dere andre holder fiendene unna, se hacking.js, og så brytes illusjonen, se illusjonsfilm.js.
// Bak den er romskipet du har vært i hele tiden. Vennene dine er med hele veien, og monstrene går etter dem også, se venner.js.
import { CELL } from './bane.js';
import { Friends } from './venner.js';
import { CALM } from '../monstre/flokk.js';
import { earn, feat } from './laaser.js';
import { Max, hasMax } from './max.js';
import { Offering } from './ofring.js';
import { Headsman } from './boddel.js';
import { Hack } from './hacking.js';
import { IllusionFilm } from './illusjonsfilm.js';
import { fetchReel } from './kino.js';

// kinds er rekkefølgen de kommer i, og most er hvor mange som kan være oppe samtidig.
// prize er det som ligger igjen etterpå. Sverdet og skjoldet bygges ut annenhver gang, aldri samtidig.
// Den siste i bølge 2 bærer skjoldet du får, og det blir liggende der han faller.
// pace er hvor hissige de er til å angripe, se monstre/flokk.js. Gladiator er hissigere enn dette, se gladiator.js.
const WAVES = [
  { kinds: ['boddel', 'liten', 'kryper'], most: 2, prize: 'sverddel', pace: { pause: 0.9, windup: 1.1 } },
  { kinds: ['kryper', 'sag', 'liten', 'stor', 'skjold'], most: 3, prize: 'skjold', pace: { pause: 0.7, windup: 1.05, steady: 1 } },
  { kinds: ['miniboss'], most: 1, prize: 'blaster', boss: true, pace: { pause: 1.1, windup: 1.15 } },
  { kinds: ['spytter', 'kryper', 'stor', 'liten'], most: 3, prize: 'sverddel', pace: { pause: 0.55, windup: 1, steady: 1, together: 2, tricks: 0.4 } },
  { kinds: ['hornet', 'sag', 'kryper', 'skjold', 'kriger', 'kjempe'], most: 3, pace: { pause: 0.7, windup: 1.1, steady: 1, tricks: 0.6 } },
];
// Alle slagene som trengs, så figurene er hentet før kampen begynner.
export const CASTING = [...new Set(WAVES.flatMap((w) => w.kinds))].filter((k) => !['miniboss', 'boddel'].includes(k));
const MANY = WAVES.filter((w) => !w.boss).length;
const THROWN = [0, 2]; // de som kastes ned sammen med deg, se FRIENDS i apeliv.js. Kiki henger i kjettinger, se ofring.js
const AT_CHAIN = 2.6; // så nær et feste holder du på med det
const RESCUE = 4;     // i denne av bølgene, som heter runde tre, kommer festene opp og Kiki kan reddes
// Vaktene vil ikke at du skal ta Kiki. Den første kommer når du slår på et feste, så én for hvert nytt feste, og ellers én om gangen så lenge hun henger der og det er tomt.
const GUARDS = ['kriger', 'kriger', 'skjold', 'kriger', 'kriger'];
const LULL = 7;       // sekunder fra det er tomt til den neste kommer
const LANDS = [[-1.7, -1.1], [1.7, -0.9], [-0.7, -2.6], [1, -2.9]]; // der vennene havner når dere kastes ned, målt fra deg
const SOLID = 3;      // så sterkt blir skjoldet når du tar delen etter bossen
const REST = 7;       // sekunder mellom delen er tatt og neste bølge
const NUDGE = 14;    // sekunder før du får et hint til
const [LINGERS, DRIFTS] = [20, 1.4]; // så lenge ligger delen og venter. Så kommer den til deg, i meter i sekundet, for kampen går ikke videre uten
const [BREATH, MARVEL] = [2.4, 4]; // sekunder fra den siste er slått til filmen, og til reisen prøves igjen hvis den ikke gikk
// Hver gang du mister et liv i en bølge, går den litt roligere for seg: lengre varsel, lengre pauser og færre oppe samtidig.
const LAST = 3;       // er det så få igjen, og høyst halve bølgen, går de rett på deg, og de som er langt unna, lyser
const HASTE = { pause: 0.6, together: 2, rush: 0.7 }; // og så hissige er de da. rush er hvor mye fortere de løper når de er langt unna
const SPARES = 2;
const MERCY = { windup: 0.2, pause: 0.5, most: 3 }; // og ikke roligere enn etter så mange liv

export class Fight {
  // cut er hvor mange av kjettingene til Kiki som er av.
  // Med wave er de første bølgene alt slått, og sverdet er ditt. owed sier at delen etter den siste av dem ligger igjen, og friends er de som er med.
  constructor(quest, spot, wave = 0, { owed = false, friends, falls = 0, left = null, boss = Infinity, cut = 0 } = {}) {
    wave = Math.min(wave, WAVES.length);
    this.quest = quest;
    this.spot = spot;          // der delene til sverdet dukker opp
    this.whirl = 1;            // det er bare to deler til sverdet her: snurreangrepet kommer med den første
    this.storm = 2;            // og lynet med den siste
    this.solid = SOLID;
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
    // Max er med hvis du har ham, men ikke i Ett liv, for der er det en toppliste.
    if (hasMax() && !quest.single) this.whistle({ x, z }).catch((error) => { console.error(error); });
    this.offering = free ? null : new Offering(this, { cut, out: wave >= RESCUE || cut > 0 });
    this.headsman = quest.game.world.arena && !quest.single && !wave ? new Headsman(this) : null;
    this.kept = null;          // det som lagres, så du kan gå ut og fortsette etter den siste bølgen du slo
    if (wave) this.keep(owed);
    const prize = owed && WAVES[wave - 1]?.prize;
    if (prize) Object.assign(this, { state: 'del', part: quest.addItem(prize, spot), wait: 6 });
    if (wave) this.offerShield();
    const { arena } = quest.game.world;
    arena?.illusion.mend();
    quest.game.world.setAlarm(false);
  }

  async whistle({ x, z }) {
    const { game, group } = this.quest;
    const { place } = this.friends;
    const spots = [1.4, -1.4, 2.2, -2.2, 3.1].map((a) => ({ x: x + 1.5 * Math.sin(a), z: z + 1.5 * Math.cos(a), heading: a + Math.PI }));
    const max = await Max.make(game, group, place, spots.find((s) => place.free(s.x, s.z)) ?? { x, z });
    if (this.gone) { max.dispose(); return; }
    this.max = max;
    max.cheer();
  }

  // Skjoldet er premien etter bølge 2. Etter bossen ligger det en stor del til det ved siden av blasteren, til du tar den.
  offerShield() {
    const { quest, spot } = this;
    if (this.wave < 3 || quest.game.kite?.level >= SOLID || quest.items.some((i) => i.kind === 'skjold' && !i.taken)) return;
    quest.addItem('skjold', this.dropped ?? spot.clone().setX(spot.x + 1.5).setY(spot.y + 0.35));
  }

  // Der den siste med skjold falt, eller ingenting.
  get dropped() { const at = this.quest.game.shieldAt; return at ? at.clone().setY(this.spot.y + 0.1) : null; }

  // Bossen roper på en vakt med skjold når han blir rasende, og det er skjoldet hans som gjør ditt sterkere.
  get calls() { return WAVES[this.wave - 1]?.boss && this.state === 'slag' && (this.quest.game.kite?.level ?? 0) < SOLID ? ['skjold'] : undefined; }

  keep(owed) { this.kept = { wave: this.wave, owed, friends: [...this.friends.ids], cut: this.chains }; }

  // Det du skal bort til nå, når det ikke er kamp. Mango flyr dit.
  get wanted() {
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
      sverd: this.headsman ? ['Save', 'Pip'] : ['Pull out', 'the sword'], pause: ['Get', 'ready'], valg: ['Break', 'the chains'], slag: this.hack ? ['Protect', 'Pip'] : [boss ? 'Beat the boss' : `Wave ${this.number} of ${MANY}`, this.offering?.phase === 'fester' ? `${3 - this.chains} chain${this.chains < 2 ? 's' : ''}` : `${this.quest.game.foes} left`],
      del: boss ? ['Take', 'the blaster'] : ['Take', WAVES[this.wave - 1]?.prize === 'skjold' ? 'the shield' : 'the part'], ferdig: ['All of', 'you!'],
    }[this.state];
  }

  update(delta) {
    const { quest, state } = this;
    const { game } = quest;
    this.wait -= delta;
    this.friends.update(delta);
    this.offering?.update(delta);
    if (this.max) {
      if (state === 'slag') this.max.fight(delta, game.monsters.filter((m) => m.root.visible && m.sunk < 0.5 && m.away <= 0)); else this.max.follow(delta);
    }
    this.headsman?.update(delta);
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
      game.shieldAt = null;
      this.wait = 2;
      this.cheer(5);
      game.sound.once('horn');
      game.sound.shine(boss ? 'stor' : 'jakt', boss ? 24 : 14);
      if (game.crowd) game.crowd.pace = { ...CALM, ...pace };
      if (game.gunner) game.gunner.goal = WAVES[this.wave - 1].prize === 'blaster' ? this.spot.clone() : null; // der blasteren hans lander
      const alone = kinds.includes('boddel');
      game.wave(kinds.length, kinds, alone ? 1 : most); // bøddelen møter du alene
      this.after = alone ? most : 0;
      if (this.headsman?.ready && kinds[0] === 'boddel') { game.queue.shift(); this.headsman.become(game.monsters.find((m) => m.boss)); }
      const name = this.wave === WAVES.length ? 'Last wave!' : `Wave ${this.number}`;
      game.say(kinds.includes('miniboss') ? 'He has a blaster!\nHit his shots back\nwith the sword!' : falls ? `${name}\n${kinds.length} left` : name, boss ? 5 : 3);
    }
    if (this.hack && this.state === 'slag') {
      this.hack.update(delta);
      if (this.hack.done) this.win();
      return;
    }
    if (this.hack) this.hack.flicker(delta);
    if (state === 'slag') this.wearDown();
    if (this.after && !game.queue.includes('boddel') && !game.monsters.some((m) => m.name === 'boddel' && m.away <= 0)) { game.most = this.after; this.after = 0; }
    if (this.chained) this.guard(delta);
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
        this.part = quest.addItem(prize, prize === 'skjold' ? this.dropped ?? this.spot : this.spot);
        this.wait = 0;
      } else this.over = true;
      this.offerShield();
      if (this.wave === WAVES.length - 1) game.offerBazooka?.(this.spot.clone().setX(this.spot.x - 1.9)); // til den siste bølgen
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
      game.say(this.part.kind === 'blaster' ? 'He dropped his\nblaster. Take it!' : this.part.kind === 'skjold' ? 'He dropped his\nshield. Take it!' : 'Take the sword part.', 4);
    }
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

  // Sender vakter etter deg mens du slår løs på festene.
  guard(delta) {
    const { game } = this.quest;
    const struck = this.offering.anchors.filter((a) => a.state !== 'oppe' || a.health < a.full).length;
    this.lull = game.foes ? 0 : (this.lull ?? 0) + delta;
    if (this.lull > 0 && this.lull % NUDGE < delta) game.say('Break the chains!', 4);
    this.hold = (this.hold ?? 0) - delta;
    if (this.sent >= GUARDS.length || this.hold > 0 || (struck <= this.sent && this.lull < LULL)) return;
    game.queue.unshift(GUARDS[this.sent]);
    game.most = Math.max(game.most, 1 + game.monsters.filter((m) => m.away <= 0 && m.root.visible).length);
    if (!this.sent) game.say('Guards!\nBreak the chains!', 3);
    game.sound.once('horn');
    this.sent++;
    this.hold = LULL;
    this.lull = 0;
  }

  // Alle er slått, og Pip vil inn i datamaskinen.
  breach() {
    if (!this.quest.game.world.arena) { this.win(); return; }
    this.state = 'slag';
    this.hack = new Hack(this);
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
    this.max?.dispose();
    this.offering?.dispose();
    this.headsman?.dispose();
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
