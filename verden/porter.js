// De låste portene i leiren på øya, og nøklene til dem. Hver nøkkel åpner begge portene i den samme muren, så du kan velge vei gjennom.
import * as THREE from 'three';
import * as look from './flater.js';
import { spike } from './leir.js';
import { Pile } from './ruinlys.js';

const NEAR = 1.9;               // så nær porten må du være før nøkkelen går i låsen
const [IN, TURNS, SWINGS] = [0.3, 0.85, 1.1]; // sekunder til nøkkelen er inne i låsen, til den er vridd om, og så lenge porten går opp
const WIDE_OPEN = 1.75;         // radianer
const OUTER = 0.26;             // så langt fra låsen begynner nøkkelen, i meter
const [SEEN, CLOSE] = [34, 15]; // lenger unna tegnes de ikke, og låsene bare når du er nær
const [LOCKED, DARK, ALARM] = [[0.5, 0.13, 0.06], [0, 0, 0], [1.3, 0.1, 0.05]]; // lampa på stolpen. Den slukner når porten er åpen

// En stor nøkkel i slitt messing. material er det den er laget av.
export function bigKey(material) {
  const parts = [
    new THREE.TorusGeometry(0.075, 0.021, 10, 26).translate(0, 0.17, 0),
    new THREE.CylinderGeometry(0.019, 0.019, 0.3, 12).translate(0, -0.05, 0),
    new THREE.CylinderGeometry(0.031, 0.031, 0.03, 14).translate(0, 0.08, 0),
    new THREE.BoxGeometry(0.085, 0.034, 0.022).translate(0.05, -0.18, 0),
    new THREE.BoxGeometry(0.06, 0.03, 0.022).translate(0.038, -0.125, 0),
  ];
  return new THREE.Mesh(look.join(parts), material);
}

