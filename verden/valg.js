// Det du kan stille på når du går inn i en portal i lobbyen: bane, tid, liv og hvor mange dere er. Figuren står i figurer.js og vanskelighetsgraden i nivaa.js.
// lett.js og modusene spør her med pick(). Er ingenting valgt, gjelder tallet som står der. Fila henter ingenting fra resten av spillet.
const STORE = 'chimps.valg';

const time = (...seconds) => ({ key: 'time', name: 'TIME', of: seconds.map((s) => [s, s < 60 ? `${s} SEC` : `${s / 60} MIN`]) });
const lives = (...counts) => ({ key: 'lives', name: 'LIVES', of: counts.map((n) => [n, String(n)]) });
const apes = (...counts) => ({ key: 'apes', name: 'OTHER APES', of: counts.map((n) => [n, n ? String(n) : 'NONE']) });

// free er det som ikke gjør runden lettere eller vanskeligere å sammenligne, så den teller på topplista likevel.
export const OPTIONS = {
  gladiator: [lives(1, 3, 5, 9), { key: 'team', name: 'YOUR TEAM', of: [[1, 'WITH YOU'], [0, 'GO ALONE']] }],
  duell: [{ key: 'map', name: 'MAP', of: [], free: true }, time(120, 240, 480), apes(1, 2, 3, 5)],
  overlev: [{ key: 'lives', name: 'HEARTS', of: [3, 5, 8].map((n) => [n, String(n)]) }],
  kokos: [time(30, 60, 120), apes(0, 1, 3)],
  ting: [{ key: 'lives', name: 'HEARTS', of: [1, 3, 5].map((n) => [n, String(n)]) }, apes(4, 5)],
  monsteret: [{ key: 'rounds', name: 'ROUNDS', of: [2, 4, 6].map((n) => [n, String(n)]) }],
  uendelig: [time(60, 100, 180), lives(1, 3, 5, 9)],
  bossjakt: [lives(1, 3, 5, 9)],
  ettliv: [],
};

const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } };
let mine = read();
let company = false;

const optionOf = (mode, key) => OPTIONS[mode]?.find((o) => o.key === key);

// Er dere flere i rommet, gjelder de vanlige reglene, ellers ville dere spilt med hver deres tid og liv.
export function together(on) { company = on; }
export const inCompany = () => company;

// Det du har valgt, eller usual når du ikke har valgt noe.
export function pick(mode, key, usual) {
  const got = mine[mode]?.[key];
  return company || got === undefined || !optionOf(mode, key)?.of.some(([v]) => v === got) ? usual : got;
}

export function put(mode, key, value) {
  mine = { ...mine, [mode]: { ...mine[mode], [key]: value } };
  try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da gjelder det til siden lukkes */ }
}

// Alt i denne modusen er som vanlig igjen.
export function usual(mode) {
  const { [mode]: gone, ...rest } = mine;
  mine = rest;
  try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da gjelder det til siden lukkes */ }
}

// Teller runden på topplista? Det gjør den når alt som betyr noe for poengene, er som vanlig.
const NORMAL = {}; // det vanlige tallet for hvert valg, meldt inn av den som bruker det
export function normal(mode, key, value) { (NORMAL[mode] ??= {})[key] = value; return value; }
export const normalOf = (mode, key) => NORMAL[mode]?.[key];
export const counts = (mode) => (OPTIONS[mode] ?? []).every((o) => o.free || pick(mode, o.key, normalOf(mode, o.key)) === normalOf(mode, o.key));
