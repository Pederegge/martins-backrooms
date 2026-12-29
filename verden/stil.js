// Stilen din: fargen på pelsen, mønsteret, ansiktsmalingen, hodet og rollen din. Du endrer den ved leirbålet i jungelen, se leirspeil.js.
// Den følger deg overalt, og vennene i rommet ser den. Det meste er gratis, og ingenting av det gjør deg sterkere. Spesialpelsene koster poeng, se slot mark i varer.js. Malingen er i monstre/drakt.js.
import { onFresh } from './friskt.js';
import { TESTING } from './tester.js';

const STORE = `chimps.stil${TESTING ? '.test' : ''}`;
export const SLOTS = 6; // så mange stiler kan lagres. Ved leirbålet er det plass til de tre første, i den store butikken til alle

// Det første i hver liste er slik apen er fra før. rgb er fargen i lyset, ikke på skjermen.
export const STYLE = {
  fur: [
    { id: null, name: 'My own' }, { id: 'red', name: 'Red', rgb: [0.62, 0.035, 0.03] }, { id: 'orange', name: 'Orange', rgb: [0.85, 0.23, 0.02] }, { id: 'yellow', name: 'Yellow', rgb: [0.85, 0.55, 0.04] },
    { id: 'green', name: 'Green', rgb: [0.06, 0.4, 0.07] }, { id: 'mint', name: 'Mint', rgb: [0.2, 0.7, 0.48] }, { id: 'sky', name: 'Sky', rgb: [0.12, 0.46, 0.85] }, { id: 'purple', name: 'Purple', rgb: [0.26, 0.07, 0.62] },
    { id: 'pink', name: 'Pink', rgb: [0.85, 0.16, 0.42] }, { id: 'white', name: 'White', rgb: [0.78, 0.8, 0.84] }, { id: 'grey', name: 'Grey', rgb: [0.18, 0.2, 0.23] }, { id: 'black', name: 'Black', rgb: [0.025, 0.026, 0.034] }, { id: 'brown', name: 'Brown', rgb: [0.2, 0.085, 0.03] },
  ],
  mark: [{ id: null, name: 'None' }, { id: 'stripes', name: 'Tiger' }, { id: 'spots', name: 'Leopard' }, { id: 'socks', name: 'Socks' }, { id: 'rainbow', name: 'Rainbow' }, { id: 'glow', name: 'Glow dots' }, { id: 'zebra', name: 'Zebra' }, { id: 'frost', name: 'Frost' }, { id: 'lava', name: 'Lava' }, { id: 'alien', name: 'Alien' }],
  paint: [{ id: null, name: 'None' }, { id: 'warrior', name: 'Warrior' }, { id: 'hearts', name: 'Hearts' }, { id: 'star', name: 'Star' }, { id: 'bandit', name: 'Bandit' }, { id: 'clown', name: 'Clown' }, { id: 'cat', name: 'Cat' }],
  head: [{ id: null, name: 'Normal' }, { id: 'big', name: 'Big', size: 1.28 }, { id: 'huge', name: 'Huge', size: 1.6 }, { id: 'tiny', name: 'Tiny', size: 0.74 }],
  role: [null, 'Chief', 'Explorer', 'Cook', 'Guard', 'Doctor', 'Sheriff', 'Hero', 'Villain', 'King', 'Queen', 'Wizard', 'Pirate', 'Mom', 'Dad', 'Baby', 'Pet', 'Robot', 'Ghost', 'Teacher'].map((name) => ({ id: name?.toLowerCase() ?? null, name: name ?? 'None' })),
};
const KEYS = Object.keys(STYLE);
const find = (key, id) => STYLE[key].find((one) => one.id === id) ?? STYLE[key][0];

// Bare det som finnes, slipper gjennom, enten det kommer fra lagringen eller fra en venn.
export const fitting = (s) => Object.fromEntries(KEYS.map((key) => [key, find(key, s?.[key] ?? null).id]));

let mine = null;
function read() {
  if (mine) return mine;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* da er du som før */ }
  mine = { now: fitting(s?.now), looks: Array.from({ length: SLOTS }, (_, i) => (s?.looks?.[i] && typeof s.looks[i] === 'object' ? s.looks[i] : null)) };
  return mine;
}
// Er dette et av mønstrene du bruker eller har lagret? Regnbuen og prikkene var gratis til 29.12.2026, og de som brukte dem, beholder dem.
export const uses = (mark) => read().now.mark === mark || read().looks.some((look) => look?.mark === mark);
function keep() { try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da gjelder valget bare til du lukker spillet */ } }
onFresh(() => { mine = null; });

export const styled = () => read().now;
export function restyle(change) { read().now = fitting({ ...mine.now, ...change }); keep(); }
// De lagrede stilene. Hva som er i en, bestemmer helstil.js.
export const looks = () => read().looks;
export function keepLook(i, look) { read().looks[i] = look; keep(); }

// Det skyggeleggeren trenger, og størrelsen på hodet.
export function paintOf(style) {
  const { fur, mark, paint, head } = fitting(style);
  const nr = (key, id) => STYLE[key].findIndex((one) => one.id === id);
  return { dye: [...(find('fur', fur).rgb ?? [0, 0, 0]), fur ? 1 : 0], mark: [nr('mark', mark), nr('paint', paint)], head: find('head', head).size ?? 1 };
}
export const roleOf = (style) => { const { role } = fitting(style); return role ? find('role', role).name.toUpperCase() : null; };
