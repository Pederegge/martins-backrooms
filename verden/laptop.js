// Laptopen til Pip: tynn og mørk, med lys i tastene og langs kanten, og klistremerker på lokket. Han har den med seg selv og kobler den til det han vil inn i.
// Peder 30.12.2026: han skal ha moderne og stilig utstyr, og ikke sitte ved en gammel stasjonær.
// Origo er midt under tastene. Den som skriver, står på siden mot pluss z.
import * as THREE from 'three';
import * as look from './flater.js';

export const LAPTOP = { wide: 0.62, deep: 0.4, thick: 0.022, tall: 0.43 };
const { wide, deep, thick, tall } = LAPTOP;
const LEAN = 0.3;            // så langt bakover lokket står, i radianer
const HINGE = -deep / 2 + 0.012;
const [CYAN, VIOLET] = ['#4df3ff', '#a86bff'];
export const slab = (w, h, r, d) => {
  const s = new THREE.Shape();
  const [x, y] = [w / 2, h / 2];
  s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y).lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  return new THREE.ExtrudeGeometry(s, { depth: d - 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 5 });
};
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const flat = (g) => (g.index ? g : Object.assign(g, { index: new THREE.BufferAttribute(Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i), 1) }));

// Det som lyser, i én form med farge i punktene.
function glow(list) {
  const g = look.join(list.map(([shape]) => flat(shape)));
  const colours = list.flatMap(([shape, colour, much = 1]) => { const c = new THREE.Color(colour).multiplyScalar(much); return Array.from({ length: shape.attributes.position.count }, () => [c.r, c.g, c.b]).flat(); });
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return g;
}

// En banan på lokket.
export function banana() {
  const s = new THREE.Shape();
  s.moveTo(-0.05, 0.02).quadraticCurveTo(-0.02, -0.045, 0.05, -0.012).lineTo(0.056, 0.004).quadraticCurveTo(-0.004, -0.012, -0.036, 0.028).lineTo(-0.05, 0.02);
  return new THREE.ShapeGeometry(s, 8);
}

// Hendene til en som skriver: håndleddene over kanten foran, fingrene framover og litt ned mot tastene, og albuene ut til siden så armene går over maskinen og ikke gjennom den.
// at er origo for laptopen i verden, og den som skriver, ser mot minus z.
export function typing(at, time) {
  const hand = (s) => {
    const p = at.clone().add(new THREE.Vector3(s * (0.115 + 0.03 * Math.sin(time * 3.1 + s)), thick + 0.075 + 0.028 * Math.max(0, Math.sin(time * 14 + 1.6 * s)), 0.135 + 0.015 * Math.sin(time * 4.3 + 2 * s)));
    p.way = new THREE.Vector3(-0.22 * s, -0.3, -1).normalize();
    p.elbow = new THREE.Vector3(s, 0.35, 0.3);
    return p;
  };
  return { L: hand(-1), R: hand(1) };
}

