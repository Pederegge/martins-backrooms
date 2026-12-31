// Poengene, og oppgavene som gir dem. Butikken i butikk.js er der de brukes, og varene står i varer.js.
// Man får poeng for hver runde i en modus, for hver fiende, for steder og ting man finner, og for oppgavene på tavla. Hva alt er verdt, og oppgavene, står i satser.js.
// Det samme går til topplista i samlet.js. Der blir det stående, og her blir det brukt opp. Tre oppgaver er framme samtidig, én fra hver liste under.
// Ingenting haster: oppgavene står til de er gjort, og kan byttes. Alt ligger bare i nettleseren, og alle som deler brillene, deler poengene.
import { KINDS as BEASTS } from '../monstre/monster.js';
import { BUILDING } from './bygging.js';
import { note, noted, onNoted } from './funn.js';
import { onFresh } from './friskt.js';
import { happened } from './hendt.js';
import { isOpen } from './laaser.js';
import { PLACES as NAMES, wasHome } from './lagret.js';
import { ORDER } from './lett.js';
import { isMode } from './moduser.js';
import { LEVELS, levelOf } from './nivaaer.js';
import { foundAll, leftNow } from './nuggets.js';
import { METALS, judge, tierOf } from './pokaler.js';
import * as sums from './samlet.js';
import { earnedLevel } from './nivaa.js';
import { EFFORT, EXTRAS, LISTS, MACHINE, dayOf, scoreOf, worth } from './satser.js';
import { isSecret } from './skjult.js';
import { uses } from './stil.js';
import { GOODS, MEDALS, PETSTUFF, SLOTS, STORY, goodOf, partsIn } from './varer.js';
import { TESTING } from './tester.js';

const STORE = `chimps.poeng${TESTING ? '.test' : ''}`;
const GIFT = 20;          // det du har når du begynner. Det holder til den billigste tingen
const PLACES = 8;         // steder i historien man kan komme til, se PLACES i lagret.js
const SAVES = 6;          // sekunder mellom hver gang det du klatrer, skrives ned
const BOOKED = /^(monster|dyr|del|skatt|minne|venn|utstyr|evne|merke|sted)-(.+)/; // det i samleboka som gir poeng når det er nytt
const LATELY = 2;         // en runde i en annen modus enn de så mange siste gir litt ekstra
const CREEP = 0.4;        // saktere enn dette er bare at hodet rører på seg, i meter i sekundet

export const KINDS = Object.keys(LISTS);

const number = (n) => (Number.isFinite(n) && n > 0 ? n : 0);
const words = (list) => (Array.isArray(list) ? list.filter((w) => typeof w === 'string') : []);

const legOf = (l) => ({ map: typeof l?.map === 'string' ? l.map : null, points: number(l?.points), nuggets: number(l?.nuggets), done: number(l?.done), time: number(l?.time), had: Number.isFinite(l?.had) ? l.had : null });

let mine = null;
let onLeg = false;        // er du på en bane i historien, eller i en av de hemmelige verdenene derfra?
let version = 0;          // går opp hver gang noe er endret, så tavlene vet når de må tegnes på nytt
let dirty = false;
const news = [];          // det du skal få høre når det passer

