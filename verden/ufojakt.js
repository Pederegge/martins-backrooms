// UFO-en som kommer og tar deg og vennene dine. Strålen er på vei mot deg, men noen dytter deg ut av den. Den tar vennene, og så deg.
// Er det ingen andre der, vil den bare ha deg. Brukes på toppen av trærne i starten (toppen.js) og på stubben i den store jungelen (villstubbe.js).
import * as THREE from 'three';
import { FilmSound } from './filmspraak.js';
import { GLOWING, loadSpace, shader } from './kosmos.js';
import { loadRooms } from './skiprom.js';
import { load } from './lyd.js';
import { Shout } from './rop.js';
import { gap } from './smaatt.js';
import { HIGH, Ufo } from './ufo.js';

const SHINE = 4.2;                             // så stor er lysflekken på bakken, i meter
const [COMES, OVER, BEAM] = [1.6, 7, 7.2];     // sekunder etter at du er oppe: skipet kommer, det er framme, og strålen slås på
const [HOLDS, LIFT] = [2.2, 4.4];              // sekunder strålen står på deg før du løftes, og så til det er mørkt
const [BEHIND, NEARS] = [9, 3.4];              // strålen begynner så langt bak deg, og kommer mot deg så fort, i meter og meter i sekundet
const [PUSH, PUSHED] = [5.2, 0.55];            // farten når du dyttes, og sekundene det varer
const [SNATCH, HELD] = [7, 1.2];               // farten til strålen når den går etter vennene, og sekundene den bruker på hver av dem
const LAST = 10;                               // sekunder etter dyttet er alle tatt uansett
const [SLOW, QUICK, TIRES] = [1.5, 5.5, 7];    // så fort jakter den på deg, og sekundene før den er raskest
const HUSH = 1.1;                              // så lenge er alt helt stille før strålen slås på
const EMPTY = 2.2;                             // og etter at den siste vennen er borte, før du skjønner at det er deg den vil ha
const RISEN = 8;                               // så høyt kommer du, i meter

const smooth = THREE.MathUtils.smoothstep;
// En figur i strålen tegnes etter den, så den ikke drukner i lyset.
export function inBeam(chimp) {
  for (const m of chimp.figure.meshes) { m.material.transparent = true; m.renderOrder = 5; }
}
const SOUNDS = ['ufo', 'ping', 'hjerte', 'sjimp-rop', 'straale', 'straalejakt', 'loft', 'avgang', 'hyper', 'sjimp-skrik', 'sjimp-skrik2'];

export class Raid {
  // group er det alt legges i, floor(x, z) høyden på det man står på, og low høyden der vennene står.
  constructor(game, group, { floor, low = 0 }) {
    Object.assign(this, { game, group, floor, low, taken: null, held: 0, leaving: 0, mates: [], phase: 'comes', spot: new THREE.Vector2() });
  }

  // Så langt bak deg strålen begynner.
  get from() { return BEHIND; }

  // Dit en venn løper.
  refuge(m) { return m.somewhere(); }

  get on() { return this.taken !== null; }

  // Så mye høyere den henger når dere er høyt over bakken.
  get up() { return 0; }

  // Hvor mye dis det er i lufta mens den er her.
  haze() {}

  // Alt det trenger er på plass, og nå kommer den.
  start() {
    const { game } = this;
    if (!this.ufo) this.ship();
    this.film ??= new FilmSound(game.sound);
    this.taken = 0;
    this.phase = 'comes';
    for (const m of this.mates) m.leave();
    for (const name of SOUNDS) load(game.context, name).catch(() => {});
    loadSpace(game.renderer);
    loadRooms(game.renderer).catch(() => {}); // rommet med vinduet, så det står der når du kommer om bord
  }

  // Så mørkt er det for øynene dine. Når du er løftet, går turen videre.
  get carried() { return (this.lifted ?? 0) > LIFT; }

