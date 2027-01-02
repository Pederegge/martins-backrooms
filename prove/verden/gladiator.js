// Gladiator: bare arenaen, og bølger som blir vanskeligere og vanskeligere. Hvor lenge klarer du deg?
// Kartet er arenaen uten gangene. Du kommer hit fra portalen i lobbyen eller fra knappen på forsiden.
import * as THREE from 'three';
import { Bane, CELL, cellIndex } from './bane.js';
import * as style from './tavlestil.js';
import { FightNet } from './kampnett.js';
import { clock, giveBack, setAside } from './moduser.js';
import { livesOf, rules } from './nivaa.js';
import { MORE_LIVES, onScreen, TEAM } from './lett.js';
import { Tide } from './medgang.js';
import { SKILLS } from '../monstre/evner.js';
import { sameJson } from './samme.js';
import { Race } from './rekordjakt.js';
import { enter, openList } from './toppliste.js';
import { Team } from './lagkamerater.js';
import { Meal } from '../monstre/sluk.js';
import { Colossus } from '../monstre/kjempekamp.js';
import { Deep } from '../monstre/blekkampen.js';
import { KINDS } from '../monstre/monster.js';
import { number } from './fellesskap.js';
import { counts, livesIn } from './valg.js';
import { LightBand } from './lysbaand.js';
import { Entrance } from './entre.js';
import { Favour } from './gunst.js';

const FULL = 5;          // har du så mange, får du en evne i stedet for et liv
const FIRST = 4;         // sekunder fra sverdet er ditt til den første bølgen
const REST = 3;          // og fra premien er tatt til den neste
const NUDGE = 16;        // sekunder før du får et hint til om premien
const BOSS = 5;          // hver femte bølge er en boss
const TOUGH = [5, 4];     // den første bossen tåler ni slag, den neste fire til
const CROWD = [2, 3, 3, 4]; // så mange kan være oppe samtidig i de første bølgene, og siden fire
const DOUBLE = 2;        // fra denne bølgen kan to angripe samtidig
const TRIPLE = 8;        // og fra denne tre
const STEADY = 2;        // fra denne bølgen fullfører de tunge slagene, også når du treffer dem. Da må du gå unna
const TRICKY = 4;        // og fra denne har de vanlige fiendene flere slag å velge mellom, først sjelden
const ALWAYS = 9;        // og fra denne hele tiden
const HARD = 10;         // men den første bossen kan stoppes med sverdet
const GATE = { x: 16, y: 23 };   // portalen tilbake til lobbyen
const MORE = 1.5;        // så mange flere fiender er det fordi du har to med deg
const PATIENCE = 14;     // så lenge venter dere på en som ikke tar sverdet eller premien, i sekunder
const CLEAR = 1.6;               // så langt fra den må du være før den åpner seg, i meter
const START = { x: 16, y: 22 };
const INSIDE = [9, 23];  // radene på kartet som er selve arenaen
export const MIDDLE = { x: (START.x + 0.5) * CELL, z: ((INSIDE[0] + INSIDE[1]) / 2 + 0.5) * CELL };
const SAVED = 'apeduction.gladiator';

