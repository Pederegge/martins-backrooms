// UFO-en over jungelen, strålen under den, og løvet som løfter seg i strålen.
import * as THREE from 'three';
import * as look from './flater.js';
import { GLOWING, shader } from './kosmos.js';
import { baked, loadBaked } from './metall.js';
import { roll } from './smaatt.js';
import { streaks } from './striper.js';

export const HIGH = 29;   // så høyt henger den, rett over trekronene

// Skroget får et svakt lys fra himmelen, og et sterkt et nedenfra når strålen er på. Lampene i kanten går sakte rundt.
const NIGHT = /* glsl */`
  uniform float uOn;
  vec3 light(vec3 at, vec3 n, vec3 v, vec3 base, vec3 f0, float rough) {
    vec3 c = base * vec3(0.16, 0.2, 0.23) * (0.7 + 0.5 * n.y);
    c += spill(vec3(30.0, 60.0, -40.0), vec3(0.5, 0.62, 0.7), 0.0, n, v, base, f0, rough);
    vec3 below = vec3(uMiddle.x, uMiddle.y - 2.6, uMiddle.z) - at;
    c += spill(below, vec3(4.6, 11.0, 7.6) * (0.12 + 0.88 * uOn), 0.12, n, v, base, f0, max(rough, 0.35));
    return c;
  }`;
// Hvor sterkt lampene i kanten lyser akkurat nå. at er stedet, sett fra midten av skipet.
const RUN = /* glsl */`
  float running(vec3 at) { return pow(0.5 + 0.5 * cos((atan(at.z, at.x) / 6.2832 * 3.0 - uTime * 0.22) * 6.2832), 4.0); }`;
const RUNNING = /* glsl */`
  vec3 from = vP - uMiddle;
  c += data.r * (length(from.xz) > 6.0 ? vec3(1.0, 0.8, 0.52) * 2.2 * (0.12 + 0.88 * running(from)) : vec3(0.4, 1.0, 0.75) * (0.25 + 1.4 * uOn));`;

// Gløden rundt skipet, en bred stripe fra lampene i kanten når de lyser, og en fra lyset i midten.
const [GLOW, RIM, CORE] = [0, 1, 2];
const flares = (uOn) => streaks([
  { at: [0, 0, 0], size: [32, 23], tint: [0.09, 0.34, 0.27], pull: -9, round: true, kind: GLOW },
  ...Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) * Math.PI) / 4; return { at: [6.75 * Math.cos(a), -0.6, 6.75 * Math.sin(a)], size: [0.4, 0.016], tint: [0.34, 0.56, 0.85], pull: 3, kind: RIM }; }),
  { at: [0, -0.75, 0], size: [1.25, 0.034], tint: [0.16, 0.85, 0.85], pull: 3.5, kind: CORE },
], { uniforms: { uOn }, level: `uniform float uOn; ${RUN}
  float level(vec3 at, float kind) { return kind < 0.5 ? 1.0 : kind < 1.5 ? running(at - modelMatrix[3].xyz) : 0.12 + 0.88 * uOn; }` });

// Strålen er mykest ytterst og ved bakken, så den ser ut som lys og ikke som et rør. uFoot er der den står.
const ray = () => shader({ uBeam: { value: 0 }, uFoot: { value: new THREE.Vector3() } }, `uniform float uBeam; uniform vec3 uFoot;
  void main() {
    float swirl = texture2D(uNoise, vec2(vUv.x * 2.0 + uTime * 0.03, vP.y * 0.05 - uTime * 0.14)).r;
    float fine = texture2D(uNoise, vec2(vUv.x * 7.0 - uTime * 0.02, vP.y * 0.02 - uTime * 0.3)).g;
    float rings = smoothstep(0.12, 0.0, abs(fract(vP.y * 0.33 - uTime * 0.45) - 0.5));
    float v = 0.05 + 0.22 * smoothstep(0.4, 0.75, swirl) + 0.12 * smoothstep(0.5, 0.8, fine) + 0.1 * rings;
    float side = abs(dot(normalize(vP.xz), normalize(vP.xz + uFoot.xz - cameraPosition.xz)));
    v *= smoothstep(0.0, 0.85, side) * smoothstep(-0.2, 1.1, vP.y);
    gl_FragColor = vec4(vec3(0.35, 1.0, 0.72) * v * uBeam, 1.0);
    #include <colorspace_fragment>
  }`, { ...GLOWING, side: THREE.DoubleSide });

