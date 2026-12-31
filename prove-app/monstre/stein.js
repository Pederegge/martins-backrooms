// Det som treffer bakken fra oven eller nedenfra: et merke viser hvor, i god tid, og så kommer steinen, bossen eller ormen.
// Merket fylles innenfra. Når det er fullt, smeller det.
import * as THREE from 'three';
import * as look from '../verden/flater.js';

const MOST = 22;      // så mange merker og steiner kan det være samtidig
const HIGH = 9;       // steinene faller herfra, i meter
const FALL = 0.55;    // og så lenge bruker de på det
const STRUCK = 0.12;  // så lenge etter smellet kan det treffe deg
const COOL = 0.8;     // så lenge bruker lavaen på å størkne
const BURNS = 0.72;   // og så stor del av merket brenner
const LIES = 0.9;     // så lenge ligger steinen før den smuldrer

const [at, size, spin] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()];
const axis = new THREE.Vector3(0.4, 0.8, 0.45).normalize();
const matrix = new THREE.Matrix4();

export function rockShape() {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  // Like hjørner flyttes likt, så det ikke blir sprekker.
  for (let i = 0; i < p.count; i++) {
    at.fromBufferAttribute(p, i);
    const n = Math.sin(at.x * 12.9 + at.y * 78.2 + at.z * 37.7) * 43758.5;
    at.multiplyScalar(0.78 + 0.34 * (n - Math.floor(n)));
    p.setXYZ(i, at.x, at.y * 0.85, at.z);
  }
  g.computeVertexNormals();
  return g;
}

export class Rocks {
  // onLand(sted, stein) kalles når noe treffer bakken.
  constructor(scene, onLand = () => {}) {
    this.onLand = onLand;
    this.list = [];
    this.material = look.prop('#6f665a', { light: [0.72, 0.58, 0.42], shine: 0.1 });
    this.rocks = new THREE.InstancedMesh(rockShape(), this.material, MOST);
    this.full = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1);
    const disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    disc.setAttribute('aFull', this.full);
    this.marks = new THREE.InstancedMesh(disc, new THREE.ShaderMaterial({
      uniforms: look.shared, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      vertexShader: /* glsl */`
        attribute float aFull; varying vec2 vAt; varying float vFull; varying vec3 vWorld;
        void main() {
          vAt = position.xz; vFull = aFull;
          vWorld = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; varying vec2 vAt; varying float vFull; varying vec3 vWorld;
        ${look.FINISH}
        void main() {
          float r = length(vAt);
          float rough = texture2D(uNoise, vWorld.xz * 0.9).r;
          if (vFull > 1.5) {
            // En pytt med lava: skorpe som sprekker opp, og gløden dør ut mot slutten.
            float hot = vFull - 2.0;
            float ragged = r + (rough - 0.5) * 0.45;
            if (ragged > 0.92) discard;
            float crust = texture2D(uNoise, vWorld.xz * 0.7 + vec2(uTime * 0.012, 0.0)).g;
            float crack = smoothstep(0.11, 0.0, abs(crust - 0.5)) + smoothstep(0.75, 0.2, ragged) * 0.35;
            vec3 lava = mix(vec3(0.05, 0.025, 0.018), mix(vec3(0.95, 0.16, 0.02), vec3(1.0, 0.72, 0.22), crack * 0.7), clamp(crack + 0.18, 0.0, 1.0) * hot);
            gl_FragColor = vec4(finish(lava), smoothstep(0.92, 0.8, ragged) * smoothstep(0.0, 0.25, hot));
            #include <colorspace_fragment>
            return;
          }
          if (r > 1.0) discard;
          float edge = smoothstep(0.80, 0.90, r) * smoothstep(1.0, 0.95, r);
          float inside = smoothstep(vFull, vFull - 0.12, r) * (0.45 + 0.4 * rough);
          float dark = smoothstep(1.0, 0.5, r) * 0.45;
          vec3 c = mix(vec3(0.05, 0.03, 0.02), vec3(1.0, 0.42, 0.10), clamp(edge + inside, 0.0, 1.0));
          gl_FragColor = vec4(finish(c), max(dark, max(edge, inside)) * smoothstep(0.0, 0.12, vFull));
          #include <colorspace_fragment>
        }`,
    }), MOST);
    for (const o of [this.rocks, this.marks]) { o.frustumCulled = false; o.count = 0; o.visible = false; scene.add(o); }
    this.marks.renderOrder = 1;
  }

  // Et merke på bakken. Etter time sekunder smeller det der. Med rock faller det en stein.
  // Med pool blir det liggende lava der så mange sekunder.
  mark(x, z, wide, time, floor = 0, rock = false, pool = 0) {
    if (this.list.length >= MOST) return null;
    const one = { x, z, wide, time, whole: time, floor, rock, pool, turn: Math.random() * 6, gone: false };
    this.list.push(one);
    return one;
  }

  // Ble du truffet av noe som nettopp smalt?
  hits(player) { return this.list.some((o) => o.time <= 0 && o.time > -STRUCK && Math.hypot(player.x - o.x, player.z - o.z) < o.wide * 0.92); }

  // Står du i lavaen?
  burns(player) { return this.list.some((o) => o.pool && o.time < -0.3 && o.time > COOL - o.pool && Math.hypot(player.x - o.x, player.z - o.z) < o.wide * BURNS); }

  clear() { this.list.length = 0; this.draw(); }

  update(delta) {
    if (!this.list.length && !this.marks.visible) return;
    for (const o of this.list) {
      const was = o.time;
      o.time -= delta;
      if (was > 0 && o.time <= 0) this.onLand(o);
    }
    this.list = this.list.filter((o) => !o.gone && o.time > -Math.max(o.pool, o.rock ? LIES : 0.15));
    this.draw();
  }

  draw() {
    const { list, rocks, marks } = this;
    let [r, n] = [0, 0];
    for (const o of list) {
      const pool = o.pool && o.time < 0;
      if (o.time > -0.15 || pool) {
        this.full.array[n] = pool ? 2 + Math.min(1, (o.pool + o.time) / COOL) : Math.min(1, 1 - o.time / o.whole) + 0.02;
        marks.setMatrixAt(n++, matrix.compose(at.set(o.x, o.floor + 0.03, o.z), spin.identity(), size.setScalar(o.wide)));
      }
      if (!o.rock || o.time > FALL || o.time < -LIES) continue;
      const t = o.time / FALL;
      const gone = o.time > 0 ? 1 : Math.max(0.001, 1 - (o.time / -LIES) ** 3);
      const big = o.wide * 0.55 * gone;
      at.set(o.x, o.floor + big * 0.5 + (o.time > 0 ? HIGH * t * (0.4 + 0.6 * t) : 0), o.z);
      rocks.setMatrixAt(r++, matrix.compose(at, spin.setFromAxisAngle(axis, o.turn + Math.max(0, o.time) * 7), size.setScalar(big)));
    }
    marks.count = n;
    rocks.count = r;
    marks.visible = n > 0;
    rocks.visible = r > 0;
    marks.instanceMatrix.needsUpdate = rocks.instanceMatrix.needsUpdate = this.full.needsUpdate = true;
  }

  dispose() { for (const o of [this.rocks, this.marks]) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); o.dispose(); } }
}
