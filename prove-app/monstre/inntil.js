// Holder kroppen til en venn på riktig side av vegger og forheng. Halen legger seg rundt kroppen når det er trangt bak,
// og hele kroppen trekker seg litt inn når ryggen, armene eller hatten ellers hadde stukket gjennom.
import * as THREE from 'three';
import { aim } from './kropp.js';

const TAIL = 0.75;       // så langt bak øynene når halen når den svinger
const MOST = 0.4;        // lenger enn dette flyttes ikke kroppen
const PALM = 0.12;       // og så langt fra veggen holder hendene seg
const [HEAD, HAT] = [0.2, 0.47]; // hodet og de bredeste hattene, fra midten og ut
// Hvor tykk kroppen er rundt knoklene, i meter.
const PARTS = { Hofte: 0.2, Bryst: 0.2, OverarmL: 0.1, OverarmR: 0.1, UnderarmL: 0.08, UnderarmR: 0.08, Hale1: 0.06 };
// Halen rundt kroppen: hver knokkel til siden, opp og fram, sett fra kroppen.
const AROUND = { Hale1: [1, 0.1, 0.15], Hale2: [0.6, 0.15, 1], Hale3: [-0.1, 0.2, 1], Hale4: [-0.8, 0.45, 0.5] };
const WAYS = Array.from({ length: 8 }, (_, i) => [Math.sin((i * Math.PI) / 4), Math.cos((i * Math.PI) / 4)]);
const [at, to] = [new THREE.Vector3(), new THREE.Vector3()];
const was = new THREE.Quaternion();
const ease = (delta, speed) => 1 - Math.exp(-speed * delta);

export class Snug {
  constructor() { Object.assign(this, { tuck: 0, x: 0, z: 0, reach: null, head: new THREE.Vector3() }); }

  reset() { this.reach = null; }

  // Hvor langt det er fritt fra (x, z) i en retning, og aldri mer enn far.
  static room(open, x, z, [dx, dz], far) {
    if (open(x + dx * far, z + dz * far)) return far;
    let [low, high] = [0, far];
    for (let i = 0; i < 6; i++) { const mid = (low + high) / 2; if (open(x + dx * mid, z + dz * mid)) low = mid; else high = mid; }
    return low;
  }

  // Kalles før kroppen stilles opp. Svarer med stedet hodet skal være. open(x, z) sier om det er fritt dit fra vennen.
  place(delta, head, open) {
    const { reach } = this;
    let [x, z] = [0, 0];
    if (reach) for (let turn = 0; turn < 3; turn++) {
      let [worst, way] = [0.005, null];
      WAYS.forEach((w, i) => {
        const far = reach[i] + x * w[0] + z * w[1];
        const over = far > 0 ? far - Snug.room(open, head.x, head.z, w, far) : 0;
        if (over > worst) [worst, way] = [over, w];
      });
      if (!way) break;
      x -= way[0] * worst;
      z -= way[1] * worst;
    }
    const long = Math.hypot(x, z);
    if (long > MOST) { x *= MOST / long; z *= MOST / long; }
    const soon = this.fresh ? 1 : ease(delta, long > Math.hypot(this.x, this.z) ? 25 : 6);
    this.x += (x - this.x) * soon;
    this.z += (z - this.z) * soon;
    this.fresh = !reach; // første gang er det rett på plass
    return this.head.set(head.x + this.x, head.y, head.z + this.z);
  }

  // Hendene stopper foran veggen.
  static hands(hands, head, open) {
    for (const { position: p } of Object.values(hands)) {
      const [dx, dz] = [p.x - head.x, p.z - head.z];
      const long = Math.hypot(dx, dz);
      if (long < 0.05) continue;
      const free = Snug.room(open, head.x, head.z, [dx / long, dz / long], long + PALM) - PALM;
      if (free < long - 0.001) { const k = Math.max(0, free) / long; p.x = head.x + dx * k; p.z = head.z + dz * k; }
    }
  }

  // Kalles når kroppen står der den skal. hide er sant når vennen gjemmer seg bak et forheng.
  settle(delta, body, head, open, { hide = false, hat = false } = {}) {
    const { bones } = body.figure;
    const first = !this.reach;
    const behind = [-0.45, 0, 0.45].some((side) => {
      const a = body.turn + Math.PI + side;
      return !open(head.x + this.x + Math.sin(a) * TAIL, head.z + this.z + Math.cos(a) * TAIL);
    });
    const goal = hide || behind ? 1 : 0;
    this.tuck += (goal - this.tuck) * (first ? 1 : ease(delta, goal ? 14 : 3));
    if (this.tuck > 0.01) {
      const [s, c] = [Math.sin(body.turn), Math.cos(body.turn)];
      for (const [name, [side, up, ahead]] of Object.entries(AROUND)) {
        const bone = bones[name];
        if (!bone) continue;
        was.copy(bone.quaternion);
        aim(bone, to.set(side * c + ahead * s, up, ahead * c - side * s).normalize());
        bone.quaternion.slerp(was, 1 - this.tuck);
        bone.updateWorldMatrix(false, true);
      }
    }
    // Hvor langt kroppen når ut fra hodet til hver kant, før den ble flyttet.
    const reach = WAYS.map(() => HEAD);
    for (const [name, thick] of [...Object.entries(PARTS), ['Hode', hat ? HAT : HEAD]]) {
      if (!bones[name]) continue;
      bones[name].getWorldPosition(at);
      WAYS.forEach(([dx, dz], i) => { reach[i] = Math.max(reach[i], (at.x - head.x - this.x) * dx + (at.z - head.z - this.z) * dz + thick); });
    }
    this.reach = reach;
  }
}
