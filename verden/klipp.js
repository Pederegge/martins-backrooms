// En film satt sammen av flere korte bilder. Mellom hvert bilde er det mørkt, så du flyttes aldri mens du ser.
// Et bilde er { long, go(film), play(film, sekunder, delta) }. go bygger det i mørket, og play kalles i hvert bilde etterpå.
import * as THREE from 'three';
import { Glimpse } from './blikk.js';

const CUT = 0.4; // så fort blir det mørkt og lyst igjen
const smooth = THREE.MathUtils.smoothstep;

export class Cuts extends Glimpse {
  constructor(game, shots, done, how) {
    super(game, shots.reduce((sum, s) => sum + s.long, 0), done, how);
    Object.assign(this, { shots: [...shots], from: 0 });
    if (game.quest.panel) game.quest.panel.visible = false; // klokka skal ikke henge i bildet
  }

  get alone() { return true; } // Mango er ikke med i bildet

  arrive() { [this.shot] = this.shots; this.shot.go(this); }

  play(delta) {
    let t = this.time - this.from;
    if (t > this.shot.long && this.shots.length > 1) {
      this.from += this.shot.long;
      this.shots.shift();
      this.arrive();
      t = this.time - this.from;
    }
    [this.t, this.before] = [t, t - delta];
    const { long } = this.shot;
    const cut = Math.max(this.from ? 1 - smooth(t, 0, CUT) : 0, this.shots.length > 1 ? smooth(t, long - CUT, long) : 0);
    this.dip = 0;
    this.shot.play?.(this, t, delta);
    this.dip = Math.max(cut, this.dip);
  }

  // Sant bare i det bildet tiden går forbi when.
  at(when) { return this.before <= when && this.t > when; }

  // Setter øynene i en høyde, uten å snu dem.
  raise(high) { const { game } = this; game.body.position.y += high - game.head.y; game.low = game.body.position.y; this.settle(); }

  hear(name, { x, y = 1.2, z }, level, reach) { this.game.sound.from(name, [x, y, z], { level, reach }); }
}
