// Stemmen til Mimicen. Den kommer mot deg med en stemme den har kopiert, forvrengt og hakkete.
// Etter ti sekunder klarer den ikke å holde på den lenger, og da hører du den som egentlig snakker.
// Lydene lages med verktoy/mimic.py, og stemmene er kunstige.

export const BORROWED = 10;      // sekunder den holder på den kopierte stemmen
const LONGEST = 2.4;             // den lengste setningen, så den er ferdig før stemmen ryker
const SWITCH = 5.5;              // så lenge er det stille etter at stemmen har skiftet, i sekunder fra skiftet begynner
const PAUSE = [2.8, 3.6];        // fra én setning til den neste, med kopiert stemme
const SLOW = [5, 8];             // og med dens egen
const LOOSE = 4;                 // så mange setninger finnes det av hver
const TRUE = 4;
const GLASS = 5;
export const TRAPPED = 2;
const CASTS = ['a', 'b'];

const upTo = (n) => Array.from({ length: n }, (_, i) => i + 1);
const between = ([a, b]) => a + Math.random() * (b - a);
const shuffled = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

// Alle lydene, så de kan hentes før de trengs.
export const WORDS = [
  ...CASTS.flatMap((c) => [...upTo(GLASS).map((i) => `mimic-glass${i}-${c}`), ...upTo(LOOSE).map((i) => `mimic-ute${i}-${c}`), `mimic-skifte-${c}`]),
  ...upTo(TRUE).map((i) => `mimic-egen${i}`), ...upTo(TRAPPED).map((i) => `mimic-fanget${i}`),
];

export class Mimic {
  // cast er hvilken stemme den har stjålet.
  constructor(cast) {
    Object.assign(this, { cast, time: 0, wait: 0.15, left: [3, 2] }); // først «It's me. Your friend.», så «Don't run.»
  }

  get own() { return this.time >= BORROWED; }

  // Navnet på det den sier nå, eller null. Er den svimmel, sier den ingenting nytt, men stemmen ryker likevel når tiden er ute.
  next(delta, able = true) {
    const borrowed = !this.own;
    this.time += delta;
    this.wait -= delta;
    if (borrowed && this.own) {
      this.left = [];
      this.wait = SWITCH;
      return `mimic-skifte-${this.cast}`;
    }
    if (!able || this.wait > 0 || (borrowed && this.time > BORROWED - LONGEST)) return null;
    if (!this.left.length) this.left = shuffled(upTo(borrowed ? LOOSE : TRUE));
    this.wait = between(borrowed ? PAUSE : SLOW);
    const i = this.left.pop();
    return borrowed ? `mimic-ute${i}-${this.cast}` : `mimic-egen${i}`;
  }

  // Den ble avbrutt, og trenger litt tid før den prøver igjen.
  pause() { this.wait = Math.max(this.wait, 1.5); }
}
