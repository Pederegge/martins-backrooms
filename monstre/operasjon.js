// Monster 2 i scenen der romvesenene tar beina dine. Det drar seg inn, lener seg tungt over benken, får ikke start på saga,
// ser på deg, holder fast leggen din, og venter lenge før det begynner. Så blir det svart. Kuttet vises aldri.
//
// Rommet: origo er øynene dine, og du ser mot minus Z. Benken ligger 0,66 under, og gulvet 1,24 under.
import * as THREE from 'three';
import { Figure, loadFigure } from './figur.js';
import { bendArm } from './kropp.js';
import { Fright } from './stemme.js';

const FILE = './figurer/monster-sag.glb';
const FLOOR = -1.24;
const SIZE = 1.22;
export const CUT = 23; // da blir det svart, i sekunder etter at det kom inn
// Når ting skjer.
const [IN, THERE, LEAN, FACE, COUGH, DEAD, STARE, GRAB, START, LOW, BACK, CLOSE] = [0.2, 4.6, 5.0, 7.2, 8.4, 10.0, 10.5, 11.6, 14.4, 17.6, 19.2, 20.2];
const STAND = [0.86, -1.24];           // der det står, på høyre side av benken
const EDGE = [0.40, -0.60, -0.93];     // støttehånden på benkekanten
const LEG = [-0.10, -0.545, -0.82];    // og rundt venstre legg

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const V = (...a) => new THREE.Vector3(...a);
const [a, b, c] = [V(), V(), V()];
const [q, r] = [new THREE.Quaternion(), new THREE.Quaternion()];
const matrix = new THREE.Matrix4();
const turn = (x, y, z, angle) => new THREE.Quaternion().setFromAxisAngle(V(x, y, z).normalize(), angle);

// Et punkt som går fra sted til sted. Hvert steg er [når det begynner, når det er framme, x, y, z].
function route(t, steps) {
  const at = V(...steps[0].slice(2));
  for (const [from, to, ...place] of steps.slice(1)) at.lerp(a.set(...place), smooth(t, from, to));
  return at;
}

