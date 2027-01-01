// Rett etter slutten viser Mango hva som er åpnet: leiren, trærne, plassen der du endrer apen din, og portalen mellom jungelen og lobbyen.
// Du flyttes i mørket mellom hvert bilde, og kan hoppe over ved å holde inne knappen, se klipp.js. Etterpå er du tilbake hos vennene dine på toppen.
import { Cuts } from './klipp.js';
import { unreleased } from './laaser.js';
import { PLACE } from './leirspeil.js';
import { Showing } from './visning.js';

const [DAY, NOON] = [0, 60];         // tida på døgnet nede i jungelen mens dere ser, se villnatt.js
const GATE = { x: 77, z: 93 };       // portalen, se wildMap i villmark.js

// at er øynene, to det du ser på, og high hvor høyt over bakken.
const view = (long, at, to, high, tilt, lines) => ({ long,
  go(f) { f.stand(at.x, at.z, to, tilt); f.raise(f.game.bane.earth(at.x, at.z) + high); },
  play(f) { for (const [when, text, seconds] of lines) if (f.at(when)) f.think(text, seconds); },
});

// Klippene på skjermen, i sekunder ut i bildet, og det Mango sier til hvert av dem, se visning.js.
const games = () => [[3.2, 'lobby', 'So many games\nin the lobby!', 3.2], [7, 'duell', 'Battle your friends!', 2.2], unreleased('bossjakt') ? [9.6, 'monsteret', 'Be the monster!', 2.2] : [9.6, 'bossjakt', 'Beat the giants!', 2.2]];
const ENDS = 12.3;

const { sin, cos } = Math;
const SHOTS = [
  view(5, { x: 85, z: 91 }, { x: 75, z: 77 }, 4.2, -0.24, [[0.7, 'You did it! The whole\njungle is ours now.', 3.8]]),
  view(4.4, { x: 71, z: 60 }, { x: 57, z: 40 }, 5, -0.1, [[0.6, 'Climb, slide, dive\nand visit the village.', 3.6]]),
  view(4.4, { x: PLACE.x + 4.3 * sin(PLACE.turn), z: PLACE.z + 4.3 * cos(PLACE.turn) }, PLACE, 2.9, 0.06, [[0.6, 'Change your look here,\nby the fire.', 3.4]]),
  // Portalen til lobbyen, og på en skjerm foran den det som venter der: hallen, og et par av spillene. Så er det bare å begynne.
  { long: 16.4,
    go(f) {
      f.stand(GATE.x - 1.2, GATE.z - 5.5, GATE, 0);
      f.raise(f.game.bane.earth(GATE.x - 1.2, GATE.z - 5.5) + 1.3);
      const { head } = f.game;
      f.screen = head.clone().add(head.clone().set(GATE.x - head.x, 0, GATE.z - head.z).setLength(2.7));
      f.screen.y += 0.3;
    },
    play(f, t, delta) {
      if (f.at(0.6)) f.think('This portal goes\nto the lobby.', 2.4);
      for (const [when, name, text, seconds] of f.games) if (f.at(when)) { f.showing.left = [name]; f.showing.next(f.screen, f.game.head); f.think(text, seconds); }
      if (f.at(ENDS)) { f.showing.left.length = 0; f.showing.next(); f.think('Now the real fun begins!\nPick a game!', 3.6); }
      f.showing.update(delta);
    } },
];

export class Tour extends Cuts {
  // chapter er den store jungelen. done kalles i mørket når den er slutt.
  constructor(game, chapter, done) {
    super(game, SHOTS, done);
    this.chapter = chapter;
    this.games = games();
    this.showing = new Showing(game, this.games.map(([, name]) => name));
  }

  get alone() { return false; } // Mango er med og forteller

  get mood() { return { tension: 0, heat: 0.8, hunted: false, theme: 'jungel' }; }

  play(delta) { super.play(delta); if (!this.over) this.chapter.style?.update(delta); } // tavla ved bålet er tom til den har sett deg

  dispose() { if (this.over) return; super.dispose(); this.showing.dispose(); }

  arrive() {
    const { top, night } = this.chapter;
    if (top.open) { top.swap(false); night.to(DAY, NOON); }
    super.arrive();
  }
}