function read() {
  if (mine) return mine;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* da begynner man på nytt */ }
  const owned = words(s?.owned).filter(goodOf);
  for (const g of GOODS) if (g.slot === 'mark' && !owned.includes(g.id) && uses(g.mark)) { owned.push(g.id); dirty = true; }
  mine = {
    points: s ? Math.floor(number(s.points)) : GIFT,
    owned,
    worn: Object.fromEntries(SLOTS.map((slot) => [slot, goodOf(s?.worn?.[slot])?.slot === slot && has(owned, s.worn[slot]) ? s.worn[slot] : null])),
    how: s?.how && typeof s.how === 'object' ? s.how : {}, // hvordan du fikk det
    done: words(s?.done),
    now: Object.fromEntries(KINDS.map((k) => [k, LISTS[k].some((t) => t.id === s?.now?.[k]?.id) ? { id: s.now[k].id, count: number(s.now[k].count) } : null])),
    later: words(s?.later),       // de du har byttet bort. De kommer igjen til slutt
    places: words(s?.places),
    nuggets: number(s?.nuggets),  // så mange nuggets det er gitt poeng for
    trip: words(s?.trip),         // steder i historien siden sist du kom hjem
    leg: legOf(s?.leg),           // det du har tjent på banen du er på i historien
    bananas: Number.isInteger(s?.bananas) ? s.bananas : null, // gullbananer som er igjen å finne
    lately: words(s?.lately),     // modusene du spilte sist, den siste først
    finds: true,                  // tingene i banene må finnes. Uten dette er lagringen fra før det
    goal: goodOf(s?.goal)?.price && !has(owned, s.goal) ? s.goal : null, // det du har valgt å spare til i butikken
    played: { day: number(s?.played?.day), done: words(s?.played?.done), machine: number(s?.played?.machine) }, // det du har lekt med i dag, se play()
  };
  // Medaljene for pokalene du hadde før de kunne tas på.
  for (const { id, cups } of MEDALS) if (!owned.includes(id) && cups.some((key) => noted(`pokal-${key}`))) { owned.push(id); mine.how[id] = 'pokal'; if (s?.worn?.medal === id) mine.worn.medal = id; dirty = true; }
  // Det samme gjelder tingene fra banene i historien du har klart.
  const old = earnedThere(wasHome(), !s?.finds);
  if (old.length) news.push({ big: true, text: old.length > 1 ? `${old.length} story prizes\nin the shop!` : `Story prize!\n${old[0].name}` });
  const extra = foundAll() - mine.nuggets;
  if (extra > 0) { mine.points += extra * EXTRAS.nugget; mine.nuggets = foundAll(); dirty = true; }
  sums.seed(s ? mine.points + owned.reduce((n, id) => n + (goodOf(id).price ?? goodOf(id).was ?? 0), 0) - GIFT : 0);
  for (const kind of KINDS) if (!mine.now[kind] || (!BUILDING && ['sanket', 'bygd'].includes(LISTS[kind].find((t) => t.id === mine.now[kind].id).on))) next(kind);
  return mine;
}

// Tingene fra banene du er kommet forbi, og som du ikke har. Neste bane er den første etter som er et eget sted, for stormen er andre halvdel av ruinbyen.
// De som ligger gjemt i banen, må du finne selv, se utforsk.js. hidden er sant første gang en spiller fra før det kommer hit, for da var de premier for å komme gjennom.
function earnedThere(all, hidden = false) {
  const next = (map) => ORDER.slice(ORDER.indexOf(map) + 1).find((key) => key !== 'storm');
  const list = STORY.filter((g) => !mine.owned.includes(g.id) && (hidden || !g.hidden) && (all || mine.places.includes(next(g.story))));
  for (const g of list) got(g.id, 'historien');
  if (list.length) dirty = true;
  return list;
}

function save() {
  dirty = false;
  try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da huskes det bare til siden lukkes */ }
}

function changed() { version++; save(); }
export const flush = () => { if (mine && dirty) save(); };
onFresh(() => { mine = null; version++; });

const left = { nugget: leftNow, banan: () => mine.bananas ?? Infinity, sted: () => PLACES - mine.places.length };
// Det du blir bedt om, må være åpent. Her står det som hører til noe som kan være låst.
const NEEDS = { treff: 'kokos', bolge: 'gladiator', tv: 'retro', ting: 'ting', boss: 'bossjakt', etasje: 'uendelig', overlevd: 'overlev', dunk: 'duell', sanket: 'jungel', bygd: 'jungel', banan: 'jungel', lop: 'jungel', stup: 'jungel', lek: 'jungel' };
const possible = (t) => (BUILDING || !['sanket', 'bygd'].includes(t.on)) && (left[t.on]?.() ?? Infinity) >= t.goal && (!NEEDS[t.on] || isOpen(NEEDS[t.on]));

