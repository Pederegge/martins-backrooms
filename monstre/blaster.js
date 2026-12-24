// Blasteren til venstre hånd. Den sitter oppå hånden, så du fortsatt kan gå med armen.
// Den skyter energikuler. Etter noen skudd er den varm og må hvile litt.
// Minibossen har en likedan. Kulene dens er store og trege, og du kan slå dem tilbake med sverdet.
import * as THREE from 'three';
import { HEIGHT } from '../verden/bane.js';
import { BRONZE, COPPER, DARK, Kit, STEEL, lathe, metal, pits, skull } from './klinge.js';

const AGAIN = 0.28;      // sekunder mellom skuddene
const SHOTS = 6;         // så mange skudd før den er varm
const COOL = 1.5;        // sekunder den hviler da
const FAST = 17;         // farten på kulene dine, i meter i sekundet
const SLOW = 3.4;        // og på dem som kommer mot deg
const FAR = 40;
const MANY = 10;         // så mange kuler kan være i lufta

const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
const ahead = new THREE.Vector3(0, 0, -1);

// Løpet peker langs minus Z, og hånden er i origo.
export function blasterMesh() {
  const root = new THREE.Group();
  const uniforms = { uTime: { value: 0 }, uPower: { value: 1 }, uFlash: { value: 0 }, uColour: { value: new THREE.Color(0.75, 0.16, 1) } };
  const kit = new Kit();
  const along = [Math.PI / 2, 0, 0]; // dreide former ligger langs løpet
  kit.add(new THREE.BoxGeometry(0.05, 0.05, 0.20), DARK, { at: [0, 0.055, -0.02] });
  kit.add(new THREE.BoxGeometry(0.062, 0.018, 0.23), BRONZE, { at: [0, 0.086, -0.02] });
  kit.add(lathe([[0, -0.20], [0.020, -0.20], [0.030, -0.185], [0.030, -0.17], [0.020, -0.16], [0.019, -0.09], [0.026, -0.08], [0.026, -0.06], [0.019, -0.05], [0.019, 0.02]], 14), STEEL, { at: [0, 0.058, -0.06], turn: along });
  for (let i = 0; i < 3; i++) kit.add(new THREE.TorusGeometry(0.029, 0.004, 6, 16), BRONZE, { at: [0, 0.058, -0.165 - i * 0.022] });
  for (const m of [-1, 1]) {
    for (let i = 0; i < 6; i++) kit.add(new THREE.TorusGeometry(0.010, 0.0024, 6, 10), COPPER, { at: [m * 0.034, 0.055, -0.09 + i * 0.012] });
    kit.add(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 8), DARK, { at: [m * 0.034, 0.055, -0.06], turn: along });
    // Klørne rundt munningen.
    kit.add(new THREE.ConeGeometry(0.008, 0.07, 5), STEEL, { at: [m * 0.027, 0.058, -0.275], turn: [-Math.PI / 2, 0, 0] });
  }
  kit.add(new THREE.ConeGeometry(0.008, 0.07, 5), STEEL, { at: [0, 0.088, -0.275], turn: [-Math.PI / 2, 0, 0] });
  kit.add(skull(), BRONZE, { at: [0, 0.062, 0.088], turn: [0, 0, 0], size: 0.027, shade: pits });
  // Spennene som holder den fast på hånden.
  for (const z of [-0.03, 0.05]) kit.add(new THREE.TorusGeometry(0.044, 0.006, 6, 18), DARK, { at: [0, 0.012, z], size: [1, 0.95, 1.6] });
  root.add(kit.mesh(metal(uniforms)));
  const light = new Kit();
  light.add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.075, 10), DARK, { at: [0, 0.099, -0.005], turn: along });
  light.add(new THREE.SphereGeometry(0.014, 10, 8), DARK, { at: [0, 0.058, -0.262] });
  const glow = metal(uniforms, 0.8);
  root.add(light.mesh(glow));
  return {
    root, uniforms,
    // charge er hvor klar den er til å skyte, fra 0 til 1.
    update(delta, charge, flash) {
      uniforms.uTime.value += delta;
      uniforms.uFlash.value = flash * 0.35;
      glow.uniforms.uGlow.value = 0.1 + 0.8 * charge;
    },
  };
}

