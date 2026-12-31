// Det som gjør kampen til mer enn å treffe: parering, balanse, svake punkter som lyser, og våpen som slås ut av hendene.
// Et monster åpner seg når du parerer det, treffer det midt i et angrep, eller slår det ut av balanse. Da lyser det i brystet, og et treff der gjør mye mer.
import * as THREE from 'three';
import { litMaterial } from './figur.js';
import { ghost } from '../verden/viserhender.js';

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
const MISSED = 3;               // et spyd som bommet eller prellet av, blir ikke liggende lenger enn dette
const FADES = 0.7;              // så lang tid bruker det på å løse seg opp
const DEEP = 0.24;              // så langt inn i kroppen går odden, i meter for en figur i vanlig størrelse
const STUCK = 3;                // så mange spyd kan sitte i dem samtidig
const FETCH = 4;                // sekunder før eieren går og henter det
const TAKE = 0.7;               // så nær må hånden din være for å ta det opp, i meter
const STOOP = 1.15;             // et spyd på gulvet kommer opp i hånden herfra når du holder den lavt, så du slipper å bøye deg helt ned
const LOW = 0.35;               // så langt under øynene er lavt
const EAGER = 0.8;              // og griper du litt for tidlig på vei ned, teller det så lenge
const NEAR_IT = 1.9;            // og så nær må du stå på skjermen
const [SLOW, FAST] = [2.2, 13]; // farten på et kast, i meter i sekundet
const HELP = 0.3;               // så skjevt kan du kaste og likevel treffe, i radianer

export const poiseOf = (kind) => kind.poise ?? (kind.health >= 10 ? 5 : kind.health >= 4 ? 3 : POISE);