// Finner neste oppgave i lista. but er den som nettopp var framme.
function next(kind, but = null) {
  const list = LISTS[kind];
  const fits = (t) => t.id !== but && possible(t);
  const fresh = list.filter((t) => fits(t) && !mine.done.includes(t.id));
  let pick = fresh.find((t) => !mine.later.includes(t.id)) ?? null;
  if (!pick && fresh.length) {
    // Bare de du har byttet bort, er igjen. Den som har ventet lengst, kommer først.
    pick = [...fresh].sort((a, b) => mine.later.indexOf(a.id) - mine.later.indexOf(b.id))[0];
    mine.later = mine.later.filter((id) => id !== pick.id);
  }
  if (!pick) {
    // Alt er gjort. Da går de med again på rundgang.
    const from = list.findIndex((t) => t.id === but) + 1;
    pick = [...list.slice(from), ...list.slice(0, from)].find((t) => t.again && fits(t));
  }
  mine.now[kind] = { id: pick.id, count: 0 };
}

export const stamp = () => version;
export const points = () => read().points;
export const hasPlace = (key) => read().places.includes(key);
// En beskjed som venter til det er stille, se update().
export const tell = (text, big = false) => news.push({ text, big });
// Det som er i en pakke, eier du når du har kjøpt det for seg, eller hele pakken. Har du alt som er i den, har du pakken.
const has = (owned, id) => { const good = goodOf(id); return owned.includes(id) || (good?.pack ? owned.includes(good.pack) : good?.slot === 'pack' && partsIn(id).every((g) => owned.includes(g.id))); };
export const owns = (id) => has(read().owned, id);
// Prisen nå. En hel pakke koster mindre når du har noe av den fra før.
export function priceOf(id) {
  const good = goodOf(id);
  return good?.slot === 'pack' ? Math.max(0, good.price - partsIn(id).reduce((n, g) => n + (owns(g.id) ? g.price : 0), 0)) : good?.price;
}
// Det du kan spare til, med prisen slik den er nå. Pynten til dyret er bare med når du har et.
const wanted = () => GOODS.filter((g) => g.price && g.slot !== 'mark' && !owns(g.id) && (!PETSTUFF.includes(g) || GOODS.some((p) => p.pet && owns(p.id)))).map((g) => ({ ...g, price: priceOf(g.id) }));
export const worn = () => read().worn;

// Oppgaven som er framme i en liste, og hvor langt du er kommet.
export function task(kind) {
  const { id, count } = read().now[kind];
  const t = LISTS[kind].find((one) => one.id === id);
  return { ...t, count: Math.min(t.goal, Math.floor(count)) };
}

// Bytter ut en oppgave du ikke vil ha. Den kommer tilbake senere, og da fra begynnelsen.
export function swap(kind) {
  const { id } = read().now[kind];
  mine.later = [...mine.later.filter((one) => one !== id), id];
  next(kind, id);
  changed();
}

// Hører på alt som tjenes, og på når en runde er slutt. Kurven du fyller sammen med vennene bruker det, se felleskurv.js.
let [hears, ends] = [null, null];
export const onGain = (gained, ended = null) => { [hears, ends] = [gained, ended]; };

// Alt som tjenes, går gjennom her. put legger det i regnskapet i samlet.js.
function gain(n, put, part = 'more') {
  const { leg, points: had } = read();
  count(Math.round(n), part);
  const short = mine.goal ? priceOf(mine.goal) - mine.points : 0;
  mine.points += Math.round(n);
  if (short > 0 && short <= Math.round(n)) tell(`You can get the\n${goodOf(mine.goal).name}!`, true);
  if (onLeg) { leg.had ??= had; leg.points += Math.round(n); }
  sums.gain(n, put);
  hears?.(Math.round(n));
  dirty = true;
  version++;
}

