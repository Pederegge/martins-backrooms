// Tre kort som henger foran deg i Build to survive: premiene du velger mellom når kjempen er slått. Tegningene brukes også på kartet, se borgkart.js.
// I brillene tar du på et kort. På skjermen tar et klikk det kortet som er nærmest midten av bildet, eller under musepekeren når den er løs. Du kan også trykke 1, 2 eller 3.
import * as THREE from 'three';
import { aside } from './knapper.js';
import { ICE, PALE, RED, SOFT, SUN, backdrop, headline, panel, write } from './tavlestil.js';

const [WIDE, HIGH] = [256, 336];
const HALF = [0.09, 0.12]; // og så langt fra midten kortet virker, til siden og opp
const TOUCH = 0.1;       // så nær må fingertuppen være
const AIMED = 0.93;      // så nær midten av bildet må et kort være for å kunne klikkes, som cosinus til vinkelen
const SETTLE = 0.35;     // sekunder før et kort kan velges, så du ikke tar på det i farten
const [v, w] = [new THREE.Vector3(), new THREE.Vector3()];
const ray = new THREE.Raycaster();

const line = (pen, ...points) => { pen.beginPath(); points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.stroke(); };
const shape = (pen, ...points) => { pen.beginPath(); points.forEach(([x, y]) => pen.lineTo(x, y)); pen.closePath(); pen.fill(); };
const ball = (pen, x, y, r) => { pen.beginPath(); pen.arc(x, y, r, 0, 6.3); pen.fill(); };

export function banana(pen, x, y, s) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(-0.5);
  pen.fillStyle = '#ffd23c';
  pen.beginPath(); pen.moveTo(-s, -0.3 * s); pen.quadraticCurveTo(0, 1.25 * s, s, -0.3 * s); pen.quadraticCurveTo(0, 0.45 * s, -s, -0.3 * s); pen.fill();
  pen.fillStyle = '#7a4a14';
  ball(pen, -s, -0.35 * s, 0.16 * s); ball(pen, s, -0.35 * s, 0.13 * s);
  pen.restore();
}

// Tegningene. Midten er null, og de er omtrent 60 til hver side.
export const DRAW = {
  spikes(pen) { for (const x of [-48, -24, 0, 24, 48]) shape(pen, [x - 11, 40], [x, -44 + Math.abs(x) * 0.3], [x + 11, 40]); pen.lineWidth = 9; line(pen, [-62, 42], [62, 42]); },
  honey(pen) { ball(pen, 0, 22, 34); pen.beginPath(); pen.ellipse(0, 40, 62, 18, 0, 0, 6.3); pen.fill(); pen.lineWidth = 8; line(pen, [10, -52], [2, -4]); ball(pen, 2, -8, 12); },
  wall(pen) { for (const x of [-45, -15, 15, 45]) shape(pen, [x - 13, 44], [x - 13, -26], [x, -48], [x + 13, -26], [x + 13, 44]); },
  coconuts(pen) { ball(pen, 34, -34, 19); pen.lineWidth = 11; line(pen, [-44, 42], [12, -8]); line(pen, [-20, 44], [-20, 14]); pen.beginPath(); pen.arc(18, -14, 20, 0.6, 3.6); pen.stroke(); },
  darts(pen) { pen.lineWidth = 7; for (const y of [-30, 0, 30]) { line(pen, [-52, y], [34, y]); shape(pen, [30, y - 13], [58, y], [30, y + 13]); } },
  bee(pen) { pen.save(); pen.globalAlpha *= 0.6; for (const s of [-1, 1]) { pen.beginPath(); pen.ellipse(s * 20 - 4, -30, 15, 25, s * 0.5, 0, 6.3); pen.fill(); } pen.restore(); pen.beginPath(); pen.ellipse(0, 12, 48, 28, 0, 0, 6.3); pen.fill(); pen.save(); pen.strokeStyle = '#4a2c12'; pen.lineWidth = 10; for (const x of [-16, 6, 27]) line(pen, [x, -10], [x, 34]); pen.restore(); },
  sleep(pen) { pen.lineWidth = 11; for (const [x, y, r] of [[-26, 26, 24], [18, -4, 18], [44, -40, 12]]) line(pen, [x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]); },
  down(pen) { shape(pen, [0, 54], [50, 0], [22, 0], [22, -46], [-22, -46], [-22, 0], [-50, 0]); },
  up(pen) { shape(pen, [0, -54], [50, 0], [22, 0], [22, 46], [-22, 46], [-22, 0], [-50, 0]); },
  club(pen) { pen.lineWidth = 14; line(pen, [-42, 46], [14, -12]); pen.beginPath(); pen.ellipse(26, -24, 36, 24, -0.8, 0, 6.3); pen.fill(); },
  sword(pen) { shape(pen, [-22, 14], [40, -56], [58, -58], [56, -38], [-10, 28]); pen.lineWidth = 11; line(pen, [-38, 4], [-4, 40]); line(pen, [-24, 24], [-48, 50]); },
  spear(pen) { pen.lineWidth = 9; line(pen, [-54, 50], [22, -22]); shape(pen, [58, -56], [36, 2], [2, -36]); },
  bow(pen) { pen.lineWidth = 9; pen.beginPath(); pen.arc(-26, 0, 50, -1.15, 1.15); pen.stroke(); pen.lineWidth = 4; line(pen, [-6, -46], [-6, 46]); line(pen, [-46, 0], [46, 0]); shape(pen, [42, -11], [64, 0], [42, 11]); },
  fire(pen) { pen.beginPath(); pen.moveTo(0, -58); pen.bezierCurveTo(52, -14, 44, 48, 0, 50); pen.bezierCurveTo(-48, 48, -42, 2, -18, -14); pen.bezierCurveTo(-12, 6, 4, -14, 0, -58); pen.fill(); },
  speed(pen) { for (const x of [-46, -8, 30]) shape(pen, [x - 14, -40], [x + 26, 0], [x - 14, 40], [x, 0]); },
  log(pen) { pen.beginPath(); pen.roundRect(-58, -22, 116, 44, 20); pen.fill(); pen.lineWidth = 6; line(pen, [-36, -22], [-36, -56]); line(pen, [36, -22], [36, -56]); },
  heart(pen) { pen.beginPath(); pen.moveTo(0, 50); pen.bezierCurveTo(-92, -10, -46, -72, 0, -28); pen.bezierCurveTo(46, -72, 92, -10, 0, 50); pen.fill(); },
  nut(pen) { ball(pen, 0, 8, 42); shape(pen, [-30, -34], [-30, -60], [-14, -44], [0, -64], [14, -44], [30, -60], [30, -34]); },
  bananas(pen) { banana(pen, -20, -14, 34); banana(pen, 16, 12, 38); },
};

