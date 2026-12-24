// Knapper man kan trykke på. Med hånden i brillene, og på skjermen med tallene 1 til 9 eller ved å se på knappen og klikke.
import * as THREE from 'three';

const REACH = 0.085;    // så nær må hånden være for å trykke

export class Buttons {
  // Hver knapp har mesh, material, place og down. down er hvor langt inne den er, fra 0 til 1.
  // Knapper med wall sitter på en vegg og trykkes innover i stedet for ned.
  constructor(game, list) {
    this.game = game;
    this.list = list;
    this.ready = {};    // en hånd må slippe knappen før den kan trykke igjen
    this.clicked = false;
    this.click = () => { this.clicked = true; };
    addEventListener('mousedown', this.click);
  }

  // Nummeret på knappen som trykkes akkurat nå, eller -1.
  read() {
    const { game, list, ready, clicked } = this;
    this.clicked = false;
    const spots = list.map((b) => b.mesh.getWorldPosition(new THREE.Vector3()));
    for (const [side, h] of Object.entries(game.hands())) {
      const gaps = spots.map((p) => p.distanceTo(h.position));
      const best = gaps.indexOf(Math.min(...gaps));
      if (gaps[best] > REACH * 1.3) ready[side] = true;
      else if (gaps[best] < REACH && ready[side]) { ready[side] = false; return best; }
    }
    for (let i = 0; i < list.length; i++) {
      const held = game.keys.has(`Digit${i + 1}`);
      if (held && !ready[`key${i}`]) { ready[`key${i}`] = true; return i; }
      if (!held) ready[`key${i}`] = false;
    }
    if (clicked && !game.inVR) {
      const ray = new THREE.Ray(game.head.clone(), game.forward.clone());
      const gaps = spots.map((p) => ray.distanceToPoint(p));
      const best = gaps.indexOf(Math.min(...gaps));
      if (gaps[best] < 0.09) return best;
    }
    return -1;
  }

  // Knappene spretter opp igjen.
  spring(delta) {
    for (const b of this.list) {
      b.down = Math.max(0, b.down - delta * 3);
      const along = b.wall ? 'z' : 'y';
      b.mesh.position[along] = b.place[along] - 0.022 * Math.min(1, b.down * 1.5);
    }
  }

  dispose() { removeEventListener('mousedown', this.click); }
}
