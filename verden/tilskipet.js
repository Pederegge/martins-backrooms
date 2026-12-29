// Dere løper til romjageren og setter dere inn, alle fire. Filmen ender i det samme mørket som flukten begynner i, og da sitter du i setet, se flukt.js.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { portrait } from './naerbilde.js';

const [BO, KIKI, PIP] = FRIENDS;
const GLOW = evenLight([0.2, 0.28, 0.26], [0.36, 0.46, 0.42], [0.1, 0.06, 0.03]);
const TUB = 0.72;                // bunnen i jageren over gulvet i hangaren. Kanten er 0,8 meter høyere, så hodene stikker opp
const SEAT = [0.42, TUB + 0.22, 0.7]; // setet ditt i jageren: til siden, opp fra gulvet og framover
const SIDE = 1.75;               // herfra hopper de opp, meter til siden for midten
const RUN = 3.4;                 // meter i sekundet
const HOP = 0.7;                 // sekunder i lufta
// Den som løper, når den legger av sted, hvor den løper, når den hopper, og hvor den sitter. Bo er sist og må løpe hele veien.
const RUNNERS = [
  { late: 0, lane: 0, seat: SEAT },
  { who: KIKI, late: 0.12, lane: 0.95, seat: [-0.45, TUB + 0.22, -0.35] },
  { who: PIP, late: 0.3, lane: -0.8, seat: [-0.42, TUB + 0.3, 0.75] },
  { who: BO, late: 1.0, lane: 0.3, seat: [0.42, TUB + 0.08, -0.45] },
];
const WAY = [0.1, 0.995];         // veien fra jageren mot døra: til siden og framover
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

// side er +1 eller -1: den siden av jageren der det er plass å løpe.
const at = (f, across, ahead) => ({ x: f.pod.x + f.side * across, z: f.pod.z + ahead });
const cast = (f, from) => {
  f.outs = RUNNERS.map((r, i) => f.hero({ ...at(f, from[i], r.lane), y: f.floor, heading: -f.side * Math.PI / 2, who: r.who ?? null, light: GLOW }));
};

