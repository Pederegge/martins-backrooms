// Ilden fra flammekasteren til The Fire Maker, etter tegningen til Martin: smal nederst med takker, bred øverst, gule striper, oransje ringer og mørk røyk i krøller rundt.
// Alt er ett kall: små flak som først er lange striper langs strålen, så runde ildkuler, og til slutt røyk.
import * as THREE from 'three';

const MOST = 96;
const [UP, a, b, c] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const [turn, had, want] = [new THREE.Quaternion(), new THREE.Matrix4(), new THREE.Matrix4()];

// Støy som går opp i seg selv i kantene, til fliser og krøller.
let grain = null;
function noise() {
  if (grain) return grain;
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let layer = 0; layer < 4; layer++) {
    let seed = 7 + 31 * layer;
    const dice = Array.from({ length: 4096 }, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
    const at = (x, y, k) => dice[(((y % k) + k) % k) * k + (((x % k) + k) % k) + k];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let sum = 0;
      for (const [k, w] of [[4, 0.5], [8, 0.28], [16, 0.15], [32, 0.07]]) {
        const [u, v] = [x / n * k, y / n * k];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const [p, q] = [u - i, v - j].map((t) => t * t * (3 - 2 * t));
        sum += w * ((at(i, j, k) * (1 - p) + at(i + 1, j, k) * p) * (1 - q) + (at(i, j + 1, k) * (1 - p) + at(i + 1, j + 1, k) * p) * q);
      }
      data[(y * n + x) * 4 + layer] = 255 * sum;
    }
  }
  grain = new THREE.DataTexture(data, n, n);
  Object.assign(grain, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
  return grain;
}

