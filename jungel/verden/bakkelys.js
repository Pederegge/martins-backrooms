// Lys fra bål og lykter ute. De fire nærmeste lyser på alt som bruker DUSTY, og et bilde sett ovenfra sier hvor murene skygger for dem.
import * as THREE from 'three';
import * as look from './flater.js';
import { air } from './ruinlys.js';

const NEAREST = 4;
const FINE = 4; // punkter per meter i bildet

// fires er { at: [x, y, z], tint, reach, flame }. flame er bredden på flammen, eller 0 for en lykt.
export class Fires {
  constructor(group, fires, { wide = 0, long = 0, walls = [], blocks = [], paths = [] } = {}) {
    this.fires = fires.map((f, i) => ({ reach: 7, flame: 0, tint: [2.6, 1.15, 0.36], ...f, seed: i * 2.3 + 0.7, level: 1 }));
    const flames = this.fires.filter((f) => f.flame);
    this.group = new THREE.Group();
    if (flames.length) {
      this.group.add(look.billboards(flames.flatMap((f) => [0, 1, 2].map((k) => ({ place: [f.at[0] + (k - 1) * f.flame * 0.22, f.at[1] + f.flame * 0.62, f.at[2] + 0.1 * Math.sin(k * 2.2 + f.seed), (f.seed * 0.37 + k * 0.31) % 1], size: [f.flame * (1 - 0.15 * k), f.flame * (1.5 - 0.2 * k)] }))), look.flame()));
      this.group.add(look.billboards(flames.flatMap((f) => Array.from({ length: 9 }, (_, k) => ({ place: [f.at[0], f.at[1] + 0.2, f.at[2], (k * 0.113 + f.seed * 0.19) % 1], size: [0.028, 0.028] }))), look.embers()));
    }
    this.group.add(look.billboards(this.fires.filter((f) => !f.bare).map((f) => ({ place: [f.at[0], f.at[1] + f.flame * 0.5, f.at[2], 0], size: f.flame ? [3.4, 3] : [1.7, 1.7], tint: [...f.tint.map((c) => c * 0.55), 0] })), look.halo()));
    for (const m of this.group.children) m.renderOrder = 5;
    group.add(this.group);
    if (wide) this.map = plan(this.fires, { wide, long, walls, blocks, paths });
  }

  // Bålene knitrer. Bare det nærmeste høres, og det bytter når du går videre.
  listen(sound, head) {
    if (!sound) return;
    const near = this.fires.filter((f) => f.flame).reduce((best, f) => { const far = Math.hypot(f.at[0] - head.x, f.at[2] - head.z); return far < best.far ? { f, far } : best; }, { f: null, far: 13 });
    if (near.f === this.heard) return;
    this.heard = near.f;
    this.crackle?.stop();
    this.crackle = near.f && sound.hold('ild', near.f.at, { reach: 1.6 });
    this.crackle?.set({ level: 0.8 });
  }

  // open er ute på sjøen, der ingen murer skygger.
  update(time, head) {
    if (this.map) { air.uPlan.value = this.map; air.uPlanned.value.set(this.map.wide, this.map.long, this.open ? 0 : 1); }
    const near = this.fires.map((f) => ({ f, far: Math.hypot(f.at[0] - head.x, f.at[2] - head.z) })).sort((a, b) => a.far - b.far);
    const edge = near[NEAREST]?.far ?? 1e9; // det første som ikke får plass, så ingen lys slår seg av brått
    for (let i = 0; i < NEAREST; i++) {
      const at = air.uFires.value[i];
      const tint = air.uFireTint.value[i];
      const n = near[i];
      if (!n) { tint.set(0, 0, 0); continue; }
      const { f } = n;
      // Rolig flakking, godt under tre ganger i sekundet.
      const flicker = f.flame ? 0.88 + 0.08 * Math.sin(time * 7.1 + f.seed * 9) + 0.06 * Math.sin(time * 4.3 + f.seed * 5) : 0.97 + 0.03 * Math.sin(time * 2 + f.seed);
      at.set(f.at[0], f.at[1] + (f.flame ? 0.35 + f.flame * 0.4 : 0), f.at[2], f.reach);
      tint.set(...f.tint).multiplyScalar(flicker * f.level * Math.min(1, Math.max(0, (edge - n.far) / 3)));
    }
  }

