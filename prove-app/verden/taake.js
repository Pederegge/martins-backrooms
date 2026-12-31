// Tåken som stiger når illusjonen er brutt. Den lukker seg helt rundt deg, og når den letter, er du et annet sted.
// Den ligger foran alt annet, så banen kan byttes mens den er tett. Du kan gå mens den kommer og mens den letter.
import * as THREE from 'three';
import * as look from './flater.js';

const RISES = 4;     // sekunder til den er tett
const LIFTS = 5;     // sekunder den bruker på å lette
const AWAY = 5;      // så langt unna hodet ligger den, i meter. Nærmere ser det ut som noe klistret på øynene

export class Mist {
  constructor(scene) {
    this.amount = 0; // 0 er klart, 1 er helt tett
    this.way = 0;    // 1 når den kommer, -1 når den letter
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(AWAY, 32, 20), new THREE.ShaderMaterial({
      uniforms: { uNoise: look.shared.uNoise, uTime: look.shared.uTime, uAmount: { value: 0 }, uLifting: { value: 0 } },
      side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uTime, uAmount, uLifting; varying vec3 vWay;
        void main() {
          vec3 w = normalize(vWay);
          float up = 0.5 + 0.5 * w.y;
          // Sett ovenfra og fra siden, så det ikke blir noen søm.
          vec2 side = vec2(uTime * 0.012, -uTime * 0.02);
          float a = texture2D(uNoise, w.xz * 0.34 + side).r, b = texture2D(uNoise, w.xy * 0.42 - side.yx).g, c = texture2D(uNoise, w.zy * 0.42 + side.yx).b;
          vec3 k = w * w;
          float n = a * k.y + b * k.z + c * k.x;
          // Den stiger fra bakken, og når den letter, blir det klart nederst først.
          float when = 0.5 * mix(up, 1.0 - up, uLifting) + 0.34 * n;
          float thick = smoothstep(when, when + 0.34, uAmount * 1.2);
          vec3 colour = vec3(0.17, 0.2, 0.2) * (0.62 + 0.75 * n) * (0.75 + 0.4 * up);
          gl_FragColor = vec4(colour, thick);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.renderOrder = 970; // bak beskjedene, foran alt annet
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  get full() { return this.amount >= 1; }

  get on() { return this.amount > 0 || this.way > 0; }

  rise() { this.way = 1; }

  lift() { this.way = -1; }

  clear() { this.amount = this.way = 0; this.mesh.visible = false; }

  update(delta, head) {
    if (!this.way) return;
    this.amount = THREE.MathUtils.clamp(this.amount + this.way * delta / (this.way > 0 ? RISES : LIFTS), 0, 1);
    const { uAmount, uLifting } = this.mesh.material.uniforms;
    uAmount.value = this.amount;
    uLifting.value = this.way > 0 ? 0 : 1;
    this.mesh.visible = this.amount > 0;
    this.mesh.position.copy(head);
    if (!this.amount) this.way = 0;
  }
}
