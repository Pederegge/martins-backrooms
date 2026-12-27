// Kontoen til spilleren og lista for hele verden. Alt er bare på hos familien, se familie.js. Hos alle andre er SERVER tom, og da sendes det ingenting herfra.
// Også når det er på, sendes det bare for spillere med konto: et oppdiktet navn, hvilken ape de er, hva de har gjort, og det de har samlet, se flytting.js.
// Aldri noe de selv kan skrive. Kontoen har ingen e-post, bare en kode på tolv sifre.
import { chooseApe } from '../monstre/valgt.js';
import { familyOnly } from './familie.js';
import { alike, gather, merge } from './flytting.js';
import { playing } from './navn.js';
import { keep, profile, setWorld, settle } from './samlet.js';
import { dayOf, empty, spell, weekOf } from './satser.js';
import { TESTING } from './tester.js';

const SERVER = globalThis.APE_SERVER ?? familyOnly('https://ape-toppliste.apeduction.workers.dev'); // adressen til tjenesten. globalThis er bare for prøvene
const STORE = `chimps.konto${TESTING ? '.test' : ''}`; // pakken vi og nettet hadde sist, for hver konto på brillene
const EVERY = 90;           // sekunder mellom hver gang i lobbyen
const AFTER_ERROR = 300;
const PASS = 8 * 60e3;      // så lenge brukes det samme beviset

export const online = () => Boolean(SERVER);
export const joined = () => Boolean(SERVER && profile()?.world);

let boards = null;          // { week, day, all, group }, og hvem de gjelder
let busy = false;
let wait = 0;
let seen = 0;
let ticket = null;
export let problem = false;
export const worldStamp = () => seen;

async function post(path, body = {}, world = profile()?.world) {
  const answer = await fetch(SERVER + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...(world ? { id: world.id, key: world.key } : {}), ...body }), credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (answer.status === 401) { const e = new Error('ukjent'); e.gone = true; throw e; }
  if (!answer.ok) throw new Error(`tjenesten svarte ${answer.status}`);
  return answer.json();
}

// Gjør én ting om gangen. Svarer med det f svarer, eller null når det ikke gikk.
async function alone(f, p = profile()) {
  if (!SERVER || busy) return null;
  busy = true;
  problem = false;
  try { return await f(); } catch (error) {
    problem = true;
    if (error.gone) forget(p);
    return null;
  } finally { busy = false; keep(); seen++; }
}

const books = () => { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } };
function remember(id, what) {
  const { [id]: _, ...rest } = books();
  try { localStorage.setItem(STORE, JSON.stringify(what ? { ...rest, [id]: what } : rest)); } catch { /* da slås alt sammen på nytt neste gang */ }
}

// Kontoen er ikke lenger på disse brillene. Alt som er samlet, blir liggende her.
function forget(p = profile()) {
  if (!p?.world) return;
  remember(p.world.id, null);
  delete p.world;
  boards = ticket = null;
  setWorld(null);
}

const shape = (b) => b && { ...b, rows: b.rows.map((r) => ({ name: spell(r.name), ape: r.ape, points: r.points, rank: r.rank, you: Boolean(r.you) })) };

// Lager en konto for den som er framme. Det de har tjent og samlet før dette, blir med. Svarer med koden.
export const enlist = () => alone(async () => {
  if (profile()?.world) return null;
  settle();
  const p = profile(true);
  const { id, key, code } = await post('/ny', { name: p.name, ape: p.ape, before: { total: p.total, week: p.weeks[weekOf()] ?? 0 } });
  p.world = { id, key, seq: 0, out: empty(), home: true };
  p.alone = false;
  wait = 0;
  return code;
});

// Logger inn med koden. Svarer ja når den fantes. Hvem som eier brillene, svares det på med settleIn.
export const enter = (code) => alone(async () => {
  if (profile()?.world) return false;
  settle();
  const got = await post('/inn', { code });
  if (!got.ok) return false;
  const p = profile(true);
  Object.assign(p, { name: got.name, ape: got.ape, total: Math.max(p.total, got.total), world: { id: got.id, key: got.key, seq: 0, out: empty(), home: false } });
  chooseApe(got.ape);
  wait = 0;
  return true;
});

// Er det dine egne briller, kommer tingene dine hit. Hos en venn teller bare poengene, og vennens ting står urørt.
export function settleIn(own) {
  const { world } = profile() ?? {};
  if (!world) return;
  world.home = own;
  wait = 0;
  keep();
  seen++;
}

