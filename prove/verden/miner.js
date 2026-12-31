// Minene og stinkfrukten i Gun Ape PvP og Sandbox: hvordan de ser ut, lampen på minen, og skyen fra frukten. Hvordan de kastes, står i duellvaapen.js.
// En mine er en halv kokosnøtt på tre jernbein. Stinkfrukten er grønn og full av pigger, og den sprekker og lukter så fælt at ingen vil stå der.
import * as THREE from 'three';
import { air } from './ruinlys.js';
import { HEAD, pool } from './smell.js';

const M = () => new THREE.Matrix4();
const PUFFS = 26;             // skyer i hver stank
export const STINKS = 6;      // sekunder den varer
export const WIDE = 2.5;      // og så langt ut den når

export const mine = (p, at = M()) => {
  const put = (x, y, z) => at.clone().multiply(M().makeTranslation(x, y, z));
  p.add(new THREE.CylinderGeometry(0.115, 0.135, 0.03, 20), put(0, 0.015, 0), [0.34, 0.36, 0.4]);
  for (let i = 0; i < 3; i++) p.add(new THREE.BoxGeometry(0.045, 0.02, 0.09).translate(0, 0, 0.145), put(0, 0.012, 0).multiply(M().makeRotationY(i * 2.094)), [0.5, 0.52, 0.56]);
  p.add(new THREE.SphereGeometry(0.105, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1), put(0, 0.028, 0), [0.85, 0.48, 0.24], 0.4);
  p.add(new THREE.TorusGeometry(0.107, 0.012, 7, 24).rotateX(Math.PI / 2), put(0, 0.034, 0), [1.7, 1.15, 0.25]);
  for (let i = 0; i < 6; i++) p.add(new THREE.SphereGeometry(0.009, 6, 5), put(0.121 * Math.cos(i * 1.047), 0.034, 0.121 * Math.sin(i * 1.047)), [0.4, 0.4, 0.44]);
  p.add(new THREE.CylinderGeometry(0.03, 0.036, 0.018, 14), put(0, 0.108, 0), [0.3, 0.32, 0.36]);
};

export const stinker = (p, at = M()) => {
  p.add(new THREE.SphereGeometry(0.068, 18, 14).scale(1, 1.18, 1), at, [0.62, 0.95, 0.24], 0.3);
  const n = 54, up = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    way.set(r * Math.cos(a), y, r * Math.sin(a));
    const spike = M().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way)).setPosition(way.x * 0.074, way.y * 0.088, way.z * 0.074);
    p.add(new THREE.ConeGeometry(0.0125, 0.034, 5), at.clone().multiply(spike), i % 3 ? [0.8, 1.25, 0.3] : [1.25, 1.3, 0.35]);
  }
  p.add(new THREE.CylinderGeometry(0.011, 0.016, 0.06, 7), at.clone().multiply(M().makeTranslation(0, 0.108, 0)), [0.5, 0.32, 0.16]);
  p.add(new THREE.TorusGeometry(0.076, 0.009, 6, 20).rotateX(Math.PI / 2), at, [1.9, 0.55, 0.15]);
};

