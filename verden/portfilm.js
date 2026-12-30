// Filmene ved porten i ruinbyen. Den første er når du kommer til byen: titanen slår løs på den stengte porten, og utenfor ligger båten.
// Da skjønner du at porten er veien ut. Du flyttes ikke mens du ser på: det blir mørkt, og så står du stille et nytt sted.
import { formOf } from '../monstre/livsform.js';
import * as THREE from 'three';
import { WALL } from './ruinby.js';
import { PrisonShip } from './fangeskip.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { portrait } from './naerbilde.js';
import { Run } from './titanlop.js';
import { loadGuards } from './vakter.js';
import { Figure } from '../monstre/figur.js';

const smooth = THREE.MathUtils.smoothstep;

// Når du løper ut av porten, ser du det samme som du løper mot: båten, og Kiki i buret under UFO-en, på vei ut i stormen.
// Titanen er ennå inne i byen. Den kommer først når du har sett at båten er tom for bensin.
const EYES = { x: 33.4, z: 21 };           // der du ser UFO-en fra
const [HANGING, AWAY] = [2.6, 6.4];        // sekunder: den drar fra brygga, og er borte i skyene
const ABOVE = -11;                         // så mye lavere enn ellers flyr den, se fangeskip.js
const SETTLED = 4;                         // og da er den alt kommet ned fra skyene
const OUT = [[32, 74], [32, 50], [32, 25.5]].map(([x, z]) => ({ x, z }));
const [ROAR, STANDS] = [3.5, { x: 33.2, z: 13.4 }]; // sekundet titanen brøler, og der apen står og ser den komme
const AHEAD = 9; // meter du er kommet lenger fram når filmen er slutt, så den ikke står over deg
const NIGHTFALL = evenLight([0.26, 0.28, 0.3], [0.34, 0.36, 0.38], [0.05, 0.05, 0.06]);
const sight = new THREE.Vector3();

// Vakten som tok henne, står på taket av buret og passer på.
function rides(f, ship) {
  loadGuards().then(({ f: file }) => {
    if (f.ship !== ship || f.over) return;
    const g = f.guard = new Figure(file, f.game.figureLight, { own: true, form: formOf('vakt') });
    g.uniforms.uAura?.value.set(0.05, 0.05, 0.06);
    g.root.position.set(0.28, 1.5, 0.3); // i burets egne mål, der alt er tre ganger så stort
    g.play('Stå');
    ship.cage.add(g.root);
  }).catch((error) => { console.error(error); });
}

const RUN = [
  { long: AWAY + 0.2, go(f) {
    const { game, city } = f;
    city.titan.hide();
    f.stand(EYES.x, EYES.z, { x: 34, z: -20 }, 0.14);
    f.moves(0, 0.12, 0.5);
    const ship = f.ship = new PrisonShip(game, city.group, city.world.mats.iron, { up: ABOVE, shine: [0.2, 0.05, 0.08], mood: 'horror' });
    Object.assign(ship, { time: SETTLED, calls: [], seen: true });
    rides(f, ship);
  }, play(f, t, delta) {
    const { ship, game } = f;
    // Den henger over brygga, og så drar den utover og oppover.
    const off = Math.max(0, t - HANGING) / (AWAY - HANGING);
    ship.up = ABOVE + 26 * off ** 2;
    ship.from.set(35 + 10 * off ** 2, -14 - 150 * off ** 2);
    ship.to.copy(ship.from);
    ship.update(delta);
    f.guard?.update(delta, game.head);
    if (f.at(0.5)) { game.sound.from('apeop-kiki', [34, 6, 4], { level: 1.6, reach: 14 }); f.think('Kiki!', 1.6); }
    if (f.at(HANGING)) { game.sound.once('avgang'); game.shudder?.(0.4, 400); }
    if (f.at(3)) f.think('Into the storm!', 2.4);
  }, end(f) { f.guard?.dispose(); f.guard = null; f.ship.dispose(); f.ship = null; } },
  // Du ser etter dem. Så ser du ned på båten, og bestemmer deg.
  portrait({ long: 3.4, far: [1.1, 0.85], turn: 20, who: (f) => f.hero({ x: EYES.x, z: EYES.z - 3, heading: Math.PI, light: NIGHTFALL }), beats: [
    [0, { mood: 'horror', to: (f) => f.star.at(0.2, 2.6, 6) }],
    [1, { mood: 'sad' }],
    [1.8, { mood: 'brave', to: (f) => f.star.at(0.6, 0.6, 5) }],
  ], play(f, t) { if (f.at(1.7)) f.think('Take the boat!', 1.6); } }),
];

