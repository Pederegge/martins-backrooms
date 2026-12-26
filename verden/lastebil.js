// Lastebilen som kjører Pip inn i leiren mens du ligger i buskene på stranden. Du hører den før du ser den, og får tid til å gjemme deg.
// Den venter med å kjøre til du er gjemt, men aldri lenge, så ingen blir stående fast. Etterpå er porten stengt igjen, og du må finne en nøkkel.
import * as THREE from 'three';
import * as look from './flater.js';
import { evenLight } from './helt.js';
import { Pile } from './ruinlys.js';

const ROAD = [[14.6, 45.6], [20, 47], [27, 47.6], [33, 47.3], [39, 45.8], [43, 43.6], [44, 40.5], [44, 34.5]]; // fra venstre, forbi busken og gjennom den høyre porten
const GATE = 1;                      // hvilken av de to portene i piggtråden den kjører gjennom
const [SLOW, FAST] = [2.3, 3.4];     // meter i sekundet når den er rett ved deg, og ellers
const EAGER = 46.5; // går du mot porten med en gang, venter den ikke, z i meter
const [WARN, ASK, AGAIN, GOES] = [0.9, 3, 10, 17]; // sekunder: når du hører den, når du får vite at du kan gjemme deg, når du får vite det igjen, og når den kjører uansett
const READY = 1;                     // så lenge du må ligge gjemt før den kommer
const [BLOCKS, PATIENT] = [2.9, 5];  // står du i veien, stopper den så langt foran deg, og så lenge venter den
const BED = 0.86;                    // høyden på lasteplanet
const PEN = { z: -1.0, wide: 0.78, long: 0.86, high: 1.3 }; // buret: midten, halve bredden og lengden, og høyden
const WHEELS = [[-1.55, 0.44], [1.5, 0.44]];
const LANTERN = evenLight([0.35, 0.24, 0.14], [0.8, 0.55, 0.3]); // lykten henger over ham
const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;

// En myk lysflekk.
export function glowMap(inner = '#fff', outer = 'rgba(255,190,110,0)') {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const pen = c.getContext('2d');
  const g = pen.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  pen.fillStyle = g;
  pen.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

class Truck {
  constructor(group, iron, ground) {
    this.ground = ground;
    this.root = new THREE.Group();
    const [paint, dark, rust, glass] = [[1.7, 2.0, 1.3], [0.5, 0.5, 0.5], [2.2, 1.5, 1], [0.12, 0.17, 0.22]];
    const p = new Pile();
    // Rammen, førerhuset og panseret.
    p.box([0, 0.62, -0.1], [0.9, 0.2, 5.2], { tint: dark });
    p.box([0, 1.5, 1.05], [1.9, 1.5, 1.1], { tint: paint });
    p.box([0, 2.3, 1.02], [1.98, 0.1, 1.26], { tint: paint.map((c) => c * 0.8) });
    p.box([0, 1.1, 2.1], [1.6, 0.72, 1.1], { tint: paint });
    p.box([0, 1.02, 2.67], [1.2, 0.5, 0.05], { tint: dark });
    for (let i = -2; i <= 2; i++) p.box([i * 0.22, 1.02, 2.71], [0.05, 0.48, 0.04], { tint: rust });
    p.box([0, 0.58, 2.8], [2, 0.2, 0.14], { tint: dark });
    p.box([0, 1.82, 1.61], [1.62, 0.56, 0.04], { tint: glass });
    for (const s of [-1, 1]) {
      p.box([s * 0.96, 1.84, 1.08], [0.04, 0.5, 0.74], { tint: glass });
      p.box([s * 0.94, 0.96, 1.5], [0.4, 0.1, 1], { tint: paint.map((c) => c * 0.7) });
      p.box([s * 0.98, 0.88, -1.05], [0.06, 0.16, 3.1], { tint: paint.map((c) => c * 0.85) });
      p.rod([s * 0.62, 1.12, 2.62], [s * 0.62, 1.12, 2.74], 0.15, [1.6, 1.5, 1.2], 14);
    }
    // Lasteplanet, og buret oppå.
    p.box([0, BED - 0.06, -1.05], [2, 0.12, 3.2], { tint: [1.5, 1.15, 0.8] });
    const { z, wide, long, high } = PEN;
    const corner = [[-wide, z - long], [wide, z - long], [wide, z + long], [-wide, z + long]];
    corner.forEach((a, i) => {
      const b = corner[(i + 1) % 4];
      const at = (t, h) => [a[0] + (b[0] - a[0]) * t, BED + h, a[1] + (b[1] - a[1]) * t];
      for (let k = 0; k < 7; k++) p.rod(at(k / 7, 0), at(k / 7, high), k ? 0.017 : 0.036, rust, 6);
      for (const h of [0.04, high]) p.rod(at(0, h), at(1, h), 0.03, rust, 6);
    });
    for (let i = 1; i < 6; i++) p.rod([-wide + (i * wide) / 3, BED + high, z - long], [-wide + (i * wide) / 3, BED + high, z + long], 0.017, rust, 6);
    this.root.add(p.mesh(iron));
    this.axles = WHEELS.map(([along, r]) => {
      const w = new Pile();
      for (const s of [-1, 1]) {
        w.tube([s * 0.72, 0, 0], [s * 1.02, 0, 0], r, dark, 22);
        for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * Math.PI; w.box([s * 1.03, 0.2 * Math.sin(a), 0.2 * Math.cos(a)], [0.05, 0.07, 0.07], { tint: rust }); }
        w.rod([s * 1.0, 0, 0], [s * 1.06, 0, 0], 0.12, rust, 10);
      }
      const axle = w.mesh(iron);
      axle.position.set(0, r, along);
      this.root.add(axle);
      return axle;
    });
    // Lyktene, lyset de kaster foran seg, og lykten i buret.
    this.maps = [glowMap(), glowMap('rgba(255,225,170,0.55)', 'rgba(255,200,130,0)')];
    const lamp = (at, size, colour) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.maps[0], color: colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      s.position.set(...at);
      s.scale.setScalar(size);
      this.root.add(s);
      return s;
    };
    this.lights = [lamp([-0.62, 1.12, 2.85], 1.5, '#ffe2b0'), lamp([0.62, 1.12, 2.85], 1.5, '#ffe2b0'), lamp([0, BED + high - 0.14, z], 1.5, '#ffa850')];
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(5, 9).rotateX(-Math.PI / 2).translate(0, 0.1, 7), new THREE.MeshBasicMaterial({ map: this.maps[1], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.root.add(this.pool);
    group.add(this.root);
    this.root.rotation.order = 'YXZ';
  }

  place(x, z, heading, rolled) {
    const { root, ground } = this;
    const [s, c] = [Math.sin(heading), Math.cos(heading)];
    const [front, back] = [ground(x + 1.5 * s, z + 1.5 * c), ground(x - 1.5 * s, z - 1.5 * c)];
    root.position.set(x, (front + back) / 2 + 0.012 * Math.sin(rolled * 5), z);
    root.rotation.set(Math.atan2(back - front, 3), heading, 0.012 * Math.sin(rolled * 3.1));
    for (const [i, a] of this.axles.entries()) a.rotation.x = rolled / WHEELS[i][1];
    root.updateMatrixWorld(true);
  }

  spot(x, y, z) { return this.root.localToWorld(V(x, y, z)); }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => { o.geometry?.dispose(); if (o.isSprite || o === this.pool) o.material.dispose(); });
    for (const m of this.maps) m.dispose();
  }
}

