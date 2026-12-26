// Det som gjør kampen til mer enn å treffe: parering, balanse, svake punkter som lyser, og våpen som slås ut av hendene.
// Et monster åpner seg når du parerer det, treffer det midt i et angrep, eller slår det ut av balanse. Da lyser det i brystet, og et treff der gjør mye mer.
import * as THREE from 'three';
import { litMaterial } from './figur.js';

export const WEAK = 2.5;        // så mange ganger mer gjør et treff i lyset
export const OPEN = 2.0;        // sekunder det er åpent etter en parering eller når det mister balansen
export const LATE = 1.3;        // og etter et tungt slag som bommet
export const WIDE = 0.45;       // så nær lyset må du treffe, i meter for en figur i vanlig størrelse
const POISE = 2;                // så mange slag med sverdet før det mister balansen
const GRAB = 0.26;              // så nær hånden med våpenet må du treffe for å slå det løs
const FLAT = 0.5;               // så mye kan bladet peke opp og likevel regnes som holdt på tvers
const NEAR = 0.55;              // så langt fra linja mellom øynene dine og monsteret kan bladet være
const QUICK = 0.5;              // løftet du sverdet på tvers så kort før slaget, er det en parering og ikke bare en blokk
const SWUNG = 0.28;             // og et sving kan være så gammelt
const HOLDS = 3;                // så mange slag på rad tar sverdet imot før det slukner et øyeblikk
const REST = 2.2;               // sekunder før det tåler ett til
const LIES = 14;                // så lenge ligger et våpen på bakken

export const poiseOf = (kind) => kind.poise ?? (kind.health >= 10 ? 5 : kind.health >= 4 ? 3 : POISE);

// Hvor lyset sitter. bone er knokkelen, og resten er hvor langt fram og opp fra den, i meter for en figur i vanlig størrelse.
const SPOTS = {
  sag: { bone: 'Hals0', ahead: 0.10, up: 0.02 },
  spytter: { bone: 'Bryst', ahead: 0.24, up: 0.16 },
  vanlig: { bone: 'Bryst', ahead: 0.20, up: 0.0 },
};
// Våpnene som kan slås løs: knokkelen de sitter på, og hånden du må treffe.
const ARMS = { kriger: { bone: 'HåndR', mesh: 'Spyd' }, sag: { bone: 'Sag' } };
export const weaponOf = (m) => ARMS[m.kind.figure ?? m.name] ?? null;

const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());

// Stedet du skal treffe.
export function spotOf(m, out) {
  const { bone, ahead, up } = SPOTS[m.kind.figure ?? m.name] ?? SPOTS.vanlig;
  const from = m.figure.bones[bone] ?? m.figure.bones.Bryst;
  if (!from) return out.copy(m.root.position).setY(m.root.position.y + 0.7 * m.kind.size);
  from.getWorldPosition(out);
  out.x += Math.sin(m.hunter.turn) * ahead * m.kind.size;
  out.z += Math.cos(m.hunter.turn) * ahead * m.kind.size;
  out.y += up * m.kind.size;
  return out;
}

