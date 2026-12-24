// Monster 2 i scenen der romvesenene tar beina dine. Det kommer fram ved enden av benken, ser på beina,
// ser på deg, løfter saga, og stikker hodet helt opp i ansiktet ditt. Så blir det svart. Kuttet vises aldri.
//
// Rommet: origo er øynene dine, og du ser mot minus Z. Benken ligger 0,66 under, og gulvet 1,24 under.
import * as THREE from 'three';
import { Figure, loadFigure } from './figur.js';
import { Fright } from './stemme.js';

const FILE = './figurer/monster-sag.glb';
const FLOOR = -1.24;
const SIZE = 1.22;
// Når ting skjer, i sekunder.
const [IN, LEGS, YOU, RAISE, LOWER, CLOSE] = [0.3, 3.4, 5.4, 6.6, 9.2, 10.7];
export const CUT = 12;

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const V = (...a) => new THREE.Vector3(...a);
const [a, b, c] = [V(), V(), V()];
const [q, r] = [new THREE.Quaternion(), new THREE.Quaternion()];
const matrix = new THREE.Matrix4();

// Kalles på forhånd, så det ikke hakker når scenen begynner.
export const loadSurgery = () => loadFigure(FILE);

// Setter en knokkel til en retning i verden.
function setWorld(bone, wanted) {
  bone.parent.getWorldQuaternion(r);
  bone.quaternion.copy(r.invert().multiply(wanted));
  bone.updateWorldMatrix(false, true);
}

// Bøyer en rekke knokler så enden kommer til target. amount er hvor mye, fra 0 til 1.
function bend(chain, end, target, amount, stiff = 0.5) {
  for (let round = 0; round < 6; round++) {
    for (let i = chain.length - 1; i >= 0; i--) {
      const bone = chain[i];
      bone.getWorldPosition(a);
      end.getWorldPosition(b).sub(a).normalize();
      c.copy(target).sub(a).normalize();
      q.setFromUnitVectors(b, c);
      r.identity().slerp(q, amount * stiff);
      bone.getWorldQuaternion(q);
      setWorld(bone, q.premultiply(r.clone()));
    }
  }
}

export class Surgery {
  // group er rommet med origo i øynene dine. light har at(x, y, z, nx, ny, nz) som lyset i rommene.
  // Uten light lyser en lampe over benken. onCut kalles når det skal bli helt svart.
  constructor(group, context, { light = null, onCut = () => {} } = {}) {
    Object.assign(this, { group, onCut });
    this.time = 0;
    this.lamp = 1; // hvor sterkt lampa lyser på det, fra 0 til 1
    this.done = false;
    this.fright = new Fright(context);
    this.cues = [[0.4, 'tramp', 0.5, -0.4], [1.3, 'tramp', 0.6, -0.3], [2.2, 'tramp', 0.7, -0.1], [3.4, 'mumle', 0.6, 0.1], [5.6, 'knurr', 0.55, 0], [8.0, 'mumle', 0.5, 0.3], [10.9, 'pustnær', 1, -0.3], [11.4, 'pustnær', 1, 0.3]];
    const own = { at: (x, y, z, nx, ny, nz) => {
      a.set(x, y, z);
      group.worldToLocal(a);
      const up = Math.max(0, ny) * 0.9 + 0.10 + 0.22 * Math.max(0, nz);
      return [0.62 * up * this.lamp + 0.01, 0.66 * up * this.lamp + 0.03, 0.6 * up * this.lamp + 0.025, 0, 0, 0, 0, 0, 0, 0];
    } };
    loadSurgery().then((file) => { if (!this.gone) this.build(file, light ?? own); });
  }

  build(file, light) {
    const figure = this.figure = new Figure(file, light, { own: true, wet: 1.2 });
    const { root, bones } = figure;
    figure.spot = V();
    root.scale.setScalar(SIZE);
    root.visible = false;
    this.group.add(root);
    // Hvordan hodet står når det ser rett fram.
    figure.play('Stå');
    figure.update(0, figure.spot);
    root.updateWorldMatrix(true, true);
    this.straight = root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(bones.Hode.getWorldQuaternion(new THREE.Quaternion()));
    this.neck = Array.from({ length: 7 }, (_, i) => bones[`Hals${i}`]).filter(Boolean);
    this.arm = [bones.OverarmL, bones.UnderarmL];
  }

  // Et sted i rommet, som et sted i verden.
  world(x, y, z) { return this.group.localToWorld(V(x, y, z)); }

