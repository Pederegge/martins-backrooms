// Røyken fra leirbålet, som stiger rett opp over trærne. Den viser veien hjem til leiren fra hele jungelen.
// Den er borte når du er i leiren, så den koster ingenting der det er trangest.
import * as THREE from 'three';
import * as look from './flater.js';
import { FIRE, ground } from './villmark.js';

const TALL = 74;
const NEAR = [24, 40]; // i meter fra bålet: her begynner den å synes, og her er den helt framme
const DAY = new THREE.Color(0.42, 0.74, 1.08), DARK = new THREE.Color(0.6, 0.29, 0.11); // blå om dagen, for alt annet mellom stammene er grønt eller gult. Om natten er den lyst opp nedenfra av bålet

export class Smoke {
  constructor() {
    const strip = new THREE.PlaneGeometry(1, 1, 1, 24).translate(0, 0.5, 0);
    this.mesh = new THREE.Mesh(strip, new THREE.ShaderMaterial({
      uniforms: { ...look.shared, uShown: { value: 0 }, uSmoke: { value: new THREE.Color() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        varying vec2 vAt; varying float vWide;
        uniform float uTime;
        void main() {
          float up = uv.y;
          vWide = mix(2.4, 24.0, pow(up, 0.75));
          vec3 foot = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vec2 way = normalize(foot.xz - cameraPosition.xz + 0.001);
          vec2 drift = vec2(sin(uTime * 0.16 - up * 5.0), cos(uTime * 0.13 - up * 4.0)) * 2.2 * up + vec2(7.0, 3.0) * up * up;
          vec3 at = foot + vec3(-way.y * position.x * vWide + drift.x, up * ${TALL.toFixed(1)}, way.x * position.x * vWide + drift.y);
          vAt = vec2(uv.x, up);
          gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uShown; uniform vec3 uSmoke;
        varying vec2 vAt; varying float vWide;
        ${look.FINISH}
        void main() {
          float side = abs(vAt.x - 0.5) * 2.0, high = vAt.y * ${TALL.toFixed(1)};
          vec2 at = vec2((vAt.x - 0.5) * vWide * 0.032, high * 0.022);
          float a = texture2D(uNoise, at - vec2(0.0, uTime * 0.035)).r, b = texture2D(uNoise, at * 2.7 + vec2(0.37, -uTime * 0.075)).g;
          float puff = 0.62 * a + 0.38 * b;
          float body = smoothstep(0.98, 0.2, side + 0.9 * (0.5 - puff));
          float thick = body * smoothstep(0.0, 0.05, vAt.y) * smoothstep(1.0, 0.45, vAt.y) * smoothstep(0.18, 0.48, puff);
          vec3 c = uSmoke * (0.55 + 0.9 * puff) * (0.85 + 0.35 * (vAt.x - 0.5)); // lysere på siden mot sola
          gl_FragColor = vec4(finish(c), 0.9 * thick * uShown);
        }`,
    }));
    this.mesh.position.set(FIRE.x, ground.at(FIRE.x, FIRE.z) + 1.4, FIRE.z);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.name = 'røyk';
  }

  update(head, dark) {
    const far = Math.hypot(head.x - FIRE.x, head.z - FIRE.z);
    const { uShown, uSmoke } = this.mesh.material.uniforms;
    uShown.value = THREE.MathUtils.smoothstep(far, ...NEAR);
    uSmoke.value.lerpColors(DAY, DARK, dark);
    this.mesh.visible = uShown.value > 0;
  }
}