// Én mur med to porter. line er { z, gaps, high }.
export class Gates {
  constructor(game, group, iron, ground, line) {
    Object.assign(this, { game, z: line.z, open: false, time: 0, free: false, pulse: 0, leaves: [], keys: [], moving: new THREE.Group() });
    this.group = new THREE.Group();
    group.add(this.group);
    const brass = look.prop('#b58a3a', { light: [0.8, 0.74, 0.6], shine: 0.7 });
    const [lamps, bulbs, locks, holes] = [[], [], [], []];
    this.walls = line.gaps.map(([a, b]) => {
      const y = Math.min(ground(a, line.z), ground(b, line.z), ground((a + b) / 2, line.z));
      for (const s of [1, -1]) this.leaves.push(this.leaf(iron, s, s > 0 ? a : b, y, (b - a) / 2, line.high));
      const middle = (a + b) / 2;
      // Låsen henger midt på, på den siden du kommer fra.
      const lock = [middle, y + 0.95, line.z + 0.12];
      locks.push(new THREE.BoxGeometry(0.22, 0.24, 0.09).translate(...lock), new THREE.TorusGeometry(0.075, 0.018, 8, 18, Math.PI).translate(lock[0], lock[1] + 0.12, lock[2]));
      holes.push(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 14).rotateX(Math.PI / 2).translate(lock[0], lock[1] + 0.02, lock[2] + 0.046), new THREE.BoxGeometry(0.026, 0.075, 0.01).translate(lock[0], lock[1] - 0.03, lock[2] + 0.046));
      const key = bigKey(brass);
      key.rotation.x = Math.PI / 2; // ringen er mot deg, og skjegget går inn i låsen
      key.position.set(lock[0], lock[1], lock[2]);
      key.visible = false;
      this.keys.push(key);
      this.group.add(key);
      const bulb = [a - 0.1, y + line.high + 0.32, line.z];
      bulbs.push(new THREE.SphereGeometry(0.075, 12, 8).translate(...bulb));
      lamps.push({ place: [...bulb, 0], size: [1.9, 1.9], tint: [...LOCKED, 0] });
      return Object.assign([a, line.z, b, line.z, y + line.high], { gate: this, sealed: true });
    });
    this.bulbs = new THREE.Mesh(look.join(bulbs), new THREE.MeshBasicMaterial({ fog: false }));
    this.locks = new THREE.Mesh(look.join(locks), brass);
    this.holes = new THREE.Mesh(look.join(holes), new THREE.MeshBasicMaterial({ color: '#070504' }));
    this.locks.add(this.holes);
    this.group.add(this.bulbs, this.locks);
    // Portene er i ett når de står stille, stengt eller åpne. Hver del for seg tegnes bare mens de går opp.
    this.still = [0, 1].map((t) => { this.swing(t); const all = new Pile(); all.swallow(this.moving); const mesh = all.mesh(iron); this.group.add(mesh); return mesh; });
    this.group.add(this.moving);
    this.swing(0);
    this.show(0);
    this.glow = look.billboards(lamps, look.halo());
    this.glow.renderOrder = 5;
    this.group.add(this.glow);
    this.goals = line.gaps.map(([a, b]) => new THREE.Vector3((a + b) / 2, ground((a + b) / 2, line.z) + 0.95, line.z + 1));
    this.paint(LOCKED);
  }

  // En halv port av bølgeblikk på en ramme av rør. s er veien den strekker seg fra hengslene.
  leaf(iron, s, x, y, wide, high) {
    const pile = new Pile();
    const [rust, dull] = [[1.5, 1.0, 0.7], [1.75, 1.7, 1.6]];
    const w = wide - 0.03;
    const many = Math.round(w / 0.16);
    for (let i = 0; i < many; i++) pile.box([s * (i + 0.5) * (w / many), high / 2, i % 2 ? 0.012 : -0.012], [w / many + 0.004, high - 0.12, 0.03], { tint: dull.map((c) => c * (i % 2 ? 1 : 0.78)), scale: 0.5 });
    for (const h of [0.1, high * 0.52, high - 0.06]) for (const d of [-0.05, 0.05]) pile.rod([0, h, d], [s * w, h, d], 0.028, rust, 6);
    for (let i = 0; i < many; i += 2) { const x = s * (i + 0.5) * (w / many); spike(pile, [x, high - 0.08, 0], [x, high + 0.3, 0], 0.034, rust); } // pigger på toppen
    for (const d of [-0.05, 0.05]) { pile.rod([s * 0.04, 0.02, d], [s * 0.04, high, d], 0.034, rust, 6); pile.rod([s * (w - 0.03), 0.02, d], [s * (w - 0.03), high, d], 0.03, rust, 6); pile.rod([s * 0.06, 0.14, d], [s * (w - 0.05), high * 0.5, d], 0.02, rust, 5); }
    const hinge = new THREE.Group();
    hinge.position.set(x, y, this.z);
    hinge.add(pile.mesh(iron));
    this.moving.add(hinge);
    return { hinge, s };
  }

  // t er 0 når portene er stengt og 1 når de er åpne.
  swing(t) { for (const { hinge, s } of this.leaves) hinge.rotation.y = s * WIDE_OPEN * t; this.moving.updateMatrixWorld(true); }

  show(t) { this.still[0].visible = t <= 0; this.still[1].visible = t >= 1; this.moving.visible = t > 0 && t < 1; }

  paint(rgb) {
    const { tint } = this.glow.geometry.attributes;
    for (let i = 0; i < tint.count; i++) tint.setXYZW(i, ...rgb, 0);
    this.bulbs.material.color.setRGB(...rgb.map((c) => Math.min(1, c * 1.6 + 0.05)));
    tint.needsUpdate = true;
  }

  // Står du foran en av portene?
  near(head) { return this.goals.some((g) => Math.abs(head.x - g.x) < NEAR && Math.abs(head.z - this.z) < NEAR); }

  // key er sant når det er du som låser opp. Når alarmen går, slår alle opp av seg selv.
  unlock(key = true) {
    if (this.open) return;
    this.open = true;
    this.time = key ? 0 : TURNS;
    const { head, sound } = this.game;
    const [at] = [...this.goals].sort((a, b) => Math.abs(a.x - head.x) - Math.abs(b.x - head.x));
    if (!key) return;
    for (const k of this.keys) k.visible = true;
    sound.from('kjetting', [at.x, at.y, this.z], { level: 1, rate: 1.3, reach: 4 });
  }

  // Svarer ja akkurat når det går an å gå gjennom. alarm er sant når alle lampene skal blinke rødt.
  update(delta, alarm) {
    const far = Math.abs(this.game.head.z - this.z);
    this.group.visible = far < SEEN;
    this.locks.visible = far < CLOSE && !(this.open && this.time >= TURNS);
    // Litt over ett blink i sekundet.
    this.pulse = alarm ? this.pulse + delta : 0;
    const state = alarm ? 1 + Math.floor(this.pulse * 2.4) % 2 : this.open ? 3 : 0;
    if (state !== this.shown) { this.shown = state; this.paint([LOCKED, ALARM, ALARM.map((c) => c * 0.12), DARK][state]); }
    if (!this.open || this.time > TURNS + SWINGS) return false;
    const before = this.time;
    this.time += delta;
    for (const key of this.keys) {
      key.position.z = this.z + 0.12 + 0.2 + OUTER * (1 - THREE.MathUtils.smoothstep(this.time, 0, IN));
      key.rotation.y = THREE.MathUtils.smoothstep(this.time, IN, TURNS - 0.1) * Math.PI / 2;
      key.visible = key.visible && this.time < TURNS;
    }
    if (before <= TURNS && this.time > TURNS) for (const g of this.goals) this.game.sound.from('porttung', [g.x, g.y, this.z], { level: 0.9, rate: 1.5, reach: 5 });
    const t = THREE.MathUtils.smoothstep(this.time, TURNS, TURNS + SWINGS);
    this.swing(t);
    this.show(t);
    if (this.free || t < 0.35) return false;
    this.free = true;
    return true;
  }
}
