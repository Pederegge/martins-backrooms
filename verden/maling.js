// Et nesten hvitt bilde med små ujevnheter, til alt som er malt, glasert eller støpt. Fargen kommer fra hvert hjørne.
import * as THREE from 'three';
import { rollB as roll } from './smaatt.js';

export function painted(size = 256, rough = 1) {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#ececec';
  pen.fillRect(0, 0, size, size);
  for (let i = 0; i < 900 * rough; i++) {
    pen.fillStyle = `rgba(${i % 2 ? '255,255,255' : '150,145,140'}, ${0.05 + 0.1 * roll(i)})`;
    const r = 1 + 7 * roll(i * 3.1) ** 3;
    pen.beginPath();
    pen.arc(size * roll(i * 1.3), size * roll(i * 2.7), r, 0, 7);
    pen.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}