  get dark() { return smooth(this.lifted ?? 0, LIFT - 0.5, LIFT - 0.1); }

  // UFO-en lages først når du går bort til stubben, så den er klar når du er oppe.
  ship() {
    const { group } = this;
    for (const theme of ['ufo', 'tatt']) this.game.sound?.score?.heart(theme); // hentes nå, så musikken er klar når den kommer
    this.ufo = new Ufo(group);
    this.shine = new THREE.Mesh(new THREE.PlaneGeometry(2 * SHINE, 2 * SHINE, 10, 10).rotateX(-Math.PI / 2), shader({ uBeam: { value: 0 } }, `uniform float uBeam; void main() {
      float r = length(vUv * 2.0 - 1.0);
      gl_FragColor = vec4(vec3(0.2, 0.9, 0.58) * (0.5 * smoothstep(0.62, 0.42, r) + 0.35 * pow(max(1.0 - r, 0.0), 1.6)) * uBeam, 1.0);
      #include <colorspace_fragment>
    }`, { ...GLOWING, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.shine.frustumCulled = false;
    this.shine.renderOrder = 3;
    this.shine.visible = false;
    group.add(this.shine);
    this.game.cold = true;
  }

  // Lysflekken følger bakken.
  lay(beam) {
    const { shine, spot } = this;
    shine.visible = beam > 0;
    if (!beam) return;
    const at = shine.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) at.setY(i, this.floor(spot.x + at.getX(i), spot.y + at.getZ(i)) + 0.04);
    at.needsUpdate = true;
    shine.position.set(spot.x, 0, spot.y);
    shine.material.uniforms.uBeam.value = beam;
  }

  // Vennene løper fra strålen, og den tar en om gangen. Svarer med den den er etter nå.
  escape(delta) {
    const { game: { head }, spot, mates } = this;
    for (const m of [...mates]) {
      const { chimp } = m;
      if (m.risen !== undefined) {
        if (!m.shown) { m.shown = true; inBeam(chimp); }
        this.light(m, 1);
        m.risen += delta;
        this.rise(m, delta);
        if (chimp.ground > this.ufo.ufo.position.y - 1) { mates.splice(mates.indexOf(m), 1); m.dispose(); }
        continue;
      }
      if (this.taken < COMES) { m.update(delta, head, { x: m.x, z: m.z, act: 'sit' }); continue; }
      if (!m.flight || gap(m.flight, m) < 0.6) m.flight = this.refuge(m);
      if (!m.cried) { m.cried = true; m.cry('sjimp-skrik2', 1.2); }
      m.update(delta, head, { close: 0.4, speed: 3, ...m.flight });
    }
    const free = mates.filter((m) => m.risen === undefined);
    if (this.phase === 'snatches' && this.since > this.last) for (const m of free) m.risen = 0;
    return free.sort((a, b) => gap(a, { x: spot.x, z: spot.y }) - gap(b, { x: spot.x, z: spot.y }))[0] ?? null;
  }

  // Oppover i strålen, mens den spreller.
  rise(m, delta) {
    const { chimp, risen } = m;
    chimp.ground += delta * (1 + 9 * risen);
    chimp.heading += delta * 3;
    const arm = (s) => m.at(0.34 * s, 0.9 + 0.35 * Math.sin(risen * 13 + s), 0.2);
    chimp.update(delta, this.game.head, { hands: { L: arm(1), R: arm(-1) }, mood: 'horror' });
  }

  // Sekundene strålen bruker på hver av dem, og sekundene før alle er tatt uansett.
  get spends() { return HELD; }

  get last() { return LAST; }

  // Strålen er så lys at en venn foran den bare blir en skygge, så den får lys fra din side også.
  light({ x, z, chimp: { figure, ground } }, much) {
    const { x: hx, z: hz } = this.game.head;
    const far = Math.hypot(hx - x, hz - z) || 1;
    figure.uniforms.uLamp.value.set(1.5, 1.9, 1.8).multiplyScalar(much);
    figure.uniforms.uLampAt.value.set(x + (1.6 * (hx - x)) / far, ground + 1.3, z + (1.6 * (hz - z)) / far);
  }

  next(phase) { this.phase = phase; this.since = 0; }

  // Strålen flytter seg mot et sted. Svarer med hvor langt det var igjen.
  toward(at, speed, delta) {
    const way = new THREE.Vector2(at.x, at.z).sub(this.spot);
    const far = way.length();
    if (far > 0.01) this.spot.addScaledVector(way, Math.min(1, (speed * delta) / far));
    return far;
  }

  take(delta) {
    const { game } = this;
    const { head, sound } = game;
    const before = this.taken;
    const t = this.taken += delta;
    this.since = (this.since ?? 0) + delta;
    if (before <= 0.3 && t > 0.3) sound?.once('ufo');
    this.swell(delta, before, t);
    const prey = this.escape(delta);
    this[this.phase](delta, prey);
    this.stumble(delta);
    const beam = smooth(t, BEAM, BEAM + 0.8);
    this.ufo.update(t, { spot: this.spot, ground: this.floor(this.spot.x, this.spot.y), come: smooth(t, COMES, OVER), beam, head, up: this.up });
    this.lay(beam);
    this.haze(0.35 * smooth(t, COMES, OVER) + 0.65 * beam);
    if (beam) this.listen(beam);
    const lit = beam * smooth(3, 1, Math.hypot(head.x - this.spot.x, head.z - this.spot.y));
    game.me?.figure.uniforms.uAura.value.set(0.05 * lit, 0.24 * lit, 0.15 * lit);
  }

  // En tone som stiger og stiger mens den kommer. Så er alt stille, og så kommer strålen med et støt.
  swell(delta, before, t) {
    const { film, phase } = this;
    if (!film) return;
    if (before <= BEAM - HUSH && t > BEAM - HUSH) film.still(HUSH);
    if (before <= BEAM && t > BEAM) { film.brass(1); this.game.shudder?.(0.8, 420); }
    const comes = t < BEAM - HUSH ? smooth(t, COMES, BEAM - HUSH) : 0;
    const chased = phase === 'hunts' ? smooth(this.since, EMPTY, EMPTY + 5) : this.lifted ? 1 - smooth(this.lifted, LIFT - 1.2, LIFT - 0.4) : 0;
    film.update(delta, { drone: 0.7 * comes + 0.3 * chased, rise: 0.8 * comes + 0.55 * chased, pulse: comes ? 0.8 + 1.4 * comes : 0 });
  }

  // Skipet er på vei. Er vennene her, begynner strålen bak deg.
  comes(delta, prey) {
    const { game: { head, forward, sound }, spot } = this;
    const back = prey ? this.from / (Math.hypot(forward.x, forward.z) || 1) : 0;
    if (this.taken < OVER - 1.5) spot.set(head.x - forward.x * back, head.z - forward.z * back);
    else if (!prey) this.toward(head, 9, delta);
    if (this.taken < BEAM) return;
    sound?.once('straale');
    this.game.shudder?.(0.5, 200);
    this.next(prey ? 'nears' : 'holds');
  }

  // Den er på vei mot deg. Rett før den når fram, dytter noen deg bort.
  nears(delta) {
    const { game, spot, mates } = this;
    if (this.toward(game.head, NEARS + 0.8 * this.since, delta) > 1.5 && this.since < 7) return;
    const away = new THREE.Vector2(game.head.x, game.head.z).sub(spot);
    if (away.length() < 0.1) away.set(game.forward.x, game.forward.z);
    this.shove = { way: away.normalize(), left: PUSHED };
    game.slings?.drop(false);
    game.arms.letGo();
    game.sound?.once('stot');
    for (const side of ['L', 'R']) game.shudder?.(1, 260, side);
    const kiki = mates.find((m) => m.who.name === 'Kiki') ?? mates[0];
    if (kiki) { kiki.cry('sjimp-rop', 2.2); this.shout(kiki); }
    this.next('snatches');
  }

  // Du flyttes fort, men kort, og stopper mot det som er fast.
  stumble(delta) {
    const { game, shove } = this;
    if (!shove || shove.left <= 0 || game.trip) return;
    const speed = PUSH * (shove.left / PUSHED);
    shove.left -= delta;
    const { head, body } = game;
    const fixed = game.collide(head.x + shove.way.x * speed * delta, head.z + shove.way.y * speed * delta);
    body.position.x += fixed.x - head.x;
    body.position.z += fixed.z - head.z;
    body.updateMatrixWorld(true);
    head.setFromMatrixPosition(game.camera.matrixWorld);
  }

  // Ropet står over den som roper.
  shout(m) {
    this.call = new Shout(m.chimp.root, 1.25 / m.size);
  }

  hush() {
    if (!this.call) return;
    this.call.dispose();
    this.call = null;
  }

  snatches(delta, prey) {
    if (this.since > 3) this.hush();
    if (this.holding > 0) { this.holding -= delta; return; }
    if (!prey) { this.next('hunts'); this.film?.still(EMPTY - 0.6); this.pulse = EMPTY - 0.8; return; }
    if (this.toward(prey, SNATCH, delta) > 0.7) return;
    prey.leave();
    prey.risen = 0;
    this.holding = this.spends;
    prey.cry('sjimp-skrik', 1.8);
    this.game.sound?.from('loft', [prey.x, prey.chimp.ground + 1, prey.z], { level: 1.2, reach: 8 });
  }

  // Nå er det deg den leter etter.
  hunts(delta) {
    const far = this.toward(this.game.head, SLOW + (QUICK - SLOW) * smooth(this.since, 0, TIRES), delta);
    this.pulse = (this.pulse ?? 0) - delta;
    if (this.pulse < 0) { this.pulse = THREE.MathUtils.lerp(0.45, 1, Math.min(1, far / 12)); this.game.sound?.once('hjerte'); }
    if (far < 1.1) this.catch();
  }

  // Den står på deg, og så løftes du.
  holds(delta) {
    this.toward(this.game.head, 6, delta);
    if (this.since > HOLDS) this.catch();
  }

  catch() {
    const { game } = this;
    game.trip = { kind: 'holdt', time: 0, speed: 0 }; // herfra kan du bare se
    game.slings?.drop(false);
    game.arms.letGo();
    game.sound?.once('loft');
    game.sound?.once('sjimp-skrik');
    game.shudder?.(1, 400);
    this.stood = game.low;
    this.lifted = 0;
    this.next('lifts');
  }

  lifts(delta) {
    const { game } = this;
    this.lifted += delta;
    this.toward(game.head, 6, delta);
    this.draw?.(delta);
    game.low = this.stood + RISEN * Math.min(1, this.lifted / LIFT) ** 1.7;
    game.body.position.y = game.low;
  }

  // Du hører hvor strålen er. Den dunker og hyler høyere og fortere jo nærmere den er.
  listen(beam) {
    const { game: { head, sound }, spot } = this;
    const near = 1 - Math.min(1, Math.hypot(head.x - spot.x, head.z - spot.y) / 15);
    const at = [spot.x, head.y - (this.lifted ? 1 : 0), spot.y];
    this.hum ??= sound?.hold('straalejakt', at, { reach: 4 });
    this.hum?.set({ level: beam * (0.8 + 0.7 * near), rate: 0.8 + 0.75 * near ** 1.5 + 0.1 * (this.lifted ?? 0), at });
  }

  quiet() {
    this.hush();
    this.hum?.stop();
    this.hum = null;
    this.film?.dispose();
    this.film = null;
    this.game.me?.figure.uniforms.uAura.value.set(0, 0, 0);
  }
}
