// Poengene, og oppgavene som gir dem. Butikken i butikk.js er der de brukes, og varene står i varer.js.
// Man får poeng for hver runde i en modus, for hver nugget, og for oppgavene på tavla. Tre oppgaver er framme samtidig, én fra hver liste under.
// Ingenting haster: oppgavene står til de er gjort, og kan byttes. Alt ligger bare i nettleseren, og alle som deler brillene, deler poengene.
import { TOTAL, foundAll } from './nuggets.js';
import { SLOTS, goodOf } from './varer.js';
import { TESTING } from './tester.js';

const STORE = `chimps.poeng${TESTING ? '.test' : ''}`;
const GIFT = 20;          // det du har når du begynner. Det holder til den billigste tingen
const NUGGET = 10;        // for hver nugget, også dem du fant før butikken kom
const BANANA = 5;         // for hver gullbanan i den store jungelen
const MOST = 40;          // det meste én runde i en modus gir
const PLACES = 8;         // steder i historien man kan komme til, se PLACES i lagret.js
const SAVES = 6;          // sekunder mellom hver gang det du går og klatrer, skrives ned
const CREEP = 0.4;        // saktere enn dette er bare at hodet rører på seg, i meter i sekundet

// Oppgavene. Hver liste gås gjennom ovenfra og ned, så de blir vanskeligere. Vil man ha andre oppgaver, er det bare å bytte linjene her.
// on er det som teller, goal hvor mye som skal til, og best betyr at alt må skje i én runde. Er lista ferdig, kommer de med again på nytt.
// Det som kan telles: meter, hopp, opp, kurv, klem, nugget, banan, sanket, bygd, sted, hjem, leder, og det som er i ROUNDS.
export const LISTS = {
  move: [
    { id: 'gaa1', text: 'Move 100 metres', on: 'meter', goal: 100, points: 15 },
    { id: 'hopp1', text: 'Jump 5 times', on: 'hopp', goal: 5, points: 15 },
    { id: 'kurv1', text: 'Score 3 baskets', on: 'kurv', goal: 3, points: 20 },
    { id: 'opp1', text: 'Climb 10 metres up', on: 'opp', goal: 10, points: 20 },
    { id: 'hopp2', text: 'Jump 25 times', on: 'hopp', goal: 25, points: 25, again: true },
    { id: 'gaa2', text: 'Move 500 metres', on: 'meter', goal: 500, points: 30, again: true },
    { id: 'kurv2', text: 'Score 15 baskets', on: 'kurv', goal: 15, points: 35, again: true },
    { id: 'opp2', text: 'Climb 50 metres up', on: 'opp', goal: 50, points: 40, again: true },
    { id: 'gaa3', text: 'Move 2000 metres', on: 'meter', goal: 2000, points: 80 },
  ],
  play: [
    { id: 'kokos1', text: 'Hit 5 coconut targets', on: 'treff', goal: 5, points: 20 },
    { id: 'bolge2', text: 'Gladiator: reach wave 2', on: 'bolge', goal: 2, best: true, points: 20 },
    { id: 'tatt1', text: 'Be the monster: catch 3', on: 'tatt', goal: 3, points: 25 },
    { id: 'tv1', text: 'Score in a TV game', on: 'tv', goal: 1, points: 20 },
    { id: 'ting1', text: 'Play Be a thing', on: 'ting', goal: 1, points: 20 },
    { id: 'boss1', text: 'Boss rush: beat 1 boss', on: 'boss', goal: 1, points: 30 },
    { id: 'etasje3', text: 'Endless halls: floor 3', on: 'etasje', goal: 3, best: true, points: 30 },
    { id: 'natt2', text: 'Hide and seek: night 2', on: 'natt', goal: 2, best: true, points: 30 },
    { id: 'overlev2', text: 'Build to survive: 2 nights', on: 'overlevd', goal: 2, best: true, points: 40 },
    { id: 'bolge5', text: 'Gladiator: reach wave 5', on: 'bolge', goal: 5, best: true, points: 50 },
    { id: 'leder', text: 'Take the lead in a game', on: 'leder', goal: 1, points: 40 },
    { id: 'kokos2', text: 'Hit 60 coconut targets', on: 'treff', goal: 60, points: 50, again: true },
    { id: 'boss5', text: 'Boss rush: beat 5 bosses', on: 'boss', goal: 5, points: 60, again: true },
    { id: 'etasje6', text: 'Endless halls: floor 6', on: 'etasje', goal: 6, best: true, points: 70 },
    { id: 'bolge10', text: 'Gladiator: reach wave 10', on: 'bolge', goal: 10, best: true, points: 120, again: true },
    { id: 'tatt2', text: 'Be the monster: catch 25', on: 'tatt', goal: 25, points: 70, again: true },
    { id: 'ettliv', text: 'One life: get home', on: 'levende', goal: 1, points: 300 },
  ],
  find: [
    { id: 'klem1', text: 'Get a hug from an ape', on: 'klem', goal: 1, points: 15 },
    { id: 'nugget1', text: 'Find a gold nugget', on: 'nugget', goal: 1, points: 20 },
    { id: 'sted1', text: 'Story: reach a new place', on: 'sted', goal: 1, points: 25 },
    { id: 'sank1', text: 'Jungle: gather 20 materials', on: 'sanket', goal: 20, points: 20 },
    { id: 'bygg1', text: 'Jungle: build 10 parts', on: 'bygd', goal: 10, points: 20 },
    { id: 'banan1', text: 'Jungle: find a gold banana', on: 'banan', goal: 1, points: 20 },
    { id: 'nugget3', text: 'Find 3 gold nuggets', on: 'nugget', goal: 3, points: 40 },
    { id: 'sted3', text: 'Story: reach 3 new places', on: 'sted', goal: 3, points: 60 },
    { id: 'banan4', text: 'Jungle: find 4 gold bananas', on: 'banan', goal: 4, points: 50 },
    { id: 'hjem', text: 'Story: get back home', on: 'hjem', goal: 1, points: 150, again: true },
    { id: 'bygg2', text: 'Jungle: build 60 parts', on: 'bygd', goal: 60, points: 50, again: true },
    { id: 'nugget5', text: 'Find 5 gold nuggets', on: 'nugget', goal: 5, points: 80 },
    { id: 'klem2', text: 'Get 5 hugs from the apes', on: 'klem', goal: 5, points: 25, again: true },
  ],
};
export const KINDS = Object.keys(LISTS);

