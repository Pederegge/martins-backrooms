// En liten kontroller som dukker opp på hånden din, med knappen du skal bruke, lysende. Bare i brillene.
// Den som trenger den, kaller need('grip', 'R') hvert bilde så lenge den skal være der. Slutter du å be om den, blir den borte av seg selv.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { canvasTexture } from './kosmos.js';

const SIZE = 1.75;             // så mye større enn en ekte kontroller
const PARTS = { trigger: 1, grip: 2, stick: 3, a: 4, x: 4, b: 5, y: 5 };
const LABELS = { grip: 'SQUEEZE', trigger: 'SQUEEZE', stick: 'STICK' }; // resten er bare bokstaven
const FADE = 7;

const at = new THREE.Vector3();
const [x, y, z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const turn = new THREE.Matrix4();

// Sett ovenfra med fingrene framover (-z). side er -1 for venstre. Bokstavknappene er på innsiden, og det er gripeknappen også.
function shape(side) {
  const parts = [];
  const add = (g, part, place) => {
    const loose = g.index ? g.toNonIndexed() : g;
    if (place) loose.applyMatrix4(place);
    loose.deleteAttribute('uv');
    loose.setAttribute('part', new THREE.Float32BufferAttribute(new Float32Array(loose.attributes.position.count).fill(part), 1));
    loose.computeBoundingBox();
    const mid = loose.boundingBox.getCenter(new THREE.Vector3());
    loose.setAttribute('mid', new THREE.Float32BufferAttribute(Array.from({ length: loose.attributes.position.count }, () => mid.toArray()).flat(), 3));
    parts.push(loose);
  };
  const place = (px, py, pz, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(px, py, pz);
  add(new THREE.CapsuleGeometry(0.0155, 0.07, 5, 14), 0, place(0, -0.034, 0.05, 1.12));              // håndtaket
  add(new THREE.CylinderGeometry(0.029, 0.025, 0.018, 24), 0, place(0, 0, -0.004, 0.12));            // flaten med knappene
  add(new THREE.CapsuleGeometry(0.0085, 0.016, 4, 12), 1, place(0, -0.018, -0.026, 1.0));            // avtrekkeren
  add(new THREE.CapsuleGeometry(0.0075, 0.02, 4, 12), 2, place(-side * 0.0165, -0.03, 0.036, 1.12)); // gripeknappen
  add(new THREE.CylinderGeometry(0.0085, 0.0065, 0.013, 16), 3, place(side * 0.0115, 0.014, -0.010));
  add(new THREE.CylinderGeometry(0.0058, 0.0058, 0.007, 16), 4, place(-side * 0.0085, 0.0115, 0.006));
  add(new THREE.CylinderGeometry(0.0058, 0.0058, 0.007, 16), 5, place(-side * 0.0125, 0.0125, -0.010));
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return g;
}

const shell = () => new THREE.ShaderMaterial({
  uniforms: { uLit: { value: 0 }, uShow: { value: 0 }, uBeat: { value: 0 } }, transparent: true,
  vertexShader: `attribute float part; attribute vec3 mid; uniform float uLit, uBeat, uShow; varying vec3 vN, vV; varying float vLit;
    void main() {
      vLit = abs(part - uLit) < 0.5 ? 1.0 : 0.0;
      vec3 p = mid + (position - mid) * (1.0 + vLit * (0.35 + 0.3 * uBeat));
      vec4 v = modelViewMatrix * vec4(p, 1.0); vN = normalMatrix * normal; vV = -v.xyz;
      gl_Position = projectionMatrix * v;
      gl_Position.z = -gl_Position.w + (gl_Position.z + gl_Position.w) * 0.02; // foran hånden og alt annet
    }`,
  fragmentShader: `uniform float uShow, uBeat; varying vec3 vN, vV; varying float vLit;
    void main() {
      vec3 n = normalize(vN), v = normalize(vV);
      float rim = pow(1.0 - abs(dot(n, v)), 2.0), up = 0.5 + 0.5 * n.y;
      vec3 c = mix(vec3(0.035, 0.045, 0.07), vec3(0.16, 0.19, 0.27), up) + rim * vec3(0.2, 0.28, 0.4);
      c = mix(c, vec3(1.0, 0.56, 0.03) * (0.75 + 0.35 * up + 0.5 * uBeat) + rim * 0.3, vLit);
      gl_FragColor = vec4(c, uShow);
      #include <colorspace_fragment>
    }`,
});

const labels = new Map();
function label(text) {
  if (labels.has(text)) return labels.get(text);
  const wide = text.length > 1 ? 400 : 128;
  const { pen, map } = canvasTexture(wide, 128);
  pen.clearRect(0, 0, wide, 128);
  pen.beginPath();
  pen.roundRect(8, 8, wide - 16, 112, 56);
  pen.fillStyle = '#ffb01f';
  pen.fill();
  pen.lineWidth = 8;
  pen.strokeStyle = '#2a1800';
  pen.stroke();
  pen.fillStyle = '#2a1800';
  pen.font = `900 ${text.length > 1 ? 66 : 84}px ui-rounded, system-ui, sans-serif`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(text, wide / 2, 68);
  map.needsUpdate = true;
  labels.set(text, { map, wide: wide / 128 });
  return labels.get(text);
}

export class KeyShow {
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.sides = {};
    for (const side of ['L', 'R']) {
      const mesh = new THREE.Mesh(shape(side === 'L' ? -1 : 1), shell());
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false }));
      mesh.scale.setScalar(SIZE);
      mesh.renderOrder = 985;
      sign.renderOrder = 986;
      mesh.frustumCulled = sign.frustumCulled = false;
      mesh.visible = sign.visible = false;
      game.scene.add(mesh, sign);
      this.sides[side] = { mesh, sign, show: 0, key: null, asked: null };
    }
  }

  // key er grip, trigger, stick, a, b, x eller y. sides er L, R eller LR.
  need(key, sides = 'R') { for (const side of sides) this.sides[side].asked = key; }

  get showing() { return Object.values(this.sides).some((s) => s.asked || s.show > 0.3); }

  // quiet er når ingenting skal vises, for eksempel midt i en film.
  update(delta, hands, quiet = false) {
    const { game } = this;
    this.time += delta;
    const beat = 0.5 + 0.5 * Math.sin(this.time * 6.5);
    for (const [side, s] of Object.entries(this.sides)) {
      const hand = hands[side];
      const key = quiet || !game.inVR || !hand ? null : s.asked;
      s.asked = null;
      if (key && key !== s.key && s.show < 0.05) {
        s.key = key;
        const { map, wide } = label(LABELS[key] ?? key.toUpperCase());
        s.sign.material.map = map;
        s.sign.material.needsUpdate = true;
        s.sign.scale.set(0.052 * wide, 0.052, 1);
        s.mesh.material.uniforms.uLit.value = PARTS[key];
      }
      const want = key && key === s.key ? 1 : 0;
      s.show = THREE.MathUtils.clamp(s.show + (want ? 1 : -1) * delta * FADE, 0, 1);
      const on = s.show > 0 && Boolean(hand);
      s.mesh.visible = s.sign.visible = on;
      if (!on) continue;
      const { mesh, sign } = s;
      z.copy(hand.direction).negate().normalize();
      y.copy(hand.up ?? THREE.Object3D.DEFAULT_UP);
      y.addScaledVector(z, -y.dot(z)).normalize();
      x.crossVectors(y, z);
      mesh.quaternion.setFromRotationMatrix(turn.makeBasis(x, y, z));
      mesh.position.copy(hand.position).addScaledVector(y, 0.05);
      mesh.material.uniforms.uShow.value = s.show;
      mesh.material.uniforms.uBeat.value = beat;
      at.copy(mesh.position).y += 0.135 + 0.008 * beat;
      sign.position.copy(at);
      sign.lookAt(game.head);
      sign.material.opacity = s.show;
    }
  }
}
