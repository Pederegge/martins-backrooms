// Skattekisten i bonusverdenene. Den står der du kommer, med fem hull foran. Hver nugget du finner, flyr bort og fyller et hull,
// og når alle er fulle, åpner den seg med hatten som bare finnes i den verdenen (chest i varer.js). Her er også skiltet over portalen, som viser utenfra hvor langt du har kommet.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { CELL } from './bane.js';
import * as look from './flater.js';
import { paint } from './formfarge.js';
import { hasNugget, nuggetMesh } from './nuggets.js';
import { fromChest, owns } from './oppgaver.js';
import { model } from './pynt-paa.js';
import { NUGGETS, isBonus, isSecret } from './skjult.js';
import { pillar } from './strom.js';
import { grounded } from './underskygge.js';
import { GOODS } from './varer.js';

const [WIDE, DEEP, TALL] = [1.7, 1, 0.74]; // uten lokket
const HOLE = 0.31;       // meter mellom hullene
const FLIES = [1.1, 2.4]; // sekunder en nugget bruker på veien, for de nærmeste og de lengste
const OPENS = 2.7;       // så nær må du stå før den åpner seg
const [LID, RISE, SHOWS, HOPS] = [1.1, 0.7, 4.2, 0.7]; // sekunder: lokket går opp, hatten kommer opp, hvor lenge den svever, og hvor lenge den flyr til hodet
const TAIL = 14;         // små lys etter en nugget
const GOLD = new THREE.Color('#ffc247');
const { smoothstep: smooth, clamp } = THREE.MathUtils;
const spot = new THREE.Vector3();
const place = new THREE.Matrix4();

export const prizeOf = (key) => GOODS.find((g) => g.chest === key) ?? null;
export const emptied = (key) => { const prize = prizeOf(key); return Boolean(prize && owns(prize.id)); };
const idsOf = (key) => Array.from({ length: NUGGETS[key] }, (_, i) => `${key}-${i}`);

// Som look.prop, men hvert punkt har sin egen farge, så kroppen og lokket tegnes i ett hver.
function painted(light) {
  const m = look.prop('#ffffff', { glow: 0.1, light, shine: 0.9, side: THREE.DoubleSide });
  m.vertexShader = m.vertexShader.replace('varying vec3 vNormal2', 'attribute vec3 color; varying vec3 vTone; varying vec3 vNormal2').replace('vAt = position;', 'vAt = position; vTone = color;');
  m.fragmentShader = m.fragmentShader.replace('uniform vec3 uColour, uLight;', 'uniform vec3 uLight; varying vec3 vTone;').replaceAll('uColour', 'vTone');
  return m;
}

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const ball = (r, x, y, z, n = 14) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).translate(x, y, z);
const [WOOD, RIM, DARK] = [['#8a2f1c', '#a03a22', '#7a2717'], '#ffb524', '#1a0d08'];
const boards = (x, y, z) => WOOD[Math.abs(Math.floor(y / 0.145) + (z > 0.3 ? 0 : 1)) % 3];