// Hva hvert slag teller i en bølge, og hvilken bølge det kan komme fra.
export const FOES = {
  sagmann: { cost: 2, from: 6 }, mutant: { cost: 2, from: 4 },
  vanlig: { cost: 1, from: 1 }, liten: { cost: 1, from: 1 }, kryper: { cost: 1, from: 2 }, stor: { cost: 1.5, from: 2 }, sag: { cost: 2, from: 3 },
  spytter: { cost: 1.5, from: 3 }, kriger: { cost: 2, from: 4 }, hornet: { cost: 2.5, from: 4 }, skjold: { cost: 2.5, from: 6 }, kjempe: { cost: 3.5, from: 7 },
  bueskytter: { cost: 2, from: 6 }, pistolvakt: { cost: 2, from: 7 }, lavakaster: { cost: 2.5, from: 8 }, rakettbamse: { cost: 3, from: 9 }, // skytterne, se monstre/skyttere.js
  ildmaker: { cost: 3, from: 7 }, // The Fire Maker
  vakt: { cost: 2, from: Infinity }, // kommer bare når Produsenten har den, se tvarena.js
};
const ALONE = { mutant: 5, sagmann: 8, bueskytter: 8, pistolvakt: 9, lavakaster: 11, rakettbamse: 12, ildmaker: 12 }; // bare én av hver om gangen fram til denne bølgen
// Disse er med fra start, resten hentes mens du spiller. Da går det fort å komme inn, også på tregt nett.
const SHOOTS = { skjelett: 'bueskytter', vakt: 'pistolvakt', bamse: 'rakettbamse', golem: 'lavakaster' }; // kroppen hver av skytterne trenger
const OFF = new Set([]); // skriv inn navnet på en skytter her for å ta den ut. Da kommer den ikke i bølgene, og kortet sier «On the way»
const afar = (k) => k === 'spytter' || Boolean(KINDS[k]?.throws); // aldri mer enn to som holder avstand i samme bølge, for da må noen andre gå foran
const FIRSTS = ['vanlig', 'liten', 'kryper'];
const LATER = ['kriger', 'sagmann', 'mutant', 'sag', 'stor', 'spytter', 'hornet', 'vakt', 'skjelett', 'kjempe', 'ildmaker'];
// Bossene på bølge 5, 10, 15 og så videre, og figuren hver av dem trenger. Etterpå er det tilfeldig hvem av de vanskeligste som kommer.
// blows er hvor mange slag de tåler. titan og kraken er for store til å være vanlige monstre, og har egne filer, se HUGE.
// På bølge 10 og 15 kommer de to største. Den du ikke møtte sist, kommer først, se chiefOf.
const GUNMAN = 'miniboss'; // han skyter med blasteren du får. Han er bygget av den med saga, så han trenger ingen egen kropp
const CHIEFS = [
  { kind: GUNMAN, blows: TOUGH[0] + TOUGH[1] }, null, null, { kind: 'golemboss', blows: 16 }, { kind: 'krabbeboss', blows: 17 }, { kind: 'edderkoppboss', blows: 18 }, { kind: 'bukkboss', blows: 21 }, { kind: 'bamseboss', blows: 22 }, { kind: 'ormboss', blows: 26 }, { kind: 'flaggermusboss', blows: 27 }, { kind: 'romboss', blows: 29 }, { kind: 'kjempeboss', blows: 36 }, { kind: 'titan', blows: 80 }, { kind: 'kraken', blows: 66 },
];
export const blowsOf = (kind, wave) => (BIGGEST[kind] ? BIGGEST[kind][Math.min(1, Math.max(0, wave / BOSS - 2))] : Math.min([12, 24][wave / BOSS - 1] ?? 99, CHIEFS.find((c) => c?.kind === kind).blows)); // når Produsenten velger bossen. De første gangene tåler den mindre
const BIGGEST = { titan: [46, 54], kraken: [36, 44] }; // slagene de tåler på bølge 10 og på bølge 15
const MET = 'apeduction.sistekjempe';
export const HUGE = { titan: Colossus, kraken: Deep };
const BODIES = ['golem', 'edderkopp', 'bukk', 'bamse', 'orm', 'krabbe', 'flaggermus', 'romvesen'];
// Premiene etter de første bølgene. Blasteren kommer fra skytteren på bølge 5, se disarm. Etterpå er det liv og evner annenhver gang.
const PRIZES = ['sverddel', 'evne', 'sverddel', 'liv', 'evne', 'sverddel', 'evne', 'liv', 'evne', 'sverddel', 'liv', 'evne', 'sverddel', 'evne', 'liv', 'sverddel'];
const BOW = [6, 0.1]; // fra denne bølgen kan buen være premien, og så ofte. Høyst én gang i hver kamp
const SHIELDS = [2, 4, 7, 9]; // den siste i disse bølgene bærer et skjold. Det blir liggende der han faller, og gir deg skjoldet, og så en ny del til det. Aldri samtidig med en sverddel. De ligger der til du tar dem
const ROCKET = 6; // og en bazooka med fire raketter så ofte
const HINTS = {
  sverddel: 'Take the sword part.', evne: 'Take the power card.', liv: 'An extra life!',
  blaster: 'He dropped his\nblaster. Take it!', bue: 'Take the bow!',
};

// Hvor farlig det er, fra 0 og oppover. Monstrene blir fortere og mer utholdende av det.
export const dangerOf = (wave) => Math.min(2.5, 0.2 + 0.2 * (wave - 1));

// Hvor hissige de er til å angripe: kortere varsel og kortere pauser utover. Varselet blir aldri borte.
// firm er hvor mye mer som skal til før de mister balansen, og hvor mye kortere de står åpne. Se monstre/flokk.js.
export function paceOf(wave) {
  const k = Math.min(1, (wave - 1) / 7);
  return { windup: 0.95 - 0.27 * k, pause: 0.45 - 0.3 * k, together: 1 + (wave >= DOUBLE) + (wave >= TRIPLE), firm: 1 + 0.9 * k, tricks: wave < TRICKY ? 0 : Math.min(1, 0.25 + 0.75 * (wave - TRICKY) / (ALWAYS - TRICKY)), steady: wave < STEADY || (wave % BOSS === 0 && wave < HARD) ? 0 : 1 };
}

