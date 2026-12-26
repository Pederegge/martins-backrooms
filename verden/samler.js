// Følger med mens du spiller, og skriver ned det du får tak i og kommer til, så det kommer med i samleboka i lobbyen.
// Alt leses av spillet utenfra, så våpnene, evnene og banene trenger ikke vite om boka. Fiendene kommer fra foe() i oppgaver.js.
import { begun, blank, note, seen, stamp } from './funn.js';
import { foundAll } from './nuggets.js';
import { stamp as bought, tell } from './oppgaver.js';
import { ALL, CHAPTERS, PRIZES, TOTAL, countAll, countOf, sizeOf } from './samlebok-liste.js';
import { goldFound } from './villfunn.js';

const EVERY = 0.5; // sekunder mellom hver gang det sjekkes
const SHARP = [[2, 'utstyr-snurr'], [4, 'utstyr-lyn']]; // deler på sverdet, og hva det kan da

const KNOWN = new Set(ALL.map((i) => i.id));

export class Collector {
  constructor(game) { Object.assign(this, { game, wait: 1, was: '', many: 0, full: null }); }

  update(delta) {
    this.wait -= delta;
    if (this.wait > 0 || !this.game.quest) return;
    this.wait = EVERY;
    this.watch();
    this.news();
  }

  watch() {
    const { game } = this;
    const { sword, kite, quest, skills } = game;
    const got = [];
    const key = quest.stage === 'strand' ? 'storm' : game.bane?.key;
    if (key) got.push(`sted-${key}`);
    if (sword?.owned) got.push('utstyr-sverd', ...SHARP.filter(([n]) => sword.power >= n).map(([, id]) => id));
    if (game.blaster?.owned) got.push('utstyr-pistol');
    for (let n = 1; n <= Math.min(4, kite?.level ?? 0); n++) got.push(`utstyr-skjold${n}`);
    if (game.bow?.owned) got.push('utstyr-bue');
    if (game.launcher?.owned || quest.chapter?.gun?.owned) got.push('utstyr-bazooka');
    if (game.loose?.held?.long) got.push('utstyr-spyd');
    if (game.banner || quest.lobby?.hammer?.side) got.push('utstyr-hammer');
    for (const id of skills?.owned?.keys() ?? []) got.push(`evne-${id}`);
    note(...got.filter((id) => KNOWN.has(id)));
  }

  // Sier fra når en premie venter eller en side er full. Alt annet står i boka når du kommer hjem.
  news() {
    let store = '';
    try { store = localStorage.getItem('chimps.toppliste')?.length ?? 0; } catch { /* da mangler pokalene */ }
    const now = `${stamp()} ${bought()} ${foundAll()} ${goldFound()} ${store}`;
    if (now === this.was) return;
    const first = this.full === null;
    this.was = now;
    const many = countAll();
    const full = CHAPTERS.filter((c) => countOf(c) >= sizeOf(c));
    if (blank()) begun(ALL.filter((i) => i.have() > 0).map((i) => i.id)); // det du hadde fra før, er ikke nytt
    if (!first) {
      if (PRIZES.some((p) => this.many < p.book && many >= p.book)) tell('A prize is waiting!\nLook in your book', true);
      for (const c of full) if (!this.full.includes(c)) tell(`${c.name} page is full!\nLook in your book`, true);
      if (many > this.many && !this.told) { this.told = true; tell('New in your book!'); }
    }
    Object.assign(this, { many, full });
  }
}

export const fresh = (item) => item.have() > 0 && !seen(item.id);
export const done = () => countAll() >= TOTAL;