function body() {
  const [w, d] = [WIDE / 2, DEEP / 2];
  const parts = [paint(new THREE.BoxGeometry(WIDE, TALL - 0.08, DEEP, 1, 6, 1).translate(0, TALL / 2 + 0.04, 0), boards, 0.1)];
  // Gull i hjørnene, nede og oppe, og føtter.
  for (const s of [-1, 1]) for (const k of [-1, 1]) parts.push(paint(box(0.13, TALL - 0.02, 0.13, s * (w - 0.03), TALL / 2 + 0.03, k * (d - 0.03)), RIM, 0), paint(ball(0.095, s * (w - 0.04), 0.06, k * (d - 0.04)), RIM, 0));
  for (const y of [0.12, TALL - 0.03]) for (const k of [-1, 1]) parts.push(paint(box(WIDE + 0.03, 0.085, 0.05, 0, y, k * (d + 0.005)), RIM, 0), paint(box(0.05, 0.085, DEEP + 0.03, k * (w + 0.005), y, 0), RIM, 0));
  for (const s of [-1, 1]) parts.push(paint(new THREE.TorusGeometry(0.13, 0.026, 8, 20, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(s * (w + 0.05), 0.5, 0), RIM, 0));
  // Platen foran med de fem hullene.
  parts.push(paint(box(5 * HOLE + 0.06, 0.36, 0.05, 0, 0.42, d + 0.012), '#3d150c', 0));
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * HOLE;
    parts.push(paint(new THREE.CircleGeometry(0.122, 24).translate(x, 0.42, d + 0.039), DARK, 0), paint(new THREE.TorusGeometry(0.126, 0.018, 8, 26).translate(x, 0.42, d + 0.04), '#ffd873', 0));
  }
  // Gullet inni, som synes når lokket er oppe.
  parts.push(paint(new THREE.SphereGeometry(1, 20, 8, 0, 2 * Math.PI, 0, Math.PI / 2).scale(w - 0.12, 0.16, d - 0.1).translate(0, TALL - 0.02, 0), '#ffc637', 0.5));
  for (let i = 0; i < 26; i++) {
    const [a, r] = [i * 2.4, 0.9 * Math.sqrt((i + 0.5) / 26)];
    parts.push(paint(new THREE.CylinderGeometry(0.062, 0.062, 0.016, 12).rotateX(0.5 * Math.sin(i * 3)).rotateZ(0.5 * Math.cos(i * 5)).translate(Math.cos(a) * r * (w - 0.2), TALL + 0.14 * Math.sqrt(1 - r * r), Math.sin(a) * r * (d - 0.18)), i % 3 ? '#ffd65c' : '#ff9d1c', 0));
  }
  return mergeGeometries(parts);
}

// Lokket er en halv tønne. Hengslene er bak, og der er null.
function lid() {
  const r = DEEP / 2;
  const half = (radius, wide, x) => new THREE.CylinderGeometry(radius, radius, wide, 28, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.86, 1).translate(x, 0, r);
  const parts = [paint(half(r, WIDE - 0.02, 0), (x, y, z) => WOOD[Math.floor((Math.atan2(y, z - r) / Math.PI) * 7 + 7) % 3], 0.1)];
  for (const x of [-WIDE / 2 + 0.06, -0.36, 0.36, WIDE / 2 - 0.06]) parts.push(paint(half(r + 0.028, 0.11, x), RIM, 0));
  parts.push(paint(box(WIDE + 0.03, 0.08, 0.05, 0, 0.03, 2 * r + 0.012), RIM, 0));
  parts.push(paint(box(0.26, 0.24, 0.06, 0, 0.05, 2 * r + 0.03), '#ffd873', 0), paint(ball(0.05, 0, 0.05, 2 * r + 0.055), '#c8162c', 0)); // låsen, med en rød stein
  return mergeGeometries(parts);
}

let shapes = null;

