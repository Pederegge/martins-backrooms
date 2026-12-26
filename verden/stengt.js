// Det som er stengt den første gangen du er i lobbyen: butikken, hattene og apene, samleboka, lekene og Max.
// Det står rullegardiner i stål foran, så det er døra til historien som lokker. Når du er kommet deg ut av de gule gangene, er alt åpent.
// Når det gjelder, avgjøres i firstVisit i laaser.js. Det som er bak gardinene, lages ikke før det trengs.
import * as THREE from 'three';
import * as look from './flater.js';
import { CD, CRATE, CW } from './leker.js';

const LIGHT = [0.42, 0.44, 0.42];
const HINT = 'ESCAPE THE YELLOW HALLS';
const SLAT = 0.085;           // høyden på hver list i gardinen
const OUT = 0.13;             // så langt ut fra veggen
const DOTS = 512;             // punkter per meter på skiltene

const box = (w, h, d, x, y, z, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateX(turn).translate(x, y, z);

export class Shutters {
  constructor(lobby) {
    this.lobby = lobby;
    this.dark = () => look.prop('#23282a', { light: LIGHT, shine: 0.5 });
    this.steel = () => look.prop('#59625f', { light: LIGHT, shine: 0.6 });
  }

  // En gardin foran noe på veggen. x og wide er bortover veggen, og gardinen går fra low til high.
  add(parent, name, { x = 0, wide, low = 0.16, high = 1.56 }) {
    const slats = [];
    for (let y = low + SLAT / 2; y < high; y += SLAT) slats.push(box(wide, SLAT * 0.84, 0.014, x, y, OUT, -0.3));
    const frame = [box(wide, high - low, 0.01, x, (high + low) / 2, OUT - 0.02), box(wide + 0.16, 0.2, 0.2, x, high + 0.08, OUT - 0.01), box(wide, 0.06, 0.05, x, low, OUT + 0.012)];
    for (const s of [-1, 1]) frame.push(box(0.08, high - low + 0.08, 0.1, x + s * (wide / 2 + 0.03), (high + low) / 2, OUT));
    parent.add(new THREE.Mesh(look.join(slats), this.steel()), new THREE.Mesh(look.join(frame), this.dark()));
    this.sign(parent, name, 0.92, [x, 0.86, OUT + 0.035]);
  }

  // Lokket på kassa med lekene.
  lid(parent) {
    const top = 0.3;
    const boards = [-1, 0, 1].map((i) => box(CW * 2 + 0.06, 0.025, (CD * 2) / 3 - 0.006, 0, 0, (i * CD * 2) / 3));
    const lid = new THREE.Group();
    lid.position.set(CRATE.x, top, CRATE.z);
    lid.add(new THREE.Mesh(look.join(boards), look.prop('#6a4727', { light: LIGHT, shine: 0.1 })));
    parent.add(lid);
    // Skiltet ligger på lokket, og leses fra midten av rommet.
    this.sign(lid, 'TOYS', 0.62, [0, 0.016, 0], [-Math.PI / 2, 0, -Math.PI / 2]);
  }

  sign(parent, name, wide, place, turn = [0, 0, 0]) {
    const high = wide * 0.36;
    const { mesh } = this.lobby.board(parent, [wide, high], [Math.round(wide * DOTS), Math.round(high * DOTS)], place, (pen, w, h) => {
      pen.fillStyle = '#14181a';
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = '#5b6663';
      pen.lineWidth = w * 0.01;
      pen.strokeRect(w * 0.02, w * 0.02, w * 0.96, h - w * 0.04);
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillStyle = '#c3ccc8';
      pen.font = `900 ${Math.round(h * 0.42)}px ui-rounded, system-ui, sans-serif`;
      pen.fillText(name, w / 2, h * 0.38, w * 0.88);
      pen.fillStyle = '#e0b45c';
      pen.font = `800 ${Math.round(h * 0.19)}px ui-rounded, system-ui, sans-serif`;
      pen.fillText(HINT, w / 2, h * 0.74, w * 0.88);
    });
    mesh.rotation.set(...turn);
  }
}
