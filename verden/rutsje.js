// Det som skjer på lekene i den store jungelen: rutsjebanene, hva du får vite når du kommer bort til en leke, og kanten av synsfeltet når det går fort.
// Hvor lekene er, står i lekekart.js, og tauene er i slenge.js.
import * as THREE from 'three';
import { LIFTS, SLIDES, SWING, WHEEL, along } from './lekekart.js';
import { PLANK } from './villferd.js';
import { play } from './oppgaver.js';

const EYES = 0.75;      // øynene over bakken når du står, og 0,62 over renna når du sitter i den
const SEAT = 0.62;
const NEAR = 0.75;      // så nær midten av renna må du være for å bli med
const START = 2.2;      // farten i det du setter deg, i meter i sekundet
const PICKUP = 2.6;     // og så mye fortere går det for hvert sekund
const OUT = [0.86, 2.2]; // farten du har med deg ut av enden: så stor del bortover, og så mye opp
const AGAIN = 1.2;      // sekunder før du kan sette deg igjen
const TIMES = 2;        // så mange ganger får du vite det samme
const { smoothstep: smooth } = THREE.MathUtils;

const TIPS = [
  { key: 'stup', words: () => 'Run off the end\nand dive in!', at: ({ x, y, z }) => x > PLANK.x0 - 1 && x < PLANK.x1 + 1 && z < PLANK.z1 + 0.6 && z > PLANK.z0 && Math.abs(y - PLANK.h0 - EYES) < 1 },
  { key: 'loft', words: () => 'Grab the vine.\nIt lifts you up!', at: ({ x, y, z }) => LIFTS.some((s) => !s.shut && Math.hypot(s.x - x, s.z - z) < 2.6 && Math.abs(s.y - 4.2 - y) < 1.6) },
  { key: 'huske', words: () => 'Grab the rope\nand jump off!', at: ({ x, y, z }) => Math.hypot(SWING.x - x, SWING.z + SWING.lean[1] - z) < 2.2 && y > 3.4 },
  { key: 'snurr', words: () => 'Grab a rope and hold on.\nLet go to fly!', at: ({ x, y, z }) => Math.hypot(WHEEL.x - WHEEL.arm - x, WHEEL.z - z) < 2 && y < 2.4 },
];

export class Rides {
  constructor(chapter) {
    Object.assign(this, { chapter, game: chapter.game, on: null, wait: 0, told: {} });
    this.spot = new THREE.Vector3();
    this.next = new THREE.Vector3();
  }

  // Står, sitter eller faller du ned i en av rennene? Svarer med banen og hvor langt nede på den du er.
  find() {
    const { head, low } = this.game;
    const feet = low + this.taller;
    for (const slide of SLIDES) {
      let best = null;
      for (let i = 0; i < slide.count - 10; i++) { // helt nederst går folk forbi på bakken
        const p = slide.path[i];
        const over = feet - p.y;
        if (over < -0.7 || over > 0.9) continue;
        const far = Math.hypot(p.x - head.x, p.z - head.z);
        if (far < (best?.far ?? NEAR)) best = { slide, far, i };
      }
      if (best) return { slide, at: (best.i / slide.count) * slide.long };
    }
    return null;
  }

  // Den som er høyere eller lavere enn vanlig i brillene, står på bakken med hodet et annet sted.
  get taller() { return this.game.inVR ? (this.game.standing ?? EYES) - EYES : 0; }

  update(delta) {
    const { game } = this;
    this.wait = Math.max(0, this.wait - delta);
    if (game.trip || this.chapter.story) { this.stop(); return; } // slår du på gongen igjen, er det historien som gjelder
    if (this.on) { this.ride(delta); return; }
    const { held } = game.slings ?? {};
    // I tauet som snurrer lukker kanten av synsfeltet seg med farten. Det er det som holder kvalmen borte.
    if (held?.sling.wheel) game.dragged = Math.max(game.dragged ?? 0, 0.9 * smooth(held.speed.length(), 2, 9));
    if (!this.wait && !held && !game.arms.climbing && !game.stuck) {
      const found = this.find();
      if (found) { this.sit(found); return; }
    }
    this.hint(delta);
  }

