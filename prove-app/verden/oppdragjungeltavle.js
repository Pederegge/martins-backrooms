// Festplanen ved porten til landsbyen: tolv bilder på en tavle av planker. De som er hjulpet, er malt ferdig og har fått en hake.
import * as THREE from 'three';
import { PIC, sheet, stamp } from './oppdragjungelbygg.js';
import { LIST } from './oppdragjungelliste.js';
import { Pile } from './ruinlys.js';
import { gap } from './smaatt.js';
import { FONT, whenLettered } from './skilt.js';
import { ground } from './villmark.js';

const AT = { x: 46.9, z: 66.5, turn: 0.62 };
const [WIDE, HIGH] = [2.1, 1.5];
const [W, H] = [1024, 732];
const READ = 12; // meter
const { sin, cos } = Math;

export class PartyBoard {
  constructor(kit) {
    this.kit = kit;
    const { bane, group } = kit;
    this.root = new THREE.Group();
    this.root.name = 'festplanen';
    const wood = new Pile();
    const [x, z, h] = [WIDE / 2 + 0.07, 0, HIGH];
    for (const s of [-1, 1]) wood.tube([s * x, -0.1, -0.05], [s * x, h + 0.75, -0.05], 0.065, [1, 0.8, 0.55], 9, 0.055);
    for (let i = 0; i < 5; i++) wood.box([0, 0.55 + (i + 0.5) * h / 5, z - 0.05], [WIDE + 0.08 * (i % 2), h / 5 - 0.012, 0.05], { tint: [0.8, 0.6, 0.42], skew: 0.03, seed: i });
    for (const y of [0.5, h + 0.6]) wood.tube([-x - 0.1, y, -0.02], [x + 0.1, y, -0.02], 0.05, [1.3, 0.95, 0.6], 8, 0.042);
    for (const s of [-1, 1]) for (const y of [0.5, h + 0.6]) for (let i = 0; i < 4; i++) wood.rod([s * x - 0.07, y - 0.05 + 0.03 * i, 0.05], [s * x + 0.07, y - 0.03 + 0.03 * i, 0.05], 0.012, [0.8, 1, 0.5], 4);
    this.canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(WIDE - 0.06, HIGH - 0.04), new THREE.MeshBasicMaterial({ map: this.map, color: 0xd8d0c4 }));
    this.face.position.set(0, 0.55 + HIGH / 2, 0);
    this.root.add(wood.mesh(bane.scenery.mats.wood), this.face);
    this.root.position.set(AT.x, ground.at(AT.x, AT.z), AT.z);
    this.root.rotation.y = AT.turn;
    this.root.visible = false;
    group.add(this.root);
    this.posts = [-1, 1].map((s) => ({ x: AT.x + s * x * cos(AT.turn), z: AT.z - s * x * sin(AT.turn), r: 0.12, top: ground.at(AT.x, AT.z) + 2.2, post: true }));
    for (const p of this.posts) bane.plant(p);
    this.stale = true;
    whenLettered(() => { this.stale = true; });
  }

  update() {
    const { kit: { game: { head } }, root } = this;
    root.visible = gap(head, AT) < READ && !this.kit.chapter.top?.open;
    if (root.visible && this.stale) this.draw();
  }

  draw() {
    this.stale = false;
    this.pics ??= sheet();
    const { kit: { done, turn }, pics } = this;
    const pen = this.canvas.getContext('2d');
    // Lyst, malt tre med årer, som skiltene ellers i landsbyen.
    for (let i = 0; i < 5; i++) {
      const y = (i * H) / 5;
      const tone = pen.createLinearGradient(0, y, 0, y + H / 5);
      tone.addColorStop(0, ['#8a5a30', '#7d4f29'][i % 2]);
      tone.addColorStop(1, ['#6e4422', '#64401f'][i % 2]);
      pen.fillStyle = tone;
      pen.fillRect(0, y, W, H / 5);
      for (let k = 0; k < 6; k++) { pen.strokeStyle = k % 2 ? 'rgba(40,20,8,.3)' : 'rgba(210,150,90,.18)'; pen.lineWidth = 2 + (k % 3); pen.beginPath(); for (let x = 0; x <= W; x += 32) pen.lineTo(x, y + 14 + k * 23 + 6 * sin(x * 0.011 + i * 2 + k)); pen.stroke(); }
      pen.fillStyle = 'rgba(30,14,5,.8)';
      pen.fillRect(0, y - 3, W, 5);
      for (const x of [26, W - 26]) { pen.beginPath(); pen.arc(x, y + H / 10, 7, 0, 7); pen.fill(); }
    }
    Object.assign(pen, { textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', font: FONT.replace('{}', 96), lineWidth: 16, strokeStyle: '#2c1608' });
    pen.strokeText('PARTY PLAN', W / 2, 74);
    pen.fillStyle = '#ffd24a';
    pen.fillText('PARTY PLAN', W / 2, 74);
    const open = turn.map((f) => f.id);
    LIST.forEach((f, i) => {
      const [x, y] = [112 + (i % 6) * 160, 238 + Math.floor(i / 6) * 194];
      const [mine, now] = [done.includes(f.id), open.includes(f.id)];
      pen.globalAlpha = mine || now ? 1 : 0.34;
      stamp(pen, pics, 1 + f.pic, x, y, 172);
      pen.globalAlpha = 1;
      if (mine) stamp(pen, pics, PIC.tick, x + 42, y + 34, 92);
    });
    pen.font = FONT.replace('{}', 56);
    pen.lineWidth = 11;
    const words = done.length === LIST.length ? 'PARTY TIME!' : done.length ? `${done.length} OF ${LIST.length} READY` : 'FIND THE APES THAT NEED HELP';
    pen.strokeText(words, W / 2, 652);
    pen.fillStyle = '#fff1cf';
    pen.fillText(words, W / 2, 652);
    this.map.needsUpdate = true;
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => { o.geometry?.dispose(); });
    this.face.material.dispose();
    this.map.dispose();
    for (const p of this.posts) this.kit.bane.plant(p, true);
  }
}
