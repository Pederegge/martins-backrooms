// Å sitte i en renne og suse nedover: banen gjennom punktene, det å sette seg, farten og det å slippe seg ut igjen.
// Rutsjebanene i den store jungelen (rutsje.js) og belønningssklia i bonusverdenene (premiesklie.js) bruker det samme.
import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';

const EYES = 0.75;      // øynene over bakken når du står, og 0,62 over renna når du sitter i den
const SEAT = 0.62;
const NEAR = 0.75;      // så nær midten av renna må du være for å bli med
const START = 2.2;      // farten i det du setter deg, i meter i sekundet
const PICKUP = 2.6;     // og så mye fortere går det for hvert sekund
const OUT = [0.86, 2.2]; // farten du har med deg ut av enden: så stor del bortover, og så mye opp
const AGAIN = 1.2;      // sekunder før du kan sette deg igjen
const STEP = 0.5;       // så tett ligger punktene på banen, i meter
const smooth = MathUtils.smoothstep;

// Lager banen av punktene: hvor lang den er, og et punkt for hver halve meter.
export function laid(slide) {
  const curve = new CatmullRomCurve3(slide.points.map((p) => new Vector3(...p)), false, 'centripetal');
  curve.arcLengthDivisions = 600;
  slide.long = curve.getLength();
  slide.count = Math.round(slide.long / STEP);
  slide.path = curve.getSpacedPoints(slide.count);
  return slide;
}

// Stedet på banen etter så mange meter.
export function along(slide, far, into) {
  const t = Math.min(slide.count - 0.001, Math.max(0, (far / slide.long) * slide.count));
  const i = Math.floor(t);
  return into.copy(slide.path[i]).lerp(slide.path[i + 1], t - i);
}

export class Sliding {
  // slides er rennene, brake er hvor hardt den bremser mot enden (0 er ikke i det hele tatt), og out er farten du slippes ut med.
  constructor(game, slides, { brake = 0, out = OUT } = {}) {
    Object.assign(this, { game, slides, brake, out, on: null, wait: 0 });
    this.spot = new Vector3();
    this.next = new Vector3();
  }

  // Står, sitter eller faller du ned i en av rennene? Svarer med banen og hvor langt nede på den du er.
  find() {
    const { head, low } = this.game;
    const feet = low + this.taller;
    for (const slide of this.slides) {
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

  // Setter du deg nå? Svarer ja når det er banen som flytter deg.
  slide(delta) {
    const { game } = this;
    this.wait = Math.max(0, this.wait - delta);
    if (this.on) { this.ride(delta); return true; }
    if (this.wait || game.slings?.held || game.arms.climbing || game.stuck) return false;
    const found = this.find();
    if (found) this.sit(found);
    return Boolean(found);
  }

  sit({ slide, at }) {
    const { game } = this;
    along(slide, at, this.spot);
    const down = game.inVR ? -game.arms.velocity.y : game.fallSpeed || 0;
    this.on = { slide, at, time: 0, speed: Math.min(slide.pace, START + 0.3 * Math.max(0, down)), off: new Vector3(game.head.x - this.spot.x, game.head.y - this.spot.y - SEAT, game.head.z - this.spot.z) };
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
    if (this.brake) on.speed = Math.min(on.speed, Math.sqrt(6 + 2 * this.brake * Math.max(0, slide.long - on.at)));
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
    along(on.slide, on.at - 0.6, this.spot);
    along(on.slide, on.at, this.next).sub(this.spot).setY(0).normalize().multiplyScalar(on.speed * this.out[0]);
    const up = done ? this.out[1] : 4.4;
    this.stop();
    game.low += 0.08;
    if (game.inVR) {
      game.arms.velocity.set(this.next.x, up, this.next.z);
      game.arms.flung = this.next.length();
      game.arms.propped = false;
    } else { game.fallSpeed = -up; game.gliding = { x: this.next.x, z: this.next.z }; }
    game.sound?.from('armslag', game.head.toArray(), { level: 0.6, rate: 0.9, reach: 2 });
    if (done) this.arrived();
  }

  // Helt nede.
  arrived() {}

  stop() {
    if (!this.on) return;
    this.on = null;
    this.wait = AGAIN;
    this.game.stuck = false;
    this.game.jumping = 0;
    this.wind?.stop();
    this.wind = null;
  }
}