// Hvem som er sjefen på denne bølgen. bodies er kroppene som er hentet. Mangler den, kommer skytteren.
export function chiefOf(wave, bodies, random = Math.random, met = 'titan') {
  const nth = wave / BOSS - 1;
  const first = met === 'kraken' ? 'titan' : 'kraken';
  const giant = nth === 1 ? first : nth === 2 ? (first === 'titan' ? 'kraken' : 'titan') : null;
  const chief = giant ? { kind: giant, blows: BIGGEST[giant][nth - 1] } : CHIEFS[nth] ?? CHIEFS[6 + Math.floor(random() * (CHIEFS.length - 6))];
  if (chief.kind in HUGE && !bodies.has(chief.kind)) return chiefOf(wave + BOSS, bodies, random, met);
  return bodies.has(KINDS[chief.kind]?.figure ?? chief.kind) ? chief : { kind: GUNMAN, blows: TOUGH[0] + TOUGH[1] * (nth + 1) };
}

// Fiendene i en bølge, i den rekkefølgen de kommer. To like kommer sjelden etter hverandre, og bossen kommer sist.
// ready er slagene som er hentet. booked er at Produsenten har valgt dem, og da kan de komme før de ellers gjør. Se tvarena.js.
export function foesOf(wave, random = Math.random, ready = new Set(Object.keys(FOES)), chief = GUNMAN, more = MORE, bearer = false, booked = false) {
  const boss = wave % BOSS === 0 && (chief !== GUNMAN || ready.has('sag') || booked); // miniboss er bygget av den med saga
  let left = (3 + 1.8 * (wave - 1)) * more;
  const kinds = [];
  if (boss) left = (2.5 * (wave / BOSS) * more - 0.5) * (chief in HUGE ? 0.6 : 1); // rundt de største må det være plass
  else if (!booked) {
    // Et nytt slag er alltid med den første gangen det kan komme. De første bølgene får bare ett av dem, så de ikke blir hardere.
    for (const k of Object.keys(FOES)) {
      if (FOES[k].from !== wave || !ready.has(k) || FOES[k].cost > left) continue;
      kinds.push(k);
      left -= FOES[k].cost;
      if (wave < 6) break;
    }
  }
  while (left >= 1) {
    const free = [...ready].filter((k) => (booked || FOES[k].from <= wave) && FOES[k].cost <= left && !(afar(k) && kinds.filter(afar).length > 1) && !(wave < ALONE[k] && kinds.includes(k)));
    if (!free.length) { if (!kinds.length) kinds.push('vanlig'); break; }
    // Trekker to og tar den tyngste, så de små blir sjeldnere etter hvert.
    const [a, b] = [0, 1].map(() => free[Math.floor(random() * free.length)]);
    const kind = wave > 5 && FOES[b].cost > FOES[a].cost ? b : a;
    kinds.push(kind);
    left -= FOES[kind].cost;
  }
  // Blandes, så ulike angrep kommer sammen: den som kommer, er helst ulik de to foran.
  const mixed = [];
  while (kinds.length) {
    const last = mixed.slice(-2);
    const other = kinds.map((k, i) => i).filter((i) => !last.includes(kinds[i]));
    const from = other.length ? other : [...kinds.keys()];
    mixed.push(...kinds.splice(from[Math.floor(random() * from.length)], 1));
  }
  if (boss && !(chief in HUGE)) mixed.push(chief);
  // Han tar plassen til så mange andre at bølgen ikke blir hardere.
  if (bearer && !boss && !mixed.includes('skjold')) {
    for (let room = 0; room < FOES.skjold.cost - 0.5 && mixed.length > 1;) room += FOES[mixed.pop()].cost;
    mixed.push('skjold');
  }
  return mixed;
}

export function prizeAfter(wave, lives, random = Math.random, bow = true) {
  const prize = PRIZES[wave - 1] ?? (wave % 2 ? 'liv' : 'evne');
  // Buen med sprengpiler er sjelden, og kommer aldri i stedet for en del til sverdet.
  if (bow && wave >= BOW[0] && ['liv', 'evne'].includes(prize) && random() < BOW[1]) return 'bue';
  return prize === 'liv' && lives >= FULL ? 'evne' : prize;
}

// Rekorden ligger bare i nettleseren her, og sendes ikke noe sted.
function readRecord() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SAVED)); } catch { /* ingen rekord ennå */ }
  return Object.fromEntries(['wave', 'time', 'felled'].map((k) => [k, Number.isFinite(saved?.[k]) ? saved[k] : 0]));
}

function saveRecord(record) {
  try { localStorage.setItem(SAVED, JSON.stringify(record)); } catch { /* da huskes den bare til siden lukkes */ }
}

