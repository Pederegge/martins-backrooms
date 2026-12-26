// Gir deg plass. Venner og fiender som ikke er midt i noe, holder seg et stykke unna deg,
// og går til siden når du kommer mot dem, også når du rygger og ikke ser dem.
import { clamp } from '../verden/smaatt.js';

const MOVES = 0.35;       // saktere enn dette står du stille, i meter i sekundet
const LOOKS = 1.1;        // så mange sekunder fram i tid ser de hvor du er på vei
const WIDE = 0.95;        // så bred er veien din til hver side, i meter
const INSIDE = 0.6;       // nærmere enn dette står den oppi deg
const [NUDGE, STEP] = [2.4, 3.2]; // så fort flytter de seg når de er for nær, og når de er i veien, i meter i sekundet

export class Berth {
  constructor() { Object.assign(this, { vx: 0, vz: 0, last: null, side: 0 }); }

  // at er der den står, eye er deg, og room hvor nær den får være. free(x, z) sier om det går an å stå der. path er sant når den skal ut av veien din.
  // Svarer med det nye stedet, eller null når den kan bli stående.
  step(delta, at, eye, room, free, path = true) {
    if (delta <= 0) return null;
    const { last } = this;
    this.last = { x: eye.x, z: eye.z };
    if (last) {
      const [x, z] = [(eye.x - last.x) / delta, (eye.z - last.z) / delta];
      const soon = Math.hypot(x, z) > 12 ? 0 : Math.min(1, delta * 8); // du ble flyttet
      this.vx += (x - this.vx) * soon;
      this.vz += (z - this.vz) * soon;
    }
    let [dx, dz] = [at.x - eye.x, at.z - eye.z];
    let d = Math.hypot(dx, dz);
    if (d < 0.01) [dx, dz, d] = [0.01, 0, 0.01]; // midt i deg er alle veier ut like gode
    let [x, z] = [0, 0];
    if (d < room) { const go = Math.min(NUDGE, (room - d) * 12); x += (dx / d) * go; z += (dz / d) * go; }
    const speed = Math.hypot(this.vx, this.vz);
    const [ux, uz] = speed > MOVES ? [this.vx / speed, this.vz / speed] : [0, 0];
    const ahead = dx * ux + dz * uz;
    const aside = dx * uz - dz * ux;
    const coming = path && speed > MOVES && ahead > -0.2 && ahead < 0.9 + speed * LOOKS && Math.abs(aside) < WIDE;
    if (coming) {
      this.side ||= Math.sign(aside) || 1; // den holder seg til den siden den valgte
      const go = Math.min(STEP, 0.8 + speed) * clamp((WIDE - this.side * aside) * 3, 0, 1);
      x += uz * this.side * go;
      z -= ux * this.side * go;
    } else this.side = 0;
    if (!x && !z) return null;
    const spot = (a, b) => (free(at.x + a * delta + Math.sign(a) * 0.05, at.z + b * delta + Math.sign(b) * 0.05) ? { x: at.x + a * delta, z: at.z + b * delta } : null);
    const to = spot(x, z);
    if (to) return to;
    // Er det en vegg der, går den den andre veien eller foran deg, så du slipper fram.
    if (coming) { this.side *= -1; return ahead < 1.2 ? spot(ux * speed, uz * speed) : null; }
    const slid = spot(x, 0) ?? spot(0, z);
    if (slid || d > INSIDE) return slid;
    // Står den oppi deg med en vegg bak seg, går den ut der det er plass.
    for (let i = 1; i < 8; i++) {
      const a = Math.atan2(dx, dz) + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * (Math.PI / 4);
      const out = spot(Math.sin(a) * NUDGE, Math.cos(a) * NUDGE);
      if (out) return out;
    }
    return null;
  }
}
