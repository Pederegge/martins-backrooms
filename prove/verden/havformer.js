// De store formene i havet på Quest 3, se svake.js: skog av kjempetang som står fra bunnen og nesten opp til flaten, rev av koraller på kantene av stupene og rundt det som ligger på bunnen,
// og brede lysstråler ned gjennom vannet. Ingenting her er fast. Tre slag tegnekall, og bare det foran deg tegnes.
import * as THREE from 'three';
import { CELL, SEA, SIZE } from './bane.js';
import * as look from './flater.js';
import { trimmed } from './aapningsvekst.js';
import { Ahead } from './naert.js';
import { rollC as roll } from './smaatt.js';

const WIDE = SIZE * CELL;
const LEAVES = 30;
const MOON = `normalize(vec3(${look.MOON.join(', ')}))`;

// --- Tangskogen ---

// Én plante: en stilk og blader som går rundt den hele veien opp. position.x er til siden og y langs bladet, z er hvilket blad det er. 0 er stilken.
function plant() {
  const g = new THREE.InstancedBufferGeometry();
  const [position, index] = [[], []];
  const strip = (kind, widths) => {
    const from = position.length / 3;
    widths.forEach((w, i) => position.push(-w, i / (widths.length - 1), kind, w, i / (widths.length - 1), kind));
    for (let i = 0; i < widths.length - 1; i++) { const k = from + i * 2; index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
  };
  strip(0, Array(15).fill(1));
  for (let i = 1; i <= LEAVES; i++) strip(i, [0.12, 0.95, 0.85, 0.02]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  return g;
}

function forest(bane, bed) {
  const keep = [...bane.things.filter((t) => ['perle', 'portal', 'bobler', 'start'].includes(t.type)), ...(bane.relics ?? [])].map((t) => ({ x: (t.x + 0.5) * CELL, z: (t.y + 0.5) * CELL, r: t.type === 'bobler' ? 3 : t.type === 'start' ? 5 : 6.5 }));
  const nest = bane.sleeper && { x: (bane.sleeper.x + 0.5) * CELL, z: (bane.sleeper.y + 0.5) * CELL };
  const list = [];
  // Lundene står langs sidene, så midten er åpen og du ser langt. Noen står utenfor kartet, så skogen ikke tar slutt.
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1;
    const out = i % 4 > 1;
    const [x, z] = [WIDE / 2 + side * (out ? 31 + 14 * roll(i + 0.3) : 9 + 19 * roll(i + 0.3) ** 0.8), 14 + 58 * ((i >> 2) + roll(i + 0.7)) / 12];
    for (let k = 0; k < 3 + 4 * roll(i + 0.9) + (i % 4 > 1 ? 0 : 1.5); k++) {
      const s = i * 7 + k;
      const [a, r] = [roll(s + 0.2) * 6.28, 0.5 + 2.3 * roll(s + 0.4)];
      const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      if (keep.some((p) => Math.hypot(p.x - px, p.z - pz) < p.r) || (nest && Math.hypot(nest.x - px, nest.z - pz) < 34)) continue;
      const deep = bed(px, pz);
      list.push([px, -deep, pz, roll(s + 0.6), Math.min(deep - 1.2 - 3 * roll(s + 0.8), 13 + 15 * roll(s + 0.1)), roll(s + 0.5), 0, 0]);
    }
  }
  const g = plant();
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((p) => p.slice(0, 4))), 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('extra', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((p) => p.slice(4))), 4).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount = list.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: look.shared, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 place, extra; uniform float uTime, uRich;
      varying vec3 vWorld, vN; varying vec2 vAt; varying float vUp, vSeed;
      vec3 stem(float h) { // stilken bukter seg, og står på skrå med strømmen
        float s = place.w * 40.0, t = uTime * 0.32;
        vec2 bend = vec2(sin(h * 0.27 + t + s), cos(h * 0.23 + t * 0.8 + s * 1.7)) * 0.07 * h * (1.0 - 0.3 * h / extra.x);
        return place.xyz + vec3(bend.x + 0.0035 * h * h, h, bend.y);
      }
      void main() {
        if (uRich < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float kind = position.z, tall = extra.x;
        vec3 at;
        if (kind < 0.5) {
          vUp = position.y;
          at = stem(position.y * tall);
          vec3 side = normalize(cross(at - cameraPosition, vec3(0.0, 1.0, 0.0)));
          at += side * position.x * mix(0.09, 0.03, position.y) * smoothstep(0.5, 3.0, distance(at, cameraPosition));
          vN = cross(side, vec3(0.0, 1.0, 0.0));
          vAt = vec2(0.0, 0.0);
        } else {
          float luck = fract(sin(kind * 12.99 + place.w * 78.2) * 43758.5);
          float h = tall * (0.1 + 0.9 * (kind - 0.6 + 0.5 * luck) / ${LEAVES.toFixed(1)});
          vUp = h / tall;
          float turn = kind * 2.4 + place.w * 6.28 + 0.15 * sin(uTime * 0.4 + kind), long_ = (1.9 + 1.5 * luck) * (1.15 - 0.5 * vUp), y = position.y;
          long_ *= smoothstep(0.7, 3.4, distance(stem(h), cameraPosition)); // de helt inntil deg blir borte, så de ikke dekker synet
          vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x);
          float flap = sin(uTime * 0.8 + kind * 1.3 + place.w * 20.0 - y * 2.2);
          // Bladet går ut og opp, og tuppen henger etter i strømmen.
          at = stem(h) + (out_ * (y - 0.18 * y * y) + vec3(0.0, 0.55 * y - 0.75 * y * y * (0.6 + 0.4 * luck), 0.0)) * long_ + vec3(0.25, 0.0, 0.1) * y * y + side * flap * 0.14 * y;
          vec3 wide = normalize(side + vec3(0.0, 0.35 * flap + 0.5 * (luck - 0.5), 0.0));
          at += wide * position.x * 0.11 * long_ * (0.8 + 0.5 * fract(luck * 7.0));
          vN = normalize(cross(wide, out_ + vec3(0.0, 0.5 - 1.2 * y, 0.0)));
          vAt = vec2(position.x, 0.04 + y);
        }
        vec3 shy = at - cameraPosition; float gap = length(shy); // viker unna når du svømmer gjennom
        at += shy / max(gap, 0.01) * 0.9 * smoothstep(1.3, 0.2, gap);
        vWorld = at; vSeed = place.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vWorld, vN; varying vec2 vAt; varying float vUp, vSeed;
      ${look.FINISH}
      void main() {
        vec3 view = vWorld - cameraPosition; float d = length(view); view /= d;
        vec3 n = normalize(vN), moon = ${MOON};
        float ruff = texture2D(uNoise, vec2(vAt.x * 0.2, vAt.y * 0.5) + vSeed * 5.0).g, across = abs(vAt.x);
        float rib = smoothstep(0.16, 0.04, across), fold = 0.75 + 0.5 * ruff + 0.2 * sin(vAt.y * 34.0 + across * 5.0);
        vec3 skin = mix(vec3(0.12, 0.15, 0.03), vec3(0.27, 0.23, 0.045), ruff) * mix(0.7, 1.2, vUp);
        // Lyset faller ovenfra og slipper gjennom bladene, mest når du ser mot månen.
        float high = exp(vWorld.y * 0.055), through = pow(max(dot(view, moon), 0.0), 3.0);
        vec2 w = vWorld.xz * 0.17 + vWorld.y * vec2(0.19, 0.12);
        float net = texture2D(uNoise, w + uTime * vec2(0.013, 0.009)).r - texture2D(uNoise, w.yx * 1.3 - uTime * vec2(0.011, 0.015)).g;
        float dance = pow(max(1.0 - abs(net) * 5.0, 0.0), 2.0);
        vec3 light = vec3(0.3, 0.78, 0.8) * high * (0.34 + 0.7 * abs(n.y) + 1.5 * dance * abs(n.y)) + vec3(0.35, 1.0, 0.75) * high * through * (1.0 - 0.6 * rib) * 2.6 + vec3(0.2, 0.3, 0.3) * 0.5 / (1.0 + 0.25 * d * d);
        vec3 c = skin * fold * (1.0 - 0.35 * rib * step(0.04, vAt.y)) * light * mix(0.5, 1.0, smoothstep(0.0, 0.3, vAt.y));
        c *= exp(-pow(d * uFog * 0.72, 1.35)) * smoothstep(0.15, 1.0, d);
        gl_FragColor = vec4(finish(inSea(c, vWorld)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.name = 'tangskog';
  g.instanceCount = 0;
  return trimmed(mesh);
}

// --- Revet ---

// Samler former med farge. tint er fargen, og glow er hvor mye punktet lyser av seg selv.
class Pile {
  constructor() { Object.assign(this, { position: [], normal: [], tint: [], index: [] }); }

  add(g, m, tint, glow = () => 0, dark = () => 1) {
    const from = this.position.length / 3;
    const [v, n, turn] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix3().getNormalMatrix(m)];
    const { position, normal } = g.attributes;
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i);
      const [lit, shade] = [glow(v), dark(v)];
      n.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
      v.applyMatrix4(m);
      this.position.push(v.x, v.y, v.z);
      this.normal.push(n.x, n.y, n.z);
      this.tint.push(...tint.map((c) => c * shade), lit);
    }
    for (let i = 0; i < (g.index?.count ?? position.count); i++) this.index.push(from + (g.index ? g.index.getX(i) : i));
  }

  // Alt er ett kall. Bare bitene foran deg og nærmere enn FAR er med, for lenger unna er de borte i vannet. bits er [x, y, z, første, antall].
  mesh(material, bits) {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['tint', 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(this[name], size));
    const all = new Uint32Array(this.index);
    g.setIndex(new THREE.BufferAttribute(all.slice(), 1).setUsage(THREE.DynamicDrawUsage));
    const mesh = Object.assign(new THREE.Mesh(g, material), { name: 'rev', frustumCulled: false });
    g.setDrawRange(0, 0);
    const [ahead, head] = [new Ahead(), new THREE.Vector3()];
    let [next, at, high] = [null, -1, 0];
    mesh.onBeforeRender = (renderer, scene, eye) => {
      const { frame } = renderer.info.render;
      if (frame === at) return;
      if (next !== null) { g.setDrawRange(0, next); next = null; }
      head.setFromMatrixPosition(eye.matrixWorld);
      if (!ahead.turned(head, eye) && Math.abs(head.y - high) < 2) return;
      [next, at, high] = [0, frame, head.y];
      for (const [x, y, z, from, many] of bits) if (Math.hypot(x - head.x, y - head.y, z - head.z) < FAR && ahead.sees({ x, z })) { g.index.array.set(all.subarray(from, from + many), next); next += many; }
      g.index.needsUpdate = true;
    };
    return mesh;
  }
}
const FAR = 27;