// En lysende kule, sett fra alle kanter.
function boltMesh(colour) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { uColour: { value: new THREE.Vector3(...colour) }, uTail: { value: new THREE.Vector3() }, uSize: { value: 0.1 }, uTime: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform vec3 uTail; uniform float uSize; varying vec2 vAt;
      void main() {
        vAt = position.xy * 2.0;
        vec3 middle = modelMatrix[3].xyz;
        vec3 way = normalize(cameraPosition - middle);
        vec3 along = uTail - way * dot(uTail, way);
        float span = length(along);
        vec3 up = span > 0.001 ? along / span : vec3(0.0, 1.0, 0.0);
        vec3 aside = normalize(cross(up, way));
        vec3 p = middle + aside * vAt.x * uSize + up * vAt.y * (uSize + span * 0.5) + along * 0.5;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform vec3 uColour; uniform float uTime; varying vec2 vAt;
      void main() {
        float r = length(vAt);
        float ring = 0.85 + 0.15 * sin(atan(vAt.y, vAt.x) * 5.0 + uTime * 14.0);
        vec3 c = uColour * pow(max(0.0, 1.0 - r), 1.6) * 1.6 * ring + vec3(1.0) * pow(max(0.0, 1.0 - r * 2.2), 2.0);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

export class Blaster {
  constructor(scene) {
    this.model = blasterMesh();
    this.root = this.model.root;
    this.root.visible = false;
    this.owned = false;
    this.bolts = Array.from({ length: MANY }, (_, i) => ({ mesh: boltMesh(i < 6 ? [0.55, 0.12, 1] : [1, 0.2, 0.06]), mine: i < 6, live: false, at: new THREE.Vector3(), way: new THREE.Vector3(), gone: 0 }));
    scene.add(this.root, ...this.bolts.map((o) => o.mesh));
    this.reset();
  }

  reset() {
    this.wait = 0;
    this.heat = 0;
    this.flash = 0;
    this.kick = 0;
    for (const o of this.bolts) this.stop(o);
  }

  stop(bolt) { bolt.live = bolt.mesh.visible = false; }

  // Holder den på venstre hånd, eller nede til venstre i bildet på skjermen.
  carry(delta, hand, camera, big = 1) {
    const { root } = this;
    this.wait = Math.max(0, this.wait - delta);
    this.heat = Math.max(0, this.heat - delta * (SHOTS / COOL) * (this.hot ? 1 : 0.35));
    if (this.heat === 0) this.hot = false;
    this.flash = Math.max(0, this.flash - delta * 5);
    this.kick = Math.max(0, this.kick - delta * 7);
    root.visible = this.owned && Boolean(hand || camera);
    if (!root.visible) return;
    if (hand) {
      root.position.copy(hand.position).addScaledVector(hand.direction, -0.03 * this.kick);
      const up = hand.up ?? THREE.Object3D.DEFAULT_UP;
      root.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(a.set(0, 0, 0), hand.direction, up));
    } else {
      root.position.set(-0.24, -0.25, -0.42 + 0.05 * this.kick).applyMatrix4(camera.matrixWorld);
      camera.getWorldQuaternion(root.quaternion);
    }
    root.scale.setScalar(big);
    root.updateMatrixWorld(true);
    this.model.update(delta, this.hot ? 0 : 1 - this.heat / SHOTS, this.flash);
  }

  get ready() { return this.owned && this.root.visible && this.wait <= 0 && !this.hot; }

  // Skyter dit løpet peker. Svarer ja når det gikk et skudd.
  fire(aim = null) {
    if (!this.ready) return false;
    const from = a.set(0, 0.058, -0.29).applyMatrix4(this.root.matrixWorld);
    const way = b.copy(ahead).applyQuaternion(this.root.quaternion);
    if (aim) way.copy(aim).sub(from).normalize();
    this.send(from, way, true);
    this.wait = AGAIN;
    this.heat += 1;
    if (this.heat >= SHOTS) this.hot = true;
    this.flash = this.kick = 1;
    return true;
  }

  send(from, way, mine, speed = mine ? FAST : SLOW, size = mine ? 0.075 : 0.26) {
    const bolt = this.bolts.find((o) => o.mine === mine && !o.live);
    if (!bolt) return;
    Object.assign(bolt, { live: true, gone: 0, speed, size, back: false });
    bolt.at.copy(from);
    bolt.way.copy(way).normalize();
    const { uTail, uSize } = bolt.mesh.material.uniforms;
    uTail.value.copy(bolt.way).multiplyScalar(-(mine ? 0.55 : 0.25));
    uSize.value = size;
  }

  // Flytter kulene. touch(kule, fra) svarer ja når kulen har truffet noe.
  fly(delta, bane, touch) {
    for (const bolt of this.bolts) {
      if (!bolt.live) continue;
      const from = a.copy(bolt.at);
      const step = bolt.speed * delta;
      bolt.at.addScaledVector(bolt.way, step);
      bolt.gone += step;
      bolt.mesh.material.uniforms.uTime.value += delta;
      const floor = bane.groundAt?.(bolt.at.x, bolt.at.z) ?? 0;
      const wall = bolt.at.y < HEIGHT && bane.wallsBetween(from.x, from.z, bolt.at.x, bolt.at.z) > 0;
      const hit = touch(bolt, from, wall);
      if (hit || wall || bolt.at.y < floor - 0.1 || bolt.gone > FAR) this.stop(bolt);
      else {
        bolt.mesh.position.copy(bolt.at);
        bolt.mesh.visible = true;
      }
    }
  }
}

// Hvor nær kommer veien fra from til to et punkt?
export function passes(from, to, point) {
  const line = to.clone().sub(from);
  const t = THREE.MathUtils.clamp(point.clone().sub(from).dot(line) / Math.max(1e-6, line.lengthSq()), 0, 1);
  return line.multiplyScalar(t).add(from).distanceTo(point);
}
