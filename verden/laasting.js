// To ting man kan finne i historien: spillkassetten, som åpner spillene på TV-en i lobbyen, og gullkokosnøtten, som er en skatt i samleboka.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import * as look from './flater.js';

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const joined = (parts) => {
  const flat = parts.map((g) => { const out = g.index ? g.toNonIndexed() : g; for (const name of Object.keys(out.attributes)) if (!['position', 'normal', 'uv'].includes(name)) out.deleteAttribute(name); return out; });
  const all = mergeGeometries(flat);
  for (const g of [...parts, ...flat]) g.dispose();
  return all;
};

// Samme gule farge som kassetten som står i konsollen i lobbyen, med en ape på merkelappen.
export function cartridge() {
  const pen = Object.assign(document.createElement('canvas'), { width: 128, height: 96 }).getContext('2d');
  const dot = (x, y, w, h, c) => { pen.fillStyle = c; pen.fillRect(x * 8, y * 8, w * 8, h * 8); };
  dot(0, 0, 16, 12, '#1d2350');
  dot(5, 2, 6, 7, '#8a4b24'); dot(4, 4, 8, 3, '#8a4b24'); dot(6, 4, 4, 4, '#f0c08a');
  dot(6, 4, 1, 1, '#17120e'); dot(9, 4, 1, 1, '#17120e'); dot(7, 6, 2, 1, '#7a3524');
  dot(1, 10, 14, 1, '#e0672a');
  const map = new THREE.CanvasTexture(pen.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  const group = new THREE.Group();
  const shell = joined([box(0.34, 0.3, 0.06, 0, 0.02, 0), box(0.24, 0.07, 0.045, 0, -0.16, 0), ...[-1, 0, 1].map((i) => box(0.36, 0.014, 0.066, 0, 0.13 + i * 0.024, 0))]);
  group.add(new THREE.Mesh(shell, look.prop('#d8921f', { glow: 0.04, light: [0.45, 0.42, 0.36], shine: 0.35 })));
  for (const side of [0, 1]) {
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.17), new THREE.MeshBasicMaterial({ map }));
    label.position.set(0, 0, side ? -0.032 : 0.032);
    label.rotation.y = side * Math.PI;
    group.add(label);
  }
  return group;
}

// Den samme formen som gullkokosnøtten i gullape.js: et skall med tre øyne og en krone.
export function goldenNut() {
  const shell = new THREE.SphereGeometry(0.19, 32, 18);
  const at = shell.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const k = 1 - 0.05 * Math.abs(Math.cos(4.5 * Math.atan2(at.getX(i), at.getZ(i)))) ** 6;
    at.setXYZ(i, at.getX(i) * k, at.getY(i) * 1.1, at.getZ(i) * k);
  }
  shell.computeVertexNormals();
  const gold = [shell, new THREE.CylinderGeometry(0.14, 0.13, 0.07, 20).translate(0, 0.19, 0)];
  const gems = [[-0.063, 0.05], [0.063, 0.05], [0, -0.056]].map(([x, y]) => new THREE.SphereGeometry(0.032, 10, 8).translate(x, y, 0.168));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 2 * Math.PI;
    gold.push(new THREE.ConeGeometry(0.056, 0.14, 4).translate(0.124 * Math.sin(a), 0.29, 0.124 * Math.cos(a)), new THREE.SphereGeometry(0.024, 8, 6).translate(0.124 * Math.sin(a), 0.365, 0.124 * Math.cos(a)));
  }
  const group = new THREE.Group();
  group.add(
    new THREE.Mesh(joined(gold), look.prop('#f09a1c', { glow: 0.03, light: [0.33, 0.28, 0.2], shine: 2.4 })),
    new THREE.Mesh(joined(gems), look.prop('#2a1408', { glow: 0, light: [0.4, 0.35, 0.3], shine: 0.8 })),
  );
  return group;
}
