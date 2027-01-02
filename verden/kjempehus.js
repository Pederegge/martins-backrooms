// Kjempehuset på gressbanen, bare på Quest 3: fem skjeve etasjer oppå hverandre, på høye stolper midt på enga.
// Det er bygd av de samme veggene, listene og vinduene som de små husene, så det legges i samme haug og koster ingen nye tegnekall.
// Du går under det. Stolpene er tynne og ikke i veien for noen, akkurat som spøkelseshusene.
import * as THREE from 'three';
import { HEIGHT, CELL, GRASS } from './bane.js';
import { dusk } from './lys.js';
import { House } from './hus.js';

export const TOWER = { x: 38.5, z: 37, half: 7.2, legs: 4.2 };
const [WHITE, WOOD, , DARK] = [0, 1, 2, 3];
// Etasjene nedenfra: ruter bortover og innover, hvor stor en rute er mot den på kartet, og hvor mye den er vridd, heller og er skjøvet til siden.
const STOREYS = [
  { w: 4, h: 3, big: 1.5, turn: 0.05, tilt: 0.05, slip: 0 },
  { w: 4, h: 3, big: 1.3, turn: -0.14, tilt: 0.06, slip: -0.5 },
  { w: 3, h: 3, big: 1.55, turn: 0.17, tilt: 0.08, slip: -0.8 },
  { w: 3, h: 2, big: 1.35, turn: -0.2, tilt: 0.07, slip: -0.4 },
  { w: 2, h: 2, big: 1.4, turn: 0.22, tilt: 0.1, slip: -0.5 },
];
// Karnappene som henger på siden: etasje, side, hvor langt fram, størrelse og hvor skjevt.
const BAYS = [{ on: 1, side: 1, ahead: -1.6, big: 1.35, lean: -0.13 }, { on: 2, side: -1, ahead: -0.8, big: 1.3, lean: 0.16 }, { on: 3, side: 1, ahead: 0.6, big: 1, lean: -0.2 }];

class Storey extends House {
  constructor(parts, bane, t, number, panes, lean, bay) {
    super(parts, bane, t, number, null, { lean, bay, panes });
  }

  // Alt settes her i stedet for ut fra kartet. ghost gir vinduer hele veien rundt, og at begge sidene av veggen synes.
  set({ lean, bay, panes }) {
    const { t } = this;
    Object.assign(this, { ghost: true, sunk: 0, ground: 0, top: HEIGHT, half: [t.w * CELL / 2, t.h * CELL / 2], lean, bay, panes });
    this.turn = new THREE.Matrix3().setFromMatrix4(lean);
  }

  lit(p, n) { const u = n.clone().normalize(), l = new Float32Array(10); l.set(dusk(u.x, u.y, u.z)); return l; }

  // Listene ligger flatt mot veggen, så her tegnes bare forsiden av dem. Det er over femti vinduer.
  window(side, list, ...rest) {
    const flat = 'nsewtb'.replace(side.name, '');
    super.window(side, (u0, y0, u1, y1, o0, o1, strip, more) => list(u0, y0, u1, y1, o0, o1, strip, o1 < 0.07 ? { ...more, skip: flat } : more), ...rest);
  }

  build() {
    super.build();
    const [x, z] = this.half;
    // Gulvet stikker litt ut, med en mørk underside og en hvit kant.
    this.board(-x - 0.22, -0.16, -z - 0.22, x + 0.22, 0.03, z + 0.22, WHITE, { skip: 'b' });
    this.face(`trim${GRASS}`, [[-x - 0.22, -0.16, -z - 0.22], [x + 0.22, -0.16, -z - 0.22], [x + 0.22, -0.16, z + 0.22], [-x - 0.22, -0.16, z + 0.22]], [[0.3, 0], [0.3, 5], [0.45, 5], [0.45, 0]], [0, -1, 0], 0.5);
    for (let i = -x + 0.3; i < x; i += 0.62) this.board(i - 0.06, -0.34, -z - 0.1, i + 0.06, -0.16, z + 0.1, WOOD, { skip: 't', shade: 0.6 });
    if (this.t.roofless) this.board(-x - 0.14, HEIGHT - 0.08, -z - 0.14, x + 0.14, HEIGHT + 0.05, z + 0.14, WHITE);
  }
}

export function giantHouse(parts, bane, panes) {
  const ground = bane.groundAt(TOWER.x, TOWER.z), number = 9; // så det blir rødt, se uHouses i flater.js
  const cell = { x: Math.floor(TOWER.x / CELL), y: Math.floor(TOWER.z / CELL) };
  const matrix = (x, y, z, turn, tilt, big) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.02, turn, tilt)), new THREE.Vector3(big, big, big));
  let at = matrix(TOWER.x, ground + TOWER.legs, TOWER.z, -0.35, 0, 1), first;
  STOREYS.forEach((s, i) => {
    const here = at.clone().multiply(matrix(s.slip, 0, 0, s.turn, s.tilt, s.big));
    const storey = new Storey(parts, bane, { ...cell, w: s.w, h: s.h, floors: 1, lean: 0, roofless: i < STOREYS.length - 1 }, number, panes, here);
    first ??= storey;
    for (const b of BAYS) if (b.on === i) {
      const where = new THREE.Matrix4().makeTranslation(b.side * (s.w + 0.75 * b.big / s.big), 0.35, b.ahead).multiply(matrix(0, 0, 0, 0, b.lean, b.big / s.big));
      new Storey(parts, bane, { ...cell, w: 1, h: 1, floors: 1, lean: 0 }, number, panes, here.clone().multiply(where), true);
    }
    // Neste etasje står på denne, uten å bli større eller mindre av den.
    at = here.clone().multiply(matrix(0, HEIGHT, 0, 0, 0, 1 / s.big));
  });
  legs(first);
}

// Krokete stolper og kryss av bjelker under huset.
function legs(house) {
  const { half: [x, z], lean } = house, up = new THREE.Vector3(0, 1, 0);
  const beam = (a, b, thick, strip) => {
    const way = b.clone().sub(a), long = way.length();
    house.lean = new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(up, way.normalize()), new THREE.Vector3(1, 1, 1));
    house.turn = new THREE.Matrix3().setFromMatrix4(house.lean);
    house.board(-thick, 0, -thick, thick, long, thick, strip, { skip: 'tb', shade: 0.85 });
  };
  const under = (u, v, y = -0.2) => new THREE.Vector3(u * x, y, v * z).applyMatrix4(lean);
  for (const [u, v, du, dv] of [[-0.9, -0.88, -1.1, -0.7], [0.9, -0.88, 0.9, -0.9], [0.9, 0.88, 1.3, 0.5], [-0.9, 0.88, -0.7, 1]]) {
    const top = under(u, v), foot = new THREE.Vector3(top.x + du, 0, top.z + dv), knee = top.clone().lerp(foot, 0.5);
    foot.y = house.bane.groundAt(foot.x, foot.z) - 0.4; knee.y = (top.y + foot.y) / 2; knee.x -= du * 0.35; knee.z -= dv * 0.35;
    beam(foot, knee, 0.26, WOOD); beam(knee.clone().add(new THREE.Vector3(0, -0.12, 0)), top, 0.22, WOOD);
    beam(knee, under(u * 0.45, v), 0.1, DARK); beam(knee, under(u, v * 0.3), 0.1, DARK);
  }
}
