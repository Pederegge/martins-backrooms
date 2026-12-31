// Sverdet: et stort, mørkt krigersverd med vårt eget omriss. Bladet er smalt ved roten, har to spisse skuldre, en midje og en lang, buet spiss.
// Stålet er foldet i bølger, og en spiss bue i midten åpner seg inn til kraften. Hjaltet er to horn av svart jern med kanter av messing.
// Det er det samme sverdet i arenaen og i Build to survive. For hver del får det noe nytt man ser:
//   1 en slipt egg av sølv med to mothaker, så bladet blir bredere og lengre
//   2 hjertet: to krystaller i en krone ved roten, som tenner lyset i bladet
//   3 to spiraler av messing opp langs roten, og ringer på hornene
//   4 to lange tenner som vokser opp langs bladet, en lysende egg og full strøm. Da blir hjaltet av gull, med vinger som sveiper ut og opp
import * as THREE from 'three';
import { MIRROR, MIRROR_UNIFORMS, NOISE } from './klinge.js';
import { BRIGHT, Craft, DULL, LEATHER, LIGHT, SILVER, block, paint, ring, sweep, turned } from './smie.js';

const ROOT = 0.05;      // så langt over hånden begynner bladet
const GUARD = 0.036;    // midten av hjaltet
const [IRON, BRASS] = [[0.15, 0.155, 0.175], [0.78, 0.5, 0.2]];
const GOLD = [1.0, 0.68, 0.24];
const PLASMA = [0.16, 0.7, 1.1];
const V = (...n) => new THREE.Vector3(...n);
const { smoothstep } = THREE.MathUtils;

// Halve bredden på bladet fra roten (0) til spissen (1). Mellom punktene er linja rett ved roten og myk lenger ute.
const SHAPE = [[0, 0.021], [0.1, 0.0215], [0.125, 0.043], [0.15, 0.036], [0.22, 0.0325], [0.34, 0.0305], [0.48, 0.032], [0.6, 0.0355], [0.7, 0.0375], [0.78, 0.0355], [0.85, 0.0295], [0.91, 0.021], [0.96, 0.0105], [1, 0]];
export function outline(y) {
  let i = 1;
  while (i < SHAPE.length - 1 && SHAPE[i][0] < y) i++;
  const [[a, p], [b, q]] = [SHAPE[i - 1], SHAPE[i]];
  return THREE.MathUtils.lerp(p, q, THREE.MathUtils.clamp((y - a) / (b - a), 0, 1));
}
// Halve bredden på åpningen i midten: en spiss bue nederst, og så en smal renne opp mot spissen.
const HOLLOW = /* glsl */`
  float hollow(float y) {
    float arch = 0.0125 * (1.0 - pow(clamp((y - 0.17) / 0.17, 0.0, 1.0), 1.9)) * smoothstep(0.135, 0.17, y);
    float groove = 0.0036 * smoothstep(0.37, 0.41, y) * (1.0 - smoothstep(0.6, 0.86, y));
    return max(y < 0.34 ? arch : 0.0, groove);
  }`;