const UP = new THREE.Vector3(0, 1, 0);
const rod = (a, b, r0, r1, sides = 5) => new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), sides, 1, true).applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1)));

// Hver form er omtrent én meter høy og står i null. Den svarer med en liste av [form, glød, mørke].
const SHAPES = {
  // En vifte som deler seg og deler seg, flat som et tre presset i en bok.
  fan(s) {
    const [position, index] = [[], []];
    const limb = (x, y, a, long, w, left) => {
      const [u, v] = [x + Math.sin(a) * long, y + Math.cos(a) * long];
      const k = position.length / 3;
      const bow = (p, q) => 0.22 * p * p + 0.05 * Math.sin(q * 5 + s);
      const [c, n] = [Math.cos(a), -Math.sin(a)];
      for (const [p, q, h] of [[x - c * w, y - n * w, 0], [x + c * w, y + n * w, 0], [u - c * w * 0.7, v - n * w * 0.7, 1], [u + c * w * 0.7, v + n * w * 0.7, 1]]) position.push(p, q, bow(p, q) + 0 * h);
      index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      if (!left) return;
      const wild = roll(s + left * 3.1 + x * 7 + y * 11) - 0.5;
      limb(u, v, a * 0.86 - 0.34 + 0.25 * wild, long * 0.84, w * 0.74, left - 1);
      limb(u, v, a * 0.86 + 0.34 + 0.25 * wild, long * 0.84, w * 0.74, left - 1);
    };
    limb(0, -0.05, 0, 0.26, 0.05, 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return [[g, (p) => 0.5 * Math.max(0, p.y - 0.75), (p) => 0.35 + 0.65 * Math.min(1, p.y)]];
  },
  // Svamper som høye, hule rør. Kanten lyser svakt.
  tubes(s) {
    return Array.from({ length: 4 }, (_, i) => {
      const [a, tall, r] = [i * 2.4 + s, i ? 0.4 + 0.55 * roll(s + i) : 1.05, 0.1 + 0.05 * roll(s + i + 0.5)];
      const g = new THREE.LatheGeometry([[0.72, -0.1], [1.0, 0.7], [1.22, 1], [0.95, 0.99], [0.6, 0.55]].map(([x, y]) => new THREE.Vector2(x * r, y * tall)), 8);
      const d = i ? 0.26 : 0;
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.24 * Math.sin(a) * Math.min(1, i), 0, -0.24 * Math.cos(a) * Math.min(1, i))).setPosition(Math.cos(a) * d, 0, Math.sin(a) * d));
      return [g, (p) => 0.3 * Math.max(0, Math.min(1, (p.y - tall * 0.88) / (tall * 0.1))), (p) => 0.25 + 0.75 * Math.min(1, p.y / tall)];
    });
  },
  // Flate bord i to høyder, med bølget kant.
  table(s) {
    return [[0, 0, 0.62, 1], [0.42, 0.2, 0.36, 0.6]].map(([x, z, high, r], k) => {
      const g = new THREE.LatheGeometry([[0.1, -0.1], [0.08, high * 0.6], [r, high + 0.06], [r * 1.02, high + 0.1], [r * 0.5, high + 0.03], [0, high]].map(([a, b]) => new THREE.Vector2(a, b)), 22);
      const { position } = g.attributes;
      for (let i = 0; i < position.count; i++) {
        const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)];
        const [turn, out] = [Math.atan2(pz, px), Math.hypot(px, pz) / r];
        const wave = 1 + 0.14 * out * Math.sin(turn * 3 + s + k) + 0.06 * out * Math.sin(turn * 7 + s * 2);
        position.setXYZ(i, px * wave + x, py + 0.05 * out * Math.sin(turn * 5 + s), pz * wave + z);
      }
      g.computeVertexNormals();
      return [g, (p) => (p.y > high - 0.02 ? 0.22 * Math.max(0, Math.hypot(p.x - x, p.z - z) / r - 0.9) / 0.15 : 0), (p) => (p.y < high * 0.95 ? 0.3 : 0.75 + 0.35 * Math.hypot(p.x - x, p.z - z) / r)];
    });
  },
  // Gevir som deler seg til alle kanter.
  horns(s) {
    const out = [];
    const limb = (from, way, long, r, left) => {
      const to = from.clone().addScaledVector(way, long);
      out.push([rod(from, to, r, r * (left ? 0.72 : 0.35), 4), (p) => (left ? 0 : 0.5 * Math.min(1, p.distanceTo(from) / long) ** 3), (p) => 0.3 + 0.7 * Math.min(1, p.y / 0.8)]);
      if (left) for (let i = 0; i < 3; i++) {
        const a = i * 2.09 + roll(s + out.length) * 2;
        limb(to, way.clone().add(new THREE.Vector3(Math.cos(a), 0.25, Math.sin(a)).multiplyScalar(0.62)).normalize(), long * 0.8, r * 0.72, left - 1);
      }
    };
    for (let i = 0; i < 2; i++) limb(new THREE.Vector3(i * 0.16, -0.08, 0), new THREE.Vector3(0.5 * (i - 0.5), 1, 0.3 * (roll(s + i) - 0.5)).normalize(), 0.36, 0.055, 2);
    return out;
  },
  // Runde klumper, som en hjerne.
  brain(s) {
    return [0, 1, 2].map((i) => {
      const r = i ? 0.24 + 0.14 * roll(s + i) : 0.46;
      return [new THREE.SphereGeometry(r, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.6).scale(1, 0.8, 1).translate(i ? 0.5 * Math.cos(i * 2 + s) : 0, r * 0.2, i ? 0.5 * Math.sin(i * 2 + s) : 0), () => 0, (p) => 0.3 + 0.7 * Math.min(1, Math.max(0, p.y) / r)];
    });
  },
};
// Dempede farger. I det dype vannet er det bare det nære som får dem fram.
const PAINT = { fan: [[0.42, 0.06, 0.08], [0.40, 0.14, 0.03], [0.24, 0.06, 0.34]], tubes: [[0.30, 0.17, 0.045], [0.07, 0.12, 0.24], [0.20, 0.05, 0.11]], table: [[0.07, 0.15, 0.13], [0.16, 0.085, 0.10]], horns: [[0.30, 0.25, 0.18], [0.12, 0.20, 0.28]], brain: [[0.16, 0.17, 0.07], [0.20, 0.10, 0.10]] };
const KINDS = Object.keys(SHAPES);

