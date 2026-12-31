// Slagene du gjør med sverdet på skjerm, der museknappen er hele hånden.
// Et kort klikk er et raskt hogg. Holder du, løftes bladet, og når du slipper, faller det tungt.
// Klikker du videre mens bladet ennå er i sving, går det ene slaget over i det neste:
//   kort, kort, kort   to hogg, ett hver vei, og så et stikk som gjør mye mer
//   kort, lang         et bredt sveip som tar alle foran deg
//   kort, kort, lang   bladet i bakken, så de som står nær, mister balansen
//   lang               et tungt hogg ovenfra, som knuser panser og bryter det de holder på med
import * as THREE from 'three';

export const LONG = 0.24;   // holder du lenger enn dette, i sekunder, blir det et tungt slag
const LINKS = 0.55;         // så lenge etter at bladet er klart, husker det hvor du var i rekken
const DRAWN = 0.62;         // så lenge tar det å trekke sverdet
const SWAY = 0.055;         // så mye henger det etter når du snur deg

// Stillingene er [når, hvor hånden er (til høyre, opp, bakover), hvor bladet peker, hvor eggen peker]. Alt er sett fra øynene, i meter.
const REST = [[0.27, -0.26, -0.52], [0.25, 0.91, -0.33], [0.9, -0.35, -0.2]];
// at er når det treffer, fra og til, i sekunder. next er når det neste kan begynne, og lasts når bladet er hjemme.
// force er hvor hardt det er, reach hvor mye lenger enn bladet det når, og aside hvilken vei det går over bildet.
export const MOVES = {
  hogg: {
    at: [0.09, 0.25], next: 0.4, lasts: 0.62, force: 1.15, reach: 0.5, aside: -1,
    keys: [[0.075, [0.34, -0.08, -0.44], [0.62, 0.76, 0.05], [-0.7, 0.3, -0.5]], [0.15, [0.13, -0.17, -0.62], [0.12, 0.3, -0.95], [-0.95, -0.3, -0.2]], [0.23, [-0.13, -0.3, -0.55], [-0.8, -0.28, -0.53], [-0.4, -0.7, 0.5]], [0.38, [-0.2, -0.33, -0.48], [-0.88, -0.02, -0.4], [-0.4, -0.7, 0.5]]],
  },
  bakhogg: {
    at: [0.08, 0.24], next: 0.4, lasts: 0.62, force: 1.15, reach: 0.5, aside: 1,
    keys: [[0.07, [-0.24, -0.2, -0.45], [-0.88, 0.3, -0.25], [0.3, 0.5, -0.7]], [0.145, [0.0, -0.18, -0.63], [-0.15, 0.12, -0.98], [0.95, 0.2, -0.1]], [0.22, [0.27, -0.14, -0.52], [0.85, 0.42, -0.3], [0.4, 0.6, 0.6]], [0.38, [0.34, -0.17, -0.45], [0.86, 0.5, -0.05], [0.4, 0.6, 0.6]]],
  },
  stikk: {
    at: [0.15, 0.32], next: 0.66, lasts: 0.8, force: 1.35, reach: 0.65, aside: 0, stab: true, finish: true,
    keys: [[0.12, [0.25, -0.24, -0.26], [-0.06, 0.12, -1], [0.95, 0.2, 0]], [0.2, [0.05, -0.2, -0.88], [-0.03, 0.1, -1], [0.95, 0.2, 0]], [0.34, [0.05, -0.2, -0.86], [-0.03, 0.1, -1], [0.95, 0.2, 0]]],
  },
  tungt: {
    at: [0.09, 0.26], next: 0.62, lasts: 0.8, force: 2.1, reach: 0.55, aside: -0.3, heavy: true,
    ready: [[0.2, 0.05, -0.38], [0.3, 0.8, 0.5], [-0.3, 0.45, -0.85]],
    keys: [[0.1, [0.1, 0.0, -0.56], [0.05, 0.75, -0.66], [0, -0.6, -0.8]], [0.18, [0.03, -0.24, -0.62], [-0.05, -0.25, -0.97], [0, -0.97, 0.2]], [0.27, [0.01, -0.38, -0.55], [-0.08, -0.66, -0.75], [0, -0.75, 0.66]], [0.46, [0.02, -0.37, -0.54], [-0.08, -0.6, -0.8], [0, -0.8, 0.6]]],
  },
  sveip: {
    at: [0.07, 0.32], next: 0.62, lasts: 0.82, force: 1.6, reach: 0.9, aside: -1, heavy: true, wide: true,
    ready: [[0.36, -0.13, -0.46], [0.72, 0.6, -0.12], [-0.5, 0.4, -0.75]],
    keys: [[0.08, [0.38, -0.15, -0.48], [0.93, 0.16, -0.34], [-0.3, 0, -0.95]], [0.17, [0.06, -0.18, -0.66], [0.02, 0.06, -1], [-1, 0, 0]], [0.27, [-0.3, -0.19, -0.5], [-0.95, 0.04, -0.3], [-0.3, 0, 0.95]], [0.42, [-0.36, -0.2, -0.4], [-0.93, 0.2, 0.28], [-0.3, 0, 0.95]]],
  },
  // SPIN ATTACK: bladet farer ut til venstre, rundt bak deg og inn fra høyre igjen, to ganger. Kommer bare fra ladet blad.
  virvel: {
    at: [0.03, 0.66], next: 0.8, lasts: 1.05, force: 1.8, reach: 1, aside: -1, heavy: true, wide: true, finish: true,
    keys: [
      [0.05, [0.4, -0.12, -0.42], [0.95, 0.16, -0.25], [-0.3, 0, -0.95]], [0.12, [0.06, -0.17, -0.68], [0.02, 0.08, -1], [-1, 0, 0]], [0.19, [-0.42, -0.18, -0.42], [-0.96, 0.06, -0.2], [-0.2, 0, 0.98]],
      [0.26, [-0.3, -0.2, 0.42], [-0.2, 0.05, 0.98], [0.98, 0, 0.2]], [0.34, [0.42, -0.16, 0.3], [0.8, 0.1, 0.6], [0.6, 0, -0.8]],
      [0.41, [0.4, -0.08, -0.42], [0.93, 0.28, -0.25], [-0.3, 0, -0.95]], [0.49, [0.05, -0.15, -0.72], [0.02, 0.02, -1], [-1, 0, 0]], [0.58, [-0.38, -0.25, -0.46], [-0.95, -0.16, -0.25], [-0.2, 0, 0.98]], [0.76, [-0.42, -0.27, -0.36], [-0.93, -0.1, 0.2], [-0.2, 0, 0.98]],
    ],
  },
  bakken: {
    at: [0.1, 0.28], next: 0.78, lasts: 1, force: 2.3, reach: 0.6, aside: -0.2, heavy: true, finish: true, quake: 0.2,
    ready: [[0.08, 0.1, -0.36], [0.06, 0.72, 0.68], [0, 0.68, -0.72]],
    keys: [[0.11, [0.04, 0.02, -0.56], [0, 0.72, -0.7], [0, -0.7, -0.7]], [0.2, [0, -0.42, -0.62], [0, -0.68, -0.73], [0, -0.73, 0.68]], [0.5, [0, -0.42, -0.6], [0, -0.66, -0.75], [0, -0.75, 0.66]]],
  },
};
// Hvilket slag som kommer etter så mange korte på rad.
const QUICK = ['hogg', 'bakhogg', 'stikk'];
const HEAVY = ['tungt', 'sveip', 'bakken'];