// Hvor lyset sitter. bone er knokkelen, og resten er hvor langt fram og opp fra den, i meter for en figur i vanlig størrelse.
const SPOTS = {
  sag: { bone: 'Hals0', ahead: 0.10, up: 0.02 },
  sagmann: { bone: 'Bryst', ahead: 0.17, up: 0.10 },
  spytter: { bone: 'Bryst', ahead: 0.24, up: 0.16 },
  vanlig: { bone: 'Bryst', ahead: 0.20, up: 0.0 },
  // Bossene med egne kropper
  golem: { bone: 'Bryst', ahead: 0.44, up: 0.14 },
  edderkopp: { bone: 'Hode', ahead: 0.26, up: 0.02 },
  bukk: { bone: 'Hode', ahead: 0.24, up: 0.06 },
  orm: { bone: 'Hode', ahead: 0.42, up: 0 },
  bamse: { bone: 'Bryst', ahead: 0.20, up: 0 },
  romvesen: { bone: 'Hode', ahead: 0.30, up: 0 },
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
    this.since = sword.swinging && !sword.messy ? 0 : this.since + delta;
    const up = sword.root.visible && !sword.dead && sword.from && sword.end;
    if (up) b.copy(sword.end).sub(sword.from).normalize();
    this.across = Boolean(up) && Math.abs(b.y) < FLAT && Math.abs(b.x * forward.x + b.z * forward.z) < 0.7;
    this.held = this.across ? this.held + delta : 0;
  }

  // Slaget fra m er framme nå. Svarer med «parert», «blokkert» eller ingenting.
  meets(m, sword, head, forward) {
    if (!sword.root.visible || sword.dead || !sword.from || sword.messy) return null; // vifting tar ikke imot noe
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
    for (const what of ['position', 'normal', 'uv', 'color', 'lag']) {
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
const KEPT = 1; // så mange spyd kan bli liggende
// Veien fra hånden og ut til odden på et langt våpen. Det er den enden som er lengst fra knokkelen det satt på.
function tipOf(root, middle) {
  const far = new THREE.Vector3();
  let most = 0;
  root.traverse((o) => {
    const p = o.geometry?.attributes.position;
    if (!p) return;
    for (let i = 0; i < p.count; i += 3) {
      const d = c.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).distanceTo(root.position);
      if (d > most) { most = d; far.copy(c); }
    }
  });
  return far.sub(middle);
}

// Midten av hånden.
const palmOf = (hand) => new THREE.Vector3().copy(hand.position).addScaledVector(hand.direction, 0.1);

export class Loose {
  constructor(scene) { this.scene = scene; this.things = []; this.held = null; this.trail = []; this.side = 'L'; this.squeezed = { L: Infinity, R: Infinity }; }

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
      const own = new THREE.Mesh(geometry, litMaterial(mesh.userData.original, { ...figure.uniforms, body: figure.uniforms.body, uCut: { value: 0 }, uFront: { value: 0 }, uAura: { value: new THREE.Vector3() }, uFade: { value: 0 } }, null, geometry.attributes.lag ? mesh.userData.kin : null));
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
    const end = how.mesh ? tipOf(root, middle) : null;
    const tip = end?.length() ?? 0; // fra midten og ut til odden
    if (end) hold.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), end.normalize()); // odden peker mot pluss z, så den kommer først når du kaster
    this.scene.add(hold);
    hold.attach(root);
    const push = a.copy(way).setY(0).normalize();
    this.things.push({ hold, bane, tip, owner: m, back: root.quaternion.clone(), onLand, age: 0, down: false, long: how.mesh === 'Spyd', speed: new THREE.Vector3(push.x * 2.6 + push.z * 1.4, 3.6, push.z * 2.6 - push.x * 1.4), axis: new THREE.Vector3(push.z, 0.35, -push.x).normalize() });
  }

  // Eieren er borte. Spydet hans blir liggende en stund så du kan ta det, men aldri mer enn ett, så det ikke blir rot på gulvet.
  orphan(m) {
    for (const t of this.things) if (t.owner === m) { t.owner = null; if (t.long) { t.mine = true; t.age = 0; } }
    const kept = this.things.filter((t) => t.mine && t !== this.held && !t.thrown && !t.stuck);
    for (const t of kept.slice(0, Math.max(0, kept.length - KEPT))) this.drop(t);
  }

  // Er det et spyd du kan ta, eller et du alt holder?
  get spare() { return this.things.some((t) => t.long && t.mine && !t.stuck && !t.thrown && !t.used); }

  // Spydet blir stående i m. at er der det traff, og way er veien det kom. Det følger knokkelen, og er borte når kroppen er det.
  stick(t, m, at, way) {
    const { bones } = m.figure;
    let bone = null;
    let near = Infinity;
    for (const name of ['Bryst', 'Rygg', 'Hofte', 'Hode']) {
      if (!bones[name]) continue;
      const far = bones[name].getWorldPosition(c).distanceTo(at) + (name === 'Hode' ? 0.15 : 0);
      if (far < near) { near = far; bone = bones[name]; }
    }
    if (!bone) return false;
    const { size } = m.kind;
    a.copy(way).normalize();
    bone.getWorldPosition(c);
    // Det skal gå inn i kroppen og ikke forbi den, også når kastet så vidt traff.
    b.copy(at).sub(c);
    b.addScaledVector(a, -b.dot(a)).clampLength(0, 0.09 * size).add(c);
    t.hold.position.copy(b).addScaledVector(a, DEEP * size * 0.5 - t.tip);
    t.hold.quaternion.setFromUnitVectors(c.set(0, 0, 1), a);
    bone.updateWorldMatrix(true, false);
    bone.attach(t.hold);
    Object.assign(t, { stuck: m, body: m.figure, thrown: false, down: false, owner: null, age: 0 });
    t.hold.traverse((o) => o.material?.uniforms?.uAura?.value.set(0, 0, 0));
    const all = this.things.filter((o) => o.stuck).sort((p, q) => q.age - p.age);
    for (const old of all.slice(0, Math.max(0, all.length - STUCK))) this.drop(old);
    return true;
  }

  // Løser det opp i lys, og tar det bort når ingenting er igjen.
  fade(t, much) {
    if (much >= 1) { this.drop(t); return; }
    t.hold.traverse((o) => { if (o.material?.uniforms?.uFade) o.material.uniforms.uFade.value = Math.max(0, much); });
  }

  // Spyd du kan ta, lyser rolig så du ser dem på gulvet. head er deg, eller null når det ikke trengs lenger.
  shine(delta, head) {
    this.clock = (this.clock ?? 0) + delta;
    const beat = 0.5 + 0.5 * Math.sin(this.clock * 5);
    for (const t of this.things) {
      if (!t.long || t.stuck) continue;
      const on = head && !t.used && t.down && !t.thrown && t !== this.held && t.hold.position.distanceTo(head) < 7 ? 0.25 + 0.55 * beat : 0;
      t.hold.traverse((o) => o.material?.uniforms?.uAura?.value.set(on, 0.7 * on, 0.15 * on));
    }
  }

  // Hvor langt det er fra hånden til våpenet. Et spyd kan tas hvor som helst på skaftet.
  reach(t, palm) {
    if (!t.long) return t.hold.position.distanceTo(palm);
    a.set(0, 0, 1).applyQuaternion(t.hold.quaternion);
    const along = THREE.MathUtils.clamp(c.copy(palm).sub(t.hold.position).dot(a), -0.8, 0.5);
    return c.copy(t.hold.position).addScaledVector(a, along).distanceTo(palm) + 0.25;
  }

  update(delta) {
    for (const t of [...this.things]) {
      const { hold, speed, bane } = t;
      if (t === this.held || t.thrown) continue;
      t.age += delta;
      if (t.stuck) {
        const m = t.stuck;
        if (m.figure !== t.body || m.sunk === 1 || !m.root.visible) this.drop(t);
        continue;
      }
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
      }
      const lasts = t.used ? MISSED : LIES;
      if (t.age > lasts) this.fade(t, (t.age - lasts) / FADES);
    }
  }

  // Eieren går og henter våpenet sitt når det har ligget en stund. Svarer med stedet, eller null.
  wanted(m) {
    const t = this.things.find((o) => o.owner === m && o.down && o !== this.held && o.age > FETCH && o.age < LIES);
    if (!t) return null;
    if (Math.hypot(t.hold.position.x - m.hunter.x, t.hold.position.z - m.hunter.z) > 0.8) return { x: t.hold.position.x, z: t.hold.position.z };
    this.drop(t);
    m.arm(true);
    return null;
  }

  // Hvor nær hånden må være. Et spyd kommer opp til en hånd som holdes lavt, også når du ikke bøyer deg helt ned.
  within(t, palm, head) { return this.reach(t, palm) < (t.long && palm.y < head.y - LOW ? STOOP : TAKE); }

  // Du tar opp et våpen med den hånden du vil, og kaster det med den samme. hands er hendene som er ledige, og grips er sant mens de er knyttet.
  // På skjermen er det ett trykk for å ta og ett for å kaste. targets er det du kan treffe. Svarer med det som skjedde.
  handle(delta, { hands, grips, press, camera, head, forward, targets }) {
    let what = null;
    for (const side of ['L', 'R']) this.squeezed[side] = grips[side] ? this.squeezed[side] + delta : -delta; // hvor lenge hånden har vært knyttet
    if (!this.held && hands) {
      let best = Infinity;
      for (const side of ['L', 'R']) {
        if (!hands[side] || !grips[side] || this.squeezed[side] > EAGER) continue;
        const palm = palmOf(hands[side]);
        for (const t of this.things) {
          const far = t.down && !t.thrown && !t.used && this.within(t, palm, head) ? this.reach(t, palm) : Infinity;
          if (far < best) { best = far; this.held = t; this.side = side; }
        }
      }
    } else if (!this.held && press) {
      const far = (t) => Math.hypot(t.hold.position.x - head.x, t.hold.position.z - head.z);
      this.held = this.things.find((t) => t.down && !t.thrown && !t.used && far(t) < NEAR_IT) ?? null;
      this.side = 'L';
      if (this.held) press = false;
    }
    if (this.held && this.held !== this.had) { Object.assign(this.held, { owner: null, mine: this.held.long }); this.fade(this.held, 0); this.trail.length = 0; what = 'tatt'; }
    this.had = this.held;
    const hand = hands?.[this.side];
    const grip = grips[this.side];
    const palm = hand ? palmOf(hand) : null;
    const t = this.held;
    if (t) {
      // Det ligger langs armen, med odden fram.
      const way = hand ? b.copy(hand.direction) : b.copy(forward);
      if (hand) t.hold.position.copy(palm);
      else t.hold.position.set(-0.3, -0.16, -0.5).applyMatrix4(camera.matrixWorld);
      t.hold.quaternion.setFromUnitVectors(c.set(0, 0, 1), way.normalize());
      if (hand) { this.trail.push([palm, delta]); if (this.trail.length > 7) this.trail.shift(); }
      if (hand ? !grip : press) {
        const speed = new THREE.Vector3();
        if (!hand) speed.copy(forward).multiplyScalar(FAST);
        // Den raskeste delen av svingen gjelder, for man slipper ofte litt sent.
        else for (let i = 2; i < this.trail.length; i++) {
          c.copy(this.trail[i][0]).sub(this.trail[i - 2][0]).divideScalar(Math.max(0.001, this.trail[i][1] + this.trail[i - 1][1]));
          if (c.length() > speed.length()) speed.copy(c);
        }
        this.held = this.had = null;
        if (speed.length() < SLOW) Object.assign(t, { down: false, age: 0, speed: new THREE.Vector3() }); // bare sluppet
        else { this.launch(t, speed, targets); what = 'kastet'; }
      }
    }
    return what;
  }

  // Rettes inn mot den du kastet omtrent mot.
  launch(t, speed, targets) {
    let best = null;
    for (const at of targets) {
      a.copy(at).sub(t.hold.position);
      const off = speed.angleTo(a);
      const far = a.length();
      if (far < 16 && off < HELP + 0.4 / Math.max(1, far) && (!best || off < best.off)) best = { off, way: a.clone(), far };
    }
    const quick = Math.min(FAST, Math.max(9, speed.length() * 1.6));
    if (best) speed.copy(best.way).setLength(quick).setY(best.way.y / (best.far / quick) + 0.5 * 5 * (best.far / quick));
    else speed.setLength(quick);
    Object.assign(t, { thrown: true, speed, left: 2.5 });
  }

  // De som er kastet. hits(from, to, spydet) svarer ja når det traff noe.
  fly(delta, hits) {
    for (const t of [...this.things]) {
      if (!t.thrown) continue;
      const { hold, speed, bane } = t;
      const from = hold.position.clone();
      t.left -= delta;
      speed.y -= 5 * delta;
      hold.position.addScaledVector(speed, delta);
      if (t.long) hold.quaternion.setFromUnitVectors(c.set(0, 0, 1), b.copy(speed).normalize());
      else hold.rotateOnWorldAxis(c.set(0, 1, 0), 22 * delta); // saga snurrer flatt gjennom lufta
      const floor = bane.groundAt?.(hold.position.x, hold.position.z) ?? 0;
      t.used = t.mine; // ett kast per spyd, så det ikke blir liggende igjen
      const met = hits(from, hold.position, t);
      if (t.stuck) continue; // det står i den nå
      if (met || t.left <= 0) {
        if (!t.mine) { this.drop(t); continue; }
        // Det prellet av.
        hold.position.copy(from);
        t.axis.set(speed.z, 0, -speed.x).normalize();
        Object.assign(t, { thrown: false, down: false, age: 0, speed: new THREE.Vector3(-0.12 * speed.x, 1.6, -0.12 * speed.z) });
        continue;
      }
      if (hold.position.y > floor + 0.06 && !bane.wallsBetween(from.x, from.z, hold.position.x, hold.position.z)) continue;
      hold.position.copy(from);
      // Odden setter seg fast i sanden eller veggen, om den ikke sitter for høyt.
      if (t.mine && from.y < floor + 1.3) { Object.assign(t, { thrown: false, down: true, age: 0, flat: hold.quaternion.clone() }); t.onStick?.(hold.position); continue; }
      Object.assign(t, { thrown: false, down: false, age: 0, owner: null, speed: new THREE.Vector3() });
    }
  }

  drop(t) {
    if (this.held === t) this.held = null;
    this.things = this.things.filter((o) => o !== t);
    t.hold.removeFromParent();
    t.hold.traverse((o) => o.material?.dispose());
  }

  clear() { for (const t of [...this.things]) this.drop(t); }
}

