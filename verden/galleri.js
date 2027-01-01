// Buegangen øverst på tribunen: søyler, buer og en brystning av stein, fakler på pilarene, og en mørk gang innenfor
// der det brenner lys og noen går forbi. Alt er ett fag som gjentas rundt hele arenaen, i én omgang.
import * as THREE from 'three';
import * as look from './flater.js';

export const BAYS = 5;            // fag på hver av de åtte sidene
const [WIDE, FOOT, SPRING] = [0.95, 0.4, 2.7]; // halve bredden på åpningen, der den begynner, og der buen begynner, i meter over øverste benk
const HIGH = 5;                   // så høyt er fagene
const DEEP = 2.4;                 // så dyp er gangen innenfor
export const TORCH = { up: 2.35, out: 0.42 }; // der fakkelen sitter på pilaren

// Ett fag. edge flytter hjørnene ut til kanten av faget, som er bredere på de skrå sidene. part er 0 for stein, 1 for åpningen og 2 for jern.
function bay() {
  const at = [], normal = [], edge = [], part = [], index = [];
  const quad = (corners, e, kind) => {
    const [a, b, c] = corners.map((p, i) => new THREE.Vector3(p[0] + 2 * e[i], p[1], p[2]));
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const first = part.length;
    corners.forEach((p, i) => { at.push(...p); normal.push(n.x, n.y, n.z); edge.push(e[i]); part.push(kind); });
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  // En kloss uten bakside. e0 og e1 er 1 eller -1 for ender som følger kanten.
  const box = (x0, x1, y0, y1, z1, e0 = 0, e1 = 0, kind = 0, z0 = 0) => {
    quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [e0, e1, e1, e0], kind);
    quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [e0, e1, e1, e0], kind);
    quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [e0, e1, e1, e0], kind);
    if (e0 !== -1 || x0) quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [e0, e0, e0, e0], kind);
    if (e1 !== 1 || x1) quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [e1, e1, e1, e1], kind);
  };
  box(0, 0, 0.12, FOOT, 0.42, -1, 1);          // hylla de står på
  box(0, 0, 0, 0.12, 0.26, -1, 1);
  box(0, 0, 4.42, 4.6, 0.2, -1, 1);            // gesimsen, i to trinn
  box(0, 0, 4.6, HIGH + 0.12, 0.36, -1, 1);
  // Halve pilarer mot nabofagene.
  for (const s of [-1, 1]) {
    const pilaster = (wide, y0, y1, z) => (s < 0 ? box(0, wide, y0, y1, z, -1, -1) : box(-wide, 0, y0, y1, z, 1, 1));
    pilaster(0.26, FOOT, 0.72, 0.24);
    pilaster(0.2, 0.72, 4.12, 0.17);
    pilaster(0.27, 4.12, 4.42, 0.24);
    // Karmen på hver side av åpningen, med en stein øverst som bærer buen.
    const [a, b] = s < 0 ? [-WIDE - 0.24, -WIDE] : [WIDE, WIDE + 0.24];
    box(a, b, FOOT, SPRING - 0.2, 0.1);
    box(a - 0.05, b + 0.05, SPRING - 0.2, SPRING, 0.17);
  }
  // Steinene i buen. Den midterste stikker lengst ut.
  const stones = 9;
  for (let i = 0; i < stones; i++) {
    const [a, b] = [i + 0.03, i + 0.97].map((k) => (k / stones) * Math.PI);
    const key = i === (stones - 1) / 2;
    const [r0, r1, z] = [WIDE, key ? 1.46 : 1.26, key ? 0.24 : i % 2 ? 0.13 : 0.1];
    const p = (r, w, d) => [Math.cos(w) * r, SPRING + Math.sin(w) * r, d];
    const none = [0, 0, 0, 0];
    quad([p(r0, a, z), p(r1, a, z), p(r1, b, z), p(r0, b, z)], none, 0);
    quad([p(r1, a, z), p(r1, a, 0), p(r1, b, 0), p(r1, b, z)], none, 0);
    quad([p(r0, a, 0), p(r0, a, z), p(r0, b, z), p(r0, b, 0)], none, 0);
    quad([p(r0, a, 0), p(r1, a, 0), p(r1, a, z), p(r0, a, z)], none, 0);
    quad([p(r0, b, z), p(r1, b, z), p(r1, b, 0), p(r0, b, 0)], none, 0);
  }
  // Veggen rundt åpningen ligger på muren bak. Åpningen er to flater: den rette delen og buen.
  quad([[-WIDE, FOOT, 0.02], [WIDE, FOOT, 0.02], [WIDE, SPRING, 0.02], [-WIDE, SPRING, 0.02]], [0, 0, 0, 0], 1);
  for (let i = 0; i < 10; i += 2) {
    const p = (k) => [Math.cos((k / 10) * Math.PI) * WIDE, SPRING + Math.sin((k / 10) * Math.PI) * WIDE, 0.02];
    quad([[0, SPRING, 0.02], p(i), p(i + 1), p(i + 2)], [0, 0, 0, 0], 1);
  }
  // Holderen til fakkelen: en arm og en skål, på pilaren til høyre.
  box(-0.035, 0.035, TORCH.up - 0.42, TORCH.up - 0.35, TORCH.out, 1, 1, 2, 0.15);
  box(-0.1, 0.1, TORCH.up - 0.35, TORCH.up - 0.2, TORCH.out + 0.1, 1, 1, 2, TORCH.out - 0.1);
  box(-0.05, 0.05, TORCH.up - 0.62, TORCH.up - 0.3, TORCH.out - 0.13, 1, 1, 2, 0.15);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(index);
  return g;
}

