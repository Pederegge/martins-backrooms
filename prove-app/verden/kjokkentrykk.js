// Det som er trykket og tegnet på kjøkkenet: esken med frokostblanding, lapper på glassene, tegningen på kjøleskapet, klokka og kluten. Alt ligger på ett ark. Utsikten fra vinduet er også her.
import * as THREE from 'three';
import { FONT, spell, whenLettered } from './skilt.js';
import { rollB as roll } from './smaatt.js';

const SIZE = 1024;
// Hvor på arket hver ting ligger: x, y, bredde og høyde i punkter.
const SPOTS = {
  eske: [0, 0, 376, 510], side: [380, 0, 256, 348], tegning: [640, 0, 384, 300], klut: [640, 304, 256, 206], te: [380, 352, 256, 128],
  glass0: [0, 514, 256, 160], glass1: [256, 514, 256, 160], glass2: [512, 514, 256, 160], glass3: [768, 514, 256, 160],
  klokke: [0, 678, 346, 346], teeske: [350, 678, 268, 346],
};

// Hjørnene i bildet, med en liten marg så naboen ikke synes: [u0, v0, u1, v1] der v0 er øverst.
export const spotOf = (name) => { const [x, y, w, h] = SPOTS[name]; return [(x + 2) / SIZE, 1 - (y + 2) / SIZE, (x + w - 2) / SIZE, 1 - (y + h - 2) / SIZE]; };

const oval = (pen, x, y, a, b, colour, turn = 0) => { pen.fillStyle = colour; pen.beginPath(); pen.ellipse(x, y, a, b, turn, 0, 7); pen.fill(); };

// Et blidt apehode, med midten i null og omtrent 1 i radius.
function ape(pen, x, y, size) {
  pen.save();
  pen.translate(x, y);
  pen.scale(size, size);
  for (const s of [-1, 1]) { oval(pen, s * 0.95, 0, 0.32, 0.36, '#5a2f16'); oval(pen, s * 0.95, 0.02, 0.19, 0.22, '#e0a070'); }
  oval(pen, 0, -0.05, 0.92, 0.9, '#6b3a1c');
  for (const s of [-1, 1]) oval(pen, s * 0.33, -0.14, 0.42, 0.44, '#f0bd8c');
  oval(pen, 0, 0.36, 0.62, 0.44, '#f0bd8c');
  for (const s of [-1, 1]) { oval(pen, s * 0.31, -0.14, 0.2, 0.25, '#ffffff'); oval(pen, s * 0.27, -0.1, 0.125, 0.165, '#2a1408'); oval(pen, s * 0.31, -0.17, 0.045, 0.055, '#ffffff'); oval(pen, s * 0.08, 0.2, 0.045, 0.035, '#7a3f20'); }
  pen.fillStyle = '#8a2418';
  pen.beginPath(); pen.arc(0, 0.34, 0.36, 0.1, Math.PI - 0.1); pen.closePath(); pen.fill();
  oval(pen, 0, 0.6, 0.18, 0.08, '#e8685a');
  pen.fillStyle = '#6b3a1c';
  for (let k = -1; k < 2; k++) { pen.beginPath(); pen.moveTo(k * 0.16 - 0.14, -0.85); pen.quadraticCurveTo(k * 0.3, -1.3, k * 0.34 + 0.05, -1.22); pen.quadraticCurveTo(k * 0.2 + 0.1, -1, k * 0.16 + 0.14, -0.82); pen.fill(); }
  pen.restore();
}

function banana(pen, x, y, size, turn, edge = '#b9720a') {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.scale(size, size);
  pen.beginPath(); pen.moveTo(-0.95, -0.35); pen.quadraticCurveTo(-0.1, 0.62, 0.9, -0.3); pen.lineTo(1.02, -0.42); pen.lineTo(0.88, -0.5); pen.quadraticCurveTo(0, 0.12, -0.82, -0.5); pen.closePath();
  pen.fillStyle = '#ffd22e'; pen.fill();
  pen.lineWidth = 0.09; pen.lineJoin = 'round'; pen.strokeStyle = edge; pen.stroke();
  pen.beginPath(); pen.moveTo(-0.7, -0.3); pen.quadraticCurveTo(0, 0.34, 0.76, -0.3); pen.lineWidth = 0.05; pen.strokeStyle = 'rgba(190, 120, 10, .6)'; pen.stroke();
  pen.restore();
}

