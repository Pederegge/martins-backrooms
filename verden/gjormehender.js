// Håndavtrykk i gjørme på stubben. Vennene dine har satt sine, og det er plass til ditt. Er det satt, står det der alltid.
import * as THREE from 'three';
import { trunkShape } from './jungel.js';
import { GLOWING, shader } from './kosmos.js';
import { TESTING } from './tester.js';

const STORE = `chimps.avtrykk${TESTING ? '.test' : ''}`;
const TOUCH = 0.17;     // så nær må hånden være, i meter
const REACH = 2.4;      // så nær må du være på skjerm
const SIZE = 0.23;
const STEPS = 6;
// Hvor de sitter: sidelengs langs barken og oppover, i meter, og hvor mye de er vridd, størrelsen og fargen. Det siste er ditt.
const PRINTS = [[-0.3, 1.16, 0.3, 1.2, '#a06a3a'], [-0.08, 0.93, -0.15, 0.95, '#c08a52'], [0.12, 1.24, 0.1, 0.8, '#b0753f'], [0.3, 0.98, -0.2, 1, '#cf9a5e']];
const MINE = PRINTS.length - 1;

const placed = () => { try { return Boolean(localStorage.getItem(STORE)); } catch { return false; } };

// To bilder ved siden av hverandre: et avtrykk, og omrisset av et som mangler.
export function picture() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 256 });
  const pen = canvas.getContext('2d');
  const hand = (grow) => {
    const blob = (x, y, rx, ry, turn = 0) => { pen.beginPath(); pen.ellipse(x, y, rx + grow, ry + grow, turn, 0, Math.PI * 2); pen.fill(); };
    blob(128, 168, 46, 50);
    for (const [x, y, ry, turn] of [[84, 88, 36, -0.28], [114, 68, 42, -0.08], [146, 72, 40, 0.1], [174, 94, 33, 0.3]]) blob(x, y, 14, ry, turn);
    blob(62, 158, 14, 34, -0.95);
  };
  pen.fillStyle = '#fff';
  hand(0);
  // Gjørma har ikke tatt overalt.
  pen.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 46; i++) { const a = i * 2.4; const far = 14 * Math.sqrt(i); pen.globalAlpha = 0.35; pen.beginPath(); pen.arc(128 + far * Math.cos(a), 138 + far * Math.sin(a), 2 + (i % 4), 0, 7); pen.fill(); }
  pen.globalAlpha = 1;
  pen.globalCompositeOperation = 'source-over';
  pen.translate(256, 0);
  hand(5);
  pen.globalCompositeOperation = 'destination-out';
  pen.save();
  pen.beginPath();
  pen.rect(0, 0, 256, 256);
  pen.clip(); // det første bildet skal stå
  hand(-2);
  pen.restore();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Stubben de sitter på, lagt til i en Pile. y er bakken, og toppen er en ren flate med årringer.
export function addStub(trunk, { x, y, z, r, tall, roots = 0.4 }) {
  trunk.add(trunkShape({ x, y, z, r, tall, sides: 30, rows: 10, roots, seed: 0.37, broken: 1 }), new THREE.Matrix4(), [0.95, 0.88, 0.78]);
  const at = (up) => new THREE.Matrix4().makeTranslation(x, y + tall + up, z);
  trunk.add(new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.04, 28), at(-0.02), [1.7, 1.35, 0.9], 0.6);
  for (const k of [0.2, 0.42, 0.62, 0.8, 0.95]) trunk.add(new THREE.TorusGeometry(r * k, 0.007, 4, 30).rotateX(Math.PI / 2), at(0.001), [0.6, 0.42, 0.26]);
}