// Tverrsnittet: eggen, slipet inn til en skarp kant, og flaten inn mot midten.
const CUT = [[1, 0], [0.6, 0.0072], [0.5, 0.0078], [0, 0.0086]];
function bladeGeometry() {
  const position = [];
  const rows = [...new Set([...SHAPE.map(([y]) => y), 0.05, 0.28, 0.41, 0.54, 0.65, 0.74, 0.815, 0.88, 0.935, 0.98])].sort((a, b) => a - b);
  const at = (c, y, x, z) => { const w = outline(y); return [x * CUT[c][0] * w, y, z * CUT[c][1] * Math.min(1, w / 0.02)]; };
  for (const z of [1, -1]) for (const x of [1, -1]) for (let i = 1; i < rows.length; i++) for (let c = 1; c < CUT.length; c++) {
    const [p, q, r, s] = [at(c - 1, rows[i - 1], x, z), at(c, rows[i - 1], x, z), at(c, rows[i], x, z), at(c - 1, rows[i], x, z)];
    position.push(...(x * z > 0 ? [p, r, q, p, s, r] : [p, q, r, p, r, s]).flat());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.computeVertexNormals();
  return g;
}

// En kant som følger bladet fra den ene høyden til den andre. from og out er meter fra eggen, og thick er hvor tykk den er innerst.
function rim(m, low, high, from, out, thick) {
  const position = [];
  const many = 34;
  const point = (i, k) => {
    const t = i / many;
    const y = low + (high - low) * t;
    const swell = Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.4;
    return [m * Math.max(0, outline(y) + (k === 2 ? out : from) * swell), y + ROOT, [thick, -thick, 0][k] * swell];
  };
  for (let i = 0; i < many; i++) for (const [j, k] of [[0, 2], [2, 1]]) {
    const quad = [point(i, j), point(i, k), point(i + 1, k), point(i + 1, j)];
    for (const n of m > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) position.push(...quad[n]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.computeVertexNormals();
  return g;
}

// Et horn i planet til bladet. rows er [ut, opp, halve dybden, halve tykkelsen], og m er siden.
const SIDEWAYS = new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0));
export const horn = (rows, m, how = { sides: 8, fine: 5, ridge: 0.5 }) => sweep(rows, m, how).applyMatrix4(SIDEWAYS);
export const HORN = [[0.0, 0.0, 0.0145, 0.0135], [0.028, -0.005, 0.0115, 0.0105], [0.06, -0.006, 0.0095, 0.0095], [0.094, 0.006, 0.008, 0.0088], [0.12, 0.034, 0.006, 0.0075], [0.128, 0.068, 0.0035, 0.005], [0.122, 0.1, 0.0008, 0.001]];
const SPUR = [[0.05, -0.008, 0.006, 0.006], [0.066, -0.022, 0.005, 0.0055], [0.074, -0.042, 0.003, 0.0035], [0.074, -0.06, 0.0006, 0.0008]];

// En spiss bue, som vinduet i en katedral.
function arch(w, h) {
  const s = new THREE.Shape();
  s.moveTo(0, -h).quadraticCurveTo(w * 0.95, -h * 0.45, w, 0).quadraticCurveTo(w * 0.85, h * 0.6, 0, h * 1.15).quadraticCurveTo(-w * 0.85, h * 0.6, -w, 0).quadraticCurveTo(-w * 0.95, -h * 0.45, 0, -h);
  return s;
}
const wire = (points, r, closed = false, many = 40, sides = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), many, r, sides, closed);

// En vinge av gull i tre fjær som ligger over hverandre. De er brede og flate i planet til bladet, og hver har en rygg midt på.
const FEATHERS = [
  [[0.012, 0.004, 0.012, 0.015], [0.05, 0.004, 0.0105, 0.0165], [0.092, 0.016, 0.0085, 0.0165], [0.126, 0.046, 0.0065, 0.0135], [0.146, 0.088, 0.004, 0.0085], [0.156, 0.132, 0.0006, 0.0008]],
  [[0.014, 0.018, 0.0105, 0.012], [0.05, 0.028, 0.0095, 0.014], [0.08, 0.052, 0.0078, 0.0125], [0.098, 0.088, 0.0052, 0.0085], [0.106, 0.124, 0.0006, 0.0008]],
  [[0.012, -0.012, 0.0095, 0.01], [0.046, -0.02, 0.0085, 0.0115], [0.08, -0.018, 0.0068, 0.01], [0.108, -0.004, 0.0045, 0.007], [0.128, 0.018, 0.0006, 0.0008]],
];
function wings(k) {
  for (const m of [-1, 1]) for (const rows of FEATHERS) {
    k.put(BRIGHT, horn(rows, m, { sides: 8, fine: 6, ridge: 0.9 }), GOLD, { at: [0, GUARD, 0] });
    for (const z of [-1, 1]) k.put(BRIGHT, horn(rows.slice(0, -1).map(([x, y, d, t]) => [x, y, d * 0.22, t * 0.16]), m, { sides: 5, fine: 5, ridge: 0 }), [1.0, 0.86, 0.5], { at: [0, GUARD, z * 0.0085] });
  }
}

