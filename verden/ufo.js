// UFO-en over jungelen, strålen under den, og løvet som løfter seg i strålen.
import * as THREE from 'three';
import * as look from './flater.js';
import { GLOWING, shader, solid } from './kosmos.js';

export const HIGH = 29;   // så høyt henger den, rett over trekronene

const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

// Lysene rundt kanten på UFO-en går sakte rundt.
const ringLight = () => shader({ uOn: { value: 1 } }, `uniform float uOn;
  void main() {
    float n = vUv.x * 28.0;
    float lamp = smoothstep(0.42, 0.25, abs(fract(n) - 0.5) + 0.35 * abs(vUv.y - 0.5));
    float run = 0.35 + 0.65 * pow(0.5 + 0.5 * cos((floor(n) / 28.0 * 3.0 - uTime * 0.22) * 6.2832), 3.0);
    vec3 c = mix(vec3(0.4, 1.0, 0.75), vec3(1.0, 0.75, 0.4), step(0.5, fract(floor(n) * 0.25)));
    gl_FragColor = vec4(c * lamp * run * 1.8 * uOn + vec3(0.01), 1.0);
    #include <colorspace_fragment>
  }`, { side: THREE.DoubleSide });

const belly = () => shader({ uOn: { value: 1 } }, `uniform float uOn;
  void main() {
    float r = length(vP.xz);
    float a = atan(vP.z, vP.x);
    float plates = smoothstep(0.03, 0.0, abs(fract(a * 18.0 / 6.2832) - 0.5) * r * 0.35) + smoothstep(0.05, 0.0, abs(fract(r * 0.8) - 0.5));
    float grime = texture2D(uNoise, vP.xz * 0.09).r;
    vec3 c = vec3(0.05, 0.065, 0.07) * (0.4 + grime) * (1.0 - 0.6 * min(plates, 1.0));
    c += vec3(0.3, 1.0, 0.7) * uOn * (0.7 * exp(-max(r - 1.7, 0.0) * 0.9) + 0.25 * smoothstep(0.02, 0.0, abs(fract(a * 6.0 / 6.2832) - 0.5) * r * 0.2) * smoothstep(8.0, 2.0, r));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`, { side: THREE.DoubleSide });

const ray = () => shader({ uBeam: { value: 0 } }, `uniform float uBeam;
  void main() {
    float swirl = texture2D(uNoise, vec2(vUv.x * 2.0 + uTime * 0.03, vP.y * 0.05 - uTime * 0.14)).r;
    float fine = texture2D(uNoise, vec2(vUv.x * 7.0 - uTime * 0.02, vP.y * 0.02 - uTime * 0.3)).g;
    float rings = smoothstep(0.12, 0.0, abs(fract(vP.y * 0.33 - uTime * 0.45) - 0.5));
    float v = 0.05 + 0.22 * smoothstep(0.4, 0.75, swirl) + 0.12 * smoothstep(0.5, 0.8, fine) + 0.1 * rings;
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
    const hull = solid('#59656a', { light: [0.12, 0.17, 0.19], shine: 1.6 });
    const profile = [[0, 2.7], [1.6, 2.55], [2.7, 1.9], [3.1, 1.25], [5.6, 0.75], [7.6, 0.2], [7.9, 0]].map(([r, y]) => new THREE.Vector2(r, y));
    const top = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), hull);
    hull.side = THREE.DoubleSide;
    const under = [[7.9, 0], [7.3, -0.35], [4.6, -0.75], [2.1, -0.9], [1.7, -0.7]].map(([r, y]) => new THREE.Vector2(r, y));
    this.belly = belly();
    this.lamps = ringLight();
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(7.95, 7.95, 0.3, 56, 1, true), this.lamps);
    this.hole = new THREE.Mesh(new THREE.CircleGeometry(1.75, 32).rotateX(Math.PI / 2), shader({ uOn: { value: 1 } }, `uniform float uOn;
      void main() { float r = length(vP.xz) / 1.75; gl_FragColor = vec4(mix(vec3(0.9, 1.0, 0.95), vec3(0.3, 1.0, 0.7), r) * (0.25 + 0.75 * uOn), 1.0);
      #include <colorspace_fragment>
      }`));
    this.hole.position.y = -0.72;
    this.ufo.add(top, new THREE.Mesh(new THREE.LatheGeometry(under, 48), this.belly), rim, this.hole);
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(64, 46), shader({}, `void main() {
      float r = length(vUv * 2.0 - 1.0);
      gl_FragColor = vec4(vec3(0.22, 0.75, 0.55) * pow(max(1.0 - r, 0.0), 2.2) * 0.55, 1.0);
      #include <colorspace_fragment>
    }`, GLOWING));
    this.column = new THREE.Group();
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.5, HIGH + 1, 32, 1, true).translate(0, HIGH / 2 - 0.5, 0), ray());
    this.beam.material.uniforms.uBeam = uniforms.uBeam;
    this.beam.frustumCulled = false;
    this.column.add(this.beam, leaves(uniforms));
    group.add(this.ufo, this.halo, this.column);
    this.parts = [this.ufo, this.halo, this.column];
    this.show(false);
  }

  show(on) { for (const p of this.parts) p.visible = on; }

  // come går fra 0 langt borte til 1 rett over spot. beam er styrken på strålen. away er 1 når skipet har skutt av gårde.
  update(time, { spot, ground, come, beam, head, away = 0 }) {
    this.show(come > 0);
    if (!come) return;
    const u = 1 - (1 - come) ** 2;
    const mix = THREE.MathUtils.lerp;
    this.ufo.position.set(spot.x + mix(-24, 0, u), mix(52, HIGH, u) + 0.25 * Math.sin(time * 1.1), spot.y + mix(-150, 0, u));
    this.ufo.rotation.set(0.2 * (1 - u), time * 0.1, -0.16 * (1 - u));
    if (away > 0) {
      this.ufo.position.add(new THREE.Vector3(60, 210, -240).multiplyScalar(away));
      this.ufo.rotation.set(-0.5 * Math.min(1, away * 8), time * 0.1, -0.25 * Math.min(1, away * 8));
    }
    this.halo.position.copy(this.ufo.position);
    this.halo.lookAt(head);
    this.halo.visible = Math.hypot(this.ufo.position.x - head.x, this.ufo.position.z - head.z) > 6;
    this.column.position.set(spot.x, ground, spot.y);
    this.column.visible = beam > 0;
    this.uniforms.uBeam.value = beam;
    this.belly.uniforms.uOn.value = 0.25 + 0.75 * beam;
    this.hole.material.uniforms.uOn.value = beam;
  }
}
