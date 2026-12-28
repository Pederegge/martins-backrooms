// En vakt som løper langs en vei i gangene med Kiki over skulderen. Han legger seg inn i svingene, og kroppen går opp og ned med stegene.
// Han går aldri i vannet med henne: over bassenget hopper han fra flåte til flåte, og de synker når han har vært der.
import * as THREE from 'three';
import * as look from './flater.js';
import { CELL } from './bane.js';
import { Taken } from './bortfort.js';
import { gap } from './smaatt.js';
import { SURFACE } from './vann.js';

const [STRIDE, LEANS] = [1.25, 0.16]; // meter per steg, og så mye han legger seg inn i svingen
const QUICK = 4.6;            // meter i sekundet når han gynger som mest
const [APART, EDGE] = [2.3, 0.7]; // meter mellom flåtene, og fra kanten til den første
const [FLOATS, THICK] = [0.1, 0.14]; // så høyt over vannet er toppen av dem, og så tykke er de
const [HOP, LANDS] = [0.42, 0.3]; // så høyt hopper han, og så stor del av veien mellom to flåter han løper på dem
const SINKS = 1.6;            // sekunder en flåte bruker på å gå under etter at han har hoppet av
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Flåtene over alt vannet på en vei. at(s) er høyden på føttene hans s meter ute på veien, eller null der det er tørt.
class Rafts {
  constructor(runner) {
    const { quest: { bane } } = runner;
    this.runner = runner;
    this.group = new THREE.Group();
    runner.quest.group.add(this.group);
    this.legs = []; // hvert vann: stedene han setter foten, fra kant til kant
    this.list = [];
    const wet = (s) => { const p = runner.on(s); return bane.waterAt(Math.floor(p.x / CELL), Math.floor(p.z / CELL)) > 0; };
    let from = null;
    for (let s = 0; s <= runner.end + 0.1; s += 0.1) {
      if (wet(s) === (from !== null)) continue;
      if (from === null) from = s; else { this.span(from, s); from = null; }
    }
  }

  span(from, to) {
    const [a, b] = [from + EDGE, to - EDGE];
    const n = Math.max(1, Math.round((b - a) / APART) + 1);
    const stops = Array.from({ length: n }, (_, i) => (n > 1 ? a + ((b - a) * i) / (n - 1) : (a + b) / 2));
    this.legs.push([from - 0.4, ...stops, to + 0.4]);
    this.shape ??= look.soften(new THREE.BoxGeometry(1.15, THICK, 0.95, 3, 1, 3));
    this.stuff ??= look.prop('#b0392c', { light: [0.45, 0.6, 0.6], shine: 0.4 });
    for (const [i, s] of stops.entries()) {
      const mesh = new THREE.Mesh(this.shape, this.stuff);
      const [p, on] = [this.runner.on(s), this.runner.on(s + 0.3)];
      mesh.position.copy(p);
      mesh.rotation.set(0, Math.atan2(on.x - p.x, on.z - p.z) + 0.2 * Math.sin(i * 5), 0, 'YXZ');
      this.group.add(mesh);
      this.list.push({ s, mesh, left: 0, time: i * 1.7 });
    }
  }

  at(s) {
    const leg = this.legs.find((l) => s > l[0] && s < l.at(-1));
    if (!leg) return null;
    const i = leg.findIndex((stop) => stop > s);
    const [a, b] = [leg[i - 1], leg[i]];
    const high = (n) => (n === 0 || n === leg.length - 1 ? 0 : SURFACE + FLOATS);
    const t = THREE.MathUtils.clamp(((s - a) / (b - a) - LANDS / 2) / (1 - LANDS), 0, 1);
    return high(i - 1) + (high(i) - high(i - 1)) * t + HOP * Math.sin(Math.PI * t);
  }

