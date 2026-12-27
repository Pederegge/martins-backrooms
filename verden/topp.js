// Toppen av den store jungelen, over løvet: dekk og taubruer, paviljongen med utsikten, bålet og klokkespillet, og døgnet der oppe.
// Den ligger i det samme kartet som bakken. Når hodet ditt kommer opp gjennom løvet, slutter vi å tegne jungelen under, og tegner toppen og hele landet rundt i stedet.
// Løvet er så tett akkurat der at man ikke ser det. Kartet står i toppkart.js, og utseendet i toppbygg.js.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { Fires } from './bakkelys.js';
import { shared } from './flater.js';
import { sky } from './kronehimmel.js';
import { passing } from './nattehimmel.js';
import { air, setMood } from './ruinlys.js';
import { THEMES } from './tema.js';
import { HASTE, HOURS, STOPS } from './toppdogn.js';
import { HEARTHS } from './toppkrok.js';
import { CHIME, DECKS, FIRE, MIDDLE, RISE, STAIRS } from './toppkart.js';
import { night } from './villstoff.js';

const FAR = 3400;
const SLACK = 0.5;      // så mye lavere må du ned igjen før det bytter tilbake, i meter
const RUSH = 60;        // så fort går tiden når UFO-en vil ha det mørkt
const [, [, , , , FLOOR]] = DECKS;
// Hvor på døgnet det er på toppen når det er [steg, sekunder] i jungelen under, og omvendt. Kommer du opp om dagen, er sola snart på vei ned.
const UP = [[3, 22], [4, 0], [5, 0], [6, 10], [7, 0], [8, 10], [9, 0], [10, 4], [11, 4], [0, 10]];
const DOWN = [[9, 20], [0, 0], [0, 60], [0, 300], [1, 25], [2, 15], [3, 4], [4, 5], [5, 60], [6, 0], [7, 0], [8, 10]];

export class Treetop {
  constructor(chapter) {
    const { game, bane } = chapter;
    Object.assign(this, { chapter, game, bane, open: false, out: false, ring: 0, clock: { step: 4, time: 0 } });
    this.look = bane.scenery.top;
    this.group = new THREE.Group();   // det andre legger til her, synes bare på toppen
    this.look.group.add(this.group);
    this.both = new THREE.Group();    // og dette synes både oppe og nede
    game.world.group.add(this.both);
    this.fires = new Fires(this.group, [{ at: [FIRE.x, FLOOR + 0.1, FIRE.z], flame: 0.85, reach: 11, tint: [3, 1.3, 0.4] }, ...HEARTHS.filter((f) => !f.kept).map((f) => ({ at: [f.x, f.y - 0.04, f.z], flame: f.flame, reach: 7, tint: [2.7, 1.15, 0.36] })), ...this.look.lit.map((at) => ({ at, tint: [2.2, 1.2, 0.48], reach: 9 }))]);
    this.fires.off();
  }

  // Om natten er det bålmusikk her oppe. Den åpner seg når nordlyset er sterkt, og når en komet går forbi.
  get mood() {
    if (night.value < 0.5 || !THEMES.baal) return { tension: 0.1, heat: 0.6, hunted: false, theme: 'tretopp' };
    const swell = 0.5 - 0.5 * Math.cos(this.chapter.time * 0.07); // rolig opp og ned på halvannet minutt
    return { tension: 0, heat: Math.max(swell * sky.uAurora.value, passing(air.uTime.value)), hunted: false, theme: 'baal' };
  }

  get lines() { return ['Above', 'the trees']; }

  // Tauene og skiltet er de samme oppe og nede.
  share(...things) { for (const m of things) if (m) this.both.add(m); }

  // Er dette stedet inne i trappa, eller i hullet i løvet over lagunen?
  through(x, z) {
    if (STAIRS.some((s) => x > s.x0 - 0.6 && x < s.x1 + 0.6 && z > s.z0 - 0.6 && z < s.z1 + 0.6)) return true;
    return this.game.swims || this.game.slings?.hanging || this.chapter.rides?.on;
  }

  // Bytter mellom det man ser oppe og nede.
  swap(open) {
    const { chapter, game, bane, look } = this;
    if (open === this.open) return;
    this.open = open;
    bane.aloft = open;
    look.group.visible = open;
    bane.scenery.below.visible = chapter.group.visible = !open;
    game.camera.far = open ? FAR : 260;
    game.camera.updateProjectionMatrix();
    if (open) {
      const [step, time] = UP[chapter.night.step];
      if (!this.kept) this.clock = { step, time };
      this.kept = false;
      this.hush(chapter.night.fires);
      this.shaded = null;
      sky.uShift.value.copy(look.shift);
      this.light();
    } else {
      this.hush(this.fires);
      sky.uAurora.value = 0;
      chapter.night.to(...DOWN[this.clock.step]);
    }
    if (game.me) game.me.figure.samples = null;
  }

