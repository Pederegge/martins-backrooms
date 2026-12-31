// Reprisen som film: helten, monstrene, kameraet og effektene, satt opp på nytt i den ekte arenaen etter en ferdig plan.
// Spillet sier bare hva som skjedde. Så spilles det av av din egen ape, med ditt eget sverd, tegnet bilde for bilde. Brukes på mobil og PC, aldri i brillene.
// Take er selve maskineriet. Oppleggene ligger i filmer/, se enfinger.js.
import * as THREE from 'three';
import { Figure, loadFigure, looseHead } from '../monstre/figur.js';
import { swordMesh } from '../monstre/klinge.js';
import { aim, fistAt, PlayerBody, setWorld } from '../monstre/kropp.js';

export const V = (...a) => new THREE.Vector3(...a);
export const { clamp, lerp, smoothstep: smooth } = THREE.MathUtils;
const Q = () => new THREE.Quaternion();
const [q, r] = [Q(), Q()];
const up = V(0, 1, 0);

// Et spor med punkter [tid, verdi, hvordan den kommer dit]. Verdien er et tall eller en liste med tall.
const EASES = { line: (k) => k, soft: (k) => k * k * (3 - 2 * k), out: (k) => 1 - (1 - k) ** 3, in: (k) => k ** 3, snap: (k) => 1 - (1 - k) ** 5, hold: () => 0 };
export function track(keys) {
  const list = keys.map(([t, v, ease = 'soft']) => [t, Array.isArray(v) ? v : [v], ease]);
  return (t) => {
    let i = 0;
    while (i < list.length - 2 && t >= list[i + 1][0]) i++;
    const [a, b] = [list[i], list[Math.min(i + 1, list.length - 1)]];
    const k = b[0] > a[0] ? EASES[b[2]](clamp((t - a[0]) / (b[0] - a[0]), 0, 1)) : 1;
    const v = a[1].map((x, n) => lerp(x, b[1][n], k));
    return v.length > 1 ? v : v[0];
  };
}
// Myk bue gjennom punktene, med jevn fart forbi hvert av dem.
export function curve(keys) {
  const slope = keys.map(([t, v], i) => {
    const [p, n] = [keys[Math.max(0, i - 1)], keys[Math.min(keys.length - 1, i + 1)]];
    return v.map((_, c) => (n[0] > p[0] ? (n[1][c] - p[1][c]) / (n[0] - p[0]) : 0));
  });
  return (t) => {
    let i = 0;
    while (i < keys.length - 2 && t >= keys[i + 1][0]) i++;
    const [[ta, a], [tb, b]] = [keys[i], keys[i + 1]];
    const d = tb - ta;
    const k = clamp((t - ta) / d, 0, 1);
    const [k2, k3] = [k * k, k * k * k];
    return a.map((x, c) => x * (2 * k3 - 3 * k2 + 1) + slope[i][c] * d * (k3 - 2 * k2 + k) + b[c] * (-2 * k3 + 3 * k2) + slope[i + 1][c] * d * (k3 - k2));
  };
}

// Lyset på figurene i filmen: litt fra alle kanter, og to sterke lamper som står der kameraet trenger dem.
export class FilmLight {
  constructor() { this.round = [0.2, 0.17, 0.2]; this.above = [0.16, 0.18, 0.3]; this.lamps = []; }

  at(x, y, z, nx, ny) { return new Float32Array(10).map((_, i) => (i < 3 ? this.round[i] + this.above[i] * (0.5 + 0.5 * ny) : 0)); }

  strongest() { return this.lamps; }
}

// Helten. Kroppen er den samme som i spillet, men stillingen kommer fra filmen: midten av kroppen, hvor den er vendt, ryggen, hodet, hendene og føttene.
export class Star {
  constructor(file, light, { ape, sword = null, legs = true }) {
    this.body = new PlayerBody(file, light, { guest: true, legs, ape });
    this.stumps = !legs; // slik apen er i spillet etter romvesenene
    this.root = new THREE.Group();
    this.root.add(this.body.root);
    this.sword = sword ?? swordMesh();
    this.sword.root.visible = true;
    this.root.add(this.sword.root);
    const { bones, root } = this.body.figure;
    root.updateWorldMatrix(true, true);
    this.feet = Object.fromEntries(['L', 'R'].map((s) => [s, bones[`Fot${s}`].getWorldQuaternion(Q())]));
    this.legs = Object.fromEntries(['L', 'R'].map((s) => [s, [bones[`Legg${s}`].position.clone(), bones[`Fot${s}`].position.clone()]]));
    this.tip = V(); this.hilt = V();
  }

