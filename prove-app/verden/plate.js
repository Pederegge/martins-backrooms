// Platen du holder hånda på for å åpne en celle eller et bur.
import * as THREE from 'three';
import * as look from './flater.js';
import { LAMP, blank, write } from './teknikk.js';

const HOLD = 0.9;        // sekunder hånda må ligge på platen
const NEAR = 0.24;       // så nær platen må hånda være
const CLOSE = 2.9;       // og så nær må du stå på skjermen
const SEEN = 5;          // herfra får du vite at du må nærmere

const V = (...a) => new THREE.Vector3(...a);

// Platen ved siden av hver celle: et mørkt håndavtrykk i stål. Den fylles mens du holder hånda der.
let face = null;
function plateFace() {
  if (face) return face;
  const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 160 });
  const pen = canvas.getContext('2d');
  blank(pen, 128, 160);
  pen.strokeStyle = pen.fillStyle = LAMP;
  pen.lineCap = 'round';
  pen.lineWidth = 11;
  for (const [x, y, a, b] of [[44, 74, 34, 36], [57, 68, 53, 22], [71, 68, 74, 22], [84, 74, 93, 36], [44, 94, 22, 76]]) { pen.beginPath(); pen.moveTo(x, y); pen.lineTo(a, b); pen.stroke(); }
  pen.beginPath(); pen.ellipse(64, 88, 25, 27, 0, 0, 7); pen.fill();
  write(pen, 'HOLD', 64, 143, 24, LAMP, { align: 'center', weight: 700 });
  face = new THREE.CanvasTexture(canvas);
  face.colorSpace = THREE.SRGBColorSpace;
  return face;
}

export function plate(at, heading) {
  const group = new THREE.Group();
  group.position.copy(at);
  group.rotation.y = heading;
  const steel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.07), look.prop('#43484a', { light: [0.6, 0.66, 0.68], shine: 0.9 }));
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.3375), new THREE.MeshBasicMaterial({ map: plateFace(), fog: false }));
  front.position.z = 0.037;
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.045).translate(0.135, 0, 0), new THREE.MeshBasicMaterial({ color: LAMP }));
  bar.position.set(-0.135, -0.185, 0.038);
  bar.scale.x = 0.001;
  bar.visible = false;
  group.add(steel, front, bar);
  return { group, front, bar };
}

// Hånda må ligge på platen litt, så du ikke åpner noe ved et uhell mens du drar deg fram.
// b er { at, held, bar }. Svarer ja når den er holdt lenge nok. Med long tar den så mange sekunder, og med keeps beholder den det du har holdt om du må slippe.
export function pressed(delta, game, b, hands) {
  let on = null;
  if (game.inVR) {
    for (const [side, h] of Object.entries(hands)) if (Math.min(h.position.distanceTo(b.at), V().copy(h.position).addScaledVector(h.direction, 0.09).distanceTo(b.at)) < NEAR) on = side;
  } else {
    const far = b.at.distanceTo(game.head);
    const ray = new THREE.Ray(game.head.clone(), game.forward.clone());
    const aimed = far < SEEN && (ray.distanceToPoint(b.at) < (b.wide ?? 0.42) || Boolean(b.beside && ray.distanceToPoint(b.beside) < 0.7)); // du trenger ikke sikte nøye
    const held = game.mouseDown || game.keys.has('Enter') || game.keys.has('Space');
    if (aimed && far < CLOSE && held) on = 'R';
    // Det du kan holde på, sier fra midt i bildet, se skjermsikte.js.
    if (aimed && b.held < 1 && (far < CLOSE || held)) game.holdable = { near: far < CLOSE, much: b.held, until: performance.now() + 150 };
  }
  const before = b.held;
  b.held = THREE.MathUtils.clamp(b.held + (on ? delta / (b.long ?? HOLD) : b.keeps ? 0 : -delta * 2.5), 0, 1);
  b.bar.scale.x = Math.max(0.001, b.held);
  b.bar.visible = b.held > 0;
  if (b.held !== before) b.front.material.color.setRGB(1 - 0.75 * b.held, 1, 1 - 0.5 * b.held); // hånda blir grønn mens du holder
  if (on && !before) game.sound.from('knapp', b.at.toArray(), { level: 0.8, reach: 2 });
  if (on && Math.floor(b.held * 6) > Math.floor(before * 6)) game.shudder(0.2 + 0.4 * b.held, 30, on);
  return b.held >= 1;
}

// Museknappen teller som en hånd på platen. Svarer med det som slår det av igjen.
export function mouse(game) {
  const listen = (e) => { if (e.button === 0) game.mouseDown = e.type === 'mousedown'; };
  addEventListener('mousedown', listen);
  addEventListener('mouseup', listen);
  return () => { removeEventListener('mousedown', listen); removeEventListener('mouseup', listen); game.mouseDown = false; };
}
