// Det alle oppdragene i jungelen har felles. Hvert oppdrag arver Favour og fyller inn det som er eget.
import { rollC as roll } from './smaatt.js';

export class Favour {
  constructor(kit, seed) { Object.assign(this, { kit, seed, got: new Set(), time: 0, over: false }); }

  get id() { return this.constructor.id; }

  begin() {}
  update() {}
  took() {}        // noe er funnet eller levert
  note() {}        // noe som skjer akkurat nå, hos deg eller en venn
  use() { return false; } // A, eller F på skjerm. Får det som står i tip
  end() {}

  get says() { return 'Thank you! Hurry!'; }        // det apen sier når du sier ja
  get brief() { return null; }                       // det du får vite like etter
  get thanks() { return 'Mission done!'; }
  get many() { return 1; }
  get complete() { return this.got.size >= this.many; }
  get progress() { return `${Math.min(this.got.size, this.many)} of ${this.many}`; }
  get stage() { return this.got.size; }              // når dette endres, kommer skiltet fram
  get goal() { return null; }                        // dit ildfluene viser
  get known() { return false; }                      // vet du hvor det er, viser de vei med en gang

  // Tilfeldig, men likt hos alle på laget.
  rnd(n) { return roll(this.seed * 0.137 + n * 7.31 + 1); }
  draw(list, n) { return list.map((x, i) => [this.rnd(i), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map(([, x]) => x); }
}
