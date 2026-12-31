// Kommandoplassen til vaktene: huset midt i leiren med pult, kart, antenne og seilduk over. Her står laptopen til Pip til noen tar den tilbake, se laptoptyveri.js.
// Alt av tre, duk og tau er i ett, og kartet og skiltet er i ett.
import * as THREE from 'three';
import * as look from './flater.js';
import { ACROSS, HOUSES } from './leir.js';
import { FENCES, GATEWAY, ground } from './oya.js';
import { Pile } from './ruinlys.js';

const [WEST, NORTH, EAST, SOUTH] = HOUSES[3];
const [DOOR] = HOUSES[3][4].map(([, a, b]) => (a + b) / 2); // åpningen mot nord, der dere kommer inn på flukten
export const POST = { desk: { x: EAST - 1.02, z: 24.9 }, top: 0.76, door: { x: DOOR, z: NORTH } }; // pulten, høyden på plata, og døra
const [WIDE, DEEP] = [0.72, 1.9]; // plata på pulten
const ROOF = { from: EAST - 3.05, high: [2.75, 3.15] }; // seilduken over pulten: hvor den begynner, og høyden inne ved veggen og ytterst
const TREE = [0.72, 0.58, 0.42];

// Kartet over øya, og skiltet over døra. De deler ett bilde.
function print() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 512 });
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#b9a677';
  pen.fillRect(0, 0, 640, 512);
  pen.strokeStyle = 'rgba(80,60,30,0.35)';
  pen.lineWidth = 2;
  for (let i = 1; i < 8; i++) { pen.beginPath(); pen.moveTo(i * 80, 0); pen.lineTo(i * 80, 512); pen.moveTo(0, i * 64); pen.lineTo(640, i * 64); pen.stroke(); }
  const at = (x, z) => [320 + (x - 32) * 9.4, 250 + (z - 29) * 7.6];
  pen.fillStyle = '#8f8a58';
  pen.strokeStyle = '#3c3322';
  pen.lineWidth = 5;
  pen.beginPath(); pen.ellipse(...at(32, 29), 25 * 9.4, 28 * 7.6, 0, 0, 7); pen.fill(); pen.stroke();
  const line = (z, gaps, wide) => { pen.lineWidth = wide; let from = 8; for (const [a, b] of [...gaps, [56, 57]]) { pen.beginPath(); pen.moveTo(...at(from, z)); pen.lineTo(...at(a, z)); pen.stroke(); from = b; } };
  for (const { z, gaps } of ACROSS) line(z, gaps, 7);
  for (const { z, gaps } of FENCES) line(z, gaps, 3);
  for (const [x0, z0, x1, z1] of HOUSES) { const [a, b] = at(x0, z0); pen.lineWidth = 4; pen.strokeRect(a, b, (x1 - x0) * 9.4, (z1 - z0) * 7.6); }
  // Runden deres med rødt, og et kryss der portalen er.
  pen.strokeStyle = pen.fillStyle = '#c2261a';
  pen.lineWidth = 5;
  pen.setLineDash([14, 10]);
  pen.beginPath(); pen.moveTo(...at(14, 36)); pen.quadraticCurveTo(...at(30, 44), ...at(47, 36)); pen.quadraticCurveTo(...at(52, 25), ...at(33, 17)); pen.stroke();
  pen.setLineDash([]);
  const [px, pz] = at(GATEWAY.x * 2 + 1, GATEWAY.y * 2);
  pen.lineWidth = 9;
  pen.beginPath(); pen.moveTo(px - 16, pz - 16); pen.lineTo(px + 16, pz + 16); pen.moveTo(px + 16, pz - 16); pen.lineTo(px - 16, pz + 16); pen.stroke();
  for (const [x, z] of [[24, 45], [46, 34], [18, 24], [44, 22]]) { pen.beginPath(); pen.arc(...at(x, z), 9, 0, 7); pen.fill(); }
  // Skiltet: hvit maling på grå planker, med øyet deres i midten.
  pen.fillStyle = '#4a4238';
  pen.fillRect(640, 0, 384, 512);
  for (let i = 0; i < 9; i++) { pen.fillStyle = i % 2 ? 'rgba(0,0,0,0.25)' : 'rgba(255,240,210,0.07)'; pen.fillRect(640, 14 + i * 29, 384, 4 + (i % 3)); }
  pen.fillStyle = '#e6dcc0';
  pen.font = '900 76px sans-serif';
  pen.textAlign = 'center';
  pen.fillText('COMMAND', 832, 226, 350);
  pen.fillStyle = '#d23a22';
  pen.beginPath(); pen.moveTo(752, 96); pen.quadraticCurveTo(832, 10, 912, 96); pen.quadraticCurveTo(832, 182, 752, 96); pen.fill();
  pen.fillStyle = '#4a4238';
  pen.beginPath(); pen.ellipse(832, 96, 13, 34, 0, 0, 7); pen.fill();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// En flate med en del av bildet, fra u0 til u1 og v0 til v1.