// --- Det du har tjent i modusen du er i ---

// visit er alt siden du kom inn, lap er siden forrige runde var slutt, og card er runden som venter på å bli vist, se rundetavle.js.
let [visit, lap, card] = [null, null, null];
const begin = (key) => ({ key, had: read().points, points: 0, rounds: 0, row: null, parts: { round: 0, foes: 0, tasks: 0, more: 0 } });
function count(n, part) { for (const v of [visit, lap]) if (v) { v.points += n; v.parts[part] += n; } }

// Det som skal stå på tavla: summen din nå, og alt du har tjent, som nivået følger. Hva som er i butikken, står bare i butikken (Peder 28.12.2026).
const close = (v) => ({ ...v, mode: true, total: mine.points, earned: earned() });
const earned = () => sums.ranking('all').find((r) => r.you)?.points ?? mine.points;

// Er du i en modus? Kalles når du styrer deg selv.
function enters(key) {
  const now = isMode(key) ? key : null;
  if (now === (visit?.key ?? null)) return;
  if (visit && lap?.points) card = close(lap); // du kom ut uten at det store regnskapet kunne vises
  visit = now && begin(now);
  lap = now && begin(now);
}

export const roundDue = () => card;
export function roundSeen(sum) { if (card === sum) card = null; }

// Regnskapet for modusen, når du er på vei ut av den eller begynner på nytt. to er dit du er kommet. Fikk du ingen poeng, svarer den med ingenting.
export function visited(to) {
  if (!visit) return null;
  const leaves = visit.key !== to;
  const sum = leaves ? (visit.points > 0 ? close(visit) : null) : card;
  if (leaves) visit = lap = null;
  else if (sum) { visit = begin(to); lap = begin(to); } // det samme telles ikke opp i mørket to ganger
  if (sum || leaves) card = null;
  return sum;
}

const extra = (what) => gain(EXTRAS[what], (loot) => { loot.extras[what] = (loot.extras[what] ?? 0) + 1; });

// Det du får på graden du spiller på. Det som ikke går opp, blir med til neste gang, så også de minste fiendene gir mer på de høyere gradene.
let over = 0;
function harder(n) {
  const all = n * EFFORT[earnedLevel()] + over;
  over = all % 1;
  return Math.floor(all);
}

// Et sted i historien. Det graden gir i tillegg, føres for seg.
function reached(what) {
  const before = read().leg.points;
  extra(what);
  const more = Math.round(EXTRAS[what] * (EFFORT[earnedLevel()] - 1));
  if (more) gain(more, (loot) => { loot.extras.nivaa = (loot.extras.nivaa ?? 0) + more; });
  mine.leg.done += mine.leg.points - before; // egen linje i regnskapet
}

// Små tall som spretter opp der det skjedde, se plusser.js. at er stedet, eller ingenting når det er rett foran deg.
const pops = [];
export const popped = () => pops.splice(0);

// Navnet på et slag i KINDS, til samleboka. Noen kamper lager sin egen fiende, og sender med name selv.
const nameOf = (kind) => Object.keys(BEASTS).find((k) => BEASTS[k] === kind) ?? 'ukjent';

// En fiende er slått. kind er slaget i KINDS, og at er hvor den falt. Alle kampene i spillet kaller denne gjennom game.onFell.
export function foe(kind, at = null) {
  note(`monster-${kind.name ?? nameOf(kind)}`);
  const n = harder(worth(kind));
  gain(n, (loot) => { loot.foes[n] = (loot.foes[n] ?? 0) + 1; }, 'foes');
  did('fiende');
  pops.push({ text: `+${n}`, big: n >= 10, ...(n >= 10 && { sum: mine.points }), at: at && { x: at.x, y: at.y, z: at.z } });
}