const KNOWN = 'chimps.blokk';
const ENOUGH = 2;      // så mange slag må du ta imot før du ikke trenger hjelpen lenger
const CLOSE = 3.6;     // så nær må monsteret være før den kommer
const PATIENCE = 60;   // sekunder den viser seg i alt på samme tur

// Et lysende sverd foran deg som viser hvordan du holder det for å ta imot et slag. Det kommer når noen vil slå deg, til du har fått det til.
export class Lesson {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.visible = false;
    this.glow = ghost();
    const blade = new THREE.Shape([[-0.024, 0], [0.024, 0], [0.02, 0.62], [0, 0.72], [-0.02, 0.62]].map(([x, y]) => new THREE.Vector2(x, y)));
    const parts = [new THREE.ExtrudeGeometry(blade, { depth: 0.012, bevelEnabled: false }), new THREE.BoxGeometry(0.17, 0.026, 0.03), new THREE.CylinderGeometry(0.016, 0.016, 0.15, 10).translate(0, -0.08, 0)];
    for (const g of parts) { const m = new THREE.Mesh(g, this.glow); m.frustumCulled = false; this.group.add(m); }
    scene.add(this.group);
    this.on = this.spent = this.done = 0;
    try { this.known = localStorage.getItem(KNOWN) === '1'; } catch { this.known = false; }
  }

  // Svarer ja den gangen du har lært det.
  learn() {
    if (this.known || ++this.done < ENOUGH) return false;
    this.known = true;
    try { localStorage.setItem(KNOWN, '1'); } catch { /* da kommer hjelpen igjen neste gang */ }
    return true;
  }

  // foe er den som vil slå deg, eller null. across er sant når du alt holder sverdet riktig.
  update(delta, { foe, head, across }) {
    const { group } = this;
    const want = foe && !this.known && !across && this.spent < PATIENCE && Math.hypot(foe.x - head.x, foe.z - head.z) < CLOSE;
    this.on = THREE.MathUtils.clamp(this.on + (want ? 5 : -5) * delta, 0, 1);
    group.visible = this.on > 0;
    if (!group.visible) return;
    this.spent += delta;
    if (foe) this.turn = Math.atan2(foe.x - head.x, foe.z - head.z);
    this.glow.uniforms.uShow.value = 0.8 * this.on;
    // Skaftet er til høyre, og bladet peker mot venstre.
    group.rotation.set(0, (this.turn ?? 0) + Math.PI, 1.5, 'YXZ');
    group.position.set(0.32, -0.14, -0.52).applyAxisAngle(c.set(0, 1, 0), group.rotation.y).add(head);
  }
}