// Fra over skulderen, rundt og fram. Eggen fanger lyset på veien.
const DRAW = [
  [0, [0.3, -0.1, 0.02], [0.35, -0.75, 0.55], [0.8, 0, -0.5]],
  [0.18, [0.31, 0.1, -0.24], [0.45, 0.15, 0.88], [0.7, 0.5, -0.5]],
  [0.34, [0.2, -0.08, -0.52], [0.1, 0.95, -0.28], [-0.95, 0.1, 0]],
  [0.46, [0.16, -0.18, -0.58], [-0.42, 0.72, -0.55], [-0.85, -0.5, 0]],
  [DRAWN, ...REST],
];

const [x, y, z] = Array.from({ length: 3 }, () => new THREE.Vector3());
const basis = new THREE.Matrix4();
const smooth = (k) => k * k * (3 - 2 * k);
// Bladet er Y, eggen er X.
const pose = ([at, blade, edge]) => {
  y.set(...blade).normalize();
  x.set(...edge).addScaledVector(y, -x.dot(y)).normalize();
  z.crossVectors(x, y);
  return { at: new THREE.Vector3(...at), turn: new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(x, y, z)) };
};
const rest = pose(REST);
for (const how of Object.values(MOVES)) {
  how.path = how.keys.map(([t, ...p]) => ({ t, ...pose(p) }));
  if (how.ready) how.up = pose(how.ready);
}
const draw = DRAW.map(([t, ...p]) => ({ t, ...pose(p) }));