// Noe annet i satser.js som gir poeng der og da: kurv, og det nye baner måtte finne på.
export function bonus(what, at = null) { extra(what); pops.push({ text: `+${EXTRAS[what]}`, at: at && { x: at.x, y: at.y, z: at.z } }); }

// Noe man leker med. what er hva det er, og det gir poeng én gang om dagen, så det lønner seg å prøve alt i stedet for å gjøre det samme om igjen.
export function play(what, at = null) {
  const { played } = read();
  const day = dayOf();
  if (played.day !== day) mine.played = { day, done: [], machine: 0 };
  if (mine.played.done.includes(what)) return;
  mine.played.done.push(what);
  bonus('lek', at);
  did('lek');
}

// Noe nytt står i samleboka. Kommer det flere på en gang, står summen på ett sted. Banene i historien har sine egne poeng, se place().
onNoted((ids) => {
  let all = 0;
  const cups = new Set();
  for (const id of ids) {
    const [, cup, step] = /^pokal-([a-z0-9]+)(?:-([23]))?$/.exec(id) ?? [];
    const [, kind, name] = BOOKED.exec(id) ?? [];
    const what = cup ? (step === '3' ? 'gull' : 'pokal') : kind && !(kind === 'sted' && ORDER.includes(name)) ? 'bok' : null;
    if (!what) continue;
    extra(what);
    all += EXTRAS[what];
    did('bok');
    if (cup) cups.add(cup);
  }
  for (const cup of cups) medal(cup);
  if (all) pops.push({ text: `+${all}`, at: null });
});

// En ny pokal gir en medalje du kan gå med. Du får den på med en gang, og den blir av sølv og gull når pokalen blir det.
function medal(cup) {
  const good = MEDALS.find((m) => m.cups.includes(cup));
  const metal = METALS[tierOf(cup) - 1]?.name;
  if (!good || !metal) return;
  const fresh = !owns(good.id);
  if (fresh) give(good, 'pokal'); else changed();
  tell(fresh ? `${metal} trophy!\nWear the ${good.name}` : `${metal} trophy!\nYour medal is ${metal.toLowerCase()} now`, true);
}

// Noe er gjort. on er det samme som i oppgavene.
export function did(on, much = 1) {
  read();
  let told = false;
  for (const kind of KINDS) {
    const now = mine.now[kind];
    const t = LISTS[kind].find((one) => one.id === now.id);
    if (t.on !== on || !(much > 0)) continue;
    const before = Math.floor(now.count);
    now.count = t.best ? Math.max(now.count, much) : now.count + much;
    if (now.count >= t.goal) {
      gain(t.points, (loot) => loot.tasks.push(t.id), 'tasks');
      if (!mine.done.includes(t.id)) mine.done.push(t.id);
      mine.later = mine.later.filter((id) => id !== t.id);
      next(kind, t.id);
      news.push({ big: true, text: `${t.text}.\nDone! +${t.points} points` });
      told = true;
    } else if (Math.floor(now.count) !== before) version++;
    dirty = true;
  }
  if (told) changed();
}

// Så mye av poengene fra spillemaskinen du får. En runde går fort, så det er en grense for hver dag.
function allowed(points) {
  read();
  const day = dayOf();
  if (mine.played.day !== day) mine.played = { day, done: [], machine: 0 };
  const n = Math.min(points, Math.max(0, MACHINE.most - mine.played.machine));
  mine.played.machine += n;
  dirty = true;
  return n;
}

// Er dette en annen modus enn de siste?
function switched(key) {
  const { lately } = read();
  mine.lately = [key, ...lately.filter((k) => k !== key)].slice(0, LATELY);
  if (!lately.length || lately.includes(key)) return;
  bonus('skift');
  did('skift');
}