  update(delta, s) {
    const { game } = this.runner;
    for (const r of this.list) {
      if (!r.mesh.visible) continue;
      r.time += delta;
      if (!r.hit && s > r.s - 0.25) { r.hit = true; game.water?.spray.burst(r.mesh.position.x, SURFACE, r.mesh.position.z, 0.35); this.runner.noise('plaskstor', r.mesh.position, { level: 0.7, rate: 1.4, reach: 6 }); }
      if (s > r.s + 0.6) r.left += delta;
      const dip = r.hit ? 0.07 * Math.exp(-3 * r.left) : 0; // tyngden hans
      const gone = THREE.MathUtils.smoothstep(r.left, 0.15, SINKS);
      r.mesh.position.y = SURFACE + FLOATS - THICK / 2 + 0.015 * Math.sin(r.time * 1.8) - dip - 1.3 * gone;
      r.mesh.rotation.x = 0.04 * Math.sin(r.time * 1.3) + 0.7 * gone;
      r.mesh.visible = gone < 1;
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.shape?.dispose();
    this.stuff?.dispose();
  }
}

export class Runner extends Taken {
  // path er punktene på veien, og last er nummeret på det siste han løper til.
  lay(path, last = path.length - 1) {
    const marks = [0];
    for (let i = 1; i < path.length; i++) marks.push(marks[i - 1] + gap(path[i], path[i - 1]));
    this.rafts?.dispose();
    Object.assign(this, { path, marks, last, way: undefined });
    this.rafts = new Rafts(this);
  }

  get end() { return this.marks[this.last]; }

  // Punktet s meter ut på veien.
  on(s) {
    const { path, marks } = this;
    let [i, high] = [1, marks.length - 1];
    while (i < high) { const mid = (i + high) >> 1; if (marks[mid] < s) i = mid + 1; else high = mid; }
    const t = Math.min(1, Math.max(0, (s - marks[i - 1]) / (marks[i] - marks[i - 1] || 1)));
    return V(0, 0, 0).lerpVectors(path[i - 1], path[i], t);
  }

  // Der han er nå. Kroppen følger veien, og hun henger bak ham.
  place(delta) {
    const { quest: { bane } } = this;
    const [p, on] = [this.on(this.s), this.on(this.s + 0.7)];
    const way = Math.atan2(on.x - p.x, on.z - p.z);
    const was = this.way ?? way;
    if (gap(p, on) > 0.05) this.way = was + Math.atan2(Math.sin(way - was), Math.cos(way - was)) * Math.min(1, delta * 10);
    this.way ??= way;
    // Han legger seg inn i svingen og framover i farten, og kroppen går opp og ned i takt med stegene.
    const turns = delta ? (this.way - was) / delta : 0;
    this.lean = (this.lean ?? 0) + (THREE.MathUtils.clamp(-turns * 0.05 * this.speed / QUICK, -LEANS, LEANS) - (this.lean ?? 0)) * Math.min(1, delta * 6);
    this.stride = (this.stride ?? 0) + (delta * this.speed) / STRIDE;
    this.rafts.update(delta, this.s);
    this.gate = p.setY(bane.groundAt(p.x, p.z) + (this.rafts.at(this.s) ?? 0));
    this.out = { x: -Math.sin(this.way), z: -Math.cos(this.way) };
    this.far = 0;
    if (this.speed > 0.5) this.guard.play('Bær', { speed: Math.max(0.6, this.speed / 2.6) }); else this.guard.play('Stå');
  }

  get runs() { return false; }

  // Hvordan kroppen hans gynger. Hun ligger på skulderen hans og følger med, se carry() i bortfort.js.
  sway() {
    if (!this.runs) return;
    const { guard: { root }, stride, lean, speed } = this;
    const much = Math.min(1, speed / QUICK);
    root.position.y += 0.05 * much * Math.abs(Math.sin(Math.PI * stride));
    root.rotation.set(0.12 * much, root.rotation.y, lean, 'YXZ');
  }

  dispose() { this.rafts?.dispose(); super.dispose(); }
}
