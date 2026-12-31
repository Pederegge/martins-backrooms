// Du har bensinen. Ace løper ut på brygga og hopper opp i båten, og han heller på tanken mens titanen kommer løpende langs stranden etter dere.
// Filmen ender i det samme mørket som turen ut i stormen begynner i, og da står du ved rattet, se storm.js.
import * as THREE from 'three';
import { canModel } from './baat.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { JETTY } from './ruinby.js';
import { Run } from './titanlop.js';

const DUSK = evenLight([0.28, 0.3, 0.32], [0.36, 0.38, 0.4], [0.06, 0.05, 0.05]);
const RUN = 3.2;                         // meter i sekundet på brygga
const EDGE = { x: 33.4, z: 4.6 };        // herfra hopper han
const SPOT = [-0.05, 0.2, 0.75];         // der han står i båten, i båtens egne mål
const TANK = [-0.6, 0.72, 0.02];         // lokket på tanken, se baat.js
const SPOUT = [-0.18, 0.5, 0];           // enden av tuten på kannen, i kannens egne mål
const TIPS = 1.55;                       // så langt tippes den, i radianer
const POURS = [-0.24, 0.2, 0.5];         // der han står når han heller, tett ved tanken
const [LEAPS, HOP] = [1.75, 0.6];        // sekunder: han hopper, og så lenge er han i lufta
// Titanen: den er langt borte på stranden når du hopper, midt i fart når du heller, og nesten framme til slutt.
const FAR = [[0, 20], [30, 21]];
const LAST = [[-26, 22], [-4, 20], [23, 15.5]];
const { smoothstep: smooth, clamp, lerp: mix } = THREE.MathUtils;
const V = (...a) => new THREE.Vector3(...a);

// Et sted i båten, på banen.
const aboard = (f, [x, y, z]) => f.city.boat.body.localToWorld(V(x, y, z));

function runs(f, way, stops = false) {
  const { city } = f;
  f.run = new Run({ way: way.map(([x, z]) => ({ x, z })), stops, roads: null, topAt: (x, z) => city.bane.groundAt(x, z), onLand: (at) => city.step(at, false, false) });
  f.still = 0;
  city.titan.figure.root.visible = true;
  city.titan.figure.reset();
  f.chase(0);
}

// Ace i båten, bøyd over tanken: høyre neve rundt håndtaket, venstre hånd under bunnen, og tuten rett over hullet. much er hvor langt den er tippet.
function pours(f, delta, much, more = {}) {
  const { me, can } = f;
  if (!me) return;
  const tank = aboard(f, TANK).add(V(0, 0.07, 0));
  can.rotation.set(0, me.chimp.heading + Math.PI / 2, 0);
  can.rotateZ(TIPS * much);
  const pouring = tank.clone().sub(V(...SPOUT).applyQuaternion(can.quaternion));
  can.position.copy(me.at(0, 0.3, 0.4)).lerp(pouring, smooth(much, 0, 0.6)).add(V(0, 0.012 * Math.sin(f.t * 9) * much, 0));
  can.updateMatrixWorld(true);
  const along = (x, y, z) => V(x, y, z).applyQuaternion(can.quaternion);
  me.pose(delta, { hands: {
    R: me.chimp.fist('R', can.localToWorld(V(0.02, 0.475, 0)), along(0, -0.25, 1), along(-1, 0, 0)),
    L: Object.assign(can.localToWorld(V(0.12, -0.02, -0.06)), { way: along(-0.9, 0.1, 0.3).normalize() }),
  }, ...more });
}