  // Beinet når ned til foten. Kneet peker mot knee, og strekker seg beinet lenger enn det er, blir det litt lengre.
  leg(side, foot, knee, turn) {
    const { bones } = this.body.figure;
    const [hip, shin, sole] = ['Lår', 'Legg', 'Fot'].map((n) => bones[n + side]);
    shin.position.copy(this.legs[side][0]); sole.position.copy(this.legs[side][1]);
    hip.updateWorldMatrix(true, true);
    const from = hip.getWorldPosition(V());
    let [l1, l2] = [from.distanceTo(shin.getWorldPosition(V())), shin.getWorldPosition(V()).distanceTo(sole.getWorldPosition(V()))];
    const way = foot.clone().sub(from);
    const more = clamp(way.length() / (l1 + l2 - 0.012), 1, 1.35);
    if (more > 1) { shin.position.multiplyScalar(more); sole.position.multiplyScalar(more); l1 *= more; l2 *= more; hip.updateWorldMatrix(false, true); }
    const far = clamp(way.length(), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.004);
    way.normalize();
    const out = knee.clone().addScaledVector(way, -knee.dot(way)).normalize();
    const cos = clamp((l1 * l1 + far * far - l2 * l2) / (2 * l1 * far), -1, 1);
    aim(hip, out.multiplyScalar(Math.sqrt(1 - cos * cos)).addScaledVector(way, cos).normalize());
    aim(shin, from.addScaledVector(way, far).sub(shin.getWorldPosition(V())).normalize());
    setWorld(sole, turn.clone().multiply(this.feet[side]));
  }

  // p: at (midten av hofta), turn (rundt, forover, sidelengs), spine og chest (forover, rundt, sidelengs), head (likt), mood, look,
  // hands {L, R} {at, way, thumb, hold, point}, blade (dit spissen peker), edge, feet {L, R} {at, way, tip}. Alt i meter, i filmens egne akser.
  pose(dt, p, eye) {
    const { body } = this;
    const { figure, root } = body;
    const { bones } = figure;
    const turn = Q().setFromEuler(new THREE.Euler(p.turn[1], p.turn[0], p.turn[2], 'YXZ'));
    root.scale.setScalar(1);
    root.quaternion.copy(turn);
    root.position.set(0, -0.12, 0).applyQuaternion(turn).add(p.at);
    figure.play('Stå');
    figure.update(dt, eye);
    body.tick = dt; body.clock = (body.clock ?? 0) + dt; body.turn = p.turn[0];
    body.alive.mood = p.mood;
    body.alive.wait = p.blink ? 0 : 9;
    root.updateWorldMatrix(true, true);
    body.alive.update(dt, { eye: p.look });
    const bend = (name, [x, y, z]) => bones[name].quaternion.multiply(q.setFromEuler(new THREE.Euler(x, y, z, 'YXZ')));
    bend('Rygg', p.spine); bend('Bryst', p.chest); bend('Hode', p.head);
    root.updateWorldMatrix(true, true);
    // Uten bein svinger stubbene litt etter kroppen.
    if (this.stumps) for (const s of ['L', 'R']) bones[`Lår${s}`].quaternion.multiply(q.setFromAxisAngle(V(1, 0, 0), p.swing?.[s] ?? 0));
    else for (const s of ['L', 'R']) {
      const f = p.feet[s];
      this.leg(s, f.at, f.knee, f.turn ?? Q().setFromEuler(new THREE.Euler(f.tip ?? 0, f.yaw ?? p.turn[0], 0, 'YXZ')));
    }
    const { L, R } = p.hands;
    // Sverdet ligger i neven langs tommelen, slik det gjør i spillet.
    const thumb = p.blade.clone().normalize();
    const fingers = p.edge.clone().addScaledVector(thumb, -p.edge.dot(thumb)).normalize();
    const right = { position: R.at, direction: fingers, up: thumb, fingers, thumb, hold: 1, elbow: R.elbow };
    body.reach('R', right, 1);
    const { root: blade } = this.sword;
    blade.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fingers, thumb, V().crossVectors(fingers, thumb)));
    right.position = bones.HåndR.getWorldPosition(V());
    fistAt('R', right, fingers, thumb, 1, blade.position).addScaledVector(thumb, 0.055);
    this.sword.update(dt, p.power ?? 1, p.flash ?? 0);
    blade.updateMatrixWorld(true);
    this.hilt.copy(blade.position).addScaledVector(thumb, 0.05);
    this.tip.copy(blade.position).addScaledVector(thumb, 0.05 + this.sword.length);
    if (L.grip) { // begge hendene på skaftet
      const at = blade.position.clone().addScaledVector(thumb, -0.13).addScaledVector(fingers, -0.07);
      body.reach('L', { position: at, direction: fingers, up: thumb, fingers, thumb, hold: 1, elbow: L.elbow }, 1);
    } else {
      const way = L.way.clone().normalize();
      const top = L.thumb.clone().addScaledVector(way, -L.thumb.dot(way)).normalize();
      body.reach('L', { position: L.at, direction: way, up: top, fingers: way, thumb: top, hold: L.hold ?? 0.2, elbow: L.elbow }, 1);
      if (L.point) this.point(L.point);
    }
    root.updateWorldMatrix(true, true);
  }

  // Apene har alle fingrene i ett. Da er det hele hånden som peker, med tommelen lagt inn.
  point(much) { for (const { bone, angle, axis, home } of this.body.curls.L) bone.quaternion.setFromAxisAngle(axis, bone.name.startsWith('Tommel') ? angle * much : 0).multiply(home); }

  dispose() { this.root.removeFromParent(); this.body.dispose(); }
}

