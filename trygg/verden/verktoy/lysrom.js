// Regner ut lyset i ruinbyen: hvor mye himmel og hvor mye sol som når fram til hver halve meter. Se ruinflate.js.
// Kjøres i nettleseren mens byen er bygget: const lerret = lysrom(group, sol). Lagre så lerretet som bilder/by-lys.webp.
import * as THREE from 'three';
import { ROOM } from '../ruinflate.js';

const FINE = 0.25;

// skip er materialer som ikke skal kaste skygge.
export function lysrom(group, sun, skip = []) {
  const { nx, ny, nz, cell, across } = ROOM;
  const s = cell / FINE;
  const [fx, fy, fz] = [nx * s, ny * s, nz * s];
  const full = new Uint8Array(fx * fy * fz);
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const mark = (x, y, z) => {
    // Muren rundt byen tar ikke sola. Ellers hadde hele byen ligget i skyggen.
    const border = x < -0.3 || x > 64.3 || z < 32.6 || z > 152;
    const [i, j, k] = [Math.floor((x - ROOM.x) / FINE), Math.floor((y - ROOM.y) / FINE), Math.floor((z - ROOM.z) / FINE)];
    if (i >= 0 && j >= 0 && k >= 0 && i < fx && j < fy && k < fz) full[(j * fz + k) * fx + i] |= border ? 1 : 3;
  };
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    const p = o.geometry?.attributes.position;
    if (!o.isMesh || !o.geometry.index || o.geometry.isInstancedBufferGeometry || skip.includes(o.material)) return;
    const index = o.geometry.index.array;
    for (let t = 0; t < index.length; t += 3) {
      for (let c = 0; c < 3; c++) v[c].fromBufferAttribute(p, index[t + c]).applyMatrix4(o.matrixWorld);
      const n = Math.max(1, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[0].distanceTo(v[2]), v[1].distanceTo(v[2])) / (FINE * 0.7)));
      if (n > 900) continue;
      for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) {
        const [p1, p2] = [a / n, b / n];
        const p0 = 1 - p1 - p2;
        mark(v[0].x * p0 + v[1].x * p1 + v[2].x * p2, v[0].y * p0 + v[1].y * p1 + v[2].y * p2, v[0].z * p0 + v[1].z * p1 + v[2].z * p2);
      }
    }
  });
  const hits = (x, y, z, d, far, bit) => {
    let t = 0.45;
    while (t < far) {
      const [i, j, k] = [Math.floor((x + d.x * t) / FINE), Math.floor((y + d.y * t) / FINE), Math.floor((z + d.z * t) / FINE)];
      if (i < 0 || k < 0 || i >= fx || k >= fz || j >= fy) return 1;
      if (j < 0) return 0;
      if (full[(j * fz + k) * fx + i] & bit) return Math.min(1, t / 26) ** 1.5; // det som er langt unna, stenger mindre
      t += FINE * (t < 5 ? 0.9 : 1.6);
    }
    return 1;
  };
  const ways = Array.from({ length: 34 }, (_, i) => {
    const h = Math.sqrt((i + 0.5) / 34) * 0.98 + 0.02;
    const a = i * 2.399963;
    return new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - h * h), h, Math.sin(a) * Math.sqrt(1 - h * h));
  });
  const beams = Array.from({ length: 7 }, (_, i) => sun.clone().normalize().add(new THREE.Vector3(Math.sin(i * 2.4), Math.cos(i * 1.7), Math.cos(i * 2.4)).multiplyScalar(i ? 0.035 : 0)).normalize());
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [across * nx * 2, Math.ceil(ny / across) * nz];
  const pen = canvas.getContext('2d');
  const img = pen.createImageData(canvas.width, canvas.height);
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
  const put = (x, y, value) => { const o = (y * canvas.width + x) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = value * 255; };
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const [px, py, pz] = [(x + 0.5) * cell, (y + 0.5) * cell, (z + 0.5) * cell];
    let sky = 0;
    for (const d of ways) sky += hits(px, py, pz, d, 26, 1);
    let sol = 0;
    for (const d of beams) sol += hits(px, py, pz, d, 90, 2) >= 0.999 ? 1 : 0;
    const [left, top] = [(y % across) * nx + x, Math.floor(y / across) * nz + z];
    put(left, top, sky / ways.length);
    put(left + across * nx, top, sol / beams.length);
  }
  pen.putImageData(img, 0, 0);
  return canvas;
}