export class Arrival {
  // Banen er i ro mens dette varer. done kalles når bilen er inne i leiren.
  constructor(island, done) {
    const { game } = island;
    Object.assign(this, { island, game, done, time: 0, along: 0, rolled: 0, kept: 0, stuck: 0, speed: 0, over: false, said: new Set() });
    this.road = new THREE.CatmullRomCurve3(ROAD.map(([x, z]) => V(x, 0, z)), false, 'centripetal');
    this.long = this.road.getLength();
    this.truck = new Truck(island.group, island.world.mats.iron, (x, z) => island.bane.earth(x, z));
    this.truck.root.visible = false;
    game.sound.prepare('motorhost', 'kjetting', 'sjimp-klynk2', 'sjimp-skrik', 'husk-strand3', 'husk-strand4');
    [this.x, , this.z] = this.road.getPointAt(0).toArray();
    this.motor = game.sound.hold('motor', [this.x - 14, 1, this.z], { reach: 7 });
    this.far = 14; // hvor langt bak det første stedet den høres, mens den kommer nærmere
  }

  once(name, when) { if (!when || this.said.has(name)) return false; this.said.add(name); return true; }

  think(name, text, seconds) {
    const { head, forward: f, sound } = this.game;
    sound.from(`husk-${name}`, [head.x + 0.3 * f.x, head.y, head.z + 0.3 * f.z], { level: 1.5, reach: 4 });
    this.game.say(text, seconds);
  }

  update(delta) {
    const { game, island, truck } = this;
    if (this.over || game.light) return;
    this.time += delta;
    const { time } = this;
    const { head } = game;
    for (const g of island.guards) g.root.visible = g.fan.mesh.visible = false;
    if (this.once('hører', time > WARN)) this.think('strand3', '“Someone is coming!”', 2);
    if (this.once('gjem', time > ASK && !island.owned)) game.say('Hide in the bush!', 4);
    if (this.once('igjen', time > AGAIN && !island.covered)) game.say(!island.owned ? 'Hide in the bush!' : game.inVR ? 'Duck down!' : 'Hold C to hide!', 4);
    this.kept = island.covered ? this.kept + delta : 0;
    if (!this.going) {
      this.far = Math.max(5, this.far - delta * 0.9);
      this.motor.set({ level: 0.5 + 0.5 * smooth(time, 0, 5), rate: 0.8, at: [this.x - this.far, 1, this.z] });
      if (time > ASK && (this.kept > READY || time > GOES || head.z < EAGER)) { this.going = true; truck.root.visible = true; game.cold = true; }
      return;
    }
    this.drive(delta, head);
    this.carry(delta, head);
    if (this.along > 0.9 || head.z < 41.5 || this.stuck > PATIENT) this.finish();
  }