// Lyset i brystet. Det skinner gjennom ribbeina, og pulserer rolig.
export class Core {
  constructor(root) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: { uOn: { value: 0 }, uTime: { value: 0 }, uSize: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        uniform float uSize; varying vec2 vAt;
        void main() {
          vAt = position.xy * 2.0;
          vec4 at = viewMatrix * vec4(modelMatrix[3].xyz, 1.0);
          at.xy += position.xy * uSize;
          at.xyz *= 1.0 - min(0.6, 0.3 * uSize / max(0.2, length(at.xyz))); // litt foran huden, så ribbeina ikke skjuler det
          gl_Position = projectionMatrix * at;
        }`,
      fragmentShader: /* glsl */`
        uniform float uOn, uTime; varying vec2 vAt;
        void main() {
          float r = length(vAt);
          float w = atan(vAt.y, vAt.x);
          float beat = 0.85 + 0.15 * sin(uTime * 7.0);
          float core = smoothstep(0.24 * beat, 0.05, r);
          float ray = 0.5 + 0.5 * sin(w * 6.0 + uTime * 0.9) * sin(w * 4.0 - uTime * 0.6);
          float halo = exp(-r * 4.2) * (0.55 + 0.6 * ray) * smoothstep(1.0, 0.6, r);
          // Ringen trekker seg sammen mens tiden går ut.
          float ring = smoothstep(0.045, 0.0, abs(r - mix(0.3, 0.82, uOn))) * 0.55;
          float on = smoothstep(0.0, 0.12, uOn);
          gl_FragColor = vec4((vec3(1.0, 0.62, 0.16) * (halo + ring) + vec3(1.0, 0.9, 0.65) * core) * on * beat, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 6;
    root.add(this.mesh);
  }

  // left går fra 1 når det åpner seg, til 0 når det lukker seg.
  update(delta, left, at, size) {
    const { uniforms } = this.mesh.material;
    this.mesh.visible = left > 0;
    if (!this.mesh.visible) return;
    uniforms.uTime.value += delta;
    uniforms.uOn.value = left;
    uniforms.uSize.value = 0.62 * Math.sqrt(size);
    this.mesh.position.copy(at);
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// Holder du sverdet på tvers foran deg, tar det imot slaget.
export class Guard {
  constructor() { this.reset(); }

  reset() { this.held = 0; this.since = Infinity; this.left = HOLDS; this.idle = 0; }

  update(delta, sword, forward) {
    this.idle += delta;
    if (this.idle > REST && this.left < HOLDS) { this.left++; this.idle = 0; }
    this.since = sword.swinging ? 0 : this.since + delta;
    const up = sword.root.visible && !sword.dead && sword.from && sword.end;
    if (up) b.copy(sword.end).sub(sword.from).normalize();
    this.across = Boolean(up) && Math.abs(b.y) < FLAT && Math.abs(b.x * forward.x + b.z * forward.z) < 0.7;
    this.held = this.across ? this.held + delta : 0;
  }

  // Slaget fra m er framme nå. Svarer med «parert», «blokkert» eller ingenting.
  meets(m, sword, head, forward) {
    if (!sword.root.visible || sword.dead || !sword.from) return null;
    a.set(m.root.position.x - head.x, 0, m.root.position.z - head.z).normalize();
    if (a.x * forward.x + a.z * forward.z < 0.25) return null; // det kommer fra siden eller bakfra
    if (this.since < SWUNG) return 'parert';
    if (!this.across) return null;
    // Bladet må være på tvers av veien slaget kommer, og mellom dere.
    b.copy(sword.end).sub(sword.from).normalize();
    if (Math.abs(b.x * a.x + b.z * a.z) > 0.75) return null;
    c.copy(sword.from).lerp(sword.end, 0.5).sub(head);
    const ahead = c.x * a.x + c.z * a.z;
    if (ahead < 0.1 || Math.hypot(c.x - a.x * ahead, c.z - a.z * ahead) > NEAR || c.y < -0.6 || c.y > 0.45) return null;
    return this.held < QUICK ? 'parert' : 'blokkert';
  }

  // Sverdet tok støyten. Svarer ja når det ble for mye for det.
  spend() {
    this.idle = 0;
    this.left--;
    if (this.left > 0) return false;
    this.left = HOLDS;
    return true;
  }
}

// Traff du hånden som holder våpenet?
export function hitsWeapon(m, sword) {
  const how = m.armed && weaponOf(m);
  const bone = how && m.figure.bones[how.bone];
  return Boolean(bone) && sword.distance(bone.getWorldPosition(c)) < GRAB * m.kind.size;
}

// Delen av figuren som følger én knokkel, som en egen form i knokkelens eget rom.
const shapes = new WeakMap();
function partOf(mesh, name) {
  const { geometry, skeleton } = mesh;
  if (shapes.has(geometry)) return shapes.get(geometry);
  const at = skeleton.bones.findIndex((o) => o.name === name);
  const { skinIndex, skinWeight } = geometry.attributes;
  const own = (i) => { let w = 0; for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === at) w += skinWeight.getComponent(i, k); return w > 0.5; };
  const { index } = geometry;
  const from = [];
  if (at >= 0) for (let i = 0; i < index.count; i += 3) { const three = [0, 1, 2].map((k) => index.getX(i + k)); if (three.every(own)) from.push(...three); }
  let g = null;
  if (from.length) {
    g = new THREE.BufferGeometry();
    for (const what of ['position', 'normal', 'uv', 'color']) {
      const old = geometry.attributes[what];
      if (!old) continue;
      const out = new Float32Array(from.length * old.itemSize);
      from.forEach((k, i) => { for (let n = 0; n < old.itemSize; n++) out[i * old.itemSize + n] = old.getComponent(k, n); });
      g.setAttribute(what, new THREE.BufferAttribute(out, old.itemSize));
    }
    g.applyMatrix4(mesh.bindMatrix).applyMatrix4(skeleton.boneInverses[at]);
  }
  shapes.set(geometry, g);
  return g;
}

// Våpnene som er slått løs. De snurrer gjennom lufta, faller og blir liggende en stund.
export class Loose {
  constructor(scene) { this.scene = scene; this.things = []; }

  // Tar våpenet fra m og sender det av gårde. way er veien det flyr. onLand kalles når det treffer bakken.
  take(m, way, bane, onLand) {
    const how = weaponOf(m);
    const bone = m.figure.bones[how.bone];
    const { figure } = m;
    const root = new THREE.Group();
    bone.updateWorldMatrix(true, false);
    for (const mesh of figure.meshes) {
      if (how.mesh ? mesh.name !== how.mesh : !mesh.isSkinnedMesh) continue;
      const geometry = how.mesh ? mesh.geometry : partOf(mesh, how.bone);
      if (!geometry) continue;
      const own = new THREE.Mesh(geometry, litMaterial(mesh.userData.original, { ...figure.uniforms, uCut: { value: 0 }, uFront: { value: 0 }, uAura: { value: new THREE.Vector3() }, uFade: { value: 0 } }));
      if (how.mesh) { own.position.copy(mesh.position); own.quaternion.copy(mesh.quaternion); own.scale.copy(mesh.scale); }
      root.add(own);
    }
    if (!root.children.length) return;
    bone.matrixWorld.decompose(root.position, root.quaternion, root.scale);
    root.scale.setScalar(m.kind.size); // knokkelen kan være klemt sammen
    // Dreies om midten sin, ikke om hånden som holdt det.
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const middle = box.getCenter(new THREE.Vector3());
    const hold = new THREE.Group();
    hold.position.copy(middle);
    this.scene.add(hold);
    hold.attach(root);
    const push = a.copy(way).setY(0).normalize();
    this.things.push({ hold, bane, onLand, age: 0, down: false, long: how.mesh === 'Spyd', speed: new THREE.Vector3(push.x * 2.6 + push.z * 1.4, 3.6, push.z * 2.6 - push.x * 1.4), axis: new THREE.Vector3(push.z, 0.35, -push.x).normalize() });
  }

  update(delta) {
    for (const t of [...this.things]) {
      const { hold, speed, bane } = t;
      t.age += delta;
      if (!t.down) {
        speed.y -= 9.8 * delta;
        const [x, z] = [hold.position.x, hold.position.z];
        hold.position.addScaledVector(speed, delta);
        if (bane.wallsBetween(x, z, hold.position.x, hold.position.z)) { hold.position.x = x; hold.position.z = z; speed.x *= -0.3; speed.z *= -0.3; }
        hold.rotateOnWorldAxis(t.axis, 9 * delta);
        const floor = (bane.groundAt?.(hold.position.x, hold.position.z) ?? 0) + 0.07;
        if (hold.position.y < floor) {
          hold.position.y = floor;
          t.down = true;
          // Det legger seg flatt.
          hold.updateMatrixWorld(true);
          const size = new THREE.Box3();
          let best = null;
          const was = hold.quaternion.clone();
          for (let i = 0; i < 24; i++) {
            hold.quaternion.setFromAxisAngle(t.axis, (i / 24) * 2 * Math.PI).multiply(was);
            hold.updateMatrixWorld(true);
            const high = size.setFromObject(hold, true).max.y - size.min.y;
            if (!best || high < best.high) best = { high, turn: hold.quaternion.clone() };
          }
          t.flat = best.turn;
          hold.quaternion.copy(was);
          hold.position.y = floor;
          t.onLand?.(hold.position);
        }
      } else {
        hold.quaternion.slerp(t.flat, 1 - Math.exp(-12 * delta));
        if (t.age > LIES) hold.position.y -= delta * 0.12;
      }
      if (t.age > LIES + 3) this.drop(t);
    }
  }

  drop(t) {
    this.things = this.things.filter((o) => o !== t);
    t.hold.removeFromParent();
    t.hold.traverse((o) => o.material?.dispose());
  }

  clear() { for (const t of [...this.things]) this.drop(t); }
}