// Et dunk som får kroppen til å gi etter og svinge seg rolig ned igjen.
const thud = (t, when) => (t < when ? 0 : Math.exp(-(t - when) * 5) * Math.sin((t - when) * 16));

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
  // motor er hvor fort saga går, grip hvor hardt det holder leggen din, og close hvor nær ansiktet er. Alt fra 0 til 1.
  constructor(group, context, { light = null, onCut = () => {} } = {}) {
    Object.assign(this, { group, onCut });
    this.time = this.motor = this.grip = this.close = 0;
    this.lamp = 1; // hvor sterkt lampa lyser på det, fra 0 til 1
    this.done = false;
    this.fright = new Fright(context);
    this.cues = [
      [0.4, 'tramp', 0.45, 0.6], [1.5, 'tramp', 0.55, 0.6], [2.6, 'tramp', 0.65, 0.5], [3.7, 'tramp', 0.7, 0.4], [4.7, 'mumle', 0.4, 0.4],
      [LEAN + 0.45, 'dunk', 0.8, 0.3], [6.4, 'pustnær', 0.5, 0.1], [DEAD + 0.05, 'knurr', 0.5, 0.2], [STARE + 0.4, 'pustnær', 0.6, 0],
      [GRAB + 0.3, 'dunk', 0.9, -0.1], [GRAB + 0.35, 'knas', 0.35, -0.1], [13.2, 'mumle', 0.5, 0.1], [LOW + 0.5, 'pustnær', 0.6, 0.1],
      [CLOSE + 0.4, 'pustnær', 0.9, -0.3], [CLOSE + 1.5, 'mumle', 0.6, 0.1], [CLOSE + 2.1, 'pustnær', 1, 0.3],
    ];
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
    this.pose = Object.values(bones);
  }

  // Vrir en knokkel i rommets egne retninger.
  twist(bone, turned) {
    const room = this.group.getWorldQuaternion(new THREE.Quaternion());
    const now = bone.getWorldQuaternion(new THREE.Quaternion());
    setWorld(bone, now.premultiply(room.clone().multiply(turned).multiply(room.invert())));
  }

  // Bøyer en arm mot et sted, mer eller mindre.
  arm(side, much, place) {
    if (much <= 0) return;
    const { bones } = this.figure;
    const chain = [`Overarm${side}`, `Underarm${side}`, `Hånd${side}`].map((n) => bones[n]);
    const before = chain.map((o) => o.quaternion.clone());
    place();
    chain.forEach((o, i) => { const wanted = o.quaternion.clone(); o.quaternion.copy(before[i]).slerp(wanted, much); });
    chain[0].updateWorldMatrix(false, true);
  }

  update(delta) {
    if (this.gone || this.done) return;
    this.time += delta;
    const t = this.time;
    while (this.cues.length && t >= this.cues[0][0]) this.fright.play(...this.cues.shift().slice(1));
    if (t >= CUT) {
      this.done = true;
      this.motor = 1;
      if (this.figure) this.figure.root.visible = false;
      this.fright.hush();
      this.onCut();
      return;
    }
    // Saga hoster to ganger og dør. Så er det stille. Neste gang tar den.
    const cough = (at, long, loud) => loud * smooth(t, at, at + 0.12) * (1 - smooth(t, at + long * 0.5, at + long));
    this.motor = Math.max(cough(COUGH, 0.55, 0.35), cough(COUGH + 0.8, 0.8, 0.55), smooth(t, START, START + 1.6) * (0.92 + 0.08 * Math.sin(t * 5)));
    this.grip = smooth(t, GRAB + 0.25, GRAB + 0.6);
    this.close = smooth(t, CLOSE, CLOSE + 1.5);
    if (!this.figure) return;
    const { figure, group, close } = this;
    const { root, bones } = figure;
    // Alt settes tilbake til slik bevegelsen fra Blender ville hatt det, før den går videre.
    for (const [bone, home] of this.kept ?? []) bone.quaternion.copy(home);

    const come = smooth(t, IN, THERE);
    const lean = smooth(t, LEAN, LEAN + 1.7);
    const breath = Math.sin(t * 1.9);
    const weight = 0.5 * thud(t, LEAN + 0.45) + thud(t, GRAB + 0.3);
    // Det drar seg inn i bakkant og rundt til siden av benken. For hvert tak gir det et rykk.
    const pull = come + 0.02 * Math.sin(come * Math.PI * 8) * (1 - come);
    root.visible = t > IN;
    root.position.set(mix(3.0, STAND[0], smooth(pull, 0, 0.8)) - 0.14 * lean, FLOOR - 0.03 * weight + 0.006 * breath, mix(-2.9, STAND[1], pull ** 1.6) + 0.04 * close);
    root.rotation.set(0, mix(-1.35, -1.12, come) + 0.10 * close + 0.02 * Math.sin(t * 0.7), 0);
    figure.play(come < 0.985 ? 'Gå' : 'Stå', { speed: come < 0.985 ? 0.7 : 0.6, fade: 0.6 });
    figure.uniforms.uTorch.value = 0.35 * this.lamp + 1.1 * close;
    figure.uniforms.uUnder.value = 0.8 * close;
    group.updateWorldMatrix(true, false);
    root.getWorldPosition(figure.spot);
    figure.update(delta, figure.spot);
    this.kept = this.pose.map((bone) => [bone, bone.quaternion.clone()]);
    root.updateWorldMatrix(true, true);

    // Overkroppen legger seg framover, med hele tyngden på armen. Ryggen hever seg når det puster.
    const way = root.rotation.y;
    const over = (angle) => turn(Math.cos(way), 0, -Math.sin(way), angle);
    this.twist(bones.Rygg, over(0.30 * lean + 0.04 * weight + 0.015 * breath));
    this.twist(bones.Bryst, over(0.26 * lean + 0.10 * close + 0.06 * weight + 0.02 * breath));

    // Hodet: ned til føttene, sakte oppover beina, opp til deg, bort på saga som ikke vil, tilbake til deg, ned til leggen, og til slutt helt inntil.
    const at = route(t, [[0, 0, 0.35, 0.12, -1.35], [LEAN, LEAN + 1.4, 0.08, -0.10, -1.12], [LEAN + 1.1, FACE + 0.6, 0.10, 0.10, -0.86], [COUGH, COUGH + 0.5, 0.20, 0.12, -0.92],
      [STARE, STARE + 0.7, 0.04, 0.10, -0.80], [GRAB, GRAB + 0.7, 0.02, -0.08, -0.98], [GRAB + 1.5, GRAB + 2.5, 0.06, 0.12, -0.90], [START + 0.6, START + 2.6, 0.02, 0.10, -0.92], [CLOSE, CLOSE + 1.6, 0.0, 0.17, -0.70], [CLOSE + 1.5, CUT, 0.0, 0.17, -0.60]]);
    at.x += 0.012 * Math.sin(t * 1.3);
    at.y += 0.012 * breath - 0.03 * weight;
    bend(this.neck, bones.Hode, group.localToWorld(at), smooth(t, LEAN - 1.4, LEAN + 0.6), 0.35);
    const eye = route(t, [[0, 0, 0.0, -0.4, -0.9], [LEAN, LEAN + 0.8, -0.1, -0.5, -1.05], [LEAN + 1.0, FACE - 0.2, 0, -0.45, -0.4], [FACE - 0.2, FACE + 0.2, 0, 0, 0], [COUGH - 0.1, COUGH + 0.2, 0.5, -0.05, -0.6],
      [STARE, STARE + 0.25, 0, 0, 0], [GRAB - 0.1, GRAB + 0.2, ...LEG], [GRAB + 1.6, GRAB + 1.9, 0, 0, 0], [START - 0.1, START + 0.2, 0.4, -0.1, -0.6], [START + 1.6, START + 2.0, 0, 0, 0]]);
    const tilt = 0.45 * smooth(t, STARE + 0.4, STARE + 1.0) * (1 - smooth(t, GRAB - 0.2, GRAB + 0.2)) - 0.35 * smooth(t, LOW, LOW + 1.2) * (1 - smooth(t, CLOSE, CLOSE + 1)) + 0.22 * smooth(t, CLOSE + 1.4, CUT);
    group.localToWorld(eye);
    bones.Hode.getWorldPosition(b);
    matrix.lookAt(eye, b, c.set(0, 1, 0));
    const look = new THREE.Quaternion().setFromRotationMatrix(matrix).multiply(turn(0, 0, 1, tilt));
    const now = bones.Hode.getWorldQuaternion(new THREE.Quaternion());
    setWorld(bones.Hode, now.slerp(look.multiply(this.straight), smooth(t, 1.4, THERE)));
    // Kjeven skjelver når det puster på deg.
    bones.Kjeve?.quaternion.multiply(turn(1, 0, 0, JAW * (0.12 * Math.max(0, breath) + 0.55 * close * (0.7 + 0.3 * Math.sin(t * 2.6)))));

    // Høyre arm: først i benkekanten, så rundt leggen din.
    const room = group.getWorldQuaternion(new THREE.Quaternion());
    const facing = way + Math.atan2(2 * (room.y * room.w + room.x * room.z), 1 - 2 * (room.y * room.y + room.x * room.x));
    const lift = Math.sin(Math.PI * smooth(t, GRAB - 0.5, GRAB + 0.3));
    this.arm('R', smooth(t, LEAN - 0.1, LEAN + 0.45), () => {
      const move = smooth(t, GRAB - 0.5, GRAB + 0.3);
      const spot = V(...EDGE).lerp(V(...LEG), move);
      spot.y += 0.055 + 0.16 * lift;
      bendArm(bones, 'R', { position: group.localToWorld(spot), direction: V(-0.9, -0.42 - 0.2 * move, 0.12).normalize().applyQuaternion(room), elbow: V(0.35, 0.7, -0.6).applyQuaternion(room) }, facing);
    });

    // Venstre arm: saga løftes så du ser den, senkes sakte mot lårene, står der, og trekkes litt opp igjen.
    const raise = smooth(t, COUGH - 0.9, COUGH);
    this.arm('L', raise, () => {
      // Bladet er 0,23 i radius, og halsen står i en bue like bak. Derfor holdes saga alltid nærmere deg enn halsen.
      const saw = route(t, [[0, 0, 0.42, -0.10, -0.46], [DEAD, DEAD + 0.8, 0.46, -0.20, -0.43], [START - 0.3, START + 0.6, 0.38, -0.14, -0.40], [START + 1.6, LOW, 0.06, -0.20, -0.52], [LOW + 0.9, BACK, 0.24, -0.25, -0.38], [CLOSE + 0.6, CUT, 0.34, -0.24, -0.38]]);
      saw.x += 0.004 * this.motor * Math.sin(t * 61);
      saw.y += 0.006 * this.motor * Math.sin(t * 47) + 0.05 * thud(t, COUGH + 0.05) + 0.06 * thud(t, COUGH + 0.85);
      const goal = group.localToWorld(saw);
      const axis = V(0.25, 0.1, 1).normalize().applyQuaternion(room);
      const hand = goal.clone();
      for (let i = 0; i < 4; i++) {
        bendArm(bones, 'L', { position: hand, direction: V(-0.75, -0.55, 0.1).normalize().applyQuaternion(room), elbow: V(0.8, 0.45, 0.3).applyQuaternion(room) }, facing);
        bones.Sag.getWorldQuaternion(q);
        a.set(0, 1, 0).applyQuaternion(q);
        const to = new THREE.Quaternion().setFromUnitVectors(a, a.dot(axis) < 0 ? axis.clone().negate() : axis);
        setWorld(bones.HåndL, bones.HåndL.getWorldQuaternion(new THREE.Quaternion()).premultiply(to));
        hand.copy(goal).sub(bones.Sag.getWorldPosition(a)).add(bones.HåndL.getWorldPosition(b));
      }
    });
    this.blade = ((this.blade ?? 0) + 40 * this.motor * delta) % (2 * Math.PI);
    bones.Sag.quaternion.multiply(turn(0, 1, 0, this.blade));
  }

  stop() {
    this.gone = true;
    this.fright.hush();
    this.figure?.dispose();
  }
}

const JAW = 0.8; // så langt opp går kjeven, i radianer