  drive(delta, head) {
    const { game, island, truck, road } = this;
    const at = road.getPointAt(this.along);
    const way = road.getTangentAt(this.along);
    const [dx, dz] = [head.x - at.x, head.z - at.z];
    const ahead = dx * way.x + dz * way.z;
    const blocked = ahead > 0 && ahead < 2.7 + BLOCKS && Math.abs(dx * way.z - dz * way.x) < 1.6;
    if (blocked && this.once('tut', true)) game.sound.from('horn', [at.x, 1.4, at.z], { level: 0.8, rate: 1.5, reach: 6 });
    this.stuck = blocked ? this.stuck + delta : 0;
    const want = blocked ? 0 : SLOW + (FAST - SLOW) * smooth(Math.hypot(dx, dz), 5, 11);
    this.speed += clamp(want - this.speed, -6 * delta, 2.5 * delta);
    this.along = Math.min(1, this.along + (this.speed * delta) / this.long);
    this.rolled += this.speed * delta;
    truck.place(at.x, at.z, Math.atan2(way.x, way.z), this.rolled);
    const fade = smooth(this.along, 0, 0.05);
    for (const [i, l] of truck.lights.entries()) l.material.opacity = fade * (i < 2 ? 0.9 + 0.1 * Math.sin(this.time * 23) : 1);
    truck.pool.material.opacity = 0.5 * fade;
    this.motor.set({ level: 1, rate: 0.75 + 0.12 * this.speed, at: [at.x, 1, at.z] });
    if (this.once('host', Math.hypot(dx, dz) < 7)) game.sound.from('motorhost', [at.x, 1, at.z], { level: 0.7, reach: 5 });
    // Porten går opp for bilen, og igjen etter den.
    const [gate] = island.gates;
    const near = smooth(this.along, 0.6, 0.72);
    if (near > 0) {
      if (this.once('port', true)) game.sound.from('porttung', [44, 1.2, gate.z], { level: 0.8, reach: 7 });
      gate.still[0].visible = false;
      gate.moving.visible = true;
      for (const { hinge, s } of gate.leaves.slice(GATE * 2, GATE * 2 + 2)) hinge.rotation.y = -s * 1.65 * near;
    }
  }

  // Pip sitter i buret, holder i stengene og ser seg om etter hjelp. Uten brillene ser han deg ikke.
  carry(delta, head) {
    const { truck, game, island: { friends } } = this;
    const [mate] = friends?.mates ?? [];
    if (!mate) return;
    if (!this.pip) { this.pip = mate; this.island.blind(mate); mate.leave(); this.dim = mate.chimp.figure.light; Object.assign(mate.chimp.figure, { light: LANTERN, samples: null }); }
    const { chimp } = mate;
    const side = truck.root.worldToLocal(V(head.x, 0, head.z)).x > 0 ? 1 : -1;
    const at = truck.spot(0.3 * side, BED + 0.07, PEN.z); // ved gitteret på din side
    const beside = V(head.x - at.x, 0, head.z - at.z);
    const far = beside.length();
    // Han vender seg mot siden du er på når bilen er nær.
    const face = far < 9 ? Math.atan2(beside.x, beside.z) + 0.25 * Math.sin(this.time * 1.7) : truck.root.rotation.y + Math.PI;
    chimp.heading += clamp(Math.atan2(Math.sin(face - chimp.heading), Math.cos(face - chimp.heading)), -3 * delta, 3 * delta);
    Object.assign(chimp, { x: at.x, z: at.z, ground: at.y });
    chimp.root.visible = true;
    const hold = (s) => mate.at(s * 0.22, 0.72 + 0.03 * Math.sin(this.time * 6 + s), 0.55);
    const turn = 0.5 * Math.sin(this.time * 1.4);
    chimp.update(delta, head, { nod: V(0, turn, 0), mood: 'scared', hands: { L: hold(1), R: hold(-1) } });
    if (this.once('roper', far < 9)) { game.sound.from('sjimp-klynk2', [at.x, at.y + 0.5, at.z], { level: 1.5, reach: 5 }); }
    if (this.once('ser', far < 6.5)) this.think('strand4', '“PIP!”', 1.8);
    if (this.once('ropte', this.along > 0.66)) { game.sound.from('sjimp-skrik', [at.x, at.y + 0.5, at.z], { level: 1.1, reach: 6 }); }
  }

  finish() {
    if (this.over) return;
    this.dispose();
    this.done();
  }

  dispose() {
    if (this.over) return;
    this.over = true;
    this.motor.stop();
    this.truck.dispose();
    const { island, pip } = this;
    const [gate] = island.gates;
    gate.swing(0);
    gate.show(gate.open ? 1 : 0);
    for (const g of island.guards) g.root.visible = g.fan.mesh.visible = true;
    if (!pip) return;
    Object.assign(pip.chimp.figure, { light: this.dim, samples: null });
    Object.assign(pip.chimp, { x: island.cage.x, z: island.cage.z, ground: island.bane.earth(island.cage.x, island.cage.z) });
  }
}