// Det av hjaltet som skifter fra svart jern til gull: knappen og skjoldet i midten.
function noble(k, metal) {
  k.put(BRIGHT, turned([[0.0125, -0.136], [0.019, -0.145], [0.017, -0.152], [0.009, -0.156]], 8).toNonIndexed(), metal);
  for (let i = 0; i < 4; i++) k.put(BRIGHT, sweep([[0.148, 0.012, 0.0045, 0.004], [0.16, 0.0185, 0.004, 0.0036], [0.176, 0.0165, 0.003, 0.003], [0.194, 0.004, 0.0008, 0.001]], -1, { sides: 6, fine: 4 }), metal, { turn: [0, Math.PI / 4 + i * Math.PI / 2, 0] });
  const plate = new THREE.ExtrudeGeometry(arch(0.021, 0.03), { depth: 0.03, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, steps: 1, curveSegments: 7 }).translate(0, 0, -0.015);
  k.put(BRIGHT, plate, metal, { at: [0, GUARD, 0] });
}

// Hornene av svart jern, med en list av messing på toppen, og en spore under hver.
function horns(k) {
  for (const m of [-1, 1]) {
    k.put(BRIGHT, horn(HORN, m), IRON, { at: [0, GUARD, 0] });
    k.put(BRIGHT, horn(HORN.slice(1, 6).map(([x, y, d, t]) => [x, y + t * 0.8, d * 0.45, t * 0.4]), m, { sides: 6, fine: 5, ridge: 0 }), BRASS, { at: [0, GUARD, 0] });
    k.put(BRIGHT, horn(SPUR, m), IRON, { at: [0, GUARD, 0] });
    k.put(BRIGHT, new THREE.TorusGeometry(0.0112, 0.0026, 6, 14).rotateY(Math.PI / 2), BRASS, { at: [m * 0.034, GUARD - 0.005, 0] });
  }
}

function hilt(k) {
  // Grepet: lær med en tråd av messing i spor.
  k.put(DULL, turned(Array.from({ length: 27 }, (_, i) => { const t = i / 26; return [0.0132 + 0.0022 * Math.sin(Math.PI * t) + 0.0011 * Math.abs(Math.sin(i * 1.05)), -0.135 + t * 0.142]; }), 14), LEATHER);
  k.put(BRIGHT, wire(Array.from({ length: 60 }, (_, i) => { const t = i / 59; const w = t * 34; const r = 0.0144 + 0.0022 * Math.sin(Math.PI * t); return V(Math.cos(w) * r, -0.133 + t * 0.138, Math.sin(w) * r); }), 0.0009, false, 150, 4), BRASS);
  for (const y of [-0.136, 0.008]) k.put(BRIGHT, ring(0.0158, 0.0026), BRASS, { at: [0, y, 0] });
  // Knappen: en krystall. Klørne rundt den står i noble().
  k.put(LIGHT, new THREE.OctahedronGeometry(0.0115, 0), PLASMA, { at: [0, -0.171, 0], size: [1, 1.55, 1] });
  // Rammen og steinen på skjoldet i midten.
  const around = arch(0.0165, 0.0245).getPoints(8).slice(0, -1);
  for (const z of [-1, 1]) {
    k.put(BRIGHT, wire(around.map((p) => V(p.x, p.y, z * 0.0185)), 0.0015, true, 44), BRASS, { at: [0, GUARD, 0] });
    k.put(LIGHT, new THREE.OctahedronGeometry(0.0085, 0), PLASMA, { at: [0, GUARD + 0.001, z * 0.0178], size: [1, 1.75, 0.6] });
  }
}

