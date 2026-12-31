// Arbeidslykter på lave stolper langs veien du skal i ruinbyen. Radene settes opp mens kartet over veiene blir ferdig, og de står der hele tiden.
// Bare raden til det du skal til nå er tent. Et lysere drag løper rolig langs den, den veien du skal gå.
import * as THREE from 'three';
import { billboards } from './flater.js';
import { sparks } from './hjelp.js';
import { Pile, many } from './ruinlys.js';

const MOST = 72;        // lykter i alt
const APART = 6;        // meter mellom dem langs veien
const ASIDE = [1.15, 0.8]; // så langt ut til siden for veien står de, helst det første
const SHARE = 2.6;      // står det alt en lykt så nær, brukes den i begge radene
const FREE = 2.5;       // helt framme ved det du leter etter står det ingen
const HIGH = 0.62;      // meter opp til pæra
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const TINT = [1.5, 0.92, 0.4];
const [PACE, WAVE] = [0.38, 17]; // drag i sekundet, og meter mellom dem

// Stolpen, foten og buret rundt pæra.
function post() {
  const p = new Pile();
  p.rod([0, -0.25, 0], [0.03, HIGH - 0.09, 0], 0.022, [0.6, 0.5, 0.42], 4);
  p.box([0.03, HIGH - 0.08, 0], [0.12, 0.03, 0.12], { tint: [0.7, 0.55, 0.42] });
  p.box([0.03, HIGH + 0.12, 0], [0.15, 0.035, 0.15], { tint: [0.7, 0.55, 0.42] });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.rod([0.03 + x * 0.05, HIGH - 0.07, z * 0.05], [0.03 + x * 0.05, HIGH + 0.11, z * 0.05], 0.007, [0.5, 0.42, 0.36], 3);
  return p.mesh(null).geometry;
}

export class LampRow {
  // goals er stedene du skal til, i rekkefølge, hvert med stedene du kan komme fra: [mål, fra, fra ...].
  constructor(group, map, material, goals) {
    Object.assign(this, { map, goals, lamps: [], row: 0, time: 0, lit: goals.map(() => 0) });
    const none = Array.from({ length: MOST }, () => ({ at: [0, -50, 0], size: 1, turn: new THREE.Quaternion() }));
    this.posts = many(post(), none, material);
    this.posts.frustumCulled = false;
    this.glow = billboards(none.map(() => ({ place: [0, -50, 0, 0], size: [0.75, 0.75], tint: [...TINT, 0] })), sparks());
    this.glow.renderOrder = 5;
    group.add(this.posts, this.glow);
  }

  // Én rad i hvert bilde, så det ikke hakker.
  lay() {
    const { map } = this;
    const g = this.row++;
    const [goal, ...starts] = this.goals[g];
    const field = map.to(goal.x, goal.z);
    const { wide, open } = map;
    const seen = new Set();
    for (const start of starts) {
      let c = map.cell(start.x, start.z);
      let way = null;
      const path = [];
      while (c >= 0 && field.far[c] > 0 && !seen.has(c)) {
        seen.add(c);
        path.push(c);
        // Rett fram så lenge det går, så raden ikke går i trapp.
        const next = [way, ...SIDES.keys()].find((k) => k !== null && open[c] & (1 << k) && field.far[c + SIDES[k][0] + SIDES[k][1] * wide] === field.far[c] - 1);
        if (next === undefined) break;
        way = next;
        c += SIDES[way][0] + SIDES[way][1] * wide;
      }
      const at = (i) => ({ x: (path[i] % wide) + 0.5, z: Math.floor(path[i] / wide) + 0.5 });
      for (let i = 3; i < path.length; i++) {
        const far = field.far[path[i]];
        if (far % APART || far < FREE) continue;
        const [a, b] = [at(Math.max(0, i - 3)), at(Math.min(path.length - 1, i + 3))];
        this.put(at(i), Math.atan2(b.x - a.x, b.z - a.z), g, far);
      }
    }
    if (this.ready) this.place();
  }

  get ready() { return this.row >= this.goals.length; }

  put(p, way, goal, far) {
    const near = this.lamps.find((l) => Math.hypot(l.x - p.x, l.z - p.z) < SHARE);
    if (near) { near.far[goal] ??= far; return; }
    if (this.lamps.length >= MOST) return;
    const { map } = this;
    const mid = map.stand(p.x, p.z);
    for (const out of ASIDE) for (const s of [1, -1]) {
      const [x, z] = [p.x + s * out * Math.cos(way), p.z - s * out * Math.sin(way)];
      const y = map.stand(x, z);
      if (y === null || mid === null || Math.abs(y - mid) > 0.4) continue;
      const far_ = [];
      far_[goal] = far;
      this.lamps.push({ x, y, z, way, far: far_ });
      return;
    }
  }

  place() {
    const { place, turn } = this.posts.geometry.attributes;
    const q = new THREE.Quaternion();
    this.lamps.forEach((l, i) => {
      place.setXYZW(i, l.x, l.y, l.z, 1);
      q.setFromEuler(new THREE.Euler(0.09 * Math.sin(i * 2.3), i * 1.7, 0.09 * Math.sin(i * 3.1)));
      turn.setXYZW(i, q.x, q.y, q.z, q.w);
      const top = new THREE.Vector3(0.03, HIGH + 0.02, 0).applyQuaternion(q);
      this.glow.geometry.attributes.place.setXYZW(i, l.x + top.x, l.y + top.y, l.z + top.z, 0);
    });
    place.needsUpdate = turn.needsUpdate = true;
  }

  // to er det du skal til nå, som tall i goals, eller -1 når alt er mørkt.
  update(delta, to) {
    if (!this.map.ready) return;
    if (!this.ready) { this.lay(); return; }
    this.time += delta;
    this.lit = this.lit.map((v, g) => Math.min(1, Math.max(0, v + (g === to ? delta : -delta) * 1.2)));
    const { place } = this.glow.geometry.attributes;
    this.lamps.forEach((l, i) => {
      let much = 0;
      l.far.forEach((far, g) => { if (this.lit[g]) much = Math.max(much, this.lit[g] * (0.5 + 0.75 * (0.5 + 0.5 * Math.cos(2 * Math.PI * (this.time * PACE + far / WAVE))) ** 3)); });
      place.setW(i, much);
    });
    place.needsUpdate = true;
  }
}
