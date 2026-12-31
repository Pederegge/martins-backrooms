// Figurene du kan være: de snille og de onde. Hvem de er, hvor du møter dem, hva de kan, og hvor de kan spilles.
// Du velger i garderoben (garderobe.js), ved portalene og i rommet bak speilet. Alle tre bruker det som står her.
//
// En figur er låst til du har møtt den. Monstrene møter du når de jager deg eller når du slår dem, og vennene når du har funnet dem i historien.
// Apen din, med klærne og fargene, er den samme overalt. De andre figurene kan du bare være der det er en del av leken, se PLACES.
import { staff } from './familie.js';
import { onFresh } from './friskt.js';
import { note, noted } from './funn.js';
import { anyLocked, earn, earned, isOpen, waitsFor } from './laaser.js';
import { isNew, wasHome } from './lagret.js';
import { hasPlace, tell } from './oppgaver.js';
import { CELL, COLUMNS, SHOWN } from './samlebok-bilder.js';
import { MONSTERS } from './slagene.js';
import { TESTING } from './tester.js';
import { laughFile } from './venneprat.js';
import { KINDS } from '../monstre/monster.js';
import { BeastPowers, powerOf } from '../monstre/monsterevner.js';
import { APES, PALS, allowPal, apeFile, chooseApe, choosePal, chosenApe, chosenPal, homeApe } from '../monstre/valgt.js';

const STORE = `chimps.figur${TESTING ? '.test' : ''}`;
const EVERY = 0.4;                 // sekunder mellom hver gang det sjekkes hvem du har møtt og hvor du er
const NEAR = 10;                   // så nær må et monster være når det jager deg for at du har møtt det, i meter
const ROARS = 5;                   // sekunder mellom hvert rop

// Navnene på apene. Medspillerne har sine egne kropper og navn, se medspillere.js.
const NAMES = { blaa: 'ACE', r3: 'SUNNY', r4: 'MOSS', anime: 'ZIP', baby: 'BEAN', loeve: 'DUKE', natt: 'PIXEL', stjerne: 'NOVA', kiki: 'KIKI', bo: 'BO', pip: 'PIP' };

// Hvor du finner dem som er låst.
const FOUND = { kiki: 'Story: finish it', bo: 'Story: reach the arena', pip: 'Story: get off the island' };
const THERE = {
  vanlig: 'The yellow halls', liten: 'Gladiator', stor: 'The yellow halls', sag: 'The yellow halls', kriger: 'The arena', skjold: 'The arena', kryper: 'The spaceship', hornet: 'The spaceship',
  spytter: 'Gladiator', kjempe: 'Gladiator', mutant: 'Gladiator', sagmann: 'Gladiator, wave 6', vakt: 'The island', titan: 'The ruined city', bamsejeger: 'The crooked houses',
};
const STARTERS = ['vanlig', 'liten', 'stor']; // disse er åpne fra begynnelsen, så Be the monster kan spilles med en gang

// Hva kroppen kan. speed er farten, jump farten oppover i et hopp, hit hvor hardt den slår, og 1 er som deg selv. Forskjellene er små, så topplistene er like for alle.
const PLAIN = { speed: 1, jump: 1, hit: 1 };
const FAST = { speed: 1.12 };
const SPRINGY = { jump: 1.2 };
const STRONG = { speed: 0.96, hit: 1.25 };
const BODIES = {
  kiki: SPRINGY, bo: STRONG, pip: FAST,
  liten: FAST, kryper: FAST, sagmann: FAST, bukkboss: FAST, sag: FAST, edderkoppboss: SPRINGY, flaggermusboss: SPRINGY, vakt: SPRINGY, mutant: SPRINGY, bamsejeger: SPRINGY,
  stor: STRONG, kriger: STRONG, skjold: STRONG, hornet: STRONG, kjempe: STRONG, golemboss: STRONG, krabbeboss: STRONG, titan: STRONG, sagboss: STRONG, skjoldboss: STRONG, mutantboss: STRONG, kjempeboss: STRONG, bamseboss: STRONG,
};
export const bodyOf = (id) => ({ ...PLAIN, ...BODIES[id] });
// Det samme med ord. For monstrene er det evnen.
export const giftOf = (id) => powerOf(id)?.name ?? ({ [FAST.speed]: 'FAST' })[bodyOf(id).speed] ?? (bodyOf(id).jump > 1 ? 'JUMPS HIGH' : bodyOf(id).hit > 1 ? 'HITS HARD' : '');