// Mellom to stillinger. sharp er om bladet skal skjære gjennom uten å bremse.
function between(out, p, q, k) {
  out.at.lerpVectors(p.at, q.at, k);
  out.turn.slerpQuaternions(p.turn, q.turn, k);
}
function along(out, path, t, from) {
  let p = { t: 0, ...from };
  for (const q of path) {
    if (t <= q.t) { const k = (t - p.t) / Math.max(1e-4, q.t - p.t); between(out, p, q, p.t === 0 ? smooth(k) : k); return; }
    p = q;
  }
  out.at.copy(p.at);
  out.turn.copy(p.turn);
}

// Hånden på skjerm: hvor sverdet er, hvilket slag det holder på med, og hvor du er i rekken.
export class Hand {
  constructor() { this.now = { at: rest.at.clone(), turn: rest.turn.clone() }; this.from = { at: new THREE.Vector3(), turn: new THREE.Quaternion() }; this.lag = { x: 0, y: 0 }; this.look = null; this.stride = this.gone = 0; this.reset(); }

  reset() { this.move = null; this.time = this.held = this.last = 0; this.link = 0; this.idle = 9; this.out = DRAWN; this.wound = null; }

  // Sverdet trekkes.
  draw() { this.reset(); this.out = 0; }

  get drawing() { return this.out < DRAWN; }
  get busy() { return Boolean(this.move); }
  get left() { return this.move ? this.move.lasts - this.time : 0; }
  // Kan det neste slaget begynne nå?
  get free() { return this.move ? this.time >= this.move.next : this.out > 0.3; }
  // Skjærer bladet akkurat nå?
  get cutting() { return Boolean(this.move) && this.time >= this.move.at[0] && this.time <= this.move.at[1]; }
  get swinging() { return Boolean(this.move) && this.time <= this.move.at[1]; }
  // Er det løftet og klart til et tungt slag?
  get heavy() { return this.held >= LONG; }

  // Hvilket slag det blir. link er hvor mange korte som er gjort på rad.
  pick(heavy) { return heavy ? HEAVY[Math.min(2, this.link)] : QUICK[this.link]; }

  strike(heavy, name = this.pick(heavy)) {
    const how = MOVES[name];
    this.from.at.copy(this.now.at);
    this.from.turn.copy(this.now.turn);
    Object.assign(this, { move: how, name, time: 0, held: 0, last: 0, wound: null, out: DRAWN, quaked: false, idle: 0 });
    this.link = heavy || how.finish || how.heavy ? 0 : this.link + 1; // etter det tredje, eller et tungt, begynner rekken på nytt
    return how;
  }