// En runde i en modus er slutt. Kalles fra toppliste.js. leads er om den tok ledelsen fra noen. own er når du har stilt om på tid eller liv, og da gjelder ikke dagens utfordring.
export function round(key, row, leads = false, own = false) {
  happened('runde', key);
  const { counts, points } = scoreOf(key, row);
  const n = MACHINE.keys.includes(key) ? allowed(points) : points;
  lap ??= begin(key);
  for (const [on, much] of Object.entries(counts)) did(on, much);
  if (leads) did('leder');
  if (n) gain(n, (loot) => loot.rounds.push([key, row]), 'round');
  if (isMode(key)) switched(key);
  const cup = own ? 0 : judge(key, row); // har du stilt om på tid eller liv, gjelder ikke pokalene
  if (!own && sums.daily(key, row)) { extra('dagens'); news.push({ big: true, text: `Today's challenge!\n+${EXTRAS.dagens} points` }); }
  Object.assign(lap, { key, row, rounds: 1, cup });
  if (visit) { visit.rounds++; visit.row = row; }
  // Spiller du flere runder før kortet kan vises, som foran TV-en, legges de sammen.
  if (card) { for (const k of Object.keys(lap.parts)) lap.parts[k] += card.parts[k]; Object.assign(lap, { had: card.had, points: lap.points + card.points, rounds: card.rounds + 1, cup: Math.max(cup, card.cup ?? 0) }); }
  card = close(lap);
  lap = visit && begin(visit.key);
  changed();
  sums.keep();
  ends?.(key);
}

// Det du plukker opp, spretter opp med summen din under, der det lå.
const picked = (what, at) => pops.push({ text: `+${EXTRAS[what]}`, sum: mine.points, at: at && { x: at.x, y: at.y, z: at.z } });

export function nugget(at = null) {
  read();
  // Den første gangen lista leses, er denne alt med.
  if (mine.nuggets < foundAll()) { mine.nuggets++; extra('nugget'); }
  if (onLeg) mine.leg.nuggets++;
  picked('nugget', at);
  did('nugget');
  changed();
}

// left er hvor mange som er igjen etter denne.
export function banana(remaining, at = null) {
  read().bananas = remaining;
  extra('banan');
  picked('banan', at);
  did('banan');
  changed();
}

// Velger hva du sparer til, eller slutter å spare til det.
export const goal = () => read().goal;
export function saveFor(id) {
  read();
  mine.goal = mine.goal === id || !goodOf(id)?.price || owns(id) ? null : id;
  if (mine.goal) happened('spar', id);
  changed();
}

// Det neste du kan spare til: det du har valgt selv, ellers det billigste du ikke har råd til ennå. left er poengene som mangler, og 0 når du har nok.
export function nextGood() {
  const purse = points();
  const chosen = goodOf(read().goal);
  if (chosen) return { id: chosen.id, name: chosen.name, price: priceOf(chosen.id), left: Math.max(0, priceOf(chosen.id) - purse) };
  const good = wanted().filter((g) => g.price > purse).sort((a, b) => a.price - b.price)[0];
  return good ? { id: good.id, name: good.name, price: good.price, left: good.price - purse } : null;
}

// En bane i historien er ferdig. Regnskapet vises i mørket før den neste, se regnskap.js. key er dit du er kommet, eller ingenting når du er hjemme.
let due = null;
const won = []; // tingene du har fått siden sist du så regnskapet, se regnskap.js. Du tar dem på i butikken
const found = []; // det du har funnet i banen. Det sies der og da, og står i regnskapet etterpå
function sumUp(key = null) {
  const { map: from, points: n, nuggets, done, time } = mine.leg;
  mine.leg = legOf({ map: key });
  if (!from || (key && ORDER.indexOf(key) <= ORDER.indexOf(from))) return;
  due = { from, key, won: [...won, ...found.splice(0)], points: n, nuggets, done, time, total: mine.points, earned: earned() };
}

