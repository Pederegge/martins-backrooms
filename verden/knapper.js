// Knapper man kan trykke på. Med hånden i brillene, og på skjermen med tallene 1 til 9 eller ved å se på knappen og klikke.
import * as THREE from 'three';

const REACH = 0.085;    // så nær må hånden være for å trykke

const [tip, off] = [new THREE.Vector3(), new THREE.Vector3()];

// Hvor langt unna en bred knapp et punkt er.
function aside({ mesh, half: [x, y] }, point) {
  mesh.worldToLocal(off.copy(point));
  off.x -= Math.max(-x, Math.min(x, off.x));
  off.y -= Math.max(-y, Math.min(y, off.y));
  return off.length();
}

export class Buttons {
  // Hver knapp har mesh, material, place og down. down er hvor langt inne den er, fra 0 til 1.
  // Knapper med wall sitter på en vegg og trykkes innover i stedet for ned.
  // reach er hvor nær hånden må være. I cockpiten er den større, for der har man det travelt.
  // Har en knapp half, er den bred: så langt til hver side og opp og ned fra midten virker den like godt som i midten.
  // aim kan svare med nummeret på knappen musa peker på, når tavla selv vet det bedre.
  // digits er om talltastene virker. Står to tavler ved siden av hverandre, må bare den ene ha dem.
  constructor(game, list, reach = REACH, digits = true, aim = null) {
    this.game = game;
    this.aim = aim;
    this.digits = digits;
    this.reach = reach;
    this.list = list;
    this.ready = {};    // en hånd må slippe knappen før den kan trykke på den igjen
    this.last = {};     // knappen hver hånd trykket sist
    this.clicked = false;
    this.click = () => { this.clicked = true; };
    addEventListener('mousedown', this.click);
  }

  // Nummeret på knappen som trykkes akkurat nå, eller -1.
  read() {
    const { game, list, ready, last, clicked, reach } = this;
    this.clicked = false;
    const spots = list.map((b) => b.mesh.getWorldPosition(new THREE.Vector3()));
    for (const [side, h] of Object.entries(game.hands())) {
      // Både håndflaten og fingertuppene kan trykke.
      tip.copy(h.position).addScaledVector(h.direction, 0.09);
      const gaps = spots.map((p, i) => (list[i].half ? Math.min(aside(list[i], h.position), aside(list[i], tip)) : Math.min(p.distanceTo(h.position), p.distanceTo(tip))));
      const best = gaps.indexOf(Math.min(...gaps));
      if (gaps[best] > reach * 1.3) ready[side] = true;
      else if (gaps[best] < reach && (ready[side] || (last[side] !== undefined && last[side] !== best && gaps[best] < reach * 0.7))) {
        ready[side] = false;
        last[side] = best;
        game.shudder?.(0.5, 40, side);
        return best;
      }
    }
    for (let i = 0; this.digits && i < list.length; i++) {
      const held = game.keys.has(`Digit${i + 1}`);
      if (held && !ready[`key${i}`]) { ready[`key${i}`] = true; return i; }
      if (!held) ready[`key${i}`] = false;
    }
    if (clicked && !game.inVR) {
      if (this.aim) return this.aim();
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