// Lampen på toppen. Den blinker sakte, grønt for den som la den og rødt for alle andre.
const bulb = new THREE.SphereGeometry(0.021, 10, 8).translate(0, 0.122, 0);
export class Lamp {
  constructor(mesh, own) {
    const paint = (more) => new THREE.MeshBasicMaterial({ color: own ? '#58ff7a' : '#ff3a22', toneMapped: false, ...more });
    this.on = new THREE.Mesh(bulb, paint({}));
    this.shine = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20).rotateX(-Math.PI / 2).translate(0, 0.008, 0), paint({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.colour = this.on.material.color.clone();
    mesh.add(this.on, this.shine);
    this.glow(0);
  }

  glow(much) {
    this.on.material.color.copy(this.colour).multiplyScalar(0.15 + 0.85 * much);
    this.shine.material.opacity = 0.3 * much;
  }

  dispose() { for (const m of [this.on, this.shine]) { m.material.dispose(); m.removeFromParent(); } this.shine.geometry.dispose(); }
}

// Skyene. Hver stank er en rekke tunge, grønne skyer som siger utover gulvet og løser seg opp.
export class Stinks {
  constructor(group, noise) {
    this.list = [];
    this.next = 0;
    this.clouds = pool(new THREE.PlaneGeometry(2, 2), PUFFS);
    this.mesh = new THREE.Mesh(this.clouds.g, new THREE.ShaderMaterial({
      uniforms: { ...air, uNoise: noise }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */`${HEAD}
        void main() {
          float t = uTime - born.w, n = kind.y, late = 0.5 * roll(n + 5.0);
          vSeed = roll(n) * 9.0; vAge = (t - late) / (${STINKS.toFixed(1)} + 0.9 - late);
          float a = born.y + 0.15 * t * (roll(n + 2.0) - 0.5), go = abs(kind.z), far = go / kind.x; // retningen og hvor langt den kan sige, er regnet ut da den kom
          float high = roll(n + 4.0);
          vec3 c = vec3(born.x, kind.w, born.z) + vec3(cos(a), 0.0, sin(a)) * go * (1.0 - exp(-t * 2.2));
          c.y += 0.25 + (1.5 - 0.7 * far) * high * (1.0 - exp(-t * 1.1)) + 0.1 * sin(t * 1.3 + n);
          float s = kind.x * (0.24 + 0.2 * roll(n + 6.0)) * (0.35 + 0.65 * smoothstep(0.0, 0.9, t)) * (1.0 + 0.25 * vAge) * (kind.z < 0.0 ? 0.6 : 1.0); // mindre inntil en vegg, ellers skjærer den seg inn i den
          vec3 view = normalize(c - cameraPosition), right = normalize(cross(view, vec3(0.0, 1.0, 0.0)) + 1e-5), up = cross(right, view);
          float w = vSeed + t * (roll(n + 7.0) - 0.5) * 0.8; vec2 q = mat2(cos(w), sin(w), -sin(w), cos(w)) * position.xy;
          vAt = position.xy; vFlash = high;
          vec3 p = c + (right * q.x + up * q.y) * s;
          vNear = mix(0.14, 1.0, smoothstep(0.3, 3.0, distance(c, cameraPosition))) * smoothstep(0.1, 0.6, distance(c, cameraPosition)); // står du inni den, ser du grønt, men du ser
          vUp = (p.y - kind.w) / 0.5;
          gl_Position = vAge > 0.0 && vAge < 1.0 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
          gl_Position.z += projectionMatrix[3][2] * 0.25 * s / max(gl_Position.w, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uTime, uDim; uniform vec3 uSoft; varying vec2 vAt; varying float vAge, vSeed, vNear, vUp, vFlash;
        void main() {
          float r = length(vAt);
          float n = texture2D(uNoise, vAt * 0.18 + vSeed + vec2(0.0, uTime * 0.02)).r * 0.65 + texture2D(uNoise, vAt * 0.45 - vSeed - uTime * 0.03).g * 0.35;
          float a = smoothstep(1.0, 0.2, r + (0.5 - n) * 1.7) * smoothstep(1.0, 0.7, r) * smoothstep(0.0, 0.08, vAge) * smoothstep(1.0, 0.6, vAge) * vNear * smoothstep(0.0, 1.0, vUp);
          vec3 c = mix(vec3(0.05, 0.13, 0.012), vec3(0.36, 0.52, 0.05), smoothstep(0.3, 0.72, n + 0.15 * vFlash)) * (0.7 + 0.5 * min(uSoft.g, 1.0));
          gl_FragColor = vec4(c * uDim, a * 0.62);
          #include <colorspace_fragment>
        }`,
    }));
    Object.assign(this.mesh, { frustumCulled: false, visible: false, renderOrder: 6 });
    group.add(this.mesh);
  }

  // En ny stank på gulvet i høyden floor. who er den som kastet den.
  // free(x, z) sier om det er åpent mellom frukten og et sted, så skyene stopper ved veggen.
  open(at, floor, who, wide = WIDE, free = () => true) {
    const { born, kind, each } = this.clouds;
    const k = this.next++ % (born.count / each);
    const now = air.uTime.value;
    for (let i = 0; i < each; i++) {
      const a = i * 2.39996 + 0.5 * Math.random(), most = Math.sqrt((i + 0.5) / each) * wide * 0.8;
      let far = 0;
      while (far < most && free(at.x + Math.cos(a) * (far + 0.8), at.z + Math.sin(a) * (far + 0.8))) far += 0.2;
      born.setXYZW(k * each + i, at.x, a, at.z, now);
      kind.setXYZW(k * each + i, wide, i, far < most ? -far - 0.01 : most, floor);
    }
    born.needsUpdate = kind.needsUpdate = true;
    this.list.push({ at: at.clone().setY(floor + 0.6), who, age: 0, wide, bite: 0.4 });
    if (this.list.length > born.count / each) this.list.shift();
  }

  // bites(sky) kalles hver gang de som står i den, skal kjenne det.
  update(delta, every, bites) {
    for (const c of [...this.list]) {
      c.age += delta;
      c.reach = c.wide * Math.min(1, 0.3 + c.age * 1.2);
      if (c.age > STINKS) { this.list.splice(this.list.indexOf(c), 1); continue; }
      if ((c.bite -= delta) < 0) { c.bite = every; bites(c); }
    }
    const newest = air.uTime.value - (this.last ?? -99);
    if (this.list.length) this.last = air.uTime.value;
    this.mesh.visible = this.list.length > 0 || (newest >= 0 && newest < 1);
  }

  clear() { this.list = []; this.last = -99; this.mesh.visible = false; }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
