// En film satt sammen av flere korte bilder. Mellom hvert bilde er det mørkt, så du flyttes aldri mens du ser.
// Bildet glir umerkelig rett fram mot det du ser på, så det lever. Med still: true står det helt.
// Et bilde er { long, go(film), play(film, sekunder, delta), end(film) }. go bygger det i mørket, play kalles i hvert bilde etterpå, og end rydder.
import * as THREE from 'three';
import { loadApes } from './ape.js';
import { Glimpse } from './blikk.js';
import { GLIDE, glide } from './filmspraak.js';
import { Doorway, Hero } from './helt.js';
import { fetchReel, Reel } from './kino.js';

const [LEAST, WAITS] = [3, 1.5]; // så mange bilder holdes det mørkt i begynnelsen, og så mange sekunder ventes det på at det nye er klart til å tegnes
const CUT = 0.4; // så fort blir det mørkt og lyst igjen
const FETCHES = 1.2; // så lenge ventes det i mørket på et opptak som nesten er klart
const NEARER = 0.12; // så stor del av veien fram til det du ser på, kan bildet gli i alt
const smooth = THREE.MathUtils.smoothstep;

export class Cuts extends Glimpse {
  // how.reel er navnet på opptaket av filmen, om det finnes, se kino.js. how.until er sekundet der resten av filmen vises levende i stedet.
  constructor(game, shots, done, how) {
    super(game, shots.reduce((sum, s) => sum + s.long, 0), done, how);
    Object.assign(this, { shots: [...shots], from: 0, cast: [], tape: how?.reel, until: how?.until ?? Infinity, fetched: 0 });
    if (this.tape && !fetchReel(this.tape)) this.tape = null;
    loadApes().then((file) => { this.file = file; }).catch((error) => { console.error(error); this.file = null; });
    this.start = { x: game.head.x, z: game.head.z, forward: game.forward.clone() }; // der du står når filmen begynner
    if (game.quest.panel) game.quest.panel.visible = false; // klokka skal ikke henge i bildet
  }

  ready() { return this.file !== undefined; } // uten figurene er bildet tomt

  update(delta) {
    if (this.tape && !this.placed && this.time >= 0 && !this.over) {
      this.reel = Reel.of(this.game, this.tape);
      if (this.reel || (this.fetched += delta) > FETCHES) this.tape = null; else return;
    }
    super.update(delta);
    if (this.reel && !this.over && (this.time >= this.until || !this.reel.update(this.time, delta))) { this.reel.dispose(); this.reel = null; this.game.veil.visible = true; }
    if (this.reel && !this.over) { this.game.veil.visible = this.leaving > 0; } // mørket er med i opptaket
  }

  get alone() { return true; } // Mango er ikke med i bildet

  arrive() { this.clean(); this.left = 0; [this.shot] = this.shots; this.shot.go(this); [this.frames, this.held, this.going] = [0, 0, false]; }

  // Husker hvor bildet ser, så det kan gli dit.
  stand(x, z, to, tilt) {
    super.stand(x, z, to, tilt);
    this.way = new THREE.Vector3(to.x - x, 0, to.z - z);
    this.left = NEARER * this.way.length();
    this.way.normalize();
  }

  // Deg selv eller en av vennene, sett utenfra i dette bildet. Uten figur er det bare stedet du ser.
  hero(how) {
    if (!this.file) return null;
    if (this.game.me) this.game.me.root.visible = false;
    const hero = new Hero(this.game, this.file, how);
    this.cast.push(hero);
    return hero;
  }

  doorway(how) { const door = new Doorway(this.game, how); this.cast.push(door); return door; }

  // Det som bare hørte til bildet som er slutt.
  clean() { this.shot?.end?.(this); this.shot = null; for (const c of this.cast.splice(0)) c.dispose(); }

  play(delta) {
    // Nye ting tegnes ikke før skjermkortet kjenner dem, se ankomst.js. Så lenge er det mørkt, og filmen står.
    this.held += delta;
    if (!this.reel && (this.frames++ < LEAST || (this.game.arrivals?.waiting.length && this.held < WAITS && !this.going))) { this.time -= delta; this.dip = 1; return; }
    this.going = true;
    let t = this.time - this.from;
    if (t > this.shot.long && this.shots.length > 1) {
      this.from += this.shot.long;
      this.shots.shift();
      this.arrive();
      this.reel?.cut(this.from);
      t = this.time - this.from;
    }
    [this.t, this.before] = [t, t - delta];
    const { long } = this.shot;
    const cut = Math.max(this.from ? 1 - smooth(t, 0, CUT) : 0, this.shots.length > 1 ? smooth(t, long - CUT, long) : 0);
    this.dip = 0;
    if (this.left > 0 && !this.shot.still) { this.left -= GLIDE * delta; glide(this, this.way, delta); }
    this.shot.play?.(this, t, delta);
    this.dip = Math.max(cut, this.dip);
  }

  // Sant bare i det bildet tiden går forbi when.
  at(when) { return this.before <= when && this.t > when; }

  // Setter øynene i en høyde, uten å snu dem.
  raise(high) { const { game } = this; game.body.position.y += high - game.head.y; game.low = game.body.position.y; this.settle(); }

  dispose() { this.clean(); this.reel?.dispose(); this.reel = null; super.dispose(); }

  hear(name, { x, y = 1.2, z }, level, reach) { this.game.sound.from(name, [x, y, z], { level, reach }); }
}
