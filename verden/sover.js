// Den første gangen du kommer til lobbyen. SleepFilm viser rommet: hallen med portalene, stua der Mango sitter i buret, og så deg som sover på bordet.
// Så våkner du i dine egne øyne, se vaakne.js. RiseFilm viser deg utenfra mens du hopper ned fra bordet, og slutter med deg der du står når du kan styre selv.
import * as THREE from 'three';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { TOP } from './lobby.js';
import { glide } from './filmspraak.js';
import { CAGE, STORY, WAKE } from './plantegning.js';

const LAMP = evenLight([0.26, 0.3, 0.28], [0.5, 0.54, 0.46], [0.08, 0.06, 0.02]);
const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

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

// Setter øynene et sted i lobbyen og ser mot et annet. Stedene er lobbyens egne mål, se plantegning.js.
const view = (f, room, [x, high, z], [tx, tz], tilt) => {
  f.floor = room.getWorldPosition(V()).y;
  const [at, to] = [room.localToWorld(V(x, 0, z)), room.localToWorld(V(tx, 0, tz))];
  f.stand(at.x, at.z, to, tilt);
  f.raise(f.floor + high);
};
// Turen gjennom rommet går rett fram i jevn fart, og begynner og slutter i mørket.
const travels = (speed) => (f, t, delta) => glide(f, f.way, delta, speed);

const shots = (room, middle) => [
  // Stedet, bit for bit: stua med buret, den store porten, og hallen der alle portalene står.
  { long: 3.2, still: true, go(f) { view(f, room, [-1.6, 1.7, 10.6], [CAGE.x, CAGE.z], -0.08); }, play: travels(0.5) },
  { long: 3, still: true, go(f) { view(f, room, [3.6, 0.8, 6.6], [STORY.x, STORY.z], 0.12); }, play: travels(0.6) },
  { long: 3.2, still: true, go(f) { view(f, room, [6.4, 1.2, 9.6], [13, 14.5], 0.04); }, play: travels(0.45) },
  // Rett til ansiktet ditt. Du er besvimt.
  { long: 5, lens: 50, go(f) {
    f.floor = room.getWorldPosition(V()).y;
    lying(f, room, middle);
    const { me } = f;
    const bed = room.localToWorld(V(0, TOP, middle));
    let at = room.localToWorld(V(1, 0, middle + 1));
    if (me) {
      sleeps(f, 0, 0.1);
      me.chimp.root.updateMatrixWorld(true);
      me.chimp.figure.bones.Hode.getWorldPosition(bed);
      const side = room.localToWorld(V(1, 0, middle)).sub(room.localToWorld(V(0, 0, middle))).normalize();
      const past = V(bed.x - me.chimp.x, 0, bed.z - me.chimp.z).normalize();
      at = bed.clone().addScaledVector(side, 0.66).addScaledVector(past, -0.36);
    }
    f.stand(at.x, at.z, bed, -0.4);
    f.raise(bed.y + 0.66);
    f.moves(0, -0.02, 0.04);
    f.watch = () => bed;
  }, play(f, t, delta) {
    sleeps(f, t, delta);
    if (f.at(1.4)) f.hear('pust', f.me?.chimp ?? f.start, 0.5, 6);
    f.dip = smooth(t, 4.5, 5);
  } },
];

// Sekunder: du ser på stubbene, ser opp mot buret eller porten, tar sats, og lander på gulvet.
const [LOOKS, PUSH, LANDS] = [1.3, 2.1, 2.7];
const rise = (room, middle) => [
  { long: 4.6, go(f) {
    const seen = f.game.quest.way?.cage === null ? STORY : CAGE; // er Mango fri fra før, venter den ved porten
    view(f, room, [2.2, 1.05, 1.3], [0.9, middle], -0.1);
    const at = room.localToWorld(V(0, 0, middle));
    const [bed, floor, cage] = [at.clone(), room.localToWorld(V(WAKE.x, 0, WAKE.z)), room.localToWorld(V(seen.x, 0.6, seen.z))];
    Object.assign(f, { bed, spot: floor, cage, turns: [Math.atan2(floor.x - bed.x, floor.z - bed.z), Math.atan2(cage.x - floor.x, cage.z - floor.z)] });
    f.me = f.hero({ x: bed.x, z: bed.z, y: f.floor, heading: f.turns[0], light: LAMP });
  }, play(f, t, delta) {
    const { me, bed, spot } = f;
    if (!me) return;
    const air = THREE.MathUtils.clamp((t - PUSH) / (LANDS - PUSH), 0, 1);
    const ready = smooth(t, PUSH - 0.5, PUSH) * (1 - smooth(air, 0, 0.3));
    const squash = Math.exp(-(((t - LANDS - 0.08) / 0.13) ** 2));
    const looks = smooth(t, LOOKS, LOOKS + 0.4);
    Object.assign(me.chimp, { x: mix(bed.x, spot.x, air), z: mix(bed.z, spot.z, air), heading: f.turns[0] + Math.atan2(Math.sin(f.turns[1] - f.turns[0]), Math.cos(f.turns[1] - f.turns[0])) * smooth(t, LANDS + 0.2, LANDS + 0.9) });
    me.to = f.cage;
    const hand = (s) => (air > 0 && air < 1 ? me.at(s * 0.55, 0.85, 0.15) : me.at(s * (0.3 + 0.1 * squash), 0.04, 0.24 + 0.08 * ready));
    me.pose(delta, {
      high: TOP * (1 - air) + 0.55 * 4 * air * (1 - air) * 0.5 - 0.08 * ready - 0.12 * squash, spin: 0.2 * ready + 0.25 * squash,
      nod: looks < 1 ? V(0.55 * (1 - looks), 0.25 * looks, 0) : null, hands: { L: hand(1), R: hand(-1) }, mood: t < LOOKS ? 'sad' : t < LANDS ? 'scared' : 'brave',
    });
    if (f.at(PUSH)) f.hear('sjimp-klynk', me.chimp, 0.5, 6);
    if (f.at(LANDS)) f.hear('kroppsfall-2', me.chimp, 0.35, 7);
  } },
];

class LobbyFilm extends Cuts {
  constructor(game, shots, done) {
    const { group, position } = game.quest.lobby;
    super(game, shots(group, group.worldToLocal(position.clone()).z), done);
    if (game.quest.lobby.shop) game.quest.lobby.shop.people.visible = false; // apen i butikken ligner deg, og nå skal det bare være én av dem. Den kommer igjen når du er våken, se update i butikk.js
    if (game.quest.table) { this.station = game.quest.table; this.station.visible = false; } // nøkkelstasjonen står der du ligger
  }

  get indoors() { return true; } // det bak veggene tegnes ikke, se bakvegg.js og skjerming.js

  get mood() { return { tension: 0.3, hunted: false }; }

  dispose() { if (this.over) return; super.dispose(); if (this.station) this.station.visible = true; }
}

export class SleepFilm extends LobbyFilm { constructor(game, done) { super(game, shots, done); } }
export class RiseFilm extends LobbyFilm { constructor(game, done) { super(game, rise, done); } }