export const FIGURES = [
  ...[...APES, ...PALS].map((id) => ({ id, name: NAMES[id], side: 'good', pal: PALS.includes(id) })),
  ...MONSTERS.map(([id, name]) => ({ id, name, side: 'bad' })),
];
export const figureOf = (id) => FIGURES.find((f) => f.id === id);

// Stedene der du kan være noen andre enn apen din. bad er monstrene som er med, og uten den er alle med.
// I Gun Ape PvP er det et lite knippe, så det er lett å se hvem som er hvem. Be the monster har sin egen tavle, og i garderoben kan du prøve dem.
const PLACES = {
  duell: { bad: ['sagmann', 'mutant', 'stor', 'kriger', 'kryper', 'hornet', 'golemboss', 'bamseboss'] },
  sandbox: {},
};
const canBe = (id, key) => {
  const place = PLACES[key];
  const f = figureOf(id);
  return Boolean(place && f) && (f.side === 'good' ? f.pal || id === homeApe() : !place.bad || place.bad.includes(id));
};

// Admin er figuren sin overalt: i lobbyen, jungelen, historien og modusene, til bryteren bak speilet slås av. Her står det hvilke moduser som viser alle figurene i portalen.
// I Be a statue er du av stein. I Gun Ape PvP er figuren bare utseende: alle er like store, like raske og tåler det samme, og ingen har evner.
const GAMES = ['monsteret', 'duell', 'gladiator', 'overlev', 'kokos', 'uendelig', 'bossjakt', 'sandbox'];
const FOREIGN = ['monsteret', 'ting']; // her bestemmer modusen selv hva du er når du ikke er en ape
const BUSY = ['jungel', 'krone', 'overlev']; // her er A opptatt med noe annet, så evnen er på trykk på venstre stikke, eller B på skjerm
const TELLS = 14;                  // så lenge har du vært der før du får vite det

// --- Hvem du har møtt ---

export function met(id) {
  if (TESTING && !anyLocked()) return true; // på testdager er alt åpent
  const { side, pal } = figureOf(id) ?? {};
  if (side === 'bad') return STARTERS.includes(id) || noted(`mott-${id}`) || noted(`monster-${id}`);
  if (!pal) return Boolean(side);
  return wasHome() || noted(`venn-${NAMES[id][0]}${NAMES[id].slice(1).toLowerCase()}`) || (id === 'pip' && hasPlace('kopiene')) || (id === 'bo' && hasPlace('arena'));
}
// Har du sett den på ordentlig? De tre som er åpne fra begynnelsen, kan spilles i Be the monster, men i garderoben er de også hemmelige til du har møtt dem.
// Har du spilt ferdig historien, kjenner du dem.
export const faced = (id) => met(id) && (!STARTERS.includes(id) || (TESTING && !anyLocked()) || wasHome() || noted(`mott-${id}`) || noted(`monster-${id}`));
export const isFree = (id) => staff() || met(id); // med bryteren bak speilet på er alle åpne
export const hintOf = (id) => FOUND[id] ?? (waitsFor(THERE[id] ?? 'Boss rush') || `Meet it: ${THERE[id] ?? 'Boss rush'}`);

// Garderoben åpnes når du har møtt så mange som ikke var der fra begynnelsen. Se laaser.js og garderobeport.js.
export const MEETS = 3;
export const metList = () => FIGURES.filter((f) => (f.side === 'bad' ? !STARTERS.includes(f.id) : f.pal) && met(f.id)).map((f) => f.id);

const news = []; // de du har møtt siden sist det ble sagt

export function meet(id) {
  if (!figureOf(id) || faced(id)) return;
  note(`mott-${id}`);
  if (!STARTERS.includes(id) || isOpen('garderobe')) news.push(id); // de tre første teller ikke med når garderoben skal åpnes
  changed();
}

// --- Hvem du er ---

let mine = null; // { bad: du er et monster nå, beast: monsteret du valgte sist }
function read() {
  if (mine) return mine;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* da er du deg selv */ }
  const beast = figureOf(s?.beast)?.side === 'bad' ? s.beast : null;
  mine = { bad: Boolean(beast && s.bad), beast };
  return mine;
}

function keep() { try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da gjelder valget bare til du lukker spillet */ } }

const listeners = new Set();
// f kalles når noe er valgt eller låst opp, og når bildene er kommet. Svarer med det som melder den av igjen.
export function onChange(f) { listeners.add(f); return () => listeners.delete(f); }
export function changed() { for (const f of listeners) f(); }
onFresh(() => { mine = null; changed(); });

export const chosen = () => (read().bad ? mine.beast : chosenPal() ?? homeApe());
// Monsteret du valgte sist, også når du er en ape nå. Be the monster begynner med det.
export const chosenBeast = () => read().beast;

