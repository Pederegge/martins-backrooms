// Våpnene i Build to survive. Ved en arbeidsbenk lager man bue, piler og spyd av det man har samlet. Kortene henger over benken:
// ta på dem med hånden i brillene, eller se på dem og klikk på skjerm. X (G på skjerm) bytter mellom buen og det du slår med.
import * as THREE from 'three';
import { Bow } from '../monstre/bue.js';
import { icon } from './byggetavle.js';
import { rich } from './dagslys.js';
import { Pile, grit } from './ruinlys.js';
import { gap } from './smaatt.js';

// Det man kan lage. cost er bambus, lianer og stein.
const GOODS = [
  { key: 'bue', name: 'BOW', cost: [6, 5, 0] },
  { key: 'piler', name: '10 ARROWS', cost: [4, 0, 2] },
  { key: 'spyd', name: 'SPEAR', cost: [5, 3, 4] },
];
const MANY = 10;          // piler i hver bunt
const FULL = 60;
const NEAR = 2.7;         // så nær benken må du være for å se kortene
const TOUCH = 0.17;       // så nær et kort må hånden være
const SPARE = 5;          // piler man ser på buen
const [HIGH, NOCK, LONGEST] = [0.072, 0.135, 0.5]; // der pila ligger, og strengen i ro og helt trukket, som i bue.js
const up = new THREE.Vector3(0, 1, 0);
const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

const CANE = [1.35, 1.12, 0.52];
const ROPE = [1.7, 1.35, 0.8];
const FLINT = [0.62, 0.66, 0.7];

// En bue av bambus og bast, med piler av bambus og stein. Den svarer på det samme som buen i bue.js.
export function bambooBow(material) {
  const root = new THREE.Group();
  const grip = new Pile();
  grip.tube([0, -0.1, 0], [0, 0.12, 0], 0.021, ROPE, 9);
  for (let i = 0; i < 7; i++) grip.tube([0, -0.09 + i * 0.03, 0], [0, -0.08 + i * 0.03, 0], 0.0235, [1.2, 0.85, 0.45], 8);
  root.add(grip.mesh(material));
  // Hver lem er tre stykker bambus som bøyer seg litt mer utover.
  const limbs = [1, -1].map((m) => {
    const p = new Pile();
    const path = [[0, 0.01], [0.2, -0.035], [0.38, -0.02], [0.53, 0.05]];
    for (let i = 1; i < path.length; i++) p.tube([0, m * path[i - 1][0], path[i - 1][1]], [0, m * path[i][0], path[i][1]], 0.016 - 0.003 * (i - 1), CANE, 8, 0.013 - 0.003 * (i - 1));
    for (const i of [1, 2]) p.tube([0, m * (path[i][0] - 0.014), path[i][1]], [0, m * (path[i][0] + 0.014), path[i][1]], 0.0185 - 0.002 * i, ROPE, 8);
    for (const [s, t] of [[-1, [2.2, 0.5, 0.25]], [1, [0.35, 1.2, 1.9]]]) p.add(new THREE.ConeGeometry(0.014, 0.12, 5).rotateX(Math.PI), new THREE.Matrix4().makeTranslation(s * 0.014, m * 0.5 - 0.06, 0.03), t, 0.05);
    const mesh = p.mesh(material);
    mesh.position.y = m * 0.1;
    root.add(mesh);
    return { mesh, m, tip: new THREE.Vector3() };
  });
  const thread = new THREE.MeshBasicMaterial({ color: 0xcdb98a });
  const strings = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 1, 5), thread); root.add(m); return m; });
  const arrow = new Pile();
  arrow.tube([0, 0, 0.3], [0, 0, -0.42], 0.0075, CANE, 6);
  arrow.add(new THREE.ConeGeometry(0.02, 0.075, 4).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 0, -0.45), FLINT, 0.4);
  for (const t of [0, 2.09, 4.19]) arrow.add(new THREE.BoxGeometry(0.003, 0.034, 0.11), new THREE.Matrix4().makeRotationZ(t).multiply(new THREE.Matrix4().makeTranslation(0, 0.018, 0.22)), t ? [2.3, 2.1, 1.7] : [2.2, 0.5, 0.25], 0.05);
  const first = arrow.mesh(material);
  const model = { root, glow: { color: new THREE.Color() }, quiver: [], drawn: 0, ready: Promise.resolve() };
  // Bue.js legger pila 0,6 m bak spissen, og der er det ingenting her. Derfor flyttes den fram.
  model.arrow = () => { const g = new THREE.Group(); const m = first.clone(); m.position.z = -0.2; g.add(m); return g; };
  model.nocked = first.clone();
  root.add(model.nocked);
  for (let i = 0; i < SPARE; i++) { const s = first.clone(); s.position.set(0.05, -0.1, 0.03 + 0.022 * i); s.rotation.x = Math.PI / 2; root.add(s); model.quiver.push(s); }
  root.traverse((o) => { o.frustumCulled = false; });
  model.pose = (drawn, on, left, shiver = 0) => {
    model.drawn = drawn;
    for (const { mesh, m, tip } of limbs) {
      const bent = 0.42 * drawn;
      mesh.rotation.x = m * bent;
      tip.set(0, m * (0.1 + 0.52 * Math.cos(bent) - 0.05 * Math.sin(bent)), 0.52 * Math.sin(bent) + 0.05 * Math.cos(bent));
    }
    const nock = b.set(shiver, HIGH, NOCK + LONGEST * drawn);
    // Strengen er rett når den er i ro.
    if (drawn < 0.02) nock.z = limbs[0].tip.z + 0.02;
    limbs.forEach(({ tip }, i) => {
      const s = strings[i];
      s.position.copy(tip).add(nock).multiplyScalar(0.5);
      a.subVectors(nock, tip);
      s.scale.y = a.length();
      s.quaternion.setFromUnitVectors(up, a.normalize());
    });
    model.nocked.visible = on;
    model.nocked.position.copy(nock).setX(0).z -= 0.3;
    model.quiver.forEach((s, i) => { s.visible = i < left - (on ? 1 : 0); });
  };
  model.pose(0, true, SPARE);
  return model;
}

