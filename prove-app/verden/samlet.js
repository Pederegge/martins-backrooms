// Poengene hver spiller har tjent til sammen, i uka og i dag. Dette går bare oppover, også når man handler. Pungen i oppgaver.js er en annen.
// Alt ligger på enheten. nett.js kan i tillegg sende det til en liste for hele verden, når den er slått på og spilleren har sagt ja.
//
// Flere kan dele de samme brillene, se navn.js. Det som tjenes, ligger i en pott, og går til den som spiller når runden er over, eller når man kommer til neste bane.
import { homeApe } from '../monstre/valgt.js';
import { onNamed, play, playing } from './navn.js';
import { dailyOf, dayOf, empty, isName, randomName, spell, sum, together, weekOf } from './satser.js';
import { TESTING } from './tester.js';

const STORE = `chimps.samlet${TESTING ? '.test' : ''}`;
const NOBODY = '';       // den som spilte før alle fikk navn med en gang
const WEEKS = 12;        // så mange uker huskes

const number = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
const object = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
const lootOf = (l) => ({ rounds: Array.isArray(l?.rounds) ? l.rounds.filter(Array.isArray) : [], foes: object(l?.foes), extras: object(l?.extras), tasks: Array.isArray(l?.tasks) ? l.tasks : [] });

let book = null;
let version = 0;
let told = null;         // den du passerte sist
export const stamp = () => version;

const fresh = () => ({ name: randomName(), ape: homeApe(), total: 0, level: 1, weeks: {}, day: null, world: null });

function read() {
  if (book) return book;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* da begynner den på nytt */ }
  const players = {};
  for (const [who, p] of Object.entries(object(s?.players))) {
    players[who] = {
      name: isName(p?.name) ? p.name : randomName(), ape: typeof p?.ape === 'string' ? p.ape : null, total: number(p?.total), level: number(p?.level) || 1,
      weeks: Object.fromEntries(Object.entries(object(p?.weeks)).map(([w, n]) => [w, number(n)])),
      day: Number.isInteger(p?.day?.day) ? { day: p.day.day, score: number(p.day.score) } : null,
      world: typeof p?.world?.id === 'string' ? { ...p.world, out: lootOf(p.world.out) } : null,
      alone: p?.alone === true, // har gått ut av kontoen, og skal ikke få en ny av seg selv
    };
  }
  book = { players, pot: s?.pot ? { points: number(s.pot.points), week: number(s.pot.week) || weekOf(), day: s.pot.day ?? null, loot: lootOf(s.pot.loot) } : null, before: Boolean(s?.before) };
  adopt(playing());
  return book;
}

// Det som var samlet før noen hadde sagt hvem de var, går til den som spiller nå.
function adopt(who) {
  const { players } = book;
  const old = players[NOBODY];
  if (!old) return;
  delete players[NOBODY];
  const p = players[who];
  if (!p) { players[who] = old; return; }
  p.total += old.total;
  for (const [w, n] of Object.entries(old.weeks)) p.weeks[w] = (p.weeks[w] ?? 0) + n;
  if (old.day && (p.day?.day !== old.day.day || p.day.score < old.day.score)) p.day = old.day;
}

export function save() {
  version++;
  try { localStorage.setItem(STORE, JSON.stringify(book)); } catch { /* da huskes det bare til siden lukkes */ }
}

const potOf = () => (read().pot ??= { points: 0, week: weekOf(), day: null, loot: empty() });
const me = playing;

// Gir potten til en spiller.
function give(who) {
  const { players, pot } = read();
  if (!pot) return;
  const p = (players[who] ??= fresh());
  p.ape = homeApe();
  p.total += pot.points;
  p.weeks[pot.week] = (p.weeks[pot.week] ?? 0) + pot.points;
  for (const w of Object.keys(p.weeks)) if (+w <= weekOf() - WEEKS) delete p.weeks[w];
  if (pot.day && (p.day?.day !== pot.day.day || p.day.score < pot.day.score)) p.day = pot.day;
  if (p.world) { p.world.out = together(p.world.out, pot.loot); if (pot.day) p.world.day = p.day; }
  book.pot = null;
}

// En runde er ført på noen. Da får de det som er tjent.
onNamed((who) => { read(); (book.players[who] ??= fresh()); give(who); save(); return nameOf(who); });

// Spillernavnet til den som har denne nøkkelen. Det er dette som står på tavlene, og aldri et ekte navn.
export function nameOf(who) {
  const p = read().players[who ?? NOBODY];
  return p ? spell(p.name) : who ?? 'Mystery Ape';
}
export const isYou = (who) => who === me();