// Hele sverdet. Skaftet er i origo, og bladet peker langs Y.
export function swordMesh() {
  const root = new THREE.Group();
  const uniforms = { ...MIRROR_UNIFORMS, uTime: { value: 0 }, uPower: { value: 0 }, uFlash: { value: 0 }, uLive: { value: 0 }, uColour: { value: new THREE.Color() } };
  const steel = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vAt, vN, vWorld; void main() { vAt = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      uniform float uTime, uPower, uFlash, uLive; uniform vec3 uColour; varying vec3 vAt, vN, vWorld; ${NOISE} ${MIRROR} ${HOLLOW}
      void main() {
        vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld);
        float x = abs(vAt.x), y = vAt.y;
        // Foldet stål: lag som bukter seg langs bladet.
        float warp = cloud(vec2(vAt.x * 55.0, y * 9.0)) + 0.5 * cloud(vec2(vAt.x * 160.0, y * 26.0));
        float fold = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(warp * 26.0 + x * 420.0));
        float grain = cloud(vec2(vAt.x * 260.0, y * 420.0));
        float edge = smoothstep(0.0074, 0.0066, abs(vAt.z)); // slipet, ytterst
        n = normalize(n + 0.07 * (grain - 0.5) * vec3(1.0, 1.0, -1.0));
        vec3 seen = room(reflect(-view, n));
        vec3 dark = vec3(0.24, 0.26, 0.30) * (0.62 + 0.5 * fold), light = vec3(0.86, 0.9, 0.96);
        vec3 c = mix(dark, light, edge) * (seen * (1.05 + 0.3 * grain) + 0.13 + 0.10 * n.y);
        // Åpningen i midten, med kant av messing rundt buen.
        float w = hollow(y), inn = w - x, px = 0.0004 + 0.6 * fwidth(vAt.x);
        float hole = smoothstep(-px, px, inn) * step(0.0002, w);
        float trim = smoothstep(-0.0024 - px, -0.0024 + px, inn) * (1.0 - hole) * step(0.0002, w);
        c = mix(c, vec3(0.78, 0.5, 0.2) * (seen * 1.3 + 0.14), trim * step(y, 0.36));
        c *= 1.0 - 0.6 * trim * step(0.36, y);
        // Inni er det mørkt til hjertet er på plass. Da stiger det en langsom, blå glød mot spissen.
        vec2 look = vec2(vAt.x + view.x * 0.004, y);
        float smoke = cloud(vec2(look.x * 190.0, y * 26.0 - uTime * 0.9)) * 0.6 + cloud(vec2(look.x * 420.0, y * 60.0 - uTime * 1.7)) * 0.4;
        float core = smoothstep(0.0, max(0.004, w), inn);
        vec3 inside = vec3(0.012, 0.015, 0.02) + uColour * uLive * (0.35 + 0.9 * smoke) * (0.45 + 0.55 * core) * (0.8 + 0.18 * uPower) + vec3(0.5, 0.75, 0.9) * uLive * core * smoothstep(0.55, 0.8, smoke) * 0.7;
        c = mix(c, inside, hole);
        c += uColour * uLive * 0.09 * uPower * smoothstep(0.012, 0.0, -inn) * (1.0 - hole) * smoothstep(0.0, 0.0035, w);
        c += uColour * uFlash * 0.32;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const blade = new THREE.Mesh(bladeGeometry(), steel);
  blade.position.y = ROOT;
  root.add(blade);
  const material = paint({ wake: 0 });
  const make = (build) => { const k = new Craft(); build(k); const m = k.mesh(material); return m; };
  const grip = make(hilt);
  root.add(grip);
  const dark = make((k) => { noble(k, IRON); horns(k); });
  const golden = make((k) => noble(k, GOLD));

  // Delene. Hver av dem glir på plass når den kommer på.
  const parts = [];
  const part = (build, from) => { const mesh = make(build); mesh.userData.from = from; root.add(mesh); parts.push(mesh); return mesh; };
  const edges = part((k) => {
    for (const m of [-1, 1]) {
      k.put(BRIGHT, rim(m, 0.16, 0.985, -0.003, 0.0085, 0.0042), SILVER);
      // Mothaken på skulderen.
      k.put(BRIGHT, horn([[0.03, 0.0, 0.0042, 0.012], [0.045, 0.004, 0.0038, 0.0095], [0.058, 0.016, 0.0028, 0.006], [0.066, 0.034, 0.0006, 0.0008]], m), SILVER, { at: [0, ROOT + 0.128, 0] });
    }
  }, [0, 0.35, 0]);
  part((k) => { // hjertet: en krone av messing rundt roten, med en krystall på hver side
    k.put(BRIGHT, block(0.056, 0.016, 0.03, 0.004), IRON, { at: [0, 0.083, 0] });
    for (const z of [-1, 1]) {
      k.put(LIGHT, new THREE.OctahedronGeometry(0.0115, 0), PLASMA, { at: [0, 0.112, z * 0.0125], size: [0.85, 2.3, 0.62] });
      for (const m of [-1, 1]) for (const [x, lean, long] of [[0.012, 0.16, 0.046], [0.0225, 0.05, 0.03]]) k.put(BRIGHT, new THREE.ConeGeometry(0.0042, long, 4).toNonIndexed(), BRASS, { at: [m * x, 0.09 + long / 2, z * 0.0125], turn: [0, 0, m * -lean * 0.4] });
      k.put(BRIGHT, block(0.054, 0.0045, 0.004, 0.0012), BRASS, { at: [0, 0.0835, z * 0.0155] });
    }
  }, [0, 0.12, 0]);
  const coil = part((k) => { // spiralene
    for (const s of [0, Math.PI]) k.put(BRIGHT, wire(Array.from({ length: 56 }, (_, i) => { const t = i / 55; const w = s + t * Math.PI * 7; const wide = 0.028 + 0.011 * smoothstep(t, 0.2, 0.5) - 0.004 * t; return V(Math.cos(w) * wide, 0.094 + t * 0.2, Math.sin(w) * (0.0165 - 0.005 * t)); }), 0.0026, false, 190, 6), BRASS);
  }, [0, -0.2, 0]);
  const bands = make((k) => {
    for (const m of [-1, 1]) for (let i = 0; i < 4; i++) { const x = 0.046 + i * 0.0095; k.put(BRIGHT, new THREE.TorusGeometry(0.0114 - i * 0.0005, 0.0022, 6, 14).rotateY(Math.PI / 2), BRASS, { at: [m * x, GUARD - 0.0065 + i * 0.0012 + (i > 2 ? 0.002 : 0), 0] }); }
  });
  coil.add(bands);
  const line = part((k) => { for (const m of [-1, 1]) k.put(LIGHT, rim(m, 0.18, 0.985, 0.0068, 0.0108, 0.0015), PLASMA); }, [0, 0.12, 0]);
  const fangs = make((k) => {
    wings(k);
    const rows = [[0.026, 0.012, 0.008, 0.008], [0.05, 0.03, 0.0072, 0.0085], [0.062, 0.066, 0.006, 0.0075], [0.063, 0.112, 0.0045, 0.006], [0.056, 0.158, 0.0025, 0.0035], [0.051, 0.186, 0.0005, 0.0006]];
    for (const m of [-1, 1]) {
      k.put(BRIGHT, horn(rows, m), GOLD, { at: [0, GUARD, 0] });
      k.put(LIGHT, horn(rows.slice(0, 5).map(([x, y, d, t]) => [x + t * 0.1, y, d * 1.12, t * 0.2]), m, { sides: 6, fine: 5, ridge: 0 }), PLASMA, { at: [0, GUARD, 0] });
    }
  });
  line.add(fangs);

  // Lynene rundt bladet: én flate som snur seg rundt bladet mot øynene.
  const bolts = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 axis = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
        vec3 middle = (modelMatrix * vec4(0.0, position.y, 0.0, 1.0)).xyz;
        vec3 way = normalize(cameraPosition - middle);
        vec3 aside = normalize(cross(axis, way) + vec3(1e-4));
        float wide = length(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
        gl_Position = projectionMatrix * viewMatrix * vec4(middle + aside * position.x * wide + way * 0.02, 1.0);
      }`,
    fragmentShader: `uniform float uTime, uPower, uFlash, uLive; uniform vec3 uColour; varying vec2 vUv; ${NOISE}
      void main() {
        float x = vUv.x * 2.0 - 1.0;
        float ends = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.86, vUv.y) * smoothstep(1.0, 0.7, abs(x));
        float light = 0.008 * uLive * uPower * exp(-9.0 * x * x);
        // Flere stråler for hver del. De bukter seg mykt, så det aldri blinker.
        for (int i = 0; i < 4; i++) {
          float seed = float(i) * 17.0;
          float on = uLive * clamp(uPower * 1.35 - 1.2 - float(i), 0.0, 1.0);
          float path = 0.5 * wave(vUv.y * 5.0 + uTime * (1.3 + 0.4 * float(i)), seed) + 0.18 * wave(vUv.y * 17.0 - uTime * 3.0, seed + 5.0);
          light += on * max(0.0, 0.006 / (abs(x - path) + 0.009) - 0.03) * (0.55 + 0.45 * wave(uTime * 1.6 + vUv.y * 2.0, seed + 9.0));
        }
        gl_FragColor = vec4(uColour * (light + uFlash * 0.35 * exp(-5.0 * x * x)) * ends, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 1.08, 1, 6).translate(0, 0.55, 0), bolts);
  glow.frustumCulled = false;
  root.add(glow, dark, golden); // sist, for delene hentes ut etter plassen sin

  let look = null; // et utseende fra butikken, eller null når det er strømsverdet
  const state = { power: 0, long: 0.7 };
  const colour = uniforms.uColour.value;
  return {
    root,
    get length() { return blade.scale.y; },
    uniforms,
    // Bytter bare hvordan sverdet ser ut. next er fra swordLook i sverdpynt.js, eller null.
    dress(next) {
      if (next === look) return;
      if (look) root.remove(look.blade, look.hilt);
      look = next;
      if (look) root.add(look.blade, look.hilt);
      blade.visible = grip.visible = !look;
      this.update(0, state.power);
    },
    // power er 0 til 4, og flash er et kort skinn når det treffer noe.
    update(delta, power, flash = 0) {
      state.power += (power - state.power) * Math.min(1, delta * 2);
      if (Math.abs(power - state.power) < 0.01) state.power = power;
      const p = state.power;
      uniforms.uTime.value += delta;
      uniforms.uPower.value = p;
      uniforms.uLive.value = THREE.MathUtils.clamp(p - 1, 0, 1);
      uniforms.uFlash.value = flash;
      colour.setRGB(0.10 + 0.04 * p, 0.62 + 0.04 * p, 1.0);
      if (look) colour.setRGB(...look.colour);
      material.uniforms.uWake.value = -0.45 + 0.75 * uniforms.uLive.value + 0.12 * Math.max(0, p - 2) + 0.7 * flash; // steinene er mørke til hjertet er på plass
      const first = Math.min(1, p);
      const long = 0.70 + 0.14 * first + 0.055 * Math.max(0, p - 1);
      const wide = 0.86 + 0.2 * first + 0.06 * Math.max(0, p - 1);
      blade.scale.set(wide, long, 1 + 0.1 * p);
      glow.scale.set(0.8 + 0.14 * p, long, 0.8 + 0.14 * p);
      glow.visible = p > 1 || flash > 0.02;
      parts.forEach((o, i) => {
        const on = THREE.MathUtils.clamp(p - i, 0, 1);
        o.visible = on > 0.02 && !look;
        o.position.fromArray(o.userData.from).multiplyScalar((1 - on) ** 2);
      });
      const rich = p > 3.6; // helt ferdig: jernet er byttet med gull
      dark.visible = !rich && !look;
      golden.visible = rich && !look;
      bands.visible = !rich;
      // Eggene og linja følger bladet, mens tennene på hjaltet står i ro.
      edges.scale.set(wide, long, 1.2);
      line.scale.set(wide, long, 1.2);
      fangs.scale.set(1 / wide, 1 / long, 1 / 1.2);
      look?.blade.scale.set(0.9 + 0.05 * p, long, 1 + 0.05 * p);
    },
    dispose() { root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); },
  };
}