function sheet(w, h, [u0, v0, u1, v1]) {
  const g = new THREE.PlaneGeometry(w, h);
  const { uv } = g.attributes;
  for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
  return g;
}

// Seilduken henger litt ned mellom stolpene, og har flekker som kamuflasje.
function canopy(pile, y) {
  const [nx, nz] = [6, 8];
  const [x0, x1, z0, z1] = [ROOF.from, EAST + 0.1, NORTH - 0.1, SOUTH + 0.1];
  const high = (u, v) => y + ROOF.high[1] + (ROOF.high[0] - ROOF.high[1]) * u - 0.24 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) - 0.07 * Math.abs(Math.sin(v * Math.PI * 4));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const p = (a, b) => [x0 + (x1 - x0) * a / nx, high(a / nx, b / nz), z0 + (z1 - z0) * b / nz];
    const g = new THREE.BufferGeometry();
    const [a, b, c, d] = [p(i, k), p(i + 1, k), p(i, k + 1), p(i + 1, k + 1)];
    // Begge sidene, for du ser den både utenfra og innenfra.
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...c, ...b, ...b, ...c, ...d, ...a, ...b, ...c, ...b, ...d, ...c].map(Number), 3));
    g.computeVertexNormals();
    const spot = Math.sin(i * 2.1 + k * 1.3) + Math.sin(i * 0.9 - k * 2.3);
    pile.add(g, new THREE.Matrix4(), spot > 0.6 ? [0.3, 0.4, 0.24] : spot < -0.7 ? [0.2, 0.2, 0.16] : [0.24, 0.31, 0.2], 0.6);
  }
}