  // down er om knappen holdes. camera gir hvor fort du snur deg, og speed er hvor fort du går. Svarer med «klar» i det øyeblikket det er løftet nok.
  update(delta, { down, camera, speed = 0 }) {
    let what = null;
    if (down) {
      const was = this.held;
      this.held += delta;
      if (was < LONG && this.held >= LONG) what = 'klar';
    } else if (this.held > 0) { this.last = this.held; this.held = 0; this.dropped = 0; }
    this.dropped = (this.dropped ?? 0) + delta;
    if (this.move) {
      this.time += delta;
      if (this.time >= this.move.lasts) { this.move = null; this.idle = 0; }
    } else this.idle += delta;
    if (this.link && this.idle > LINKS) this.link = 0;
    if (this.drawing) this.out = Math.min(DRAWN, this.out + delta);
    this.place(delta);
    this.drift(delta, camera, speed);
    return what;
  }

  // Knappen er nettopp sluppet. Så lenge var den holdt.
  get heldFor() { return this.held > 0 ? this.held : this.dropped < 0.2 ? this.last : 0; }

  place(delta) {
    const { now, move } = this;
    if (this.drawing) { along(now, draw, this.out, draw[0]); return; }
    // Holder du, løftes bladet til slaget som venter, også mens det forrige er på vei hjem.
    if (this.held > 0.05 && this.free) {
      const up = MOVES[this.pick(true)].up;
      const k = 1 - Math.exp(-delta * 17);
      now.at.lerp(up.at, k);
      now.turn.slerp(up.turn, k);
      if (this.heavy) now.at.y += 0.0012 * Math.sin(this.held * 55); // det dirrer litt i armen
      return;
    }
    if (move) {
      const end = move.path.at(-1);
      if (this.time <= end.t) along(now, move.path, this.time, this.from);
      else between(now, end, rest, smooth((this.time - end.t) / (move.lasts - end.t)));
      return;
    }
    const k = 1 - Math.exp(-delta * 12);
    now.at.lerp(rest.at, k);
    now.turn.slerp(rest.turn, k);
  }

  // Bladet er tungt: det henger etter når du snur deg, gynger når du går og puster når du står.
  drift(delta, camera, speed) {
    camera.getWorldDirection(x);
    const [yaw, pitch] = [Math.atan2(x.x, x.z), Math.asin(THREE.MathUtils.clamp(x.y, -1, 1))];
    if (this.look && delta > 0) {
      const turned = Math.atan2(Math.sin(yaw - this.look[0]), Math.cos(yaw - this.look[0]));
      const { lag } = this;
      const k = 1 - Math.exp(-delta * 9);
      lag.x += (THREE.MathUtils.clamp((turned / delta) * SWAY, -0.11, 0.11) - lag.x) * k;
      lag.y += (THREE.MathUtils.clamp(((pitch - this.look[1]) / delta) * SWAY, -0.08, 0.08) - lag.y) * k;
    }
    this.look = [yaw, pitch];
    this.gone += delta * (1.6 + 4.2 * Math.min(2.2, speed));
    this.stride += (Math.min(1, speed / 1.6) - this.stride) * Math.min(1, delta * 6);
  }

  // Legger det foran kameraet.
  apply(root, camera) {
    const quiet = this.move || this.held > 0.05 || this.drawing ? 0.25 : 1;
    const [step, breath] = [this.stride * quiet, (1 - this.stride) * quiet];
    root.position.copy(this.now.at);
    root.position.x += this.lag.x * quiet + 0.013 * step * Math.cos(this.gone / 2);
    root.position.y += -this.lag.y * quiet - 0.012 * step * Math.abs(Math.sin(this.gone / 2)) + 0.004 * breath * Math.sin(this.gone);
    root.position.applyMatrix4(camera.matrixWorld);
    root.quaternion.copy(this.now.turn).premultiply(turned.setFromAxisAngle(x.set(0, 0, 1), -1.6 * this.lag.x * quiet)).premultiply(camera.getWorldQuaternion(seen));
  }
}
const [turned, seen] = [new THREE.Quaternion(), new THREE.Quaternion()];
