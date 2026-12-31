// Entreen i Gladiator. Når noen har sendt et monster fra mobilen, dempes lyset, porten åpnes, og et skilt sier hvem som sendte det.
// Monsteret venter bak porten til lyset er nede, se muster i jaktspill.js. Lyset går rolig ned og opp igjen, aldri i blink.
// Navnet kommer ferdig fra appen (show.sender). Ingen kan skrive noe selv, og mangler det, står det YOUR PRODUCER.
import { nameFor } from './fiendenavn.js';
import { KINDS } from '../monstre/monster.js';
import { MOODS } from './lysbaand.js';
import * as style from './tavlestil.js';

const BOSS = 2.4;                  // sjefen lar vente på seg. Slaget i musikken faller idet porten går opp
const [HOLD, SHORT] = [1.35, 0.8]; // sekunder i mørket før den kommer, og når andre alt er oppe
const SHOWS = 4.4;                 // så lenge henger skiltet
const RISES = 2.1;                 // og fra da av kommer lyset tilbake
const [DEEP, LIGHTLY] = [1, 0.5];  // hvor mørkt det blir, og når du alt er i kamp
const NEAR = 2.6;                  // står du nærmere stedet enn dette når den skal opp, kommer den et annet sted
const BRED = { kjempe: 'GIANT', rask: 'FAST', lyser: 'GLOWING', gull: 'GOLDEN' };
const RED = MOODS.at(-1)[2];

export class Entrance {
  constructor(chapter, band) {
    Object.assign(this, { chapter, band, game: chapter.game });
    this.reset();
  }

  reset() { Object.assign(this, { now: null, sent: null, boss: null, due: [], extra: 0, late: null, up: new Set(), dusk: 0 }); this.band.wants = 0; }

  // Hvem som står på skiltet. Uten Produsent er det ingen.
  get sender() { const { booker } = this.chapter; return booker ? String(booker.show?.sender ?? 'YOUR PRODUCER').toUpperCase().slice(0, 28) : null; }

  // En bølge begynner. Valget til Produsenten ligger fortsatt i next da.
  opens(chief, huge = null) {
    const { booker } = this.chapter;
    const next = booker?.next;
    this.sent = next?.v?.length ? { kinds: new Set(next.v), strain: next.s } : null;
    this.boss = chief ? { kind: chief.kind, sent: next?.b === chief.kind } : null;
    Object.assign(this, { due: [], extra: booker?.extra ?? 0 });
    this.up = new Set(this.chapter.game.monsters.filter((m) => m.away <= 0));
    // De største reiser seg med en gang, og de har sin egen måte å komme på.
    if (this.boss && huge) { this.begin({ ...this.boss, boss: true }, huge, 0); this.boss = null; }
  }

  // Skal lyset ned for denne? Hver bølge har én slik, og så er det én for bossen og én for hver ekstra som blir sendt.
  expects(kind) {
    if (this.boss?.kind === kind) { const { boss } = this; this.boss = null; return { ...boss, boss: true }; }
    const i = this.due.indexOf(kind);
    if (i >= 0) { this.due.splice(i, 1); return { kind, sent: true, extra: true }; }
    if (!this.sent?.kinds.has(kind)) return null;
    const { strain } = this.sent;
    this.sent = null;
    return { kind, sent: true, strain };
  }

  // Porten er stengt til lyset er nede.
  get holding() { return Boolean(this.now?.waits && this.now.time < this.now.hold); }

  // Stedet som ble valgt da lyset gikk ned.
  kept(kind) {
    const { now, game } = this;
    if (!now?.waits || now.kind !== kind) return null;
    now.waits = false;
    const { door, spot } = now;
    return door || Math.hypot(spot.x - game.head.x, spot.z - game.head.z) > NEAR ? { door, spot } : null;
  }

  // muster i jaktspill.js har funnet et sted til den neste. Svarer ja når den må vente til lyset er nede.
  takes(kind, door, spot = null) {
    if (this.now?.waits) return false;
    const who = this.expects(kind);
    if (!who) return false;
    const busy = this.game.monsters.some((m) => m.away <= 0 && m.root.visible);
    this.begin(who, door ?? spot, who.boss ? BOSS : busy ? SHORT : HOLD, busy);
    Object.assign(this.now, { waits: true, door, spot });
    return true;
  }

