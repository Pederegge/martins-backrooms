// Apene på midtdekket på toppen av jungelen (Peder 31.12.2026: «på toppen her mangler vi egentlig noen flere aper»). De er der når toppen er din, aldri i åpningen eller filmene.
// PLACES er plassene, og DOES er det de holder på med der. Skal de gjøre noe annet, byttes bare DOES. Bevegelsene heter det samme som i mylder.js.
import { loadThrong, Throng } from './mylder.js';
import { DECKS } from './toppkart.js';

const { PI, hypot, sin, cos } = Math;
const [HIGH, WEST, EAST] = [DECKS[1][4], DECKS[2][4], DECKS[6][4]];
const REACH = 34;            // så langt unna synes de, så du ser liv der nede fra paviljongen
const STOPS = 1.5;           // så nær deg stopper den som går, så den ikke går gjennom deg
const [S, W] = [0, -PI / 2];

// Hvor de er: [hvem, x, z, retningen den ser]. Bruene, taubanene, rutsjebanen, hullet til trappa og setene ved bålet er holdt fri.
const PLACES = {
  rail: ['orang', 59.2, 63.7, S],
  bench: ['saki', 58.2, 53, W],
  west1: ['orang', 48.75, 60.4, W],
  west2: ['baby', 48.75, 61.4, W],
  west3: ['saki', 48.75, 55.9, W],
  south: ['orang', 53.7, 64.2, S],
};
const DOES = { rail: 'hamre', bench: 'sag', west1: 'sitte', west2: 'sitte', west3: 'sitte', south: 'sitte' };
// De som bærer ting mellom dekket i vest og dekket i øst, tvers over midten. De holder seg på hver sin side av brua.
const SIZES = { orang: 1.12, saki: 0.96, baby: 0.68 };
const across = (z, ...round) => [[31, WEST, z], [48.2, HIGH, z], ...round.map(([x, at]) => [x, HIGH, at]), [63.8, HIGH, z], [81, EAST, z]];
const CARRIES = [
  ['orang', across(58.4, [54.2, 58.85], [57.8, 58.85]), 0.1],                 // sør for stammen
  ['saki', across(57.6, [53.6, 56.5], [54.9, 55.25], [57.2, 55.25], [58.6, 56.6]), 0.62], // og nord for den
];

const people = [
  ...Object.entries(PLACES).map(([name, [kind, x, z, face]]) => ({ kind, clip: DOES[name], at: [x, HIGH, z], face, size: SIZES[kind] })),
  ...CARRIES.map(([kind, path, start]) => ({ kind, clip: 'baere', path, start, speed: 0.75, size: SIZES[kind] })),
];

export class TopFolk {
  constructor({ game, bane, top }) {
    Object.assign(this, { game, bane, top });
    this.posts = Object.values(PLACES).map(([, x, z]) => ({ x, z, r: 0.27, top: HIGH + 1, low: HIGH, post: true }));
    loadThrong().then((data) => {
      if (this.gone) return;
      this.throng = new Throng(data, people, game.figureLight, { near: 3.5, most: 1, reach: REACH, joined: { speck: 9, trifles: 20 } });
      this.throng.group.visible = false;
      top.group.add(this.throng.group);
      game.cold = true;
    }).catch((error) => console.warn('apene på toppen', error)); // da er dekket tomt som før
  }

  // Er de der, står de også i veien.
  stand(here) {
    if (here === this.here) return;
    this.here = here;
    this.throng.group.visible = here;
    for (const p of this.posts) this.bane.plant(p, !here);
  }

  update(delta, here) {
    const { throng, game: { head, forward } } = this;
    if (!throng) return;
    this.stand(here);
    if (!here) return;
    for (const p of throng.people) if (p.legs) {
      p.usual ??= [p.speed, p.rate];
      const [dx, dz] = [head.x - p.x, head.z - p.z];
      const waits = hypot(dx, dz) < STOPS && Math.abs(head.y - p.h) < 2 && dx * sin(p.turn) + dz * cos(p.turn) > -0.2; // du står foran den
      [p.speed, p.rate] = waits ? [0, 0] : p.usual;
    }
    throng.update(delta, head, forward);
  }

  leave() {
    this.gone = true;
    if (this.here) for (const p of this.posts) this.bane.plant(p, true);
    this.throng?.dispose();
  }
}
