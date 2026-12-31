// Lynet over sjøen: et glimt, en takkete strek på himmelen og torden som kommer etterpå. Brukes i stormen og på øya.
// Det går alltid minst halvannet sekund mellom to lyn, og hvert lyn er ett glimt som dør ut.
import * as THREE from 'three';
import { air } from './ruinlys.js';

const LEAST = 1.6;
const FAR = 120;
const FAR_OUT = 260;   // meter ut til lynene i horisonten

// En strek som brytes i to om og om igjen, slik ekte lyn gjør, med greiner som deler seg på vei ned. Den vender alltid mot deg, så den er flat.
function streak(seed, thick = 1.5) {
  let k = seed * 91.7;
  const r = () => { k += 12.9898; const s = Math.sin(k) * 43758.5453; return s - Math.floor(s); };
  const position = [];
  const index = [];
  const across = [];
  const line = (from, to, wide, deep) => {
    let points = [from, to];
    for (let n = 0, jag = 0.24 * Math.hypot(to[0] - from[0], to[1] - from[1]); n < deep; n++, jag *= 0.54) points = points.flatMap((p, i) => (i ? [[(p[0] + points[i - 1][0]) / 2 + (r() - 0.5) * jag, (p[1] + points[i - 1][1]) / 2 + (r() - 0.5) * jag * 0.35], p] : [p]));
    const first = position.length / 3;
    const twigs = []; // greinene tegnes etterpå, ellers havner de midt i denne streken og den får hull
    points.forEach(([x, y], i) => {
      const [a, b] = [points[Math.max(i - 1, 0)], points[Math.min(i + 1, points.length - 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const w = wide * (1 - 0.7 * (i / (points.length - 1)));
      const [nx, ny] = [-(b[1] - a[1]) / l * w, (b[0] - a[0]) / l * w];
      position.push(x - nx, y - ny, 0, x + nx, y + ny, 0);
      across.push(-1, 1);
      if (i < points.length - 1) { const q = first + i * 2; index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      if (deep > 3 && i > 3 && i < points.length - 5 && r() > 0.88) { const long = (0.12 + 0.3 * r()) * (y + 4); const side = r() < 0.5 ? -1 : 1; twigs.push([[x, y], [x + side * long * (0.5 + 0.7 * r()), y - long], wide * 0.5, deep - 2]); }
    });
    for (const twig of twigs) line(...twig);
  };
  line([0, 76], [(r() - 0.5) * 34, -2], thick, 6);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('across', new THREE.Float32BufferAttribute(across, 1));
  g.setIndex(index);
  return g;
}

export class Lightning {
  constructor(group, sound, thick) {
    this.sound = sound;
    this.wait = 4;
    this.flash = 0;
    this.shapes = [1, 2, 3, 4, 5].map((n) => streak(n, thick));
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

  // Et lyn slår ned så langt unna, i retningen turn.
  strike(at, turn, far, size = far / FAR) {
    this.flash = 1;
    const { mesh } = this;
    mesh.geometry = this.shapes[Math.floor(Math.random() * this.shapes.length)];
    mesh.position.set(at.x + Math.sin(turn) * far, -1, at.z + Math.cos(turn) * far);
    mesh.rotation.y = turn + Math.PI;
    mesh.scale.set(Math.random() < 0.5 ? -size : size, size, 1);
  }

  fade(delta, strong) {
    this.flash = Math.max(0, this.flash - delta * 2);
    this.much.value = this.flash ** 1.5 * (0.6 + strong);
    this.mesh.visible = this.flash > 0.02;
  }

  // every er sekunder mellom lynene, strong er hvor lyst glimtet er, ahead er veien det helst slår ned, og far er hvor langt unna.
  update(delta, { every, strong = 0.3, at, ahead = Math.PI, on = true, far = FAR }) {
    if (on) this.wait -= delta;
    if (this.wait < 0) {
      this.wait = Math.max(LEAST, every * (0.7 + 0.6 * Math.random()));
      const turn = ahead + (Math.random() - 0.5) * 2.2;
      this.strike(at, turn, far);
      const [x, z] = [at.x + Math.sin(turn) * 30, at.z + Math.cos(turn) * 30];
      const late = 250 + 90 * every + 500 * Math.random();
      setTimeout(() => { if (!this.gone) this.sound?.from('torden', [x, 20, z], { level: 2 + 4 * strong, rate: 0.85 + 0.3 * Math.random(), reach: 22 }); }, late);
    }
    this.fade(delta, strong);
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

// Uværet som brygger opp ute over sjøen mens du er på stranden: en mørk vegg av skyer, glimt inni den, og torden som ruller inn lenge etterpå.
// Selve skyene tegnes av himmelen, se stormy i ruinlys.js. Glimtene lyser bare opp skyene de er i, aldri stranden der du står.
export class Front {
  constructor(group, sound) {
    Object.assign(this, { sound, wait: 3, flash: 0, again: 0, much: 0, rolls: [], way: 0.3 });
    this.bolts = new Lightning(group, null, 3.4);
    this.bolts.wait = Infinity;
  }

  // much er hvor mye uvær det er, og near hvor nær det har kommet, begge fra 0 til 1.
  update(delta, { much, near, at }) {
    this.much += Math.max(-delta, Math.min(delta * 0.4, much - this.much));
    this.near = (this.near ?? near) + Math.max(-delta, Math.min(delta * 0.05, near - (this.near ?? near)));
    const { bolts } = this;
    if (this.much > 0.5) this.wait -= delta;
    if (this.wait < 0) {
      this.wait = (6.5 - 2.5 * this.near) * (0.7 + 0.6 * Math.random());
      this.flash = 1;
      this.way = 0.29 + (Math.random() - 0.5) * 1.3;
      if (Math.random() < 0.45) bolts.strike(at, Math.PI - this.way, FAR_OUT, 0.72 + 0.3 * this.near);
      this.rolls.push(2.6 - 1.1 * this.near + Math.random());
    }
    this.flash = Math.max(0, this.flash - delta * 1.7);
    this.rolls = this.rolls.map((t) => t - delta).filter((t) => {
      if (t > 0) return true;
      if (!this.gone) this.sound?.from('torden', [at.x + 26 * Math.sin(this.way), 14, at.z - 26 * Math.cos(this.way)], { level: 1.3 + 1.3 * this.near, rate: 0.62 + 0.14 * Math.random(), reach: 22 });
      return false;
    });
    bolts.fade(delta, 0.25);
    air.uSquall.value.set(this.much, this.flash ** 1.6, this.way, 0.27 + 0.13 * this.near);
  }

  dispose() {
    this.gone = true;
    this.bolts.dispose();
    air.uSquall.value.set(0, 0, 0, 0.3);
  }
}