function card() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 192 });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), new THREE.MeshBasicMaterial({ map, transparent: true }));
  mesh.visible = false;
  mesh.renderOrder = 14;
  return { mesh, map, pen: canvas.getContext('2d') };
}

// Tegningene på kortene.
const DRAW = {
  bue(pen, x, y) { pen.beginPath(); pen.arc(x - 26, y, 40, -1.15, 1.15); pen.stroke(); pen.lineWidth = 3; pen.beginPath(); pen.moveTo(x - 10, y - 37); pen.lineTo(x - 10, y + 37); pen.moveTo(x - 44, y); pen.lineTo(x + 40, y); pen.stroke(); },
  piler(pen, x, y) { pen.lineWidth = 5; for (const d of [-20, 0, 20]) { pen.beginPath(); pen.moveTo(x - 40, y + d); pen.lineTo(x + 34, y + d); pen.moveTo(x + 20, y + d - 9); pen.lineTo(x + 38, y + d); pen.lineTo(x + 20, y + d + 9); pen.stroke(); } },
  spyd(pen, x, y) { pen.beginPath(); pen.moveTo(x - 50, y + 26); pen.lineTo(x + 24, y - 14); pen.stroke(); pen.beginPath(); pen.moveTo(x + 52, y - 30); pen.lineTo(x + 32, y - 2); pen.lineTo(x + 16, y - 26); pen.closePath(); pen.fill(); },
};

export class Smithy {
  constructor(chapter, { stuff, hut, gathering, horde }) {
    const { game } = chapter;
    Object.assign(this, { chapter, game, stuff, hut, gathering, horde, arrows: 0, has: false, held: 'slag', wait: 0, look: 0, bench: null });
    const material = rich(grit(chapter.bane.scenery.plank, { pale: 0.88, bright: 2.7 }), { relief: 0.012, moss: 0, worn: 0.25 });
    this.bow = new Bow(chapter.group, { onSound: (name, level, rate) => { const { x, y, z } = game.head; game.sound?.from(name, [x, y - 0.2, z], { level, rate, reach: 3 }); }, onBang: () => {} });
    this.bow.model = bambooBow(material);
    this.bow.root.add(this.bow.model.root);
    this.bow.bang = (at) => this.landed(at);
    this.cards = GOODS.map((g) => Object.assign(card(), { g }));
    this.group = new THREE.Group();
    this.group.add(...this.cards.map((o) => o.mesh));
    chapter.group.add(this.group);
    // På skjermen slipper du pila når du slipper knappen.
    addEventListener('mouseup', this.lift = () => { this.bow.holding = false; });
  }

  reset() {
    this.bow.reset();
    Object.assign(this, { arrows: 0, has: false, held: 'slag', shot: 0 });
    if (this.gathering.sharp) this.gathering.sharpen(false);
  }

  // Er buen i hånden nå?
  get drawn() { return this.held === 'bue' && this.has; }

