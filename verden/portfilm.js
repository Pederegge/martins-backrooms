// Filmene ved porten. Den første er når du kommer til byen: titanen slår løs på den stengte porten, og utenfor ligger båten.
// Da skjønner du at porten er veien ut. Du flyttes ikke mens du ser på: det blir mørkt, og så står du stille et nytt sted.
import * as THREE from 'three';
import { WALL } from './ruinby.js';
import { Run } from './titanlop.js';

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

// Gata ned mot porten, uten å løpe inn i husene, og ut på stranden.
const STREET = [[32.4, 108], [32.4, 84], [32, 62], [32, 45], [32, 22]].map(([x, z]) => ({ x, z }));
const OUT = [[32, 66], [32, 45], [32, 25.5]].map(([x, z]) => ({ x, z }));
const RUN = [
  // Oppe ved porten, mens den kommer løpende ned gata. Så nede på stranden, der den kommer ut gjennom porten og stanser.
  { long: 4.4, at: [37.6, 5.5, 37.6], see: [32, 8, 60], slams: [], way: STREET },
  { long: 6.1, at: [37.5, 1.7, 7.5], see: [32.4, 11.5, 30], slams: [], way: OUT, stops: true, roar: 3.7 },
];
const AHEAD = 9; // meter du er kommet lenger fram når filmen er slutt, så den ikke står over deg
const look = new THREE.Vector3();

// Den andre er når du løper ut av porten: titanen har sett deg og kommer etter, helt ut på stranden.
export class RunFilm extends GateFilm {
  constructor(game, city) {
    super(game, city, { shots: RUN, seen: 'chimps-loepefilm' });
    this.was.at.z -= AHEAD;
    const eyes = [game.head.x, game.head.z - AHEAD];
    this.was.low += city.bane.groundAt(...eyes) - city.bane.groundAt(game.head.x, game.head.z);
    this.was.at.y = this.was.low;
  }

  get mood() { return { tension: 1, hunted: true }; }

  place() {
    const { city, city: { titan, bane } } = this;
    const { way, stops } = this.shots[this.shot];
    this.run = new Run({ way, stops, roads: stops ? null : city.world.roads, topAt: (x, z) => bane.topAt(x, z), onLand: (at) => city.step(at, false, false) });
    this.roared = false;
    this.still = 0;
    titan.figure.root.visible = true;
    titan.figure.reset();
    this.pose(0);
    if (stops) return;
    this.game.sound?.from('titanbrol', [32, 20, 84], { level: 2.4, rate: 1.1, reach: 26 });
    this.game.say('It is coming for you!', 2.8);
  }

  pose(delta, roar = 0) {
    const { run, city: { titan } } = this;
    const { hip, feet, heading } = run;
    if (this.stands) look.set(33, 1, 12); else look.set(hip.x + Math.sin(heading) * 34, 5, hip.z + Math.cos(heading) * 34);
    titan.figure.update(delta, { feet, heading, look, roar, run: this.still ? { ...run.pose, much: run.pose.much * (1 - smooth(this.still, 0, 0.9)) } : run.pose });
  }

  act(delta, shot) {
    const { run, city: { titan } } = this;
    run.update(delta);
    if (run.done && shot.stops) this.still += delta;
    this.stands = shot.stops && this.time > shot.roar - 1;
    if (shot.roar && this.time > shot.roar && !this.roared) { this.roared = true; this.game.sound?.from('titanbrol', titan.figure.head.toArray(), { level: 2.6, reach: 26 }); this.game.shudder(0.8, 700); }
    const roar = shot.stops ? smooth(this.time, shot.roar, shot.roar + 0.35) * (1 - smooth(this.time, shot.roar + 1.7, shot.roar + 2.2)) : 0.35;
    this.pose(delta, roar);
  }

  done() { this.city.outside(true); }
}
