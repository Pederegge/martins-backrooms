// Skjoldet til vakten i arenaen. Forfra tar det alt, til plankene er slått av. Når vakten stikker, må skjoldet til side, og da kommer du til.
import * as THREE from 'three';
import { litMaterial, loadFigure } from './figur.js';

const PLANKS = 5;
const PIECES = 16;    // hver planke er delt i to, se verktoy/lag_skjold.py
const ORDER = [0, 4, 1, 3, 2]; // plankene ryker utenfra og innover
const COVER = 1.15;   // så langt til siden for vakten dekker det, i radianer

const [from, to, way, turn, own] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion()];

// Dreier et ledd så det neste peker mot target. much er hvor mye av veien.
function aim(bone, next, target, much) {
  bone.getWorldPosition(from);
  next.getWorldPosition(way).sub(from).normalize();
  to.copy(target).sub(from).normalize();
  turn.setFromUnitVectors(way, to);
  bone.parent.getWorldQuaternion(own);
  // Dreiningen er i verden, og må gjøres om til leddets eget rom.
  turn.premultiply(own.clone().invert()).multiply(own);
  bone.quaternion.slerp(turn.multiply(bone.quaternion), much);
}

// Hvilken vei fingrene peker fra håndleddet, i håndens eget rom. Figuren har ingen egne ledd i fingrene.
function pointing(figure, name) {
  const sum = new THREE.Vector3();
  for (const mesh of figure.meshes) {
    const at = mesh.skeleton?.bones.findIndex((b) => b.name === name) ?? -1;
    if (at < 0) continue;
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const own = new THREE.Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[at], mesh.bindMatrix);
    for (let i = 0; i < position.count; i += 3) {
      if (skinIndex.getX(i) === at && skinWeight.getX(i) > 0.8) sum.add(way.fromBufferAttribute(position, i).applyMatrix4(own));
    }
  }
  return sum.normalize();
}

const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));