  off() { for (const t of air.uFireTint.value) t.set(0, 0, 0); air.uPlanned.value.set(1, 1, 0); }

  dispose() { this.off(); this.crackle?.stop(); this.crackle = null; this.map?.dispose(); }
}

// Bildet ovenfra. Rødt er hvor mye av bålene som når fram, grønt er hvor åpent det er mot himmelen, og blått er der det er tråkket.
function plan(fires, { wide, long, walls, blocks, paths }) {
  const [w, h] = [wide * FINE, long * FINE];
  const a = new Uint8Array(w * h * 4);
  const light = new Float32Array(w * h);
  const crosses = (x0, z0, x1, z1, [ax, az, bx, bz]) => {
    const [dx, dz, wx, wz] = [x1 - x0, z1 - z0, bx - ax, bz - az];
    const c = dx * wz - dz * wx;
    if (Math.abs(c) < 1e-9) return false;
    const [t, u] = [((ax - x0) * wz - (az - z0) * wx) / c, ((ax - x0) * dz - (az - z0) * dx) / c];
    return t > 0 && t < 1 && u >= 0 && u <= 1;
  };
  const toLine = (x, z, [ax, az, bx, bz]) => { const [dx, dz] = [bx - ax, bz - az]; const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
  for (const f of fires) {
    const [fx, , fz] = f.at;
    const close = walls.filter((q) => toLine(fx, fz, q) < f.reach);
    const things = blocks.filter((b) => { const d = Math.hypot(b.x - fx, b.z - fz); return d < f.reach && d > b.r + 0.15; });
    for (let j = Math.max(0, Math.floor((fz - f.reach) * FINE)); j < Math.min(h, (fz + f.reach) * FINE); j++) for (let i = Math.max(0, Math.floor((fx - f.reach) * FINE)); i < Math.min(w, (fx + f.reach) * FINE); i++) {
      const [x, z] = [(i + 0.5) / FINE, (j + 0.5) / FINE];
      if (Math.hypot(x - fx, z - fz) > f.reach) continue;
      let much = close.some((q) => crosses(fx, fz, x, z, q)) ? 0 : 1;
      if (much) for (const b of things) if (Math.hypot(b.x - x, b.z - z) > b.r && toLine(b.x, b.z, [fx, fz, x, z]) < b.r * 0.8) much = Math.min(much, 0.3);
      light[j * w + i] = Math.max(light[j * w + i], much);
    }
  }
  const [open, worn] = [new Float32Array(w * h).fill(9), new Float32Array(w * h).fill(9)];
  const near = (field, line, reach) => {
    const [ax, az, bx, bz] = line;
    for (let j = Math.max(0, Math.floor((Math.min(az, bz) - reach) * FINE)); j < Math.min(h, (Math.max(az, bz) + reach) * FINE); j++) for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - reach) * FINE)); i < Math.min(w, (Math.max(ax, bx) + reach) * FINE); i++) field[j * w + i] = Math.min(field[j * w + i], toLine((i + 0.5) / FINE, (j + 0.5) / FINE, line));
  };
  for (const q of walls) near(open, q, 1.5);
  for (const b of blocks) if (b.r > 0.4) near(open, [b.x, b.z, b.x, b.z], b.r + 0.9);
  for (const p of paths) for (const [i, [x, z]] of p.entries()) near(worn, [x, z, ...p[(i + 1) % p.length]], 1.2);
  for (let i = 0; i < w * h; i++) {
    a[i * 4] = 255 * light[i];
    a[i * 4 + 1] = 255 * (0.42 + 0.58 * Math.min(1, open[i] / 1.4) ** 0.8);
    a[i * 4 + 2] = 255 * Math.max(0, 1 - worn[i] / 0.95);
    a[i * 4 + 3] = 255;
  }
  const map = new THREE.DataTexture(a, w, h);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return Object.assign(map, { wide, long });
}
