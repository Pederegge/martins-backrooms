// Spørsmålet Mango stiller første gang du er i lobbyen: hjelpe vennene, eller se deg rundt først. Én tavle med to felter.
// I brillene holder du hånda på et felt, og på skjermen ser du på det og holder inne. Går du fra den, vil du se deg rundt.
import * as THREE from 'three';
import { pressed } from './plate.js';
import { gap } from './smaatt.js';
import * as style from './tavlestil.js';

const SIZE = [0.92, 0.42];
const DOTS = [1104, 504];
const [REACH, LOOK] = [0.56, 0.82];     // så langt fra deg henger tavla i brillene og på skjermen
const LOW = [0.36, 0.1];               // og så mye lavere enn øynene. På skjermen er hendene i veien nederst
const [LEAVES, WAITS] = [2.2, 16];      // så mange meter unna har du gått fra den, og så mange sekunder venter Mango på svar
const ROOM = 0.56;                      // så langt fra midten av buret må den henge
const ANSWERS = [
  { name: 'hjelp', words: 'HELP FRIENDS', tone: style.SUN },
  { name: 'titt', words: 'LOOK AROUND', tone: style.ICE },
];
const DOORS = ['#ff6a3c', '#5dff9a', '#b07bff'];

// Portalene i lobbyen, som tre lysende åpninger.
function doors(pen, middle, y) {
  DOORS.forEach((colour, i) => {
    const x = middle + (i - 1) * 142;
    const light = pen.createRadialGradient(x, y, 4, x, y, 74);
    light.addColorStop(0, '#ffffff');
    light.addColorStop(0.3, colour);
    light.addColorStop(1, '#0a1420');
    Object.assign(pen, { fillStyle: light, strokeStyle: colour, lineWidth: 7, shadowColor: colour, shadowBlur: 22 });
    pen.beginPath();
    pen.ellipse(x, y, 50, 74, 0, 0, Math.PI * 2);
    pen.fill();
    pen.stroke();
    pen.shadowBlur = 0;
  });
}

export class Choice {
  // cage er der buret står, så tavla ikke havner inni det.
  constructor(quest, cage) {
    const { game } = quest;
    Object.assign(this, { game, time: 0, drawn: '' });
    Object.assign(this, style.mounted(SIZE, DOTS, style.SUN));
    const { head, forward } = game;
    const [far, low] = game.inVR ? [REACH, LOW[0]] : [LOOK, LOW[1]];
    const ahead = Math.atan2(forward.x, forward.z);
    const at = (turn) => ({ x: head.x + far * Math.sin(ahead + turn), z: head.z + far * Math.cos(ahead + turn) });
    const free = ({ x, z }) => gap({ x, z }, cage) > ROOM && !quest.bane.wallsBetween(head.x, head.z, 2 * x - head.x, 2 * z - head.z);
    const turn = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, Math.PI].find((t) => free(at(t))) ?? 0;
    const { x, z } = at(turn);
    this.root.position.set(x, head.y - low, z);
    this.root.lookAt(head.x, head.y - low * 0.3, head.z);
    this.root.updateMatrixWorld(true);
    this.perch = this.root.localToWorld(new THREE.Vector3(-0.85, 0, -0.75)).setY(head.y + 0.22); // her flyr Mango mens den venter, så den ikke dekker tavla
    this.fields = ANSWERS.map((a, i) => ({
      ...a, held: 0, wide: 0.21, at: this.root.localToWorld(new THREE.Vector3((i - 0.5) * SIZE[0] * 0.5, 0, 0)),
      bar: new THREE.Object3D(), front: { material: { color: new THREE.Color() } }, // platen til pressed() er malt på tavla
    }));
    this.draw();
  }

  // Svarer med navnet på det du valgte, eller null.
  update(delta) {
    const { game, fields } = this;
    this.time += delta;
    const hands = game.hands();
    const near = (f) => (game.inVR ? Math.min(...Object.values(hands).map((h) => h.position.distanceTo(f.at))) : new THREE.Ray(game.head.clone(), game.forward.clone()).distanceToPoint(f.at));
    const [a, b] = fields.map(near);
    this.over = Math.min(a, b) < 0.3 ? (a < b ? 0 : 1) : -1;
    const chosen = fields.find((f, i) => {
      if (i === this.over) return pressed(delta, game, f, hands);
      f.held = Math.max(0, f.held - delta * 2.5);
      return false;
    });
    this.draw();
    if (chosen) return chosen.name;
    return this.time > WAITS || gap(game.head, this.root.position) > LEAVES ? 'titt' : null;
  }

  draw() {
    const { pen, fields } = this;
    const [w, h] = DOTS;
    const now = `${this.over} ${fields?.map((f) => Math.round(f.held * 12))}`;
    if (now === this.drawn && !this.waiting) return; // og en gang til når bildene er kommet
    this.drawn = now;
    this.waiting = false;
    style.backdrop(pen, w, h, style.SUN);
    ANSWERS.forEach(({ words, tone }, i) => {
      const [x, y, wide, high] = [26 + i * (w / 2 - 8), 26, w / 2 - 44, h - 52];
      style.panel(pen, x, y, wide, high, { tone, lit: this.over === i, round: 26 });
      const middle = x + wide / 2;
      if (i) doors(pen, middle, y + 130);
      else ['pip', 'bo', 'kiki'].forEach((id, k) => { if (!style.portrait(pen, id, middle - 228 + k * 158, y + 52, 142, tone)) this.waiting = true; });
      style.headline(pen, words, middle, y + 278, 62, tone, { room: wide - 40 });
      // Feltet nederst fylles mens du holder.
      const [left, top, long, thick] = [x + 40, y + high - 92, wide - 80, 58];
      style.panel(pen, left, top, long, thick, { tone, round: 29 });
      const much = fields?.[i].held ?? 0;
      if (much > 0.08) style.cap(pen, left, top, long * much, thick, tone);
      style.write(pen, 'HOLD', middle, top + thick / 2 + 2, 34, much > 0.55 ? style.INK : style.PALE, { align: 'center' });
    });
    this.map.needsUpdate = true;
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
  }
}
