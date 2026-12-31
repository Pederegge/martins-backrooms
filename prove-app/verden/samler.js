// Følger med mens du spiller, og skriver ned det du får tak i og kommer til, så det kommer med i samleboka i lobbyen.
// Alt leses av spillet utenfra, så våpnene, evnene og banene trenger ikke vite om boka. Fiendene kommer fra foe() i oppgaver.js.
import { begun, blank, note, seen, stamp } from './funn.js';
import { foundAll } from './nuggets.js';
import { stamp as bought, tell } from './oppgaver.js';
import { ALL, CHAPTERS, KNOWN, PRIZES, TOTAL, countAll, countOf, sizeOf } from './samlebok-liste.js';
import { goldFound } from './villfunn.js';

const EVERY = 0.5; // sekunder mellom hver gang det sjekkes
const SHARP = [['spinAt', 'utstyr-snurr'], ['stormAt', 'utstyr-lyn']]; // så mange deler må sverdet ha, og hva det kan da

export class Collector {
  constructor(game) { Object.assign(this, { game, wait: 1, was: '', many: 0, full: null }); }

  update(delta) {
    this.wait -= delta;
    if (this.wait > 0 || !this.game.quest) return;
    this.wait = EVERY;
    this.watch();
    if (!this.game.feeling?.hunted) this.news(); // ikke midt i en kamp
  }

  watch() {
    const { game } = this;
    const { sword, kite, quest, skills } = game;
    const got = [];
    const key = quest.stage === 'strand' ? 'storm' : game.bane?.key;
    if (key) got.push(`sted-${key}`);
    if (sword?.owned) got.push('utstyr-sverd', ...SHARP.filter(([n]) => sword.power >= game[n]).map(([, id]) => id));
    if (game.blaster?.owned) got.push('utstyr-pistol', ...Object.keys(game.blaster.extra).filter((k) => game.blaster.extra[k] > 0).map((k) => `utstyr-${k}`));
    for (let n = 1; n <= Math.min(4, kite?.level ?? 0); n++) got.push(`utstyr-skjold${n}`);
    if (game.bow?.owned) got.push('utstyr-bue');
    if (game.launcher?.owned || quest.chapter?.gun?.owned) got.push('utstyr-bazooka');
    if (game.loose?.held?.long) got.push('utstyr-spyd');
    if (game.banner || quest.lobby?.hammer?.side) got.push('utstyr-hammer');
    for (const id of skills?.owned?.keys() ?? []) got.push(`evne-${id}`);
    this.story(got, quest);
    if (quest.chapter) this.places(got, quest.chapter, key);
    note(...got.filter((id) => KNOWN.has(id)));
  }

  // Skattene i historien.
  story(got, quest) {
    for (const { kind, id, taken } of quest.items) if (taken) got.push(id === undefined ? `skatt-${kind}` : `skatt-${kind}-${id}`);
    if (quest.core) got.push('skatt-kjerne');
    for (const i of quest.dive?.found ?? []) got.push(`skatt-perle-${i}`);
    if (quest.dive && quest.dive.found.size >= quest.dive.many) got.push('monster-aal');
  }

  // Det som bare finnes på én bane: ting å kaste og slå med, dyrene og det du bygger.
  places(got, chapter, key) {
    const { throwing, guards, gathering, archery, critters, hut } = chapter;
    if ((throwing?.thrown ?? chapter.nuts?.thrown) > 0) got.push(key === 'ruinbyen' ? 'utstyr-stein' : 'utstyr-kokos');
    if (chapter.top?.out) got.push('sted-krone');
    if (chapter.pipe?.owned || chapter.arms?.pipe?.owned) got.push('utstyr-ror');
    if (key === 'oya') {
      if (chapter.owned) got.push('utstyr-busk');
      if (guards?.some((g) => !g.up)) got.push('monster-vakt');
    }
    if (gathering?.tool.visible) got.push(gathering.sharp ? 'utstyr-steinspyd' : 'utstyr-klubbe');
    if (archery?.drawn) got.push('utstyr-bambusbue');
    for (const a of critters?.animals ?? []) if (a.loved > 0) got.push(`dyr-${a.kind}`);
    if (critters?.eel.loved > 0) got.push('dyr-noodle');
    for (const p of hut?.parts.values() ?? []) if (p.born >= 0) got.push(`del-${p[0]}`); // de som sto der fra før, har du ikke bygget
  }

  // Sier fra når en premie venter eller en side er full. Alt annet står i boka når du kommer hjem.
  news() {
    const { quest } = this.game;
    if (quest?.finale) return; // ikke midt i en film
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
