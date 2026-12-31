// Det som står bak murene i arenaen: alle banene du har vært gjennom, som kulisser i en stor hangar. Bildene lages av verktoy/kulisser.cjs.
import * as THREE from 'three';
import * as look from './flater.js';

const PICTURE = new URL('./bilder/kulisser-1.webp', import.meta.url).href;
const [MIDDLE, FAR] = [33, 34];
const [WIDE, HIGH, LOW] = [17.5, 10.9, 0.7];
// Plassen i bildet, og veien dit fra midten, i grader. 0 er rett bak skjermen på tribunen.
// Bare øya står her. De andre løper dere forbi på romskipet, se jaktbygg.js (Peder 30.12.2026).
const PLACES = [[3, -24]];
const TURN = WIDE / FAR;      // så mye av sirkelen hver av dem dekker
const LIGHTS = [0.9, 0.45];   // når lyset på den første tennes, og så lenge til den neste

const at = (a, r, y) => new THREE.Vector3(MIDDLE + r * Math.sin(a), y, MIDDLE - r * Math.cos(a));

export class Backdrops {
  constructor(parent) {
    this.group = new THREE.Group();
    this.group.visible = false;
    parent.add(this.group);
    this.uniforms = { uMap: { value: null }, uClock: { value: 0 } };
    const position = [], uv = [], id = [], index = [];
    const steel = [], lamps = [];
    const STEPS = 10;
    for (const [n, [cell, turn]] of PLACES.entries()) {
      const middle = THREE.MathUtils.degToRad(turn);
      const first = position.length / 3;
      for (let i = 0; i <= STEPS; i++) {
        const a = middle + (i / STEPS - 0.5) * TURN;
        for (const v of [0, 1]) {
          position.push(...at(a, FAR, LOW + v * HIGH).toArray());
          uv.push(((cell % 3) + 0.004 + 0.992 * (i / STEPS)) / 3, 1 - (Math.floor(cell / 3) + 1 - v) / 2);
          id.push(n);
        }
        if (i < STEPS) { const k = first + 2 * i; index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
      // Rammen av stål, stagene bak og lampene som lyser ned på bildet.
      const bar = (g, a, r, y, tilt = 0) => steel.push(g.rotateX(tilt).rotateY(-a).translate(...at(a, r, y).toArray()));
      for (const s of [-1, 1]) {
        bar(new THREE.BoxGeometry(0.34, HIGH + LOW + 0.6, 0.34), middle + s * (TURN / 2 + 0.005), FAR - 0.1, (HIGH + LOW + 0.6) / 2);
        bar(new THREE.BoxGeometry(1.1, 0.3, 3), middle + s * (TURN / 2 + 0.005), FAR + 0.3, 0.15);
      }
      for (let i = 0; i < 4; i++) {
        const a = middle + ((i + 0.5) / 4 - 0.5) * TURN;
        for (const y of [LOW - 0.12, LOW + HIGH + 0.12]) bar(new THREE.BoxGeometry(WIDE / 4 + 0.1, 0.26, 0.3), a, FAR - 0.1, y);
        bar(new THREE.BoxGeometry(0.09, 0.09, 1.5), a, FAR - 0.8, LOW + HIGH + 0.3);
        bar(new THREE.CylinderGeometry(0.3, 0.2, 0.45, 14), a, FAR - 1.5, LOW + HIGH + 0.2, 0.7);
        lamps.push(new THREE.SphereGeometry(0.19, 12, 8).translate(...at(a, FAR - 1.42, LOW + HIGH + 0.02).toArray()));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aId', new THREE.Float32BufferAttribute(id, 1));
    g.setIndex(index);
    const pictures = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.DoubleSide,
      vertexShader: 'attribute float aId; varying vec2 vUv; varying float vId, vUp; void main() { vUv = uv; vId = aId; vUp = fract(uv.y * 2.0 - 0.0001); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        uniform sampler2D uMap; uniform float uClock; varying vec2 vUv; varying float vId, vUp;
        void main() {
          float on = uClock - ${LIGHTS[0].toFixed(2)} - ${LIGHTS[1].toFixed(2)} * vId;
          on = smoothstep(0.0, 0.1, on) * (0.55 + 0.45 * step(0.25, on)); // lyset slår seg på i to rykk
          // Fire lamper ovenfra lager hver sin bue av lys på lerretet.
          float across = abs(fract(vUv.x * 12.0) - 0.5) * 2.0;
          float pool = 0.72 + 0.5 * smoothstep(0.9, 0.0, across + (1.0 - vUp) * 0.8);
          gl_FragColor = vec4(texture2D(uMap, vUv).rgb * (0.05 + on * pool * 1.15), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.glass = new THREE.MeshBasicMaterial({ color: '#000000', fog: false });
    this.group.add(pictures, new THREE.Mesh(look.join(steel), look.prop('#4b5358', { light: [0.55, 0.62, 0.62], shine: 0.7 })), new THREE.Mesh(look.join(lamps), this.glass));
    for (const m of this.group.children) m.frustumCulled = false;
    new THREE.TextureLoader().load(PICTURE, (map) => {
      if (this.gone) { map.dispose(); return; }
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      this.uniforms.uMap.value = map;
    });
  }

  show() { this.group.visible = true; }

  update(delta, game) {
    if (!this.group.visible) return;
    const before = this.uniforms.uClock.value;
    const now = this.uniforms.uClock.value += delta;
    for (const [n, [, turn]] of PLACES.entries()) {
      const t = LIGHTS[0] + LIGHTS[1] * n;
      if (before < t && now >= t) game.sound.from('spak', at(THREE.MathUtils.degToRad(turn), 14, 3).toArray(), { level: 1.4, rate: 0.75, reach: 14 });
    }
    this.glass.color.setRGB(1.4, 1.3, 1.05).multiplyScalar(THREE.MathUtils.smoothstep(now, LIGHTS[0], LIGHTS[0] + 0.3));
  }

  dispose() {
    this.gone = true;
    this.uniforms.uMap.value?.dispose();
  }
}
