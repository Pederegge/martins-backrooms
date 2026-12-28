// Husker hva du har funnet, slått og prøvd, til samleboka i lobbyen. Hva som finnes, står i samlebok-liste.js, og selve boka i samlebok.js.
// Det som alt er lagret et annet sted, som nuggets, klær og rekorder, står ikke her. Alt ligger bare i nettleseren.
import { onFresh } from './friskt.js';
import { TESTING } from './tester.js';

const STORE = `chimps.samlebok${TESTING ? '.test' : ''}`;
const words = (list) => new Set(Array.isArray(list) ? list.filter((w) => typeof w === 'string') : []);

let mine = null;
let version = 0; // går opp når noe er endret, så boka vet når den må tegnes på nytt

function read() {
  if (mine) return mine;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* da begynner boka tom */ }
  mine = { noted: words(s?.noted), seen: words(s?.seen), blank: !s };
  return mine;
}

function save() {
  version++;
  try { localStorage.setItem(STORE, JSON.stringify({ noted: [...mine.noted], seen: [...mine.seen] })); } catch { /* da huskes det bare til siden lukkes */ }
}

onFresh(() => { mine = null; version++; });
export const stamp = () => version;

// Hører på alt nytt som skrives ned. Poengene i oppgaver.js bruker den.
let hears = null;
export const onNoted = (f) => { hears = f; };
export const noted = (id) => read().noted.has(id);
export const seen = (id) => read().seen.has(id);

// Sant første gang boka brukes. Det du hadde fra før, skal ikke komme som nyheter.
export const blank = () => read().blank;
export function begun(ids) {
  for (const id of ids) read().seen.add(id);
  mine.blank = false;
  save();
}

// Skriver ned at noe er funnet. Svarer nei hvis det sto der fra før.
export function note(...ids) {
  const fresh = ids.filter((id) => !read().noted.has(id));
  if (!fresh.length) return false;
  for (const id of fresh) mine.noted.add(id);
  save();
  hears?.(fresh);
  return true;
}

// Du har sett det i boka, så merket som sier at det er nytt, kan bort.
export function look(ids) {
  const fresh = ids.filter((id) => !read().seen.has(id));
  if (!fresh.length) return;
  for (const id of fresh) mine.seen.add(id);
  save();
}