  swap() {
    if (!this.has) return false;
    this.held = this.held === 'bue' ? 'slag' : 'bue';
    this.game.sound?.once('knapp');
    this.game.shudder?.(0.4, 40);
    if (this.held === 'bue' && !this.arrows) this.game.say('No arrows!\nMake more at the bench.', 2.5);
    return true;
  }

  // Trykk på skjermen: et kort du ser på, eller strengen på buen.
  click() {
    if (this.game.inVR) return false;
    if (this.eyed) { this.make(this.eyed); return true; }
    return this.pull();
  }

  pull() {
    if (this.game.inVR || !this.drawn || !this.arrows || this.hut.on) return false;
    this.bow.holding = true;
    return true;
  }

  can(g) { return this.stuff.has(g.cost) && !(g.key === 'bue' && this.has) && !(g.key === 'spyd' && this.gathering.sharp) && !(g.key === 'piler' && this.arrows >= FULL); }

  make({ g, mesh }) {
    if (this.wait > 0) return;
    this.wait = 0.7;
    const { game } = this;
    if (!this.can(g)) { game.sound?.once('knapp'); if (!this.stuff.has(g.cost)) this.stuff.lacks(g.cost); return; }
    this.stuff.pay(g.cost);
    if (g.key === 'bue') { this.has = true; this.held = 'bue'; this.arrows += MANY; game.say(game.inVR ? 'A bow!\nPull the string: right trigger.' : 'A bow!\nHold click to pull. Let go!', 4.5); }
    if (g.key === 'piler') { this.arrows = Math.min(FULL, this.arrows + MANY); if (this.has) this.held = 'bue'; }
    if (g.key === 'spyd') { this.gathering.sharpen(); this.held = 'slag'; if (this.has) game.say(game.inVR ? 'X: bow or spear.' : 'G: bow or spear.', 3); }
    game.sound?.from('kokos', mesh.getWorldPosition(a).toArray(), { level: 1, rate: 1.2, reach: 4 });
    game.sound?.once('ping');
    game.shudder?.(0.8, 90, 'R');
    this.written = '';
  }

  // --- Hvert bilde ---

  carry(delta, hands, camera) {
    this.wait = Math.max(0, this.wait - delta);
    this.shop(delta, hands);
    const { bow, game } = this;
    const out = this.drawn && !this.hut.on && !game.trip && !game.slings?.hanging && (this.arrows > 0 || this.shot > 0);
    this.shot = Math.max(0, (this.shot ?? 0) - delta);
    bow.owned = out;
    bow.root.visible = out;
    if (out) {
      if (!game.inVR) bow.root.scale.setScalar(0.78); // på skjermen skal den ikke dekke for mye
      bow.left = Math.max(1, this.arrows); // den siste kastes ikke, slik buen i arenaen blir
      const before = bow.draw;
      let down = false;
      for (const s of game.renderer.xr.getSession?.()?.inputSources ?? []) if (s.handedness === 'right') down = Boolean(s.gamepad?.buttons[0]?.pressed || s.gamepad?.buttons[1]?.pressed);
      if (!this.arrows) bow.wait = Math.max(bow.wait, 0.1);
      const shot = bow.carry(delta, game.inVR ? { hands, pulls: down, targets: this.horde.aims() } : { camera, targets: this.horde.aims() });
      if (shot?.at) { this.arrows--; this.shot = 0.5; game.shudder?.(0.9, 70); if (!this.arrows) game.say('Last arrow!', 2); }
      else if (bow.gripped && before < 0.97 && bow.draw >= 0.97) game.shudder?.(0.9, 45);
    } else { bow.gripped = bow.holding = false; bow.draw = 0; }
    this.beat = delta;
    bow.fly(delta, (from, to) => this.meets(from, to));
  }

  // Det pila treffer på veien fra from til to.
  meets(from, to) {
    const hit = this.horde.pierced(from, to);
    if (hit) {
      const way = to.clone().sub(from).normalize();
      hit.foe.hurt(to.distanceTo(from) > 20 * this.beat ? 3 : 2, way, 1); // fullt trekk gjør mer
      this.chapter.struck(hit.at);
      return hit.at;
    }
    const { bane } = this.chapter;
    if (to.y < bane.earth(to.x, to.z) + 0.03 || bane.solidAt(to.x, to.y, to.z)) return to.clone();
    if ((bane.close(to.x, to.z)?.trunks ?? []).some((t) => t.tree && to.y < t.top && gap(t, to) < t.r)) return from.clone();
    return null;
  }

