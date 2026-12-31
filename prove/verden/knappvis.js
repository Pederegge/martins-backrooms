// En liten kontroller som dukker opp på hånden din, med knappen du skal bruke, lysende. Bare i brillene.
// Den som trenger den, kaller need('grip', 'R') hvert bilde så lenge den skal være der. Slutter du å be om den, blir den borte av seg selv.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { canvasTexture } from './kosmos.js';

const SIZE = 1.6;              // så mye større enn en ekte kontroller
const LIFT = 0.13;             // så høyt over hånden, i meter
const BESIDE = 0.15;           // og så langt ut fra skjermen på armen
const PARTS = { trigger: 1, grip: 2, stick: 3, a: 4, x: 4, b: 5, y: 5 };
const LABELS = { grip: 'SIDE', trigger: 'SQUEEZE', stick: 'STICK' }; // resten er bare bokstaven
const FADE = 7;

const at = new THREE.Vector3();

// Kontrollerne til Quest 3 i ekte form, begge i én fil. _part er midten av delen hjørnet hører til, og nummeret på delen. Laget av verktoy/touchplus.py.
let file = null;
const shapes = () => (file ??= new GLTFLoader().loadAsync(new URL('./modeller/touchplus.glb', import.meta.url).href)
  .then(({ scene }) => ({ L: scene.getObjectByName('L').geometry, R: scene.getObjectByName('R').geometry }))
  .catch((error) => { file = null; throw error; }));

const shell = () => new THREE.ShaderMaterial({
  uniforms: { uLit: { value: 0 }, uShow: { value: 0 }, uBeat: { value: 0 } }, transparent: true,
  vertexShader: `attribute vec4 _part; attribute vec4 color; uniform float uLit, uBeat, uShow; varying vec3 vN, vV, vC; varying float vLit;
    void main() {
      vC = color.rgb; vLit = abs(_part.w - uLit) < 0.5 ? 1.0 : 0.0;
      vec3 p = _part.xyz + (position - _part.xyz) * (1.0 + vLit * (0.35 + 0.3 * uBeat));
      vec4 v = modelViewMatrix * vec4(p, 1.0); vN = normalMatrix * normal; vV = -v.xyz;
      gl_Position = projectionMatrix * v;
      gl_Position.z = -gl_Position.w + (gl_Position.z + gl_Position.w) * (0.02 - 0.012 * vLit); // og knappen du skal bruke, synes gjennom kontrolleren
      // // foran hånden og alt annet
    }`,
  fragmentShader: `uniform float uShow, uBeat; varying vec3 vN, vV, vC; varying float vLit;
    void main() {
      vec3 n = normalize(vN), v = normalize(vV);
      float rim = pow(1.0 - abs(dot(n, v)), 2.0), up = 0.5 + 0.5 * n.y;
      vec3 c = vC * vC * mix(vec3(0.3, 0.34, 0.42), vec3(0.95), up) + rim * vec3(0.1, 0.14, 0.2);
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
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), shell());
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false }));
      mesh.scale.setScalar(SIZE);
      mesh.renderOrder = 976;
      sign.renderOrder = 977; // bak teksten som forklarer knappen
      mesh.frustumCulled = sign.frustumCulled = false;
      mesh.visible = sign.visible = false;
      game.scene.add(mesh, sign);
      shapes().then((all) => { mesh.geometry = all[side]; }).catch((error) => { console.warn(error); });
      this.sides[side] = { mesh, sign, show: 0, key: null, asked: null };
    }
  }

  // key er grip, trigger, stick, a, b, x eller y. sides er L, R eller LR.
  need(key, sides = 'R') { for (const side of sides) this.sides[side].asked = key; }

  get showing() { return Object.values(this.sides).some((s) => s.asked || s.show > 0.3); }

  // Der de som synes, er nå.
  places() { return Object.values(this.sides).filter((s) => s.mesh.visible).map((s) => s.mesh.position); }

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
      // Den vender akkurat som den du holder.
      mesh.quaternion.copy(hand.grip);
      mesh.position.copy(hand.position).y += LIFT;
      if (side === 'L' && game.quest?.panel?.visible) mesh.position.add(at.set(-BESIDE, 0, 0).applyQuaternion(game.quest.panel.quaternion)); // ved siden av skjermen på armen, ikke foran den
      mesh.material.uniforms.uShow.value = s.show;
      mesh.material.uniforms.uBeat.value = beat;
      at.copy(mesh.position).y += 0.15 + 0.008 * beat;
      sign.position.copy(at);
      sign.lookAt(game.head);
      sign.material.opacity = s.show;
    }
  }
}
