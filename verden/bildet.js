// Bildet av de fire i lobbyen. Det henger der når du har vært hjemme. Den som mangler, er bare en skygge, og roper svakt når du står foran.
// Rammen er av tre. Har du kommet hjem med alle uten at noen gikk tapt, er den av gull.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { gap } from './smaatt.js';

const [WIDE, HIGH] = [1.36, 0.86];     // med rammen, i meter
const [W, H, EDGE] = [1024, 648, 46];  // og i punkter
const SHEET = new URL('./bilder/gjengen-1.webp', import.meta.url).href; // laget av verktoy/gjengen.cjs
// Hvem som står hvor, bakerst først: ruta i arket, midten, bunnen og størrelsen. Den siste i arket er deg.
const CREW = [[0, 400, 596, 620], [1, 680, 610, 500], [3, 215, 622, 470], [2, 515, 634, 370]];
const [NEAR, EVERY] = [2.4, [7, 13]];  // så nær må du stå for å høre den som mangler, og sekunder mellom hver gang
const VOICE = ['apeop-bo', 'apeop-kiki', 'apeop-pip'];

function backdrop(pen) {
  const sky = pen.createLinearGradient(0, 0, 0, H);
  for (const [t, c] of [[0, '#2f6f86'], [0.4, '#f2b36a'], [0.62, '#f7dc9a'], [0.72, '#6f9a4e'], [1, '#2f5a30']]) sky.addColorStop(t, c);
  pen.fillStyle = sky;
  pen.fillRect(0, 0, W, H);
  const sun = pen.createRadialGradient(300, 300, 10, 300, 300, 330);
  sun.addColorStop(0, 'rgba(255, 246, 205, .95)');
  sun.addColorStop(1, 'rgba(255, 214, 130, 0)');
  pen.fillStyle = sun;
  pen.fillRect(0, 0, W, H);
  // Trærne er lyse og disige lengst bak, og bladene henger ned foran.
  for (const [far, colour] of [[0, '#b98f56'], [1, '#6b6a3c'], [2, '#27482c']]) {
    pen.fillStyle = colour;
    for (let i = 0; i < 10 - 2 * far; i++) {
      const x = ((i * 173 + far * 97) % 1100) - 40;
      const w = 12 + far * 12;
      if (far === 2 && x > 170 && x < 820) continue;
      pen.fillRect(x, 0, w, 470 + far * 40);
      for (let k = 0; k < 6; k++) { pen.beginPath(); pen.ellipse(x + w / 2 + ((k * 61) % 150) - 75, 10 + k * (13 + 6 * far), 62 + 14 * far, 22 + 6 * far, ((k % 3) - 1) * 0.5, 0, 7); pen.fill(); }
    }
  }
}

function frame(pen, gold) {
  const [light, middle, dark] = gold ? ['#fff0b0', '#e2a82c', '#8a5a10'] : ['#a87c4c', '#74502f', '#3d2817'];
  const g = pen.createLinearGradient(0, 0, W, H);
  for (const [t, c] of [[0, light], [0.3, middle], [0.55, gold ? '#fbd873' : middle], [1, dark]]) g.addColorStop(t, c);
  pen.fillStyle = g;
  pen.beginPath();
  pen.rect(0, 0, W, H);
  pen.rect(EDGE, EDGE, W - 2 * EDGE, H - 2 * EDGE);
  pen.fill('evenodd');
  pen.lineWidth = 5;
  pen.strokeStyle = dark;
  pen.strokeRect(EDGE, EDGE, W - 2 * EDGE, H - 2 * EDGE);
  pen.strokeStyle = light;
  pen.strokeRect(12, 12, W - 24, H - 24);
}

export class Portrait {
  // parent er stedet på veggen, og z peker ut i rommet.
  constructor(game, parent, { lost, gold }) {
    Object.assign(this, { game, lost, wait: 2 });
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const pen = canvas.getContext('2d');
    backdrop(pen);
    frame(pen, gold);
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map, color: 0xd8d8d8 }));
    parent.add(this.mesh);
    if (lost.length) game.sound?.prepare?.(...lost.map((id) => VOICE[id]));
    const sheet = new Image();
    sheet.onload = () => { if (!this.gone) { this.draw(pen, sheet, gold); this.map.needsUpdate = true; } };
    sheet.src = SHEET;
  }

  draw(pen, sheet, gold) {
    backdrop(pen);
    const cell = sheet.width / 2;
    const one = Object.assign(document.createElement('canvas'), { width: cell, height: cell });
    const ink = one.getContext('2d');
    for (const [i, x, y, size] of CREW) {
      ink.globalCompositeOperation = 'source-over';
      ink.clearRect(0, 0, cell, cell);
      ink.drawImage(sheet, (i % 2) * cell, Math.floor(i / 2) * cell, cell, cell, 0, 0, cell, cell);
      const gone = this.lost.includes(FRIENDS[i]?.id);
      if (gone) {
        ink.globalCompositeOperation = 'source-in';
        ink.fillStyle = '#16202b';
        ink.fillRect(0, 0, cell, cell);
      }
      pen.globalAlpha = gone ? 0.72 : 1;
      pen.drawImage(one, x - size / 2, y - size * 0.93, size, size);
    }
    pen.globalAlpha = 1;
    frame(pen, gold);
  }

  update(delta) {
    if (!this.lost.length) return;
    const at = this.mesh.getWorldPosition(new THREE.Vector3());
    if (gap(at, this.game.head) > NEAR) return;
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = EVERY[0] + (EVERY[1] - EVERY[0]) * Math.random();
    this.turn = ((this.turn ?? -1) + 1) % this.lost.length;
    this.game.sound?.from(VOICE[this.lost[this.turn]], at.toArray(), { level: 0.3, rate: 0.92, reach: 4 });
  }

  dispose() { this.gone = true; this.map.dispose(); }
}