  landed(at) {
    this.game.sound?.from('kokos', at.toArray(), { level: 0.6, rate: 1.7, reach: 5 });
    this.game.world.puffs?.ring(at.x, at.y, at.z, 0.15, { many: 3, size: 0.2, seconds: 0.5, up: 0.1 });
  }

  // Kortene over den nærmeste benken.
  shop(delta, hands) {
    const { game } = this;
    const { head } = game;
    this.look -= delta;
    if (this.look < 0) {
      this.look = 0.3;
      this.bench = null;
      let best = NEAR;
      for (const p of this.hut.parts.values()) {
        if (p[0] !== 'benk') continue;
        const [x, y, z] = p.pose.at;
        const far = Math.hypot(x - head.x, z - head.z);
        if (far < best && Math.abs(y + 1 - head.y) < 2) { best = far; this.bench = p; }
      }
      if (this.bench) this.write();
    }
    const show = Boolean(this.bench) && !this.hut.on && !game.trip;
    this.eyed = null;
    let most = 0.955;
    this.cards.forEach((o, i) => {
      o.mesh.visible = show;
      if (!show) return;
      const [x, y, z] = this.bench.pose.at;
      const [dx, dz] = [head.x - x, head.z - z];
      const far = Math.hypot(dx, dz) || 1;
      // På rad mellom deg og benken, og de snur seg mot deg.
      const out = Math.min(0.55, 0.4 * far);
      o.mesh.position.set(x + (dx / far) * out - (dz / far) * (i - 1) * -0.45, y + 1.22, z + (dz / far) * out + (dx / far) * (i - 1) * -0.45);
      o.mesh.lookAt(head);
      const seen = a.copy(o.mesh.position).sub(head).normalize().dot(game.forward);
      if (!game.inVR && seen > most) { most = seen; this.eyed = o; }
      if (game.inVR && this.wait <= 0) for (const h of Object.values(hands)) if (h && c.copy(h.position).addScaledVector(h.direction, 0.08).distanceTo(o.mesh.position) < TOUCH) this.make(o);
    });
    for (const o of this.cards) o.mesh.scale.setScalar(o === this.eyed ? 1.12 : 1);
  }

  write() {
    const state = [this.has, this.arrows, this.gathering.sharp, ...this.stuff.stock].join();
    if (state === this.written) return;
    this.written = state;
    for (const { g, pen, map } of this.cards) {
      const mine = (g.key === 'bue' && this.has) || (g.key === 'spyd' && this.gathering.sharp);
      const can = this.can(g);
      pen.clearRect(0, 0, 256, 192);
      pen.fillStyle = can ? 'rgba(58, 40, 22, .96)' : 'rgba(38, 32, 28, .94)';
      pen.beginPath(); pen.roundRect(4, 4, 248, 184, 22); pen.fill();
      pen.strokeStyle = can ? '#ffd76a' : '#6b5d4c'; pen.lineWidth = 7; pen.stroke();
      pen.fillStyle = can || mine ? '#ffe9b8' : '#9c8f7d';
      pen.font = '900 34px ui-rounded, system-ui, sans-serif';
      pen.textAlign = 'center'; pen.textBaseline = 'middle';
      pen.fillText(g.name, 128, 34);
      pen.strokeStyle = pen.fillStyle; pen.lineWidth = 9; pen.lineCap = pen.lineJoin = 'round';
      DRAW[g.key](pen, 128, 94);
      pen.lineCap = 'butt';
      pen.font = '900 32px ui-rounded, system-ui, sans-serif';
      if (mine) { pen.fillStyle = '#9df07c'; pen.fillText('YOURS', 128, 160); } else {
        const list = g.cost.map((n, i) => [n, i]).filter(([n]) => n);
        list.forEach(([n, i], k) => {
          const x = 128 + (k - (list.length - 1) / 2) * 80;
          icon(pen, i, x - 18, 160, 14);
          pen.fillStyle = this.stuff.stock[i] >= n ? '#ffe9b8' : '#ff8a6a';
          pen.textAlign = 'center';
          pen.fillText(String(n), x + 16, 161);
        });
      }
      map.needsUpdate = true;
    }
  }

  dispose() {
    removeEventListener('mouseup', this.lift);
    this.bow.reset();
    this.bow.root.removeFromParent();
    for (const m of this.bow.balls) m.removeFromParent();
    for (const { mesh, map } of this.cards) { mesh.geometry.dispose(); map.dispose(); }
    this.group.removeFromParent();
  }
}