export class HandPrints {
  // bark er stammen de sitter på, og turn retningen de vender.
  constructor(game, group, bark, { x, y, z, turn }) {
    Object.assign(this, { game, x, z, mine: placed() });
    const [place, uv, colour, index] = [[], [], [], []];
    const ray = new THREE.Raycaster();
    bark.updateMatrixWorld(true);
    const [from, way] = [new THREE.Vector3(), new THREE.Vector3()];
    PRINTS.forEach(([aside, up, twist, size, tint], n) => {
      const c = new THREE.Color(n === MINE && !this.mine ? '#e9dcb8' : tint);
      for (let j = 0; j <= STEPS; j++) for (let i = 0; i <= STEPS; i++) {
        const [u, v] = [i / STEPS, j / STEPS];
        const [px, py] = [(u - 0.5) * SIZE * size, (v - 0.5) * SIZE * size * 1.1];
        const along = aside + px * Math.cos(twist) - py * Math.sin(twist);
        const a = turn + along / 0.68; // rundt stammen
        from.set(x + 3 * Math.sin(a), y + up + px * Math.sin(twist) + py * Math.cos(twist), z + 3 * Math.cos(a));
        way.set(-Math.sin(a), 0, -Math.cos(a));
        ray.set(from, way);
        const far = (ray.intersectObject(bark)[0]?.distance ?? 2.3) - 0.008;
        place.push(from.x + way.x * far, from.y, from.z + way.z * far);
        uv.push(u / 2, v);
        colour.push(c.r, c.g, c.b);
      }
      const base = n * (STEPS + 1) ** 2;
      for (let j = 0; j < STEPS; j++) for (let i = 0; i < STEPS; i++) { const k = base + j * (STEPS + 1) + i; index.push(k, k + 1, k + STEPS + 1, k + 1, k + STEPS + 2, k + STEPS + 1); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
    g.setIndex(index);
    this.material = new THREE.MeshBasicMaterial({ map: picture(), vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.mesh = new THREE.Mesh(g, this.material);
    group.add(this.mesh);
    this.first = MINE * (STEPS + 1) ** 2;
    this.spot = new THREE.Vector3().fromArray(place, 3 * (this.first + Math.floor((STEPS + 1) ** 2 / 2)));
    this.dress();
    this.time = 0;
  }

  // Ditt er et omriss til du har satt det.
  dress() {
    const { uv, color } = this.mesh.geometry.attributes;
    const c = new THREE.Color(this.mine ? PRINTS[MINE][4] : '#e9dcb8');
    for (let i = 0; i < (STEPS + 1) ** 2; i++) {
      uv.setX(this.first + i, (i % (STEPS + 1)) / STEPS / 2 + (this.mine ? 0 : 0.5));
      color.setXYZ(this.first + i, c.r, c.g, c.b);
    }
    uv.needsUpdate = color.needsUpdate = true;
  }

  press() {
    this.mine = true;
    try { localStorage.setItem(STORE, '1'); } catch { /* da huskes det bare nå */ }
    this.dress();
    this.game.sound?.from('kroppsfall', this.spot.toArray(), { level: 0.6, rate: 2.1, reach: 3 });
    this.game.shudder?.(0.7, 120);
  }

  // På skjerm: står du ved det og ser på det, setter du det med knappen for å bruke ting.
  click() {
    const { game, spot } = this;
    if (this.mine || game.inVR || game.head.distanceTo(spot) > REACH || spot.clone().sub(game.head).normalize().dot(game.forward) < 0.75) return false;
    this.press();
    return true;
  }

  // call er sant når ditt skal lyse, så du ser hvor hånda skal.
  update(dark, delta = 0, call = false) {
    this.material.color.setScalar(1 - 0.8 * dark);
    if (call && !this.mine) this.beckon(delta); else if (this.halo) this.halo.visible = false;
    const { game } = this;
    if (this.mine || !game.inVR || Math.hypot(game.head.x - this.x, game.head.z - this.z) > 2.2) return;
    for (const h of Object.values(game.hands())) if (h && h.position.distanceTo(this.spot) < TOUCH) { this.press(); return; }
  }

  // Et varmt lys som puster rundt omrisset.
  beckon(delta) {
    this.time += delta;
    if (!this.halo) {
      this.halo = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), shader({ uShow: { value: 0 } }, `uniform float uShow; void main() {
        float r = length(vUv * 2.0 - 1.0);
        gl_FragColor = vec4(vec3(1.0, 0.76, 0.3) * (0.9 * pow(max(1.0 - r, 0.0), 2.0) + 0.5 * smoothstep(0.07, 0.0, abs(r - 0.35 - 0.5 * fract(uTime * 0.6))) * (1.0 - fract(uTime * 0.6))) * uShow, 1.0);
        #include <colorspace_fragment>
      }`, GLOWING));
      const out = new THREE.Vector3(this.spot.x - this.x, 0, this.spot.z - this.z).normalize();
      this.halo.position.copy(this.spot).addScaledVector(out, 0.05);
      this.halo.lookAt(this.halo.position.clone().add(out));
      this.halo.frustumCulled = false;
      this.mesh.parent.add(this.halo);
    }
    this.halo.visible = true;
    this.halo.material.uniforms.uShow.value = Math.min(1, this.time) * (0.7 + 0.3 * Math.sin(this.time * 4));
  }

  dispose() {
    this.halo?.removeFromParent();
    this.halo?.geometry.dispose();
    this.halo?.material.dispose();
    this.material.map.dispose(); this.material.dispose(); this.mesh.geometry.dispose(); this.mesh.removeFromParent();
  }
}
