// Strømmen hos kopiene svikter mens du leter etter Bo. Når lyset kommer tilbake, står alle fire helt inntil glasset og ser på deg. Bo også, ellers røper det hvem som er ekte (Peder 31.12.2026).
// Blir du for lenge i et rom, slår en av dem seg ut. Det første rommet er rolig, så du får lære hva du skal.
import { smooth } from './smaatt.js';

const [FIRST, REST] = [7, 19];              // sekunder i rommet før det skjer første gang, og mellom hver gang
const [OUT, BLACK, BACK] = [0.25, 1.7, 0.5]; // lampene dør, det er mørkt, og de kommer tilbake
const DEEP = 0.04;                          // så lite lys er det da
const STAYS = 5;                            // så lenge står de ved glasset etterpå
const BREAKS = 4;                           // den gangen slår en av dem seg ut
const [KNOCKS, BEAT] = [3, 0.34];

export class Blackout {
  constructor(chapter) {
    Object.assign(this, { chapter, game: chapter.game, room: null, wait: FIRST, time: -1, many: 0, knocks: 0 });
    this.game.sound.prepare('lampeknus', 'kroppsfall');
  }

  // Hvor nær glasset de står, fra 0 til 1.
  press(room, b) {
    if (room !== this.room || this.time < 0) return 0;
    return smooth(OUT, OUT + 0.4, this.time) * (1 - smooth(OUT + BLACK + STAYS, OUT + BLACK + STAYS + 1.6, this.time));
  }

  update(delta) {
    const { chapter, game } = this;
    const { head } = game;
    const near = chapter.free ? null : chapter.rooms.find((r) => r.i && r.met && !r.done && Math.hypot(r.centre.x - head.x, r.centre.z - head.z) < 8.5);
    if (near && near !== this.room && this.time < 0) Object.assign(this, { room: near, wait: FIRST, many: 0 });
    if (this.time >= 0) { this.play(delta); return; }
    if (!near || game.trip || game.scare || game.light || chapter.hunters.length || near.booths.some((b) => b.open)) return;
    this.wait -= delta;
    if (this.wait > 0 || game.note?.visible) return;
    Object.assign(this, { time: 0, knocks: 0 });
    this.many++;
    game.sound.once('lampeknus');
  }

  play(delta) {
    const { chapter, game, room } = this;
    const before = this.time;
    const t = this.time += delta;
    game.world.setPower?.(1 - (1 - DEEP) * smooth(0, OUT, t) * (1 - smooth(OUT + BLACK, OUT + BLACK + BACK, t)));
    const copies = room.booths.filter((b) => !b.real && b.ape && !b.open);
    // I mørket slår de på glasset, fra hver sin kant.
    if (this.knocks < KNOCKS && t > OUT + 0.5 + this.knocks * BEAT && copies.length) {
      const { middle } = copies[this.knocks++ % copies.length];
      game.sound.from('kroppsfall', [middle.x, 1, middle.z], { level: 1.5, rate: 1.3 + 0.1 * this.knocks, reach: 7 });
      game.shudder(0.25, 70);
    }
    if (before < OUT + BLACK && t >= OUT + BLACK && this.many === BREAKS && copies.length && !room.done) {
      const far = (b) => Math.hypot(b.middle.x - game.head.x, b.middle.z - game.head.z);
      chapter.lift(copies.reduce((a, b) => (far(b) > far(a) ? b : a))); // den lengst unna, så du rekker å løpe
    }
    if (t > OUT + BLACK + STAYS + 1.6) Object.assign(this, { time: -1, wait: REST });
  }

  dispose() { this.game.world?.setPower?.(1); }
}