// Å bygge et helt sverd for å ta ut én del av det er tungt. Der delene skal deles ut midt i en kamp, bygges de derfor på forhånd og ligger her.
const made = new Map();
export function readySwordParts() {
  const whole = swordMesh();
  whole.update(100, 4);
  whole.root.children.slice(2, 2 + MOST).forEach((mesh, level) => made.set(level, swordPart(mesh)));
  return [...made.values()];
}

// Delen som ligger og venter. level er kraften sverdet har fra før, så man finner den neste.
export function swordPartMesh(level = 1) {
  const which = THREE.MathUtils.clamp(level, 0, MOST - 1);
  const ready = made.get(which);
  if (ready) { made.delete(which); return ready; }
  const whole = swordMesh();
  whole.update(100, 4);
  return swordPart(whole.root.children[2 + which]);
}

function swordPart(mesh) {
  const root = new THREE.Group();
  mesh.removeFromParent();
  mesh.traverse((o) => { o.visible = true; });
  const middle = new THREE.Box3().setFromObject(mesh);
  const size = middle.getSize(new THREE.Vector3()).length();
  const hold = new THREE.Group();
  hold.add(mesh);
  mesh.position.sub(middle.getCenter(new THREE.Vector3()));
  hold.scale.setScalar(0.34 / size);
  const halo = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float vRim; void main() { vec4 at = modelViewMatrix * vec4(position, 1.0); vRim = dot(normalize(normalMatrix * normal), normalize(-at.xyz)); gl_Position = projectionMatrix * at; }',
    fragmentShader: 'varying float vRim; void main() { gl_FragColor = vec4(vec3(0.1, 0.55, 1.0) * pow(max(vRim, 0.0), 2.0) * 0.3, 1.0); }',
  }));
  root.add(hold, halo);
  return root;
}
const MOST = 4;
