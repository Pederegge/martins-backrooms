// Lynet over sjøen: et glimt, en takkete strek på himmelen og torden som kommer etterpå. Brukes i stormen og på øya.
// Det går alltid minst halvannet sekund mellom to lyn, og hvert lyn er ett glimt som dør ut.
import * as THREE from 'three';
import { air } from './ruinlys.js';

const LEAST = 1.6;
const FAR = 120;

// En strek som deler seg på vei ned. Den vender alltid mot deg, så den er flat.
function streak(seed) {
  const r = (k) => { const s = Math.sin(seed * 91.7 + k * 12.9898) * 43758.5453; return s - Math.floor(s); };
  const position = [];
  const index = [];
  const across = [];
  const line = (x, y, long, wide, lean, n, k) => {
    const first = position.length / 3;
    for (let i = 0; i <= n; i++) {
      const w = wide * (1 - 0.75 * (i / n));
      position.push(x - w, y, 0, x + w, y, 0);
      across.push(-1, 1);
      if (i < n) { const a = first + i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      if (wide > 0.5 && i > 2 && i < n - 2 && r(k + i * 7) > 0.68) line(x, y, long * 0.32, wide * 0.4, (r(k + i) - 0.5) * 3.2, 6, k + i * 31);
      x += (r(k + i * 3) - 0.5) * 7 * Math.sqrt(long / 70) + lean * (long / n);
      y -= long / n;
    }
  };
  line(0, 74, 76, 0.85, (r(1) - 0.5) * 0.3, 17, 5);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('across', new THREE.Float32BufferAttribute(across, 1));
  g.setIndex(index);
  return g;
}

export class Lightning {
  constructor(group, sound) {
    this.sound = sound;
    this.wait = 4;
    this.flash = 0;
    this.shapes = [1, 2, 3].map(streak);
    this.much = { value: 0 };
    this.mesh = new THREE.Mesh(this.shapes[0], new THREE.ShaderMaterial({
      uniforms: { uMuch: this.much }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float across; varying float vA, vY; void main() { vA = across; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uMuch; varying float vA, vY; void main() { float e = 1.0 - abs(vA);
        gl_FragColor = vec4(mix(vec3(0.35, 0.5, 0.9), vec3(1.0), smoothstep(0.3, 0.8, e)) * smoothstep(0.0, 0.5, e) * uMuch * smoothstep(74.0, 50.0, vY), 1.0);
        #include <colorspace_fragment>
      }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 0;
    group.add(this.mesh);
  }

  // every er sekunder mellom lynene, strong er hvor lyst glimtet er, og ahead er veien det helst slår ned.
  update(delta, { every, strong = 0.3, at, ahead = Math.PI, on = true }) {
    if (on) this.wait -= delta;
    if (this.wait < 0) {
      this.wait = Math.max(LEAST, every * (0.7 + 0.6 * Math.random()));
      this.flash = 1;
      const turn = ahead + (Math.random() - 0.5) * 2.2;
      const { mesh } = this;
      mesh.geometry = this.shapes[Math.floor(Math.random() * this.shapes.length)];
      mesh.position.set(at.x + Math.sin(turn) * FAR, -1, at.z + Math.cos(turn) * FAR);
      mesh.rotation.y = turn + Math.PI;
      mesh.scale.x = Math.random() < 0.5 ? -1 : 1;
      const [x, z] = [at.x + Math.sin(turn) * 30, at.z + Math.cos(turn) * 30];
      const late = 250 + 90 * every + 500 * Math.random();
      setTimeout(() => { if (!this.gone) this.sound?.from('torden', [x, 20, z], { level: 2 + 4 * strong, rate: 0.85 + 0.3 * Math.random(), reach: 22 }); }, late);
    }
    this.flash = Math.max(0, this.flash - delta * 2);
    this.much.value = this.flash ** 1.5 * (0.6 + strong);
    this.mesh.visible = this.flash > 0.02;
    air.uBolt.value = strong * this.flash ** 2;
  }

  dispose() {
    this.gone = true;
    air.uBolt.value = 0;
    for (const g of this.shapes) g.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
