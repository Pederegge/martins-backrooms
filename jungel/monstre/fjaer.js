// Fjærer: det som henger løst på en kropp, svinger etter når kroppen snur, hopper og stopper.
import * as THREE from 'three';

const TAIL = ['Hale1', 'Hale2', 'Hale3', 'Hale4'];
const STIFF = 55;     // hvor fort det svinger tilbake
const SOFT = 7.5;     // hvor fort det faller til ro
const MOST = 0.6;     // så mye kan hvert ledd bøyes ekstra
const TURN = 0.13;    // hvor mye en sving kaster halen til siden
const PUSH = 0.055;   // og hvor mye farten gjør
const [here, way, axis] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const [q, back, turned] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
const { clamp, euclideanModulo } = THREE.MathUtils;

export class Spring {
  constructor(stiff = STIFF, soft = SOFT) { Object.assign(this, { stiff, soft, at: 0, speed: 0 }); }

  // Små steg, så den ikke løper løpsk når et bilde tar lang tid.
  step(delta, goal = 0) {
    for (let left = Math.min(delta, 0.1); left > 0; left -= 0.012) {
      const t = Math.min(left, 0.012);
      this.speed += ((goal - this.at) * this.stiff - this.speed * this.soft) * t;
      this.at += this.speed * t;
    }
    return this.at;
  }
}

// Halen og ørene til en ape. Bevegelsen fra Blender ligger i bunnen, og svingen legges oppå.
export class Sway {
  constructor(root, bones) {
    this.root = root;
    this.tail = TAIL.map((name) => bones[name]).filter(Boolean);
    this.springs = this.tail.map((_, i) => ({ side: new Spring(STIFF - 9 * i, SOFT), up: new Spring(STIFF + 10 - 9 * i, SOFT) }));
    this.ears = new Spring(140, 9); // leses av liv.js
    this.last = null;
    this.bent = [];
  }

  // Retter ut det som ble bøyd i forrige bilde. Kalles før bevegelsen spilles videre.
  rest() {
    for (const [bone, was] of this.bent) bone.quaternion.copy(was);
    this.bent.length = 0;
  }

  update(delta) {
    const { root, tail } = this;
    if (delta <= 0) { this.bend(); return; }
    root.getWorldPosition(here);
    root.getWorldQuaternion(q);
    way.set(0, 0, 1).applyQuaternion(q);
    const turn = Math.atan2(way.x, way.z);
    // Flyttet den seg langt på ett bilde, er den satt et nytt sted. Da skal ingenting svinge.
    if (!this.last || here.distanceTo(this.last.at) > 1.2) this.last = { at: here.clone(), turn };
    const spin = clamp((euclideanModulo(turn - this.last.turn + Math.PI, 2 * Math.PI) - Math.PI) / delta, -9, 9);
    way.copy(here).sub(this.last.at).divideScalar(delta).applyQuaternion(back.copy(q).invert()).clampLength(0, 8);
    this.last.at.copy(here);
    this.last.turn = turn;
    // Hvert ledd følger etter det forrige, så svingen går som en bølge ut mot tuppen.
    let [side, up] = [-spin * TURN - way.x * PUSH, -way.z * PUSH * 0.6 - way.y * PUSH * 1.4];
    for (const s of this.springs) {
      side = 0.8 * s.side.step(delta, clamp(side, -MOST, MOST));
      up = 0.7 * s.up.step(delta, clamp(up, -MOST, MOST));
    }
    this.ears.step(delta, clamp(-way.y * 0.09 - way.z * 0.05, -0.45, 0.45));
    if (tail.length) this.bend();
  }

  bend() {
    const { root, tail } = this;
    if (!tail.length) return;
    // Hvordan leddet over halen står, sett fra figuren.
    turned.identity();
    for (let bone = tail[0].parent; bone && bone !== root; bone = bone.parent) turned.premultiply(bone.quaternion);
    tail.forEach((bone, i) => {
      this.bent.push([bone, bone.quaternion.clone()]);
      const { side, up } = this.springs[i];
      back.copy(turned).invert();
      bone.quaternion.premultiply(q.setFromAxisAngle(axis.set(0, 1, 0).applyQuaternion(back), side.at)).premultiply(q.setFromAxisAngle(axis.set(1, 0, 0).applyQuaternion(back), up.at));
      turned.multiply(bone.quaternion);
    });
  }
}