// Tegningen på et kort, med lys rundt.
export function emblem(pen, art, x, y, size, tone) {
  pen.save();
  pen.translate(x, y);
  pen.scale(size, size);
  Object.assign(pen, { fillStyle: tone, strokeStyle: tone, lineCap: 'round', lineJoin: 'round', shadowColor: tone, shadowBlur: 16 });
  DRAW[art](pen);
  pen.restore();
}

export class Cards {
  constructor(game, group) {
    Object.assign(this, { game, list: null, age: 0, eyed: -1, ready: {}, out: 0 });
    this.faces = [0, 1, 2].map(() => {
      const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH });
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.2, (0.2 * HIGH) / WIDE), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
      mesh.visible = false;
      mesh.renderOrder = 910;
      group.add(mesh);
      return { mesh, map, pen: canvas.getContext('2d'), big: 1 };
    });
    addEventListener('mousemove', this.moved = (e) => { this.at = { x: e.clientX, y: e.clientY }; });
    addEventListener('mousedown', this.hit = (e) => { if (e.button === 0 && !document.pointerLockElement) { this.moved(e); this.pressed = true; } });
  }

  get open() { return Boolean(this.list); }

  // Kortet under musepekeren, når spillet ikke har låst den.
  under() {
    const { game, faces, list, at } = this;
    if (!at || document.pointerLockElement) return -1;
    const box = game.renderer.domElement.getBoundingClientRect();
    ray.setFromCamera({ x: (2 * (at.x - box.left)) / box.width - 1, y: 1 - (2 * (at.y - box.top)) / box.height }, game.camera);
    return list.findIndex((_, i) => { faces[i].mesh.updateMatrixWorld(); return ray.intersectObject(faces[i].mesh).length > 0; });
  }

  // list er kortene: { name, note, art, price, can }. way er veien de henger, og null er rett fram.
  show(list, way = null, tag = '') {
    const { game } = this;
    const fresh = !this.list || this.tag !== tag;
    this.list = list;
    this.tag = tag;
    this.write();
    if (!fresh) return;
    this.age = 0;
    this.ready = {};
    this.place(way ?? game.forward);
    if (game.note.visible) game.noteLeft = Math.min(game.noteLeft, 0.25); // teksten skal ikke dekke kortene
    game.sound?.once('knapp');
  }

  place(way) {
    const { head, forward, inVR } = this.game;
    this.way = v.set(way.x, 0, way.z).normalize().clone();
    this.from = head.clone();
    const far = inVR ? 0.56 : 0.86;
    const tilt = Math.min(0.2, Math.max(-0.35, forward.y)) * far; // litt ned når du ser ned
    const side = w.set(-this.way.z, 0, this.way.x);
    const many = this.list.length;
    this.faces.forEach((f, i) => {
      const off = (i - (many - 1) / 2) * 0.225;
      f.mesh.position.copy(head).addScaledVector(this.way, far - 0.35 * off * off).addScaledVector(side, off);
      f.mesh.position.y += tilt - (inVR ? 0.12 : 0.04);
      f.mesh.lookAt(head);
    });
  }

  hide() { this.list = null; this.eyed = -1; }

  // Har du snudd deg bort fra dem, eller gått fra dem?
  get left() {
    const { head, forward } = this.game;
    if (!this.list) return true;
    const level = Math.hypot(forward.x, forward.z) || 1;
    return Math.hypot(head.x - this.from.x, head.z - this.from.z) > 0.8 || Math.abs(head.y - this.from.y) > 0.7 || (forward.x * this.way.x + forward.z * this.way.z) / level < 0.62;
  }

  // Svarer med nummeret på kortet som ble tatt, eller -1.
  update(delta, hands) {
    const { game, faces, list } = this;
    this.age += delta;
    this.eyed = -1;
    let taken = -1;
    if (list && !game.inVR) {
      if (this.tag === 'valg' && this.way.dot(v.set(game.forward.x, 0, game.forward.z).normalize()) < 0.55) this.place(game.forward); // snur du deg bort, kommer valget etter
      let most = AIMED;
      for (let i = 0; i < list.length; i++) { const seen = v.copy(faces[i].mesh.position).sub(game.head).normalize().dot(game.forward); if (seen > most) { most = seen; this.eyed = i; } }
      const under = this.under();
      if (under >= 0) this.eyed = under;
      if (this.pressed && under >= 0 && this.age > SETTLE) taken = under;
      for (let i = 0; i < list.length; i++) { const held = game.keys.has(`Digit${i + 1}`); if (held && this.ready[i] && this.age > SETTLE) taken = i; this.ready[i] = !held; }
    } else if (list) {
      for (const [side, h] of Object.entries(hands)) {
        if (!h) continue;
        v.copy(h.position).addScaledVector(h.direction, 0.09);
        const gaps = list.map((_, i) => { const card = { mesh: faces[i].mesh, half: HALF }; return Math.min(aside(card, v), aside(card, h.position)); });
        const best = gaps.indexOf(Math.min(...gaps));
        if (gaps[best] > TOUCH * 1.4) this.ready[side] = true;
        else if (gaps[best] < TOUCH) { this.eyed = best; if (this.ready[side] && this.age > SETTLE) { this.ready[side] = false; taken = best; game.shudder?.(0.8, 70, side); } }
      }
    }
    this.pressed = false;
    faces.forEach(({ mesh }, i) => {
      const f = faces[i];
      mesh.visible = Boolean(list?.[i]);
      f.big += ((i === this.eyed ? 1.12 : 1) - f.big) * Math.min(1, delta * 14);
      mesh.scale.setScalar(f.big * Math.min(1, this.age * 7 - i * 0.35 + 0.01) || 0.01);
    });
    return taken;
  }

  // Klikk på skjermen.
  click() { return this.list && this.age > SETTLE ? this.eyed : -1; }

  write() {
    this.list.forEach((c, i) => {
      const f = this.faces[i];
      const text = [c.name, c.note, c.price, c.can, c.art].join();
      if (f.text === text) return;
      f.text = text;
      const { pen } = f;
      pen.clearRect(0, 0, WIDE, HIGH);
      const tone = c.can ? SUN : SOFT;
      pen.save();
      pen.beginPath(); pen.roundRect(9, 9, WIDE - 18, HIGH - 18, 26); pen.clip();
      backdrop(pen, WIDE, HIGH, ICE);
      pen.restore();
      Object.assign(pen, { shadowColor: tone, shadowBlur: 14 });
      panel(pen, 9, 9, WIDE - 18, HIGH - 18, { tone, round: 26, edge: 6 });
      pen.shadowBlur = 0;
      headline(pen, c.name, WIDE / 2, 48, 36, tone, { room: WIDE - 40 });
      emblem(pen, c.art, WIDE / 2, 146, 1.05, tone);
      write(pen, c.note, WIDE / 2, 240, 27, c.can ? PALE : SOFT, { align: 'center', room: WIDE - 40 });
      if (c.price) { banana(pen, WIDE / 2 - 34, 284, 19); write(pen, String(c.price), WIDE / 2 + 2, 290, 42, c.can ? SUN : RED, { weight: 900 }); }
      f.map.needsUpdate = true;
    });
  }

  dispose() {
    removeEventListener('mousemove', this.moved);
    removeEventListener('mousedown', this.hit);
    for (const { mesh, map } of this.faces) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); map.dispose(); }
  }
}
