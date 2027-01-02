// Gress, mose, løv, røtter og steiner i jungelen der spillet åpner. Bare med det ekstra til Quest 3, se svake.js.
// Gresset og løvet er ett kall, og bare det foran deg tegnes. Røttene ligger i samme form som stammene, og steinene er ett kall.
import * as THREE from 'three';
import { Ahead } from './naert.js';
import { roll } from './smaatt.js';

const REACH = 10.5;    // så langt unna vokser det, i meter
const MANY = 21000;    // plasser på hele stedet
const MOST = 4600;     // og så mange kan synes på en gang
const BLADES = 4;
const POOL = { x: 31, z: 50.28 }; // sølepytten du våkner ved
const WIND = (z) => 1.4 * Math.sin(z * 0.16);

// Et strå er et smalt blad med ett ledd og en spiss. x er til siden, y oppover fra 0 til 1, og z er hvilket strå det er.
function tuft() {
  const g = new THREE.InstancedBufferGeometry();
  const [position, index] = [[], []];
  for (let b = 0; b < BLADES; b++) {
    const k = position.length / 3;
    position.push(-1, 0, b, 1, 0, b, -0.72, 0.5, b, 0.72, 0.5, b, 0, 1, b);
    index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  for (const name of ['place', 'extra']) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(index);
  g.instanceCount = 0;
  return g;
}

// Der det er grønt: i drag på begge sider av stien, tettest like utenfor kanten.
export const green = (x, z) => Math.sin(x * 0.55 + 1.3 * Math.sin(z * 0.37)) * Math.sin(z * 0.48 + 1.1 * Math.sin(x * 0.41 + 2));

// Bare det foran deg tegnes. list er alt som finnes, med stedet først, og put(n, det) legger ett av dem på plass nummer n.
// Det nye er lastet opp først når neste bilde tegnes, så antallet byttes da.
function follows(mesh, list, reach, put) {
  const { geometry: g } = mesh;
  const { place, extra } = g.attributes;
  const most = place.count;
  const [ahead, head] = [new Ahead(), new THREE.Vector3()];
  let [next, at] = [null, -1];
  mesh.onBeforeRender = (renderer, scene, eye) => {
    const { frame } = renderer.info.render;
    if (frame === at) return;
    if (next !== null) { g.instanceCount = next; next = null; }
    head.setFromMatrixPosition(eye.matrixWorld);
    if (!ahead.turned(head, eye)) return;
    [next, at] = [0, frame];
    for (const p of list) if (next < most && Math.hypot(p[0] - head.x, p[2] - head.z) < reach && ahead.sees({ x: p[0], z: p[2] })) put(next++, p);
    place.needsUpdate = true;
    if (extra) extra.needsUpdate = true;
  };
}

// Det samme for plantene som alt står der. mesh kommer fra instanced() i jungel.js.
export function trimmed(mesh) {
  const { place, extra } = mesh.geometry.attributes;
  const [p, e] = [place.array.slice(), extra.array.slice()];
  follows(mesh, Array.from({ length: place.count }, (_, i) => [p[i * 4], 0, p[i * 4 + 2], i * 4]), 80, (n, [, , , i]) => { place.array.set(p.subarray(i, i + 4), n * 4); extra.array.set(e.subarray(i, i + 4), n * 4); });
  return mesh;
}

// jungle er Jungle i jungel.js, og middle er x der stien går.
export function growth(jungle, middle) {
  const { bane } = jungle;
  const list = [];
  for (let i = 0; i < MANY; i++) {
    const [x, z, luck] = [middle + (roll(i * 1.71 + 3) - 0.5) * 30, 10 + 46 * roll(i * 2.93 + 7), roll(i * 4.37 + 1)];
    const path = Math.abs(x - middle - WIND(z));
    if (bane.trunks.some((t) => Math.hypot(x - t.x, z - t.z) < t.r + 0.08)) continue;
    if (Math.hypot((x - POOL.x) / 1.25, z - POOL.z) < 1) continue;
    const lush = 0.72 + 0.75 * green(x, z) - 1.5 * Math.max(0, 1.5 - path) + 0.35 * Math.max(0, 1 - Math.abs(path - 1.7));
    const grass = luck < lush;
    if (!grass && roll(i * 5.13) > 0.5) continue;
    list.push([x, bane.earthAt(x, z), z, luck, roll(i * 6.11 + 5), grass ? Math.min(1, 0.35 + lush - luck) : -1]);
  }
  const mesh = new THREE.Mesh(tuft(), jungle.make(`attribute vec4 place, extra; uniform float uRich; varying vec3 vTint;
    void main() {
      float b = position.z, up = position.y, pick = fract(place.w * 7.31 + b * 0.377), away = distance(place.xz, cameraPosition.xz);
      float near = smoothstep(${REACH.toFixed(1)}, ${(REACH * 0.62).toFixed(1)}, away) * uRich, turn = extra.x * 6.2832 + b * 2.513;
      vec2 out_ = vec2(sin(turn), cos(turn)), side = vec2(out_.y, -out_.x); vec3 w; vUv = uv; vSeed = up;
      if (near < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      if (extra.y < 0.0) { // et blad på bakken. Det krøller seg, så lyset tar kanten
        float long_ = (0.042 + 0.05 * pick) * near, lie = up - 0.5;
        vec2 at = place.xz + out_ * (0.03 + 0.24 * pick) + out_ * lie * long_ * 2.0 + side * position.x * long_ * 0.5 * (up > 0.1 && up < 0.9 ? 1.05 : 0.2);
        w = vec3(at.x, place.y + 0.01 + 0.5 * long_ * (lie * lie * 1.3 + 0.25 * pick * position.x * position.x), at.y);
        vN = normalize(vec3(-out_.x * lie * 1.9 + side.x * position.x * 0.4, 1.0, -out_.y * lie * 1.9 + side.y * position.x * 0.4));
        float kind = fract(pick * 5.0);
        vTint = (kind < 0.5 ? vec3(0.15, 0.08, 0.032) : kind < 0.75 ? vec3(0.25, 0.17, 0.06) : kind < 0.88 ? vec3(0.13, 0.15, 0.03) : vec3(0.3, 0.11, 0.03)) * (0.5 + 0.7 * fract(pick * 11.0)) * mix(0.75, 1.15, abs(position.x));
      } else {
        float tall = (0.1 + 0.2 * pick * pick + 0.2 * extra.y) * near * (0.6 + 0.4 * extra.y), lean = (0.3 + 0.5 * fract(pick * 3.7)) * tall;
        vec2 root = place.xz + out_ * 0.05 * (0.4 + b * 0.35);
        w = vec3(root.x, place.y - 0.015 + tall * up * (1.0 - 0.2 * up), root.y);
        vec2 blown = vec2(sin(uTime * 1.9 + w.x * 0.9 + w.z * 0.5), cos(uTime * 1.5 + w.z * 0.8)) * (0.1 + 0.5 * uStorm) * tall;
        w.xz += side * position.x * (0.006 + 0.0045 * pick + 0.0009 * away) + (out_ * lean + blown) * up * up;
        vN = normalize(vec3(out_.x * 0.5 * up, 1.0, out_.y * 0.5 * up));
        vTint = mix(vec3(0.07, 0.15, 0.022), vec3(0.2, 0.27, 0.035), fract(pick * 9.0)) * mix(0.4, 1.6, up);
      }
      vP = w; gl_Position = projectionMatrix * modelViewMatrix * vec4(w, 1.0);
    }`, `varying vec3 vTint; void main() { vec3 c = vTint * vLight; gl_FragColor = vec4(haze(c), 1.0);
      #include <colorspace_fragment>
    }`, { side: THREE.DoubleSide, light: `vec3 s = shadeAt(vP);
      vLight = lit(vec3(0.12), vP, vN, extra.y < 0.0 ? 0.0 : 0.7 * up, 0.05, vec2(s.x, mix(s.y, 1.0, 0.25)), mix(s.z, 1.0, 0.5) * mix(0.55, 1.0, up)) / 0.12;` }));
  mesh.name = 'vekst';
  const { place, extra } = mesh.geometry.attributes;
  follows(mesh, list, REACH, (n, [x, y, z, luck, turn, kind]) => { place.setXYZW(n, x, y, z, luck); extra.setXYZW(n, turn, kind, 0, 0); });
  return mesh;
}

// Røtter som ligger over stien, med de samme tallene som stammene har, og mosegrodde steiner langs den.
export function litter(bane, middle) {
  const [parts, stones, spots] = [[], [], []]; // spots er der det blir mørkt inntil bakken
  const done = (g, bare) => { g.setAttribute('ao', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(bare), 1)); parts.push(g); };
  const trees = bane.trunks.filter((t) => t.tree);
  trees.forEach((t, i) => {
    const way = Math.atan2(t.z > 35 ? -2 : 2, middle + WIND(t.z) - t.x);
    for (let k = 0; k < 4; k++) {
      const turn = way + (k - 1.5) * 0.5 + 0.3 * (roll(i * 7 + k) - 0.5);
      const long = 1.6 + 3.2 * roll(i * 3 + k + 0.4);
      const fat = 0.06 + 0.06 * roll(i + k * 2.2);
      const pts = Array.from({ length: 8 }, (_, j) => {
        const u = j / 7;
        const a = turn + 0.55 * Math.sin(u * 6 + i + k * 2) * u ** 0.5 + 0.12 * Math.sin(j * 2.6 + k);
        const [x, z] = [t.x + Math.cos(a) * (t.r + long * u), t.z + Math.sin(a) * (t.r + long * u)];
        return new THREE.Vector3(x, bane.earthAt(x, z) + fat * (-0.1 + 0.6 * Math.sin(j * 2.1 + i)) - (j === 7 ? 0.1 : 0), z);
      });
      const curve = new THREE.CatmullRomCurve3(pts);
      const g = new THREE.TubeGeometry(curve, 16, fat, 5);
      const { position: p, uv } = g.attributes;
      const [v, mid] = [new THREE.Vector3(), new THREE.Vector3()];
      for (let n = 0; n < p.count; n++) {
        const u = Math.floor(n / 6) / 16;
        curve.getPointAt(u, mid);
        v.fromBufferAttribute(p, n).sub(mid).multiplyScalar((1.7 - 1.5 * u ** 0.6) * (1 + 0.22 * Math.sin(u * 17 + i + k) + 0.16 * Math.sin(u * 31 + (n % 6) * 1.57))).add(mid);
        p.setXYZ(n, v.x, v.y, v.z);
        uv.setXY(n, uv.getY(n), uv.getX(n) * long / 1.7);
      }
      g.computeVertexNormals();
      done(g, 1.02); // over 1 er tørr rot uten mose, se barkCode
    }
  });
  for (let i = 0; i < 46; i++) {
    const z = 15 + 38 * roll(i + 0.31);
    const side = i % 2 ? 1 : -1;
    const big = 0.1 + 0.34 * roll(i + 0.77) ** 3;
    const x = middle + WIND(z) + side * (1.25 + big + 1.5 * roll(i + 0.52) ** 2);
    if (bane.trunks.some((t) => Math.hypot(x - t.x, z - t.z) < t.r + big + 0.3)) continue;
    if (Math.hypot(x - POOL.x, z - POOL.z) < 1.5 + big) continue; // ikke i pytten
    const g = new THREE.SphereGeometry(big, 10, 7);
    const p = g.attributes.position;
    for (let n = 0; n < p.count; n++) {
      const [a, b, c] = [p.getX(n) / big, p.getY(n) / big, p.getZ(n) / big];
      const s = 1 + 0.16 * Math.sin(a * 3.1 + i) * Math.cos(c * 2.7 + i * 2) + 0.1 * Math.sin(b * 5 + a * 4 + i);
      p.setXYZ(n, a * s * big * 1.25, b * s * big * 0.72, c * s * big);
    }
    g.rotateY(i * 2.4).computeVertexNormals();
    stones.push(g.translate(x, bane.earthAt(x, z) + big * 0.1, z));
    spots.push({ x, z, r: big * 2.1 });
  }
  return { roots: parts, stones, spots };
}