export class Chest {
  // at er stedet [x, høyde, z], og turn er hvor den vender: 0 er mot sør, dit du står når du kommer. Lyset er det samme som på nuggetene, så den synes i alle verdenene.
  constructor(secret, { at: [x, y, z], turn = 0 }) {
    const { key, group } = secret;
    Object.assign(this, { secret, key, game: secret.game, time: 0, flying: [], prize: prizeOf(key), open: emptied(key) ? 99 : 0, spin: 0, joy: 0 });
    shapes ??= { body: body(), lid: lid() };
    this.root = new THREE.Group();
    this.root.position.set(x, y, z);
    this.root.rotation.y = turn;
    const material = painted([0.95, 0.86, 0.72]);
    this.lid = new THREE.Group();
    this.lid.position.set(0, TALL + 0.01, -DEEP / 2);
    this.lid.add(new THREE.Mesh(shapes.lid, material));
    this.gold = idsOf(key).map((id, i) => {
      const n = nuggetMesh();
      n.scale.setScalar(0.72);
      n.position.set((i - 2) * HOLE, 0.42, DEEP / 2 + 0.06);
      n.visible = hasNugget(id);
      this.root.add(n);
      return n;
    });
    this.had = new Set(idsOf(key).filter(hasNugget));
    this.root.add(new THREE.Mesh(shapes.body, material), this.lid);
    this.beam = pillar(GOLD, 40, 0.34);
    this.beam.frustumCulled = false;
    this.root.add(this.beam);
    // Halen etter nuggeten, og gnistene når kisten åpner seg.
    this.sparks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), TAIL * 3);
    this.sparks.frustumCulled = false;
    this.sparks.visible = false;
    this.root.updateMatrixWorld(true);
    group.add(this.root, this.sparks, grounded([{ at: [x, y, z], wide: [WIDE / 2 - 0.05, DEEP / 2 - 0.05], turn, soft: 0.45, much: 0.7 }]));
    this.mid = new THREE.Vector3(x, y + 1.3, z);
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    this.front = { x: x + s * 2, z: z + c * 2, h: y };
    // Den er like fast som den ser ut.
    const [w, d] = [(Math.abs(c) * WIDE + Math.abs(s) * DEEP) / 2 - 0.05, (Math.abs(s) * WIDE + Math.abs(c) * DEEP) / 2 - 0.05];
    secret.bane.pieces.push({ x0: x - w, x1: x + w, z0: z - d, z1: z + d, h0: y + 1.15, h1: y + 1.15, along: 'x', solid: true, thick: 1.15, moves: true }); // moves, så du ikke begynner igjen oppå den
  }

  get full() { return this.gold.every((n) => n.visible); }

  get ready() { return !this.open && this.had.size === this.gold.length; }

  get done() { return this.open > 0; }

  update(delta) {
    const { game } = this;
    this.time += delta;
    for (const [i, id] of idsOf(this.key).entries()) if (!this.had.has(id) && hasNugget(id)) { this.had.add(id); this.send(i); }
    this.fly(delta);
    if (this.open) this.show(delta);
    else if (this.full && !this.flying.length && !game.trip && game.head.distanceTo(this.mid) < OPENS + 0.4) this.unlock();
    const { uMuch } = this.beam.material.uniforms;
    const much = this.open ? 0.5 : this.full ? 2.4 + 0.5 * Math.sin(this.time * 3) : 1 + 2 * (this.pop ?? 0);
    uMuch.value += (much - uMuch.value) * Math.min(1, delta * 4);
    this.pop = Math.max(0, (this.pop ?? 0) - delta);
    // Kisten rister litt når den er full og venter på deg.
    this.root.rotation.z = this.ready && this.full ? 0.012 * Math.sin(this.time * 38) * Math.max(0, Math.sin(this.time * 2.4)) : 0;
    this.lid.rotation.x = this.open ? -1.95 * this.swing(this.open / LID) : this.ready && this.full ? -0.05 * Math.max(0, Math.sin(this.time * 2.4)) : 0;
  }

  // Lokket går litt for langt og faller tilbake på plass.
  swing(t) { return t >= 1 ? 1 : 1 - (1 - t) ** 3 * Math.cos(t * 7); }

  // Nuggeten flyr fra der du er, i en bue bort til sitt eget hull.
  send(i) {
    const { game } = this;
    const mesh = nuggetMesh();
    const from = game.head.clone().addScaledVector(game.forward, 0.7);
    const to = this.root.localToWorld(this.gold[i].position.clone());
    this.secret.group.add(mesh);
    mesh.visible = false;
    const far = from.distanceTo(to);
    this.flying.push({ i, mesh, from, to, time: -0.55, long: clamp(far / 16, ...FLIES), high: 1.2 + far * 0.13, grows: Math.min(2.2, far * 0.09) });
  }

  fly(delta) {
    let n = 0;
    for (const f of [...this.flying]) {
      f.time += delta;
      if (f.time < 0) continue;
      if (!f.mesh.visible) { f.mesh.visible = true; this.game.sound?.from('kast', f.from.toArray(), { level: 0.7, rate: 1.5, reach: 5 }); }
      const t = Math.min(1, f.time / f.long);
      this.along(f, t, f.mesh.position);
      f.mesh.rotation.set(t * 9, t * 13, 0);
      f.mesh.scale.setScalar(0.8 + f.grows * Math.sin(Math.PI * t)); // stor nok til at du ser hvor den blir av
      for (let k = 1; k <= TAIL && n < this.sparks.count; k++) {
        this.along(f, Math.max(0, t - k * 0.02), spot);
        const s = (t > k * 0.02 ? 1 : 0) * 0.16 * (1 - k / (TAIL + 1)) * f.mesh.scale.x * 0.6;
        this.sparks.setMatrixAt(n++, place.makeScale(s, s, s).setPosition(spot));
      }
      if (t < 1) continue;
      f.mesh.removeFromParent();
      f.mesh.geometry.dispose();
      f.mesh.material.dispose();
      this.flying.splice(this.flying.indexOf(f), 1);
      this.land(f.i);
    }
    this.sparkle(n);
  }

  along({ from, to, high }, t, out) {
    const e = t * t * (3 - 2 * t);
    out.lerpVectors(from, to, e);
    out.y += high * Math.sin(Math.PI * e);
  }

  // Gnistene som spruter når kisten åpner seg. n er hvor mange som alt er brukt til haler.
  sparkle(n) {
    const many = this.sparks.count;
    if (this.joy > 0) for (let i = 0; n < many; i++) {
      const t = 1.6 - this.joy;
      const [a, out, up] = [i * 2.4, 0.5 + 1.1 * ((i * 0.37) % 1), 2.6 + 2.4 * ((i * 0.61) % 1)];
      const s = 0.05 * smooth(this.joy, 0, 0.7);
      spot.set(Math.cos(a) * out * t, TALL + up * t - 2.4 * t * t, Math.sin(a) * out * t).applyMatrix4(this.root.matrixWorld);
      this.sparks.setMatrixAt(n++, place.makeScale(s, s, s).setPosition(spot));
    }
    this.sparks.visible = n > 0;
    if (!n) return;
    while (n < many) this.sparks.setMatrixAt(n++, place.makeScale(0, 0, 0));
    this.sparks.instanceMatrix.needsUpdate = true;
  }

  land(i) {
    const { game, gold, secret } = this;
    gold[i].visible = true;
    this.pop = 1;
    const at = this.root.localToWorld(spot.copy(gold[i].position)).toArray();
    game.sound?.from('metall', at, { level: 0.9, rate: 1.3, reach: 14 });
    if (this.full && !this.flying.length) { game.sound?.once('ping'); secret.filled(); }
  }

  unlock() {
    const { game } = this;
    this.open = 0.0001;
    this.spin = -3.2; // så forsiden av hatten vender mot deg når den er oppe
    this.joy = 1.6;
    game.sound?.from('port', this.mid.toArray(), { level: 0.8, rate: 1.5, reach: 6 });
    game.sound?.once('jubel');
    game.shudder?.(1, 300);
    game.world.puffs?.ring(this.mid.x, this.front.h, this.mid.z, 1.4, { many: 12, size: 0.6, seconds: 1.4, up: 0.4 });
    if (!this.prize) return;
    this.hat = model(this.prize.id);
    // Hatten er laget over hodet på en ape. Her skal den snurre rundt sin egen midte.
    this.hat.geometry.computeBoundingBox?.();
    const middle = this.hat.geometry.boundingBox.getCenter(new THREE.Vector3());
    this.hat.position.copy(middle).negate();
    this.grown = Math.min(2.1, 1.05 / Math.max(...this.hat.geometry.boundingBox.getSize(new THREE.Vector3()).toArray()));
    this.stand = new THREE.Group();
    this.stand.add(this.hat);
    this.secret.group.add(this.stand);
  }

  show(delta) {
    const { game, stand } = this;
    this.open = Math.min(99, this.open + delta);
    this.joy = Math.max(0, this.joy - delta);
    if (!stand) return;
    const t = this.open - LID * 0.5;
    this.spin += delta * 1.6;
    stand.rotation.y = this.root.rotation.y + this.spin;
    const up = smooth(t, 0, RISE);
    stand.position.set(this.mid.x, this.front.h + TALL + 1.0 * up + 0.04 * Math.sin(this.time * 2), this.mid.z);
    stand.scale.setScalar(Math.max(0.001, this.grown * up));
    if (t > RISE && !this.named) { this.named = true; this.secret.won(this.prize); }
    const goes = clamp((t - RISE - SHOWS) / HOPS, 0, 1);
    if (!goes) return;
    stand.position.lerp(spot.copy(game.head).setY(game.head.y + 0.3), goes * goes);
    stand.scale.setScalar(this.grown + (1 - this.grown) * goes);
    if (goes < 1) return;
    stand.removeFromParent();
    this.stand = null;
    this.give();
    game.sound?.once('nokkel');
    game.shudder?.(0.7, 160);
  }

  // Går du før hatten har landet, får du den likevel.
  give() { if (this.prize && this.open && !this.given) { this.given = true; fromChest(this.prize.id); } }

  dispose() { this.give(); }
}