// bays er { x, y, z, inward: [x, z], half, torches: [venstre, høyre], seed }. stone er bildet av steinen, og breaking når illusjonen ryker.
export function gallery(bays, stone, uBreak) {
  const g = bay();
  const add = (name, list, size) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size));
  add('foot', bays.flatMap((b) => [b.x, b.y, b.z, b.seed]), 4);
  add('way', bays.flatMap((b) => [...b.inward, b.half]), 3);
  add('torch', bays.flatMap((b) => b.torches.map(Number)), 2);
  g.instanceCount = bays.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uStone: { value: stone }, uBreak },
    vertexShader: /* glsl */`
      attribute float edge, part; attribute vec4 foot; attribute vec3 way; attribute vec2 torch;
      varying vec3 vAt, vN, vEye, vWorld; varying vec2 vTorch; varying float vPart, vSeed, vHalf;
      void main() {
        vec3 p = position; p.x += edge * way.z;
        vec3 in_ = vec3(way.x, 0.0, way.y), right = vec3(way.y, 0.0, -way.x);
        vAt = p; vN = normal; vPart = part; vSeed = foot.w; vTorch = torch; vHalf = way.z;
        vec3 eye = cameraPosition - foot.xyz;
        vEye = vec3(dot(eye, right), eye.y, dot(eye, in_));
        vWorld = foot.xyz + right * p.x + vec3(0.0, p.y, 0.0) + in_ * p.z;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        if (part > 1.5 && torch.y < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // ingen fakkel her
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uStone, uNoise; uniform vec4 uLevels; uniform float uBreak;
      varying vec3 vAt, vN, vEye, vWorld; varying vec2 vTorch; varying float vPart, vSeed, vHalf;
      ${look.FINISH}
      float hash(float n) { return fract(sin(n * 91.7) * 437.5); }
      const vec3 FIRE = vec3(1.0, 0.42, 0.1);
      // Lyset fra faklene på pilarene.
      float torches(vec3 p, vec3 n) {
        float sum = 0.0;
        for (int i = 0; i < 2; i++) {
          vec3 d = vec3(i == 0 ? -vHalf : vHalf, ${(TORCH.up + 0.1).toFixed(2)}, ${TORCH.out.toFixed(2)}) - p;
          float far = length(d);
          sum += (i == 0 ? vTorch.x : vTorch.y) * max(0.0, 0.12 + dot(d / far, n)) * pow(max(0.0, 1.0 - far / 4.6), 2.0) / (far * far + 0.22);
        }
        return sum * uLevels.w;
      }
      void main() {
        vec3 c;
        if (vPart > 0.5 && vPart < 1.5) {
          // Gangen innenfor: et rom med hvelv, sett gjennom åpningen.
          vec3 dir = normalize(vAt - vEye);
          vec3 at = vec3(vAt.xy, 0.0);
          const float SIDE = 1.5, BACK = ${DEEP.toFixed(1)};
          float side = (sign(dir.x) * SIDE - at.x) / (abs(dir.x) < 1e-4 ? 1e-4 : dir.x);
          float up = ((dir.y > 0.0 ? 3.75 : 0.3) - at.y) / (abs(dir.y) < 1e-4 ? 1e-4 : dir.y);
          float back = BACK / max(-dir.z, 1e-3);
          float t = min(side, min(up, back));
          vec3 hit = at + dir * t;
          bool wall = t == back;
          vec3 n = wall ? vec3(0.0, 0.0, 1.0) : t == side ? vec3(-sign(dir.x), 0.0, 0.0) : vec3(0.0, -sign(dir.y), 0.0);
          vec2 uv = wall ? hit.xy : t == side ? hit.zy : hit.xz;
          vec3 stone = textureGrad(uStone, uv / 2.7, dFdx(vAt.xy) / 2.7, dFdy(vAt.xy) / 2.7).rgb;
          // I noen av dem står det en lampe på gulvet til den ene siden, bak veggen.
          float lit = step(0.45, hash(vSeed)), left = hash(vSeed + 1.0) < 0.5 ? -1.0 : 1.0;
          vec3 lamp = vec3(left * 1.2, 1.5, -1.7), d = lamp - hit;
          float far = length(d), glow = lit * max(0.0, 0.2 + dot(d / far, n)) / (far * far * 0.6 + 0.2) * (0.9 + 0.1 * sin(uTime * 2.1 + vSeed * 40.0));
          c = stone * (FIRE * glow * 5.0 * uLevels.w + vec3(0.02, 0.028, 0.036));
          c *= 0.45 + 0.55 * smoothstep(0.0, 0.5, BACK + hit.z); // mørkt i krokene
          // Midt i gangen går det noen forbi av og til, så du bare ser omrisset.
          float walk = 1.3 * -dir.z > 0.0 ? 1.0 : 0.0;
          vec3 mid = at + dir * (1.2 / max(-dir.z, 1e-3));
          float when = uTime * (0.045 + 0.03 * hash(vSeed + 2.0)) + hash(vSeed + 3.0);
          float x = (fract(when) - 0.5) * 9.0 * (hash(vSeed + 4.0 + floor(when)) < 0.5 ? -1.0 : 1.0);
          vec2 q = vec2(mid.x - x, mid.y - 0.3 - 0.03 * abs(sin(uTime * 3.0 + vSeed)));
          float head = length((q - vec2(0.0, 1.62)) / vec2(0.15, 0.23));
          float body = abs(q.x) - 0.11 - 0.24 * smoothstep(1.4, 0.5, q.y);
          float who = walk * max(smoothstep(1.06, 0.94, head), smoothstep(0.02, -0.02, body) * step(q.y, 1.4));
          c = mix(c, vec3(0.004, 0.004, 0.005) + FIRE * 0.12 * lit * smoothstep(-0.1, 0.0, body) * step(q.y, 1.4), who);
        } else {
          vec3 n = normalize(vN);
          if (vPart > 1.5) c = vec3(0.05, 0.043, 0.038);
          else {
            vec2 uv = abs(n.y) > 0.6 ? vAt.xz : abs(n.x) > 0.6 ? vAt.zy : vAt.xy;
            c = texture2D(uStone, uv / 1.9 + vSeed).rgb * 1.15;
            // Slitt og lysere ytterst, sot over faklene, og rennende skitt fra gesimsen.
            float stain = texture2D(uNoise, vec2(vWorld.x + vWorld.z, vAt.y * 0.3) * 0.31).r;
            c *= 0.6 + 0.8 * smoothstep(0.2, 0.75, stain);
            vec2 soot = vec2(vHalf - abs(vAt.x), vAt.y - ${(TORCH.up + 0.9).toFixed(2)});
            float mine = vAt.x < 0.0 ? vTorch.x : vTorch.y;
            c *= 1.0 - 0.6 * mine * smoothstep(0.45, 0.05, abs(soot.x)) * smoothstep(-0.7, 0.2, soot.y) * smoothstep(1.7, 0.5, soot.y);
          }
          float shade = 0.55 + 0.45 * smoothstep(0.0, 0.12, vAt.z); // mørkere inn mot muren
          vec3 cold = vec3(0.05, 0.07, 0.085) * (1.0 + 0.7 * n.y + 0.35 * n.x) * 1.5;
          c *= (cold + FIRE * torches(vAt, n) * 1.6) * shade;
        }
        // Når illusjonen ryker, går det i oppløsning ovenfra sammen med muren.
        if (uBreak > 0.0) {
          vec3 cell = floor(vWorld / vec3(0.55, 0.42, 0.55) + 0.01);
          float gone = uBreak * 1.25 - 0.55 * fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453) - 0.45 * (1.0 - clamp(vWorld.y / 11.0, 0.0, 1.0));
          if (gone > 0.1) discard;
          c = mix(c, vec3(0.08, 0.9, 0.75) * (0.12 + 0.9 * step(0.9, fract(vWorld.y * 14.0))), smoothstep(-0.12, 0.08, gone));
        }
        c = mix(c, uFogColour * 0.05, fogAmount(distance(vWorld, cameraPosition)));
        gl_FragColor = vec4(finish(c, vWorld, vec3(0.05 + 0.1 * uLevels.w)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// Det varme skjæret fra faklene på muren bak. Det legges oppå steinen.
export function glows(spots) {
  const mesh = look.billboards(spots.map(({ x, y, z, inward }) => ({ place: [x, y, z, 0], size: [5.6, 5], tint: [...inward, 0, 0] })), new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec4 place, tint; attribute vec2 size; varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv * 2.0 - 1.0; vWorld = place.xyz + vec3(tint.y, 0.0, -tint.x) * position.x * size.x + vec3(0.0, position.y * size.y, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec4 uLevels; varying vec2 vUv; varying vec3 vWorld;
      ${look.FINISH}
      void main() {
        float r = length(vUv);
        float far = max(0.0, 1.0 - r);
        float grit = 0.55 + 0.7 * texture2D(uNoise, vec2(vWorld.x + vWorld.z, vWorld.y) * 0.4).r;
        gl_FragColor = vec4(vec3(1.0, 0.42, 0.12) * far * far * far * 0.4 * grit * uLevels.w * (1.0 - fogAmount(distance(vWorld, cameraPosition))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  return mesh;
}