// Hva en runde i hver modus teller som, og hva den gir i poeng uansett oppgave.
const ROUNDS = {
  gladiator: (r) => ({ counts: { bolge: r.wave }, points: 2 + 3 * (r.wave - 1) }),
  bossjakt: (r) => ({ counts: { boss: r.beaten }, points: 5 * r.beaten }),
  kokos: (r) => ({ counts: { treff: r.hits }, points: 3 + Math.round((r.hits ?? 0) / 2) }),
  tennis: (r) => ({ counts: { tv: 1 }, points: 3 + 4 * (r.wins ?? 0) }),
  brawl: (r) => ({ counts: { tv: 1 }, points: 3 + 4 * (r.wins ?? 0) }),
  ting: () => ({ counts: { ting: 1 }, points: 8 }),
  monsteret: (r) => ({ counts: { tatt: r.caught }, points: 2 * r.caught }),
  uendelig: (r) => ({ counts: { etasje: r.floor }, points: 4 * (r.floor - 1) }),
  gjemsel: (r) => ({ counts: { natt: r.night }, points: 5 * r.night }),
  overlev: (r) => ({ counts: { overlevd: r.night }, points: 3 + 6 * r.night }),
  ettliv: (r) => (r.time ? { counts: { levende: 1 }, points: MOST } : { counts: {}, points: 5 * (r.place ?? 0) }),
};

const number = (n) => (Number.isFinite(n) && n > 0 ? n : 0);
const words = (list) => (Array.isArray(list) ? list.filter((w) => typeof w === 'string') : []);

let mine = null;
let version = 0;          // går opp hver gang noe er endret, så tavlene vet når de må tegnes på nytt
let dirty = false;
const news = [];          // det du skal få høre når det passer

function read() {
  if (mine) return mine;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* da begynner man på nytt */ }
  const owned = words(s?.owned).filter(goodOf);
  mine = {
    points: s ? Math.floor(number(s.points)) : GIFT,
    owned,
    worn: Object.fromEntries(SLOTS.map((slot) => [slot, owned.includes(s?.worn?.[slot]) && goodOf(s.worn[slot]).slot === slot ? s.worn[slot] : null])),
    done: words(s?.done),
    now: Object.fromEntries(KINDS.map((k) => [k, LISTS[k].some((t) => t.id === s?.now?.[k]?.id) ? { id: s.now[k].id, count: number(s.now[k].count) } : null])),
    later: words(s?.later),       // de du har byttet bort. De kommer igjen til slutt
    places: words(s?.places),
    nuggets: number(s?.nuggets),  // så mange nuggets det er gitt poeng for
    bananas: Number.isInteger(s?.bananas) ? s.bananas : null, // gullbananer som er igjen å finne
  };
  const extra = foundAll() - mine.nuggets;
  if (extra > 0) { mine.points += extra * NUGGET; mine.nuggets = foundAll(); dirty = true; }
  for (const kind of KINDS) if (!mine.now[kind]) next(kind);
  return mine;
}