// Løv og barnåler som løfter seg fra bakken i strålen.
function leaves(uniforms) {
  const at = Array.from({ length: 260 }, (_, i) => {
    const a = roll(i) * Math.PI * 2;
    const r = 0.5 + 1.9 * Math.sqrt(roll(i + 0.3));
    return [Math.cos(a) * r, roll(i + 0.6) * HIGH, Math.sin(a) * r];
  }).flat();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { ...look.shared, ...uniforms }, ...GLOWING,
    vertexShader: `uniform float uTime, uBeam; varying float vC;
      void main() {
        vec3 p = position;
        float up = uTime * (0.8 + 0.7 * fract(position.x * 7.3));
        p.y = mod(p.y + up, ${HIGH.toFixed(1)});
        float a = up * 0.5 + position.z;
        p.x += 0.25 * sin(a); p.z += 0.25 * cos(a);
        vC = uBeam * smoothstep(0.0, 1.0, p.y) * smoothstep(${HIGH.toFixed(1)}, ${(HIGH - 5).toFixed(1)}, p.y);
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(26.0 / max(-v.z, 0.6), 1.5, 14.0);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying float vC; void main() { vec2 p = gl_PointCoord - 0.5; float d = length(p * vec2(1.0, 1.9)); gl_FragColor = vec4(vec3(0.5, 0.95, 0.6) * vC * smoothstep(0.5, 0.2, d) * 0.7, 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  m.frustumCulled = false;
  return m;
}

// Skipet ligger i ufo. Strålen og løvet ligger i column, som står på bakken der strålen treffer.
export class Ufo {
  constructor(group) {
    const uniforms = this.uniforms = { uBeam: { value: 0 } };
    this.ufo = new THREE.Group();
    this.on = { value: 1 };
    this.middle = { value: new THREE.Vector3() };
    loadBaked('ufo').then(({ parts, maps }) => {
      const material = baked(maps, { uOn: this.on, uMiddle: this.middle }, `uniform vec3 uMiddle;${NIGHT}${RUN}`, { glow: RUNNING });
      const hull = new THREE.InstancedMesh(parts.del.geometry, material, 8);
      const turn = new THREE.Matrix4();
      for (let i = 0; i < 8; i++) hull.setMatrixAt(i, turn.makeRotationY((i * Math.PI) / 4));
      hull.frustumCulled = false;
      this.ufo.add(hull);
    }).catch((error) => console.error(error));
    this.hole = new THREE.Mesh(new THREE.CircleGeometry(1.75, 32).rotateX(Math.PI / 2), shader({ uOn: { value: 1 } }, `uniform float uOn;
      void main() { float r = length(vP.xz) / 1.75; gl_FragColor = vec4(mix(vec3(0.9, 1.0, 0.95), vec3(0.3, 1.0, 0.7), r) * (0.25 + 0.75 * uOn), 1.0);
      #include <colorspace_fragment>
      }`));
    this.hole.position.y = -0.72;
    this.ufo.add(this.hole);
    this.halo = flares(this.on);
    this.column = new THREE.Group();
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.5, HIGH + 1, 32, 1, true).translate(0, HIGH / 2 - 0.5, 0), ray());
    this.beam.material.uniforms.uBeam = uniforms.uBeam;
    this.beam.frustumCulled = false;
    this.column.add(this.beam, leaves(uniforms));
    for (const m of this.column.children) m.renderOrder = 4; // etter fossen og disen, ellers blir de mørke hull i strålen
    group.add(this.ufo, this.halo, this.column);
    this.parts = [this.ufo, this.halo, this.column];
    this.show(false);
  }

  show(on) { for (const p of this.parts) p.visible = on; }

  // come går fra 0 langt borte til 1 rett over spot. beam er styrken på strålen. away er 1 når skipet har skutt av gårde.
  // up er hvor mye høyere den henger når det skjer høyt over bakken.
  update(time, { spot, ground, come, beam, away = 0, up = 0 }) {
    this.show(come > 0);
    if (!come) return;
    const u = 1 - (1 - come) ** 2;
    const mix = THREE.MathUtils.lerp;
    this.ufo.position.set(spot.x + mix(-24, 0, u), up + mix(52, HIGH, u) + 0.25 * Math.sin(time * 1.1), spot.y + mix(-150, 0, u));
    this.ufo.rotation.set(0.2 * (1 - u), time * 0.1, -0.16 * (1 - u));
    if (away > 0) {
      this.ufo.position.add(new THREE.Vector3(60, 210, -240).multiplyScalar(away));
      this.ufo.rotation.set(-0.5 * Math.min(1, away * 8), time * 0.1, -0.25 * Math.min(1, away * 8));
    }
    this.halo.position.copy(this.ufo.position);
    this.halo.quaternion.copy(this.ufo.quaternion);
    this.column.position.set(spot.x, ground, spot.y);
    this.beam.material.uniforms.uFoot.value.copy(this.column.position);
    this.column.scale.y = Math.max(0.1, (up + HIGH - ground) / HIGH); // fra der dere står og opp til skipet
    this.column.visible = beam > 0;
    this.uniforms.uBeam.value = beam;
    this.on.value = beam;
    this.middle.value.copy(this.ufo.position);
    this.hole.material.uniforms.uOn.value = beam;
  }
}
