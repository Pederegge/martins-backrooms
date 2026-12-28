// Den stengte porten på havbunnen: to rustne gitterdører mellom søylene, med en rund plass til hver perle.
// Tar du en perle, begynner plassen dens å lyse. Er alle funnet, svinger dørene opp, og da ser du portalen.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { SEA } from './bane.js';

const [WIDE, HIGH] = [2.2, 3.75]; // hver dør, i meter
const SWING = 1.75;              // så langt de svinger opp, i radianer
const OPENS = 2.6;               // sekunder
const STOP = 0.55;               // så nær slipper du en stengt dør

// En bjelke. made er lys, åpenhet, glatt og glød, se relic i dypet.js.
function beam(w, h, d, x, y, z, made = [1, 1, 0, 0]) {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => made).flat(), 4));
  return g;
}

// Døra begynner i hengslene, og går mot midten. side er 1 for den venstre.
function leaf(side) {
  const parts = [];
  const add = (w, h, d, x, y, z, made) => parts.push(beam(w, h, d, side * x, y, z, made));
  add(0.2, HIGH, 0.2, 0.1, HIGH / 2, 0);
  add(0.2, HIGH, 0.2, WIDE - 0.1, HIGH / 2, 0);
  for (const y of [0.14, 1.5, 2.6, HIGH - 0.12]) add(WIDE, 0.24, 0.16, WIDE / 2, y, 0);
  add(WIDE - 0.3, 1.2, 0.07, WIDE / 2, 0.8, 0, [0.7, 0.85, 0, 0]);
  for (let i = 1; i < 6; i++) add(0.09, HIGH - 1.6, 0.09, 0.1 + (i * (WIDE - 0.2)) / 6, 1.5 + (HIGH - 1.6) / 2, 0, [1.1, 1, 0, 0]);
  for (const y of [0.35, 1.5, 2.6]) for (const x of [0.12, WIDE - 0.12]) add(0.13, 0.13, 0.3, x, y, 0, [1.25, 1, 0, 0]); // nagler
  return mergeGeometries(parts);
}

export class SeaDoor {
  // at er midten av porten på bunnen, material er det dørene er laget av, og colours er fargen på hver perle.
  constructor(at, material, colours) {
    this.at = at;
    this.group = new THREE.Group();
    this.group.position.set(at.x, -SEA, at.z - 0.6);
    this.leaves = [1, -1].map((side) => {
      const mesh = new THREE.Mesh(leaf(side), material);
      mesh.position.x = -side * WIDE;
      this.group.add(mesh);
      return mesh;
    });
    // Plassene til perlene sitter på rad over dørene, midt i porten.
    const plate = new THREE.Mesh(mergeGeometries([beam(1.1 * colours.length, 0.9, 0.16, 0, 0, 0), ...colours.map((_, i) => beam(0.74, 0.74, 0.24, 1.0 * (i - (colours.length - 1) / 2), 0, 0, [0.5, 0.7, 0, 0]))]), material);
    plate.position.set(0, HIGH + 0.4, 0);
    this.group.add(plate);
    this.sockets = colours.map((colour, i) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), new THREE.MeshBasicMaterial({ fog: false }));
      mesh.position.set(1.0 * (i - (colours.length - 1) / 2), HIGH + 0.4, 0);
      mesh.scale.z = 0.8;
      this.group.add(mesh);
      return { mesh, colour, lit: 0, goal: 0 };
    });
    this.swung = this.goal = 0;
    this.seen = 1;
    this.update(0);
  }

  // found er perlene du har.
  set(found, open, now = false) {
    this.sockets.forEach((s, i) => { s.goal = found.has(i) ? 1 : 0; });
    this.goal = open ? 1 : 0;
    if (now) { this.swung = this.goal; for (const s of this.sockets) s.lit = s.goal; }
    this.update(0);
  }

  get shut() { return this.swung < 0.5; }

  // head er der du er. Lysene synes ikke tvers over havet.
  update(delta, head) {
    if (head) this.seen = 1 - THREE.MathUtils.smoothstep(Math.hypot(head.x - this.at.x, head.z - this.at.z), 14, 34);
    this.swung = this.goal ? Math.min(1, this.swung + delta / OPENS) : 0;
    const turn = SWING * THREE.MathUtils.smootherstep(this.swung, 0, 1);
    this.leaves[0].rotation.y = turn;
    this.leaves[1].rotation.y = -turn;
    for (const s of this.sockets) {
      s.lit += (s.goal - s.lit) * Math.min(1, delta * 1.5);
      const [r, g, b] = s.colour;
      const much = (0.05 + 0.95 * s.lit) * this.seen;
      s.mesh.material.color.setRGB(r * much, g * much, b * much);
    }
  }

  // Hvor mye du må flyttes ut av en stengt dør, i z. 0 når du ikke er borti den.
  block({ x, y, z }) {
    const [dx, dz] = [x - this.at.x, z - this.group.position.z];
    if (!this.shut || Math.abs(dx) > WIDE || Math.abs(dz) >= STOP || y > -SEA + HIGH + 0.9) return 0;
    return (dz < 0 ? -STOP : STOP) - dz;
  }
}
