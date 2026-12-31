// Plasmaet fiendene slipper: små glødende patroner som spretter ut, blir liggende og går rett i blasteren når du kommer nær.
// Noen ganger er det ild, strøm eller syre i en av dem, se ladninger.js. De er større, har sin egen farge.
import * as THREE from 'three';
import { LOADS } from './ladninger.js';

const MANY = 8;        // plass til de som ligger, og de som er på vei bort
const MOST = 3;        // flere enn dette blir ikke liggende. Da slukner den eldste
const LIES = 14;       // sekunder før de slukner
const PULLS = 2.4;    // herfra triller den til deg
const TAKE = 1.15;     // så nær må du gå, i meter
const HAND = 0.45;     // eller så nær må hånden være
export const EACH = 2; // så mange skudd er det i hver

const GONE = 0.5;      // så fort krymper den bort

const NOTHING = new THREE.Matrix4().makeScale(0, 0, 0);
const [place, turn, size] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()];
const tilt = new THREE.Euler();

// En kort sylinder av plasma med en metallkrage i hver ende. band er 1 på metallet.
function cell() {
  const g = new THREE.LatheGeometry([[0, -0.075], [0.030, -0.075], [0.034, -0.068], [0.034, -0.046], [0.026, -0.044], [0.026, 0.044], [0.034, 0.046], [0.034, 0.068], [0.030, 0.075], [0, 0.075]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
  const { position } = g.attributes;
  g.setAttribute('band', new THREE.Float32BufferAttribute(Array.from({ length: position.count }, (_, i) => (Math.abs(position.getY(i)) > 0.045 ? 1 : 0)), 1));
  return g;
}

const PLAIN = new THREE.Color(0, 0, 0);
const dyed = Object.fromEntries(Object.entries(LOADS).map(([k, l]) => [k, new THREE.Color(...l.colour)]));
const FRAGMENT = `uniform float uTime; varying float vBand; varying vec3 vN, vV, vAt, vDye;
  void main() {
    float face = max(dot(normalize(vN), normalize(vV)), 0.0);
    float run = 0.5 + 0.5 * sin(vAt.y * 90.0 - uTime * 5.0 + 2.0 * sin(atan(vAt.z, vAt.x) * 2.0));
    float own = step(0.01, vDye.r + vDye.g + vDye.b);
    vec3 plasma = mix(mix(vec3(0.02, 0.30, 0.95), vec3(0.55, 0.95, 1.0), run * face), mix(vDye * 0.7, vDye + 0.45, run * face), own) * (0.9 + 0.4 * pow(1.0 - face, 2.0));
    gl_FragColor = vec4(mix(plasma, vec3(0.10, 0.12, 0.15) + 0.35 * pow(face, 6.0) + 0.06 * vDye, step(0.5, vBand)), 1.0);
    #include <colorspace_fragment>
  }`;

// En patron for seg selv, til boka.
export function cellMesh(load) {
  return new THREE.Mesh(cell(), new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0.6 }, uDye: { value: dyed[load] ?? PLAIN } }, fragmentShader: FRAGMENT,
    vertexShader: 'uniform vec3 uDye; attribute float band; varying float vBand; varying vec3 vN, vV, vAt, vDye; void main() { vBand = band; vAt = position; vDye = uDye; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -w.xyz; gl_Position = projectionMatrix * w; }',
  }));
}