  begin(who, at, hold, busy = false) {
    const { game, band, sender } = this;
    const { x, z } = at ?? { x: band.middle, z: band.middle - 1 };
    this.now = { ...who, time: 0, hold, x, z, deep: busy ? LIGHTLY : DEEP };
    const called = `${BRED[who.strain] ?? ''} ${nameFor({ name: who.kind, kind: KINDS[who.kind] ?? { title: this.chapter.titleOf(who.kind) } }).replace(/^The /, '')}`.trim().toUpperCase();
    const mine = who.sent && sender;
    this.now.top = mine ? `${sender} SENT ${who.extra ? 'ONE MORE' : 'THIS'}` : called;
    band.announce(this.now.top, mine ? called : 'BOSS FIGHT', who.boss ? RED : style.SUN);
    band.raise(game.head, { x, z });
    band.wants = 1;
    game.world.arena?.hush(hold + 0.3);
    game.world.arena?.react('gisp');
    if (who.boss) { this.now.slam = hold || BOSS; game.sound?.mark('inn', this.now.slam); game.sound?.makeRoom(this.now.slam - 0.02, 0.4); }
    game.sound?.from('porttung', [x, 1.5, z], { level: 1.5, rate: 0.62, reach: 16 });
    game.flat('dyp', 0.7, 0.8);
    game.shudder(0.35, 260);
  }

  update(delta) {
    const { game, chapter, now, band } = this;
    const { booker } = chapter;
    // Produsenten sendte en ekstra midt i bølgen. asked er hvem det er.
    // Hos de andre på laget kommer køen litt etter, så der ventes det et øyeblikk.
    if (booker && booker.extra > this.extra) this.late = chapter.net.follows ? 0.6 : 0;
    this.extra = booker?.extra ?? 0;
    if (this.late !== null && (this.late -= delta) <= 0) { this.late = null; if (game.queue.length) this.due.push(booker?.asked ?? game.queue.at(-1)); }
    // Hos dem som ikke leder, kommer monstrene av seg selv. Da vises skiltet idet den reiser seg.
    for (const m of game.monsters) {
      if (m.away > 0) { this.up.delete(m); continue; }
      if (this.up.has(m)) continue;
      this.up.add(m);
      if (!chapter.net.follows || this.now) continue;
      const who = this.expects(m.name);
      if (who) this.begin(who, m.hunter, 0, true);
    }
    const { arena } = game.world;
    if (now) {
      now.time += delta;
      const past = now.time - now.hold;
      if (now.slam && !now.drawn && now.time > now.slam - 1.2) { now.drawn = true; arena?.voices?.gasp(); }
      if (now.slam && !now.hushed && now.time > now.slam - 0.6) { now.hushed = true; game.sound?.makeRoom(0.58, 0.1); }
      if (now.slam && now.time > now.slam + 0.25 && !now.cheered) game.sound?.shine('stor', 24);
      if ((now.slam ? now.time - now.slam : past) > 0.25 && !now.cheered) { now.cheered = true; chapter.cheer(4); }
      if (past > SHOWS - HOLD || chapter.state !== 'slag') band.wants = 0;
      if (past > SHOWS || chapter.state !== 'slag') this.now = null;
    }
    const dark = now && now.time < Math.max(now.hold + 0.5, RISES) && chapter.state === 'slag' ? now.deep : 0;
    this.dusk += (dark - this.dusk) * (1 - Math.exp(-delta * (dark ? 4.5 : 1.8)));
    game.world.dimmed = this.dusk;
    if (arena) { arena.spotlights.aim = dark ? now : null; arena.spotlights.dusk = this.dusk; }
  }

  dispose() {
    this.game.world.dimmed = 0;
    const lamps = this.game.world.arena?.spotlights;
    if (lamps) Object.assign(lamps, { aim: null, dusk: 0 });
  }
}