const words = (pen, lines, [x, y, w, h], size, ink, more = {}) => {
  pen.save();
  pen.translate(x, y);
  spell(pen, lines, { w, h, ink, font: FONT, seed: 3, size, line: (i) => (i + 0.5) / lines.length, dark: null, light: null, shaky: 0.4, squeeze: 0.94, ...more });
  pen.restore();
};

const DRAW = {
  eske(pen, w, h) {
    const down = pen.createLinearGradient(0, 0, 0, h);
    down.addColorStop(0, '#ff7a2a'); down.addColorStop(0.5, '#ffb52e'); down.addColorStop(1, '#ffe07a');
    pen.fillStyle = down; pen.fillRect(0, 0, w, h);
    pen.save(); pen.translate(w / 2, h * 0.6); pen.fillStyle = 'rgba(255, 255, 255, .2)';
    for (let i = 0; i < 16; i++) { pen.rotate(Math.PI / 8); pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(-50, -420); pen.lineTo(50, -420); pen.fill(); }
    pen.restore();
    words(pen, ['BANANA', 'FLAKES'], [8, 14, w - 16, 176], 100, '#fff6d8', { dark: '#7a1f0c', light: 'rgba(255, 255, 255, .4)', shaky: 1.4 });
    ape(pen, w / 2, 292, 96);
    // Bollen, melken og flakene.
    pen.fillStyle = '#fffdf4'; pen.beginPath(); pen.ellipse(w / 2, 412, 142, 26, 0, 0, 7); pen.fill();
    for (let i = 0; i < 22; i++) { const [x, y] = [w / 2 + 236 * (roll(i * 3) - 0.5), 404 + 22 * roll(i * 7)]; oval(pen, x, y, 17, 9, i % 2 ? '#e8962a' : '#f5b544', roll(i) * 3); }
    pen.fillStyle = '#2f7fb8'; pen.beginPath(); pen.moveTo(w / 2 - 144, 414); pen.quadraticCurveTo(w / 2 - 120, 500, w / 2 - 60, 502); pen.lineTo(w / 2 + 60, 502); pen.quadraticCurveTo(w / 2 + 120, 500, w / 2 + 144, 414); pen.quadraticCurveTo(w / 2, 452, w / 2 - 144, 414); pen.fill();
    pen.strokeStyle = 'rgba(255, 255, 255, .8)'; pen.lineWidth = 6; pen.beginPath(); pen.moveTo(w / 2 - 128, 440); pen.quadraticCurveTo(w / 2, 478, w / 2 + 128, 440); pen.stroke();
    banana(pen, 58, 262, 46, -0.5); banana(pen, w - 56, 246, 44, 0.7);
  },
  side(pen, w, h) {
    pen.fillStyle = '#ffb52e'; pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#fff8e4'; pen.beginPath(); pen.roundRect(14, 14, w - 28, h - 28, 16); pen.fill();
    words(pen, ['MADE BY APES', 'FOR APES'], [20, 24, w - 40, 78], 34, '#8a2412');
    ape(pen, w / 2, 160, 42);
    words(pen, ['ALL BANANA', 'NO PANTS', 'TOP TREE TASTE'], [20, 212, w - 40, 112], 30, '#5a2f12');
  },
  tegning(pen, w, h) {
    // En unge har tegnet seg selv med en banan. Strekene er fargestift.
    pen.fillStyle = '#fffdf6'; pen.fillRect(0, 0, w, h);
    const crayon = (colour, wide, points) => { for (let k = 0; k < 3; k++) { pen.strokeStyle = colour; pen.globalAlpha = 0.55; pen.lineWidth = wide; pen.lineCap = pen.lineJoin = 'round'; pen.beginPath(); points.forEach(([x, y], i) => pen.lineTo(x + 5 * (roll(i * 3 + k) - 0.5), y + 5 * (roll(i * 7 + k * 3) - 0.5))); pen.stroke(); } pen.globalAlpha = 1; };
    const ring = (x, y, r, n = 16) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos((i / n) * 6.283) * r, y + Math.sin((i / n) * 6.283) * r]);
    for (let x = 6; x < w; x += 13) crayon('#4fae3c', 6, [[x, h - 8], [x + 6, h - 34 - 14 * roll(x)]]);
    crayon('#ffc21e', 9, ring(330, 54, 27)); for (let i = 0; i < 9; i++) crayon('#ffc21e', 5, [[330 + 38 * Math.cos(i * 0.7), 54 + 38 * Math.sin(i * 0.7)], [330 + 56 * Math.cos(i * 0.7), 54 + 56 * Math.sin(i * 0.7)]]);
    crayon('#7a4420', 9, ring(150, 104, 46)); crayon('#7a4420', 8, ring(98, 100, 15, 9)); crayon('#7a4420', 8, ring(202, 100, 15, 9));
    crayon('#222222', 7, [[134, 94], [135, 100]]); crayon('#222222', 7, [[166, 94], [167, 100]]); crayon('#d4342a', 6, [[124, 118], [138, 130], [162, 131], [176, 117]]);
    crayon('#2f6fd0', 9, [[150, 152], [150, 226]]); crayon('#2f6fd0', 9, [[150, 226], [122, 272]]); crayon('#2f6fd0', 9, [[150, 226], [180, 272]]); crayon('#2f6fd0', 9, [[92, 196], [150, 172], [222, 150]]);
    for (const k of [0, 7, 14]) crayon('#ffb800', 8, [[214, 152 - k], [240, 166 - k], [272, 158 - k], [292, 132 - k]]);
    words(pen, ['ME'], [212, 196, 120, 60], 56, '#d4342a', { shaky: 3 });
  },
  klut(pen, w, h) {
    pen.fillStyle = '#fbf1df'; pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(214, 58, 40, .5)';
    for (let x = 0; x < w; x += 64) pen.fillRect(x, 0, 32, h);
    for (let y = 0; y < h; y += 64) pen.fillRect(0, y, w, 32);
    pen.fillStyle = 'rgba(255, 255, 255, .1)';
    for (let y = 0; y < h; y += 4) pen.fillRect(0, y, w, 2);
  },
  te(pen, w, h) {
    pen.fillStyle = '#f4e6c4'; pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#1f4a86'; pen.lineWidth = 7; pen.strokeRect(9, 9, w - 18, h - 18);
    words(pen, ['COOKIES'], [16, 8, w - 32, h - 16], 74, '#1f4a86');
  },
  klokke(pen, w) {
    const m = w / 2;
    oval(pen, m, m, m, m, '#fff9e8');
    pen.save(); pen.translate(m, m);
    for (let i = 0; i < 60; i++) { pen.fillStyle = '#3a2412'; pen.fillRect(-1.5, -m + 16, i % 5 ? 3 : 0, 10); pen.rotate(Math.PI / 30); }
    for (let i = 0; i < 12; i++) { pen.save(); pen.rotate((i * Math.PI) / 6); banana(pen, 0, -m + 40, i % 3 ? 15 : 23, 0); pen.restore(); }
    ape(pen, 0, 46, 34);
    pen.lineCap = 'round'; pen.strokeStyle = '#2a1408';
    for (const [a, long, wide] of [[-1.05, 66, 13], [0.52, 98, 8]]) { pen.lineWidth = wide; pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(Math.sin(a) * long, -Math.cos(a) * long); pen.stroke(); }
    oval(pen, 0, 0, 11, 11, '#d4342a');
    pen.restore();
  },
  teeske(pen, w, h) {
    pen.fillStyle = '#b83a1e'; pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#ffcf6a'; pen.lineWidth = 6; pen.strokeRect(12, 12, w - 24, h - 24); pen.lineWidth = 2; pen.strokeRect(22, 22, w - 44, h - 44);
    oval(pen, w / 2, 130, 88, 88, '#ffcf6a'); oval(pen, w / 2, 130, 80, 80, '#5a8a3c');
    ape(pen, w / 2, 138, 52);
    words(pen, ['JUNGLE', 'TEA'], [24, 224, w - 48, 104], 60, '#fff0c8', { dark: '#5a1408' });
  },
};
for (const [i, [name, colour, mark]] of [['STRAWBERRY', '#c8202c', 0], ['ORANGE', '#f08a10', 1], ['PICKLES', '#4c8a28', 2], ['PLUM', '#6a2a78', 3]].entries()) DRAW[`glass${i}`] = (pen, w, h) => {
  pen.fillStyle = '#fff8e8'; pen.fillRect(0, 0, w, h);
  pen.fillStyle = colour; pen.fillRect(0, 0, w, 14); pen.fillRect(0, h - 14, w, 14);
  oval(pen, w / 2, 58, mark === 2 ? 40 : 30, mark === 2 ? 17 : 30, colour, mark === 2 ? -0.3 : 0);
  oval(pen, w / 2 - 9, 49, 8, 6, 'rgba(255, 255, 255, .55)');
  oval(pen, w / 2 + 8, 27, 15, 6, '#3f8a3a', -0.5);
  words(pen, [name], [10, 92, w - 20, 48], 48, colour);
};