// Alle som har spilt på disse brillene, den som spiller nå først.
export const everyone = () => { profile(true); return Object.entries(read().players).map(([who, p]) => ({ who, name: spell(p.name), you: isYou(who) })).sort((a, b) => b.you - a.you); };
// Noen andre tar over brillene. Uten who er det en ny spiller. Det som er tjent til nå, hører til den forrige.
export function swapTo(who) { settle(); play(who); profile(true); save(); }

// Du er kommet til en ny bane. Da er potten din.
export function settle() {
  if (!read().pot) return;
  give(me());
  save();
}

// Noe er tjent. n er poengene, og put legger det i regnskapet som eventuelt sendes.
export function gain(n, put) {
  if (!(n > 0)) return;
  if (read().pot && book.pot.week !== weekOf()) give(me());
  const before = rival();
  const pot = potOf();
  pot.points += Math.round(n);
  put?.(pot.loot);
  if (before && score() > before.points) told = before;
  version++;
}

// Det som var tjent før denne lista kom. Det teller med på enheten, men sendes ikke.
export function seed(n) {
  if (read().before) return;
  book.before = true;
  if (n > 0) { const who = me(); (book.players[who] ??= fresh()).total += Math.floor(n); }
  save();
}

// En runde i dagens utfordring. Svarer ja første gang i dag.
export function daily(key, row) {
  const today = dailyOf();
  if (today.key !== key) return false;
  const score = number(today.score(row));
  if (!score) return false;
  const pot = potOf();
  const day = dayOf();
  const first = pot.day?.day !== day && !Object.values(book.players).some((p) => p.day?.day === day);
  if (pot.day?.day !== day || pot.day.score < score) pot.day = { day, score };
  return first;
}

// --- Listene ---

const points = { week: (p) => p.weeks[weekOf()] ?? 0, all: (p) => p.total, day: (p) => (p.day?.day === dayOf() ? p.day.score : 0) };

// Alle på disse brillene, den beste først. kind er week, day eller all. Rekorden din fra før er med i uka, så det alltid er noen å slå.
export function ranking(kind) {
  const { players, pot } = read();
  const now = me();
  if (pot && !players[now]) players[now] = fresh(); // så du har et navn på lista fra det første poenget
  const rows = Object.entries(players).map(([who, p]) => {
    let n = points[kind](p);
    if (who === now && pot) n = kind === 'day' ? Math.max(n, pot.day?.day === dayOf() ? pot.day.score : 0) : n + (kind === 'all' || pot.week === weekOf() ? pot.points : 0);
    return { who, name: spell(p.name), ape: who === now ? homeApe() : p.ape, points: n, total: who === now ? total() : p.total, you: who === now };
  });
  if (kind === 'week') {
    const best = Math.max(0, ...Object.entries(players[now]?.weeks ?? {}).filter(([w]) => +w !== weekOf()).map(([, n]) => n));
    if (best) rows.push({ who: null, name: 'Your best week', ape: homeApe(), points: best, ghost: true });
  }
  return rows.filter((r) => r.points > 0 || r.you).sort((a, b) => b.points - a.points);
}

// Alt spilleren har tjent, også det som ligger i potten.
export const total = () => (read().players[me()]?.total ?? 0) + (read().pot?.points ?? 0);
// Nivåene spilleren har nådd siden sist, hvert av dem bare én gang. of regner ut nivået, se nivaaer.js.
export function risen(of) {
  const now = of(total());
  const from = read().players[me()]?.level ?? 1;
  if (now <= from) return [];
  profile(true).level = now;
  save();
  return Array.from({ length: now - from }, (_, i) => from + 1 + i);
}

export const score = () => ranking('week').find((r) => r.you)?.points ?? 0;

// Den som ligger rett foran deg denne uka. world er lista fra nettet, når den finnes, se nett.js.
let world = null;
export function setWorld(rows) { world = rows; version++; }
export function rival() {
  const mine = score();
  const ahead = [...(world ?? []).filter((r) => !r.you), ...ranking('week').filter((r) => !r.you)].filter((r) => r.points >= mine);
  return ahead.sort((a, b) => a.points - b.points)[0] ?? null;
}

// Den du nettopp gikk forbi, én gang.
export function passed() { const r = told; told = null; return r; }

// Spilleren som er framme. make lager en plass til dem hvis de ikke har tjent noe ennå.
export const profile = (make = false) => read().players[me()] ?? (make ? (book.players[me()] = fresh()) : null);
export function newName() {
  const p = profile(true);
  p.name = randomName();
  if (p.world) p.world.rename = true; // da får kontoen det nye navnet, se nett.js
  save();
  return spell(p.name);
}
export const keep = () => { if (book) save(); };
