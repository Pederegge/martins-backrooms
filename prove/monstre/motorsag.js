// Motorsagene til Saw monster: kjedene som går, håndleddene som skjelver, og motoren du hører. Figuren er laget i verktoy/lag_sagmann.py.
import * as THREE from 'three';

const SIDES = ['L', 'R'];
const STEPS = 4;           // kjedet er tegnet i så mange stillinger, og én vises om gangen
const PACE = [2, 44];      // så mange stillinger går det i sekundet, på tomgang og på full gass
const TREMBLE = [0.006, 0.022]; // og så mye skjelver sagene, i radianer
const AWAY = 0.0001;       // så små er tennene som ikke vises

const { lerp } = THREE.MathUtils;
const q = new THREE.Quaternion();
const axis = new THREE.Vector3();

export class Chains {
  constructor(figure) {
    this.hands = SIDES.map((s) => figure.bones[`Hånd${s}`]);
    this.sets = SIDES.map((s) => Array.from({ length: STEPS }, (_, k) => figure.bones[`Kjede${k}${s}`]));
    this.gas = this.at = this.time = 0;
  }

  // Har figuren motorsager?
  static in(figure) { return Boolean(figure.bones.Kjede0L); }

  // Kalles etter at bevegelsen er spilt. want er hvor mye gass den gir, fra 0 til 1.
  update(delta, want) {
    this.time += delta;
    this.gas += (want - this.gas) * (1 - Math.exp(-delta * (want > this.gas ? 9 : 3)));
    // Aldri mer enn halvannen stilling per bilde, ellers ser det ut som det går baklengs.
    this.at = (this.at + Math.min(1.5, lerp(...PACE, this.gas) * delta)) % STEPS;
    const shown = Math.floor(this.at);
    for (const set of this.sets) set.forEach((bone, k) => bone.scale.setScalar(k === shown ? 1 : AWAY));
    const much = lerp(...TREMBLE, this.gas);
    this.hands.forEach((hand, i) => hand.quaternion.multiply(q.setFromAxisAngle(axis.set(1, 0, i ? 1 : -1).normalize(), much * Math.sin(this.time * 87 + i * 2) * Math.sin(this.time * 31 + i))));
  }
}
