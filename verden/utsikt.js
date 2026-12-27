// Første gang dere er framme på toppen: hele jungelen i solnedgang, og fire små aper helt ute på kanten. Så ansiktene deres, med sola på.
// Etterpå står du der du sto, og vennene sitter klare i saccosekkene, se toppen.js.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { glide } from './filmspraak.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { FACING, SOFT, SUN, seat, spot } from './sitteplass.js';
import { PAVILION } from './toppbygg.js';

const { high: FLOOR } = PAVILION;
const NAMES = ['kiki', 'me', 'bo', 'pip'];
const WHO = { bo: FRIENDS[0], kiki: FRIENDS[1], pip: FRIENDS[2] };
const DARK = evenLight([0.2, 0.15, 0.16], [0.24, 0.17, 0.14]);
const GOLD = evenLight([0.62, 0.42, 0.28], [0.5, 0.34, 0.2], [-0.12, -0.06, -0.02]);
const EDGE = 1.75;           // så langt foran sekkene er kanten, i meter
const LOOKS = [2.4, 0.9];    // sekunder: Kiki peker, og så snur de seg mot hverandre
const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);
const breathe = (t, i) => 0.012 * Math.sin(1.5 * t + 1.7 * i);
const eyes = (f, at, to, y, tilt) => { f.stand(at.x, at.z, to, tilt); f.raise(FLOOR + y); };
const row = (f, light) => { f.all = NAMES.map((n) => f.hero({ ...seat(n), y: FLOOR + SOFT, heading: FACING, who: WHO[n] ?? null, light, legs: true })); };

const SHOTS = [
  // Bare landet: jungelen, sjøen og fjellene, med sola midt imot.
  { long: 3.2, still: true, go(f) {
    eyes(f, spot(0, EDGE + 1.6), spot(0, 40), 2.2, 0.02);
    f.hear('blader', spot(0, 4), 0.6, 12);
  }, play(f, t, delta) { glide(f, V(SUN.x, 0, SUN.z), delta, 0.09); } },
  // Skrått bak dere. Dere er små, og alt det andre er jungel og himmel.
  { long: 3.6, still: true, go(f) {
    row(f, DARK);
    eyes(f, spot(-2.6, -2.9), spot(7, 26), 1.7, -0.07);
  }, play(f, t, delta) {
    glide(f, V(SUN.x, 0, SUN.z), delta, 0.09);
    for (const [i, h] of f.all.entries()) h?.pose(delta, { high: breathe(t, i), mood: 'cosy' });
  } },
  // Fra lufta utenfor kanten: fire ansikter i det gule lyset.
  { long: 3.6, go(f) {
    row(f, GOLD);
    eyes(f, spot(0.55, EDGE + 1.1), spot(0.55, 0), 0.8, -0.08);
  }, play(f, t, delta) {
    const [kiki] = f.all;
    const far = V(spot(-2, 60).x, FLOOR + 3, spot(-2, 60).z);
    const points = smooth(t, 0.5, LOOKS[1]);
    for (const [i, h] of f.all.entries()) {
      if (!h) continue;
      h.to = t > LOOKS[0] && i % 2 ? f.all[i - 1]?.at(0, 0.7, 0) : far;
      h.pose(delta, { high: breathe(t, i) + (h === kiki ? 0.05 * points * Math.abs(Math.sin(t * 6)) : 0), mood: 'happy', hands: h === kiki && points ? { R: h.at(-0.2, 0.3, 0.2).lerp(h.at(-0.35, 1, 0.55), points) } : null });
    }
    if (f.at(0.5)) f.hear('sjimp-glad', seat('kiki'), 0.8, 5);
    if (f.at(0.6)) f.think('“You can see\neverything!”', 2.2);
  } },
];

export class ViewFilm extends Cuts {
  // mates er vennene i spillet. De er med i bildene i stedet, og skjules så lenge.
  constructor(game, top, mates, done) {
    super(game, SHOTS, done, { clear: true });
    this.top = top;
    this.hid = mates.map((m) => m.chimp.root).filter((o) => o.visible);
    for (const o of this.hid) o.visible = false;
    game.sound.prepare('sjimp-glad', 'blader');
  }

  play(delta) { super.play(delta); if (!this.over) this.top.update(delta); }

  get mood() { return { tension: 0, heat: 1, hunted: false, theme: 'tretopp' }; }

  dispose() { if (this.over) return; super.dispose(); for (const o of this.hid) o.visible = true; }
}
