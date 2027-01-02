// Knapper man kan trykke på. Med hånden i brillene, og på skjermen med tallene 1 til 9 eller ved å se på knappen og klikke.
import * as THREE from 'three';

const CALLS = 7;          // klikker du på en knapp nærmere enn dette, men utenfor rekkevidde, får du beskjed, i meter
const REACH = 0.085;    // så nær må hånden være for å trykke

const EYED = 0.03;      // så langt utenfor kanten på en bred knapp du kan klikke på skjermen

const [tip, off, way] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

// Hvor langt unna en bred knapp punktet i off er. mid er midten av den når den ikke er der mesh er.
function outside({ half: [x, y], mid: [a, b] = [0, 0] }) {
  off.x -= a + Math.max(-x, Math.min(x, off.x - a));
  off.y -= b + Math.max(-y, Math.min(y, off.y - b));
  return off.length();
}

// Hvor langt unna en bred knapp et punkt er.
export function aside(b, point) {
  b.mesh.worldToLocal(off.copy(point));
  return outside(b);
}

// Hvor langt utenfor en bred knapp du ser. Det måles på flaten av den, så det er likt fra alle kanter.
function sight(b, { origin, direction }) {
  b.mesh.worldToLocal(off.copy(origin));
  b.mesh.worldToLocal(way.copy(origin).add(direction)).sub(off);
  if (way.z > -0.05) return Infinity;
  off.addScaledVector(way, -off.z / way.z);
  return outside(b);
}

export class Buttons {
  // Hver knapp har mesh, material, place og down. down er hvor langt inne den er, fra 0 til 1.
  // Knapper med wall sitter på en vegg og trykkes innover i stedet for ned.
  // reach er hvor nær hånden må være. I cockpiten er den større, for der har man det travelt.
  // Har en knapp half, er den bred: så langt til hver side og opp og ned fra midten virker den like godt som i midten.
  // Sitter merket for seg, for eksempel foran teksten, er mid veien fra mesh til midten av hele knappen.
  // En knapp med off virker ikke nå.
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
      const gaps = spots.map((p, i) => (list[i].off ? Infinity : list[i].half ? Math.min(aside(list[i], h.position), aside(list[i], tip)) : Math.min(p.distanceTo(h.position), p.distanceTo(tip))));
      const best = gaps.indexOf(Math.min(...gaps));
      // Glir hånden rett over til en annen, teller det først når den er godt borte fra den forrige. Ellers trykker den på begge der de møtes.
      if (gaps[best] > reach * 1.3) ready[side] = true;
      else if (gaps[best] < reach && (ready[side] || (last[side] !== undefined && last[side] !== best && gaps[best] < reach * 0.7 && !(gaps[last[side]] < reach * 0.5)))) {
        ready[side] = false;
        last[side] = best;
        game.shudder?.(0.5, 40, side);
        return best;
      }
    }
    if (this.digits && list.length) game.digitsAt = performance.now(); // da er tallene tavlas, se gester.js
    for (let i = 0; this.digits && i < list.length; i++) {
      const held = game.keys.has(`Digit${i + 1}`);
      if (held && !ready[`key${i}`]) { ready[`key${i}`] = true; return i; }
      if (!held) ready[`key${i}`] = false;
    }
    if (game.inVR) return -1;
    if (this.aim) return clicked ? this.aim() : -1;
    const best = this.seen(spots);
    if (best >= 0) game.overButton = performance.now(); // prikken blir gul, se skjermsikte.js
    return clicked ? best : -1;
  }

  // Knappen du sikter på på skjermen, eller -1.
  seen(spots) {
    const { game, list } = this;
    const ray = new THREE.Ray(game.head.clone(), game.forward.clone());
    const gaps = spots.map((p, i) => (list[i].off ? Infinity : list[i].half ? sight(list[i], ray) : ray.distanceToPoint(p)));
    const best = gaps.indexOf(Math.min(...gaps));
    return gaps[best] < (list[best]?.half ? EYED : 0.09) ? best : -1;
  }

  // Klikket du på en knapp du står for langt unna, får du vite det.
  far() {
    const { game, clicked } = this;
    this.clicked = false;
    if (!clicked || game.inVR || this.aim) return;
    const spots = this.list.map((b) => b.mesh.getWorldPosition(new THREE.Vector3()));
    const i = this.seen(spots);
    if (i >= 0 && spots[i].distanceTo(game.head) < CALLS) game.say('Come closer.', 1.5);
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
