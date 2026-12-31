// Henter filene til den neste banen i historien mens du spiller den du er i. Da slipper du å stå i mørket og vente på nettet.
// Filene legges bare i minnet til nettleseren. Listene lages av verktoy/filer.cjs.
import { sameJson } from './samme.js';
import { lighter } from './svake.js';

const NEXT = { jungel: 'martins-kart', 'martins-kart': 'havet', havet: 'bum', bum: 'ruinbyen', ruinbyen: 'oya', oya: 'kopiene', kopiene: 'arena', arena: 'romskip', romskip: 'jungel' };
const WAIT = 25;   // sekunder på banen før vi begynner, så det du er midt i, går foran
const FIRST = 50;  // det samme i jungelen i starten, der den første nedlastingen skal være liten
const AT_ONCE = 2; // så mange filer om gangen
const AT_FRONT = 4; // og så mange mens forsiden er åpen

const fetched = new Set();

// Hvor går turen videre herfra? I lobbyen vet vi det ikke før du har begynt på historien.
function nextFrom(game) {
  const { quest } = game;
  if (quest?.finale?.part === 'lek') return quest.finale.titled ? null : 'jungel';
  if (quest?.single || (game.bane?.key === 'martins-kart' && !quest?.started)) return null;
  return NEXT[game.bane?.key] ?? null;
}

// Det som trengs før startmenyen, hentes mens forsiden er åpen. stop svarer sant når spillet har begynt, for da henter det resten selv.
export async function fetchStart(stop) {
  if (navigator.connection?.saveData) return;
  const { start } = await sameJson(new URL('./rom/filer.json', import.meta.url));
  const next = async () => {
    while (start.length && !stop() && navigator.onLine !== false) {
      try { await (await fetch(lighter(new URL(`../${start.shift()}`, import.meta.url).href), { priority: 'low' })).blob(); } catch { /* da hentes den når spillet starter */ }
    }
  };
  await Promise.all(Array.from({ length: AT_FRONT }, next));
}

export class Ahead {
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.busy = 0;
    this.list = [];
  }

  update(delta) {
    const { game } = this;
    if (game.trip && game.trip.kind !== 'slutt') return; // på reise har den nye banen nettet for seg selv
    const next = nextFrom(game);
    if (next !== this.next) { this.next = next; this.time = 0; this.list = []; this.asked = false; }
    if (!next || (this.time += delta) < (next === 'jungel' && game.bane?.key !== 'romskip' ? FIRST : WAIT)) return;
    if (!this.asked) {
      this.asked = true;
      if (navigator.connection?.saveData) return;
      sameJson(new URL('./rom/filer.json', import.meta.url)).then((all) => { if (this.next === next) this.list = all[next].filter((file) => !fetched.has(file)); }, () => {});
    }
    while (this.busy < AT_ONCE && this.list.length && navigator.onLine !== false) this.take(this.list.shift());
  }

  async take(file) {
    this.busy++;
    fetched.add(file);
    try { await (await fetch(lighter(new URL(`../${file}`, import.meta.url).href), { priority: 'low' })).blob(); } catch { fetched.delete(file); } // da hentes den når du kommer fram
    this.busy--;
  }
}