export class Laptop {
  // map er bildet på skjermen. legs er høyden på stativet under, om den ikke står på noe. sag er hvor langt under laptopen ledningen henger. wire er stedet den er koblet til, målt fra origo.
  constructor(map, { legs = 0, wire = null, sag = 0.05 } = {}) {
    this.group = new THREE.Group();
    this.metal = look.prop('#30343d', { light: [0.5, 0.56, 0.62], shine: 0.75 });
    this.lit = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    this.picture = new THREE.MeshBasicMaterial({ map, fog: false });
    const base = [slab(wide, deep, 0.025, thick).rotateX(-Math.PI / 2)];
    const lights = [];
    // Tastene er mørke knotter over en lys flate, så lyset kommer opp mellom dem.
    lights.push([box(wide - 0.09, 0.001, 0.19, 0, thick + 0.0008, -0.055), CYAN, 0.55]);
    for (let row = 0; row < 5; row++) for (let i = 0; i < 13; i++) base.push(box(0.034, 0.007, 0.031, (i - 6) * 0.0405, thick + 0.0035, -0.133 + row * 0.0385));
    base.push(box(0.17, 0.002, 0.085, 0, thick + 0.001, 0.115));
    lights.push([box(wide - 0.03, 0.006, 0.002, 0, thick * 0.5, deep / 2 + 0.0025), CYAN, 1.2]);
    for (const s of [-1, 1]) lights.push([box(0.002, 0.006, deep - 0.05, s * (wide / 2 + 0.0025), thick * 0.5, 0), VIOLET, 1.1]);
    if (legs) {
      // Et smalt stativ med tre bein, slått ut under maskinen.
      base.push(new THREE.CylinderGeometry(0.014, 0.018, legs * 0.6, 10).translate(0, -legs * 0.3, 0), new THREE.CylinderGeometry(0.05, 0.03, 0.03, 14).translate(0, -0.015, 0));
      for (let i = 0; i < 3; i++) base.push(new THREE.CylinderGeometry(0.009, 0.012, legs * 0.62, 8).translate(0, -legs * 0.31, 0).rotateX(0.62).rotateY(i * 2.094 + 0.5).translate(0, -legs * 0.5, 0));
      lights.push([new THREE.TorusGeometry(0.02, 0.004, 6, 18).rotateX(Math.PI / 2).translate(0, -legs * 0.5, 0), VIOLET, 1.2]);
    }
    if (wire) {
      const [x, y, z] = wire;
      const from = new THREE.Vector3(-wide / 2, thick / 2, -0.1);
      base.push(new THREE.CylinderGeometry(0.06, 0.075, 0.04, 16).rotateX(Math.PI / 2).translate(x, y, z));
      lights.push([new THREE.TubeGeometry(new THREE.CubicBezierCurve3(from, new THREE.Vector3(-wide / 2 - 0.22, -sag, -0.05), new THREE.Vector3(x - 0.05, y - 0.3 - sag, z + 0.25), new THREE.Vector3(x, y, z + 0.02)), 26, 0.008, 6), '#7dffa0', 0.8]);
      lights.push([new THREE.TorusGeometry(0.05, 0.007, 6, 24).translate(x, y, z + 0.022), '#7dffa0', 1.3]);
    }
    this.lid = new THREE.Group();
    this.lid.position.set(0, thick, HINGE);
    const cover = [slab(wide, tall, 0.025, 0.012).translate(0, tall / 2, -0.012)];
    const outside = [[banana().rotateY(Math.PI).translate(0, tall * 0.54, -0.0165), '#ffd84a', 1.2],
      [new THREE.CircleGeometry(0.032, 20).rotateY(Math.PI).translate(0.2, tall * 0.28, -0.0165), '#ff4f7b', 0.7], [new THREE.CircleGeometry(0.02, 6).rotateY(Math.PI).translate(-0.21, tall * 0.76, -0.0165), CYAN, 0.8],
      [new THREE.PlaneGeometry(0.1, 0.03).rotateZ(0.25).rotateY(Math.PI).translate(-0.17, tall * 0.25, -0.0165), '#7dffa0', 0.7]];
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(wide - 0.03, tall - 0.03).translate(0, tall / 2, 0.0015), this.picture);
    this.lid.add(new THREE.Mesh(look.join(cover.map(flat)), this.metal), new THREE.Mesh(glow(outside), this.lit), this.screen);
    this.group.add(new THREE.Mesh(look.join(base.map(flat)), this.metal), new THREE.Mesh(glow(lights), this.lit), this.lid);
    this.open(1);
  }

  // Fra 0, som er lukket, til 1.
  open(much) {
    this.lid.rotation.x = Math.PI / 2 - (Math.PI / 2 + LEAN) * much;
    this.screen.visible = much > 0.15;
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => o.geometry?.dispose());
    for (const m of [this.metal, this.lit, this.picture]) m.dispose();
  }
}
