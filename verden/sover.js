// Lobbyen sett ovenfra før du våkner den første gangen: et stort, mørkt rom, og langt nede på bordet ligger du og sover. Så er du i dine egne øyne, se vaakne.js.
import * as THREE from 'three';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { TOP } from './lobby.js';

const LAMP = evenLight([0.26, 0.3, 0.28], [0.5, 0.54, 0.46], [0.08, 0.06, 0.02]);
const EYES = [[1.3, 2.1, 2.9], [-1.3, 2.1, 2.9], [1.2, 1.9, 2.2], [1, 1.5, 1.7]]; // til siden, opp fra gulvet og bakover fra bordet. Den første det er plass til
const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;

const lying = (f, room, middle) => {
  const at = room.localToWorld(V(0, 0, middle - 0.25));
  const turn = Math.atan2(room.matrixWorld.elements[8], room.matrixWorld.elements[10]);
  f.me = f.hero({ x: at.x, z: at.z, y: f.floor + TOP, heading: turn + Math.PI, light: LAMP });
};
const sleeps = (f, t, delta) => {
  const { me } = f;
  if (!me) return;
  const breath = Math.sin(t * 1.9);
  const hand = (s) => me.at(s * 0.42, 0.2, 0.02);
  me.pose(delta, { high: -0.14 + 0.012 * breath, spin: -1.42, nod: V(0.05 * breath, 0.25, 0.12), hands: { L: hand(1), R: hand(-1) }, mood: 'calm' });
  me.chimp.closed = true;
};

const shots = (room, middle) => [
  { long: 4.4, go(f) {
    const { bane } = f.game;
    f.floor = room.getWorldPosition(V()).y;
    lying(f, room, middle);
    const bed = room.localToWorld(V(0, TOP, middle));
    for (const [side, high, back] of EYES) {
      const at = room.localToWorld(V(side, 0, middle + back));
      if (!bane.isInside(at.x, at.z) || bane.wallsBetween(at.x, at.z, bed.x, bed.z)) continue;
      f.stand(at.x, at.z, bed, -0.5);
      f.raise(f.floor + high);
      break;
    }
  }, play(f, t, delta) { sleeps(f, t, delta); if (f.at(1.4)) f.hear('pust', f.me?.chimp ?? f.start, 0.5, 6); f.dip = smooth(t, 3.9, 4.4); } },
];

export class SleepFilm extends Cuts {
  constructor(game, done) {
    const { group, position } = game.quest.lobby;
    super(game, shots(group, group.worldToLocal(position.clone()).z), done);
    if (game.quest.lobby.shop) game.quest.lobby.shop.people.visible = false; // apen i butikken ligner deg, og nå skal det bare være én av dem. Den kommer igjen når du er våken, se update i butikk.js
    if (game.quest.table) { this.station = game.quest.table; this.station.visible = false; } // nøkkelstasjonen står der du ligger
  }

  get mood() { return { tension: 0.3, hunted: false }; }

  dispose() { if (this.over) return; super.dispose(); if (this.station) this.station.visible = true; }
}
