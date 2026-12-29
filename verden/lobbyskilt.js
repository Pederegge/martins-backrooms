// De store skiltene i lobbyen, så du ser med en gang hvor vennene, spillene og garderoben er. De lyser som neon.
// Alle er tegnet på ett bilde og er én form, så de koster ett tegnekall. Skiltene over dørene og portalene er andre steder.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { firstVisit, isOpen } from './laaser.js';
import { OPENING, SCORES, SHOP, beside } from './plantegning.js';
import { roomsOpen } from './rom.js';
import { STAGE } from './butikk.js';

const [WIDE, HIGH] = [1024, 176]; // ett skilt på bildet
const GLOW = 26;                  // punkter med skjær rundt
const DARK = 0.4;                 // første gangen er lobbyen mørk, og Mango skal synes best
const quarter = Math.PI / 2;

// Vennetavla henger rett til høyre for speilet, og skiltet over den. x er bortover veggen.
export const FRIENDS = { x: 2.5, z: 0 };

// Over en stasjon, along bortover veggen.
const on = (station, along, high) => { const { x, z, turn } = beside(station, along, 0.2); return { at: [x, high, z], turn }; };

// open er det som er åpent fra første besøk, så skiltet lyser også da. w er bredden i meter. at er midten, i lobbyens mål, og turn er veien skiltet ser.
const SIGNS = [
  { text: 'PLAY WITH FRIENDS', css: '#56c8ff', w: 2.9, at: [FRIENDS.x, 1.9, 0.17], turn: 0, on: roomsOpen },
  { text: 'SHOP', css: '#ff6a5a', w: 2.6, ...on(SHOP, STAGE.x, 2.26) },
  { text: 'YOU', css: '#ffd42e', w: 1.05, ...on(SCORES, SCORES.you, 2.2), on: () => !firstVisit() },
  { text: 'SCORES', css: '#56e4ff', w: 1.85, ...on(SCORES, SCORES.board, 2.2) },
  { text: 'GAMES', css: '#ffb43c', w: 2.3, at: [OPENING.x - 0.12, 2.28, 5.9], turn: -quarter },
  { text: 'WARDROBE', arrow: -1, css: '#ff7ab8', w: 2.3, at: [OPENING.x - 0.12, 2.28, 3.4], turn: -quarter, on: () => isOpen('garderobe') },
  { text: 'STORY', css: '#ffd42e', w: 2.3, at: [OPENING.x + 0.12, 2.28, 3.4], turn: quarter },
  { text: 'FRIENDS', css: '#56c8ff', w: 2.3, at: [OPENING.x + 0.12, 2.28, 5.9], turn: quarter, on: roomsOpen },
  { text: 'APE DINER', css: '#ff5a4a', w: 1.7, at: [OPENING.x + 0.2, 1.72, 10], turn: quarter },
  { text: 'SPACE DECK', css: '#a8c8ff', w: 1.9, at: [6, 2.72, 19.8], turn: Math.PI, open: true },
  { text: 'STAGE', css: '#b98cff', w: 2.4, at: [OPENING.x + 0.2, 2.86, 13.7], turn: quarter },
];

function paint(pen, { text, css, arrow }) {
  const [x, y, w, h] = [GLOW, GLOW, WIDE - 2 * GLOW, HIGH - 2 * GLOW];
  pen.save();
  pen.shadowColor = css;
  pen.shadowBlur = GLOW * 0.9;
  pen.fillStyle = '#0b1114';
  pen.strokeStyle = css;
  pen.lineWidth = 9;
  pen.beginPath();
  pen.roundRect(x, y, w, h, 30);
  pen.fill();
  pen.stroke();
  pen.shadowBlur = 14;
  pen.font = '900 96px ui-rounded, system-ui, sans-serif';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = '#ffffff';
  pen.fillText(text, WIDE / 2 - (arrow ?? 0) * 50, HIGH / 2 + 5, w - (arrow ? 230 : 60));
  if (arrow) {
    const ax = arrow > 0 ? x + w - 90 : x + 90;
    pen.fillStyle = css;
    pen.beginPath();
    pen.moveTo(ax + arrow * 46, HIGH / 2);
    pen.lineTo(ax - arrow * 4, HIGH / 2 - 42);
    pen.lineTo(ax - arrow * 4, HIGH / 2 - 16);
    pen.lineTo(ax - arrow * 46, HIGH / 2 - 16);
    pen.lineTo(ax - arrow * 46, HIGH / 2 + 16);
    pen.lineTo(ax - arrow * 4, HIGH / 2 + 16);
    pen.lineTo(ax - arrow * 4, HIGH / 2 + 42);
    pen.fill();
  }
  pen.restore();
}

export class LobbySigns {
  // parent er lobbyen. skumring.js lar skiltene være, for de demper seg selv.
  constructor(parent) {
    const list = SIGNS.filter((s) => s.on?.() ?? true);
    const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH * list.length });
    const pen = canvas.getContext('2d');
    const parts = list.map((sign, i) => {
      pen.save();
      pen.translate(0, i * HIGH);
      paint(pen, sign);
      pen.restore();
      const g = new THREE.PlaneGeometry(sign.w, sign.w * HIGH / WIDE);
      const { uv } = g.attributes;
      for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / list.length);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(firstVisit() && !sign.open ? DARK : 1), 3));
      return g.rotateY(sign.turn).translate(...sign.at);
    });
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ map: this.map, vertexColors: true, transparent: true, toneMapped: false }));
    this.mesh.name = 'skilt';
    parent.add(this.mesh);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.map.dispose();
  }
}
