// Under vann etter at båten er veltet: mørke, bobler og et svakt lys oppe ved flaten. Alt henger foran øynene og står stille,
// og det er lyset og boblene som beveger seg, så ingen blir kvalm.
import * as THREE from 'three';

const LONG = 5.6;     // sekunder til det er helt svart igjen
const MANY = 110;
const smooth = THREE.MathUtils.smoothstep;

export class Drowning {
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.group = new THREE.Group();
    this.uniforms = { uTime: { value: 0 }, uMuch: { value: 0 } };
    const common = { uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false };
    const g = new THREE.BufferGeometry();
    const seeds = Float32Array.from({ length: MANY * 3 }, () => Math.random());
    g.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
    const bubbles = new THREE.Points(g, new THREE.ShaderMaterial({
      ...common, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime; varying float vMuch;
        void main() {
          float a = position.x * 6.2832, up = fract(position.y + uTime * (0.10 + 0.16 * position.z));
          float r = 0.5 + 2.4 * fract(position.z * 7.3);
          vec3 p = vec3(sin(a) * r + 0.12 * sin(uTime * 3.0 + a * 5.0), up * 5.0 - 2.4, -1.3 - abs(cos(a)) * r);
          vec4 v = modelViewMatrix * vec4(p, 1.0);
          vMuch = smoothstep(0.0, 0.15, up) * smoothstep(1.0, 0.7, up);
          gl_Position = projectionMatrix * v;
          gl_PointSize = (14.0 + 34.0 * fract(position.x * 9.1)) * projectionMatrix[1][1] / -v.z;
        }`,
      fragmentShader: `uniform float uMuch; varying float vMuch;
        void main() {
          vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length(q);
          float rim = smoothstep(0.55, 0.88, r) * smoothstep(1.0, 0.9, r) * (0.55 - 0.45 * q.y);
          float spark = smoothstep(0.24, 0.0, length(q - vec2(-0.32, -0.4)));
          gl_FragColor = vec4(vec3(0.42, 0.66, 0.7) * (rim + spark) * vMuch * uMuch, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    // Lyset oppe ved flaten, med båten som en mørk skygge foran.
    const light = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({
      ...common, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime, uMuch; varying vec2 vAt;
        void main() {
          float r = length(vAt), a = atan(vAt.y, vAt.x);
          float rays = 0.75 + 0.25 * sin(a * 9.0 + uTime * 0.7) * sin(a * 5.0 - uTime * 0.4);
          gl_FragColor = vec4(vec3(0.07, 0.2, 0.22) * pow(max(1.0 - r, 0.0), 1.6) * rays * uMuch, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    light.position.set(0, 2.1, -4.4);
    light.rotation.x = 0.3;
    this.light = light;
    this.hull = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.7, 0.45, 1.7), new THREE.MeshBasicMaterial({ color: 0x010304, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    [light, this.hull, bubbles].forEach((m, i) => { m.renderOrder = 992 + i; m.frustumCulled = false; this.group.add(m); });
    game.camera.add(this.group);
    this.veil = game.veil.material.color.clone();
    this.cues = [[0.4, 'bobler', 1], [1.4, 'hjerte', 0.8], [2.4, 'bobler', 0.6], [2.6, 'hjerte', 0.7], [3.8, 'hjerte', 0.55], [4.9, 'hjerte', 0.4]];
  }

  // Svarer sant når det er over og helt svart.
  update(delta) {
    const { game } = this;
    const t = this.time += delta;
    while (this.cues.length && t > this.cues[0][0]) { const [, name, level] = this.cues.shift(); game.sound.from(name, game.head.toArray(), { level }); }
    game.veil.visible = true;
    game.veil.material.opacity = smooth(t, 0, 0.45);
    game.veil.material.color.setRGB(0.002, 0.012, 0.016).multiplyScalar(1 - smooth(t, LONG - 1.6, LONG - 0.3));
    this.uniforms.uTime.value = t;
    this.uniforms.uMuch.value = smooth(t, 0.35, 1.1) * (1 - smooth(t, LONG - 1.8, LONG - 0.3));
    // Du synker sakte, så lyset blir mindre, og båten legger seg rundt der oppe.
    this.light.scale.setScalar(1.15 - 0.5 * smooth(t, 0, LONG));
    this.hull.visible = t > 0.4 && t < LONG - 0.8;
    this.hull.position.set(0.5 - 0.22 * t, 1.55 + 0.08 * t, -4.2 - 0.25 * t);
    this.hull.rotation.set(0.5, 0.7 + 0.1 * t, Math.PI * (0.35 + 0.65 * smooth(t, 0, 3.6)));
    this.hull.material.opacity = smooth(t, 0.4, 1);
    return t >= LONG;
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.game.veil.material.color.copy(this.veil);
  }
}