// Monstrene du kan begynne Be the monster med.
export const beasts = () => FIGURES.filter((f) => f.side === 'bad' && met(f.id));

// Monsteret du vil begynne med neste gang, uten at du blir det nå.
export function wishFor(id) {
  if (figureOf(id)?.side !== 'bad' || read().beast === id) return;
  mine.beast = id;
  keep();
}

// Svarer nei når figuren er låst.
export function choose(game, id) {
  const f = figureOf(id);
  if (!f || !isFree(id)) return false;
  read();
  if (f.side === 'bad') Object.assign(mine, { bad: true, beast: id });
  else {
    mine.bad = false;
    choosePal(f.pal ? id : null);
    if (!f.pal) chooseApe(id);
  }
  keep();
  game.cast?.refresh(true);
  changed();
  return true;
}

// Figurene som kan spilles i en modus, slik portalene viser dem.
export function choicesFor(key) {
  const list = staff() && GAMES.includes(key) && key !== 'monsteret' ? FIGURES : FIGURES.filter((f) => canBe(f.id, key));
  return list.map((f) => ({ id: f.id, name: f.name, side: f.side, open: isFree(f.id), hint: hintOf(f.id), gift: key === 'duell' ? '' : giftOf(f.id) }));
}


// --- Bildene ---

const pictures = {};
function picture(path) {
  return pictures[path] ??= Object.assign(new Image(), { onload: changed, src: new URL(path, import.meta.url).href });
}
let scrap = null;

// Tegner figuren på et lerret. De låste er bare en skygge. Svarer nei når bildet ikke er kommet ennå, og da kalles onChange når det er det.
export function paint(pen, id, x, y, size, { open = isFree(id) } = {}) {
  const f = figureOf(id);
  if (!f) return false;
  const i = f.side === 'bad' ? SHOWN.indexOf(`monster-${id}`) : (f.pal ? PALS : APES).indexOf(id);
  const [image, cell, across] = f.side === 'bad' ? [picture('./bilder/bokbilder-21.webp'), CELL, COLUMNS] : f.pal ? [picture('../monstre/figurer/venneaper-2.webp'), 256, 3] : [picture('../monstre/figurer/aper-2.webp'), 256, 4];
  if (i < 0 || !image.complete || !image.naturalWidth) return false;
  const from = [(i % across) * cell, Math.floor(i / across) * cell, cell, cell];
  if (open) { pen.drawImage(image, ...from, x, y, size, size); return true; }
  scrap ??= Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const ink = scrap.getContext('2d');
  ink.globalCompositeOperation = 'copy';
  ink.drawImage(image, ...from, 0, 0, 256, 256);
  ink.globalCompositeOperation = 'source-atop';
  ink.fillStyle = f.side === 'bad' ? '#3a2620' : 'rgba(9, 22, 18, .8)';
  ink.fillRect(0, 0, 256, 256);
  pen.drawImage(scrap, x, y, size, size);
  return true;
}

// --- I spillet ---

// Gir deg kroppen du har valgt der du kan ha den, og følger med på hvem du møter. Spillet har én av denne, og den kalles i hvert bilde.
export class Cast {
  constructor(game) { Object.assign(this, { game, wait: 0, bane: null, wore: null, on: false, hush: 0, powers: new BeastPowers(game) }); }

  // Hva du kan være her: { good, bad }.
  get here() {
    const { game: { bane, quest } } = this;
    const none = { good: false, bad: false };
    if (!bane || !quest || quest.single || quest.opening || quest.finale) return none;
    const { key } = bane;
    if (staff()) return { good: true, bad: !FOREIGN.includes(key) };
    // Rommet bak speilet har de samme tavlene, så der kan man også prøve dem når bryteren er av.
    if (quest.lobby) { const at = Boolean(quest.lobby.wardrobe?.inside) || quest.lobby.where() === 'bak'; return { good: at, bad: at }; }
    return { good: Boolean(PLACES[key]), bad: canBe(read().beast, key) };
  }

  // Før kroppen din hentes på et nytt kart, så den riktige hentes med en gang. target er stedet du er på vei til.
  before(key, target) { allowPal(staff() ? key !== 'martins-kart' || (!target?.film && !isNew()) : Boolean(PLACES[key])); }

  // Hva kroppen din kan akkurat nå.
  get body() {
    if (this.game.bane?.key === 'duell') return PLAIN;
    if (this.on) return bodyOf(read().beast);
    return this.at?.good ? bodyOf(chosenApe()) : PLAIN;
  }