// Koden, så den kan skrives ned. Med fresh får man en ny, og alle andre briller logges ut.
export const showCode = (fresh = false) => alone(async () => (await post('/kode', { fresh })).code);

// Logger ut av disse brillene. Kontoen er der fortsatt. Poengene leveres først.
export async function logOut() {
  await sync();
  if (problem) return null;
  return alone(async () => { await post('/ut'); profile().alone = true; forget(); return true; });
}

// Sletter kontoen for godt, på alle briller. Det som ligger på disse, blir.
export const leave = () => alone(async () => { await post('/slett'); profile().alone = true; forget(); return true; });

// Et bevis på hvem du er, til rommene der venner møtes. Null uten konto. Rommene leser det med tjeneste/bevis.js.
export async function pass() {
  const id = joined() && profile().world.id;
  if (!id) return null;
  if (ticket?.id === id && Date.now() - ticket.at < PASS) return ticket.pass;
  try {
    ticket = { id, at: Date.now(), pass: (await post('/bevis')).pass };
    return ticket.pass;
  } catch { return null; }
}

// En voksen har sagt ja eller nei til tale. Det følger kontoen, og står i beviset.
export const voiceAllowed = () => profile()?.world?.voice === true;
export const allowVoice = (on) => alone(async () => {
  if (!joined()) return false;
  const { voice } = await post('/tale', { on });
  profile().world.voice = voice;
  ticket = null;
  return true;
});

// Det som er samlet, begge veier. rev er nummeret på utgaven som ligger på nettet.
async function carry(who, world, rev) {
  const here = () => world.home && playing() === who; // bytter de spiller imens, venter resten
  if (!here()) return;
  const known = books()[world.id];
  let base = known?.base;
  const fetched = async (got) => { if (got.data && here()) merge(got.data, base); base = got.data ?? undefined; return got.rev; };
  let on = known?.rev ?? 0;
  if (rev !== on) on = await fetched(await post('/lagring', {}, world));
  for (let i = 0; i < 3 && here(); i++) {
    const now = gather();
    if (base && alike(now, base)) break;
    const got = await post('/lagring', { rev: on, data: now }, world);
    if (got.ok) { on = got.rev; base = now; break; }
    on = await fetched(got);
  }
  if (here()) remember(world.id, { rev: on, base });
}

// Sender det som er gjort siden sist, og får listene tilbake. Kommer ikke svaret fram, sendes det samme igjen med samme nummer, og telles bare én gang.
export async function sync() {
  const who = playing();
  const p = profile();
  if (!SERVER || !p?.world || busy) return;
  const { world } = p;
  // Pakken som er på vei, legges for seg, så det som skjer imens, ikke blir borte.
  world.sent ??= { seq: world.seq + 1, loot: world.out, day: world.day?.day === dayOf() ? world.day : null, ...(world.rename ? { name: p.name } : {}) };
  if (world.sent.loot === world.out) world.out = empty();
  keep();
  await alone(async () => {
    const got = await post('/spill', { ape: p.ape, ...world.sent }, world);
    world.seq = world.sent.seq;
    if (world.sent.name && world.sent.name.join() === p.name.join()) delete world.rename;
    delete world.sent;
    if (!world.rename) p.name = got.me.name;
    p.total = Math.max(p.total, got.me.total);
    world.voice = got.me.voice;
    world.group = got.group?.code ?? null;
    boards = { who, week: shape(got.week), day: shape(got.day), all: shape(got.all), group: shape(got.group) };
    setWorld(boards.week.rows);
    await carry(who, world, got.rev);
  }, p);
  wait = problem ? AFTER_ERROR : EVERY;
}

// what er 'ny' for å lage en gruppe, 'ut' for å gå ut av den, eller koden til en gruppe som finnes. Svarer ja hvis det gikk.
export const group = (what) => alone(async () => {
  if (!joined()) return false;
  const got = await post('/gruppe', { what });
  profile().world.group = got.code ?? null;
  wait = 0;
  return got.ok;
});

export const board = (kind) => (joined() && boards?.who === playing() ? boards[kind] ?? null : null);

// Kalles i lobbyen. Midt i et spill sendes det ingenting.
export function tick(delta) {
  if (!SERVER || busy) return;
  wait -= delta;
  if (boards && boards.who !== playing()) { boards = null; setWorld(null); wait = 0; seen++; }
  if (wait > 0) return;
  if (joined()) sync();
  else if (!profile(true).alone) { wait = AFTER_ERROR; enlist(); } // i familien får alle en konto av seg selv. Går det, settes wait til 0 der
}