export class Ammo {
  constructor(scene) {
    this.uniforms = { uTime: { value: 0 } };
    this.mesh = new THREE.InstancedMesh(cell(), new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: 'attribute float band; varying float vBand; varying vec3 vN, vV, vAt, vDye; void main() { vBand = band; vAt = position; vDye = instanceColor; mat4 m = modelViewMatrix * instanceMatrix; vec4 w = m * vec4(position, 1.0); vN = mat3(m) * normal; vV = -w.xyz; gl_Position = projectionMatrix * w; }',
      fragmentShader: FRAGMENT,
    }), MANY);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.list = Array.from({ length: MANY }, () => ({ left: 0, at: new THREE.Vector3(), speed: new THREE.Vector3(), floor: 0, spin: 0, load: null, worth: 1 }));
    for (let i = 0; i < MANY; i++) this.mesh.setColorAt(i, PLAIN);
    this.next = 0;
    scene.add(this.mesh);
  }

  // De som ligger ute nå, de eldste først.
  get lying() { return this.list.filter((o) => o.left > GONE).sort((p, q) => p.left - q.left); }

  // load er ild, strøm eller syre. Uten er det vanlig plasma. Er det flere, blir det én stor patron i stedet for mange små.
  drop(at, floor, count = 1, load = null) {
    const o = this.list[this.next];
    this.mesh.setColorAt(this.next, load ? dyed[load] : PLAIN);
    this.mesh.instanceColor.needsUpdate = true;
    this.next = (this.next + 1) % MANY;
    const w = Math.random() * 2 * Math.PI;
    o.at.copy(at);
    o.speed.set(Math.cos(w) * 1.1, 2.6 + Math.random(), Math.sin(w) * 1.1);
    Object.assign(o, { left: LIES, floor, spin: Math.random() * 6, load, worth: count });
    const { lying } = this;
    for (const old of lying.slice(0, Math.max(0, lying.length - MOST))) old.left = GONE;
  }

  // take() kalles for hver du tar. room(slag) er om du har plass til den. Har du ikke det, blir den liggende, og full() sier fra.
  update(delta, { head, hands = [], take, room = () => true, full = () => {}, solid = () => false }) {
    let any = false;
    this.uniforms.uTime.value += delta;
    this.list.forEach((o, i) => {
      if (o.left <= 0) { this.mesh.setMatrixAt(i, NOTHING); return; }
      o.left -= delta;
      o.spin += delta * 1.6;
      const rest = o.floor + 0.22;
      if (o.at.y > rest || o.speed.y > 0) {
        o.speed.y -= 9 * delta;
        const [x, z] = [o.at.x, o.at.z];
        o.at.addScaledVector(o.speed, delta);
        if (solid(x, z, o.at.x, o.at.z)) { o.at.x = x; o.at.z = z; o.speed.x = o.speed.z = 0; }
        if (o.at.y < rest && o.speed.y < 0) { o.at.y = rest; o.speed.set(0, 0, 0); }
      }
      // På vei ned kan du også ta den, så du ikke må vente på at den lander.
      const fits = room(o.load);
      if (o.speed.y <= 0 && (Math.hypot(o.at.x - head.x, o.at.z - head.z) < TAKE || hands.some((h) => h.position.distanceTo(o.at) < HAND))) {
        if (!fits) full(o.load);
        else if (take(o.at, o.load, o.worth)) o.left = 0;
      } else if (fits && o.at.y <= rest) {
        // Er du like ved, triller den bort til deg.
        const [dx, dz] = [head.x - o.at.x, head.z - o.at.z];
        const far = Math.hypot(dx, dz);
        const step = Math.min(1, delta * 2.6 / Math.max(far, 0.01));
        if (far < PULLS && far > TAKE && !solid(o.at.x, o.at.z, o.at.x + dx * step, o.at.z + dz * step)) { o.at.x += dx * step; o.at.z += dz * step; }
      }
      any ||= o.left > 0;
      // De siste sekundene blafrer de rolig, så du ser at de er på vei bort.
      const s = o.left <= 0 ? 0 : Math.min(1, o.left * 2) * (o.left < 5 ? 0.8 + 0.2 * Math.sin(o.left * 8) : 1);
      turn.setFromEuler(tilt.set(0.45, o.spin, 0));
      this.mesh.setMatrixAt(i, place.compose(size.set(o.at.x, o.at.y + 0.03 * Math.sin(o.spin * 1.7), o.at.z).clone(), turn, size.setScalar(s * (o.load ? 2 : 1.25 + 0.3 * Math.min(2, o.worth - 1)))));
    });
    this.mesh.visible = any;
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear() { for (const o of this.list) o.left = 0; this.mesh.visible = false; }
}
