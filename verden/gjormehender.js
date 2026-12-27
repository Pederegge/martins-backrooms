// Håndavtrykk i gjørme på stubben. Vennene dine har satt sine, og det er plass til ditt. Er det satt, står det der alltid.
import * as THREE from 'three';
import { trunkShape } from './jungel.js';
import { GLOWING, shader } from './kosmos.js';
import { TESTING } from './tester.js';

const STORE = `chimps.avtrykk${TESTING ? '.test' : ''}`;
const TOUCH = 0.17;     // så nær må hånden være, i meter
const REACH = 2.4;      // så nær må du være på skjerm
const SIZE = 0.23;
const STEPS = 6;
// Hvor de sitter: sidelengs langs barken og oppover, i meter, og hvor mye de er vridd, størrelsen og fargen. Det siste er ditt.
const PRINTS = [[-0.3, 1.16, 0.3, 1.2, '#a06a3a'], [-0.08, 0.93, -0.15, 0.95, '#c08a52'], [0.12, 1.24, 0.1, 0.8, '#b0753f'], [0.3, 0.98, -0.2, 1, '#cf9a5e']];
const MINE = PRINTS.length - 1;

const placed = () => { try { return Boolean(localStorage.getItem(STORE)); } catch { return false; } };

// To bilder ved siden av hverandre: et avtrykk, og omrisset av et som mangler.
export function picture() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 256 });
  const pen = canvas.getContext('2d');
  const hand = (grow) => {
    const blob = (x, y, rx, ry, turn = 0) => { pen.beginPath(); pen.ellipse(x, y, rx + grow, ry + grow, turn, 0, Math.PI * 2); pen.fill(); };
    blob(128, 168, 46, 50);
    for (const [x, y, ry, turn] of [[84, 88, 36, -0.28], [114, 68, 42, -0.08], [146, 72, 40, 0.1], [174, 94, 33, 0.3]]) blob(x, y, 14, ry, turn);
    blob(62, 158, 14, 34, -0.95);
  };
  pen.fillStyle = '#fff';
  hand(0);
  // Gjørma har ikke tatt overalt.
  pen.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 46; i++) { const a = i * 2.4; const far = 14 * Math.sqrt(i); pen.globalAlpha = 0.35; pen.beginPath(); pen.arc(128 + far * Math.cos(a), 138 + far * Math.sin(a), 2 + (i % 4), 0, 7); pen.fill(); }
  pen.globalAlpha = 1;
  pen.globalCompositeOperation = 'source-over';
  pen.translate(256, 0);
  hand(5);
  pen.globalCompositeOperation = 'destination-out';
  pen.save();
  pen.beginPath();
  pen.rect(0, 0, 256, 256);
  pen.clip(); // det første bildet skal stå
  hand(-2);
  pen.restore();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
