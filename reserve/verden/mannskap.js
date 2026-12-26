// Vennene dine i cockpiten på vei hjem. De gjemmer seg når noe går galt, ser ut av ruta og feirer når dere er framme.
import * as THREE from 'three';
import { FRIENDS, Mate } from './apeliv.js';
import { loadApes } from './ape.js';
import { keepsake } from './pynt.js';

// Der de sitter: til siden, opp fra øynene dine, bakover, veien de er vendt og hvor store de er, målt fra setet ditt.
// De to minste sitter oppe på dashbordet og ser på deg, og de andre klemmer seg inn på hver side.
const SEATS = [[0.56, -0.2, -0.93, Math.PI + 0.5, 0.5], [-0.56, -0.2, -0.93, Math.PI - 0.5, 0.5], [-0.66, -0.66, -0.02, -0.5, 0.6], [0.66, -0.66, 0.06, 0.5, 0.6]];

const at = new THREE.Vector3();

export class Crew {
  constructor(game, seat, ids) {
    Object.assign(this, { game, seat, mates: [], time: 0 });
    this.group = new THREE.Group(); // i verden, for hendene settes i verden
    game.scene.add(this.group);
    const light = { at: (x, y, z, nx, ny, nz) => new Float32Array(10).map((_, i) => (i < 3 ? [0.16, 0.18, 0.2][i] * (0.8 + 0.4 * ny) + this.day * [0.2, 0.18, 0.15][i] : 0)) };
    this.day = 0;
    // Det som er igjen etter de andre, ligger midt på dashbordet.
    const lost = FRIENDS.filter((f) => !ids.includes(f.id));
    this.things = lost.map((f, i) => {
      const mesh = keepsake(f.wears, 0.4);
      mesh.scale.setScalar(0.5);
      mesh.position.set(0.17 * (i - (lost.length - 1) / 2), -0.2, -0.95);
      seat.add(mesh);
      return mesh;
    });
    const place = { ground: () => this.floor ?? 0, free: () => false, home: { x: 0, z: 0, r: 0 }, pals: [] };
    if (ids.length) loadApes().then((file) => {
      if (this.gone) return;
      [...ids].sort((a, b) => b - a).forEach((id, i) => {
        const mate = new Mate(file, light, this.group, { ...place, pals: [] }, { x: 0, z: 0, who: FRIENDS[id], size: SEATS[i][4], sound: game.sound });
        this.mates.push(Object.assign(mate, { seat: SEATS[i] }));
      });
      game.cold = true;
    }).catch((error) => console.error(error)); // da flyr du alene, men kommer deg hjem
  }

  // scary er sant når noe er ved ruta eller dere traff noe.
  update(delta, part, scary) {
    const { seat, game } = this;
    this.time += delta;
    this.day += ((['inn', 'knapper', 'tunnel'].includes(part) ? 0 : 1) - this.day) * Math.min(1, delta);
    seat.updateWorldMatrix(true, false);
    const turned = Math.atan2(-seat.matrixWorld.elements[8], -seat.matrixWorld.elements[10]);
    for (const mate of this.mates) {
      const [x, y, z, way] = mate.seat;
      at.set(x, y, z).applyMatrix4(seat.matrixWorld);
      const { chimp } = mate;
      Object.assign(chimp, { x: at.x, z: at.z, heading: turned + way });
      mate.place.ground = () => at.y;
      const glad = part === 'hjem';
      if (glad && !mate.act?.glad) mate.begin(mate.seat[4] < 0.55 ? 'hop' : 'beat', { glad: true, length: 4 });
      const act = scary || part === 'hyper' ? 'cower' : null;
      if (!act && mate.act?.name === 'cower') mate.leave();
      if (mate.act?.name === 'tumble') mate.begin('sit');
      mate.update(delta, game.head, { x: at.x, z: at.z, act });
    }
  }

  dispose() {
    if (this.gone) return;
    this.gone = true;
    for (const mate of this.mates) mate.dispose();
    this.mates.length = 0;
    for (const m of this.things) m.removeFromParent();
    this.group.removeFromParent();
  }
}