// Arenaen uten gangene. name og key er modusen som skal bruke den, og chapter lager kapittelet.
export async function arenaMap(name, key, chapter) {
  const bane = Bane.from(await sameJson(new URL('./rom/arena.json', import.meta.url)));
  const inside = (y) => y >= INSIDE[0] && y <= INSIDE[1];
  Object.assign(bane, { name, key, chapter, later: true }); // later: resten av figurene hentes mens du spiller
  bane.floor.forEach((_, i) => { if (!inside(Math.floor(i / 32))) bane.floor[i] = 0; });
  bane.things = bane.things.filter((t) => inside(t.y) && !['liv', 'portal', 'start'].includes(t.type));
  bane.things.push({ type: 'start', ...START, turn: 0 }, { type: 'portal', ...GATE, colour: 'bla', turn: 0, to: 'martins-kart', locked: true });
  bane.settings.danger = 0;
  const { furnishArena, ruin } = await import('./arena.js');
  furnishArena(bane);
  ruin(bane);
  return bane;
}

export const map = () => arenaMap('Gladiator', 'gladiator', (quest) => new Gladiator(quest));

// Tavla henger på tribunen, der skjermen i historien ellers er: åtte ganger fire meter, og rammen er like grov som tavla er stor.
export function standBoard({ game, group }) {
  const { illusion } = game.world.arena;
  illusion.mend();
  const board = style.mounted([2.6, 1.3], [1024, 512]);
  board.root.scale.setScalar(8 / 2.6);
  board.root.position.copy(illusion.spot).y += 2.5;
  board.root.rotation.y = illusion.turn;
  group.add(board.root);
  return board;
}

// Tre ruter ved siden av hverandre på tavla, hver med et navn over et stort tall: [navn, verdi, farge].
function cards(pen, y, high, all) {
  all.forEach(([name, value, tone = style.ICE], i) => {
    const x = 184 + i * 328;
    style.panel(pen, x - 152, y, 304, high, { tone });
    style.write(pen, name, x, y + high * 0.22, 38, tone, { align: 'center', room: 270 });
    style.write(pen, String(value), x, y + high * 0.64, high * 0.52, style.PALE, { align: 'center', weight: 900, room: 270 });
  });
}

// Portalen er stengt under kampen. Monstre holder seg ellers unna portaler, og da kunne man stått trygt i den.
export function shutGate(game) {
  game.relock(new Set());
  for (const m of game.monsters) m.hunter.free[cellIndex(GATE.x, GATE.y)] = 1;
}

// Den åpner seg først når du er et stykke unna. Står du i den når bølgen er slutt, ble du ellers sendt ut av spillet. Svarer ja når den er åpen.
export function openGate(game) {
  if (Math.hypot((GATE.x + 0.5) * CELL - game.head.x, (GATE.y + 0.5) * CELL - game.head.z) < CLEAR) return false;
  game.unlock();
  return true;
}