const SHOTS = [
  // Sett fra bak jageren: fire aper kommer inn døra i enden av hallen og løper alt de kan mot deg og skipet.
  { long: 3.4, go(f) {
    cast(f, [0, 0, 0, 0]);
    for (const [i, h] of f.outs.entries()) if (h) { h.far = 7 + [1.5, 2.2, 1, 3.4][i]; h.chimp.heading = Math.atan2(-f.side * WAY[0], -WAY[1]); }
    f.stand(at(f, 3.1, -1.7).x, at(f, 0, -1.7).z, at(f, 3.5, 6), 0.02); // midt i gangen mellom skipet og veggen
    f.raise(f.floor + 0.7);
  }, play(f, t, delta) {
    for (const [i, h] of f.outs.entries()) {
      if (!h) continue;
      const far = h.far - RUN * 0.8 * Math.max(0, t - RUNNERS[i].late * 0.5);
      const aside = [0, 0.7, -0.6, 0.1][i];
      Object.assign(h.chimp, at(f, 3 + far * WAY[0] + aside * WAY[1], 0.4 + far * WAY[1] - aside * WAY[0]));
      h.to = new THREE.Vector3(f.pod.x, f.floor + 1.6, f.pod.z);
      h.pose(delta, { moving: true, mood: i ? 'scared' : 'brave' });
    }
    if (f.at(0.5)) f.think('Run! Follow me!', 2);
    for (const s of [0.4, 1, 1.6, 2.2, 2.8]) if (f.at(s)) f.hear('steg', f.outs[0]?.chimp ?? f.pod, 0.8, 7);
  } },
  // Ved jageren. De hopper opp etter tur og setter seg. Bo er den siste.
  { long: 3.6, go(f) {
    cast(f, [3.4, 4.2, 4.9, 6.6]);
    f.stand(at(f, 4.1, 3.5).x, at(f, 0, 3.5).z, at(f, 0.5, 0.1), -0.02);
    f.raise(f.floor + 1.75);
  }, play(f, t, delta) {
    for (const [i, h] of f.outs.entries()) {
      if (!h) continue;
      const { lane, seat } = RUNNERS[i];
      const begins = [3.4, 4.2, 4.9, 6.6][i];
      const arrives = (begins - SIDE) / RUN + 0.15;
      const gone = THREE.MathUtils.clamp((t - 0.15) * RUN / (begins - SIDE), 0, 1);
      const air = THREE.MathUtils.clamp((t - arrives) / HOP, 0, 1);
      const across = air ? mix(SIDE, seat[0] * f.side, air) : mix(begins, SIDE, gone);
      Object.assign(h.chimp, at(f, across, mix(lane, seat[2], air ? 0.4 + 0.6 * air : 0.4 * gone)));
      h.chimp.heading = air < 1 ? h.heading : h.heading + f.side * (Math.PI / 2) * smooth(t, arrives + HOP, arrives + HOP + 0.4); // så ser den framover
      const hand = (s) => (air < 1 ? h.at(0.3 * s, 0.95, 0.35) : h.at(0.24 * s, 0.38, 0.34));
      h.to = air < 1 ? new THREE.Vector3(f.pod.x, f.floor + 1.6, f.pod.z) : new THREE.Vector3(...[at(f, 0, 9)].flatMap((p) => [p.x, f.floor + 1.8, p.z]));
      h.pose(delta, { moving: air === 0, high: seat[1] * air + 0.55 * Math.sin(Math.PI * air), hands: air ? { L: hand(1), R: hand(-1) } : null, mood: air < 1 ? 'brave' : 'happy' });
      if (f.at(arrives + HOP)) { f.hear('metall', f.pod, 0.5, 6); f.game.shudder?.(0.3, 90); }
    }
    if (f.at(0.5)) f.think('“Wait for me!”', 1.6);
  } },
  // Pip er inne. Han holder pusten, og så skjønner han at de klarte det.
  portrait({ long: 2.6, high: 0.35, far: [1.05, 0.95], turn: (f) => -25 * f.side, who(f) {
    f.outs = RUNNERS.map(({ who, seat }) => f.hero({ ...at(f, seat[0] * f.side, seat[2]), y: f.floor + seat[1], heading: 0, who: who ?? null, light: GLOW }));
    return f.outs[2];
  }, beats: [
    [0, { mood: 'horror', to: (f) => f.star.at(0, 0.8, 6) }],
    [0.9, { closed: true }],
    [1.05, { closed: false }],
    [1.2, { to: (f) => f.game.head }],
    [1.5, { mood: 'happy' }],
  ], play(f, t, delta) {
    for (const h of f.outs) if (h && h !== f.star) h.pose(delta, { mood: 'brave' });
    if (f.at(0.2)) f.hear('metall', f.pod, 0.5, 6);
  } }),
];

export class BoardFilm extends Cuts {
  // done kalles i mørket.
  constructor(game, pod, done) {
    super(game, SHOTS, done, { clear: true });
    const { bane } = game;
    this.pod = { x: pod.position.x, y: 1.4, z: pod.position.z };
    this.floor = bane.groundAt(game.head.x, game.head.z);
    this.side = [1, -1].map((s) => { let n = 0; while (n < 12 && bane.isInside(this.pod.x + s * (n + 1), this.pod.z)) n++; return [n, s]; }).sort((a, b) => b[0] - a[0])[0][1];
    this.hid = (game.quest.friends?.mates ?? []).map((m) => m.chimp.root).filter((o) => o.visible);
    for (const o of this.hid) o.visible = false; // de er med i bildene i stedet
    game.sound.prepare('steg', 'metall');
  }

  get mood() { return { act: 'inn' }; } // fanfaren går hele veien fra hallen til dere sitter i jageren
}
