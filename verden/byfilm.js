// Et kort blikk på byen midt på turen i starten: dere er på vei inn i skogen, og så ser du hva de andre apene driver med, før løypa går videre.
// Tre bilder: de bygger hus, de selger og bader, og de danser rundt bålet (Peder 28.12: «litt som Sherwood-skogen»). Apene står i apebykart.js.
import * as THREE from 'three';
import { glide } from './filmspraak.js';
import { Cuts } from './klipp.js';

const SPEED = 0.9;           // meter i sekundet. Kameraet går rett fram i jevn fart, så det er greit for magen
const V = (...a) => new THREE.Vector3(...a);

// Fra ett sted til et annet, med blikket mot to hele tiden.
const ride = (long, from, end, to, tilt, more) => {
  const way = V(...end).sub(V(...from));
  return {
    long, still: true,
    go(f) { f.stand(from[0], from[2], to, tilt); f.raise(from[1]); f.course = way.clone().normalize(); },
    play(f, t, delta) { glide(f, f.course, delta, Math.min(SPEED, way.length() / long)); more?.(f, t); },
  };
};

const SHOTS = [
  ride(3, [44.9, 2.5, 62.6], [45.6, 2.2, 61.9], { x: 49.6, z: 61.2 }, -0.1, // klar av soppene, som ellers fyller halve bildet
    (f) => { if (f.at(0.4)) f.think('“Everyone lives here!”', 2.4); }),
  ride(3, [54.6, 2.5, 78.4], [53.6, 2.3, 80.2], { x: 53.6, z: 85 }, -0.12),
  ride(3.4, [81.8, 3, 79.4], [80.2, 2.3, 78.2], { x: 74, z: 78.6 }, -0.14),
];

export class TownFilm extends Cuts {
  // commons er apene langs veien, se turliv.js. De lever videre mens du ser på. away er det som ikke skal være med i bildet.
  constructor(game, commons, stop, away, done) {
    super(game, SHOTS, done, { clear: true });
    Object.assign(this, { commons, stop });
    this.hid = away.filter((o) => o.visible);
  }

  play(delta) {
    for (const o of this.hid) o.visible = false; // merkene langs veien ble tent i samme bilde som filmen begynte
    super.play(delta);
    if (!this.over) this.commons.update(delta, this.stop);
  }

  get mood() { return { tension: 0.3, heat: 1, hunted: false, theme: 'jungel' }; }

  dispose() { if (this.over) return; super.dispose(); for (const o of this.hid) o.visible = true; }
}