// --- Skiltet over portalen på de vanlige banene ---

const SEEN = 16;         // så langt unna synes det

function plaque(key) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 160 });
  const pen = canvas.getContext('2d');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.47), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  mesh.renderOrder = 13;
  const took = emptied(key);
  pen.fillStyle = 'rgba(18, 12, 8, .86)';
  pen.beginPath(); pen.roundRect(6, 6, 500, 148, 40); pen.fill();
  pen.strokeStyle = took ? '#7be08a' : '#ffc247';
  pen.lineWidth = 8;
  pen.stroke();
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  if (took) {
    pen.fillStyle = '#7be08a';
    pen.font = '900 64px ui-rounded, system-ui, sans-serif';
    pen.fillText('TREASURE', 214, 84);
    pen.lineWidth = 18;
    pen.lineCap = pen.lineJoin = 'round';
    pen.beginPath(); pen.moveTo(412, 84); pen.lineTo(436, 108); pen.lineTo(474, 56); pen.stroke();
    return mesh;
  }
  for (const [i, id] of idsOf(key).entries()) {
    const x = 76 + i * 90;
    pen.beginPath(); pen.arc(x, 80, 33, 0, 7);
    pen.fillStyle = hasNugget(id) ? '#ffc02e' : '#3a2c1c';
    pen.fill();
    pen.lineWidth = 6;
    pen.strokeStyle = hasNugget(id) ? '#fff0b8' : '#8a6a34';
    pen.stroke();
  }
  return mesh;
}

// Et skilt over hver portal til en bonusverden på denne banen.
export class Plaques {
  constructor(quest) {
    this.quest = quest;
    const { bane } = quest;
    this.list = isSecret(bane.key) ? [] : bane.things.filter((t) => t.type === 'portal' && isBonus(t.to)).map((t) => {
      const [x, z] = [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL];
      const mesh = plaque(t.to);
      mesh.position.set(x, (bane.topAt ?? bane.groundAt).call(bane, x, z) + (bane.roofAt?.(t.x, t.y) ? 2.32 : 2.85), z);
      quest.group.add(mesh);
      return mesh;
    });
  }

  update() {
    const { head } = this.quest.game;
    for (const m of this.list) {
      m.visible = Math.hypot(head.x - m.position.x, head.z - m.position.z) < SEEN && Math.abs(head.y - m.position.y) < 6;
      if (m.visible) m.rotation.y = Math.atan2(head.x - m.position.x, head.z - m.position.z);
    }
  }
}