function save() {
  dirty = false;
  try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da huskes det bare til siden lukkes */ }
}

function changed() { version++; save(); }

const left = { nugget: () => TOTAL - foundAll(), banan: () => mine.bananas ?? Infinity, sted: () => PLACES - mine.places.length };
const possible = (t) => (left[t.on]?.() ?? Infinity) >= t.goal;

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
export const owns = (id) => read().owned.includes(id);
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

export function earn(n) {
  read().points += Math.round(n);
  changed();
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
      mine.points += t.points;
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

// En runde i en modus er slutt. Kalles fra toppliste.js. leads er om den tok ledelsen fra noen.
export function round(key, row, leads = false) {
  const r = ROUNDS[key]?.(row);
  if (!r) return;
  for (const [on, much] of Object.entries(r.counts)) did(on, much);
  if (leads) did('leder');
  const n = Math.min(MOST, Math.max(1, Math.round(number(r.points))));
  earn(n);
  const small = news.find((one) => one.points);
  if (small) { small.points += n; small.text = `+${small.points} points!`; } else news.push({ points: n, text: `+${n} points!` });
}

export function nugget() {
  read();
  // Den første gangen lista leses, er denne alt med.
  if (mine.nuggets < foundAll()) { mine.nuggets++; mine.points += NUGGET; }
  did('nugget');
  changed();
}

// left er hvor mange som er igjen etter denne.
export function banana(remaining) {
  read().bananas = remaining;
  mine.points += BANANA;
  did('banan');
  changed();
}

export function place(key) {
  if (read().places.includes(key)) return;
  did('sted');
  mine.places.push(key);
  changed();
}

export function buy(id) {
  const good = goodOf(id);
  if (!good || owns(id) || read().points < good.price) return false;
  mine.points -= good.price;
  mine.owned.push(id);
  mine.worn[good.slot] = id;
  changed();
  return true;
}

// Tar på eller av noe du eier.
export function putOn(id, on = true) {
  if (!owns(id)) return;
  mine.worn[goodOf(id).slot] = on ? id : null;
  changed();
}

const last = { x: 0, y: 0, z: 0, jumps: 0, fresh: false, saved: 0, calm: 0 };

// Kalles i hvert bilde mens man spiller. Teller det du går, hopper og klatrer, og sier fra når noe er gjort.
export function update(game, delta, busy = false) {
  const { head } = game;
  const jumps = (game.arms?.jumps ?? 0) + (game.jumps ?? 0);
  if (game.trip || game.travelling || busy) last.fresh = false;
  else if (last.fresh && delta > 0) {
    const along = Math.hypot(head.x - last.x, head.z - last.z);
    const up = head.y - last.y;
    if (along / delta > CREEP && along < 0.5) did('meter', along);
    if (up / delta > CREEP && up < 0.5) did('opp', up);
    if (jumps > last.jumps) did('hopp', jumps - last.jumps);
    last.fresh = true;
  } else last.fresh = true;
  Object.assign(last, { x: head.x, y: head.y, z: head.z, jumps });
  last.saved += delta;
  if (dirty && last.saved > SAVES) { last.saved = 0; save(); }

  // Beskjeden venter til det er stille, så den ikke tar plassen til noe viktig.
  const quiet = !game.trip && !game.travelling && !busy && !game.note.visible && !game.feeling?.hunted && !game.scare;
  last.calm = game.trip || game.travelling ? -5 : quiet ? last.calm + delta : Math.min(last.calm, 0); // først det banen selv vil si
  if (!news.length || last.calm < 0.8) return;
  const { text, big } = news.shift();
  game.say(text, big ? 4 : 2.5);
  game.sound?.once(big ? 'nokkel' : 'ping');
  if (big) { game.sound?.once('sjimp-glad'); game.shudder?.(0.5, 140); }
}

if (typeof addEventListener === 'function') addEventListener('pagehide', () => { if (mine && dirty) save(); });