const SHOTS = [
  // Lavt fra sjøsiden: brygga, båten, og stranden bak. Han kommer løpende med kannen, og hopper.
  { long: 3.2, go(f) {
    f.me = f.hero({ x: EDGE.x - 0.5, z: EDGE.z + RUN * (LEAPS - 0.15), y: JETTY.h, heading: Math.PI, light: DUSK });
    f.stand(37.7, 1.5, { x: 33.8, z: 7 }, 0.08);
    f.raise(1.75);
    f.moves(-0.12, 0, 0.12);
    runs(f, FAR);
    f.can.visible = true;
  }, play(f, t, delta) {
    f.run.update(delta);
    f.chase(delta);
    const { me, can } = f;
    if (f.at(0.4)) f.think('Jump in!', 1.4);
    if (!me) return;
    const goal = aboard(f, SPOT);
    const air = clamp((t - LEAPS) / HOP, 0, 1);
    const z = Math.max(EDGE.z, EDGE.z + RUN * (LEAPS - 0.15 - t));
    if (air > 0) Object.assign(me.chimp, { x: mix(EDGE.x, goal.x, air), z: mix(EDGE.z, goal.z, air), heading: Math.PI - 0.7 * Math.sin(Math.PI * Math.min(1, air * 1.2)) });
    else Object.assign(me.chimp, { x: EDGE.x - 0.5 * clamp((z - EDGE.z) / 5, 0, 1), z });
    me.y = mix(JETTY.h, goal.y, air) + 0.75 * Math.sin(Math.PI * air);
    me.to = air > 0 ? goal : V(goal.x, 1.2, goal.z);
    const hand = me.at(-0.24, 0.62, 0.3);
    can.position.copy(hand).add(V(0, -0.42, 0));
    can.rotation.set(0, me.chimp.heading, 0);
    me.pose(delta, { moving: air === 0, mood: 'horror', hands: { R: hand, L: me.at(0.35, air ? 1 : 0.6, 0.25) } });
    if (f.at(LEAPS + HOP)) { f.hear('kroppsfall', me.chimp, 1, 6); f.hear('metall', me.chimp, 0.8, 6); f.game.shudder?.(0.5, 140); }
  } },
  // Tett på: bensinen renner, og alt for sakte. Han ser seg over skulderen, og ned igjen.
  { long: 4.2, lens: 50, go(f) {
    const { x, y, z } = aboard(f, POURS);
    const tank = aboard(f, TANK);
    f.me = f.hero({ x, z, y, heading: Math.atan2(tank.x - x, tank.z - z), light: DUSK });
    f.can.visible = true;
    // Fra bryggesiden, over tanken: ansiktet hans, hele grepet og lokket under tuten.
    const eye = aboard(f, [-1.75, 0, 0.55]);
    f.stand(eye.x, eye.z, { x: aboard(f, [-0.42, 0, 0.3]).x, z: aboard(f, [-0.42, 0, 0.3]).z }, -0.42);
    f.raise(y + 1.3);
    f.moves(0.03, 0, 0.04);
    runs(f, LAST);
  }, play(f, t, delta) {
    const { me } = f;
    const back = t > 1.3 && t < 2.5;
    if (me) me.y = aboard(f, POURS).y;
    if (me) me.to = back ? me.at(1.9, 1.6, 0.6) : aboard(f, TANK);
    pours(f, delta, 0.55 + 0.45 * smooth(t, 0, 0.7), { mood: back ? 'horror' : t > 2.5 ? 'brave' : 'busy', high: 0.02 * Math.sin(t * 9) });
    if (f.at(0.5)) { f.game.sound.once('bensin'); f.think('Come on, come on!', 1.6); }
    for (const s of [1.25, 2.3, 3.2]) if (f.at(s)) { f.game.sound.from('titantramp', [14, 6, 20], { level: 1.6 + 0.3 * s, rate: 0.7, reach: 16 }); f.game.shudder?.(0.25 + 0.1 * s, 200); if (me) f.jolt = t; }
    if (f.at(2.7)) f.think('It is coming!', 1.4);
  } },
  // Fra båten, lavt bak ham: titanen er her.
  { long: 4, go(f) {
    const { x, y, z } = aboard(f, SPOT);
    f.me = f.hero({ x: x - 0.1, z: z + 0.5, y, heading: -0.75, light: DUSK });
    f.stand(x + 1.35, z - 0.7, { x: 22, z: 17 }, 0.22);
    f.raise(y + 1.15);
    runs(f, LAST, true);
  }, play(f, t, delta) {
    const { run, me, game } = f;
    run.update(delta);
    if (run.done) f.still += delta;
    f.chase(delta, smooth(t, 1.9, 2.3));
    if (f.at(1.9)) { game.sound?.from('titanbrol', f.city.titan.figure.head.toArray(), { level: 2.6, reach: 26 }); game.shudder?.(1, 900); }
    if (f.at(2.2)) f.think('Start the engine!', 1.6);
    if (!me) return;
    me.to = f.city.titan.figure.head;
    me.pose(delta, { mood: 'horror', high: 0.1 * Math.max(0, Math.sin((t - 1.9) * 9)) * (t > 1.9 && t < 2.25 ? 1 : 0), hands: { L: me.at(0.34, 0.8, 0.2), R: me.at(-0.34, 0.8, 0.2) } });
  } },
];

export class BoatFilm extends Cuts {
  // done kalles i mørket.
  constructor(game, city, done) {
    super(game, SHOTS, done, { clear: true });
    this.city = city;
    this.can = canModel();
    this.can.visible = false;
    city.group.add(this.can);
    city.boat.root.visible = true;
    game.sound.prepare?.('titanbrol', 'titantramp', 'bensin', 'kroppsfall', 'metall');
  }

  get mood() { return { tension: 1, hunted: true }; }

  play(delta) { this.city.boat.idle(); super.play(delta); } // båten vugger, og vannet er utenfor den

  chase(delta, roar = 0) {
    const { run, still, me, city: { titan } } = this;
    const { feet, heading } = run;
    const look = me ? V(me.chimp.x, 1, me.chimp.z) : V(35, 1, 4);
    titan.figure.update(delta, { feet, heading, look, roar, run: still ? { ...run.pose, much: run.pose.much * (1 - smooth(still, 0, 0.9)) } : run.pose });
  }

  finish() { this.city.titan.hide(); super.finish(); }

  dispose() { super.dispose(); this.can.removeFromParent(); }
}
