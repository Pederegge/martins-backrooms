// Filmene ved porten i ruinbyen. Den første er når du kommer til byen: titanen slår løs på den stengte porten, og utenfor ligger båten.
// Da skjønner du at porten er veien ut. Du flyttes ikke mens du ser på: det blir mørkt, og så står du stille et nytt sted.
import * as THREE from 'three';
import { WALL } from './ruinby.js';
import { PrisonShip } from './fangeskip.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { portrait } from './naerbilde.js';
import { Run } from './titanlop.js';
import { loadGuards } from './vakter.js';
import { Figure } from '../monstre/figur.js';

const SHOTS = [
  // Inne i byen, bak titanen. Så ute på brygga, med båten foran deg og porten bak den.
  { long: 6.2, at: [36.6, 8, 65], see: [31.4, 14, 36], slams: [1.5, 3.1], roar: 4.2 },
  { long: 6, at: [39.6, 1.7, -4.5], see: [33.4, 2.5, 28], slams: [0.9, 2.7, 4.1] },
];
const [FADE, HOLD] = [0.45, 0.5]; // sekunder: overgangen til mørkt, og så lenge du må holde knappen for å hoppe over
const SEEN = 'chimps-portfilm';
const smooth = THREE.MathUtils.smoothstep;

export class GateFilm {
  constructor(game, city, { shots = SHOTS, seen = SEEN, dark = false } = {}) {
    Object.assign(this, { shots, seen, game, city, time: 0, shot: -1, pressed: 0, hits: 0, side: 'R', blow: 9, over: false, timed: false });
    this.was = { at: game.body.position.clone(), turn: game.body.rotation.y, camera: game.camera.rotation.clone(), low: game.low };
    this.skippable = Boolean(localStorage.getItem(seen));
    city.titan.hide();
    city.sheathe();
    game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 };
    game.veil.visible = true;
    game.veil.material.opacity = dark ? 1 : 0;
    if (dark) this.time = FADE;
    this.leaving = 0;
  }

  get mood() { return { tension: 0.9, hunted: false }; }

  // Setter øynene dine et sted og snur deg mot det du skal se.
  stand({ at, see }) {
    const { game } = this;
    const { body, camera } = game;
    const turn = Math.atan2(-(see[0] - at[0]), -(see[2] - at[2]));
    if (game.inVR) body.rotation.y += turn - Math.atan2(-game.forward.x, -game.forward.z);
    else { body.rotation.y = 0; camera.rotation.set(Math.atan2(see[1] - at[1], Math.hypot(see[0] - at[0], see[2] - at[2])) * 0.8, turn, 0); }
    const eye = camera.position.clone().applyEuler(body.rotation);
    body.position.set(at[0] - eye.x, at[1] - eye.y, at[2] - eye.z);
    game.low = body.position.y;
    body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(camera.matrixWorld);
  }

  next() {
    this.shot++;
    this.time = 0;
    this.hits = 0;
    const shot = this.shots[this.shot];
    if (!shot) { this.finish(); return; }
    this.stand(shot);
    this.place();
  }

  // Titanen settes der den skal stå i dette bildet.
  place() {
    const { titan } = this.city;
    const top = (x, z) => this.city.bane.topAt(x, z);
    this.feet = { L: new THREE.Vector3(30, top(30, 41.6), 41.6), R: new THREE.Vector3(34, top(34, 43), 43) };
    titan.figure.root.visible = this.shot === 0; // utenfra er den bak muren
    this.game.say(this.shot ? 'Open the gate to reach the boat.' : 'It is locked in with you.', 3.6);
  }

  update(delta) {
    const { game, city } = this;
    if (game.light || this.over) return;
    this.time += delta;
    // Mørkt før det første bildet.
    if (this.shot < 0) {
      game.veil.material.opacity = Math.min(1, this.time / FADE);
      if (this.time > FADE) this.next();
      return;
    }
    const shot = this.shots[this.shot];
    while (this.hits < shot.slams.length && this.time > shot.slams[this.hits]) { this.hits++; city.slam(32 + (this.side === 'R' ? 1.8 : -1.8), 1.2); this.side = this.side === 'R' ? 'L' : 'R'; }
    this.act(delta, shot);
    if (this.wantsOut(delta)) this.leaving += delta;
    const dark = Math.max(1 - smooth(this.time, 0, FADE), smooth(this.time, shot.long - FADE, shot.long), Math.min(1, this.leaving / FADE));
    game.veil.visible = dark > 0;
    game.veil.material.opacity = dark;
    if (this.leaving > FADE) this.finish();
    else if (this.time >= shot.long) this.next();
  }

  act(delta, shot) { if (this.shot === 0) this.pound(delta, shot); }

  // Hånden trekkes tilbake og slås i muren over porten.
  pound(delta, shot) {
    const { titan } = this.city;
    const coming = shot.slams[this.hits] ?? Infinity;
    const since = this.time - (shot.slams[this.hits - 1] ?? -9);
    const near = coming - this.time;
    const hitting = near < 0.8;
    const much = hitting ? (1 - smooth(near, 0.02, 0.8)) ** 2 : 1 - smooth(since, 0.25, 0.9);
    // Under slaget er det hånden på vei inn som teller, og etterpå den som traff.
    const side = hitting ? this.side : this.side === 'R' ? 'L' : 'R';
    const at = new THREE.Vector3(32 + (side === 'R' ? 1.8 : -1.8), 21, WALL.z1 + 0.6);
    const roar = shot.roar && this.time > shot.roar ? 1 - smooth(this.time, shot.roar + 1.3, shot.roar + 1.9) : 0;
    if (roar && !this.roared) { this.roared = true; this.game.sound?.from('titanbrol', titan.figure.head.toArray(), { level: 2.4, reach: 26 }); }
    titan.figure.update(delta, { feet: this.feet, heading: Math.PI, look: new THREE.Vector3(32, 22, WALL.z1 - 30), roar, reach: { side, at, much, hold: 0.7 } });
  }

  // A eller X i brillene, Enter på skjermen, om du har sett den før.
  wantsOut(delta) {
    if (!this.skippable) return false;
    const { game } = this;
    const pads = game.inVR ? [...(game.renderer.xr.getSession()?.inputSources ?? [])].map((s) => s.gamepad).filter(Boolean) : [];
    if (this.pressed < HOLD) this.pressed = pads.some((p) => p.buttons[4]?.pressed) || game.keys.has('Enter') ? this.pressed + delta : 0;
    return this.pressed >= HOLD;
  }

  // Tilbake dit du var.
  finish() {
    if (this.over) return;
    this.over = true;
    localStorage.setItem(this.seen, '1');
    const { game, city, was } = this;
    game.body.position.copy(was.at);
    game.body.rotation.y = was.turn;
    if (!game.inVR) game.camera.rotation.copy(was.camera);
    game.low = was.low;
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    game.quest.finale = null;
    game.arrive(true);
    city.titan.hide();
    this.done();
  }

  done() { this.city.filmed(); }

  dispose() { this.over = true; }
}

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
    const g = f.guard = new Figure(file, f.game.figureLight, { own: true });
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