export class Flame {
  constructor(scene, { most = MOST, size = 1 } = {}) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.where = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage); // sted og alder
    this.going = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage); // fart og frø
    this.shape = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3).setUsage(THREE.DynamicDrawUsage); // størrelse, hvor lang, og slag
    g.setAttribute('aWhere', this.where).setAttribute('aGoing', this.going).setAttribute('aShape', this.shape);
    g.instanceCount = 0;
    this.uniforms = { uTime: { value: 0 }, uNoise: { value: noise() }, uBright: { value: 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`
        attribute vec4 aWhere, aGoing; attribute vec3 aShape; varying vec2 vAt; varying vec4 vLife; varying float vNear;
        void main() {
          vAt = position.xy; vLife = vec4(aWhere.w, aGoing.w, aShape.z, aShape.y);
          vec4 at = viewMatrix * vec4(aWhere.xyz, 1.0);
          vec2 way = (viewMatrix * vec4(aGoing.xyz, 0.0)).xy;
          float fast = length(way);
          float r = aGoing.w * 6.28 + aWhere.w * (fract(aGoing.w * 7.0) - 0.5) * 2.0;
          vec2 spun = vec2(cos(r), sin(r));
          vec2 along = normalize(mix(spun, way / max(0.0001, fast), step(0.02, aShape.y) * step(0.0001, fast)));
          float s = aShape.y * fast;                                  // ser du rett inn i strålen, er det ingen stripe
          at.xy += aShape.x * ((position.y * (1.0 + s)) * along + position.x * vec2(along.y, -along.x));
          vNear = smoothstep(0.5, 1.8, -at.z);                       // helt inntil øynene løser den seg opp
          gl_Position = projectionMatrix * at;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime, uBright; uniform sampler2D uNoise; varying vec2 vAt; varying vec4 vLife; varying float vNear;
        void main() {
          float age = vLife.x, seed = vLife.y, kind = vLife.z;
          vec2 p = vAt;
          vec4 big = texture2D(uNoise, p * 0.17 + vec2(seed * 7.3, seed * 3.1 - uTime * 0.35));
          p += (big.xy - 0.5) * (0.75 + 0.5 * age);
          float fine = texture2D(uNoise, p * vec2(0.42, 0.26) + vec2(seed * 2.7, -uTime * 0.9 + seed)).z;
          float r = length(p);
          float edge = 1.0 - r + (fine - 0.5) * 0.9;
          float tongue = smoothstep(0.02, 0.42, edge);
          // Ringene på tegningen: kuler som er tommere i midten og lyser i kanten.
          float ring = smoothstep(0.30, 0.0, abs(r - 0.55 + (fine - 0.5) * 0.5));
          float heat = clamp((1.02 - 1.45 * age) * (0.30 + 0.85 * edge) + (fine - 0.5) * 0.7 + kind * ring * 0.35 * smoothstep(0.1, 0.4, age), 0.0, 1.2);
          float burns = smoothstep(0.74, 0.40, age + (fine - 0.5) * 0.35);
          vec3 fire = mix(vec3(0.55, 0.045, 0.004), vec3(1.0, 0.24, 0.018), smoothstep(0.05, 0.38, heat));
          fire = mix(fire, vec3(1.0, 0.56, 0.085), smoothstep(0.34, 0.68, heat));
          fire = mix(fire, vec3(1.0, 0.86, 0.46), smoothstep(0.70, 1.05, heat));
          float curl = smoothstep(0.35, 0.75, big.w * 0.6 + fine * 0.5);
          vec3 soot = mix(vec3(0.012, 0.010, 0.010), vec3(0.085, 0.072, 0.066), curl) + vec3(0.30, 0.07, 0.01) * burns * (1.0 - curl) * 0.5;
          float fade = smoothstep(1.0, 0.66, age) * vNear * smoothstep(1.0, 0.66, length(vAt));
          float body = tongue * fade;
          vec3 light = mix(soot * 0.9, fire * (0.95 + 0.45 * smoothstep(0.6, 1.1, heat)) * uBright, burns);
          float cover = mix(0.58, 0.72, burns) * body;
          gl_FragColor = vec4(light * body * mix(0.58, 0.80, burns), cover);
          #include <colorspace_fragment>
        }`,
    }));
    Object.assign(this.mesh, { frustumCulled: false, renderOrder: 6, visible: false });
    scene.add(this.mesh);
    Object.assign(this, { most, size, puffs: [], owed: 0, time: 0, roots: [0, 1, 2].map((k) => ({ root: k, at: new THREE.Vector3(), go: new THREE.Vector3(), seed: 0.13 + 0.31 * k, ball: 0 })) });
  }

  // from: munningen. way: retningen. power: 0 til 1. reach: så mange meter den når. floor: gulvet der. stop(from, to) sier hvor langt strålen kommer, om noe står i veien.
  update(delta, from = null, way = null, power = 0, reach = 5.5, floor = 0, eye = null, limit = Infinity) {
    this.time += delta;
    this.uniforms.uTime.value = this.time % 200;
    if (from && power > 0) {
      this.owed += delta * 74 * (0.5 + 0.5 * power);
      while (this.owed >= 1) {
        this.owed--;
        if (this.puffs.length >= this.most) continue;
        a.copy(Math.abs(way.y) > 0.9 ? b.set(1, 0, 0) : UP).cross(way).normalize();
        b.crossVectors(way, a);
        const t = Math.random() * 2 * Math.PI;
        const off = Math.sqrt(Math.random()) * 0.15;
        const go = way.clone().addScaledVector(a, Math.cos(t) * off).addScaledVector(b, Math.sin(t) * off).normalize();
        const late = this.owed / 74;
        this.puffs.push({ from: from.clone(), go, age: late, life: (0.95 + 0.5 * Math.random()) * (0.75 + 0.25 * power) * (0.25 + 0.75 * this.size), reach: reach * (0.8 + 0.3 * Math.random()) * (0.35 + 0.65 * power), big: (0.75 + 0.55 * Math.random()) * (0.5 + 0.5 * power) * this.size, seed: Math.random(), ball: Math.random() < 0.35 ? 1 : 0, at: new THREE.Vector3(), floor });
      }
    }
    this.puffs = this.puffs.filter((p) => (p.age += delta) < p.life);
    for (const p of this.puffs) {
      const k = p.age / p.life;
      const out = 1 - Math.exp(-4.6 * k);
      p.k = k;
      const far = p.reach * out;
      p.at.copy(p.from).addScaledVector(p.go, Math.min(far, limit));
      // Det som treffer et skjold eller en vegg, spruter ut til siden i stedet for å gå gjennom.
      const over = Math.max(0, far - limit);
      if (over > 0) { a.set(p.go.z, 0, -p.go.x).normalize().multiplyScalar(Math.cos(40 * p.seed)).addScaledVector(UP, 0.35 + 0.65 * Math.abs(Math.sin(40 * p.seed))); p.at.addScaledVector(a, Math.min(1.3, over * 0.7)); p.age += delta * 1.5; }
      p.at.y += 1.15 * k * k * k * p.big + 0.25 * k * k * this.size;
      p.size = (0.035 + 0.50 * Math.pow(out, 1.5) + 0.34 * k * k) * p.big * (over > 0 ? 0.62 : 1);
      const low = p.floor + 0.35 * p.size;
      if (p.at.y < low) p.at.y = low;
      p.far = eye ? p.at.distanceToSquared(eye) : -p.k;
    }
    // Den smale roten i munningen, med takker. Den står der så lenge det brenner.
    if (from && power > 0) for (const o of this.roots) {
      const beat = 0.5 + 0.5 * Math.sin(this.time * (23 + 7 * o.root) + 2 * o.root);
      o.long = (0.10 + 0.09 * o.root + 0.05 * beat) * this.size;
      Object.assign(o, { k: 0.02 + 0.03 * o.root, size: (0.055 + 0.016 * o.root) * this.size * (0.6 + 0.4 * power) });
      o.go.copy(way);
      o.at.copy(from).addScaledVector(way, o.long + 0.02 * this.size);
      o.far = eye ? o.at.distanceToSquared(eye) : 0;
    }
    const lit = from && power > 0 ? [...this.puffs, ...this.roots] : [...this.puffs];
    lit.sort((x, y) => y.far - x.far);
    if (lit.length > this.most) lit.length = this.most;
    lit.forEach((p, i) => {
      const speed = Math.exp(-4.6 * p.k);
      this.where.setXYZW(i, p.at.x, p.at.y, p.at.z, p.k);
      this.going.setXYZW(i, p.go.x, p.go.y, p.go.z, p.seed);
      this.shape.setXYZ(i, p.size, p.root === undefined ? 2.6 * speed : p.long / p.size, p.ball);
    });
    const { geometry } = this.mesh;
    geometry.instanceCount = lit.length;
    this.where.needsUpdate = this.going.needsUpdate = this.shape.needsUpdate = true;
    this.mesh.visible = lit.length > 0;
  }

  clear() { this.puffs.length = 0; this.owed = 0; this.mesh.visible = false; this.mesh.geometry.instanceCount = 0; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// --- Armen ---

// Slik røret ligger i knokkelen: bortover, og ned mot tanken. Målt fra figuren slik den er bygd, i metrene til spillet.
const [LONG, DROP] = [new THREE.Vector3(0.1595, -0.9270, 0.3389).normalize(), new THREE.Vector3(-0.40, 0, -0.90)];
DROP.addScaledVector(LONG, -LONG.dot(DROP)).normalize();
export const MUZZLE = 0.70;

function setWorld(bone, to) {
  bone.parent.getWorldQuaternion(bone.quaternion).invert().multiply(to);
  bone.updateWorldMatrix(false, true);
}

const frames = new WeakMap();
function frame(mesh, bone) {
  if (frames.has(bone)) return frames.get(bone);
  const { bones, boneInverses } = mesh.skeleton;
  const inverse = boneInverses[bones.indexOf(bone)];
  const f = { long: LONG.clone().transformDirection(inverse), drop: DROP.clone().transformDirection(inverse) };
  frames.set(bone, f);
  return f;
}

// Retter røret mot to. k er hvor langt den er kommet fra måten den går på. Tanken blir hengende under. tip får munningen.
export function aimGun(mesh, bones, to, k, ahead, tip, tank) {
  const { OverarmL: upper, UnderarmL: lower } = bones;
  const f = frame(mesh, lower);
  const side = c.crossVectors(UP, ahead).normalize().clone();                // ut til venstre for den
  const shoulder = upper.getWorldPosition(new THREE.Vector3());
  const elbow = lower.getWorldPosition(new THREE.Vector3());
  if (k > 0.001) {
    a.copy(elbow).sub(shoulder).normalize();
    b.copy(side).multiplyScalar(0.62).addScaledVector(UP, -0.78).addScaledVector(ahead, 0.10).normalize().lerp(a, 1 - k).normalize();
    setWorld(upper, upper.getWorldQuaternion(turn).premultiply(new THREE.Quaternion().setFromUnitVectors(a, b)));
    lower.updateWorldMatrix(true, true);
    lower.getWorldPosition(elbow);
    const now = lower.getWorldQuaternion(new THREE.Quaternion());
    const way = to.clone().sub(elbow).normalize();
    const down = UP.clone().negate().addScaledVector(side, 0.12);
    down.addScaledVector(way, -way.dot(down)).normalize();
    had.makeBasis(f.long, f.drop, c.crossVectors(f.long, f.drop));
    want.makeBasis(way, down, c.crossVectors(way, down));
    const then = new THREE.Quaternion().setFromRotationMatrix(want.multiply(had.transpose()));
    setWorld(lower, now.slerp(then, k));
    lower.updateWorldMatrix(false, true);
  }
  const scale = lower.getWorldScale(c).y;
  a.copy(f.long).applyQuaternion(lower.getWorldQuaternion(turn));
  tip?.copy(elbow).addScaledVector(a, MUZZLE * scale);
  tank?.copy(elbow).addScaledVector(a, 0.265 * scale).addScaledVector(b.copy(f.drop).applyQuaternion(turn), 0.118 * scale);
  return a.clone();
}
