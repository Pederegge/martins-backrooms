// En rad med maur som går i ring og bærer sukker. Kommer du nær, stopper de og ser på deg.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { DUSTY, air } from './ruinlys.js';
import { SHADE, shading } from './dagslys.js';
import { rollB as roll } from './smaatt.js';

const NEAR = 2.2;       // meter før de merker deg
const PACE = 0.75;      // meter i sekundet

// En maur som ser mot +z, omtrent én meter lang. leg er hvilket bein et punkt hører til, og hvor langt ut på det. Null er kroppen.
function shape() {
  const part = (g, leg, tip = () => 0, tone = 1) => {
    const flat = g.index ? g.toNonIndexed() : g;
    flat.deleteAttribute('uv');
    const p = flat.attributes.position;
    flat.setAttribute('leg', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => [leg, tip(p.getX(i), p.getY(i), p.getZ(i)), tone]).flat(), 3));
    return flat;
  };
  const ball = (r, [x, y, z], [a, b, c]) => new THREE.SphereGeometry(r, 12, 8).scale(a, b, c).translate(x, y, z);
  const rod = (points, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q))), 5, r, 5);
  const list = [
    part(ball(0.2, [0, 0.27, -0.34], [0.85, 0.78, 1.25]), 0), part(ball(0.1, [0, 0.26, -0.03], [0.8, 0.8, 1.5]), 0), part(ball(0.15, [0, 0.32, 0.24], [1, 0.85, 1]), 0),
    ...[-1, 1].map((s) => part(ball(0.045, [s * 0.1, 0.37, 0.33], [1, 1, 1]), 0, undefined, 0)), // øynene
  ];
  for (const s of [-1, 1]) {
    for (const [k, z] of [-0.13, -0.02, 0.09].entries()) list.push(part(rod([[s * 0.06, 0.26, z], [s * 0.24, 0.4, z + (k - 1) * 0.12], [s * 0.42, 0, z + (k - 1) * 0.26]], 0.017), 1 + ((k + (s > 0 ? 1 : 0)) % 2), (x) => Math.abs(x) / 0.42));
    list.push(part(rod([[s * 0.06, 0.42, 0.32], [s * 0.13, 0.58, 0.42], [s * 0.16, 0.54, 0.6]], 0.012), 3, (x, y, z) => (z - 0.32) / 0.28));
  }
  return mergeGeometries(list);
}

export class Ants {
  // way er punktene de går innom, [x, z], og high er hvor høyt det er der. size er hvor lange de er.
  constructor(way, high, { many = 14, size = 0.42, coat = [0.2, 0.05, 0.025] } = {}) {
    this.way = new THREE.CatmullRomCurve3(way.map(([x, z]) => new THREE.Vector3(x, high, z)), true);
    this.long = this.way.getLength();
    this.high = high;
    this.size = size;
    this.ants = Array.from({ length: many }, (_, i) => ({ at: (i + 0.5 * roll(i)) / many, turn: 0, step: roll(i * 3) * 6, wary: 0, side: (roll(i * 7) - 0.5) * 0.3, brave: 0.8 + 0.5 * roll(i * 5), load: i % 2 }));
    const g = shape();
    this.walk = new THREE.InstancedBufferAttribute(new Float32Array(many * 2), 2);
    g.setAttribute('walk', this.walk);
    const material = new THREE.ShaderMaterial({
      uniforms: { ...air, ...shading, uCoat: { value: new THREE.Vector3(...coat) } },
      vertexShader: /* glsl */`
        attribute vec3 leg; attribute vec2 walk; varying vec3 vN, vP; varying float vTone;
        void main() {
          vec3 p = position;
          if (leg.x > 2.5) { p.x += leg.y * 0.07 * sin(walk.x * 0.7 + p.x * 20.0) ; p.y += leg.y * walk.y * 0.12; }
          else if (leg.x > 0.5) { float a = walk.x + (leg.x > 1.5 ? 3.1416 : 0.0); p.z += leg.y * 0.09 * sin(a) * (1.0 - walk.y); p.y += leg.y * 0.07 * max(cos(a), 0.0) * (1.0 - walk.y); }
          vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
          vP = w.xyz; vN = mat3(instanceMatrix) * normal; vTone = leg.z;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uCoat; varying vec3 vN, vP; varying float vTone;
        ${DUSTY}
        ${SHADE}
        void main() {
          vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
          float open = mix(0.15, 1.0, reaches(vP, n));
          vec3 light = uSoft * (0.72 + 0.4 * n.y) + uSunny * max(dot(n, uWay), 0.0) * open;
          vec3 c = mix(vec3(0.01), uCoat, vTone) * light * 1.6 + light * 0.35 * pow(max(dot(reflect(-uWay, n), v), 0.0), 24.0) + uSoft * 0.25 * pow(1.0 - max(dot(n, v), 0.0), 3.0) * vTone;
          gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.InstancedMesh(g, material, many);
    const grains = this.ants.filter((a) => a.load).length;
    this.grains = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.24, 0.26), new THREE.MeshBasicMaterial({ color: '#fff4e2' }), grains);
    for (const m of [this.mesh, this.grains]) m.frustumCulled = false;
    this.group = new THREE.Group();
    this.group.add(this.mesh, this.grains);
    this.spot = new THREE.Vector3();
    this.put = new THREE.Object3D();
  }

  update(delta, head) {
    const { put, spot } = this;
    const close = Math.abs(head.y - this.high) < 2.5;
    // Ingen går inn i den foran, så stopper én, blir det kø.
    this.ants.forEach((a, i) => { a.gap = ((this.ants[(i + 1) % this.ants.length].at - a.at + 1) % 1) * this.long; });
    let n = 0;
    for (const [i, a] of this.ants.entries()) {
      this.way.getPointAt(a.at, spot);
      const [dx, dz] = [head.x - spot.x, head.z - spot.z];
      const seen = close && Math.hypot(dx, dz) < NEAR * a.brave;
      a.wary += ((seen ? 1 : 0) - a.wary) * Math.min(1, delta * 6);
      const speed = PACE * (1 - a.wary) * THREE.MathUtils.clamp((a.gap - 0.55) * 3, 0, 1);
      a.at = (a.at + (speed * delta) / this.long) % 1;
      a.step += delta * (4 + speed * 24);
      const ahead = this.way.getTangentAt(a.at);
      const goal = seen ? Math.atan2(dx, dz) : Math.atan2(ahead.x, ahead.z);
      a.turn += Math.atan2(Math.sin(goal - a.turn), Math.cos(goal - a.turn)) * Math.min(1, delta * 7);
      put.position.set(spot.x + ahead.z * a.side, this.high, spot.z - ahead.x * a.side);
      put.rotation.set(-0.22 * a.wary, a.turn, 0, 'YXZ'); // den løfter hodet for å se på deg
      put.scale.setScalar(this.size);
      put.updateMatrix();
      this.mesh.setMatrixAt(i, put.matrix);
      this.walk.setXY(i, a.step, a.wary);
      if (a.load) { put.translateY(this.size * 0.56); put.translateZ(this.size * 0.2); put.rotateY(i); put.updateMatrix(); this.grains.setMatrixAt(n++, put.matrix); }
    }
    this.mesh.instanceMatrix.needsUpdate = this.grains.instanceMatrix.needsUpdate = this.walk.needsUpdate = true;
  }
}
