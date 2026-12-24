// Strømsverdet. Det står i vannet til du drar det opp, og blir sterkere for hver del du setter på.
import * as THREE from 'three';
import { CELL } from '../verden/bane.js';

export const MOST_POWER = 4;
const REACH = 0.3;        // så nær skaftet må hånden være, i meter
const PULL = 0.4;         // så langt må det dras opp før det løsner
const SWING = 2.6;        // så fort må bladet gå for å slå, i meter i sekundet
const AGAIN = 0.4;        // sekunder før den samme fienden kan treffes på nytt
const TILT = 0.95;        // bladet peker opp fra hånden, så du kan gå med det
const STROKE = 0.42;      // sekunder et slag varer på skjermen

const up = new THREE.Vector3(0, 1, 0);
const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());

const NOISE = /* glsl */`
  float rand(float n) { return fract(sin(n * 91.7) * 43758.5); }
  float wave(float x, float seed) { float i = floor(x), f = fract(x); return mix(rand(i + seed), rand(i + 1.0 + seed), f * f * (3.0 - 2.0 * f)) * 2.0 - 1.0; }
`;

function bladeGeometry() {
  // Et blad med fire flater som smalner mot spissen. Lengden er 1 og skaleres etterpå.
  const rows = [[0, 0.030], [0.12, 0.024], [0.55, 0.026], [0.86, 0.020], [1, 0]];
  const points = [];
  const across = [];
  const ring = ([y, w]) => [[w, y, 0], [0, y, w * 0.28], [-w, y, 0], [0, y, -w * 0.28]];
  for (let i = 0; i < rows.length - 1; i++) {
    const [low, high] = [ring(rows[i]), ring(rows[i + 1])];
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      for (const [p, q] of [[low, k], [low, n], [high, n], [low, k], [high, n], [high, k]]) {
        points.push(...p[q]);
        across.push(q % 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('ridge', new THREE.Float32BufferAttribute(across, 1)); // 1 midt på bladet, 0 i eggen
  g.computeVertexNormals();
  return g;
}

// Hele sverdet. Skaftet er i origo, og bladet peker langs Y.
export function swordMesh() {
  const root = new THREE.Group();
  const uniforms = { uTime: { value: 0 }, uPower: { value: 0 }, uFlash: { value: 0 }, uColour: { value: new THREE.Color() } };
  const steel = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `attribute float ridge; varying float vRidge; varying float vY; varying vec3 vN;
      void main() { vRidge = ridge; vY = position.y; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime, uPower, uFlash; uniform vec3 uColour; varying float vRidge; varying float vY; varying vec3 vN;
      void main() {
        float shine = 0.25 + 0.55 * pow(abs(vN.y * 0.4 + vN.x * 0.6 + 0.2), 3.0);
        vec3 c = vec3(0.16, 0.19, 0.22) * shine;
        // Skriften langs midten lyser, og strømmen løper mot spissen.
        float line = smoothstep(0.80, 0.97, vRidge);
        float signs = step(0.35, fract(vY * 14.0)) * step(0.2, fract(vY * 37.0));
        float run = 0.6 + 0.4 * sin(vY * 9.0 - uTime * 5.0);
        c += uColour * line * signs * (0.5 + 0.2 * uPower) * run;
        c += uColour * smoothstep(0.30, 0.0, vRidge) * (0.10 + 0.13 * uPower) + uColour * uFlash * 0.5;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const blade = new THREE.Mesh(bladeGeometry(), steel);
  blade.position.y = 0.05;
  root.add(blade);
  // Lynene rundt bladet: to flater i kryss.
  const bolts = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uPower, uFlash; uniform vec3 uColour; varying vec2 vUv; ${NOISE}
      void main() {
        float x = vUv.x * 2.0 - 1.0;
        float ends = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.86, vUv.y) * smoothstep(1.0, 0.7, abs(x));
        float light = 0.08 * (0.5 + uPower * 0.35) * exp(-9.0 * x * x);
        // Én stråle for hver del. De bukter seg mykt, så det aldri blinker.
        for (int i = 0; i < 4; i++) {
          float seed = float(i) * 17.0;
          float on = clamp(uPower - float(i), 0.0, 1.0);
          float path = 0.42 * wave(vUv.y * 5.0 + uTime * (1.3 + 0.4 * float(i)), seed) + 0.16 * wave(vUv.y * 17.0 - uTime * 3.0, seed + 5.0);
          light += on * 0.012 / (abs(x - path) + 0.012) * (0.55 + 0.45 * wave(uTime * 1.6 + vUv.y * 2.0, seed + 9.0));
        }
        gl_FragColor = vec4(uColour * (light + uFlash * 0.6 * exp(-5.0 * x * x)) * ends, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const glow = new THREE.Group();
  for (const turn of [0, Math.PI / 2]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 1.1), bolts);
    plane.position.y = 0.53;
    plane.rotation.y = turn;
    glow.add(plane);
  }
  root.add(glow);
  const metal = new THREE.MeshBasicMaterial({ color: 0x20272b });
  const bright = new THREE.MeshBasicMaterial();
  const add = (geometry, material, x, y, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    root.add(m);
    return m;
  };
  add(new THREE.CylinderGeometry(0.014, 0.016, 0.20, 10), metal, 0, -0.07);
  for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.0165, 0.003, 5, 12), bright, 0, -0.14 + i * 0.045).rotation.x = Math.PI / 2;
  add(new THREE.OctahedronGeometry(0.026), bright, 0, -0.19);
  add(new THREE.BoxGeometry(0.15, 0.026, 0.032), metal, 0, 0.04);
  // Delene som settes på: to vinger på hjaltet, en krystall og en krone rundt bladet.
  const parts = [];
  for (const m of [-1, 1]) {
    const wing = add(new THREE.ConeGeometry(0.022, 0.15, 4), bright, m * 0.095, 0.085);
    wing.rotation.z = m * -0.7;
    parts.push(wing);
  }
  parts.push(add(new THREE.OctahedronGeometry(0.030), bright, 0, 0.045, 0));
  const crown = add(new THREE.TorusGeometry(0.052, 0.006, 6, 6), bright, 0, 0.20);
  crown.rotation.x = Math.PI / 2;
  parts.push(crown);

  const state = { power: 0 };
  const colour = uniforms.uColour.value;
  return {
    root,
    get length() { return blade.scale.y; },
    // power er 0 til 4, og flash er et kort skinn når det treffer noe.
    update(delta, power, flash = 0) {
      state.power += (power - state.power) * Math.min(1, delta * 2);
      const p = state.power;
      uniforms.uTime.value += delta;
      uniforms.uPower.value = p;
      uniforms.uFlash.value = flash;
      colour.setRGB(0.12 + 0.05 * p, 0.95 - 0.10 * p, 0.55 + 0.12 * p);
      bright.color.copy(colour).multiplyScalar(0.75);
      const long = 0.78 + 0.09 * p;
      blade.scale.set(1 + 0.12 * p, long, 1 + 0.12 * p);
      glow.scale.set(0.8 + 0.14 * p, long, 0.8 + 0.14 * p);
      parts.forEach((part, i) => part.scale.setScalar(Math.max(0.001, Math.min(1, p - i))));
      crown.rotation.z += delta * 1.5;
    },
    dispose() { root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); },
  };
}

// En sverddel som ligger og venter: en krystall av samme slag som på sverdet.
export function swordPartMesh() {
  const root = new THREE.Group();
  const glow = new THREE.MeshBasicMaterial({ color: 0x5ff0e0 });
  const shell = new THREE.MeshBasicMaterial({ color: 0x2a8cff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), glow);
  core.scale.y = 1.8;
  const outer = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), shell);
  outer.scale.y = 1.7;
  root.add(core, outer);
  return root;
}

// Hvor nær et linjestykke er en loddrett strek. Begge ender er med.
function gap(from, to, x, z, low, high) {
  let best = Infinity;
  for (let i = 0; i <= 6; i++) {
    c.lerpVectors(from, to, i / 6);
    const y = THREE.MathUtils.clamp(c.y, low, high);
    best = Math.min(best, Math.hypot(c.x - x, c.y - y, c.z - z));
  }
  return best;
}

export class Sword {
  constructor() {
    this.model = swordMesh();
    this.root = this.model.root;
    this.root.visible = false;
    this.owned = false;
    this.power = 0;
    this.stone = null;   // stedet det står i vannet, i meter
    this.reset();
  }

  reset() {
    this.held = null;    // hvor høyt hånden var da den tok tak
    this.raised = 0;
    this.tip = null;
    this.flash = 0;
    this.swing = 0;
    this.speed = 0;
    this.hits = new Map();
  }

  // Finner sverdet på et nytt kart.
  open(bane) {
    this.reset();
    const t = bane.things.find((o) => o.type === 'sverd');
    this.stone = t && !this.owned ? new THREE.Vector3((t.x + 0.5) * CELL, bane.groundAt((t.x + 0.5) * CELL, (t.y + 0.5) * CELL), (t.y + 0.5) * CELL) : null;
  }

  lose() {
    this.owned = false;
    this.power = 0;
    this.reset();
  }

  // Svarer med «opp» i det øyeblikket sverdet løsner fra vannet.
  pull(delta, hands, head) {
    const { stone, root } = this;
    root.visible = Boolean(stone);
    if (!stone) return null;
    root.quaternion.setFromAxisAngle(a.set(1, 0, 0), Math.PI); // bladet peker ned i vannet
    const grip = Object.values(hands ?? {}).find((h) => h.position.distanceTo(b.copy(stone).setY(stone.y + 0.55 + this.raised)) < REACH * (this.held === null ? 1 : 2));
    if (hands) {
      if (!grip) this.held = null;
      else {
        this.held ??= grip.position.y - this.raised;
        this.raised = Math.max(this.raised, Math.min(PULL, grip.position.y - this.held));
      }
      if (this.held === null) this.raised = Math.max(0, this.raised - delta * 0.5);
    } else if (Math.hypot(head.x - stone.x, head.z - stone.z) < 1.7) this.raised += delta * 0.25; // på skjermen holder det å stå inntil
    root.position.copy(stone);
    root.position.y += 0.55 + this.raised + 0.01 * Math.sin(this.raised * 60);
    this.model.update(delta, this.raised * 4, this.raised);
    if (this.raised < PULL) return null;
    this.stone = null;
    this.owned = true;
    this.flash = 1;
    return 'opp';
  }

  slash() { if (this.owned && this.swing <= 0) this.swing = STROKE; }

  // Holder sverdet i høyre hånd. camera brukes på skjermen, der sverdet svinges med museknappen.
  carry(delta, hand, camera, big = 1) {
    const { root } = this;
    root.visible = this.owned && (Boolean(hand) || Boolean(camera));
    if (!root.visible) { this.tip = null; return; }
    if (hand) {
      root.position.copy(hand.position).addScaledVector(hand.direction, 0.03);
      a.copy(hand.direction).multiplyScalar(Math.cos(TILT)).addScaledVector(hand.up ?? up, Math.sin(TILT)).normalize();
      root.quaternion.setFromUnitVectors(up, a);
    } else {
      this.swing = Math.max(0, this.swing - delta);
      const t = this.swing > 0 ? 1 - this.swing / STROKE : 0;
      const arc = Math.sin(Math.PI * t);
      root.position.set(0.27 - 0.42 * arc, -0.26 + 0.10 * arc, -0.52 - 0.12 * arc).applyMatrix4(camera.matrixWorld);
      root.quaternion.setFromEuler(new THREE.Euler(-0.35 - 1.0 * arc, 0, -0.25 + 1.9 * Math.sin(Math.PI * 2 * Math.min(0.75, t)), 'YXZ')).premultiply(camera.getWorldQuaternion(new THREE.Quaternion()));
    }
    root.scale.setScalar(big);
    this.flash = Math.max(0, this.flash - delta * 2.2);
    this.model.update(delta, this.power, this.flash);
    root.updateMatrixWorld(true);
    this.from = root.position.clone();
    const tip = new THREE.Vector3(0, 0.05 + this.model.length, 0).applyMatrix4(root.matrixWorld);
    // Farten måles i forhold til kroppen, så det ikke slår bare fordi du går.
    const own = tip.clone().sub(camera.getWorldPosition(b));
    const now = this.tip ? own.distanceTo(this.tip) / delta : 0;
    this.speed = now > 40 ? 0 : THREE.MathUtils.lerp(this.speed, now, 0.6);
    this.tip = own;
    this.end = tip;
    for (const [k, left] of this.hits) if (left <= delta) this.hits.delete(k); else this.hits.set(k, left - delta);
  }

  get swinging() { return this.root.visible && this.tip !== null && (this.swing > 0 || this.speed > SWING); }

  // Treffer bladet noe loddrett, som et monster? radius er hvor tykt det er. Hver fiende treffes én gang per slag.
  strikes(who, x, z, low, high, radius) {
    if (!this.swinging || this.hits.has(who)) return false;
    const reach = this.swing > 0 ? 0.5 : 0; // litt snillere på skjermen
    if (gap(this.from, this.end, x, z, low, high) > radius + reach) return false;
    this.hit(who);
    return true;
  }

  // Treffer det et punkt, som en hånd eller en tentakel?
  touches(who, point, radius) { return this.strikes(who, point.x, point.z, point.y, point.y, radius); }

  hit(who) {
    this.hits.set(who, AGAIN);
    this.flash = 0.8;
  }
}
