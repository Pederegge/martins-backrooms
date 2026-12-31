// Spillerne du har blokkert. Lista ligger på brillene og følger kontoen, se flytting.js. Rommet får den når du går inn, og husker den ikke etterpå.
// key er et merke rommet lager av kontoen til den andre. Det sier ikke hvem det er. name er de tre tallene i navnet, se satser.js.
import { isName, spell } from './satser.js';
import { TESTING } from './tester.js';

const STORE = `chimps.sperret${TESTING ? '.test' : ''}`;
const MOST = 30;            // den samme som i tjeneste/rom/rom.js

export function blocked() {
  try {
    const all = JSON.parse(localStorage.getItem(STORE));
    return Array.isArray(all) ? all.filter((b) => /^[0-9a-z]{1,12}$/.test(b?.key) && isName(b.name)).slice(-MOST) : [];
  } catch { return []; }
}
const keep = (all) => { try { localStorage.setItem(STORE, JSON.stringify(all.slice(-MOST))); } catch { /* da gjelder det bare til dere går ut */ } };

export const called = (b) => spell(b.name);
export const unblock = (key) => keep(blocked().filter((b) => b.key !== key));
export const block = ({ key, name }) => keep([...blocked().filter((b) => b.key !== key), { key, name }]);
