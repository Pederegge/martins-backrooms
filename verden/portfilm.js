// Filmene ved porten. Den første er når du kommer til byen: titanen slår løs på den stengte porten, og utenfor ligger båten.
// Da skjønner du at porten er veien ut. Du flyttes ikke mens du ser på: det blir mørkt, og så står du stille et nytt sted.
import * as THREE from 'three';
import { WALL } from './ruinby.js';

const SHOTS = [
  // Inne i byen, bak titanen. Så ute på brygga, med båten foran deg og porten bak den.
  { long: 6.2, at: [36.6, 8, 65], see: [31.4, 14, 36], slams: [1.5, 3.1], roar: 4.2 },
  { long: 6, at: [39.6, 1.7, -4.5], see: [33.4, 2.5, 28], slams: [0.9, 2.7, 4.1] },
];
const [FADE, HOLD] = [0.45, 0.5]; // sekunder: overgangen til mørkt, og så lenge du må holde knappen for å hoppe over
const SEEN = 'chimps-portfilm';
const smooth = THREE.MathUtils.smoothstep;

export class GateFilm {
  constructor(game, city, { shots = SHOTS, seen = SEEN } = {}) {
    Object.assign(this, { shots, seen, game, city, time: 0, shot: -1, pressed: 0, hits: 0, side: 'R', blow: 9, over: false, timed: false });
    this.was = { at: game.body.position.clone(), turn: game.body.rotation.y, camera: game.camera.rotation.clone(), low: game.low };
    this.skippable = Boolean(localStorage.getItem(seen));
    city.titan.hide();
    city.sheathe();
    game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 };
    game.veil.visible = true;
    game.veil.material.opacity = 0;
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

const RUN = [
  // Oppe ved porten, mens den kommer løpende ned gata. Så utenfor, der den braker inn i muren og strekker armen ut etter deg.
  { long: 3.4, at: [38.4, 7.5, 38.2], see: [31.6, 13, 66], slams: [], from: 101, to: 53 },
  { long: 3.9, at: [38.6, 1.7, 11.5], see: [32, 9.5, 29], slams: [0.55, 2.5], roar: 1.2 },
];
const STRIDE = 7.5; // meter fra et fotspor til det neste med samme fot, halvparten for hvert steg
const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];

// Den andre er når du løper ut av porten: titanen har sett deg og kommer etter. Da skjønner du at du har liten tid.
export class RunFilm extends GateFilm {
  constructor(game, city) { super(game, city, { shots: RUN, seen: 'chimps-loepefilm' }); }

  get mood() { return { tension: 1, hunted: true }; }

  place() {
    const { titan } = this.city;
    const { from } = this.shots[this.shot];
    this.top = (x, z) => this.city.bane.topAt(x, z);
    this.z = from ?? 45;
    this.feet = { L: new THREE.Vector3(30.1, this.top(30.1, this.z), this.z), R: new THREE.Vector3(33.9, this.top(33.9, this.z), this.z - (from ? STRIDE / 2 : 0)) };
    this.steps = 0;
    titan.figure.root.visible = true;
    titan.figure.update(0, { feet: this.feet, heading: Math.PI, look: a.set(32, 4, 20), roar: 0, peek: from ? null : { at: b.set(35, 1, 12), much: 1 } });
    if (!from) return;
    this.game.sound?.from('titanbrol', [32, 20, from - 30], { level: 2.4, rate: 1.1, reach: 26 });
    this.game.say('It is coming for you!', 2.8);
  }

  act(delta, shot) { if (shot.from) this.run(delta, shot); else this.grab(delta, shot); }

  // Den løper: en fot er alltid i lufta, og hvert steg dundrer.
  run(delta, { long, from, to }) {
    const { titan } = this.city;
    const gone = Math.max(0, this.time) / long * (from - to) / (STRIDE / 2);
    const [n, t] = [Math.floor(gone), gone % 1];
    if (n > this.steps) { this.steps = n; this.city.step(this.feet[n % 2 ? 'R' : 'L'], false, false); }
    const move = n % 2 ? 'L' : 'R'; // foten i lufta
    for (const side of ['L', 'R']) {
      const x = side === 'L' ? 30.1 : 33.9;
      const at = side === move ? n - 1 + 2 * smooth(t, 0, 1) : n;
      const z = from - at * STRIDE / 2;
      this.feet[side].set(x, this.top(x, z) + (side === move ? 3.6 * Math.sin(Math.PI * t) : 0), z);
    }
    titan.figure.update(delta, { feet: this.feet, heading: Math.PI, look: a.set(34, 5, 30), roar: smooth(this.time, 0.4, 0.8) * (1 - smooth(this.time, 2, 2.6)) });
  }

  // Den er for stor for porten. Armen kommer ut og griper i sanden.
  grab(delta, shot) {
    const { titan } = this.city;
    const t = this.time;
    if (t > shot.roar && !this.roared) { this.roared = true; this.game.sound?.from('titanbrol', titan.figure.head.toArray(), { level: 2.4, reach: 26 }); }
    const out = smooth(t, 0.7, 1.6);
    // Den kommer på huk, så hodet går inn gjennom porten og ikke gjennom muren over.
    for (const f of Object.values(this.feet)) f.z = 45 - 6.5 * smooth(t, 0.35, 1.25);
    a.set(32.6 + 1.6 * Math.sin(t * 2.2), 2.2 + 2.4 * Math.abs(Math.cos(t * 2.6)), WALL.z0 - 5);
    titan.figure.update(delta, {
      feet: this.feet, heading: Math.PI, look: b.set(35, 1, 12), roar: smooth(t, shot.roar, shot.roar + 0.3) * (1 - smooth(t, 2.6, 3.2)),
      peek: { at: b, much: 1 }, reach: { side: 'R', at: a, much: out, hold: 0.4 },
    });
  }

  done() { this.city.outside(); }
}
