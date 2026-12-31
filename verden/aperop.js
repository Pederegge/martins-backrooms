// Aperop langt borte. Hver venn har sin egen lyd: Pip piper, Bo brummer lavt, og Kiki synger halvparten av en melodi.
// Følger du dem, finner du noe. Fra gresset og utover er noen av dem kopier, og de høres helt like ut hver gang.
import { gap } from './smaatt.js';

const FIRST = 40;            // sekunder på banen før det første
const EVERY = [130, 220];    // og mellom dem. Oftere enn dette ble det mas
const FAINT = 0.6;           // og så svakt er det
const AWAY = [9, 24];        // så langt unna høres det ut, i meter
const FAKE = 0.4;            // så ofte er det en kopi på gresset
const SOUND = { scarf: 'apeop-bo', acorn: 'apeop-pip', flower: 'apeop-kiki', glasses: 'apeop-pip' };
const WHO = { 'apeop-pip': 'Pip', 'apeop-bo': 'Bo', 'apeop-kiki': 'Kiki' };
const ALL = ['apeop-pip', 'apeop-bo', 'apeop-kiki'];

export class FarCalls {
  constructor(quest) {
    Object.assign(this, { quest, game: quest.game, wait: FIRST, fake: null });
    this.game.sound.prepare(...ALL);
  }

  // Hvor det ropes fra, og av hvem. Er det ingenting å finne, er det stille.
  source() {
    const { quest } = this;
    const { key } = quest.bane;
    if (key === 'bum' && quest.traps.length && Math.random() < FAKE) {
      const h = this.fake ??= quest.traps[Math.floor(Math.random() * quest.traps.length)];
      return { name: 'apeop-bo', at: { x: 2 * h.x + h.w, z: 2 * h.y + h.h }, same: true };
    }
    if (key === 'oya') return quest.chapter?.cage?.freed ? null : { name: 'apeop-pip', at: quest.chapter?.cage };
    const next = quest.traces?.traces.find((t) => SOUND[t.kind] && (!t.found || t.memory));
    return next ? { name: SOUND[next.kind], at: next.mesh.position } : null;
  }

  // I lobbyen roper Kiki utenfor døra. De to andre er langt borte.
  beckon(at) {
    const name = 'apeop-kiki';
    this.game.sound.from(name, at, { level: 1.1, rate: 0.94 + 0.12 * Math.random(), reach: 7 });
    this.wait = Math.max(this.wait, FIRST);
    this.last = name;
  }

  update(delta) {
    const { game } = this;
    if (game.under || game.hunted || (game.hunters ?? []).some((h) => h.state === 'jager')) { this.wait = Math.max(this.wait, 8); return; }
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = EVERY[0] + (EVERY[1] - EVERY[0]) * Math.random();
    const from = this.source();
    if (!from?.at || Number.isNaN(from.at.x)) return;
    const { head } = game;
    const far = gap(from.at, head) || 1;
    const go = Math.min(AWAY[1], Math.max(AWAY[0], far)) / far;
    // En kopi er lik hver gang. En venn er det aldri.
    const rate = from.same ? 1 : 0.94 + 0.12 * Math.random();
    game.sound.from(from.name, [head.x + (from.at.x - head.x) * go, head.y + 1, head.z + (from.at.z - head.z) * go], { level: FAINT * (from.same ? 1 : 0.8 + 0.4 * Math.random()), rate, reach: 8 });
    this.last = from.name;
    // Første gang på banen sier Mango hvem det er, ellers tror du at det er Mango som skriker (Peder 31.12).
    if (!this.named && !game.mate?.caged && !game.note.visible && !game.trip) { this.named = true; setTimeout(() => { if (game.quest === this.quest && !game.note.visible) game.say(`Did you hear that?\nIs it ${WHO[from.name]}?`, 3); }, 1400); }
  }
}
