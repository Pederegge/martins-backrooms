// Bann-hammeren fra veggen bak speilet. Ta den med håndtaket eller avtrekkeren, sving, og det du treffer blir bannlyst.
// På skjermen klikker du for å ta den og for å slå. Holder du den når du går gjennom en portal, blir den med deg, og der virker den på fiendene.
// Slipper du den i lobbyen og går ut, henger den på veggen igjen.
import * as THREE from 'three';
import { CELL, HEIGHT, LOBBY } from './bane.js';
import { fistAt } from '../monstre/kropp.js';

const GRAB = 0.5;      // så nær skaftet må hånden være, i meter
const NEAR = 1.7;      // og så nær du må stå på skjermen
const SIZE = 0.72;     // den er litt mindre i neven enn på veggen
const HEAD = 0.79;     // fra neven til midten av hodet, før størrelsen
const TILT = 0.75;     // hvor mye skaftet reiser seg fra der hånden peker
const FAST = 1.9;      // meter i sekundet før det blir et slag
const REST = 0.32;     // sekunder mellom to slag
const STROKE = 0.42;   // så lenge varer slaget på skjermen
const MARKS = 10;      // så mange stempler på en gang
const STAYS = 9;       // og så lenge står de
const FALL = 9;
const BANS = 2.6;     // så hardt slår den fiendene. Et vanlig slag med sverdet er 1 til 1,9
const SLOW = 0.7;     // sekunder mellom hver gang den kan slå noen, for den er tung

const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());
const [q, frame] = [new THREE.Quaternion(), new THREE.Matrix4()];
const Z = new THREE.Vector3(0, 0, 1);
const LAID = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);