// Båten er tom for bensin. Du ser deg tilbake, og titanen bryter ut gjennom porten.
const FREE = [
  { long: 6, go(f) {
    const { city, game } = f;
    const { titan, bane } = city;
    f.stand(34.6, 9.6, { x: 31.8, z: 28 }, 0.2);
    f.raise(bane.groundAt(34.6, 9.6) + 1.1);
    f.me = f.hero({ ...STANDS, y: bane.groundAt(STANDS.x, STANDS.z), heading: 0, light: NIGHTFALL });
    f.run = new Run({ way: OUT, stops: true, roads: null, topAt: (x, z) => bane.topAt(x, z), onLand: (at) => city.step(at, false, false) });
    f.still = 0;
    titan.figure.root.visible = true;
    titan.figure.reset();
    f.chase(0);
    game.sound?.from('titanbrol', [32, 20, 60], { level: 2.4, rate: 1.1, reach: 26 });
  }, play(f, t, delta) {
    const { me, run, game, city } = f;
    run.update(delta);
    if (run.done) f.still += delta;
    if (f.at(ROAR)) { game.sound?.from('titanbrol', city.titan.figure.head.toArray(), { level: 2.6, reach: 26 }); game.shudder?.(0.8, 700); }
    f.chase(delta, smooth(t, ROAR, ROAR + 0.35) * (1 - smooth(t, ROAR + 1.7, ROAR + 2.2)));
    if (f.at(0.7)) f.think('The tank is empty!', 2);
    if (f.at(ROAR + 0.4)) f.think('It got out!\nFind the fuel!', 2);
    if (!me) return;
    // Du ser opp på den, skvetter, og rygger mot kameraet.
    const back = 1.5 * smooth(t, ROAR, 6);
    me.chimp.z = STANDS.z - back;
    me.y = city.bane.groundAt(me.x, me.chimp.z);
    me.to = city.titan.figure.head;
    me.pose(delta, { moving: t > ROAR, high: 0.2 * Math.max(0, Math.sin((t - ROAR) * 9)) * (t > ROAR && t < ROAR + 0.35 ? 1 : 0), mood: 'horror' });
  } },
];

export class RunFilm extends Cuts {
  constructor(game, city, done) {
    super(game, RUN, done, { clear: true });
    this.city = city;
    city.sheathe();
    game.sound.prepare('avgang', 'apeop-kiki', 'titanbrol');
    const { bane } = city;
    const { x, z } = game.head;
    this.was.at.z -= AHEAD;
    this.was.at.y = this.was.low += bane.groundAt(x, z - AHEAD) - bane.groundAt(x, z);
  }

  get mood() { return { tension: 0.8, hunted: false }; }

  finish() { this.city.titan.hide(); super.finish(); }
}

export class FreeFilm extends Cuts {
  constructor(game, city, done) {
    super(game, FREE, done, { clear: true });
    this.city = city;
    city.sheathe();
    game.sound.prepare('titanbrol');
  }

  get mood() { return { tension: 1, hunted: true }; }

  // Titanen løper, og stanser rett utenfor porten.
  chase(delta, roar = 0.3) {
    const { run, still, me, city: { titan } } = this;
    const { hip, feet, heading } = run;
    if (me) sight.set(me.chimp.x, 1, me.chimp.z); else sight.set(hip.x, 1, hip.z - 20);
    titan.figure.update(delta, { feet, heading, look: sight, roar, run: still ? { ...run.pose, much: run.pose.much * (1 - smooth(still, 0, 0.9)) } : run.pose });
  }

  finish() { this.city.titan.hide(); super.finish(); }
}
