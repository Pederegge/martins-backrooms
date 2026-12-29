// Rett etter slutten viser Mango hva som er åpnet: leiren, trærne, plassen der du endrer apen din, og portalen mellom jungelen og lobbyen.
// Du flyttes i mørket mellom hvert bilde, og kan hoppe over ved å holde inne knappen, se klipp.js. Etterpå er du tilbake hos vennene dine på toppen.
import { Cuts } from './klipp.js';
import { PLACE } from './leirspeil.js';

const [DAY, NOON] = [0, 60];         // tida på døgnet nede i jungelen mens dere ser, se villnatt.js
const GATE = { x: 77, z: 93 };       // portalen, se wildMap i villmark.js

// at er øynene, to det du ser på, og high hvor høyt over bakken.
const view = (long, at, to, high, tilt, lines) => ({ long,
  go(f) { f.stand(at.x, at.z, to, tilt); f.raise(f.game.bane.earth(at.x, at.z) + high); },
  play(f) { for (const [when, text, seconds] of lines) if (f.at(when)) f.think(text, seconds); },
});

const { sin, cos } = Math;
const SHOTS = [
  view(5.5, { x: 85, z: 91 }, { x: 75, z: 77 }, 4.2, -0.24, [[0.7, 'You did it! The whole\njungle is ours now.', 3.8]]),
  view(5, { x: 71, z: 60 }, { x: 57, z: 40 }, 5, -0.1, [[0.6, 'Climb, slide, dive\nand visit the village.', 3.6]]),
  view(5, { x: PLACE.x + 4.3 * sin(PLACE.turn), z: PLACE.z + 4.3 * cos(PLACE.turn) }, PLACE, 2.9, 0.06, [[0.6, 'Change your look here,\nby the fire.', 3.4]]),
  view(9.5, { x: GATE.x - 1.2, z: GATE.z - 5.5 }, GATE, 1.3, 0, [[0.6, 'This portal goes to the lobby.\nAll the games are open!', 4], [5, 'The green portal there\nbrings you back here.', 3.6]]),
];

export class Tour extends Cuts {
  // chapter er den store jungelen. done kalles i mørket når den er slutt.
  constructor(game, chapter, done) {
    super(game, SHOTS, done);
    this.chapter = chapter;
  }

  get alone() { return false; } // Mango er med og forteller

  get mood() { return { tension: 0, heat: 0.8, hunted: false, theme: 'jungel' }; }

  play(delta) { super.play(delta); if (!this.over) this.chapter.style?.update(delta); } // tavla ved bålet er tom til den har sett deg

  arrive() {
    const { top, night } = this.chapter;
    if (top.open) { top.swap(false); night.to(DAY, NOON); }
    super.arrive();
  }
}
