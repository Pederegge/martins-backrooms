// Bananene i de uendelige gangene. Vanlige bananer ligger i små klaser rundt i rommene, og én gullkokosnøtt er gjemt langt fra veien ned.
// Bananene tegnes i ett kall, og skinnet rundt dem i ett til.
import * as THREE from 'three';
import { banana } from './duellting.js';
import * as look from './flater.js';
import { goldenNut } from './laasting.js';
import { Pile } from './ruinlys.js';

const HIGH = 0.5;          // meter over gulvet
const [BODY, HAND] = [0.62, 0.34]; // så nær må du være, i meter
const PULL = 0.16;         // sekunder den bruker på å fly inn til deg
const YELLOW = [1.35, 0.95, 0.14];
const GLOW = { plain: [0.5, 0.36, 0.06], gold: [1.3, 0.75, 0.16] };

let shape = null;
function form() {
  if (shape) return shape;
  const pile = new Pile();
  banana(pile, new THREE.Matrix4(), [1, 0.72, 0.1]);
  shape = pile.geometry();
  return shape;
}

const material = () => new THREE.ShaderMaterial({
  uniforms: look.shared,
  vertexShader: /* glsl */`
    attribute vec3 tint; attribute vec4 own; // lyset der den ligger, og tilfeldig tall
    uniform float uTime; varying vec3 vN, vW, vTint, vLit; varying float vGold;
    void main() {
      float a = uTime * 1.5 + own.w * 6.283;
      mat3 turn = mat3(cos(a), 0.0, -sin(a), 0.0, 1.0, 0.0, sin(a), 0.0, cos(a)) * mat3(1.0, 0.0, 0.0, 0.0, 0.94, 0.34, 0.0, -0.34, 0.94);
      vec4 w = instanceMatrix * vec4(turn * position, 1.0);
      w.y += 0.045 * sin(uTime * 2.1 + own.w * 9.0);
      vN = turn * normal; vW = w.xyz; vTint = tint * instanceColor; vLit = own.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vN, vW, vTint, vLit;
    ${look.FINISH}
    void main() {
      vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
      if (dot(n, v) < 0.0) n = -n;
      float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      vec3 c = vTint * vLit * (0.7 + 0.35 * n.y) + vTint * 0.22 + vLit * (0.3 * rim + 0.55 * pow(max(dot(reflect(-v, n), vec3(0.18, 0.97, 0.13)), 0.0), 18.0));
      c = mix(c, uFogColour * vLit * 0.4, 0.7 * fogAmount(distance(vW, cameraPosition)));
      gl_FragColor = vec4(finish(c), 1.0);
      #include <colorspace_fragment>
    }`,
});

// Skrapjernet i Build to survive, ute i dagslys og med plass til most: to muttere, en bolt og en bøyd plate. Se tvbananer.js.
export function scrapMesh(most) {
  const pile = new Pile();
  const [brass, rust, steel] = [[1.05, 0.78, 0.4], [0.72, 0.3, 0.12], [0.72, 0.74, 0.8]];
  const at = (x, y, z, a, b) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(a, b, 0)).setPosition(x, y, z);
  pile.add(new THREE.TorusGeometry(0.085, 0.036, 6, 6), at(0.05, 0.05, 0.06, 0.3, 0.4), brass);
  pile.add(new THREE.TorusGeometry(0.06, 0.027, 6, 6), at(-0.08, -0.05, 0.08, 1.2, 0.3), steel);
  pile.add(new THREE.CylinderGeometry(0.026, 0.026, 0.26, 8), at(-0.02, 0.02, -0.03, 0.9, 1.1), rust);
  pile.add(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 6), at(0.075, 0.1, -0.01, 0.9, 1.1), rust);
  pile.add(new THREE.BoxGeometry(0.24, 0.018, 0.15), at(0, -0.07, -0.05, 0.35, 0.5), rust.map((c) => c * 1.2));
  const g = pile.geometry();
  g.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: most }, (_, i) => [0.95, 0.95, 0.95, (i * 0.377) % 1]).flat()), 4));
  const mesh = new THREE.InstancedMesh(g, material(), most);
  mesh.frustumCulled = false;
  for (let i = 0; i < most; i++) mesh.setColorAt(i, new THREE.Color(1, 1, 1));
  return mesh;
}

export class Bananas {
  // spots er { x, z, gold }. light er lyset i rommene.
  constructor(group, spots, light) {
    this.list = spots.map((s, i) => ({ ...s, at: new THREE.Vector3(s.x, HIGH + (s.gold ? 0.12 : 0), s.z), size: s.gold ? 1 : 0.95, own: (i * 0.377) % 1, taken: 0 }));
    const g = form().clone();
    g.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((s, i) => {
      const l = light.at(s.x, HIGH, s.z, 0, 0, 0);
      return [0, 1, 2].map((c) => 0.35 + 1.8 * (l[c] + l[3 + c] + l[6 + c])).concat(this.list[i].own);
    })), 4));
    this.mesh = new THREE.InstancedMesh(g, material(), Math.max(1, spots.length));
    this.mesh.count = spots.length;
    this.mesh.frustumCulled = false;
    this.list.forEach((b, i) => {
      if (b.gold) { b.nut = goldenNut(); group.add(b.nut); }
      this.set(b, i, b.at, b.size);
      this.mesh.setColorAt(i, new THREE.Color(...YELLOW));
    });
    this.halos = look.billboards(this.list.map((b) => ({ place: [b.at.x, b.at.y, b.at.z, 0], size: b.gold ? [2.4, 2.4] : [1, 1], tint: [...(b.gold ? GLOW.gold : GLOW.plain), 0] })), look.halo());
    group.add(this.mesh, this.halos);
  }

  set(b, i, at, size) {
    if (b.nut) { b.nut.position.copy(at); b.nut.scale.setScalar(Math.max(0.001, size)); b.nut.visible = size > 0.02; size = 0; }
    this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(size, size, size).setPosition(at));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  get left() { return this.list.filter((b) => !b.taken).length; }

  // En annen tok den.
  gone(i) {
    const b = this.list[i];
    if (!b || b.taken) return null;
    b.taken = PULL;
    this.set(b, i, b.at, 0);
    this.halos.geometry.attributes.size.setXY(i, 0, 0);
    this.halos.geometry.attributes.size.needsUpdate = true;
    return b;
  }

  // hands er stedene til hendene. Svarer med dem du tok nå.
  update(delta, head, hands) {
    const got = [];
    this.time = (this.time ?? 0) + delta;
    for (const [i, b] of this.list.entries()) {
      if (b.nut) b.nut.rotation.y = this.time * 1.2;
      if (!b.taken) {
        if (b.nut) b.nut.position.y = b.at.y + 0.045 * Math.sin(this.time * 2.1);
        const near = (Math.hypot(b.at.x - head.x, b.at.z - head.z) < BODY && Math.abs(b.at.y - head.y) < 1.5) || hands.some((h) => h.distanceTo(b.at) < HAND);
        if (!near) continue;
        b.taken = 1e-6;
        got.push(b);
      }
      if (b.taken >= PULL) continue;
      b.taken += delta;
      const t = Math.min(1, b.taken / PULL);
      this.set(b, i, b.at.clone().lerp(new THREE.Vector3(head.x, head.y - 0.3, head.z), t * t * 0.8), b.size * (1 - t));
      this.halos.geometry.attributes.size.setXY(i, 1 - t, 1 - t);
      this.halos.geometry.attributes.size.needsUpdate = true;
    }
    return got;
  }

  dispose() {
    for (const { nut } of this.list) nut?.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.halos.material.dispose();
  }
}