  refresh(now = false) {
    if (now) this.wait = 0;
    const { game } = this;
    const at = this.at = this.here;
    const beast = at.bad && read().bad ? mine.beast : null;
    // En modus kan ha kledd deg om selv, så det er det du har på nå, som teller.
    if (this.bane !== game.bane) { this.bane = game.bane; this.wore = null; }
    if (beast ? game.dressing !== beast : this.wore) {
      this.wore = beast;
      game.dress(beast).catch((error) => { console.warn(beast, error); this.wore = null; });
    }
    // Kom du ut av garderoben som en annen, er du deg selv igjen.
    const tried = Boolean(game.quest?.lobby) && at.good && Boolean(beast || chosenPal());
    if (this.tried && !tried && !this.warned && game.quest?.lobby && chosen() !== homeApe()) { this.warned = true; tell(`${figureOf(chosen()).name} waits\nin the wardrobe.`); }
    this.tried = tried;
    if (this.on && !beast) this.powers.stop();
    this.on = Boolean(beast);
    allowPal(at.good);
    const path = apeFile();
    if (game.apePath !== path && this.fetching !== path) {
      this.fetching = path;
      game.changeApe().catch((error) => console.warn(path, error)).finally(() => { this.fetching = null; });
    }
  }

  update(delta) {
    this.hush = Math.max(0, this.hush - delta);
    this.powers.update(delta);
    this.teach(delta);
    this.wait -= delta;
    if (this.wait > 0 || !this.game.me || this.game.travelling) return;
    this.wait = EVERY;
    this.refresh();
    if (!this.game.trip && !this.game.scare) this.watch();
  }

  // Hvem er her? I Be the monster er det medspillerne som er monstre, og de teller ikke.
  watch() {
    const { game } = this;
    const { quest, bane, head } = game;
    const { chapter } = quest;
    if (bane.key !== 'monsteret') {
      for (const m of game.monsters) {
        const far = Math.hypot(m.hunter.x - head.x, m.hunter.z - head.z);
        if (m.root.visible && m.hunter.state === 'jager' && m.away <= 0 && far < NEAR) meet(Object.keys(KINDS).find((k) => KINDS[k] === m.kind));
      }
      if (chapter?.titan?.state === 'jager' || (chapter?.huge?.alive && chapter.huge === chapter.giants?.titan)) meet('titan');
      if (chapter?.guards?.some((g) => Math.hypot(g.x - head.x, g.z - head.z) < 7)) meet('vakt');
    }
    if (game.feeling?.hunted) return;
    const shut = !isOpen('garderobe');
    const count = earned('garderobe') ? MEETS : metList().length;
    if (count >= MEETS) { if (earn('garderobe')) news.length = 0; }
    if (!news.length) return;
    if (shut) tell(`You met ${figureOf(news[0]).name}!\nWardrobe: ${count} of ${MEETS}`);
    else tell(news.length > 1 ? `${news.length} new monsters\nin the wardrobe!` : `New in the wardrobe!\n${figureOf(news[0]).name}`);
    news.length = 0;
  }

  get beast() { return read().beast; }

  // Den andre evnen, på trykk på høyre stikke, eller Z på skjerm. Svarer om du er et monster.
  second() {
    if (this.game.bane?.key === 'duell') return false; // i Gun Ape lader høyre stikke våpenet for alle
    if (this.on) this.powers.use(read().beast, 1);
    return this.on;
  }

  // Evnen på venstre stikke, der A er opptatt. Svarer om du er et monster.
  roar() {
    if (this.on) { this.told = true; this.act(); }
    return this.on;
  }

  // Sier hvor evnen er, én gang.
  teach(delta) {
    const { game } = this;
    if (this.told || !this.on || !BUSY.includes(game.bane.key) || game.trip || game.scare) { this.there = 0; return; }
    this.there = (this.there ?? 0) + delta;
    if (this.there < TELLS || game.feeling?.hunted) return;
    this.told = true;
    tell(`${game.inVR ? 'Press the left stick' : 'Press B'}:\n${powerOf(read().beast)?.name ?? 'your power'}!`);
  }

  // Knappen for evner når du ikke har noen selv: monsteret bruker sin, og apen roper.
  act() {
    const { game } = this;
    if (this.on) { this.powers.use(read().beast); return; }
    if (this.hush > 0 || !game.sound) return;
    this.hush = ROARS;
    const id = chosenApe();
    game.sound.once(PALS.includes(id) ? laughFile(id) : 'sjimp-glad');
    game.shudder?.(0.35, 120);
  }
}
