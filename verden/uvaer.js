// Lynet over sjøen: et glimt, en takkete strek på himmelen og torden som kommer etterpå. Brukes i stormen og på øya.
// Det går alltid minst halvannet sekund mellom to lyn, og hvert lyn er ett glimt som dør ut.
import * as THREE from 'three';
import { air } from './ruinlys.js';

const LEAST = 1.6;
const FAR = 120;

// En strek som brytes i to om og om igjen, slik ekte lyn gjør, med greiner som deler seg på vei ned. Den vender alltid mot deg, så den er flat.
function streak(seed) {
  let k = seed * 91.7;
  const r = () => { k += 12.9898; const s = Math.sin(k) * 43758.5453; return s - Math.floor(s); };
  const position = [];
  const index = [];
  const across = [];
  const line = (from, to, wide, deep) => {
    let points = [from, to];
    for (let n = 0, jag = 0.24 * Math.hypot(to[0] - from[0], to[1] - from[1]); n < deep; n++, jag *= 0.54) points = points.flatMap((p, i) => (i ? [[(p[0] + points[i - 1][0]) / 2 + (r() - 0.5) * jag, (p[1] + points[i - 1][1]) / 2 + (r() - 0.5) * jag * 0.35], p] : [p]));
    const first = position.length / 3;
    points.forEach(([x, y], i) => {
      const [a, b] = [points[Math.max(i - 1, 0)], points[Math.min(i + 1, points.length - 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const w = wide * (1 - 0.7 * (i / (points.length - 1)));
      const [nx, ny] = [-(b[1] - a[1]) / l * w, (b[0] - a[0]) / l * w];
      position.push(x - nx, y - ny, 0, x + nx, y + ny, 0);
      across.push(-1, 1);
      if (i < points.length - 1) { const q = first + i * 2; index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      if (deep > 3 && i > 3 && i < points.length - 5 && r() > 0.88) { const long = (0.12 + 0.3 * r()) * (y + 4); const side = r() < 0.5 ? -1 : 1; line([x, y], [x + side * long * (0.5 + 0.7 * r()), y - long], wide * 0.5, deep - 2); }
    });
  };
  line([0, 76], [(r() - 0.5) * 34, -2], 1.5, 6);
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
    this.shapes = [1, 2, 3, 4, 5].map(streak);
    this.much = { value: 0 };
    this.mesh = new THREE.Mesh(this.shapes[0], new THREE.ShaderMaterial({
      uniforms: { uMuch: this.much }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float across; varying float vA, vY; void main() { vA = across; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uMuch; varying float vA, vY; void main() { float e = 1.0 - abs(vA);
        gl_FragColor = vec4((vec3(0.32, 0.45, 0.85) * pow(e, 2.6) * 0.7 + vec3(1.0) * smoothstep(0.72, 0.9, e)) * uMuch * smoothstep(74.0, 50.0, vY), 1.0);
        #include <colorspace_fragment>
      }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 0;
    group.add(this.mesh);
  }

  // every er sekunder mellom lynene, strong er hvor lyst glimtet er, ahead er veien det helst slår ned, og far er hvor langt unna.
  update(delta, { every, strong = 0.3, at, ahead = Math.PI, on = true, far = FAR }) {
    if (on) this.wait -= delta;
    if (this.wait < 0) {
      this.wait = Math.max(LEAST, every * (0.7 + 0.6 * Math.random()));
      this.flash = 1;
      const turn = ahead + (Math.random() - 0.5) * 2.2;
      const { mesh } = this;
      mesh.geometry = this.shapes[Math.floor(Math.random() * this.shapes.length)];
      mesh.position.set(at.x + Math.sin(turn) * far, -1, at.z + Math.cos(turn) * far);
      mesh.rotation.y = turn + Math.PI;
      const size = far / FAR;
      mesh.scale.set(Math.random() < 0.5 ? -size : size, size, 1);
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
