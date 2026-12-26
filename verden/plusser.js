// Poengene du får, som gullfargede tall i lufta: der fienden falt, eller rett foran deg når det gjelder en oppgave eller en runde.
// Papegøyen sier dem ikke, for da ville den aldri være stille.
import * as THREE from 'three';
import { popped } from './oppgaver.js';
import { ON } from './teknikk.js';

const [WIDE, HIGH] = [512, 192];
const POOL = 6;             // så mange kan synes på én gang
const TIMES = [1.1, 2.6];   // sekunder et tall står, og en beskjed
const GOLD = '#ffd35c';
const AWAY = 1.25;          // så langt foran deg kommer beskjedene
const SIZES = [0.28, 0.44, 0.62]; // meter i bredden: et lite tall, en boss, og en beskjed

class Pop {
  constructor(scene) {
    const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
    this.sprite.renderOrder = 60;
    this.sprite.visible = false;
    this.left = 0;
    scene.add(this.sprite);
  }

  show({ text, big, long }, at, away) {
    const { pen } = this;
    const lines = text.split('\n');
    pen.clearRect(0, 0, WIDE, HIGH);
    Object.assign(pen, { textAlign: 'center', textBaseline: 'middle', lineJoin: 'round' });
    lines.forEach((line, i) => {
      let size = lines.length > 1 ? 76 : 128;
      const font = () => { pen.font = `900 ${size}px "Arial Rounded MT Bold", system-ui, sans-serif`; };
      font();
      while (size > 30 && pen.measureText(line).width > WIDE - 30) { size -= 4; font(); }
      const y = HIGH / 2 + (i - (lines.length - 1) / 2) * 84;
      pen.lineWidth = size * 0.2;
      pen.strokeStyle = '#1c1206';
      pen.strokeText(line, WIDE / 2, y);
      pen.fillStyle = lines.length > 1 && !i ? ON : GOLD;
      pen.fillText(line, WIDE / 2, y);
    });
    this.map.needsUpdate = true;
    this.time = this.left = TIMES[long ? 1 : 0];
    this.long = long;
    // Er det langt unna, er tallet større, så det fortsatt kan leses.
    this.wide = SIZES[long ? 2 : big ? 1 : 0] * Math.max(1, long ? 1 : away / 2.2);
    this.sprite.position.copy(at);
    this.sprite.visible = true;
  }

  update(delta) {
    if (this.left <= 0) return;
    this.left -= delta;
    const { sprite, left, time, wide } = this;
    if (left <= 0) { sprite.visible = false; return; }
    const t = time - left;
    const pop = Math.min(1, t / 0.12) * (1 + 0.35 * Math.max(0, 1 - t / 0.28));
    sprite.scale.set(wide * pop, (wide * pop * HIGH) / WIDE, 1);
    sprite.material.opacity = Math.min(1, left / 0.35);
    sprite.position.y += delta * (this.long ? 0.03 : 0.35) * (wide / SIZES[0]);
  }
}

export class Pops {
  constructor(game) { Object.assign(this, { game, pool: [], sums: null }); }

  update(delta) {
    const { game, pool } = this;
    for (const p of pool) p.update(delta);
    for (const what of popped()) {
      const pop = pool.find((p) => p.left <= 0) ?? (pool.length < POOL ? pool[pool.push(new Pop(game.scene)) - 1] : pool.reduce((a, b) => (a.left < b.left ? a : b)));
      const at = new THREE.Vector3();
      if (what.at) at.set(what.at.x, what.at.y, what.at.z);
      else {
        const { x, z } = game.forward;
        const far = Math.hypot(x, z) || 1;
        at.set(game.head.x + (x / far) * AWAY, game.head.y + 0.2, game.head.z + (z / far) * AWAY);
      }
      pop.show(what, at, at.distanceTo(game.head));
    }
  }
}