  // Setter deg rett på et av dekkene, uten å gå opp trappa. x og z er meter, turn er som i game.place.
  put(x, z, turn = 0) {
    const { chapter, game, bane } = this;
    bane.landing = true;
    chapter.lift = Infinity;
    game.place({ x: x / CELL - 0.5, y: z / CELL - 0.5, turn });
    this.arrive = 0.6;
    this.swap(true);
  }

  hush(fires) { fires.off(); fires.crackle?.stop(); fires.crackle = fires.heard = null; }

  // Løv rundt deg når du kommer opp gjennom det, eller faller ned i det.
  rustle(much = 1) {
    const { game } = this;
    const { x, y, z } = game.head;
    this.look.bits.burst({ x, y, z }, Math.round(26 * much), 0.8, 1.2);
    game.sound?.from('blader', [x, y, z], { level: 0.7 + 0.6 * much, rate: 0.75, reach: 4 });
    game.shudder?.(0.25 * much, 120);
  }

  update(delta) {
    const { game, chapter } = this;
    const { head } = game;
    if (this.arrive) { this.arrive = Math.max(0, this.arrive - delta); if (!this.arrive) this.bane.landing = false; }
    if (!this.open) {
      if (head.y > RISE + SLACK) { this.swap(true); if (!game.trip) this.rustle(0.8); }
      return;
    }
    this.out ||= head.y > FLOOR + 0.35; // hodet er over løvet for første gang
    this.emerge(delta);
    if (head.y < RISE && !game.trip && !this.arrive) {
      if (head.y - this.bane.floorFor(head.x, head.z, head.y) < 1.2 && head.y < RISE - 3) { this.swap(false); return; } // du står trygt på bakken
      if (this.through(head.x, head.z)) { this.rustle(game.swims ? 1.2 : 0.5); this.swap(false); return; }
      this.rustle(1.2);
      if (!chapter.rides || chapter.story) { chapter.fall(); return; } // mens historien går, tar løvet imot deg, og du står der du sto
      this.swap(false); // ellers faller du helt ned, se villstup.js
      return;
    } else if (head.y < RISE - 3 && !this.arrive) { this.swap(false); return; } // du reiste et annet sted
    this.tick(delta);
    this.look.planets.visible = night.value > 0.01 && !chapter.story; // når UFO-en kommer, skal den ha himmelen for seg selv
    this.fires.fires.forEach((f, i) => { f.level = f.flame ? (0.7 + 0.3 * night.value) * (i ? 1 : 1 + 0.7 * (chapter.play?.heat ?? 0)) : 0.15 + 0.85 * night.value; });
    this.fires.update(chapter.time, head);
    this.fires.listen(game.sound, head);
    this.look.update(delta, chapter.time, game);
    this.sway(delta);
  }

  // Inne i løvet er det skygge. Så stikker du hodet opp: lyset kommer, bladene virvler, og alle sommerfuglene letter.
  emerge(delta) {
    const { game, look, chapter } = this;
    const { x, y, z } = game.head;
    const inside = y < FLOOR + 0.3 && y > RISE - 1 && this.through(x, z) && !game.swims;
    const was = this.shut ?? 0;
    this.shut = inside ? Math.min(1, was + delta * 1.4) : Math.max(0, was - delta * 2.2);
    if (this.shut < 0.01) this.shut = 0;
    if (this.shut !== was) this.light();
    if (inside) this.hid = true;
    look.rise.visible = chapter.time - (this.rose ?? -99) < 11;
    if (!this.hid || inside || y < FLOOR + 0.3) return;
    this.hid = false;
    if (chapter.time - (this.rose ?? -99) < 12) return;
    this.rose = chapter.time;
    look.rise.visible = true;
    look.rise.material.uniforms.uFrom.value.set(x, FLOOR + 0.7, z);
    look.rise.material.uniforms.uStart.value = air.uTime.value;
    for (let i = 0; i < 5; i++) look.bits.burst({ x: x + 1.4 * Math.cos(i * 1.26), y: FLOOR + 0.4, z: z + 1.4 * Math.sin(i * 1.26) }, 13, 0.9, 2.6);
    game.sound?.from('blader', [x, y, z], { level: 1.5, rate: 0.62, reach: 6 });
    game.shudder?.(0.35, 260);
  }

  // --- Døgnet ---

  // Rett til en tid på døgnet, se HOURS i toppdogn.js. 4 er solnedgangen, og 8 er natt.
  jump(step, time = 0) { this.clock = { step, time }; this.goal = undefined; this.shaded = null; if (this.open) this.light(); else this.kept = true; }

  // Skynder seg fram til et steg, for eksempel til 7, som er når det blir helt mørkt.
  rush(step, speed = RUSH) { this.goal = step; this.speed = speed; }

  // Står det stille? Da går ikke tiden før noen ber om det.
  hold(on = true) { this.held = on; }