export function prints() {
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
  const pen = canvas.getContext('2d');
  const all = () => { for (const [name, [x, y, w, h]] of Object.entries(SPOTS)) { pen.save(); pen.beginPath(); pen.rect(x, y, w, h); pen.clip(); pen.translate(x, y); DRAW[name](pen, w, h); pen.restore(); } };
  all();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  whenLettered(() => { pen.clearRect(0, 0, SIZE, SIZE); all(); map.needsUpdate = true; });
  return map;
}

// Himmel, åser og trær i morgensol, litt uklart.
export function outdoors() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 256 });
  const pen = canvas.getContext('2d');
  const sky = pen.createLinearGradient(0, 0, 0, 170);
  for (const [k, c] of [[0, '#8fc4ea'], [0.6, '#d9ecf2'], [1, '#fff0c9']]) sky.addColorStop(k, c);
  pen.fillStyle = sky;
  pen.fillRect(0, 0, 512, 256);
  pen.filter = 'blur(3px)';
  for (let i = 0; i < 26; i++) { pen.fillStyle = 'rgba(255,255,255,.5)'; pen.beginPath(); pen.ellipse(512 * roll(Math.floor(i / 5)) + 26 * (i % 5), 40 + 50 * roll(Math.floor(i / 5) * 3) + 6 * roll(i), 24, 11, 0, 0, 7); pen.fill(); }
  for (const [y, c, k] of [[150, '#a9c79a', 1], [175, '#7fae66', 2], [205, '#5f9648', 3]]) { pen.fillStyle = c; pen.beginPath(); pen.moveTo(0, 256); for (let x = 0; x <= 512; x += 16) pen.lineTo(x, y + 12 * Math.sin(x * 0.012 * k + k) + 5 * Math.sin(x * 0.04 + k)); pen.lineTo(512, 256); pen.fill(); }
  for (let i = 0; i < 46; i++) { const x = 512 * roll(i * 1.7); const y = 168 + 40 * roll(i * 3.1); pen.fillStyle = i % 3 ? '#4d8440' : '#6a9a45'; for (let k = 0; k < 5; k++) { pen.beginPath(); pen.arc(x + 12 * (roll(i + k) - 0.5), y - 12 * roll(i * 5 + k), 8, 0, 7); pen.fill(); } }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