// Tid på banen der du styrer noe annet enn deg selv: båten i stormen og romjageren.
export function onTheWay(delta) {
  if (!onLeg) return;
  read().leg.time += delta;
  dirty = true;
}

// Regnskapet som venter, én gang.
export function tallied() { const sum = due; due = null; if (sum) won.length = 0; return sum; }

// Du er kommet til et sted i historien. Den første banen gir ingenting, for dit kommer man rett fra lobbyen.
// Et sted gir mest første gangen, og litt igjen hver gang man spiller historien på nytt.
export function place(key, first = false) {
  read();
  if (first) { if (mine.trip.length) { mine.trip = []; changed(); } }
  else if (!mine.trip.includes(key)) { mine.trip.push(key); reached(mine.places.includes(key) ? 'igjen' : 'sted'); changed(); }
  const fresh = !mine.places.includes(key);
  if (fresh) { mine.places.push(key); won.push(...earnedThere(false)); }
  if (mine.leg.map !== key) { sumUp(key); changed(); }
  if (!fresh) return;
  did('sted');
  changed();
}

// Du fant tingen som er gjemt i banen. Svarer med den, eller null når du hadde den.
export function findHere(map) {
  read();
  const good = STORY.find((g) => g.hidden && g.story === map);
  if (!good || owns(good.id)) return null;
  got(good.id, 'historien');
  found.push(good);
  changed();
  return good;
}

// Du kom deg hjem.
export function home() {
  read().trip = [];
  reached('hjem');
  won.push(...earnedThere(true));
  sumUp();
  did('hjem');
  changed();
}

export function buy(id) {
  const good = goodOf(id);
  if (!good?.price || owns(id) || read().points < priceOf(id)) return false;
  mine.points -= priceOf(id);
  happened('fikk', id);
  return give(good, 'poeng');
}

// how er hvordan du fikk den: poeng, bok, pokal, kurv eller gave. Kan noe en dag kjøpes for penger, skal det ikke telle mot premiene i boka, og da må det være skrevet ned.
function got(id, how) {
  mine.owned.push(id);
  if (mine.goal && has(mine.owned, mine.goal)) mine.goal = null;
  mine.how[id] = how;
}

// Tingen blir din, og du får den på med en gang. Med en pakke får du på alt som er i den.
function give(good, how) {
  got(good.id, how);
  for (const g of GOODS) if (((g.pack === good.id && g.slot !== 'hat') || g === good) && SLOTS.includes(g.slot)) mine.worn[g.slot] = g.id; // drakta har hatten med
  changed();
  return true;
}

// En premie fra samleboka. Den koster ingenting, og du får den på med en gang.
export function grant(id) {
  const good = goodOf(id);
  return Boolean(good?.book) && !owns(id) && give(good, 'bok');
}

// Hatten i en skattekiste, se kiste.js. Den kan ikke fås på noen annen måte.
export function fromChest(id) {
  const good = goodOf(id);
  return Boolean(good?.chest) && !owns(id) && give(good, 'kiste');
}

// Et dyr som ble vennen din da historien var ferdig, se dyret.js.
export function befriend(id) {
  const good = goodOf(id);
  return Boolean(good?.pet) && !owns(id) && give(good, 'venn');
}

// Noe til dyret som ikke er til salgs, fra et oppdrag. Dyret får det på med en gang. Svarer nei når du har det fra før, eller når det har en pris.
export function gift(id) {
  const good = goodOf(id);
  return PETSTUFF.includes(good) && !good.price && !owns(id) && give(good, 'gave');
}

// En ting for kurvene dere har fylt sammen, se felleskurv.js. Du tar den på i butikken når du vil.
export function forBaskets(id) {
  const good = goodOf(id);
  if (!good?.crew || owns(id)) return null;
  got(id, 'kurv');
  changed();
  return good;
}

