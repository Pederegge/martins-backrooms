// Ting under vann som ikke kan svømmes gjennom. Formen er den samme som den du ser, trekant for trekant,
// så du kan svømme mellom ribbeina og under kanten på vraket, men ikke gjennom dem.
import * as THREE from 'three';

const BOX = 1;            // trekantene er sortert i bokser på en meter
const key = (x, y, z) => (x + 512) + (y + 512) * 1024 + (z + 512) * 1048576;

const [p, near, off] = Array.from({ length: 3 }, () => new THREE.Vector3());
const tri = new THREE.Triangle();

export class Massive {
  // meshes er de ferdig plasserte tingene. slopes er bunnen der den er bratt. Den er like fast, men regnes ikke med i topAt.
  constructor(meshes, slopes = []) {
    this.boxes = new Map();
    this.tops = new Map();
    const points = [];
    const at = new THREE.Vector3();
    let things = 0; // så mange av tallene hører til tingene
    for (const mesh of [...meshes, ...slopes]) {
      if (mesh === slopes[0]) things = points.length;
      mesh.updateMatrixWorld(true);
      const { position } = mesh.geometry.attributes;
      const { index } = mesh.geometry;
      const count = index ? index.count : position.count;
      for (let i = 0; i < count; i++) points.push(...at.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld).toArray());
    }
    this.points = new Float32Array(points);
    if (!slopes.length) things = points.length;
    const boxes = new Map();
    for (let n = 0; n < this.points.length; n += 9) {
      const [low, high] = [[], []];
      for (let c = 0; c < 3; c++) {
        const of = [this.points[n + c], this.points[n + 3 + c], this.points[n + 6 + c]];
        low.push(Math.floor(Math.min(...of) / BOX));
        high.push(Math.floor(Math.max(...of) / BOX));
      }
      const top = Math.max(this.points[n + 1], this.points[n + 4], this.points[n + 7]);
      for (let x = low[0]; x <= high[0]; x++) for (let z = low[2]; z <= high[2]; z++) {
        const column = key(x, 0, z);
        if (n < things) this.tops.set(column, Math.max(this.tops.get(column) ?? -Infinity, top));
        for (let y = low[1]; y <= high[1]; y++) {
          const k = key(x, y, z);
          if (!boxes.has(k)) boxes.set(k, []);
          boxes.get(k).push(n);
        }
      }
    }
    for (const [k, list] of boxes) this.boxes.set(k, Uint32Array.from(list));
  }

  // Kaller each(punktet på flaten, avstanden) for hver trekant som er nærmere enn r. Svarer ja når each gjør det.
  around(at, r, each) {
    const [x0, y0, z0, x1, y1, z1] = [at.x - r, at.y - r, at.z - r, at.x + r, at.y + r, at.z + r].map((c) => Math.floor(c / BOX));
    const { points } = this;
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const list = this.boxes.get(key(x, y, z));
      if (!list) continue;
      for (const n of list) {
        tri.a.fromArray(points, n);
        tri.b.fromArray(points, n + 3);
        tri.c.fromArray(points, n + 6);
        tri.closestPointToPoint(at, near);
        const far = near.distanceTo(at);
        if (far < r && each(near, far)) return true;
      }
    }
    return false;
  }

  touches(x, y, z, r) { return this.around(p.set(x, y, z), r, () => true); }

  // Flytter kulen at med radius r ut av det den er borti. Svarer ja når den ble flyttet.
  push(at, r) {
    let moved = false;
    for (let round = 0; round < 3; round++) {
      let deep = 0;
      this.around(at, r, (on, far) => {
        if (r - far <= deep || far < 1e-4) return false;
        deep = r - far;
        off.subVectors(at, on).multiplyScalar(deep / far);
        return false;
      });
      if (deep < 1e-4) break;
      at.add(off);
      moved = true;
    }
    return moved;
  }

  // Hvor høyt noe rekker rundt her, eller minus uendelig.
  topAt(x, z, wide = 0) {
    let top = -Infinity;
    for (let i = Math.floor((x - wide) / BOX); i <= Math.floor((x + wide) / BOX); i++) for (let j = Math.floor((z - wide) / BOX); j <= Math.floor((z + wide) / BOX); j++) top = Math.max(top, this.tops.get(key(i, 0, j)) ?? -Infinity);
    return top;
  }

  // Er det fritt mellom to steder?
  sees(from, to) {
    const n = Math.ceil(from.distanceTo(to) / 0.4);
    for (let i = 1; i < n; i++) if (this.touches(from.x + (to.x - from.x) * i / n, from.y + (to.y - from.y) * i / n, from.z + (to.z - from.z) * i / n, 0.25)) return false;
    return true;
  }
}