  tick(delta) {
    const { clock, game } = this;
    const before = clock.step;
    if (!this.held || this.goal !== undefined) clock.time += delta * (this.goal === undefined ? 1 : this.speed ?? HASTE);
    while (clock.time >= HOURS[clock.step][0]) {
      clock.time -= HOURS[clock.step][0];
      clock.step = (clock.step + 1) % HOURS.length;
      if (clock.step === this.goal) { this.goal = this.speed = undefined; clock.time = 0; }
    }
    const [, a, b, , , , , n0, n1] = HOURS[clock.step];
    if (clock.step !== before && clock.step === 5 && THEMES.baal) game.sound?.score?.heart?.('baal'); // hentes mens sola går ned
    const still = a === b && n0 === n1 && before === clock.step;
    if (!still) this.light();
    this.wait = (this.wait ?? 0) - delta;
    if (this.wait < 0 && !still) { this.wait = 0.5; if (game.me) game.me.figure.samples = null; }
  }

  light() {
    const { clock, look } = this;
    const [seconds, a, b, n0, n1, m0, m1, a0, a1] = HOURS[clock.step];
    const t = clock.time / seconds;
    const part = t * t * (3 - 2 * t);
    setMood(a, b, part);
    night.value = n0 + (n1 - n0) * part;
    sky.uMist.value = (m0 + (m1 - m0) * part) * 0.5; // mindre dis enn i dalen, så fargene står
    if (this.shut) for (const k of ['uSoft', 'uSunny']) air[k].value.multiplyScalar(1 - 0.5 * this.shut); // det er skygge inne i løvet
    sky.uAurora.value = a0 + (a1 - a0) * part;
    const { uLow, uGlowing, uWay, uSunny } = air;
    shared.uFogColour.value.setRGB(...uLow.value.clone().lerp(uGlowing.value, 0.25).toArray(), THREE.LinearSRGBColorSpace);
    // Skyggene følger sola, i små hopp.
    const { shade } = look;
    if (uSunny.value.x > 0.05 && (!this.shaded || this.shaded.dot(uWay.value) < 0.9995)) {
      this.shaded = uWay.value.clone();
      shade.camera.position.set(MIDDLE.x, FLOOR, MIDDLE.z).addScaledVector(this.shaded, 95);
      shade.camera.lookAt(MIDDLE.x, FLOOR, MIDDLE.z);
      shade.camera.updateMatrixWorld(true);
      shade.drawn = false;
    }
    shade.use();
    for (const m of look.daily) m.visible = night.value < 0.6;
    for (const m of look.nightly) m.visible = night.value > 0.01;
    this.bane.air = night.value > 0.5 ? 'jungelnatt' : 'dag';
  }

  // Tar nettleseren en pause, settes lyset tilbake etterpå.
  relight() { this.shaded = null; sky.uShift.value.copy(this.look.shift); this.light(); }

  // --- Klokkespillet ---

  get near() { const { head } = this.game; return this.open && Math.hypot(head.x - CHIME.x, head.z - CHIME.z) < 2.2 && Math.abs(head.y - FLOOR - 1) < 1.6; }

  press() { if (this.near) this.strike(); }

  // Tiden løper til neste vakre stund på dagen.
  strike(hard = 0.7, mine = true) {
    if (this.ring > 1.6 || this.held) return;
    if (mine) this.chapter.play?.tell('klokke', { h: hard });
    this.ring = 3;
    const { game, clock } = this;
    this.tones = [1.5, 1.88, 2.24, 2.98].map((rate, i) => ({ rate, at: this.chapter.time + i * 0.13, level: 0.28 + 0.2 * hard }));
    game.shudder?.(0.5, 200);
    this.goal = STOPS.find((s) => s > clock.step) ?? STOPS[0];
    this.speed = HASTE;
  }

  sway(delta) {
    const { game } = this;
    const { time } = this.chapter;
    this.ring = Math.max(0, this.ring - delta);
    while (this.tones?.length && this.tones[0].at <= time) { const { rate, level } = this.tones.shift(); game.sound?.from('metall', [CHIME.x, FLOOR + CHIME.high, CHIME.z], { level, rate, reach: 9 }); }
    this.look.pipes.forEach((m, i) => { m.rotation.x = 0.02 * Math.sin(time * 0.9 + i) + 0.3 * (this.ring / 3) ** 1.6 * Math.sin(this.ring * 9 + i * 1.3); m.rotation.z = 0.02 * Math.sin(time * 0.7 + i * 2); });
    if (!game.inVR || !this.near) { this.last = null; return; }
    const at = new THREE.Vector3(CHIME.x, FLOOR + CHIME.high, CHIME.z);
    this.last ??= {};
    for (const [side, hand] of Object.entries(game.hands())) {
      if (!hand) continue;
      const was = this.last[side];
      const speed = was ? hand.position.distanceTo(was) / Math.max(delta, 0.001) : 0;
      this.last[side] = hand.position.clone();
      if (hand.position.distanceTo(at) < 0.62 && speed > 0.8) this.strike(Math.min(1, speed / 4));
    }
  }

  leave() {
    this.hush(this.fires);
    this.fires.dispose();
    sky.uAurora.value = 0;
    this.bane.aloft = false;
  }
}