export class CommandPost {
  constructor(group, mats) {
    const { desk: { x, z }, top } = POST;
    const y = ground.at(x, z);
    const pile = new Pile();
    const box = (at, size, tint = TREE, more = {}) => pile.box([at[0], y + at[1], at[2]], size, { tint, skew: 0.03, seed: Math.round(at[0] * 7 + at[2] * 3), ...more });
    // Pulten: tre planker på to bukker, og en kasse under.
    for (const s of [-1, 0, 1]) box([x + s * 0.24, top - 0.025, z + 0.02 * s], [WIDE / 3 - 0.012, 0.05, DEEP], TREE.map((c) => c * (1 + 0.12 * s)));
    for (const s of [-1, 1]) {
      box([x, top - 0.09, z + s * 0.68], [WIDE - 0.08, 0.08, 0.08]);
      for (const k of [-1, 1]) pile.rod([x + k * 0.3, y - 0.05, z + s * 0.68 + k * 0.1], [x + k * 0.24, y + top - 0.08, z + s * 0.68], 0.032, TREE, 6);
    }
    box([x + 0.05, 0.2, z - 0.1], [0.5, 0.42, 0.6], [0.6, 0.62, 0.42]);
    // Bøker, papirer og en kopp.
    for (const [dx, dz, w, h, d, tint] of [[0.12, 0.62, 0.24, 0.05, 0.32, [0.7, 0.3, 0.22]], [0.14, 0.6, 0.22, 0.04, 0.3, [0.34, 0.44, 0.5]], [-0.12, 0.5, 0.21, 0.006, 0.29, [1.5, 1.4, 1.15]], [-0.16, -0.55, 0.21, 0.006, 0.29, [1.5, 1.4, 1.15]]]) {
      box([x + dx, top + h / 2 + (tint[2] > 0.45 && h > 0.01 ? 0.05 : 0), z + dz], [w, h, d], tint, { turn: new THREE.Matrix4().makeRotationY(dx * 2 + dz) });
    }
    pile.tube([x - 0.2, y + top, z + 0.78], [x - 0.2, y + top + 0.1, z + 0.78], 0.04, [0.9, 0.9, 0.84], 12);
    // Stolpene som holder duken, med tau ned til veggen.
    for (const k of [NORTH + 0.35, SOUTH - 0.35]) pile.rod([ROOF.from + 0.1, ground.at(ROOF.from, k) - 0.1, k], [ROOF.from + 0.1, y + ROOF.high[1] - 0.02, k], 0.055, TREE, 7);
    pile.rod([ROOF.from + 0.1, y + ROOF.high[1] - 0.07, NORTH - 0.1], [ROOF.from + 0.1, y + ROOF.high[1] - 0.07, SOUTH + 0.1], 0.045, TREE, 6);
    canopy(pile, y);
    // Antennen: en mast med tre tverrstenger og en skål, så du ser huset fra hele leiren.
    const [mx, mz] = [EAST + 0.3, SOUTH - 0.5];
    const base = ground.at(mx, mz);
    const iron = [0.62, 0.66, 0.7];
    pile.rod([mx, base - 0.1, mz], [mx, base + 5.6, mz], 0.05, iron, 8);
    for (const [h, w] of [[4.3, 0.75], [4.8, 0.55], [5.3, 0.36]]) pile.rod([mx, base + h, mz - w], [mx, base + h, mz + w], 0.02, iron, 5);
    pile.add(new THREE.SphereGeometry(0.42, 16, 6, 0, Math.PI * 2, 0, 0.95).rotateX(-1.1), new THREE.Matrix4().makeTranslation(mx, base + 3.75, mz + 0.2), iron, 0.5);
    for (const [dx, dz] of [[-0.3, -1.6], [0.9, 0.8]]) pile.rod([mx, base + 4.1, mz], [mx + dx, base + (dx < 0 ? 2.4 : 0), mz + dz], 0.01, iron, 4);
    this.mesh = pile.mesh(mats.boards);
    // Kartet på veggen bak pulten, og skiltet over døra på begge sider.
    const shapes = [
      sheet(1.7, 1.36, [0, 0, 0.625, 1]).rotateY(-Math.PI / 2).translate(EAST - 0.2, y + 1.75, z),
      sheet(1.5, 1.0, [0.625, 0.46, 1, 1]).rotateY(Math.PI).translate(POST.door.x, ground.at(POST.door.x, NORTH) + 2.72, NORTH - 0.2),
      sheet(1.5, 1.0, [0.625, 0.46, 1, 1]).rotateY(-Math.PI / 2).translate(WEST - 0.2, ground.at(WEST, 25.1) + 2.72, 25.1),
    ];
    this.map = print();
    this.signs = new THREE.Mesh(look.join(shapes), new THREE.MeshBasicMaterial({ map: this.map, color: '#b3aca2' }));
    this.group = new THREE.Group();
    this.group.add(this.mesh, this.signs);
    group.add(this.group);
    this.y = y;
  }

  // Tegnes bare når du er i nærheten.
  update(head) { const { x, z } = POST.desk; this.group.visible = Math.hypot(head.x - x, head.z - z) < 24; }

  dispose() { this.map.dispose(); this.signs.material.dispose(); this.group.removeFromParent(); }
}