// Tar på eller av noe du eier.
export function putOn(id, on = true) {
  if (!owns(id)) return;
  mine.worn[goodOf(id).slot] = on ? id : null;
  changed();
}

// Et nytt nivå gir en ting i gave. Har du den fra før, får du poengene den koster i stedet. De teller ikke på topplista, for de er ikke tjent.
function climb() {
  const up = sums.risen(levelOf);
  if (!up.length) return;
  read();
  let name = '';
  for (const level of up) {
    const good = goodOf(LEVELS[level - 1].gift);
    if (owns(good.id)) { mine.points += good.price ?? 0; name = good.price ? `${good.price} points` : ''; } else { got(good.id, 'gave'); name = good.name; }
  }
  const { length } = up;
  tell(`You are a ${LEVELS[up[length - 1] - 1].name}!\n${length > 1 ? `${length} new gifts` : `Gift: ${name}`}`, true);
  changed();
}

const last = { y: 0, fresh: false, saved: 0, calm: 0 };

// Kalles i hvert bilde mens man spiller. Teller det du klatrer, og sier fra når noe er gjort.
export function update(game, delta, busy = false) {
  const { head, bane, quest } = game;
  // I lobbyen begynner ikke turen før du går ut, og er du der på besøk, hører ingenting til banen du kom fra.
  const start = bane?.key === ORDER[0];
  onLeg = !quest?.single && (ORDER.includes(bane?.key) || isSecret(bane?.key)) && !(start && !quest?.started);
  if (start && !quest?.started && !quest?.parked && (read().leg.map !== ORDER[0] || mine.leg.time || mine.leg.points)) mine.leg = legOf({ map: ORDER[0] });
  if (onLeg && !busy && !game.trip) read().leg.time += delta;
  due = null; // det gjelder bare på veien mellom to baner
  if (won.length && !game.trip && !game.travelling && !quest?.finale) for (const g of won.splice(0)) tell(`Story prize!\n${g.name}`, true); // kom du hit uten at regnskapet ble vist, får du høre det slik
  if (!game.trip && !game.travelling && !quest?.finale) enters(bane?.key);
  if (game.trip || game.travelling || busy) last.fresh = false;
  else if (last.fresh && delta > 0) {
    const up = head.y - last.y;
    if (up / delta > CREEP && up < 0.5) did('opp', up);
    last.fresh = true;
  } else last.fresh = true;
  last.y = head.y;
  last.saved += delta;
  if (dirty && last.saved > SAVES) { last.saved = 0; save(); sums.keep(); }

  // Beskjeden venter til det er stille, så den ikke tar plassen til noe viktig.
  const quiet = !game.trip && !game.travelling && !quest?.finale && !busy && !game.note.visible && !game.feeling?.hunted && !game.scare;
  last.calm = game.trip || game.travelling ? -5 : quiet ? last.calm + delta : Math.min(last.calm, 0); // først det banen selv vil si
  if (quiet && last.sums !== sums.stamp()) { climb(); last.sums = sums.stamp(); }
  const beaten = quiet && !KINDS.includes(bane?.key) && sums.passed(); // ikke midt i en runde, for da høres det ut som noen du spiller mot
  if (beaten) news.push({ big: true, text: beaten.ghost ? 'Your best week ever!' : `You passed\n${beaten.name}!` });
  if (!news.length || last.calm < 0.8 || game.quest?.chapter?.story || game.quest?.fight?.headsman?.staged) return; // i starten av historien venter det til dere er i lobbyen
  const { text, big } = news.shift();
  last.calm = -1.8; // én om gangen
  pops.push({ text, big, long: true });
  game.sound?.once(big ? 'nokkel' : 'ping');
  if (big) { game.sound?.once('sjimp-glad'); game.shudder?.(0.5, 140); }
}

if (typeof addEventListener === 'function') addEventListener('pagehide', () => { if (mine && dirty) { save(); sums.keep(); } });
