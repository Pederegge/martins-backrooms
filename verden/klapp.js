// Klappespillet. Du klapper to ganger, og en venn svarer med ett klapp. En kopi gjentar bare det du gjorde.
// I brillene slår du hendene sammen, og på skjermen trykker du K. Den som spør, kaller update én gang i hvert bilde og ser på twice.

const [NEAR, APART] = [0.2, 0.27]; // så nær må kontrollerne være for at det er et klapp, og så langt fra hverandre før det neste. De er tykke, så hendene møtes aldri helt
const FAST = 0.55;                 // og så fort må de gå mot hverandre, i meter i sekundet
const BOTH = 1.4;                  // så lenge etter det første klappet kan det andre komme
const KEY = 0.3;                   // sekunder mellom de to når du trykker på tasten

export class Claps {
  constructor(game) {
    Object.assign(this, { game, twice: false, ever: false, since: 9, was: null, open: true, fast: 0, next: 0, down: false });
    game.sound?.prepare?.('klapp', 'klapp-2');
  }

  // twice er sann bare i det bildet det andre klappet kommer.
  update(delta) {
    const { game } = this;
    this.twice = false;
    this.since += delta;
    if (this.next > 0 && (this.next -= delta) <= 0) this.hit();
    if (game.inVR) { this.feel(delta); return; }
    const down = game.keys.has('KeyK');
    if (down && !this.down && !(this.next > 0)) { this.since = 9; this.hit(); this.next = KEY; }
    this.down = down;
  }

  // Avstanden måles mellom hendene slik du holder dem i stua, for armene i spillet er lengre.
  feel(delta) {
    const { game } = this;
    const { L, R } = game.held ?? {};
    if (!L || !R || game.arms?.climbing) { this.was = null; return; }
    const far = L.position.distanceTo(R.position);
    // Den raskeste farten i det siste, for i det hendene møtes, stopper de.
    this.fast = Math.max(this.fast * Math.exp(-delta * 9), this.was === null ? 0 : (this.was - far) / Math.max(delta, 0.004));
    this.was = far;
    if (far > APART) this.open = true;
    if (!this.open || far > NEAR || this.fast < FAST) return;
    this.open = false;
    this.fast = 0;
    this.hit();
  }

  hit() {
    const { game } = this;
    const { x, y, z } = game.head;
    const { forward: f } = game;
    game.sound?.from('klapp', [x + 0.4 * f.x, y - 0.25, z + 0.4 * f.z], { level: 0.8, rate: 0.96 + 0.08 * Math.random(), reach: 3 });
    game.shudder?.(0.5, 45);
    this.twice = this.since < BOTH;
    this.since = this.twice ? 9 : 0;
    this.ever ||= this.twice;
  }
}

// Ber en ape klappe. times er hvor mange ganger, og wait sekundene den tenker seg om først.
export function answer(mate, { times = 1, wait = 0.5 } = {}) {
  mate.begin('clap', { length: wait + 0.45 * times + 0.7, times, wait });
}
