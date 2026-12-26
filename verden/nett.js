// Lista for hele verden. Den er av til SERVER peker på tjenesten i tjeneste/, og da sendes det ingenting herfra.
// Også når den er på, sendes det bare for spillere som har sagt ja på tavla: et oppdiktet navn, hvilken ape de er, og hva de har gjort.
// Aldri bokstavene de skriver i lobbyen, og ingenting de selv kan skrive.
import { keep, profile, setWorld } from './samlet.js';
import { dayOf, empty, spell } from './satser.js';
import { playing } from './navn.js';
import { TESTING } from './tester.js';

const SERVER = globalThis.APE_SERVER ?? '';  // adressen til tjenesten. globalThis er bare for prøvene
const EVERY = 90;           // sekunder mellom hver gang i lobbyen
const AFTER_ERROR = 300;

export const online = () => Boolean(SERVER);
export const joined = () => Boolean(SERVER && profile()?.world);

let boards = null;          // { week, day, all, group }, og hvem de gjelder
let busy = false;
let wait = 0;
let seen = 0;
export let problem = false;
export const worldStamp = () => seen;

async function post(path, body) {
  const answer = await fetch(SERVER + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ test: TESTING || undefined, ...body }), credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (answer.status === 401) { const e = new Error('ukjent'); e.gone = true; throw e; }
  if (!answer.ok) throw new Error(`tjenesten svarte ${answer.status}`);
  return answer.json();
}

const shape = (b) => b && { ...b, rows: b.rows.map((r) => ({ name: spell(r.name), ape: r.ape, points: r.points, rank: r.rank, you: Boolean(r.you) })) };

// Den spilleren som er framme, blir med på lista. Det som er tjent før dette, blir igjen på enheten.
export async function enlist() {
  if (!SERVER || !playing() || busy) return;
  const p = profile(true);
  if (p.world) return;
  busy = true;
  try {
    const { id, key } = await post('/ny', {});
    p.world = { id, key, seq: 0, out: empty() };
    keep();
    problem = false;
  } catch { problem = true; } finally { busy = false; wait = 0; seen++; }
}

// Sender det som er gjort siden sist, og får listene tilbake. Kommer ikke svaret fram, sendes det samme igjen med samme nummer, og telles bare én gang.
export async function sync() {
  const who = playing();
  const p = profile();
  if (!SERVER || !p?.world || busy) return;
  busy = true;
  const { world } = p;
  // Pakken som er på vei, legges for seg, så det som skjer imens, ikke blir borte.
  world.sent ??= { seq: world.seq + 1, loot: world.out, day: world.day?.day === dayOf() ? world.day : null };
  if (world.sent.loot === world.out) world.out = empty();
  keep();
  try {
    const got = await post('/spill', { id: world.id, key: world.key, name: p.name, ape: p.ape, ...world.sent });
    world.seq = world.sent.seq;
    delete world.sent;
    world.group = got.group?.code ?? null;
    boards = { who, week: shape(got.week), day: shape(got.day), all: shape(got.all), group: shape(got.group) };
    setWorld(boards.week.rows);
    problem = false;
    wait = EVERY;
  } catch (error) {
    if (error.gone) { delete p.world; boards = null; setWorld(null); }
    problem = true;
    wait = AFTER_ERROR;
  } finally { busy = false; keep(); seen++; }
}

// what er 'ny' for å lage en gruppe, 'ut' for å gå ut av den, eller koden til en gruppe som finnes. Svarer ja hvis det gikk.
export async function group(what) {
  const p = profile();
  if (!SERVER || !p?.world || busy) return false;
  busy = true;
  let fine = false;
  try {
    const got = await post('/gruppe', { id: p.world.id, key: p.world.key, what });
    fine = got.ok;
    p.world.group = got.code ?? null;
  } catch { problem = true; } finally { busy = false; wait = 0; seen++; }
  return fine;
}

// Tar spilleren helt bort fra tjenesten. Poengene på enheten blir.
export async function leave() {
  const p = profile();
  if (!SERVER || !p?.world || busy) return;
  busy = true;
  try {
    await post('/slett', { id: p.world.id, key: p.world.key });
    delete p.world;
    boards = null;
    setWorld(null);
    keep();
  } catch { problem = true; } finally { busy = false; seen++; }
}

export const board = (kind) => (joined() && boards?.who === playing() ? boards[kind] ?? null : null);

// Kalles i lobbyen. Midt i et spill sendes det ingenting.
export function tick(delta) {
  if (!SERVER || busy) return;
  wait -= delta;
  if (boards && boards.who !== playing()) { boards = null; setWorld(null); wait = 0; seen++; }
  if (wait > 0) return;
  if (joined()) sync();
}
