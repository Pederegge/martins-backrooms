// Holder figurene klar av vegger og møbler. Veien de går er den samme, men kroppen tegnes litt ut fra veggen,
// så ikke skuldre og armer går inn i den. Når de er nær deg eller slår, står de akkurat der de er.
const AROUND = Array.from({ length: 8 }, (_, i) => [Math.sin((i * Math.PI) / 4), Math.cos((i * Math.PI) / 4)]);
const STEPS = [0.3, 0.45, 0.6];  // så langt ut det føles etter vegger, i meter
const MOST = 0.34;               // og så langt flyttes kroppen
const EVERY = 0.1;               // sekunder mellom hver gang det sjekkes
const [CLOSE, FAR] = [2.5, 4];   // helt av når du er nærmere enn det første, i meter

export class Elbowroom {
  constructor(bane) {
    Object.assign(this, { bane, x: 0, z: 0, wait: Math.random() * EVERY, want: [0, 0] });
  }

  // at er der den går, size hvor stor den er, away hvor langt unna du er, og busy om den slår eller er slått.
  update(delta, at, size, away, busy) {
    this.wait -= delta;
    if (this.wait < 0) {
      this.wait = EVERY;
      this.want = busy || away < CLOSE ? [0, 0] : this.push(at, size).map((v) => v * Math.min(1, (away - CLOSE) / (FAR - CLOSE)));
    }
    const soon = 1 - Math.exp(-5 * delta);
    this.x += (this.want[0] - this.x) * soon;
    this.z += (this.want[1] - this.z) * soon;
  }

  push({ x, z }, size) {
    const { bane } = this;
    const reach = Math.min(1.2, size);
    let [px, pz] = [0, 0];
    for (const [dx, dz] of AROUND) {
      for (const [i, s] of STEPS.entries()) {
        const d = s * reach;
        if (!this.solid(x, z, x + dx * d, z + dz * d)) continue;
        const much = (STEPS.at(-1) - (STEPS[i - 1] ?? 0.15)) * reach * 0.6;
        px -= dx * much;
        pz -= dz * much;
        break;
      }
    }
    const far = Math.hypot(px, pz);
    if (far < 0.01) return [0, 0];
    const go = Math.min(1, MOST / far);
    [px, pz] = [px * go, pz * go];
    return this.solid(x, z, x + px * 1.6, z + pz * 1.6) ? [px * 0.4, pz * 0.4] : [px, pz]; // trangt på begge sider
  }

  solid(ax, az, bx, bz) {
    const { bane } = this;
    return !bane.isInside(bx, bz) || bane.wallsBetween(ax, az, bx, bz) > 0 || Boolean(bane.walled?.(bx, bz, 0.05)) || Boolean(bane.furniture?.touches(bx, 0.3, bz, 0));
  }
}