  update(delta) {
    if (this.gone || this.done) return;
    this.time += delta;
    const t = this.time;
    while (this.cues.length && t >= this.cues[0][0]) this.fright.play(...this.cues.shift().slice(1));
    if (t >= CUT) {
      this.done = true;
      if (this.figure) this.figure.root.visible = false;
      this.fright.hush();
      this.onCut();
      return;
    }
    if (!this.figure) return;
    const { figure, group } = this;
    const { root, bones } = figure;
    const come = smooth(t, IN, LEGS - 0.4);
    const near = smooth(t, CLOSE, CLOSE + 0.35);
    // Kroppen glir inn fra venstre og stiller seg ved enden av benken.
    root.visible = t > IN;
    root.position.set(mix(-2.9, -0.12, come), FLOOR, mix(-2.9, -1.98, come) + 0.8 * near);
    root.rotation.set(0, mix(1.25, 0, smooth(t, IN + 1.4, LEGS)) + 0.05 * Math.sin(t * 0.9), 0);
    figure.play(come < 0.97 ? 'Gå' : 'Stå', { speed: come < 0.97 ? 0.8 : 0.7, fade: 0.5 });
    figure.uniforms.uTorch.value = 0.4 * this.lamp + 1.9 * near;
    figure.uniforms.uUnder.value = near;
    group.updateWorldMatrix(true, false);
    root.getWorldPosition(figure.spot);
    figure.update(delta, figure.spot);
    root.updateWorldMatrix(true, true);

    // Hodet bøyer seg ned mot beina, opp mot deg, og til slutt helt inntil.
    const down = smooth(t, LEGS, LEGS + 1.2) * (1 - smooth(t, YOU, YOU + 0.5));
    const at = V(0.02, 0.34, -1.75).lerp(V(0.12, -0.06, -1.25), down).lerp(V(0.0, 0.3, -1.55), smooth(t, YOU, YOU + 0.8)).lerp(V(0, 0.24, -0.46), near);
    at.x += 0.03 * Math.sin(t * 1.3);
    at.y += 0.02 * Math.sin(t * 1.9);
    bend(this.neck, bones.Hode, group.localToWorld(at), smooth(t, LEGS - 0.8, LEGS + 0.4), 0.35);
    // Det ser på beina og så på deg, med hodet på skakke.
    const eye = V(0.1, -0.6, -1.05).lerp(V(0, 0, 0), smooth(t, YOU, YOU + 0.35));
    if (t < LEGS) eye.lerpVectors(V(1, -0.2, -1), V(0.1, -0.6, -1.05), come);
    const tilt = 0.42 * smooth(t, YOU + 0.3, YOU + 1.1) * (1 - smooth(t, RAISE + 0.6, RAISE + 1.4)) - 0.3 * near;
    group.localToWorld(eye);
    bones.Hode.getWorldPosition(b);
    matrix.lookAt(eye, b, c.set(0, 1, 0));
    const look = new THREE.Quaternion().setFromRotationMatrix(matrix).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), tilt));
    const now = bones.Hode.getWorldQuaternion(new THREE.Quaternion());
    setWorld(bones.Hode, now.slerp(look.multiply(this.straight), smooth(t, 1.4, LEGS)));

    // Kjeven siger opp mens det puster på deg.
    if (bones.Kjeve) bones.Kjeve.quaternion.multiply(q.setFromAxisAngle(a.set(1, 0, 0), -0.75 * smooth(t, CLOSE + 0.2, CUT)));

    // Saga løftes så du ser den, og senkes mot beina.
    const lift = smooth(t, RAISE, RAISE + 1.1);
    if (lift > 0) {
      const low = smooth(t, LOWER, LOWER + 2.2);
      const saw = V(0.52, 0.02, -1.35).lerp(V(0.2, -0.24, -1.0), low);
      saw.y += 0.008 * Math.sin(t * 40) * lift;
      const goal = group.localToWorld(saw);
      const axis = V(0.25, 0, 1).normalize().applyQuaternion(group.getWorldQuaternion(new THREE.Quaternion()));
      for (let i = 0; i < 3; i++) {
        bend(this.arm, bones.Sag, goal, lift, 0.7);
        bones.Sag.getWorldQuaternion(q);
        a.set(0, 1, 0).applyQuaternion(q);
        const turn = new THREE.Quaternion().setFromUnitVectors(a, a.dot(axis) < 0 ? axis.clone().negate() : axis);
        const hand = bones.HåndL.getWorldQuaternion(new THREE.Quaternion());
        setWorld(bones.HåndL, hand.premultiply(new THREE.Quaternion().slerp(turn, lift)));
      }
    }
    this.spin = Math.min(40, (this.spin ?? 0) + (t > RAISE + 0.8 ? delta * 16 : 0));
    this.blade = ((this.blade ?? 0) + this.spin * delta) % (2 * Math.PI);
    bones.Sag.quaternion.multiply(q.setFromAxisAngle(a.set(0, 1, 0), this.blade));
  }

  stop() {
    this.gone = true;
    this.fright.hush();
    this.figure?.dispose();
  }
}
