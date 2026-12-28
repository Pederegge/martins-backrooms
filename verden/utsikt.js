// Første gang dere er framme på toppen: du flyr over hele jungelen i solnedgang og fram til fire små aper helt ute på kanten.
// Etterpå sitter du i saccosekken din, med vennene ved siden av deg, slik de satt i det siste bildet, se toppen.js.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { glide } from './filmspraak.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { portrait } from './naerbilde.js';
import { FACING, SOFT, SUN, seat, spot } from './sitteplass.js';
import { PAVILION } from './toppbygg.js';

const { high: FLOOR } = PAVILION;
const NAMES = ['kiki', 'me', 'bo', 'pip'];
const WHO = { bo: FRIENDS[0], kiki: FRIENDS[1], pip: FRIENDS[2] };
const DARK = evenLight([0.2, 0.15, 0.16], [0.24, 0.17, 0.14]);
const GOLD = evenLight([0.62, 0.42, 0.28], [0.5, 0.34, 0.2], [-0.12, -0.06, -0.02]);
const EDGE = 1.75;           // så langt foran sekkene er kanten, i meter
const LOOKS = [2.4, 0.9];    // sekunder: Kiki peker, og så snur de seg mot hverandre
const TURNS = 1.3;            // da ser de på hverandre i det siste bildet
const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);
const breathe = (t, i) => 0.012 * Math.sin(1.5 * t + 1.7 * i);
const eyes = (f, at, to, y, tilt) => { f.stand(at.x, at.z, to, tilt); f.raise(FLOOR + y); };
const row = (f, light) => { f.all = NAMES.map((n) => f.hero({ ...seat(n), y: FLOOR + SOFT, heading: FACING, who: WHO[n] ?? null, light, legs: true })); };

// Flyr rett fram i jevn fart. Høyt over trærne tåler man mer fart enn ellers i filmene, for alt er langt unna. Farten er der alt når det blir lyst.
const fly = (f, from, to, tilt) => {
  f.stand(from.x, from.z, to, tilt);
  f.raise(from.y);
  f.course = V(to.x - from.x, 0, to.z - from.z).normalize();
};

const far = (right) => V(spot(right, 60).x, FLOOR + 3, spot(right, 60).z);
// De andre sitter og ser utover mens bildet handler om én av dem.
const rests = (f, t, delta) => { for (const [i, h] of f.all.entries()) if (h && h !== f.star) { h.to = far(0); h.pose(delta, { high: breathe(t, i), mood: 'happy' }); } };

const SHOTS = [
  // Inn over skogen, mot fjellene og sola. Paviljongen er bare en prikk der framme.
  { long: 4.2, still: true, go(f) {
    fly(f, { x: 58, y: FLOOR + 20, z: 132 }, { x: 55, z: 21 }, -0.13);
    f.hear('blader', { x: 58, y: FLOOR + 12, z: 120 }, 0.7, 30);
  }, play(f, t, delta) { glide(f, f.course, delta, 5); } },
  // Fra siden: fossen, sjøen og broene mellom trærne.
  { long: 3.6, still: true, go(f) { fly(f, { x: -2, y: FLOOR + 11, z: 59 }, { x: 56, z: 23 }, -0.09); }, play(f, t, delta) { glide(f, f.course, delta, 3.6); } },
  // Rett mot dere, over løvet. Fire små aper helt ute på kanten.
  { long: 4.4, still: true, go(f) {
    row(f, GOLD);
    fly(f, { ...spot(0.55, 17.5), y: FLOOR + 2.7 }, spot(0.55, 0), -0.07);
  }, play(f, t, delta) {
    glide(f, f.course, delta, 2.6);
    for (const [i, h] of f.all.entries()) if (h) { h.to = V(f.game.head.x, f.game.head.y + 2, f.game.head.z); h.pose(delta, { high: breathe(t, i), mood: 'happy' }); }
  } },
  // Fra lufta utenfor kanten: fire ansikter i det gule lyset.
  { long: 3.6, go(f) {
    row(f, GOLD);
    eyes(f, spot(0.55, EDGE + 1.1), spot(0.55, 0), 0.8, -0.08);
  }, play(f, t, delta) {
    const [kiki] = f.all;
    const points = smooth(t, 0.5, LOOKS[1]);
    for (const [i, h] of f.all.entries()) {
      if (!h) continue;
      h.to = t > LOOKS[0] && i % 2 ? f.all[i - 1]?.at(0, 0.7, 0) : far(-2);
      h.pose(delta, { high: breathe(t, i) + (h === kiki ? 0.05 * points * Math.abs(Math.sin(t * 6)) : 0), mood: 'happy', hands: h === kiki && points ? { R: h.at(-0.2, 0.3, 0.2).lerp(h.at(-0.35, 1, 0.55), points) } : null });
    }
    if (f.at(0.5)) f.hear('sjimp-glad', seat('kiki'), 0.8, 5);
    if (f.at(0.6)) f.think('“You can see\neverything!”', 2.2);
  } },
  // Kiki ser utover, og så på deg.
  portrait({ long: 2.6, far: [0.95], turn: 25, side: 0.12, who: (f) => (row(f, GOLD), f.all[0]), beats: [
    [0, { mood: 'happy', to: () => far(-6) }],
    [0.9, { to: (f) => f.all[1]?.at(0, 0.7, 0) }],
    [1.2, { mood: 'laugh' }],
  ], play: rests }),
  // Bo passer på. Han ser ned på Pip, og så smiler han.
  portrait({ long: 2.8, far: [1.2], turn: 15, high: -0.15, who: (f) => (row(f, GOLD), f.all[2]), beats: [
    [0, { mood: 'calm', to: () => far(6) }],
    [1, { to: (f) => f.all[3]?.at(0, 0.7, 0) }],
    [1.5, { mood: 'happy' }],
  ], play: rests }),
  // Bak dere, tett sammen. Alt det andre er jungel og himmel. Etterpå sitter du der selv.
  { long: 5, still: true, go(f) {
    row(f, DARK);
    eyes(f, spot(0.6, -2.9), spot(0.6, 26), 1.35, -0.05);
  }, play(f, t, delta) {
    glide(f, V(SUN.x, 0, SUN.z), delta, 0.09);
    for (const [i, h] of f.all.entries()) {
      if (!h) continue;
      const near = f.all[i < 2 ? 1 - i : 5 - i]; // to og to
      h.to = t > TURNS && t < TURNS + 2 ? near?.at(0, 0.7, 0) : null;
      h.pose(delta, { high: breathe(t, i), mood: 'cosy' });
    }
    if (f.at(0.9)) f.think('“We always\nstick together.”', 2.8);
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