// Bulkene i treet og jernet, og blankt metall. Delene som er slått av, samles i ett punkt.
function worn(shader) {
  Object.assign(shader.uniforms, this.extra);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\nattribute vec2 uv1;\nuniform float uGone[${PIECES}];\nvarying vec3 vAlong;`)
    .replace('#include <fog_vertex>', '#include <fog_vertex>\nvAlong = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (uGone[int(uv1.x + 0.5)] > 0.5) transformed = vec3(0.0);');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform sampler2D uForm;\nvarying vec3 vAlong;')
    .replace('six = vSix;', `six = vSix;
        vec3 form = texture2D(uForm, vMapUv).rgb;
        vec2 slope_ = (form.xy - 0.5) * 2.0;
        vec3 side_ = normalize(vAlong - wN * dot(vAlong, wN)), up_ = cross(wN, side_);
        wN = normalize(wN + (side_ * slope_.x + up_ * slope_.y) * 1.25);
        vec3 own_ = wN * wN;
        six = own_.x * (wN.x > 0.0 ? uSix[0] : uSix[1]) + own_.y * (wN.y > 0.0 ? uSix[2] : uSix[3]) + own_.z * (wN.z > 0.0 ? uSix[4] : uSix[5]);`)
    .replace('vec3 sheen = vec3(0.0);', `vec3 sheen = vec3(0.0);
        if (form.z > 0.03) {
          vec3 eye_ = normalize(vView), r_ = reflect(eye_, wN), rr_ = r_ * r_;
          vec3 room_ = rr_.x * (r_.x > 0.0 ? uSix[0] : uSix[1]) + rr_.y * (r_.y > 0.0 ? uSix[2] : uSix[3]) + rr_.z * (r_.z > 0.0 ? uSix[4] : uSix[5]);
          float out_ = 1.0 - max(-dot(eye_, wN), 0.0);
          sheen += form.z * room_ * (0.10 + 0.5 * out_ * out_ * out_);
        }`);
}

export class Shield {
  // figure er vakten som bærer det. Skjoldet får det samme lyset som den.
  constructor(figure) {
    this.group = new THREE.Group();
    this.group.visible = false;
    this.gone = { value: new Float32Array(PIECES) };
    this.aside = 0;  // 0 er foran kroppen, 1 er til side
    this.kick = 0;   // støtet når du treffer det
    this.arm = new THREE.Vector3();
    this.face = new THREE.Vector3();
    this.grip = new THREE.Vector3();
    this.figure = figure;
    this.ready = loadFigure('./figurer/skjold.glb').then((file) => {
      const from = file.scene.getObjectByName('Skjold');
      const look = from.userData.original ??= from.material;
      const form = look.normalMap;
      form.colorSpace = THREE.NoColorSpace;
      look.map.anisotropy = form.anisotropy = 4;
      const extra = worn.bind({ extra: { uGone: this.gone, uForm: { value: form } } });
      Object.defineProperty(extra, 'name', { value: 'skjold' });
      const plain = { uSkin: { value: 0 }, uDried: { value: 0 }, uWet: { value: 0 }, uSpots: { value: 0 }, uCut: { value: 0 } };
      this.mesh = new THREE.Mesh(from.geometry, litMaterial(look, { ...figure.uniforms, ...plain }, extra));
      this.group.add(this.mesh);
    }).catch(console.error);
  }

  // left er hvor mange slag det tåler ennå, av whole.
  wear(left, whole) {
    const gone = left > 0 ? Math.min(PLANKS - 1, Math.floor(((whole - left) / whole) * PLANKS)) : PLANKS;
    // Resten av planken nederst blir hengende i båndet.
    for (let i = 0; i < PLANKS; i++) this.gone.value[i + 1] = ORDER.indexOf(i) < gone ? 1 : 0;
  }

  // Er det mellom deg og vakten nå? turn er veien vakten ser, og x og z er der slaget kommer fra.
  covers(hunter, x, z) {
    return this.aside < 0.5 && Math.abs(wrap(Math.atan2(x - hunter.x, z - hunter.z) - hunter.turn)) < COVER;
  }

  update(delta, { root, bones, open, shown }) {
    const { group } = this;
    const { OverarmL: upper, UnderarmL: arm, HåndL: hand } = bones;
    const head = bones.Munn ?? bones.Hode;
    group.visible = shown;
    if (!shown) return;
    this.aside += ((open ? 1 : 0) - this.aside) * (1 - Math.exp(-(open ? 14 : 5) * delta));
    this.kick *= Math.exp(-11 * delta);
    // Det sitter på venstre underarm. Vakten går framoverbøyd, så skjoldet står foran hodet når den dekker seg, med øynene over kanten.
    root.worldToLocal(arm.getWorldPosition(this.arm));
    root.worldToLocal(head.getWorldPosition(this.face));
    const a = this.aside;
    group.position.set(
      THREE.MathUtils.lerp(this.face.x + 0.06, this.arm.x + 0.12, a),
      THREE.MathUtils.lerp(Math.max(0.5, this.face.y - 0.42), this.arm.y, a),
      THREE.MathUtils.lerp(this.face.z + 0.26, this.arm.z + 0.05, a) - 0.14 * this.kick,
    );
    group.rotation.set(-0.12 - 0.35 * this.kick, 0.12 + 1.15 * a, 0.06 + 0.2 * this.kick);
    // Underarmen ligger på tvers bak plankene, som i en reim.
    if (!delta) return;
    aim(upper, arm, group.localToWorld(this.grip.set(0.4, -0.12, -0.3)), 0.95 * (1 - a));
    aim(arm, hand, group.localToWorld(this.grip.set(-0.35, 0.02, -0.14)), 0.95 * (1 - a));
    // Hånden bøyes ned langs baksiden av plankene, ellers stikker klørne gjennom dem.
    if (this.fingers?.of !== hand) this.fingers = { of: hand, way: pointing(this.figure, hand.name) };
    if (!this.fingers.way.lengthSq()) return;
    hand.getWorldQuaternion(own);
    to.set(0.9, -1, -0.5).normalize().transformDirection(group.matrixWorld).applyQuaternion(own.invert());
    turn.setFromUnitVectors(this.fingers.way, to);
    hand.quaternion.multiply(own.identity().slerp(turn, 0.95 * (1 - a)));
  }

  dispose() { this.mesh?.material.dispose(); }
}