function reef(bane, bed) {
  const at = (t) => [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL];
  const keep = bane.things.filter((t) => ['perle', 'portal', 'bobler', 'start'].includes(t.type)).map((t) => [...at(t), t.type === 'portal' ? 7 : t.type === 'perle' ? 2.6 : 2.2]);
  const nest = bane.sleeper && at(bane.sleeper);
  const spots = [];
  const put = (x, z, size, glow = 1) => {
    if (keep.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + 0.5 * size) || (nest && Math.hypot(nest[0] - x, nest[1] - z) < 36)) return;
    spots.push({ x, z, size, glow });
  };
  // Langs kantene av stupene, der du svømmer ut over dypet.
  for (let i = 0; i < 15; i++) for (const [k, z] of [46.5, 24].entries()) put(3 + 58 * (i + roll(i + k * 31 + 0.2)) / 15, z + 2.2 * (roll(i + k * 31 + 0.4) - 0.3), 1 + 1.1 * roll(i + k * 31 + 0.6));
  // Rundt vraket, hodet og skjelettet.
  for (const [k, t] of (bane.relics ?? []).entries()) for (let i = 0; i < 9; i++) {
    const [x, z] = at(t);
    const [a, r] = [i * 0.7 + roll(k + i), 5 + 4.5 * roll(k * 9 + i + 0.3)];
    put(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.9 + 1.2 * roll(k * 9 + i + 0.7));
  }
  // Og noen øyer av det på de flate stedene.
  for (let i = 0; i < 16; i++) { const [x, z] = [5 + 54 * roll(i + 0.15), 26 + 34 * roll(i + 0.55)]; put(x, z, 0.9 + 1.3 * roll(i + 0.85)); }

  const [pile, bits] = [new Pile(), []];
  const [m, turn, tilt] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Quaternion()];
  for (const [n, s] of spots.entries()) {
    const from = pile.index.length;
    const many = 3 + Math.floor(3 * roll(n + 0.05));
    const first = [0, 2, 0, 1, 3][n % 5];
    for (let i = 0; i < many; i++) {
      const seed = n * 9 + i;
      const kind = KINDS[i ? Math.floor(roll(seed + 0.15) * KINDS.length) : first];
      const size = s.size * (i ? 0.35 + 0.4 * roll(seed + 0.25) : 1) * (kind === 'fan' ? 1.7 : kind === 'horns' ? 1.3 : 1);
      const [a, r] = [i * 2.4 + roll(n) * 6, i ? s.size * (0.55 + 0.5 * roll(seed + 0.35)) : 0];
      const [x, z] = [s.x + Math.cos(a) * r, s.z + Math.sin(a) * r];
      const slope = new THREE.Vector3((bed(x + 0.4, z) - bed(x - 0.4, z)) / 0.8, 1, (bed(x, z + 0.4) - bed(x, z - 0.4)) / 0.8).normalize();
      tilt.setFromUnitVectors(UP, slope.lerp(UP, 0.45).normalize());
      turn.setFromAxisAngle(UP, kind === 'fan' ? (roll(seed) - 0.5) * 1.6 : roll(seed) * 6.28).premultiply(tilt);
      m.compose(new THREE.Vector3(x, -bed(x, z) - 0.03, z), turn, new THREE.Vector3(size, size, size));
      const paints = PAINT[kind];
      const paint = paints[Math.floor(roll(seed + 0.65) * paints.length)];
      for (const [g, glow, dark] of SHAPES[kind](seed)) pile.add(g, m, paint, glow, dark);
    }
    bits.push([s.x, -bed(s.x, s.z), s.z, from, pile.index.length - from]);
  }
  const material = new THREE.ShaderMaterial({
    uniforms: look.shared, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 tint; varying vec4 vTint; varying vec3 vWorld, vN; void main() { vTint = tint; vWorld = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec4 vTint; varying vec3 vWorld, vN;
      ${look.FINISH}
      void main() {
        vec3 view = vWorld - cameraPosition; float d = length(view); view /= d;
        vec3 n = normalize(vN); if (dot(n, view) > 0.0) n = -n;
        vec4 small = texture2D(uNoise, vWorld.xy * 1.3 + vWorld.zz * vec2(0.9, 1.1)), big = texture2D(uNoise, vWorld.xz * 0.21 + vWorld.y * 0.13);
        // Små porer, bare når du er nær.
        float pore = smoothstep(0.5, 0.35, texture2D(uNoise, vWorld.xy * 6.0 + vWorld.zz * vec2(5.0, 7.0)).r) * smoothstep(6.0, 2.0, d);
        vec3 skin = vTint.rgb * (0.45 + 1.1 * small.g * small.g * 1.6) * (1.0 - 0.45 * pore) * mix(0.75, 1.2, big.r);
        vec2 w = vWorld.xz * 0.17 + vWorld.y * vec2(0.19, 0.12);
        float net = texture2D(uNoise, w + uTime * vec2(0.013, 0.009)).r - texture2D(uNoise, w.yx * 1.3 - uTime * vec2(0.011, 0.015)).g;
        float dance = pow(max(1.0 - abs(net) * 5.0, 0.0), 2.0), high = max(exp(vWorld.y * 0.035), 0.3), up = max(n.y, 0.0), rim = pow(1.0 - max(dot(n, -view), 0.0), 3.0);
        vec3 light = vec3(0.26, 0.62, 0.72) * high * (0.22 + up * (0.9 + 1.8 * dance)) + vec3(0.35, 0.6, 0.62) * 0.9 * max(dot(n, -view), 0.0) / (1.0 + 0.11 * d * d);
        vec3 c = skin * light + vec3(0.02, 0.07, 0.08) * high * rim * (0.4 + up);
        c += (vTint.rgb * 1.6 + vec3(0.0, 0.03, 0.045)) * vTint.a * (0.75 + 0.25 * sin(uTime * 0.7 + vWorld.x * 0.6 + vWorld.z * 0.4)) * 0.9;
        c *= exp(-pow(d * uFog * 0.72, 1.35));
        gl_FragColor = vec4(finish(inSea(c, vWorld)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return pile.mesh(material, bits);
}

// --- Lyset ---

// Måneskinnet som brede, myke stråler på skrå ned fra flaten. Hver er en stripe som alltid vender mot deg, så den har ingen kant. place er der den går gjennom flaten, og w er bredden.
export function beams(places, tint) {
  const g = new THREE.InstancedBufferGeometry();
  const shape = new THREE.PlaneGeometry(1, 1, 1, 10);
  g.index = shape.index;
  g.setAttribute('position', shape.attributes.position);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(places.flatMap(([x, z, wide, seed]) => [x, z, wide, seed])), 4));
  g.instanceCount = places.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uBeam: { value: new THREE.Vector3(...tint) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 place; varying vec3 vWorld; varying vec3 vAt; varying float vSide;
      void main() {
        vec3 along = normalize(vec3(${(look.MOON[0] / 0.9).toFixed(3)}, 1.0, ${(look.MOON[2] / 0.9).toFixed(3)}));
        float down = 0.5 - position.y;
        vec3 at = vec3(place.x, 0.0, place.y) - along * down * 52.0;
        vec3 to = at - cameraPosition, side = cross(along, normalize(to));
        vSide = length(side); // ser du rett langs strålen, er den borte
        at += side / max(vSide, 0.001) * position.x * place.z * (1.0 + 0.9 * down);
        vWorld = at; vAt = vec3(position.x * 2.0, down, place.w);
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uBeam; varying vec3 vWorld; varying vec3 vAt; varying float vSide;
      ${look.FINISH}
      void main() {
        float d = distance(vWorld, cameraPosition), x = vAt.x;
        // Smale striper inne i den brede, som driver når bølgene over går forbi.
        float fine = texture2D(uNoise, vec2(x * 0.22 + vAt.z * 3.0 + uTime * 0.006, uTime * 0.011)).r * 0.6 + texture2D(uNoise, vec2(x * 0.5 - uTime * 0.009 + vAt.z, 0.37)).g * 0.4;
        float soft = pow(max(1.0 - x * x, 0.0), 1.6), light = soft * (0.25 + 0.75 * smoothstep(0.34, 0.7, fine)) * smoothstep(0.0, 0.1, vAt.y) * pow(max(1.0 - vAt.y * 1.05, 0.0), 2.2);
        light *= smoothstep(1.5, 9.0, d) * exp(-d * 0.03) * smoothstep(0.1, 0.5, vSide) * (0.75 + 0.5 * texture2D(uNoise, vWorld.xy * 0.03 + uTime * 0.003).b);
        gl_FragColor = vec4(uBeam * light * uDeep, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.name = 'maanestraaler';
  return mesh;
}

export function seaForms(bane) {
  const bed = (x, z) => SEA + (bane.abyss?.extra(x, z) ?? 0);
  return [forest(bane, bed), reef(bane, bed)];
}