function stamp() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 192 });
  const pen = canvas.getContext('2d');
  pen.strokeStyle = pen.fillStyle = '#ff2a18';
  pen.lineWidth = 14;
  pen.strokeRect(16, 16, 480, 160);
  pen.font = '900 112px system-ui, sans-serif';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText('BANNED', 256, 102, 440);
  // Slitt blekk, som et ekte stempel.
  pen.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) pen.fillRect(Math.random() * 512, Math.random() * 192, 2 + Math.random() * 7, 1 + Math.random() * 3);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export class BanHammer {
  // model har neven i origo og hodet oppover y. home er kroken på veggen.
  constructor(game, bane, model, home) {
    Object.assign(this, { game, bane, model, home, side: null, was: { L: true, R: true }, speed: new THREE.Vector3(), rest: 0, swing: 0, struck: false });
    model.userData.loose = true; // se bakvegg.js
    home.add(model);
    this.map = stamp();
    this.plane = new THREE.PlaneGeometry(0.62, 0.2325);
    this.marks = [];
    this.clicked = false;
    this.click = (e) => { if (e.button === 0 && document.pointerLockElement) this.clicked = true; };
    addEventListener('mousedown', this.click);
  }

  dispose() {
    removeEventListener('mousedown', this.click);
    this.model.removeFromParent();
    for (const m of this.marks) { m.removeFromParent(); m.material.dispose(); }
    this.plane.dispose();
    this.map.dispose();
  }

  // Lobbyen lukkes, og du har den i hånden. Fra nå av er det spillet som eier den.
  travel() {
    this.home = null;
    this.roams = true;
    this.got = new Set();
  }

  get floor() { return this.roams ? this.bane.groundAt?.(this.model.position.x, this.model.position.z) ?? 0 : 0; }

  hide() { this.model.visible = false; }

  // T på skjermen: legger den fra deg, eller tar den opp igjen. Svarer ja når trykket ble brukt.
  toss() {
    const { game } = this;
    if (this.side) {
      this.drop();
      this.speed.copy(game.forward).setY(0).normalize().multiplyScalar(4).setY(2);
      return true;
    }
    if (this.gap(game.head) > NEAR) return false;
    this.take('R');
    return true;
  }

  inside(x, z) { return this.roams ? this.game.bane.isInside(x, z) : this.bane.floorAt(Math.floor(x / CELL), Math.floor(z / CELL)) === LOBBY; }

  hang() {
    this.side = null;
    this.falling = false;
    this.last = null;
    this.home.add(this.model);
    this.model.position.set(0, 0, 0);
    this.model.quaternion.identity();
    this.model.scale.setScalar(1);
  }

  take(side) {
    this.side = side;
    this.falling = false;
    this.last = null;
    this.game.scene.add(this.model);
    this.model.scale.setScalar(SIZE);
    this.model.visible = true;
    this.game.sound?.from('metall', this.game.head.toArray(), { level: 0.35, rate: 1.3 });
    this.game.shudder?.(0.6, 60, side);
    this.game.say?.('BAN HAMMER!', 3);
  }

  drop() {
    this.side = null;
    this.falling = true;
    if (this.speed.length() > 6) this.speed.setLength(6);
  }

  pads() {
    const out = { L: false, R: false };
    for (const s of this.game.renderer.xr.getSession?.()?.inputSources ?? []) {
      const side = { left: 'L', right: 'R' }[s.handedness];
      if (side) out[side] = Boolean(s.gamepad?.buttons[0]?.pressed || s.gamepad?.buttons[1]?.pressed);
    }
    return out;
  }

  // Avstanden fra et punkt til skaftet.
  gap(p) {
    this.model.updateWorldMatrix(true, false);
    a.set(0, -0.1, 0).applyMatrix4(this.model.matrixWorld);
    b.set(0, HEAD, 0).applyMatrix4(this.model.matrixWorld);
    return new THREE.Line3(a, b).closestPointToPoint(p, true, c).distanceTo(p);
  }

  // Kalles i hvert bilde når hendene er på plass. here er om du er i lobbyen eller bak speilet.
  carry(delta, hands, camera, here) {
    const { game, model } = this;
    this.fade(delta);
    if (this.roams) { this.bane = game.bane; model.visible = here; if (!here) { this.clicked = false; return; } }
    if (!here) { if (model.parent !== this.home) this.hang(); this.clicked = false; return; }
    this.rest = Math.max(0, this.rest - delta);
    if (game.inVR) {
      const down = this.pads();
      for (const side of ['L', 'R']) {
        const hand = hands[side];
        if (this.side === side && !down[side]) this.drop();
        else if (hand && !this.side && down[side] && !this.was[side] && this.gap(hand.position) < GRAB) this.take(side);
        this.was[side] = down[side];
      }
      if (this.side && hands[this.side]) this.hold(this.side, hands[this.side]);
    } else {
      if (this.clicked && !this.side && this.gap(game.head) < NEAR) this.take('R');
      else if (this.clicked && this.side && !this.swing) { this.swing = STROKE; this.struck = false; game.sound?.once('kast'); }
      if (this.side) this.wield(delta, camera);
    }
    this.clicked = false;
    if (this.side) this.hit(delta);
    else if (this.falling) this.fall(delta);
  }

  hold(side, hand) {
    const lift = hand.up ?? a.set(0, 1, 0);
    hand.thumb = b.copy(hand.direction).multiplyScalar(Math.cos(TILT)).addScaledVector(lift, Math.sin(TILT)).normalize().clone();
    hand.fingers = b.copy(hand.direction).addScaledVector(hand.thumb, -hand.direction.dot(hand.thumb)).normalize().clone();
    hand.hold = 1;
    // Slagflaten på hodet peker dit knokene peker.
    this.model.quaternion.setFromRotationMatrix(frame.makeBasis(hand.fingers, hand.thumb, c.crossVectors(hand.fingers, hand.thumb)));
    fistAt(side, hand, hand.fingers, hand.thumb, 1, this.model.position);
  }

  wield(delta, camera) {
    this.swing = Math.max(0, this.swing - delta);
    const t = this.swing ? 1 - this.swing / STROKE : 0;
    // Først opp, så ned foran deg, og rolig tilbake.
    const lean = t < 0.3 ? 0.7 * (t / 0.3) : t < 0.55 ? 0.7 - 2.0 * ((t - 0.3) / 0.25) : -1.3 * (1 - (t - 0.55) / 0.45);
    this.model.position.set(0.26, -0.34 + 0.12 * Math.sin(Math.PI * t), -0.5).applyMatrix4(camera.matrixWorld);
    this.model.quaternion.setFromEuler(new THREE.Euler(-0.45 + lean, 0, 0.12)).premultiply(camera.getWorldQuaternion(q));
    this.model.quaternion.multiply(q.setFromAxisAngle(b.set(0, 1, 0), Math.PI / 2));
  }

  // Farten til hodet måles mot kroppen, så det ikke slår bare fordi du går.
  hit(delta) {
    const { game } = this;
    const at = a.set(0, HEAD * SIZE, 0).applyQuaternion(this.model.quaternion).add(this.model.position).clone();
    const own = at.clone().sub(game.head);
    if (this.last) this.speed.lerp(b.copy(own).sub(this.last).divideScalar(Math.max(delta, 0.001)), 0.6);
    this.last = own;
    const quick = this.speed.length();
    const chop = this.swing && 1 - this.swing / STROKE > 0.45 && !this.struck;
    if (this.roams && this.ban(at, quick, chop)) return;
    if (this.rest || quick > 30 || !(chop || (game.inVR && quick > FAST))) return;
    const spot = chop ? this.ahead(game.head, game.forward, 1.7) : this.ahead(at.clone().addScaledVector(this.speed, -0.03), this.speed.clone().normalize(), 0.24 + quick * 0.03);
    if (!spot) return;
    this.struck = true;
    this.rest = REST;
    this.bang(spot, chop ? 0.8 : Math.min(1, quick / 7));
  }

  // Står det en fiende der hodet er, får den smake den, og stempelet slår ut av den.
  ban(at, quick, chop) {
    const { game } = this;
    if (this.rest || quick > 30 || !(chop || (game.inVR && quick > FAST) || this.falling)) return false;
    this.got.clear();
    const near = chop ? [1, 1.7].map((d) => b.copy(game.forward).setY(0).normalize().multiplyScalar(d).add(game.head).setY(at.y).clone()) : [at];
    const spot = near.find((p) => game.thump?.(p, chop ? 0.45 : 0.3, BANS * (chop ? 1 : Math.min(1.25, 0.6 + quick / 9)), this.got));
    if (!spot) return false;
    this.struck = true;
    this.rest = SLOW;
    game.sound?.from('metall', spot.toArray(), { level: 1, rate: 0.62 });
    game.sound?.from('stot', spot.toArray(), { level: 1.2, rate: 0.7 });
    game.shudder?.(1, 160, game.inVR ? this.side ?? undefined : undefined);
    game.slow?.(0.12, 0.25);
    this.label(spot.clone().setY(Math.max(spot.y, this.floor + 1.2)));
    return true;
  }

  // BANNED i lufta foran den som ble truffet, vendt mot deg.
  label(at) {
    const mark = this.print(at);
    mark.position.lerp(this.game.head, 0.25);
    mark.lookAt(this.game.head);
    mark.rotateZ((Math.random() - 0.5) * 0.5);
    mark.left = 1.4;
    mark.rises = 0.35;
  }

  print(at) {
    const material = new THREE.MeshBasicMaterial({ map: this.map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false });
    const mark = new THREE.Mesh(this.plane, material);
    mark.position.copy(at);
    mark.renderOrder = 3;
    this.game.scene.add(mark);
    this.marks.push(mark);
    while (this.marks.length > MARKS) this.wipe(this.marks[0]);
    return mark;
  }

  // Gulvet, taket eller veggen foran et punkt, innen far meter.
  ahead(from, way, far) {
    if (!this.inside(from.x, from.z)) return null;
    let best = null;
    const flat = (t, normal) => { if (t >= 0 && t <= far && (!best || t < best.t)) best = { t, normal }; };
    const low = this.roams ? this.bane.groundAt?.(from.x, from.z) ?? 0 : 0;
    if (way.y < -0.01) flat(Math.max(0, (low - from.y) / way.y), new THREE.Vector3(0, 1, 0));
    if (way.y > 0.01 && !this.roams) flat(Math.max(0, (HEIGHT - from.y) / way.y), new THREE.Vector3(0, -1, 0));
    for (const axis of ['x', 'z']) {
      const w = way[axis];
      if (Math.abs(w) < 0.01) continue;
      const step = Math.sign(w);
      for (let edge = w > 0 ? Math.floor(from[axis] / CELL) + 1 : Math.ceil(from[axis] / CELL) - 1; ; edge += step) {
        const t = (edge * CELL - from[axis]) / w;
        if (t > far) break;
        c.copy(from).addScaledVector(way, t);
        c[axis] += step * 0.05;
        if (this.inside(c.x, c.z)) continue;
        const normal = new THREE.Vector3();
        normal[axis] = -step;
        flat(t, normal);
        break;
      }
    }
    return best && { point: from.clone().addScaledVector(way, best.t), normal: best.normal };
  }

  bang({ point, normal }, force) {
    const { game } = this;
    game.shudder?.(0.5 + 0.5 * force, 90, game.inVR ? this.side : undefined);
    game.sound?.from('metall', point.toArray(), { level: 0.45 + 0.5 * force, rate: 0.72 + Math.random() * 0.12 });
    game.sound?.from('stot', point.toArray(), { level: 0.6 + 0.5 * force, rate: 0.8 });
    game.sparks?.burst(8 + Math.round(12 * force), 0, (d) => {
      d.at.copy(point).addScaledVector(normal, 0.03);
      d.speed.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(3).addScaledVector(normal, 1.5);
    });
    const mark = this.print(point);
    const board = this.home && this.home.getWorldPosition(c).setY(point.y).distanceTo(point) < 0.7 ? 0.06 : 0; // treplata bak hammeren stikker ut
    mark.position.copy(point).addScaledVector(normal, board + 0.012 + 0.0012 * this.marks.length);
    if (Math.abs(normal.y) > 0.5) {
      // På gulvet og i taket ligger skriften riktig vei for deg.
      const up = b.copy(game.forward).setY(0).normalize();
      mark.quaternion.setFromRotationMatrix(frame.makeBasis(c.crossVectors(up, normal), up, normal));
    } else {
      mark.quaternion.setFromUnitVectors(Z, normal);
      if (normal.z < -0.5) mark.rotation.set(0, Math.PI, 0);
    }
    mark.rotateZ((Math.random() - 0.5) * 0.5);
    mark.left = STAYS;
  }

  wipe(mark) {
    mark.removeFromParent();
    mark.material.dispose();
    this.marks.splice(this.marks.indexOf(mark), 1);
  }

  fade(delta) {
    for (const m of [...this.marks]) {
      m.left -= delta;
      if (m.rises) m.position.y += m.rises * delta;
      m.material.opacity = Math.min(1, m.left / 2);
      m.scale.setScalar(1 + 0.5 * Math.max(0, m.left - STAYS + 0.12) / 0.12);
      if (m.left <= 0) this.wipe(m);
    }
  }

  // Slipper du den, faller den og blir liggende. Den går aldri gjennom en vegg.
  fall(delta) {
    const { position, quaternion } = this.model;
    this.speed.y -= FALL * delta;
    for (const axis of ['x', 'z']) {
      const next = position[axis] + this.speed[axis] * delta;
      const ok = axis === 'x' ? this.inside(next + Math.sign(this.speed.x) * 0.3, position.z) : this.inside(position.x, next + Math.sign(this.speed.z) * 0.3);
      if (ok) position[axis] = next; else this.speed[axis] *= -0.3;
    }
    position.y += this.speed.y * delta;
    if (this.roams && this.speed.length() > 2.5) this.ban(position, this.speed.length(), false);
    const floor = this.floor + 0.11;
    b.set(0, 1, 0).applyQuaternion(quaternion).setY(0);
    const lie = q.setFromAxisAngle(c.set(0, 1, 0), Math.atan2(b.x, b.z)).multiply(LAID);
    quaternion.slerp(lie, 1 - Math.exp(-7 * delta));
    if (position.y > floor) return;
    position.y = floor;
    if (this.speed.y < -1.2) {
      this.game.sound?.from('metall', position.toArray(), { level: 0.5, rate: 0.85 });
      this.speed.set(this.speed.x * 0.4, -0.25 * this.speed.y, this.speed.z * 0.4);
    } else {
      this.speed.set(0, 0, 0);
      if (quaternion.angleTo(lie) < 0.02) this.falling = false;
    }
  }
}
