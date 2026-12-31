// Dere løper til romjageren og setter dere inn, alle fire. Filmen ender i det samme mørket som flukten begynner i, og da sitter du i setet, se flukt.js.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { GROUND } from './jager.js';
import { SEATS } from './mannskap.js';
import { portrait } from './naerbilde.js';

const [BO, KIKI, PIP] = FRIENDS;
const GLOW = evenLight([0.2, 0.28, 0.26], [0.36, 0.46, 0.42], [0.1, 0.06, 0.03]);
const SEAT = [0, -0.65, 0.2];    // setet ditt i jageren, målt på samme måte som SEATS
const SIDE = 1.75;               // herfra hopper de opp, meter til siden for midten
const RUN = 3.4;                 // meter i sekundet
const HOP = 0.95;                // sekunder i lufta
const LATE = [0, 0.3, 0.65, 0.8]; // én om gangen
const OVER = 0.55;               // så høyt over setet går de før de slipper seg ned, så de kommer over kanten og ikke gjennom skroget
// Den som løper, når den legger av sted, hvor den løper, når den hopper, og hvor den sitter. Bo er sist og må løpe hele veien.
const RUNNERS = [
  { late: 0, lane: 0, seat: SEAT },
  { who: KIKI, late: 0.12, lane: 0.95, seat: SEATS[1] },
  { who: PIP, late: 0.3, lane: -0.8, seat: SEATS[2] },
  { who: BO, late: 1.0, lane: 0.3, seat: SEATS[0] },
];
const WAY = [0.1, 0.995];         // veien fra jageren mot døra: til siden og framover
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const turned = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from)); // korteste vei rundt

// side er +1 eller -1: den siden av jageren der det er plass å løpe.
const inside = (f, [x, y, z]) => ({ x: f.pod.x - x, y: f.floor + GROUND + y, z: f.pod.z - z }); // nesa peker mot +z i hallen
const at = (f, across, ahead) => ({ x: f.pod.x + f.side * across, z: f.pod.z + ahead });
const cast = (f, from) => {
  f.outs = RUNNERS.map((r, i) => f.hero({ ...at(f, from[i], r.lane), y: f.floor, heading: -f.side * Math.PI / 2, who: r.who ?? null, light: GLOW }));
};

// Rett opp langs siden, over kanten, og så ned i setet. seat er hvor høyt setet er.
const rises = (f, seat, air) => {
  const top = Math.max(seat, GROUND) + OVER;
  return air < 0.6 ? top * Math.sin((Math.PI / 2) * smooth(air, 0, 0.55)) : mix(top, seat, smooth(air, 0.66, 1));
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
  { long: 4.1, go(f) {
    cast(f, [3.4, 4.2, 4.9, 6.6]);
    f.stand(at(f, 4.3, 5.2).x, at(f, 0, 5.2).z, at(f, 0.9, 0), -0.03); // hele jeten, fra nesa og bakover
    f.raise(f.floor + 2.1);
  }, play(f, t, delta) {
    for (const [i, h] of f.outs.entries()) {
      if (!h) continue;
      const { lane, seat } = RUNNERS[i];
      const begins = [3.4, 4.2, 4.9, 6.6][i];
      const arrives = (begins - SIDE) / RUN + 0.15 + LATE[i];
      const gone = THREE.MathUtils.clamp((t - 0.15 - LATE[i]) * RUN / (begins - SIDE), 0, 1);
      const air = THREE.MathUtils.clamp((t - arrives) / HOP, 0, 1);
      const [edge, sits] = [at(f, mix(begins, SIDE, gone), mix(lane, lane * 0.6, gone)), inside(f, seat)];
      Object.assign(h.chimp, { x: mix(edge.x, sits.x, smooth(air, 0.28, 0.8)), z: mix(edge.z, sits.z, smooth(air, 0.1, 0.8)) });
      h.chimp.heading = h.heading + turned(h.heading, seat[3] ?? 0) * smooth(t, arrives + HOP * 0.6, arrives + HOP + 0.3); // så snur den seg dit den skal sitte
      const hand = (s) => (air < 1 ? h.at(0.3 * s, 0.95, 0.35) : h.at(0.24 * s, 0.38, 0.34));
      h.to = air < 1 ? new THREE.Vector3(f.pod.x, f.floor + 1.6, f.pod.z) : new THREE.Vector3(...[at(f, 0, 9)].flatMap((p) => [p.x, f.floor + 1.8, p.z]));
      h.pose(delta, { moving: air === 0 && gone > 0, high: rises(f, sits.y - f.floor, air), hands: air ? { L: hand(1), R: hand(-1) } : null, mood: air < 1 ? 'brave' : 'happy' });
      if (f.at(arrives + HOP)) { f.hear('metall', f.pod, 0.5, 6); f.game.shudder?.(0.3, 90); }
    }
    if (f.at(0.5)) f.think('“Wait for me!”', 1.6);
  } },
  // Pip er inne. Han holder pusten, og så skjønner han at de klarte det.
  portrait({ long: 2.6, far: [0.95, 0.85], turn: 18, who(f) {
    f.outs = RUNNERS.slice(1).map(({ who, seat }) => f.hero({ ...inside(f, seat), heading: seat[3] ?? 0, who: who ?? null, light: GLOW }));
    return f.outs[1]; // du ser ham fra ditt eget sete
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
    pod.open?.();
    game.world?.showWay?.(false); // søylen over utgangen står midt i cockpiten
    this.floor = bane.groundAt(game.head.x, game.head.z);
    this.side = [1, -1].map((s) => { let n = 0; while (n < 12 && bane.isInside(this.pod.x + s * (n + 1), this.pod.z)) n++; return [n, s]; }).sort((a, b) => b[0] - a[0])[0][1];
    this.hid = (game.quest.friends?.mates ?? []).map((m) => m.chimp.root).filter((o) => o.visible);
    for (const o of this.hid) o.visible = false; // de er med i bildene i stedet
    game.sound.prepare('steg', 'metall');
  }

  get mood() { return { act: 'inn' }; } // fanfaren går hele veien fra hallen til dere sitter i jageren
}