  sit({ slide, at }) {
    const { game } = this;
    along(slide, at, this.spot);
    const down = game.inVR ? -game.arms.velocity.y : game.fallSpeed || 0;
    this.on = { slide, at, time: 0, speed: Math.min(slide.pace, START + 0.3 * Math.max(0, down)), off: new THREE.Vector3(game.head.x - this.spot.x, game.head.y - this.spot.y - SEAT, game.head.z - this.spot.z) };
    game.stuck = true; // nå er det banen som flytter deg
    game.jumping = 0;
    game.arms.letGo();
    game.fallSpeed = 0;
    game.gliding = null;
    game.homing = false;
    game.sound?.from('kroppsfall', [this.spot.x, this.spot.y, this.spot.z], { level: 0.6, rate: 1.4, reach: 3 });
    game.shudder?.(0.4, 90);
  }

  ride(delta) {
    const { game, on, on: { slide } } = this;
    on.time += delta;
    on.speed += Math.min(PICKUP * delta, slide.pace - on.speed);
    on.at += on.speed * delta;
    const done = on.at >= slide.long;
    along(slide, on.at, this.spot);
    on.off.multiplyScalar(Math.exp(-6 * delta)); // du glir ned i sittende stilling
    const { head, body } = game;
    body.position.x += this.spot.x + on.off.x - head.x;
    body.position.z += this.spot.z + on.off.z - head.z;
    game.low += this.spot.y + SEAT + on.off.y - head.y;
    body.position.y = game.low;
    body.updateMatrixWorld(true);
    head.setFromMatrixPosition(game.camera.matrixWorld);
    const much = smooth(on.speed, 1, 9);
    game.dragged = Math.max(game.dragged ?? 0, 0.3 + 0.4 * much);
    const at = [head.x, head.y - 0.4, head.z];
    this.wind ??= game.sound?.hold('susing', at, { reach: 3 });
    this.wind?.set({ level: 0.35 + 0.75 * much, rate: 0.75 + 0.5 * much, at });
    if ((this.beat = (this.beat ?? 0) - delta) <= 0) { this.beat = 0.08; game.shudder?.(0.06 + 0.12 * much, 35); }
    if (done || game.jumping > 0) this.leave(done); // hoppeknappen tar deg ut når som helst
  }

  // Ut av enden, eller opp av renna. Farten blir med.
  leave(done = false) {
    const { game, on } = this;
    if (!on) return;
    if (done) play('sklie', game.head);
    along(on.slide, on.at - 0.6, this.spot);
    along(on.slide, on.at, this.next).sub(this.spot).setY(0).normalize().multiplyScalar(on.speed * OUT[0]);
    const up = done ? OUT[1] : 4.4;
    this.stop();
    game.low += 0.08;
    if (game.inVR) {
      game.arms.velocity.set(this.next.x, up, this.next.z);
      game.arms.flung = this.next.length();
      game.arms.propped = false;
    } else { game.fallSpeed = -up; game.gliding = { x: this.next.x, z: this.next.z }; }
    game.sound?.from('armslag', game.head.toArray(), { level: 0.6, rate: 0.9, reach: 2 });
    if (done) this.chapter.tag?.life.cheer(game.head, 14);
  }

  stop() {
    if (!this.on) return;
    this.on = null;
    this.wait = AGAIN;
    this.game.stuck = false;
    this.game.jumping = 0;
    this.wind?.stop();
    this.wind = null;
  }

  // De første gangene du kommer bort til en leke, får du vite hva man gjør der.
  hint(delta) {
    const { game, told } = this;
    this.quiet = Math.max(0, (this.quiet ?? 0) - delta);
    if (this.quiet || game.slings?.hanging || game.note.visible || this.chapter.running) return;
    for (const { key, words, at } of TIPS) {
      if ((told[key] ?? 0) >= TIMES || !at(game.head)) continue;
      told[key] = (told[key] ?? 0) + 1;
      this.quiet = 12;
      game.say(words(), 4);
      return;
    }
  }
}
