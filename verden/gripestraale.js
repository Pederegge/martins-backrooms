// Gripestrålen i Sandbox: lyset fra hånden til det du drar til deg på avstand. Det henger litt etter når du svinger, og løper fra tingen og inn i hånden.
// Når du bare peker på noe du kan ta, lyser det svakt der. Hva som tas og hvor det flyttes, står i lekeplass.js og lekedyr.js.
import * as THREE from 'three';
import { air } from './ruinlys.js';

const LONG = 28; // ledd langs strålen
let sheet = null;

export class Ray {
  constructor(group) {
    this.uniforms = { uFrom: { value: new THREE.Vector3() }, uBend: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uMuch: { value: 0 }, uHint: { value: 0 }, uWide: { value: 0.1 }, uTime: air.uTime };
    sheet ??= new THREE.PlaneGeometry(1, 1, LONG, 1).translate(0.5, 0, 0);
    this.mesh = new THREE.Mesh(sheet, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        uniform vec3 uFrom, uBend, uTo; uniform float uWide; varying vec2 vAt;
        void main() {
          float t = position.x;
          vAt = vec2(t, position.y * 2.0);
          vec3 p = mix(mix(uFrom, uBend, t), mix(uBend, uTo, t), t);
          vec3 way = mix(uBend - uFrom, uTo - uBend, t) + vec3(1e-5);
          vec3 side = normalize(cross(way, p - cameraPosition) + vec3(0.0, 1e-5, 0.0));
          p += side * vAt.y * mix(0.012, uWide, smoothstep(0.0, 1.0, t));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uMuch, uHint, uTime; varying vec2 vAt;
        void main() {
          float core = exp(-vAt.y * vAt.y * 26.0), haze = pow(max(1.0 - abs(vAt.y), 0.0), 2.0);
          float runs = 0.65 + 0.35 * sin(vAt.x * 26.0 + uTime * 17.0);
          float ends = smoothstep(0.0, 0.06, vAt.x) * smoothstep(1.0, 0.86, vAt.x);
          vec3 light = vec3(1.0, 0.36, 0.72) * haze * 0.5 * runs + vec3(1.0, 0.82, 0.93) * core * 0.8;
          float only = smoothstep(0.7, 0.93, vAt.x);
          gl_FragColor = vec4(light * ends * (uMuch + uHint * only), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    group.add(this.mesh);
  }

  // way er dit hånden peker. Midten av strålen følger den, så den bøyer seg når tingen henger etter.
  aim(from, way, to, wide, much, hint = 0) {
    const { uFrom, uBend, uTo, uMuch, uHint, uWide } = this.uniforms;
    uFrom.value.copy(from);
    uTo.value.copy(to);
    uBend.value.copy(from).addScaledVector(way, 0.5 * from.distanceTo(to));
    uWide.value = wide;
    uMuch.value = much;
    uHint.value = hint;
    this.mesh.visible = true;
  }

  hide() { this.mesh.visible = false; }

  dispose() { this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