// Et monster som kan kuttes, stå helt stille, se på seg selv og velte som en planke. feet er der det står.
export class Victim {
  constructor(file, light, { size, x, z, y = 0 }) {
    this.figure = new Figure(file, light, { own: true, wet: 1 });
    this.root = new THREE.Group();
    this.root.add(this.figure.root);
    this.root.position.set(x, y, z);
    this.figure.root.scale.setScalar(size);
    Object.assign(this, { size, home: V(x, y, z), head: null, fall: null, nod: [0, 0, 0] });
  }

  // turn er dit det ser. lift er hvor høyt det er i hoppet, og lean hvor mye det heller bakover (under null er forover).
  pose(dt, { clip = 'Stå', speed = 1, fade = 0.12, turn = 0, lift = 0, slide = 0, lean = 0, roll = 0, nod = this.nod, gap = 0 }, eye) {
    const { figure, root } = this;
    root.position.copy(this.home).add(V(0, lift, slide));
    root.rotation.set(-lean, 0, roll, 'YXZ');
    figure.root.rotation.set(0, turn, 0);
    figure.play(clip, { speed, fade });
    root.updateMatrixWorld(true);
    figure.spot = this.home;
    figure.update(dt, eye);
    const { Hode } = figure.bones;
    Hode.quaternion.multiply(q.setFromEuler(new THREE.Euler(nod[0], nod[1], nod[2], 'YXZ')));
    if (gap) Hode.position.addScaledVector(up, gap);
    root.updateMatrixWorld(true);
  }

  neck(out = V()) { return this.figure.bones.Hode.getWorldPosition(out); }

  // Hodet blir en egen ting som kan hoppe og trille.
  // Med two lages det både med kjeven igjen og med den åpen, agape.
  behead(scene, two = false) {
    if (this.head) return this.head;
    this.root.updateMatrixWorld(true);
    if (two) {
      const jaw = this.figure.bones.Kjeve;
      jaw.quaternion.multiply(q.setFromAxisAngle(V(1, 0, 0), 0.25)); this.root.updateMatrixWorld(true);
      this.agape = looseHead(this.figure);
      scene.add(this.agape, ...this.agape.userData.meshes);
      jaw.quaternion.multiply(q.setFromAxisAngle(V(1, 0, 0), -0.45)); this.root.updateMatrixWorld(true);
    }
    const bone = looseHead(this.figure);
    this.figure.uniforms.uCut.value = 1;
    scene.add(bone, ...bone.userData.meshes);
    return this.head = bone;
  }

  dispose() { this.root.removeFromParent(); for (const head of [this.head, this.agape]) { head?.userData.meshes.forEach((o) => { o.removeFromParent(); o.geometry.dispose(); }); head?.removeFromParent(); } this.figure.dispose(); }
}

export const loadVictims = (names) => Promise.all(names.map((n) => loadFigure(new URL(`../monstre/figurer/${n}.glb`, import.meta.url).href)));

// Kameraet: hvert bilde har utsnitt, sted og blikk ved start og slutt, i filmens egne akser.
export function shoot(camera, shot, t, origin) {
  const k = shot.still ? 0 : (shot.ease ?? EASES.soft)(clamp((t - shot.from) / ((shot.until ?? shot.to) - shot.from), 0, 1));
  const at = shot.path ? shot.path(t) : shot.at.map((v, i) => lerp(v, (shot.at2 ?? shot.at)[i], k));
  const to = shot.aim ? shot.aim(t) : shot.look.map((v, i) => lerp(v, (shot.look2 ?? shot.look)[i], k));
  camera.fov = shot.fov2 ? lerp(shot.fov, shot.fov2, k) : shot.fov;
  camera.position.set(...at).add(origin);
  camera.up.set(0, 1, 0);
  camera.lookAt(V(...to).add(origin));
  const roll = shot.roll?.(t) ?? 0;
  if (roll) camera.rotateZ(roll);
  const shake = shot.shake?.(t) ?? 0;
  if (shake) camera.position.add(V(0.35 * Math.sin(t * 61), Math.sin(t * 83), 0).multiplyScalar(shake));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}
export const eased = EASES;
