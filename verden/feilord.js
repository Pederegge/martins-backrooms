// Det en melding om feil kan inneholde. Både spillet (varsel.js) og tjenesten (tjeneste/feil.js) bruker denne, så ingenting annet kan sendes eller lagres.
export const REASONS = {
  bilde: 'The picture stops',
  fast: 'I am stuck',
  lyd: 'The sound is wrong',
  rart: 'Something looks wrong',
  kvalm: 'I feel dizzy or sick',
  annet: 'Something else',
};
export const FAULT = 'feil'; // spillet meldte fra selv
export const MACHINES = ['quest3', 'quest3s', 'quest2', 'questpro', 'quest', 'mac', 'windows', 'mobil', 'linux', 'annet'];
export const LONGEST = 160; // tegn av selve feilen

// Hva slags maskin det er, og ikke mer enn det.
export function machineOf(agent) {
  const quest = agent.match(/Quest ?(3S|3|2|Pro)?/i);
  if (quest) return `quest${(quest[1] ?? '').toLowerCase()}`;
  if (/iPhone|iPad|Android/i.test(agent)) return 'mobil';
  if (/Macintosh/i.test(agent)) return 'mac';
  if (/Windows/i.test(agent)) return 'windows';
  return /Linux/i.test(agent) ? 'linux' : 'annet';
}

// Feilen uten det som kan si noe om hvem det er: adresser blir til filnavnet, og tekst i anførselstegn, e-post og lange tall blir borte.
export function clean(text) {
  return String(text)
    .replace(/(?:https?|wss?|blob|file|data):\S*/gi, (url) => url.match(/([\w.-]+\.(?:js|glb|webp|mp3|wav|flac|json))(?:\?[^\s:)]*)?(:\d+)?/i)?.slice(1).filter(Boolean).join('') ?? '(address)')
    .replace(/"[^"]*"?|“[^”]*”?|`[^`]*`?/g, '"…"')
    .replace(/\S+@\S+/g, '(mail)')
    .replace(/(\.\w+):(\d{1,5})\b/g, (_, end, line) => `${end}:${[...line].map((d) => String.fromCharCode(0xe000 + Number(d))).join('')}`) // linjenummeret skal stå
    .replace(/\d{3,}/g, '#')
    .replace(/[\ue000-\ue009]/g, (d) => d.charCodeAt(0) - 0xe000)
    .replace(/[^\x20-\x7e…]+/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, LONGEST);
}

// Meldingen slik den kan lagres, eller null når den ikke er en av våre.
export function checked(m) {
  if (!m || typeof m !== 'object') return null;
  const { version, place, machine, vr, what, text } = m;
  if (!(what === FAULT || Object.hasOwn(REASONS, what)) || !MACHINES.includes(machine) || typeof vr !== 'boolean') return null;
  if (typeof place !== 'string' || !/^[a-z-]{1,24}$/.test(place)) return null;
  if (typeof version !== 'string' || !/^(?:\d{4}-\d\d-\d\dT\d\d:\d\d)?$/.test(version)) return null;
  return { version, place, machine, vr, what, text: typeof text === 'string' ? clean(text) : '' };
}