export class Gladiator {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane });
    this.hello = 'Pull out the sword.';
    this.record = readRecord();
    openList('gladiator');
    // Det du hadde med deg fra resten av spillet, får du tilbake når du går herfra. Her begynner alle likt.
    setAside(quest);
    this.board = standBoard(quest);
    this.race = new Race(game, game.world.group, 'gladiator', { value: (r) => r.felled ?? 0 });
    const water = bane.things.find((t) => t.type === 'sverd');
    this.spot = new THREE.Vector3((water.x + 0.5) * CELL, 0.6, (water.y + 0.5) * CELL + 3.4); // her dukker premiene opp
    this.kinds = new Set(FIRSTS);
    this.bodies = new Set(); // og kroppene bossene trenger
    this.giants = {};    // de som er for store til å være vanlige monstre
    this.waiting = [];   // slag som er hentet, men ikke satt inn ennå
    this.fetch();
    this.team = new Team(this);
    this.meal = new Meal(game, this.team);
    this.net = new FightNet(this);
    this.tide = new Tide();
    // Lysbåndet rundt sanden, den som sendte monsteret, og publikum som husker deg.
    this.band = new LightBand(quest.group, game.world.arena.shape);
    this.entrance = new Entrance(this, this.band);
    this.favour = new Favour(this);
    this.begin();
  }

  // Henter resten av fiendene, ett slag om gangen. Kommer et av dem ikke fram, klarer vi oss uten.
  async fetch() {
    for (const kind of [...LATER, ...BODIES]) {
      const learn = await this.game.recruit(kind).catch((error) => console.warn(kind, error));
      if (this.gone) return;
      if (learn) this.waiting.push([kind, learn]);
    }
    for (const [name, Kind] of Object.entries(HUGE)) {
      const one = await Kind.make(this.game).catch((error) => console.warn(name, error));
      if (this.gone) { one?.dispose(); return; }
      if (one) this.waiting.push([name, () => { this.giants[name] = one; }]);
    }
  }

  // Alt er som første gang: sverdet står i vannet, og portalen hjem er åpen.
  begin() {
    const { game, quest } = this;
    try { this.met = localStorage.getItem(MET) ?? undefined; } catch { /* da er det sjømonsteret som kommer først */ }
    Object.assign(this, { state: 'sverd', wave: 0, time: 0, felled: 0, wait: 0, before: 0, improved: false, bowed: false });
    this.bane.settings.danger = 0;
    this.favour.keep();
    this.favour.begin();
    this.entrance.reset();
    this.dropPrize();
    this.dropShield();
    this.meal.reset();
    this.huge?.clear();
    game.clearFoes();
    this.net.empty();
    game.loseSkills();
    game.resetSword({ owned: false, power: 0 });
    this.tide.set(0);
    this.net.start(livesIn('gladiator', (usual) => livesOf(usual) + (this.game.inVR ? 0 : MORE_LIVES)));
    this.team.begin();
    game.unlock();
  }

  leave() {
    this.gone = true;
    this.net.dispose();
    for (const o of Object.values(this.giants)) o.dispose();
    this.team.dispose();
    this.race.dispose();
    this.score();
    this.list();
    giveBack(this.quest);
    this.board.map.dispose();
    this.favour.keep();
    this.entrance.dispose();
    this.band.dispose();
  }

  titleOf(kind) { return KINDS[kind]?.title ?? HUGE[kind]?.title; }

  // Våpnene sier fra om hvert slag som satt, se monstre/kampspill.js.
  styled(move, bold) {
    this.favour.struck(move, bold);
    this.unseen = (this.unseen ?? 0) + 1; // de svarer aldri på hvert slag, men det går høyst to uten
    if (bold < 1 && this.unseen < 3 && Math.random() > 0.35) return;
    this.unseen = 0;
    this.game.world.arena.react(bold >= 1.5 ? 'stor' : 'hei');
  }

  // Vennene over nett. Alene er det ingen, og da er alt som før.
  get others() { return this.net.company ? this.net.pals.length : 0; }

  // Hvor fort den neste kommer opp av sanden, se muster i jaktspill.js.
  get hardy() { return 1 + TEAM.gladiator.tough * this.others; }

  get soon() { return TEAM.gladiator.soon ** this.others; }

  // Så mange som er igjen, med kjempen.
  get foes() { return this.game.foes + (this.huge?.alive ? 1 : 0); }

  // Vennen som ikke er klar ennå, når du er det.
  get waitsFor() { return ['sverd', 'premie'].includes(this.state) && this.net.company && this.ready ? this.net.pals.find((p) => !p.ready)?.name : null; }

  // To korte linjer til klokka på håndleddet.
  get lines() {
    if (this.waitsFor) return ['Wait for', this.waitsFor];
    return {
      sverd: ['Pull out', 'the sword'], pause: ['Get ready for', `Wave ${this.wave + 1}`], premie: ['Take', 'the prize'],
      slag: [`Wave ${this.wave} / ${this.foes} left`, clock(this.time)],
    }[this.state];
  }

  // Hvor mye trommene tar i: mer utover i kampen og når de er mange. Er det bare én igjen, blir det spent.
  get war() {
    if (this.state !== 'slag') return 0;
    if (this.entrance.now?.slam && !this.entrance.now.cheered) return 0; // stille før sjefen
    if (this.chief || this.wave > 8) return 3;
    if (this.foes === 1 && this.before !== undefined && this.wave > 1) return 'siste';
    return Math.min(3, (this.wave > 2 ? 2 : 1) + (this.foes > 5 ? 1 : 0));
  }

  get mood() {
    const hunted = this.state === 'slag' && this.game.hunters.some((h) => h.state === 'jager');
    return { tension: this.state === 'slag' ? Math.min(1, 0.5 + 0.05 * this.wave) : 0.2, hunted, heat: Math.min(1, (this.wave - 1) / 9), war: this.war };
  }

  update(delta) {
    const { game } = this;
    this.wait -= delta;
    const { state } = this;
    this.race.race(delta, ['slag', 'pause', 'premie'].includes(state) && !game.scare, this.felled, { team: this.net.company });
    this.team.apart(this.net.company);
    this.team.update(delta);
    this.meal.update(delta, state === 'slag');
    this.huge?.update(delta);
    this.favour.update(delta);
    this.entrance.update(delta);
    this.lights(delta);
    if (this.shut && state !== 'slag') this.shut = !openGate(game);
    if (this.net.company) this.together(delta);
    if (this.state === 'slag') this.disarm();
    // Nye slag settes inn når ingen angriper, ett for hvert bilde.
    if (state !== 'slag' && this.waiting.length) this.learnNow(this.waiting[0][0]);
    if (this.net.follows) { this.draw(); return; }
    if (state === 'sverd' && this.all(delta)) this.rest(FIRST);
    else if (state === 'pause' && this.wait <= 0) this.send();
    else if (state === 'slag') {
      this.time += delta;
      this.wearDown();
      const { foes } = this;
      this.felled += Math.max(0, this.before - foes);
      this.before = foes;
      if (!foes) this.beaten();
    } else if (state === 'premie') {
      if (this.all(delta)) this.rest(REST);
      else if (this.wait <= 0 && !this.prize.taken) {
        this.wait = NUDGE;
        game.say('Take the prize\nto start the next wave.', 4);
      }
    }
    this.draw();
  }

  // Figuren settes inn nå, for den trengs.
  learnNow(kind) {
    const i = this.waiting.findIndex(([k]) => k === kind);
    if (i < 0) return;
    const [[, learn]] = this.waiting.splice(i, 1);
    learn();
    this.bodies.add(kind);
    if (kind in FOES) this.kinds.add(kind);
    if (kind === 'kriger') this.kinds.add('skjold'); // samme figur, med skjold
    if (SHOOTS[kind] && !OFF.has(SHOOTS[kind])) this.kinds.add(SHOOTS[kind]); // samme figur, men den skyter
  }

  // --- Med venner over nett, se kampnett.js. Lederen slipper løs bølgene, og her skjer det samme. ---

  // Har du det du trenger før neste bølge?
  get ready() { return this.state === 'premie' ? Boolean(this.prize?.taken) : this.state !== 'slag' && this.game.sword.owned; }

  // Er alle klare? Når den første er det, får de andre litt tid. Det gjelder også den som leder.
  all(delta) {
    const { net, ready } = this;
    if (!net.company) return ready;
    if (ready || net.pals.some((p) => p.ready)) this.waited = (this.waited ?? 0) + delta;
    return (ready && net.allReady) || this.waited > PATIENCE;
  }

  together(delta) {
    const { game } = this;
    // De to største er for store til å være de samme hos alle. De venter til du er alene.
    if (this.huge) { this.huge.clear(); this.huge = null; }
    if (this.net.follows && this.state === 'slag') this.time += delta;
    if (game.sword.owned && !this.pulled) game.sword.power = Math.max(game.sword.power, this.strong ?? 0); // kom du midt i, er sverdet ditt like sterkt
    this.pulled = game.sword.owned;
  }

  get standing() { return { s: this.state, w: this.wave, k: this.chief?.kind ?? null, b: this.chief?.blows ?? 0, t: Math.round(this.time * 10) / 10, n: this.felled, v: Math.round(this.wait * 10) / 10, p: this.game.sword.power, h: this.tide.level, c: Math.round(this.favour.heat) }; }

  // Det lederen sier.
  stands(d) {
    const wave = number(d.w, 0, 999);
    this.strong = number(d.p, 0, 9);
    this.tide.set(d.h);
    if (d.c !== undefined) this.favour.heard = number(d.c, 0, 100);
    Object.assign(this, { time: number(d.t, 0, 1e5), felled: number(d.n, 0, 1e5) });
    if (d.s === 'slag' && (this.state !== 'slag' || this.wave !== wave)) {
      this.wave = wave;
      this.open(Object.hasOwn(KINDS, d.k ?? '') ? { kind: d.k, blows: number(d.b, 1, 200) } : null);
    } else if (d.s === 'premie' && this.state !== 'premie') { this.wave = wave; this.beaten(); }
    else if (d.s === 'pause' && this.state !== 'pause') { this.wave = wave; if (this.state === 'slag') this.beaten(); this.rest(number(d.v, 0, 20)); }
    else if (d.s === 'sverd' && this.state !== 'sverd') this.begin();
  }

  // Bossen er lettere de første gangene, og tar du skade på den før du mister et liv, er den like skadet når den kommer igjen.
  wearDown() {
    for (const m of this.game.monsters) if (m.name === this.chief?.kind && m.away <= 0) { this.boss = m.health = Math.min(m.health, this.boss); m.whole = this.chief.blows; }
  }

  rest(seconds) {
    this.waited = 0;
    this.state = 'pause';
    this.wait = Math.max(seconds, this.booker?.waits ?? 0);
    this.cheer(4);
  }

  // Slipper løs neste bølge. Portalen er stengt til den er slått, så du ikke rygger inn i den.
  send() {
    const { game } = this;
    const { company } = this.net;
    const { others, tide } = this;
    this.wave++;
    if (!company) tide.set(0);
    const boss = this.wave % BOSS === 0;
    this.chief = boss ? this.booker?.chief(this.wave, company) ?? chiefOf(this.wave, company ? new Set([...this.bodies].filter((k) => !(k in HUGE))) : this.bodies, Math.random, this.met) : null;
    if (boss) this.chief = { ...this.chief, blows: this.chief.blows * (this.booker?.weight ?? 1) * rules().tough * (1 + TEAM.gladiator.boss * others) };
    if (this.wave === 2 * BOSS && this.chief.kind in HUGE) try { localStorage.setItem(MET, this.chief.kind); } catch { /* da kommer den samme først neste gang */ }
    const booked = this.booker?.picks() ?? null; // Produsenten kan ha valgt hvem som kommer
    const kinds = foesOf(this.wave, Math.random, booked ?? this.kinds, this.chief?.kind, (company ? TEAM.gladiator.foes * (others + 1) * tide.foes : MORE) * (this.booker?.weight ?? 1), this.shieldless && this.kinds.has('skjold'), Boolean(booked));
    this.open(this.chief);
    this.huge?.clear();
    this.huge = this.giants[this.chief?.kind] ?? null;
    const { huge } = this;
    game.wave(kinds.length, kinds, huge ? 2 : (CROWD[this.wave - 1] ?? CROWD.at(-1)) + TEAM.gladiator.room * Math.min(TEAM.extra, others));
    if (huge) { huge.rouse(this.chief.blows, MIDDLE); this.entrance.opens(this.chief, huge); }
    this.before = this.foes;
    this.had = this.quest.lives;
  }

  // Har sjefen en blaster du ikke har ennå? Da er det den du får av ham.
  get gunman() { return this.chief?.kind === GUNMAN && !this.game.blaster.owned; }

  // Han mister den idet han faller, og du kan ta den med en gang, også om det er flere igjen.
  disarm() {
    const { game } = this;
    if (this.prize || !this.gunman || !game.gunner.fall?.mine) return;
    this.prize = this.quest.addItem('blaster', this.spot);
    game.say(HINTS.blaster, 4);
  }

  // Bølgen begynner. chief er sjefen, hvis det er en.
  open(chief) {
    const { game } = this;
    const boss = this.wave % BOSS === 0 && Boolean(chief);
    Object.assign(this, { chief, state: 'slag', boss: chief?.blows ?? 0 });
    this.dropPrize();
    game.shieldAt = null;
    this.bane.settings.danger = dangerOf(this.wave);
    shutGate(game);
    // Sjefen har sin egen inngang, og musikken slår ikke til før han er der, se entre.js.
    if (!boss) { game.sound.mark('bolge'); game.sound.shine('jakt', 14); game.world.arena.cheer(3); }
    this.entrance.opens(chief);
    const pace = paceOf(this.wave);
    game.crowd.pace = onScreen({ ...pace, pause: pace.pause * TEAM.gladiator.pause ** this.others * this.tide.pause, ...(this.others && { miss: TEAM.gladiator.miss * this.tide.pause, wide: 1 }) }, game.inVR);
    game.gunner.goal = this.gunman ? this.spot.clone() : null; // der blasteren hans lander
    // Kommer noen med skilt, sier skiltet det.
    if (this.chief?.kind === GUNMAN) game.say('Hit his shots back\nwith the sword!', 5); else if (!boss && !this.entrance.sent) game.say(`Wave ${this.wave}`, 3);
  }

  beaten() {
    const { game, quest } = this;
    this.state = 'premie';
    if (!this.net.follows) this.tide.judge(this.had - quest.lives, this.others + 1);
    this.team.won();
    this.wait = NUDGE;
    this.waited = 0;
    this.cheer(7);
    game.sound.mark('seier');
    this.score();
    this.shut = true;
    const what = this.prize || this.gunman || (this.wave === BOSS && !game.blaster.owned) ? 'blaster' : prizeAfter(this.wave, quest.lives, Math.random, !this.bowed);
    this.bowed ||= what === 'bue';
    this.prize ??= quest.addItem(what, this.spot, what === 'evne' ? this.newSkill() : undefined);
    // Kommer figuren hans sent, venter skjoldet til en bølge der han er med.
    if (this.shieldless && (game.shieldAt || this.net.company) && (!this.shield || this.shield.taken)) this.shield = quest.addItem('skjold', game.shieldAt?.clone().setY(this.spot.y + 0.1) ?? this.spot.clone().add(new THREE.Vector3(1.5, 0.35, 0.4)));
    if (this.wave % ROCKET === 0) game.offerBazooka(this.spot.clone().add(new THREE.Vector3(-1.9, 0.1, 0.4)));
    if (this.shield && !this.shield.taken && what !== 'blaster') game.say('He dropped his\nshield. Take it!', 4);
    else if (!this.prize.taken && this.wave % ROCKET) game.say(HINTS[what], 4);
  }

  // Har bølgene gitt deg mindre av skjoldet enn de skal?
  get shieldless() { return this.game.kite.level < SHIELDS.filter((n) => n <= this.wave).length; }

  // En evne du ikke har ennå. Har du alle, blir de klare igjen med en gang.
  newSkill() {
    const { skills, bracelet } = this.game;
    const free = Object.keys(SKILLS).filter((id) => !skills.owned.has(id) && !bracelet.waiting.includes(id));
    return free[Math.floor(Math.random() * free.length)];
  }

  dropPrize() {
    const { quest, prize } = this;
    if (!prize) return;
    quest.group.remove(prize.mesh, prize.halo);
    quest.items = quest.items.filter((i) => i !== prize);
    this.prize = null;
  }

  dropShield() {
    const { quest, shield } = this;
    if (!shield) return;
    quest.group.remove(shield.mesh, shield.halo);
    quest.items = quest.items.filter((i) => i !== shield);
    this.shield = null;
  }

  // Et monster tok deg. Bølgen går videre til livene er slutt. Svarer ja når det var det siste.
  lose() {
    const { game, quest } = this;
    quest.lives--;
    game.sound.mark('tap');
    if (quest.lives > 0) {
      game.say(`${quest.lives} ${quest.lives > 1 ? 'lives' : 'life'} left`, 5);
      return false;
    }
    if (this.net.company) return false; // lederen avgjør når det er slutt for alle
    this.defeated();
    return true;
  }

  // Livene er brukt opp.
  defeated() {
    const { game } = this;
    const { wave, time, felled } = this;
    const better = this.score();
    this.last = { wave, time, felled, better, place: this.list() };
    this.begin();
    game.world.arena.react(better ? 'vunnet' : 'tapt');
    game.say(`${better ? 'New record!' : this.last.place ? `Number ${this.last.place} on the list!` : 'Game over.'} \nWave ${wave}, ${clock(time)}`, 9);
  }

  // Hele runden settes inn i topplista når den er slutt.
  list() { return enter('gladiator', { wave: this.wave, time: this.time, felled: this.felled }); }

  // Lagrer det som er bedre enn før. Svarer ja når noe er det.
  score() {
    if (!counts('gladiator')) return false; // du har stilt om på livene ved portalen
    const { record } = this;
    // Bølgen teller først. Tiden og fiendene teller bare når du kom like langt.
    const further = this.wave > record.wave;
    if (further || (this.wave === record.wave && this.felled > record.felled)) { for (const k of ['wave', 'time', 'felled']) record[k] = this[k]; saveRecord(record); }
    const better = Boolean(this.improved) || further; // det er bare en ny rekord når du kom lenger
    this.improved = better && this.wave > 0;
    return better;
  }

  cheer(seconds) {
    this.game.world.arena.react(seconds > 6 ? 'vunnet' : 'felt');
    this.game.world.arena.cheer(seconds);
  }

  // Det som står på lysbåndet. Den store tavla folder seg sammen mens du slåss, for da har du båndet rundt deg, og brillene får mindre å tegne.
  lights(delta) {
    const { game, quest, favour, entrance, band, state, booker } = this;
    const fighting = state === 'slag';
    const pals = this.net.company ? this.net.pals.map((p) => !p.fit) : this.team.bots.map((b) => b.floored);
    const sent = entrance.now && entrance.now.time < 3.4 ? { words: entrance.now.top, tone: style.SUN } : favour.news;
    band.show({
      lives: Math.max(0, quest.lives), team: pals, wave: this.wave + (fighting || state === 'premie' ? 0 : 1), left: fighting ? this.foes : null, heat: favour.heat, boo: favour.booing,
      words: sent?.words, tone: sent?.tone, pot: booker?.pot?.now ?? null, bet: booker?.bet ?? 0, gift: favour.ready,
    });
    band.update(delta);
    game.world.arena.fever = fighting ? favour.heat / 100 : 0.4;
    const { root } = this.board;
    this.folded = THREE.MathUtils.clamp((this.folded ?? 0) + (fighting ? delta : -delta) / 0.6, 0, 1);
    root.visible = this.folded < 1;
    root.scale.y = root.scale.x * Math.max(0.02, 1 - this.folded * this.folded * (3 - 2 * this.folded));
  }

  // Tavla på tribunen. Den tegnes bare på nytt når noe er annerledes.
  draw() {
    const { record, last, state } = this;
    const over = state === 'sverd' && last;
    const now = over ? last : this;
    const seen = [state, now.wave, Math.floor(now.time), now.felled, record.wave, Math.floor(record.time)].join();
    if (seen === this.seen) return;
    this.seen = seen;
    const { pen, map } = this.board;
    const best = record.wave ? `BEST: WAVE ${record.wave}, ${clock(record.time)}` : 'NO RECORD YET';
    style.backdrop(pen, 1024, 512);
    style.headline(pen, over ? (last.better ? 'NEW RECORD!' : 'GAME OVER') : 'GLADIATOR', 512, 76, 100, over && !last.better ? style.RED : style.SUN, { room: 950 });
    if (state === 'sverd' && !over) {
      style.write(pen, 'HOW MANY WAVES CAN YOU BEAT?', 512, 190, 48, style.PALE, { align: 'center', room: 950 });
      style.button(pen, 'PULL OUT THE SWORD', 132, 254, 760, 108, { mark: false });
    } else cards(pen, 146, 222, [['WAVE', now.wave || '-', style.SUN], ['TIME', clock(now.time)], ['BEATEN', now.felled]]);
    style.chip(pen, best, 512, 440, 46, record.wave ? style.SUN : style.ICE, { room: 950 });
    map.needsUpdate = true;
  }
}
